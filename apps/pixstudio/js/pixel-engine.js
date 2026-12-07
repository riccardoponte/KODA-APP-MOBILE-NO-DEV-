// =====================================================================
// PixStudio — Motore di elaborazione pixel (Canvas 2D)
// Regolazioni, Curve RGB, 28 Filtri & FX, Liquify, Ritocco, Cutout/BG
// =====================================================================

const clamp = (v, lo = 0, hi = 255) => (v < lo ? lo : v > hi ? hi : v);

export function defaultAdjustments() {
    return {
        brightness: 0,   // -100..100
        contrast: 0,     // -100..100
        exposure: 0,     // -100..100
        saturation: 0,   // -100..100
        vibrance: 0,     // -100..100
        warmth: 0,       // -100..100
        tint: 0,         // -100..100
        highlights: 0,   // -100..100
        shadows: 0,      // -100..100
        sharpen: 0,      // 0..100
        clarity: 0,      // -100..100
        vignette: 0      // 0..100
    };
}

export function defaultCurves() {
    return {
        rgb: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
        r:   [{ x: 0, y: 0 }, { x: 255, y: 255 }],
        g:   [{ x: 0, y: 0 }, { x: 255, y: 255 }],
        b:   [{ x: 0, y: 0 }, { x: 255, y: 255 }]
    };
}

export const CURVE_PRESETS = {
    linear: () => defaultCurves(),
    scurve: () => ({
        ...defaultCurves(),
        rgb: [{ x: 0, y: 0 }, { x: 64, y: 46 }, { x: 192, y: 212 }, { x: 255, y: 255 }]
    }),
    matte: () => ({
        ...defaultCurves(),
        rgb: [{ x: 0, y: 28 }, { x: 70, y: 66 }, { x: 190, y: 198 }, { x: 255, y: 235 }]
    }),
    highContrast: () => ({
        ...defaultCurves(),
        rgb: [{ x: 0, y: 0 }, { x: 52, y: 24 }, { x: 204, y: 234 }, { x: 255, y: 255 }]
    }),
    crossProcess: () => ({
        rgb: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
        r: [{ x: 0, y: 0 }, { x: 70, y: 48 }, { x: 185, y: 220 }, { x: 255, y: 255 }],
        g: [{ x: 0, y: 10 }, { x: 128, y: 140 }, { x: 255, y: 245 }],
        b: [{ x: 0, y: 25 }, { x: 128, y: 112 }, { x: 255, y: 215 }]
    }),
    invert: () => ({
        ...defaultCurves(),
        rgb: [{ x: 0, y: 255 }, { x: 255, y: 0 }]
    })
};

// Monotone Cubic Hermite Spline -> 256-entry LUT
export function buildCurveLUT(points) {
    const pts = [...points].sort((a, b) => a.x - b.x);
    const lut = new Uint8Array(256);
    if (pts.length < 2) {
        for (let i = 0; i < 256; i++) lut[i] = i;
        return lut;
    }
    const n = pts.length;
    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    const d = [];
    const m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) {
        const dx = Math.max(1e-5, xs[i + 1] - xs[i]);
        d.push((ys[i + 1] - ys[i]) / dx);
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
        m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) * 0.5;
    }
    for (let i = 0; i < n - 1; i++) {
        if (Math.abs(d[i]) < 1e-6) {
            m[i] = 0; m[i + 1] = 0;
        } else {
            const a = m[i] / d[i], b = m[i + 1] / d[i];
            const h = Math.hypot(a, b);
            if (h > 3) {
                const t = 3 / h;
                m[i] = t * a * d[i];
                m[i + 1] = t * b * d[i];
            }
        }
    }
    for (let x = 0; x < 256; x++) {
        if (x <= xs[0]) { lut[x] = clamp(Math.round(ys[0])); continue; }
        if (x >= xs[n - 1]) { lut[x] = clamp(Math.round(ys[n - 1])); continue; }
        let idx = 0;
        while (idx < n - 2 && x > xs[idx + 1]) idx++;
        const dx = Math.max(1e-5, xs[idx + 1] - xs[idx]);
        const t = (x - xs[idx]) / dx;
        const t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1;
        const h10 = t3 - 2 * t2 + t;
        const h01 = -2 * t3 + 3 * t2;
        const h11 = t3 - t2;
        const y = h00 * ys[idx] + h10 * dx * m[idx] + h01 * ys[idx + 1] + h11 * dx * m[idx + 1];
        lut[x] = clamp(Math.round(y));
    }
    return lut;
}

export function isCurvesIdentity(curves) {
    if (!curves) return true;
    return ['rgb', 'r', 'g', 'b'].every(ch => {
        const pts = curves[ch];
        return pts && pts.length === 2 && pts[0].x === 0 && pts[0].y === 0 && pts[1].x === 255 && pts[1].y === 255;
    });
}

export function hasAdjustments(adj) {
    if (!adj) return false;
    return Object.values(adj).some(v => Math.abs(v) > 0.01);
}

