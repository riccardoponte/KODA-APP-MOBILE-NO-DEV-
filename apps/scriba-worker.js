// Scriba.AI: trascrizione con Whisper italiano (Transformers.js + ONNX Runtime), sul dispositivo.
// scriba-models.js va importato per primo: salva modello e motore nella cache dedicata.
import { MODELS, MODELS_BY_KEY, flushCache } from './scriba-models.js';
import { pipeline, env } from '../vendor/transformers/transformers.min.js';

env.allowLocalModels = false;
env.allowRemoteModels = true;           // il modello si scarica una volta da Hugging Face
env.remoteHost = 'https://huggingface.co/';
env.useBrowserCache = false;            // la cache la gestisce scriba-models.js
env.backends.onnx.wasm.wasmPaths = new URL('../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;  // la WebView non è "cross-origin isolated"

const SR = 16000, CHUNK = 30 * SR, SEARCH = 4 * SR, FRAME = 0.02 * SR;
// Un modello alla volta in memoria: large-v3-turbo da solo pesa 759 MB in cache e molto in RAM
const loaded = new Map();

async function getModel(id, key) {
    const model = MODELS_BY_KEY[key] || MODELS[0];
    const ready = loaded.get(model.key);
    if (ready) return ready;
    for (const [k, p] of loaded) { try { await p.dispose?.(); } catch (e) { /* noop */ } loaded.delete(k); }
    const files = {};
    const asr = await pipeline('automatic-speech-recognition', model.id, {
        device: 'wasm',
        dtype: model.dtype,
        progress_callback: (p) => {
            if (p.status !== 'progress' && p.status !== 'done') return;
            files[p.file] = { loaded: p.loaded || p.total || 0, total: p.total || p.loaded || 0 };
            const all = Object.values(files);
            const loadedBytes = all.reduce((a, f) => a + f.loaded, 0), total = all.reduce((a, f) => a + f.total, 0);
            self.postMessage({ id, stage: 'download', loaded: loadedBytes, total });
        }
    });
    loaded.set(model.key, asr);
    return asr;
}

// Taglia l'audio in pezzi di ~30 s scegliendo, verso la fine di ogni pezzo, il punto più silenzioso
function splitAudio(audio) {
    const pieces = [];
    let start = 0;
    while (start < audio.length) {
        let end = Math.min(start + CHUNK, audio.length);
        if (end < audio.length) {
            const win = 0.05 * SR;
            let best = end, bestE = Infinity;
            for (let p = end - SEARCH; p + win <= end; p += win / 2) {
                let e = 0;
                for (let i = p; i < p + win; i++) e += audio[i] * audio[i];
                if (e < bestE) { bestE = e; best = p + win / 2; }
            }
            end = Math.round(best);
        }
        pieces.push([start, end]);
        start = end;
    }
    return pieces;
}
const rms = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, a.length / 4)); };

// Tratti in cui si parla (energia sopra una soglia adattiva), in secondi dall'inizio del pezzo
function voicedRanges(part) {
    const n = Math.floor(part.length / FRAME), en = new Float32Array(n);
    for (let f = 0; f < n; f++) { let s = 0; for (let i = f * FRAME; i < (f + 1) * FRAME; i++) s += part[i] * part[i]; en[f] = Math.sqrt(s / FRAME); }
    const sorted = Array.from(en).sort((a, b) => a - b);
    const floor = sorted[Math.floor(n * 0.15)] || 0, peak = sorted[Math.floor(n * 0.95)] || 0;
    const thr = floor + (peak - floor) * 0.15;
    const out = []; let s = -1, quiet = 0;
    for (let f = 0; f < n; f++) {
        if (en[f] > thr) { if (s < 0) s = f; quiet = 0; }
        else if (s >= 0 && ++quiet > 12) { out.push([s * 0.02, (f - quiet + 1) * 0.02]); s = -1; quiet = 0; }
    }
    if (s >= 0) out.push([s * 0.02, n * 0.02]);
    return out.length ? out : [[0, part.length / SR]];
}
// Frasi del testo: punteggiatura forte, e le frasi molto lunghe si spezzano alle virgole
function sentences(text) {
    // I punti dentro i numeri (24.000, 9.30) non chiudono la frase
    const safe = text.replace(/(\d)\.(?=\d)/g, '$1\u2024');
    const parts = safe.match(/[^.!?…]+[.!?…]+["»)]*|[^.!?…]+$/g) || [safe];
    const out = [];
    for (let p of parts) {
        p = p.replace(/\u2024/g, '.').trim(); if (!p) continue;
        while (p.length > 160) {
            const cut = p.lastIndexOf(',', 140);
            if (cut < 40) break;
            out.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1).trim();
        }
        if (p) out.push(p);
    }
    return out;
}
// Assegna a ogni frase il suo tratto di parlato, in proporzione alla lunghezza del testo
function placeSentences(list, ranges, offset) {
    const total = ranges.reduce((a, [s, e]) => a + (e - s), 0), chars = list.reduce((a, s) => a + s.length, 0) || 1;
    const at = (v) => { // tempo che corrisponde a "v" secondi di parlato
        for (const [s, e] of ranges) { if (v <= e - s) return s + v; v -= e - s; }
        return ranges[ranges.length - 1][1];
    };
    let used = 0;
    return list.map(text => {
        const start = at(used + 0.001), dur = total * text.length / chars;
        used += dur;
        return { start: +(offset + start).toFixed(2), end: +(offset + at(used)).toFixed(2), text };
    });
}
// Il modello di Litus AI aggiunge etichette come [UHM] o [NOISE]: nel testo non servono
const clean = (t) => String(t || '').replace(/\[(LAUGH|MHMH|SIGH|UHM|NOISE|UNINT|AUTOCOR|L-EN)\]/gi, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();

self.onmessage = async (e) => {
    const { id, type, audio, language, model } = e.data || {};
    try {
        self.postMessage({ id, stage: 'loading' });
        const run = await getModel(id, model);
        if (type === 'download') { await flushCache(); self.postMessage({ id, stage: 'ready' }); return; }
        const pieces = splitAudio(audio), segments = [];
        const started = Date.now();
        self.postMessage({ id, stage: 'progress', done: 0, total: pieces.length, segments: [] });
        for (let k = 0; k < pieces.length; k++) {
            const [a, b] = pieces[k], part = audio.subarray(a, b);
            // Le parti in silenzio si saltano: Whisper altrimenti "inventa" frasi
            if (rms(part) > 0.004) {
                const opts = { task: 'transcribe' };
                if (language) opts.language = language;
                const out = await run(part, opts);
                const text = clean(out.text);
                if (text) {
                    const placed = placeSentences(sentences(text), voicedRanges(part), a / SR);
                    // Frase spezzata tra un pezzo e l'altro: si riunisce
                    const last = segments[segments.length - 1];
                    if (last && placed.length && !/[.!?…]["»)]*$/.test(last.text) && placed[0].start - last.end < 1.5) {
                        const first = placed.shift();
                        last.text = `${last.text} ${first.text}`; last.end = first.end;
                    }
                    segments.push(...placed);
                }
            }
            self.postMessage({ id, stage: 'progress', done: k + 1, total: pieces.length, segments, elapsed: Date.now() - started });
        }
        await flushCache();
        self.postMessage({ id, stage: 'done', segments });
    } catch (error) {
        self.postMessage({ id, stage: 'error', error: String(error && error.message || error) });
    }
};
