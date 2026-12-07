// =====================================================================
// PixStudio — Collage Maker & Modelli Modificabili (Templates)
// =====================================================================

export const COLLAGE_LAYOUTS = [
    { id: '2v', name: '2 Vert.', cells: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }] },
    { id: '2h', name: '2 Oriz.', cells: [{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }] },
    { id: '3left', name: '3 Hero', cells: [{ x: 0, y: 0, w: 0.55, h: 1 }, { x: 0.55, y: 0, w: 0.45, h: 0.5 }, { x: 0.55, y: 0.5, w: 0.45, h: 0.5 }] },
    { id: '3cols', name: '3 Col.', cells: [{ x: 0, y: 0, w: 1 / 3, h: 1 }, { x: 1 / 3, y: 0, w: 1 / 3, h: 1 }, { x: 2 / 3, y: 0, w: 1 / 3, h: 1 }] },
    { id: '3top', name: '3 Top', cells: [{ x: 0, y: 0, w: 1, h: 0.55 }, { x: 0, y: 0.55, w: 0.5, h: 0.45 }, { x: 0.5, y: 0.55, w: 0.5, h: 0.45 }] },
    { id: '4grid', name: '2×2', cells: [{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }] },
    { id: '4mosaic', name: '4 Mosaico', cells: [{ x: 0, y: 0, w: 0.62, h: 0.6 }, { x: 0.62, y: 0, w: 0.38, h: 0.6 }, { x: 0, y: 0.6, w: 0.38, h: 0.4 }, { x: 0.38, y: 0.6, w: 0.62, h: 0.4 }] },
    { id: '6grid', name: '3×2', cells: [
        { x: 0, y: 0, w: 1 / 3, h: 0.5 }, { x: 1 / 3, y: 0, w: 1 / 3, h: 0.5 }, { x: 2 / 3, y: 0, w: 1 / 3, h: 0.5 },
        { x: 0, y: 0.5, w: 1 / 3, h: 0.5 }, { x: 1 / 3, y: 0.5, w: 1 / 3, h: 0.5 }, { x: 2 / 3, y: 0.5, w: 1 / 3, h: 0.5 }
    ] },
    { id: '9grid', name: '3×3', cells: Array.from({ length: 9 }, (_, i) => ({ x: (i % 3) / 3, y: Math.floor(i / 3) / 3, w: 1 / 3, h: 1 / 3 })) }
];

export const COLLAGE_RATIOS = [
    { id: '1:1', w: 1200, h: 1200 },
    { id: '4:5', w: 1080, h: 1350 },
    { id: '9:16', w: 1080, h: 1920 },
    { id: '16:9', w: 1600, h: 900 },
    { id: '3:2', w: 1500, h: 1000 }
];