// =====================================================================
// FILTRI & FX CATALOGO
// =====================================================================
export const FX_CATALOG = [
    // Colore / Film
    { id: 'none', cat: 'color', it: 'Originale', en: 'Original' },
    { id: 'vivid', cat: 'color', it: 'Vivido', en: 'Vivid' },
    { id: 'cinema', cat: 'color', it: 'Cinema', en: 'Cinema' },
    { id: 'vintage', cat: 'color', it: 'Vintage', en: 'Vintage' },
    { id: 'polaroid', cat: 'color', it: 'Polaroid', en: 'Polaroid' },
    { id: 'warmGold', cat: 'color', it: 'Golden', en: 'Golden' },
    { id: 'coolFuji', cat: 'color', it: 'Fuji', en: 'Fuji Cool' },
    { id: 'tealOrange', cat: 'color', it: 'Teal & Or.', en: 'Teal & Or.' },
    { id: 'cyberpunk', cat: 'color', it: 'Cyber', en: 'Cyberpunk' },
    { id: 'pastel', cat: 'color', it: 'Pastello', en: 'Pastel' },
    { id: 'fadeFilm', cat: 'color', it: 'Opaco', en: 'Matte Fade' },
    { id: 'dramatic', cat: 'color', it: 'Dramma', en: 'Dramatic' },
    // B&N
    { id: 'noir', cat: 'bw', it: 'Noir', en: 'Noir' },
    { id: 'silver', cat: 'bw', it: 'Argento', en: 'Silver' },
    { id: 'bwHigh', cat: 'bw', it: 'B&N Forte', en: 'High B&W' },
    { id: 'sepia', cat: 'bw', it: 'Seppia', en: 'Sepia' },
    { id: 'cyanotype', cat: 'bw', it: 'Ciano', en: 'Cyanotype' },
    // Artistici / FX
    { id: 'duotone', cat: 'art', it: 'DuoTone', en: 'DuoTone' },
    { id: 'glitch', cat: 'art', it: 'Glitch', en: 'Glitch RGB' },
    { id: 'pixelate', cat: 'art', it: 'Mosaico', en: 'Pixelate' },
    { id: 'halftone', cat: 'art', it: 'Retino', en: 'Halftone' },
    { id: 'sketch', cat: 'art', it: 'Matita', en: 'Sketch' },
    { id: 'oil', cat: 'art', it: 'Olio', en: 'Oil Paint' },
    { id: 'posterize', cat: 'art', it: 'Poster', en: 'Posterize' },
    { id: 'emboss', cat: 'art', it: 'Rilievo', en: 'Emboss' },
    { id: 'neonEdge', cat: 'art', it: 'Neon', en: 'Neon Edge' },
    { id: 'mirror', cat: 'art', it: 'Specchio', en: 'Mirror' },
    { id: 'kaleido', cat: 'art', it: 'Caleido', en: 'Kaleido' },
    // Sfocature
    { id: 'blurGauss', cat: 'blur', it: 'Sfoca', en: 'Gaussian' },
    { id: 'blurTilt', cat: 'blur', it: 'Focus', en: 'Tilt-Shift' },
    { id: 'blurMotion', cat: 'blur', it: 'Moto', en: 'Motion' },
    { id: 'blurRadial', cat: 'blur', it: 'Radiale', en: 'Radial' }
];

function hexToRgb(hex) {
    const h = (hex || '#000000').replace('#', '');
    const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
    return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}

