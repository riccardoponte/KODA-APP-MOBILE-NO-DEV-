// Scriba.AI: modelli disponibili e cache dedicata sul telefono.
// Va importato PRIMA del motore: così ogni file del modello (e il motore WebAssembly) passa da qui,
// viene salvato una volta sola nella cache "scriba-models-v1" e poi letto dal telefono, anche offline.
export const MODEL_CACHE = 'scriba-models-v1';
const VENDOR = new URL('../vendor/', import.meta.url).href;

export const MODELS = {
    'whisper-tiny': { id: 'whisper-tiny', prefix: VENDOR + 'whisper/whisper-tiny/', mb: 41 },
    'whisper-base': { id: 'whisper-base', prefix: VENDOR + 'whisper/whisper-base/', mb: 77 },
    'whisper-small': { id: 'onnx-community/whisper-small', prefix: 'https://huggingface.co/onnx-community/whisper-small/', mb: 250 }
};
export const ENGINE_URL = VENDOR + 'transformers/ort-wasm-simd-threaded.jsep.wasm';

const keyOf = url => String(url).split('?')[0].split('#')[0];
const managed = url => url.startsWith(VENDOR + 'whisper/') || url === ENGINE_URL || url.startsWith('https://huggingface.co/onnx-community/whisper-');

const nativeFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
    const url = keyOf(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = (init && init.method) || (input && input.method) || 'GET';
    if (method !== 'GET' || !managed(url)) return nativeFetch(input, init);
    let cache = null;
    try { cache = await caches.open(MODEL_CACHE); const hit = await cache.match(url); if (hit) return hit; } catch (e) { /* cache non disponibile */ }
    const res = await nativeFetch(input, init);
    if (cache && res.ok && res.status === 200) cache.put(url, res.clone()).catch(() => {});
    return res;
};