export function renderCollageCanvas(canvas, state, highlightIndex = -1) {
    const ratio = COLLAGE_RATIOS.find(r => r.id === state.ratio) || COLLAGE_RATIOS[0];
    const layout = COLLAGE_LAYOUTS.find(l => l.id === state.layout) || COLLAGE_LAYOUTS[5];
    canvas.width = ratio.w;
    canvas.height = ratio.h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = state.bgColor || '#121216';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const gap = (state.gap ?? 16) * (canvas.width / 1000);
    const radius = (state.radius ?? 14) * (canvas.width / 1000);

    layout.cells.forEach((cell, idx) => {
        const cx = gap + cell.x * (canvas.width - gap);
        const cy = gap + cell.y * (canvas.height - gap);
        const cw = cell.w * (canvas.width - gap) - gap;
        const ch = cell.h * (canvas.height - gap) - gap;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx, cy, Math.max(2, cw), Math.max(2, ch), radius);
        ctx.clip();

        const img = state.images[idx];
        if (img) {
            const iw = img.naturalWidth || img.width;
            const ih = img.naturalHeight || img.height;
            // Posizione e zoom scelti dall'utente (la foto copre sempre tutta la casella)
            const o = (state.offsets ||= [])[idx] ||= { x: 0, y: 0, zoom: 1 };
            o.zoom = Math.min(4, Math.max(1, o.zoom || 1));
            const scale = Math.max(cw / iw, ch / ih) * o.zoom;
            const dw = iw * scale, dh = ih * scale;
            const maxX = (dw - cw) / 2, maxY = (dh - ch) / 2;
            o.x = Math.min(maxX, Math.max(-maxX, o.x || 0));
            o.y = Math.min(maxY, Math.max(-maxY, o.y || 0));
            ctx.drawImage(img, cx + (cw - dw) / 2 + o.x, cy + (ch - dh) / 2 + o.y, dw, dh);
        } else {
            ctx.fillStyle = '#25252d';
            ctx.fillRect(cx, cy, cw, ch);
            ctx.strokeStyle = 'rgba(255,255,255,0.16)';
            ctx.lineWidth = Math.max(2, canvas.width * 0.003);
            ctx.setLineDash([12, 10]);
            ctx.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.font = `700 ${Math.round(Math.min(cw, ch) * 0.14)}px -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`+ Foto ${idx + 1}`, cx + cw / 2, cy + ch / 2);
        }
        ctx.restore();

        if (idx === highlightIndex) {
            ctx.save();
            ctx.strokeStyle = state.accent || '#1DB954';
            ctx.lineWidth = Math.max(4, canvas.width * 0.007);
            ctx.beginPath();
            ctx.roundRect(cx, cy, cw, ch, radius);
            ctx.stroke();
            ctx.restore();
        }
    });
}

export function hitTestCollageCell(canvas, state, canvasX, canvasY) {
    const layout = COLLAGE_LAYOUTS.find(l => l.id === state.layout) || COLLAGE_LAYOUTS[5];
    const gap = (state.gap ?? 16) * (canvas.width / 1000);
    for (let idx = 0; idx < layout.cells.length; idx++) {
        const cell = layout.cells[idx];
        const cx = gap + cell.x * (canvas.width - gap);
        const cy = gap + cell.y * (canvas.height - gap);
        const cw = cell.w * (canvas.width - gap) - gap;
        const ch = cell.h * (canvas.height - gap) - gap;
        if (canvasX >= cx && canvasX <= cx + cw && canvasY >= cy && canvasY <= cy + ch) return idx;
    }
    return -1;
}

export const TEMPLATES = [
    {
        id: 'storyQuote', it: 'Story Citazione', en: 'Story Quote', dim: '1080×1920',
        previewBg: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)', previewLabel: '“CREATE”',
        build(uid) {
            return {
                width: 1080, height: 1920,
                bg: { type: 'gradient', c1: '#0f2027', c2: '#2c5364' },
                layers: [
                    { id: uid(), type: 'shape', name: 'Cornice', shapeType: 'roundRect', x: 540, y: 960, w: 860, h: 1260, fillEnabled: false, strokeColor: '#ffffff', strokeWidth: 6, opacity: 0.35, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'sticker', name: 'Sparkle', svgId: 'sparkle', color: '#1DB954', x: 540, y: 520, w: 120, h: 120, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Titolo', text: 'CREA SENZA\nLIMITI', font: 'bold', fontSize: 112, color: '#ffffff', align: 'center', letterSpacing: 4, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 18, shadowColor: 'rgba(0,0,0,0.45)', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 940, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Tag', text: '@KODASTUDIO', font: 'mono', fontSize: 38, color: '#1DB954', align: 'center', letterSpacing: 6, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 0, shadowColor: '#000000', bgEnabled: true, bgColor: 'rgba(0,0,0,0.45)', curve: 0, x: 540, y: 1360, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    },
    {
        id: 'socialPost', it: 'Post Promo', en: 'Promo Post', dim: '1080×1080',
        previewBg: 'linear-gradient(135deg, #ff416c, #ff4b2b)', previewLabel: 'NEW DROP',
        build(uid) {
            return {
                width: 1080, height: 1080,
                bg: { type: 'gradient', c1: '#ff416c', c2: '#ff4b2b' },
                layers: [
                    { id: uid(), type: 'shape', name: 'Cerchio Deco', shapeType: 'circle', x: 860, y: 220, w: 460, h: 460, fillEnabled: true, fillColor: '#ffffff', strokeWidth: 0, opacity: 0.14, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'callout', name: 'Badge', calloutType: 'tag', text: 'NUOVO', font: 'modern', fontSize: 36, fillColor: '#111111', textColor: '#ffffff', strokeWidth: 0, strokeColor: '#000000', x: 540, y: 270, w: 280, h: 86, opacity: 1, rotation: -4, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Titolo', text: 'LIMITED\nEDITION', font: 'bold', fontSize: 132, color: '#ffffff', align: 'center', letterSpacing: 3, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 24, shadowColor: 'rgba(0,0,0,0.35)', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 560, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Sottotitolo', text: 'Tocca per modificare il testo', font: 'modern', fontSize: 36, color: '#fff3f0', align: 'center', letterSpacing: 1, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 0, shadowColor: '#000000', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 840, opacity: 0.9, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    },
    {
        id: 'ytThumb', it: 'Miniatura Video', en: 'Video Thumb', dim: '1280×720',
        previewBg: 'linear-gradient(135deg, #141e30, #243b55)', previewLabel: '▶ PLAY',
        build(uid) {
            return {
                width: 1280, height: 720,
                bg: { type: 'gradient', c1: '#11131a', c2: '#233554' },
                layers: [
                    { id: uid(), type: 'shape', name: 'Barra Accent', shapeType: 'rect', x: 110, y: 360, w: 18, h: 420, fillEnabled: true, fillColor: '#1DB954', strokeWidth: 0, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Titolo', text: 'GUIDA\nCOMPLETA', font: 'bold', fontSize: 128, color: '#ffffff', align: 'left', letterSpacing: 2, strokeWidth: 8, strokeColor: '#000000', shadowBlur: 20, shadowColor: 'rgba(0,0,0,0.65)', bgEnabled: false, bgColor: '#000000', curve: 0, x: 460, y: 340, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'sticker', name: 'Fulmine', svgId: 'bolt', color: '#ffd166', x: 1050, y: 360, w: 220, h: 220, opacity: 0.95, rotation: 10, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    },
    {
        id: 'neonPoster', it: 'Poster Neon', en: 'Neon Poster', dim: '1080×1350',
        previewBg: 'linear-gradient(135deg, #1a0b2e, #5f0a87)', previewLabel: 'NEON',
        build(uid) {
            return {
                width: 1080, height: 1350,
                bg: { type: 'gradient', c1: '#0d0618', c2: '#3c096c' },
                layers: [
                    { id: uid(), type: 'shape', name: 'Anello', shapeType: 'circle', x: 540, y: 640, w: 680, h: 680, fillEnabled: false, strokeColor: '#ff4ecd', strokeWidth: 16, opacity: 0.85, rotation: 0, scaleX: 1, scaleY: 1, blend: 'screen', visible: true },
                    { id: uid(), type: 'text', name: 'Arco', text: 'NIGHT EDITION', font: 'modern', fontSize: 74, color: '#00f5d4', align: 'center', letterSpacing: 8, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 24, shadowColor: '#00f5d4', bgEnabled: false, bgColor: '#000000', curve: 28, x: 540, y: 370, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Centro', text: '2026', font: 'bold', fontSize: 196, color: '#ffffff', align: 'center', letterSpacing: 6, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 30, shadowColor: '#ff4ecd', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 660, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    },
    {
        id: 'minimalCard', it: 'Card Minimal', en: 'Minimal Card', dim: '1080×1080',
        previewBg: 'linear-gradient(135deg, #f3f0ea, #ded7c9)', previewLabel: 'STUDIO',
        build(uid) {
            return {
                width: 1080, height: 1080,
                bg: { type: 'solid', c1: '#f4f0e8' },
                layers: [
                    { id: uid(), type: 'shape', name: 'Arco', shapeType: 'arch', x: 540, y: 540, w: 720, h: 820, fillEnabled: true, fillColor: '#e2d9c8', strokeWidth: 0, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Titolo', text: 'Minimal\nAesthetic', font: 'serif', fontSize: 104, color: '#1b1a18', align: 'center', letterSpacing: 1, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 0, shadowColor: '#000000', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 510, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'text', name: 'Sub', text: 'DESIGN COLLECTION', font: 'thin', fontSize: 32, color: '#5c5548', align: 'center', letterSpacing: 10, strokeWidth: 0, strokeColor: '#000000', shadowBlur: 0, shadowColor: '#000000', bgEnabled: false, bgColor: '#000000', curve: 0, x: 540, y: 740, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    },
    {
        id: 'comicMeme', it: 'Fumetto / Meme', en: 'Comic / Meme', dim: '1080×1080',
        previewBg: 'linear-gradient(135deg, #f7971e, #ffd200)', previewLabel: 'BOOM!',
        build(uid) {
            return {
                width: 1080, height: 1080,
                bg: { type: 'gradient', c1: '#f7971e', c2: '#ffd200' },
                layers: [
                    { id: uid(), type: 'callout', name: 'Urlo', calloutType: 'shout', text: 'BOOM!', font: 'bold', fontSize: 104, fillColor: '#ffffff', textColor: '#e63946', strokeWidth: 10, strokeColor: '#111111', x: 540, y: 460, w: 680, h: 480, opacity: 1, rotation: -6, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true },
                    { id: uid(), type: 'callout', name: 'Fumetto', calloutType: 'speech', text: 'Aggiungi la tua foto!', font: 'modern', fontSize: 40, fillColor: '#111111', textColor: '#ffffff', strokeWidth: 0, strokeColor: '#000000', x: 540, y: 860, w: 580, h: 170, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true }
                ]
            };
        }
    }
];