// Applica regolazioni + curve + filtro FX su una copia del canvas sorgente
export function processBaseImage(sourceCanvas, adj, curves, fx = { id: 'none', intensity: 100, color1: '#1a0b2e', color2: '#1DB954' }) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceCanvas, 0, 0);

    const needAdj = hasAdjustments(adj);
    const needCurves = !isCurvesIdentity(curves);
    const fxId = fx?.id || 'none';
    const fxMix = clamp((fx?.intensity ?? 100) / 100, 0, 1);
    const needFx = fxId !== 'none' && fxMix > 0.001;

    if (!needAdj && !needCurves && !needFx) return out;

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // 1. Regolazioni pixel-wise + Curve LUT
    if (needAdj || needCurves) {
        const lutRGB = needCurves ? buildCurveLUT(curves.rgb) : null;
        const lutR = needCurves ? buildCurveLUT(curves.r) : null;
        const lutG = needCurves ? buildCurveLUT(curves.g) : null;
        const lutB = needCurves ? buildCurveLUT(curves.b) : null;

        const bright = (adj?.brightness || 0) * 1.6;
        const expMul = Math.pow(2, (adj?.exposure || 0) / 65);
        const cVal = (adj?.contrast || 0) * 2.55;
        const cFac = (259 * (cVal + 255)) / (255 * (259 - cVal));
        const sat = 1 + (adj?.saturation || 0) / 100;
        const vib = (adj?.vibrance || 0) / 100;
        const warm = (adj?.warmth || 0) * 0.6;
        const tint = (adj?.tint || 0) * 0.5;
        const hi = (adj?.highlights || 0) / 100;
        const sh = (adj?.shadows || 0) / 100;
        const clarity = (adj?.clarity || 0) / 100;

        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] === 0) continue;
            let r = d[i], g = d[i + 1], b = d[i + 2];

            // Exposure & brightness
            if (expMul !== 1) { r *= expMul; g *= expMul; b *= expMul; }
            if (bright) { r += bright; g += bright; b += bright; }

            // Warmth & tint
            if (warm) { r += warm; b -= warm; }
            if (tint) { g -= tint * 0.7; r += tint * 0.35; b += tint * 0.35; }

            // Shadows & Highlights
            if (hi || sh) {
                const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                if (sh && lum < 0.55) {
                    const weight = Math.pow(1 - lum / 0.55, 1.5);
                    const delta = sh * 75 * weight;
                    r += delta; g += delta; b += delta;
                }
                if (hi && lum > 0.45) {
                    const weight = Math.pow((lum - 0.45) / 0.55, 1.5);
                    const delta = hi * 75 * weight;
                    r += delta; g += delta; b += delta;
                }
            }

            // Contrast + Clarity midtone punch
            if (cVal) {
                r = cFac * (r - 128) + 128;
                g = cFac * (g - 128) + 128;
                b = cFac * (b - 128) + 128;
            }
            if (clarity) {
                const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                const mid = 4 * lum * (1 - lum); // peaks at 0.5
                const k = 1 + clarity * 0.55 * mid;
                r = (r - 128) * k + 128;
                g = (g - 128) * k + 128;
                b = (b - 128) * k + 128;
            }

            // Saturation & Vibrance
            if (sat !== 1 || vib) {
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                let s = sat;
                if (vib) {
                    const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
                    const curSat = maxC > 0 ? (maxC - minC) / maxC : 0;
                    s += vib * (1 - curSat);
                }
                r = gray + (r - gray) * s;
                g = gray + (g - gray) * s;
                b = gray + (b - gray) * s;
            }

            r = clamp(r); g = clamp(g); b = clamp(b);

            if (needCurves) {
                r = lutR[lutRGB[r | 0]];
                g = lutG[lutRGB[g | 0]];
                b = lutB[lutRGB[b | 0]];
            }

            d[i] = r; d[i + 1] = g; d[i + 2] = b;
        }
    }

    // 2. Sharpen convolution (unsharp kernel)
    if (adj?.sharpen > 0) {
        applySharpen(imgData, w, h, adj.sharpen / 100);
    }

    ctx.putImageData(imgData, 0, 0);

    // 3. Vignette
    if (adj?.vignette > 0) {
        const v = adj.vignette / 100;
        const cx = w / 2, cy = h / 2;
        const maxR = Math.hypot(cx, cy);
        const grad = ctx.createRadialGradient(cx, cy, maxR * (0.42 - v * 0.15), cx, cy, maxR * 1.04);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(v * 0.85).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }

    // 4. FX & Filters
    if (needFx) {
        applyFxFilter(out, ctx, fxId, fxMix, fx.color1, fx.color2);
    }

    return out;
}

function applySharpen(imgData, w, h, amount) {
    const src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;
    const k = amount * 1.6;
    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const idx = (y * w + x) * 4;
            if (src[idx + 3] === 0) continue;
            for (let c = 0; c < 3; c++) {
                const center = src[idx + c];
                const avg = (
                    src[idx - 4 + c] + src[idx + 4 + c] +
                    src[idx - w * 4 + c] + src[idx + w * 4 + c]
                ) * 0.25;
                dst[idx + c] = clamp(center + (center - avg) * k);
            }
        }
    }
}

