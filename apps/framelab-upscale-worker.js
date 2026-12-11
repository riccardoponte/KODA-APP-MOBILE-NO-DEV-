// FrameLab: ingrandimento con l'AI (Real-ESRGAN general x4v3, ONNX Runtime Web).
// Lavora a riquadri, così la memoria resta bassa e si può mostrare l'avanzamento.
importScripts('../vendor/onnxruntime-web/ort.wasm.min.js');

// Il bordo copre quasi tutto il "campo visivo" della rete (34 convoluzioni 3×3): niente giunture visibili
const SCALE = 4, TILE = 192, PAD = 24;
const BASE = new URL('../vendor/', self.location.href).href;
let session = null;

async function getSession() {
    if (session) return session;
    ort.env.wasm.wasmPaths = BASE + 'onnxruntime-web/';
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    ort.env.logLevel = 'error';
    session = await ort.InferenceSession.create(BASE + 'realesrgan/realesr-general-x4v3.onnx', {
        executionProviders: ['wasm'], graphOptimizationLevel: 'all'
    });
    return session;
}

// Un riquadro (con bordo extra) passa nel modello; ritorna i pixel ingranditi (float, 3 canali)
async function runTile(sess, src, w, x0, y0, tw, th, channel) {
    const plane = tw * th, input = new Float32Array(3 * plane);
    for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
            const s = ((y0 + y) * w + (x0 + x)) * 4, d = y * tw + x;
            if (channel === 'alpha') {
                const a = src[s + 3] / 255;
                input[d] = a; input[plane + d] = a; input[2 * plane + d] = a;
            } else {
                input[d] = src[s] / 255; input[plane + d] = src[s + 1] / 255; input[2 * plane + d] = src[s + 2] / 255;
            }
        }
    }
    const out = await sess.run({ input: new ort.Tensor('float32', input, [1, 3, th, tw]) });
    return out.output.data;
}

self.onmessage = async (e) => {
    const { id, data, w, h } = e.data || {};
    try {
        self.postMessage({ id, stage: 'model' });
        const sess = await getSession();
        let hasAlpha = false;
        for (let i = 3; i < data.length; i += 4) if (data[i] < 255) { hasAlpha = true; break; }
        const W = w * SCALE, H = h * SCALE, out = new Uint8ClampedArray(W * H * 4);
        const cols = Math.ceil(w / TILE), rows = Math.ceil(h / TILE), total = cols * rows;
        let done = 0;
        const started = Date.now();
        for (let ty = 0; ty < h; ty += TILE) {
            for (let tx = 0; tx < w; tx += TILE) {
                // Riquadro con bordo: evita le giunture visibili tra un pezzo e l'altro
                const x0 = Math.max(tx - PAD, 0), y0 = Math.max(ty - PAD, 0);
                const x1 = Math.min(tx + TILE + PAD, w), y1 = Math.min(ty + TILE + PAD, h);
                const tw = x1 - x0, th = y1 - y0, OW = tw * SCALE, OP = OW * th * SCALE;
                const rgb = await runTile(sess, data, w, x0, y0, tw, th, 'rgb');
                const alpha = hasAlpha ? await runTile(sess, data, w, x0, y0, tw, th, 'alpha') : null;
                // Copia solo la parte centrale (senza bordo)
                const cx0 = (tx - x0) * SCALE, cy0 = (ty - y0) * SCALE;
                const cw = (Math.min(tx + TILE, w) - tx) * SCALE, ch = (Math.min(ty + TILE, h) - ty) * SCALE;
                for (let y = 0; y < ch; y++) {
                    const sy = cy0 + y, dy = ty * SCALE + y;
                    for (let x = 0; x < cw; x++) {
                        const sIdx = sy * OW + cx0 + x, d = (dy * W + tx * SCALE + x) * 4;
                        out[d] = rgb[sIdx] * 255;
                        out[d + 1] = rgb[OP + sIdx] * 255;
                        out[d + 2] = rgb[2 * OP + sIdx] * 255;
                        out[d + 3] = alpha ? (alpha[sIdx] + alpha[OP + sIdx] + alpha[2 * OP + sIdx]) / 3 * 255 : 255;
                    }
                }
                done++;
                self.postMessage({ id, stage: 'progress', done, total, elapsed: Date.now() - started });
            }
        }
        self.postMessage({ id, stage: 'done', w: W, h: H, data: out }, [out.buffer]);
    } catch (error) {
        self.postMessage({ id, stage: 'error', error: String(error && error.message || error) });
    }
};
