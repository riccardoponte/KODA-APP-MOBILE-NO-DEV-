// Scriba.AI: trascrizione con Whisper (Transformers.js + ONNX Runtime), tutta sul dispositivo.
// Modelli e motore sono copie locali in vendor/: nessuna richiesta a servizi esterni.
import { pipeline, env } from '../vendor/transformers/transformers.min.js';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = new URL('../vendor/whisper/', import.meta.url).href;
env.useBrowserCache = false;            // la cache la gestisce il service worker di Koda
env.backends.onnx.wasm.wasmPaths = new URL('../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;  // la WebView non è "cross-origin isolated"

const SR = 16000, CHUNK = 30 * SR, SEARCH = 4 * SR;
let asr = null, loaded = null;

async function getModel(model, id) {
    if (asr && loaded === model) return asr;
    if (asr) { try { await asr.dispose(); } catch (e) { /* noop */ } asr = null; }
    const files = {};
    asr = await pipeline('automatic-speech-recognition', model, {
        device: 'wasm',
        dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
        progress_callback: (p) => {
            if (p.status !== 'progress' && p.status !== 'done') return;
            files[p.file] = { loaded: p.loaded || p.total || 0, total: p.total || p.loaded || 0 };
            const all = Object.values(files);
            const loadedBytes = all.reduce((a, f) => a + f.loaded, 0), total = all.reduce((a, f) => a + f.total, 0);
            self.postMessage({ id, stage: 'download', loaded: loadedBytes, total });
        }
    });
    loaded = model;
    return asr;
}

// Taglia l'audio in pezzi di ~30 s scegliendo, verso la fine di ogni pezzo, il punto più silenzioso
function splitAudio(audio) {
    const pieces = [];
    let start = 0;
    while (start < audio.length) {
        let end = Math.min(start + CHUNK, audio.length);
        if (end < audio.length) {
            const win = 0.05 * SR;   // finestre da 50 ms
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

self.onmessage = async (e) => {
    const { id, audio, model, language } = e.data || {};
    try {
        self.postMessage({ id, stage: 'loading' });
        const run = await getModel(model, id);
        const pieces = splitAudio(audio), segments = [];
        const started = Date.now();
        self.postMessage({ id, stage: 'progress', done: 0, total: pieces.length, segments: [] });
        for (let k = 0; k < pieces.length; k++) {
            const [a, b] = pieces[k], part = audio.subarray(a, b), offset = a / SR;
            // Le parti in silenzio si saltano: Whisper altrimenti "inventa" frasi
            if (rms(part) > 0.004) {
                const opts = { return_timestamps: true, task: 'transcribe' };
                if (language) opts.language = language;
                const out = await run(part, opts);
                const chunks = out.chunks && out.chunks.length ? out.chunks : [{ text: out.text, timestamp: [0, part.length / SR] }];
                for (const c of chunks) {
                    const text = String(c.text || '').trim();
                    if (!text) continue;
                    const s = (c.timestamp?.[0] ?? 0) + offset;
                    const t = (c.timestamp?.[1] ?? part.length / SR) + offset;
                    segments.push({ start: +s.toFixed(2), end: +Math.min(t, b / SR).toFixed(2), text });
                }
            }
            self.postMessage({ id, stage: 'progress', done: k + 1, total: pieces.length, segments, elapsed: Date.now() - started });
        }
        self.postMessage({ id, stage: 'done', segments });
    } catch (error) {
        self.postMessage({ id, stage: 'error', error: String(error && error.message || error) });
    }
};