function applyFxFilter(canvas, ctx, id, mix, c1Hex = '#1a0b2e', c2Hex = '#1DB954') {
    const w = canvas.width, h = canvas.height;

    // Spatial / Canvas-level FX
    if (id === 'blurGauss') {
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.filter = `blur(${Math.max(1, Math.round(mix * 14))}px)`;
        tctx.drawImage(canvas, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(tmp, 0, 0);
        return;
    }
    if (id === 'blurTilt') {
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.filter = `blur(${Math.max(2, Math.round(mix * 12))}px)`;
        tctx.drawImage(canvas, 0, 0);
        // Mask: keep center horizontal band sharp
        const mask = document.createElement('canvas'); mask.width = w; mask.height = h;
        const mctx = mask.getContext('2d');
        const g = mctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.32, 'rgba(0,0,0,0)');
        g.addColorStop(0.68, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,1)');
        mctx.drawImage(tmp, 0, 0);
        mctx.globalCompositeOperation = 'destination-in';
        mctx.fillStyle = g;
        mctx.fillRect(0, 0, w, h);
        ctx.drawImage(mask, 0, 0);
        return;
    }
    if (id === 'blurMotion') {
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(canvas, 0, 0);
        const steps = Math.max(4, Math.round(mix * 14));
        const dist = Math.max(4, Math.round(mix * 28));
        ctx.save();
        ctx.globalAlpha = 1 / (steps + 1);
        for (let i = -steps; i <= steps; i++) {
            ctx.drawImage(tmp, (i / steps) * dist, 0);
        }
        ctx.restore();
        return;
    }
    if (id === 'blurRadial') {
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        tmp.getContext('2d').drawImage(canvas, 0, 0);
        const steps = Math.max(4, Math.round(mix * 10));
        ctx.save();
        ctx.globalAlpha = 0.22;
        for (let i = 1; i <= steps; i++) {
            const sc = 1 + (i / steps) * 0.08 * mix;
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.scale(sc, sc);
            ctx.drawImage(tmp, -w / 2, -h / 2);
            ctx.restore();
        }
        ctx.restore();
        return;
    }
    if (id === 'pixelate') {
        const size = Math.max(3, Math.round(mix * Math.max(w, h) * 0.035));
        const sw = Math.max(1, Math.floor(w / size));
        const sh = Math.max(1, Math.floor(h / size));
        const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
        tmp.getContext('2d').drawImage(canvas, 0, 0, sw, sh);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(tmp, 0, 0, w, h);
        ctx.restore();
        return;
    }
    if (id === 'mirror') {
        const half = Math.floor(w / 2);
        const tmp = document.createElement('canvas'); tmp.width = half; tmp.height = h;
        tmp.getContext('2d').drawImage(canvas, 0, 0, half, h, 0, 0, half, h);
        ctx.save();
        ctx.globalAlpha = mix;
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(tmp, 0, 0);
        ctx.restore();
        return;
    }
    if (id === 'kaleido') {
        const hw = Math.floor(w / 2), hh = Math.floor(h / 2);
        const q = document.createElement('canvas'); q.width = hw; q.height = hh;
        q.getContext('2d').drawImage(canvas, 0, 0, hw, hh, 0, 0, hw, hh);
        ctx.save();
        ctx.globalAlpha = mix;
        ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(q, 0, 0); ctx.restore();
        ctx.save(); ctx.translate(0, h); ctx.scale(1, -1); ctx.drawImage(q, 0, 0); ctx.restore();
        ctx.save(); ctx.translate(w, h); ctx.scale(-1, -1); ctx.drawImage(q, 0, 0); ctx.restore();
        ctx.restore();
        return;
    }
    if (id === 'halftone') {
        const img = ctx.getImageData(0, 0, w, h);
        const d = img.data;
        const step = Math.max(5, Math.round(Math.max(w, h) * (0.008 + mix * 0.012)));
        const out = document.createElement('canvas'); out.width = w; out.height = h;
        const octx = out.getContext('2d');
        octx.fillStyle = '#f8f6f0';
        octx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += step) {
            for (let x = 0; x < w; x += step) {
                const i = (Math.min(h - 1, y) * w + Math.min(w - 1, x)) * 4;
                const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
                const rad = (1 - lum) * step * 0.56;
                if (rad > 0.4) {
                    octx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
                    octx.beginPath();
                    octx.arc(x + step / 2, y + step / 2, rad, 0, Math.PI * 2);
                    octx.fill();
                }
            }
        }
        ctx.save();
        ctx.globalAlpha = mix;
        ctx.drawImage(out, 0, 0);
        ctx.restore();
        return;
    }

    // Pixel-level FX
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    if (id === 'glitch') {
        const src = new Uint8ClampedArray(d);
        const shift = Math.max(3, Math.round(w * 0.018 * mix));
        for (let y = 0; y < h; y++) {
            const band = Math.sin(y * 0.09) > 0.72 ? Math.round(Math.sin(y * 0.3) * shift * 2) : 0;
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                const rx = clamp(x + shift + band, 0, w - 1);
                const bx = clamp(x - shift + band, 0, w - 1);
                const gx = clamp(x + band, 0, w - 1);
                d[i] = src[(y * w + rx) * 4];
                d[i + 1] = src[(y * w + gx) * 4 + 1];
                d[i + 2] = src[(y * w + bx) * 4 + 2];
            }
        }
        ctx.putImageData(img, 0, 0);
        return;
    }

    if (id === 'sketch' || id === 'neonEdge' || id === 'emboss') {
        const src = new Uint8ClampedArray(d);
        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const i = (y * w + x) * 4;
                if (src[i + 3] === 0) continue;
                const lL = 0.3 * src[i - 4] + 0.59 * src[i - 3] + 0.11 * src[i - 2];
                const lR = 0.3 * src[i + 4] + 0.59 * src[i + 5] + 0.11 * src[i + 6];
                const lT = 0.3 * src[i - w * 4] + 0.59 * src[i - w * 4 + 1] + 0.11 * src[i - w * 4 + 2];
                const lB = 0.3 * src[i + w * 4] + 0.59 * src[i + w * 4 + 1] + 0.11 * src[i + w * 4 + 2];
                let nr, ng, nb;
                if (id === 'sketch') {
                    const edge = clamp(255 - Math.hypot(lR - lL, lB - lT) * 2.6);
                    nr = ng = nb = edge;
                } else if (id === 'emboss') {
                    const v = clamp(128 + (lR - lL) + (lB - lT));
                    nr = ng = nb = v;
                } else {
                    // Neon edge colored by original hue
                    const mag = clamp(Math.hypot(lR - lL, lB - lT) * 2.4) / 255;
                    nr = clamp(src[i] * mag * 1.9);
                    ng = clamp(src[i + 1] * mag * 1.9);
                    nb = clamp(src[i + 2] * mag * 1.9);
                }
                d[i] = src[i] + (nr - src[i]) * mix;
                d[i + 1] = src[i + 1] + (ng - src[i + 1]) * mix;
                d[i + 2] = src[i + 2] + (nb - src[i + 2]) * mix;
            }
        }
        ctx.putImageData(img, 0, 0);
        return;
    }

    if (id === 'oil') {
        // Fast quantized painterly pass
        const src = new Uint8ClampedArray(d);
        const rad = Math.max(1, Math.min(3, Math.round(1 + mix * 2)));
        const levels = 12;
        const binCount = new Int32Array(levels);
        const binR = new Int32Array(levels);
        const binG = new Int32Array(levels);
        const binB = new Int32Array(levels);
        for (let y = rad; y < h - rad; y++) {
            for (let x = rad; x < w - rad; x++) {
                binCount.fill(0); binR.fill(0); binG.fill(0); binB.fill(0);
                let bestBin = 0, bestCount = 0;
                for (let dy = -rad; dy <= rad; dy++) {
                    const row = (y + dy) * w;
                    for (let dx = -rad; dx <= rad; dx++) {
                        const j = (row + x + dx) * 4;
                        const pr = src[j], pg = src[j + 1], pb = src[j + 2];
                        const bIdx = Math.min(levels - 1, (((pr + pg + pb) / 3) * levels / 256) | 0);
                        const c = ++binCount[bIdx];
                        binR[bIdx] += pr; binG[bIdx] += pg; binB[bIdx] += pb;
                        if (c > bestCount) { bestCount = c; bestBin = bIdx; }
                    }
                }
                const i = (y * w + x) * 4;
                const nr = binR[bestBin] / bestCount;
                const ng = binG[bestBin] / bestCount;
                const nb = binB[bestBin] / bestCount;
                d[i] = src[i] + (nr - src[i]) * mix;
                d[i + 1] = src[i + 1] + (ng - src[i + 1]) * mix;
                d[i + 2] = src[i + 2] + (nb - src[i + 2]) * mix;
            }
        }
        ctx.putImageData(img, 0, 0);
        return;
    }

    const dc1 = hexToRgb(c1Hex), dc2 = hexToRgb(c2Hex);

    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        let nr = r, ng = g, nb = b;

        switch (id) {
            case 'vivid':
                nr = lum + (r - lum) * 1.42;
                ng = lum + (g - lum) * 1.42;
                nb = lum + (b - lum) * 1.42;
                nr = (nr - 128) * 1.12 + 128;
                ng = (ng - 128) * 1.12 + 128;
                nb = (nb - 128) * 1.12 + 128;
                break;
            case 'cinema':
                nr = r * 1.06 + 6;
                ng = g * 0.98 + 4;
                nb = b * 0.92 + 14;
                nr = (nr - 128) * 1.18 + 128;
                ng = (ng - 128) * 1.16 + 128;
                nb = (nb - 128) * 1.12 + 128;
                break;
            case 'vintage':
                nr = r * 0.92 + g * 0.14 + 22;
                ng = g * 0.9 + r * 0.08 + 16;
                nb = b * 0.72 + r * 0.08 + 24;
                break;
            case 'polaroid':
                nr = r * 1.12 + 10;
                ng = g * 1.04 + 6;
                nb = b * 0.88 + 18;
                break;
            case 'warmGold':
                nr = r * 1.14 + 12;
                ng = g * 1.04 + 4;
                nb = b * 0.84;
                break;
            case 'coolFuji':
                nr = r * 0.92;
                ng = g * 1.04 + 5;
                nb = b * 1.14 + 10;
                break;
            case 'tealOrange': {
                const t = lum / 255;
                nr = r + (t > 0.45 ? 36 * t : -22 * (1 - t));
                ng = g + (t > 0.45 ? 6 : 12 * (1 - t));
                nb = b + (t > 0.45 ? -28 * t : 38 * (1 - t));
                break;
            }
            case 'cyberpunk':
                nr = r * 1.2 + b * 0.18;
                ng = g * 0.82 + b * 0.25;
                nb = b * 1.32 + r * 0.14;
                break;
            case 'pastel':
                nr = r * 0.8 + 46;
                ng = g * 0.8 + 42;
                nb = b * 0.82 + 48;
                break;
            case 'fadeFilm':
                nr = r * 0.84 + 28;
                ng = g * 0.84 + 26;
                nb = b * 0.84 + 30;
                break;
            case 'dramatic':
                nr = lum + (r - lum) * 0.72;
                ng = lum + (g - lum) * 0.72;
                nb = lum + (b - lum) * 0.72;
                nr = (nr - 128) * 1.38 + 122;
                ng = (ng - 128) * 1.38 + 122;
                nb = (nb - 128) * 1.38 + 124;
                break;
            case 'noir': {
                const v = clamp((lum - 128) * 1.45 + 118);
                nr = ng = nb = v;
                break;
            }
            case 'silver': {
                const v = clamp(lum * 1.08 + 6);
                nr = v; ng = v; nb = clamp(v + 6);
                break;
            }
            case 'bwHigh': {
                const v = clamp((lum - 128) * 1.85 + 128);
                nr = ng = nb = v;
                break;
            }
            case 'sepia':
                nr = r * 0.393 + g * 0.769 + b * 0.189;
                ng = r * 0.349 + g * 0.686 + b * 0.168;
                nb = r * 0.272 + g * 0.534 + b * 0.131;
                break;
            case 'cyanotype': {
                const t = lum / 255;
                nr = 10 + t * 210;
                ng = 36 + t * 214;
                nb = 74 + t * 181;
                break;
            }
            case 'duotone': {
                const t = lum / 255;
                nr = dc1[0] + (dc2[0] - dc1[0]) * t;
                ng = dc1[1] + (dc2[1] - dc1[1]) * t;
                nb = dc1[2] + (dc2[2] - dc1[2]) * t;
                break;
            }
            case 'posterize': {
                const step = 255 / 4;
                nr = Math.round(r / step) * step;
                ng = Math.round(g / step) * step;
                nb = Math.round(b / step) * step;
                break;
            }
        }

        d[i] = clamp(r + (clamp(nr) - r) * mix);
        d[i + 1] = clamp(g + (clamp(ng) - g) * mix);
        d[i + 2] = clamp(b + (clamp(nb) - b) * mix);
    }
    ctx.putImageData(img, 0, 0);
}

