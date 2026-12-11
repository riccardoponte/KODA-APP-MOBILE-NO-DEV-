// Scriba.AI: modello di trascrizione e cache dedicata sul telefono.
// Va importato PRIMA del motore: così ogni file del modello (e il motore WebAssembly) passa da qui,
// viene salvato una volta sola nella cache "scriba-models-v1" e poi letto dal telefono, anche offline.
// I file grandi si salvano a fette da 32 MB: la cache del browser rifiuta un unico file da 300 MB.
export const MODEL_CACHE = 'scriba-models-v1';
const VENDOR = new URL('../vendor/', import.meta.url).href;

// Due modelli, scaricati solo quando servono (Apache-2.0):
// - Whisper small addestrato sull'italiano da Litus AI (veloce, 406 MB)
// - Whisper large-v3-turbo di OpenAI (più preciso, multilingua, 759 MB)
// Sono file ONNX di onnx-community: girano nel browser, quindi anche su iPhone.
export const MODELS = [
    {
        key: 'whisper-small-ita',
        name: 'Whisper small italiano',
        id: 'onnx-community/whisper-small-ita-ONNX',
        prefix: 'https://huggingface.co/onnx-community/whisper-small-ita-ONNX/',
        mb: 406,
        dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
        files: ['resolve/main/onnx/encoder_model_quantized.onnx', 'resolve/main/onnx/decoder_model_merged_quantized.onnx']
    },
    {
        key: 'whisper-large-v3-turbo',
        name: 'Whisper large-v3-turbo',
        id: 'onnx-community/whisper-large-v3-turbo',
        prefix: 'https://huggingface.co/onnx-community/whisper-large-v3-turbo/',
        mb: 759,
        dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' },
        files: ['resolve/main/onnx/encoder_model_q4.onnx', 'resolve/main/onnx/decoder_model_merged_q4.onnx']
    }
];
export const MODELS_BY_KEY = Object.fromEntries(MODELS.map(m => [m.key, m]));
export const ENGINE_URL = VENDOR + 'transformers/ort-wasm-simd-threaded.jsep.wasm';

const PART = 32 * 1024 * 1024;
const keyOf = url => String(url).split('?')[0].split('#')[0];
const managed = url => url === ENGINE_URL || MODELS.some(m => url.startsWith(m.prefix));
export const partKey = (url, i) => `${url}?koda-part=${i}`;
export const manifestKey = url => `${url}?koda-manifest=1`;

// Legge un file salvato (intero o a fette); null se manca o è incompleto
async function readCached(cache, url) {
    const whole = await cache.match(url);
    if (whole) return whole;
    const man = await cache.match(manifestKey(url));
    if (!man) return null;
    const { parts, type } = await man.json();
    const blobs = [];
    for (let i = 0; i < parts; i++) {
        const p = await cache.match(partKey(url, i));
        if (!p) return null;
        blobs.push(await p.blob());
    }
    const blob = new Blob(blobs, { type: type || 'application/octet-stream' });
    return new Response(blob, { status: 200, headers: { 'Content-Type': blob.type, 'Content-Length': String(blob.size) } });
}

// Salvataggi in corso: il worker non va chiuso finché non sono finiti
const pending = new Set();
const track = p => { const q = p.catch(() => {}).finally(() => pending.delete(q)); pending.add(q); return q; };
export const flushCache = () => Promise.allSettled([...pending]);

// Passa i dati a chi li sta leggendo e, intanto, li salva a fette nella cache
function saveWhileReading(cache, url, res) {
    const type = res.headers.get('Content-Type') || 'application/octet-stream';
    const reader = res.body.getReader();
    let part = [], partSize = 0, index = 0, ok = true;
    const flushPart = () => {
        const blob = new Blob(part, { type });
        part = []; partSize = 0;
        const i = index++;
        track(cache.put(partKey(url, i), new Response(blob)).catch(() => { ok = false; }));
    };
    const stream = new ReadableStream({
        async pull(controller) {
            const { done, value } = await reader.read();
            if (done) {
                if (partSize || index === 0) flushPart();
                const parts = index;
                track(flushCache().then(() => ok && cache.put(manifestKey(url), new Response(JSON.stringify({ parts, type }), { headers: { 'Content-Type': 'application/json' } }))));
                controller.close();
                return;
            }
            controller.enqueue(value);
            part.push(value); partSize += value.byteLength;
            if (partSize >= PART) flushPart();
        },
        cancel(reason) { reader.cancel(reason); }
    });
    const headers = new Headers(res.headers);
    return new Response(stream, { status: 200, statusText: res.statusText, headers });
}

const nativeFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
    const url = keyOf(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = (init && init.method) || (input && input.method) || 'GET';
    if (method !== 'GET' || !managed(url)) return nativeFetch(input, init);
    let cache = null;
    try { cache = await caches.open(MODEL_CACHE); const hit = await readCached(cache, url); if (hit) return hit; } catch (e) { /* cache non disponibile */ }
    const res = await nativeFetch(input, init);
    if (!cache || !res.ok || res.status !== 200 || !res.body) return res;
    return saveWhileReading(cache, url, res);
};