// =====================================================================
// AUTO-ENHANCE (Histogram Percentile Stretch)
// =====================================================================
export function computeAutoEnhance(canvas) {
    const w = Math.min(240, canvas.width);
    const h = Math.max(1, Math.round(canvas.height * (w / canvas.width)));
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let sumLum = 0, sumSat = 0, count = 0;
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        hist[lum]++;
        sumLum += lum;
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;
        count++;
    }
    if (!count) return defaultAdjustments();
    const avgLum = sumLum / count;
    const avgSat = sumSat / count;
    let acc = 0, p5 = 0, p95 = 255;
    for (let i = 0; i < 256; i++) {
        acc += hist[i];
        if (acc >= count * 0.05 && p5 === 0) p5 = i;
        if (acc >= count * 0.95) { p95 = i; break; }
    }
    const spread = Math.max(30, p95 - p5);
    return {
        ...defaultAdjustments(),
        brightness: Math.round(clamp((126 - avgLum) * 0.25, -24, 24)),
        contrast: Math.round(clamp((205 - spread) * 0.22, -10, 32)),
        vibrance: Math.round(clamp((0.42 - avgSat) * 85, 0, 35)),
        clarity: 14,
        sharpen: 16
    };
}

// =====================================================================
// PENNELLI PIXEL: LIQUIFY, CLONE, RITOCCO (SMOOTH / WHITEN / SMUDGE / HEAL)
// =====================================================================
export function applyLiquifyBrush(ctx, x, y, dx, dy, radius, strength, mode) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const r = Math.max(8, Math.round(radius));
    const x0 = Math.max(0, Math.floor(x - r));
    const y0 = Math.max(0, Math.floor(y - r));
    const x1 = Math.min(w, Math.ceil(x + r));
    const y1 = Math.min(h, Math.ceil(y + r));
    const bw = x1 - x0, bh = y1 - y0;
    if (bw <= 2 || bh <= 2) return;

    const img = ctx.getImageData(x0, y0, bw, bh);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;
    const r2 = r * r;
    const str = clamp(strength, 0.05, 1);

    for (let py = 0; py < bh; py++) {
        const wy = y0 + py - y;
        for (let px = 0; px < bw; px++) {
            const wx = x0 + px - x;
            const d2 = wx * wx + wy * wy;
            if (d2 >= r2) continue;
            const dist = Math.sqrt(d2);
            const norm = 1 - dist / r;
            const falloff = norm * norm;
            let sx = px, sy = py;

            if (mode === 'push') {
                sx = px - dx * falloff * str * 1.1;
                sy = py - dy * falloff * str * 1.1;
            } else if (mode === 'bloat') {
                const factor = 1 - falloff * 0.35 * str;
                sx = (x - x0) + wx * factor;
                sy = (y - y0) + wy * factor;
            } else if (mode === 'pinch') {
                const factor = 1 + falloff * 0.42 * str;
                sx = (x - x0) + wx * factor;
                sy = (y - y0) + wy * factor;
            } else if (mode === 'swirlCW' || mode === 'swirlCCW') {
                const angle = (mode === 'swirlCW' ? 1 : -1) * falloff * 0.55 * str;
                const ca = Math.cos(angle), sa = Math.sin(angle);
                sx = (x - x0) + wx * ca - wy * sa;
                sy = (y - y0) + wx * sa + wy * ca;
            }

            // Bilinear sample
            const ix = clamp(Math.floor(sx), 0, bw - 2);
            const iy = clamp(Math.floor(sy), 0, bh - 2);
            const fx = clamp(sx - ix, 0, 1);
            const fy = clamp(sy - iy, 0, 1);
            const i00 = (iy * bw + ix) * 4;
            const i10 = i00 + 4;
            const i01 = i00 + bw * 4;
            const i11 = i01 + 4;
            const outIdx = (py * bw + px) * 4;
            for (let c = 0; c < 4; c++) {
                const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
                const bot = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
                dst[outIdx + c] = top * (1 - fy) + bot * fy;
            }
        }
    }
    ctx.putImageData(img, x0, y0);
}

export function applyRetouchBrush(ctx, x, y, dx, dy, radius, strength, mode, cloneOffset = null) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const r = Math.max(6, Math.round(radius));
    const x0 = Math.max(0, Math.floor(x - r));
    const y0 = Math.max(0, Math.floor(y - r));
    const x1 = Math.min(w, Math.ceil(x + r));
    const y1 = Math.min(h, Math.ceil(y + r));
    const bw = x1 - x0, bh = y1 - y0;
    if (bw <= 2 || bh <= 2) return;

    if (mode === 'clone' && cloneOffset) {
        const sx = x + cloneOffset.dx;
        const sy = y + cloneOffset.dy;
        const tmp = document.createElement('canvas'); tmp.width = bw; tmp.height = bh;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(ctx.canvas, sx - (x - x0), sy - (y - y0), bw, bh, 0, 0, bw, bh);
        const mask = document.createElement('canvas'); mask.width = bw; mask.height = bh;
        const mctx = mask.getContext('2d');
        const cx = x - x0, cy = y - y0;
        const g = mctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = g;
        mctx.fillRect(0, 0, bw, bh);
        tctx.globalCompositeOperation = 'destination-in';
        tctx.drawImage(mask, 0, 0);
        ctx.drawImage(tmp, x0, y0);
        return;
    }

    const img = ctx.getImageData(x0, y0, bw, bh);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;
    const r2 = r * r;

    if (mode === 'smooth' || mode === 'heal') {
        const step = mode === 'heal' ? Math.max(2, Math.round(r * 0.28)) : 2;
        for (let py = 0; py < bh; py++) {
            const wy = y0 + py - y;
            for (let px = 0; px < bw; px++) {
                const wx = x0 + px - x;
                const d2 = wx * wx + wy * wy;
                if (d2 >= r2) continue;
                const fall = (1 - Math.sqrt(d2) / r) * strength;
                const idx = (py * bw + px) * 4;
                const cr = src[idx], cg = src[idx + 1], cb = src[idx + 2];
                let sr = 0, sg = 0, sb = 0, wSum = 0;
                for (let oy = -step; oy <= step; oy += Math.max(1, step >> 1)) {
                    const ny = clamp(py + oy, 0, bh - 1);
                    for (let ox = -step; ox <= step; ox += Math.max(1, step >> 1)) {
                        const nx = clamp(px + ox, 0, bw - 1);
                        const j = (ny * bw + nx) * 4;
                        // Edge-preserving bilateral weight for skin smooth
                        const diff = Math.abs(src[j] - cr) + Math.abs(src[j + 1] - cg) + Math.abs(src[j + 2] - cb);
                        const wt = mode === 'heal' ? 1 : Math.exp(-diff / 95);
                        sr += src[j] * wt; sg += src[j + 1] * wt; sb += src[j + 2] * wt; wSum += wt;
                    }
                }
                if (wSum > 0) {
                    dst[idx] = cr + (sr / wSum - cr) * fall;
                    dst[idx + 1] = cg + (sg / wSum - cg) * fall;
                    dst[idx + 2] = cb + (sb / wSum - cb) * fall;
                }
            }
        }
    } else if (mode === 'whiten') {
        for (let py = 0; py < bh; py++) {
            const wy = y0 + py - y;
            for (let px = 0; px < bw; px++) {
                const wx = x0 + px - x;
                const d2 = wx * wx + wy * wy;
                if (d2 >= r2) continue;
                const fall = (1 - Math.sqrt(d2) / r) * strength * 0.35;
                const idx = (py * bw + px) * 4;
                const lum = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
                const boost = clamp(lum + 38);
                dst[idx] = clamp(src[idx] + (boost - src[idx]) * fall + 14 * fall);
                dst[idx + 1] = clamp(src[idx + 1] + (boost - src[idx + 1]) * fall + 16 * fall);
                dst[idx + 2] = clamp(src[idx + 2] + (boost - src[idx + 2]) * fall + 20 * fall);
            }
        }
    } else if (mode === 'detail') {
        for (let py = 1; py < bh - 1; py++) {
            const wy = y0 + py - y;
            for (let px = 1; px < bw - 1; px++) {
                const wx = x0 + px - x;
                const d2 = wx * wx + wy * wy;
                if (d2 >= r2) continue;
                const fall = (1 - Math.sqrt(d2) / r) * strength * 0.9;
                const idx = (py * bw + px) * 4;
                for (let c = 0; c < 3; c++) {
                    const avg = (src[idx - 4 + c] + src[idx + 4 + c] + src[idx - bw * 4 + c] + src[idx + bw * 4 + c]) * 0.25;
                    dst[idx + c] = clamp(src[idx + c] + (src[idx + c] - avg) * fall);
                }
            }
        }
    } else if (mode === 'smudge') {
        for (let py = 0; py < bh; py++) {
            const wy = y0 + py - y;
            for (let px = 0; px < bw; px++) {
                const wx = x0 + px - x;
                const d2 = wx * wx + wy * wy;
                if (d2 >= r2) continue;
                const fall = (1 - Math.sqrt(d2) / r) * strength * 0.72;
                const sx = clamp(Math.round(px - dx * 0.85), 0, bw - 1);
                const sy = clamp(Math.round(py - dy * 0.85), 0, bh - 1);
                const sIdx = (sy * bw + sx) * 4;
                const idx = (py * bw + px) * 4;
                for (let c = 0; c < 3; c++) {
                    dst[idx + c] = src[idx + c] * (1 - fall) + src[sIdx + c] * fall;
                }
            }
        }
    }
    ctx.putImageData(img, x0, y0);
}

// =====================================================================
// CUTOUT / RIMOZIONE SFONDO & SECCHIELLO (FLOOD FILL / MAGIC WAND)
// =====================================================================
export function magicWandErase(ctx, startX, startY, tolerance = 32, feather = 8) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const sx = clamp(Math.round(startX), 0, w - 1);
    const sy = clamp(Math.round(startY), 0, h - 1);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const si = (sy * w + sx) * 4;
    if (d[si + 3] === 0) return;

    const tr = d[si], tg = d[si + 1], tb = d[si + 2];
    const tolSq = (tolerance * 2.55) ** 2;
    const softSq = ((tolerance + feather) * 2.55) ** 2;
    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    let sp = 0;
    stack[sp++] = sy * w + sx;
    visited[sy * w + sx] = 1;

    while (sp > 0) {
        const pos = stack[--sp];
        const i = pos * 4;
        const dr = d[i] - tr, dg = d[i + 1] - tg, db = d[i + 2] - tb;
        const distSq = dr * dr + dg * dg + db * db;
        if (distSq <= tolSq) {
            d[i + 3] = 0;
        } else if (distSq <= softSq && feather > 0) {
            const t = (Math.sqrt(distSq) - Math.sqrt(tolSq)) / Math.max(1, Math.sqrt(softSq) - Math.sqrt(tolSq));
            d[i + 3] = Math.round(d[i + 3] * t);
            continue;
        } else {
            continue;
        }
        const x = pos % w, y = (pos / w) | 0;
        if (x > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack[sp++] = pos - 1; }
        if (x < w - 1 && !visited[pos + 1]) { visited[pos + 1] = 1; stack[sp++] = pos + 1; }
        if (y > 0 && !visited[pos - w]) { visited[pos - w] = 1; stack[sp++] = pos - w; }
        if (y < h - 1 && !visited[pos + w]) { visited[pos + w] = 1; stack[sp++] = pos + w; }
    }
    ctx.putImageData(img, 0, 0);
}

// Rimozione sfondo automatica basata su campionamento del perimetro + flood connect
export function smartRemoveBackground(ctx, tolerance = 34, feather = 10) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    // Campiona 4 angoli + punti lungo i bordi per colore medio dello sfondo
    const seeds = [
        [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1],
        [w >> 1, 0], [w >> 1, h - 1], [0, h >> 1], [w - 1, h >> 1]
    ];
    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    const tolSq = (tolerance * 2.6) ** 2;
    const softSq = ((tolerance + feather) * 2.6) ** 2;

    for (const [sx, sy] of seeds) {
        const startPos = sy * w + sx;
        if (visited[startPos]) continue;
        const si = startPos * 4;
        if (d[si + 3] < 20) continue;
        const tr = d[si], tg = d[si + 1], tb = d[si + 2];
        let sp = 0;
        stack[sp++] = startPos;
        visited[startPos] = 1;

        while (sp > 0) {
            const pos = stack[--sp];
            const i = pos * 4;
            const dr = d[i] - tr, dg = d[i + 1] - tg, db = d[i + 2] - tb;
            const distSq = dr * dr + dg * dg + db * db;
            if (distSq <= tolSq) {
                d[i + 3] = 0;
            } else if (distSq <= softSq && feather > 0) {
                const t = (Math.sqrt(distSq) - Math.sqrt(tolSq)) / Math.max(1, Math.sqrt(softSq) - Math.sqrt(tolSq));
                d[i + 3] = Math.min(d[i + 3], Math.round(d[i + 3] * t));
                continue;
            } else {
                continue;
            }
            const x = pos % w, y = (pos / w) | 0;
            if (x > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack[sp++] = pos - 1; }
            if (x < w - 1 && !visited[pos + 1]) { visited[pos + 1] = 1; stack[sp++] = pos + 1; }
            if (y > 0 && !visited[pos - w]) { visited[pos - w] = 1; stack[sp++] = pos - w; }
            if (y < h - 1 && !visited[pos + w]) { visited[pos + w] = 1; stack[sp++] = pos + w; }
        }
    }
    ctx.putImageData(img, 0, 0);
}

// Flood fill (Secchiello per il livello disegno)
export function bucketFloodFill(ctx, startX, startY, hexColor, opacity = 1, tolerance = 28) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const sx = clamp(Math.round(startX), 0, w - 1);
    const sy = clamp(Math.round(startY), 0, h - 1);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const [fr, fg, fb] = hexToRgb(hexColor);
    const fa = Math.round(clamp(opacity, 0, 1) * 255);
    const si = (sy * w + sx) * 4;
    const tr = d[si], tg = d[si + 1], tb = d[si + 2], ta = d[si + 3];
    if (Math.abs(tr - fr) < 4 && Math.abs(tg - fg) < 4 && Math.abs(tb - fb) < 4 && Math.abs(ta - fa) < 4) return;

    const tol = tolerance * 3;
    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    let sp = 0;
    stack[sp++] = sy * w + sx;
    visited[sy * w + sx] = 1;

    while (sp > 0) {
        const pos = stack[--sp];
        const i = pos * 4;
        const diff = Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) + Math.abs(d[i + 3] - ta);
        if (diff > tol) continue;
        d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = fa;
        const x = pos % w, y = (pos / w) | 0;
        if (x > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack[sp++] = pos - 1; }
        if (x < w - 1 && !visited[pos + 1]) { visited[pos + 1] = 1; stack[sp++] = pos + 1; }
        if (y > 0 && !visited[pos - w]) { visited[pos - w] = 1; stack[sp++] = pos - w; }
        if (y < h - 1 && !visited[pos + w]) { visited[pos + w] = 1; stack[sp++] = pos + w; }
    }
    ctx.putImageData(img, 0, 0);
}
