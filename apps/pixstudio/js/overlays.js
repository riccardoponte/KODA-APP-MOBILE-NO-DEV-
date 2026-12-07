// =====================================================================
// PixStudio — Motore Livelli, Testo, Fumetti, Forme, Sticker, Pennelli,
// Cornici, Maschere, Light Leaks e Controlli Trasformazione
// =====================================================================

export const FONT_FAMILIES = [
    { id: 'modern', label: 'Modern', css: '800 {s}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
    { id: 'bold', label: 'Impact', css: '900 {s}px Impact, "Arial Black", "Segoe UI", sans-serif' },
    { id: 'serif', label: 'Editorial', css: '700 {s}px Georgia, "Times New Roman", serif' },
    { id: 'script', label: 'Script', css: 'italic 600 {s}px "Brush Script MT", "Segoe Script", cursive' },
    { id: 'mono', label: 'Mono', css: '700 {s}px ui-monospace, "Cascadia Code", Consolas, monospace' },
    { id: 'thin', label: 'Light', css: '300 {s}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
    { id: 'rounded', label: 'Rounded', css: '800 {s}px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif' },
    { id: 'retro', label: 'Retro', css: '900 {s}px "Courier New", Courier, monospace' }
];

export const BLEND_MODES = [
    { id: 'source-over', it: 'Normale', en: 'Normal' },
    { id: 'multiply', it: 'Moltiplica', en: 'Multiply' },
    { id: 'screen', it: 'Scolora', en: 'Screen' },
    { id: 'overlay', it: 'Sovrapponi', en: 'Overlay' },
    { id: 'darken', it: 'Scurisci', en: 'Darken' },
    { id: 'lighten', it: 'Schiarisci', en: 'Lighten' },
    { id: 'color-dodge', it: 'Scherma', en: 'Color Dodge' },
    { id: 'color-burn', it: 'Brucia', en: 'Color Burn' },
    { id: 'hard-light', it: 'Luce intensa', en: 'Hard Light' },
    { id: 'soft-light', it: 'Luce soffusa', en: 'Soft Light' },
    { id: 'difference', it: 'Differenza', en: 'Difference' },
    { id: 'hue', it: 'Tonalità', en: 'Hue' },
    { id: 'saturation', it: 'Saturazione', en: 'Saturation' },
    { id: 'luminosity', it: 'Luminosità', en: 'Luminosity' }
];

export const SHAPES_CATALOG = [
    { id: 'rect', it: 'Rettangolo', en: 'Rect' },
    { id: 'roundRect', it: 'Arrotondato', en: 'Rounded' },
    { id: 'circle', it: 'Cerchio', en: 'Circle' },
    { id: 'triangle', it: 'Triangolo', en: 'Triangle' },
    { id: 'star', it: 'Stella', en: 'Star' },
    { id: 'heart', it: 'Cuore', en: 'Heart' },
    { id: 'arrow', it: 'Freccia', en: 'Arrow' },
    { id: 'hexagon', it: 'Esagono', en: 'Hexagon' },
    { id: 'diamond', it: 'Rombo', en: 'Diamond' },
    { id: 'arch', it: 'Arco', en: 'Arch' },
    { id: 'line', it: 'Linea', en: 'Line' }
];

export const CALLOUT_TYPES = [
    { id: 'speech', it: 'Parlato', en: 'Speech' },
    { id: 'thought', it: 'Pensiero', en: 'Thought' },
    { id: 'shout', it: 'Urlo', en: 'Shout' },
    { id: 'tag', it: 'Etichetta', en: 'Tag' }
];

export const SVG_STICKERS = [
    { id: 'sparkle', cat: 'decor', path: '<path d="M32 4l6 22 22 6-22 6-6 22-6-22-22-6 22-6z"/>' },
    { id: 'crown', cat: 'social', path: '<path d="M8 46L14 18l12 12 6-14 6 14 12-12 6 28z"/><rect x="10" y="49" width="44" height="6" rx="3"/>' },
    { id: 'bolt', cat: 'decor', path: '<polygon points="36,4 14,36 30,36 24,60 50,26 34,26"/>' },
    { id: 'heartFill', cat: 'social', path: '<path d="M32 56S8 41 8 22a13 13 0 0 1 24-6.8A13 13 0 0 1 56 22c0 19-24 34-24 34z"/>' },
    { id: 'starBurst', cat: 'social', path: '<polygon points="32,4 38,16 51,11 47,24 60,29 49,38 55,51 41,49 38,61 29,51 17,57 20,44 7,41 17,32 10,20 23,21 25,8"/>' },
    { id: 'arrowCurved', cat: 'decor', path: '<path d="M12 48C14 24 28 16 48 18" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><polyline points="38,8 51,18 39,29" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' },
    { id: 'verified', cat: 'social', path: '<circle cx="32" cy="32" r="24"/><polyline points="21,32 29,40 44,24" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' },
    { id: 'camera', cat: 'decor', path: '<rect x="8" y="18" width="48" height="34" rx="7"/><path d="M22 18l4-7h12l4 7"/><circle cx="32" cy="35" r="10" fill="#111"/><circle cx="32" cy="35" r="5"/>' },
    { id: 'music', cat: 'decor', path: '<path d="M24 46V16l26-6v30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="48" r="8"/><circle cx="44" cy="42" r="8"/>' },
    { id: 'flame', cat: 'social', path: '<path d="M34 6c2 12-10 16-10 28a10 10 0 0 0 20 0c0-8-4-14-10-28zm-2 52c-12 0-20-9-20-21 0-11 7-19 15-27-1 8 4 12 4 12s3-9 11-16c4 10 10 18 10 31 0 12-8 21-20 21z"/>' },
    { id: 'sun', cat: 'nature', path: '<circle cx="32" cy="32" r="13"/><g stroke="currentColor" stroke-width="5" stroke-linecap="round"><line x1="32" y1="6" x2="32" y2="13"/><line x1="32" y1="51" x2="32" y2="58"/><line x1="6" y1="32" x2="13" y2="32"/><line x1="51" y1="32" x2="58" y2="32"/><line x1="14" y1="14" x2="19" y2="19"/><line x1="45" y1="45" x2="50" y2="50"/><line x1="50" y1="14" x2="45" y2="19"/><line x1="19" y1="45" x2="14" y2="50"/></g>' },
    { id: 'moon', cat: 'nature', path: '<path d="M48 39A20 20 0 1 1 25 10a16 16 0 0 0 23 29z"/>' },
    { id: 'leaf', cat: 'nature', path: '<path d="M52 12C26 12 12 28 12 52c24 0 40-14 40-40z"/><path d="M12 52L38 26" stroke="#111" stroke-width="4" stroke-linecap="round"/>' },
    { id: 'frameCorner', cat: 'decor', path: '<path d="M10 24V10h14M40 10h14v14M54 40v14H40M24 54H10V40" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' },
    { id: 'ribbon', cat: 'social', path: '<rect x="6" y="18" width="52" height="24" rx="12"/>' },
    { id: 'target', cat: 'decor', path: '<circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="5"/>' }
];

export const EMOJI_STICKERS = [
    '🔥','✨','❤️','⚡','🎉','👑','💎','🚀','🌟','💯',
    '😎','😍','😂','🤩','🥳','🤯','🙌','👏','🫶','✌️',
    '📸','🎬','🎵','🎨','🌈','☀️','🌙','🦋','🌸','🍀',
    '🏆','🎯','💬','📍','📌','💥','💫','🖤','🤍','💚'
];

export const FRAMES_CATALOG = [
    { id: 'none', it: 'Nessuna', en: 'None' },
    { id: 'minimal', it: 'Minimal', en: 'Minimal' },
    { id: 'polaroid', it: 'Polaroid', en: 'Polaroid' },
    { id: 'film', it: 'Pellicola', en: 'Film Strip' },
    { id: 'neon', it: 'Neon', en: 'Neon Glow' },
    { id: 'gallery', it: 'Galleria', en: 'Gallery' },
    { id: 'gradient', it: 'Sfumata', en: 'Gradient' },
    { id: 'double', it: 'Doppia', en: 'Double' },
    { id: 'rounded', it: 'Card', en: 'Rounded' }
];

export const MASKS_CATALOG = [
    { id: 'none', it: 'Nessuna', en: 'None' },
    { id: 'circle', it: 'Cerchio', en: 'Circle' },
    { id: 'squircle', it: 'Squircle', en: 'Squircle' },
    { id: 'heart', it: 'Cuore', en: 'Heart' },
    { id: 'star', it: 'Stella', en: 'Star' },
    { id: 'hexagon', it: 'Esagono', en: 'Hexagon' },
    { id: 'diamond', it: 'Rombo', en: 'Diamond' },
    { id: 'arch', it: 'Arco', en: 'Arch' }
];

export const LIGHT_LEAKS = [
    { id: 'none', it: 'Nessuno', en: 'None' },
    { id: 'sunflare', it: 'Raggio Sole', en: 'Sun Flare' },
    { id: 'prism', it: 'Prisma', en: 'Prism' },
    { id: 'bokeh', it: 'Bokeh', en: 'Bokeh' },
    { id: 'warmglow', it: 'Luce Calda', en: 'Warm Leak' },
    { id: 'grain', it: 'Grana Film', en: 'Film Grain' },
    { id: 'dust', it: 'Polvere', en: 'Vintage Dust' }
];

export const BRUSH_TYPES = [
    { id: 'soft', it: 'Morbido', en: 'Soft' },
    { id: 'hard', it: 'Penna', en: 'Hard Pen' },
    { id: 'marker', it: 'Evidenzia', en: 'Marker' },
    { id: 'neon', it: 'Neon', en: 'Neon' },
    { id: 'spray', it: 'Spray', en: 'Airbrush' },
    { id: 'calligraphy', it: 'Calligrafia', en: 'Calligraphy' },
    { id: 'dashed', it: 'Tratteggio', en: 'Dashed' },
    { id: 'rainbow', it: 'Arcobaleno', en: 'Rainbow' },
    { id: 'sparkle', it: 'Stelle', en: 'Sparkle' },
    { id: 'eraser', it: 'Gomma', en: 'Eraser' },
    { id: 'bucket', it: 'Secchiello', en: 'Bucket Fill' }
];

const svgImgCache = new Map();
function getSvgStickerImage(svgId, color, onReady) {
    const key = `${svgId}:${color}`;
    const cached = svgImgCache.get(key);
    if (cached) return cached;
    const def = SVG_STICKERS.find(s => s.id === svgId);
    if (!def) return null;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="${color}" color="${color}">${def.path}</svg>`;
    const img = new Image();
    img.onload = () => { if (onReady) onReady(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    svgImgCache.set(key, img);
    return img;
}

export function getFontString(fontId, size) {
    const f = FONT_FAMILIES.find(x => x.id === fontId) || FONT_FAMILIES[0];
    return f.css.replace('{s}', String(Math.max(8, Math.round(size))));
}

export function getLayerBounds(ctx, layer) {
    if (layer.type === 'paint') {
        return { w: layer.canvas?.width || 0, h: layer.canvas?.height || 0 };
    }
    if (layer.type === 'text') {
        ctx.save();
        ctx.font = getFontString(layer.font, layer.fontSize || 64);
        const lines = String(layer.text || 'Testo').split('\n');
        const spacing = layer.letterSpacing || 0;
        let maxW = 40;
        for (const line of lines) {
            const w = ctx.measureText(line).width + Math.max(0, line.length - 1) * spacing;
            if (w > maxW) maxW = w;
        }
        const lineH = (layer.fontSize || 64) * 1.22;
        const h = Math.max(lineH, lines.length * lineH);
        ctx.restore();
        const pad = layer.bgEnabled ? 28 : 14;
        return { w: maxW + pad * 2, h: h + pad };
    }
    return { w: layer.w || 200, h: layer.h || 200 };
}

export function renderLayer(ctx, layer, onAssetLoad) {
    if (!layer || layer.visible === false) return;
    ctx.save();
    ctx.globalAlpha = layer.opacity ?? 1;
    ctx.globalCompositeOperation = layer.blend || 'source-over';

    if (layer.type === 'paint') {
        if (layer.canvas) ctx.drawImage(layer.canvas, 0, 0);
        ctx.restore();
        return;
    }

    ctx.translate(layer.x || 0, layer.y || 0);
    ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
    ctx.scale(layer.scaleX ?? 1, layer.scaleY ?? 1);

    if (layer.type === 'image' && layer.img) {
        const w = layer.w || layer.img.naturalWidth || 200;
        const h = layer.h || layer.img.naturalHeight || 200;
        if (layer.radius > 0) {
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, layer.radius);
            ctx.clip();
        }
        ctx.drawImage(layer.img, -w / 2, -h / 2, w, h);
    } else if (layer.type === 'shape') {
        drawShapeLayer(ctx, layer);
    } else if (layer.type === 'callout') {
        drawCalloutLayer(ctx, layer);
    } else if (layer.type === 'text') {
        drawTextLayer(ctx, layer);
    } else if (layer.type === 'sticker') {
        const w = layer.w || 160, h = layer.h || 160;
        if (layer.emoji) {
            ctx.font = `${Math.round(Math.min(w, h) * 0.85)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(layer.emoji, 0, 4);
        } else if (layer.svgId) {
            const img = getSvgStickerImage(layer.svgId, layer.color || '#ffffff', onAssetLoad);
            if (img && img.complete && img.naturalWidth) {
                ctx.drawImage(img, -w / 2, -h / 2, w, h);
            }
        }
    }

    ctx.restore();
}

function traceShapePath(ctx, type, w, h) {
    const hw = w / 2, hh = h / 2;
    ctx.beginPath();
    switch (type) {
        case 'rect': ctx.rect(-hw, -hh, w, h); break;
        case 'roundRect': ctx.roundRect(-hw, -hh, w, h, Math.min(w, h) * 0.16); break;
        case 'circle': ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2); break;
        case 'triangle': ctx.moveTo(0, -hh); ctx.lineTo(hw, hh); ctx.lineTo(-hw, hh); ctx.closePath(); break;
        case 'diamond': ctx.moveTo(0, -hh); ctx.lineTo(hw, 0); ctx.lineTo(0, hh); ctx.lineTo(-hw, 0); ctx.closePath(); break;
        case 'hexagon':
            for (let i = 0; i < 6; i++) {
                const a = (Math.PI / 3) * i - Math.PI / 2;
                const px = Math.cos(a) * hw, py = Math.sin(a) * hh;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); break;
        case 'star':
            for (let i = 0; i < 10; i++) {
                const r = i % 2 === 0 ? 1 : 0.44;
                const a = (Math.PI / 5) * i - Math.PI / 2;
                const px = Math.cos(a) * hw * r, py = Math.sin(a) * hh * r;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); break;
        case 'heart':
            ctx.moveTo(0, hh * 0.85);
            ctx.bezierCurveTo(-hw * 1.15, hh * 0.25, -hw * 1.05, -hh * 0.85, 0, -hh * 0.32);
            ctx.bezierCurveTo(hw * 1.05, -hh * 0.85, hw * 1.15, hh * 0.25, 0, hh * 0.85);
            ctx.closePath(); break;
        case 'arrow':
            ctx.moveTo(-hw, -hh * 0.35); ctx.lineTo(hw * 0.15, -hh * 0.35); ctx.lineTo(hw * 0.15, -hh);
            ctx.lineTo(hw, 0); ctx.lineTo(hw * 0.15, hh); ctx.lineTo(hw * 0.15, hh * 0.35); ctx.lineTo(-hw, hh * 0.35);
            ctx.closePath(); break;
        case 'arch':
            ctx.moveTo(-hw, hh); ctx.lineTo(-hw, -hh * 0.1); ctx.arc(0, -hh * 0.1, hw, Math.PI, 0, false); ctx.lineTo(hw, hh); ctx.closePath(); break;
        case 'line': ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); break;
        case 'squircle': ctx.roundRect(-hw, -hh, w, h, Math.min(w, h) * 0.34); break;
        default: ctx.rect(-hw, -hh, w, h);
    }
}

function drawShapeLayer(ctx, layer) {
    const w = layer.w || 220, h = layer.h || 220;
    traceShapePath(ctx, layer.shapeType || 'rect', w, h);
    if (layer.shapeType === 'line') {
        ctx.strokeStyle = layer.strokeColor || layer.fillColor || '#ffffff';
        ctx.lineWidth = Math.max(4, layer.strokeWidth || 10);
        ctx.lineCap = 'round';
        ctx.stroke();
        return;
    }
    if (layer.fillEnabled !== false) {
        if (layer.gradientEnd) {
            const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
            g.addColorStop(0, layer.fillColor || '#1DB954');
            g.addColorStop(1, layer.gradientEnd);
            ctx.fillStyle = g;
        } else {
            ctx.fillStyle = layer.fillColor || '#1DB954';
        }
        ctx.fill();
    }
    if ((layer.strokeWidth || 0) > 0) {
        ctx.strokeStyle = layer.strokeColor || '#ffffff';
        ctx.lineWidth = layer.strokeWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
}

function drawCalloutLayer(ctx, layer) {
    const w = layer.w || 360, h = layer.h || 180;
    const hw = w / 2, hh = h / 2;
    const type = layer.calloutType || 'speech';

    ctx.beginPath();
    if (type === 'speech') {
        const bodyH = h * 0.78;
        ctx.roundRect(-hw, -hh, w, bodyH, Math.min(28, bodyH * 0.35));
        ctx.moveTo(-hw * 0.28, -hh + bodyH);
        ctx.lineTo(-hw * 0.45, hh);
        ctx.lineTo(hw * 0.02, -hh + bodyH);
    } else if (type === 'thought') {
        ctx.ellipse(0, -hh * 0.14, hw * 0.94, hh * 0.72, 0, 0, Math.PI * 2);
        ctx.moveTo(-hw * 0.25 + 16, hh * 0.66);
        ctx.arc(-hw * 0.25, hh * 0.66, Math.min(18, h * 0.1), 0, Math.PI * 2);
        ctx.moveTo(-hw * 0.4 + 10, hh * 0.88);
        ctx.arc(-hw * 0.4, hh * 0.88, Math.min(10, h * 0.06), 0, Math.PI * 2);
    } else if (type === 'shout') {
        const spikes = 14;
        for (let i = 0; i < spikes * 2; i++) {
            const rad = i % 2 === 0 ? 1 : 0.72;
            const a = (Math.PI / spikes) * i;
            const px = Math.cos(a) * hw * rad, py = Math.sin(a) * hh * rad;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
    } else {
        ctx.roundRect(-hw, -hh, w, h, h / 2);
    }

    ctx.fillStyle = layer.fillColor || '#ffffff';
    ctx.fill();
    if ((layer.strokeWidth || 0) > 0) {
        ctx.strokeStyle = layer.strokeColor || '#111111';
        ctx.lineWidth = layer.strokeWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    const txt = layer.text || '';
    if (txt) {
        ctx.fillStyle = layer.textColor || '#111111';
        ctx.font = getFontString(layer.font || 'modern', layer.fontSize || 36);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = txt.split('\n');
        const lh = (layer.fontSize || 36) * 1.18;
        const yOff = type === 'speech' ? -h * 0.1 : type === 'thought' ? -h * 0.14 : 0;
        const startY = yOff - ((lines.length - 1) * lh) / 2;
        lines.forEach((line, idx) => ctx.fillText(line, 0, startY + idx * lh, w * 0.84));
    }
}

function drawTextLayer(ctx, layer) {
    const size = layer.fontSize || 64;
    ctx.font = getFontString(layer.font, size);
    ctx.textBaseline = 'middle';
    const align = layer.align || 'center';
    ctx.textAlign = align;
    const lines = String(layer.text || 'Testo').split('\n');
    const lh = size * 1.22;
    const spacing = layer.letterSpacing || 0;
    const curve = layer.curve || 0;

    if (layer.bgEnabled) {
        const bounds = getLayerBounds(ctx, layer);
        ctx.save();
        ctx.fillStyle = layer.bgColor || 'rgba(0,0,0,0.68)';
        ctx.beginPath();
        ctx.roundRect(-bounds.w / 2, -bounds.h / 2, bounds.w, bounds.h, Math.min(20, size * 0.32));
        ctx.fill();
        ctx.restore();
    }

    if ((layer.shadowBlur || 0) > 0) {
        ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = layer.shadowBlur;
        ctx.shadowOffsetY = Math.round(layer.shadowBlur * 0.25);
    }

    if (Math.abs(curve) > 1 && lines.length === 1) {
        const chars = Array.from(lines[0]);
        const totalW = chars.reduce((acc, ch) => acc + ctx.measureText(ch).width + spacing, -spacing);
        const radius = Math.max(80, (totalW * 180) / (Math.PI * Math.abs(curve) * 2.2));
        const sign = curve > 0 ? 1 : -1;
        const totalAngle = totalW / radius;
        let curAngle = -totalAngle / 2;
        ctx.textAlign = 'center';
        for (const ch of chars) {
            const cw = ctx.measureText(ch).width + spacing;
            const halfA = (cw / 2) / radius;
            curAngle += halfA;
            ctx.save();
            ctx.translate(0, sign * radius);
            ctx.rotate(sign * curAngle);
            ctx.translate(0, -sign * radius);
            if ((layer.strokeWidth || 0) > 0) {
                ctx.strokeStyle = layer.strokeColor || '#000000';
                ctx.lineWidth = layer.strokeWidth;
                ctx.lineJoin = 'round';
                ctx.strokeText(ch, 0, 0);
            }
            ctx.fillStyle = layer.color || '#ffffff';
            ctx.fillText(ch, 0, 0);
            ctx.restore();
            curAngle += halfA;
        }
        return;
    }

    const startY = -((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => {
        const y = startY + idx * lh;
        if (spacing === 0) {
            if ((layer.strokeWidth || 0) > 0) {
                ctx.strokeStyle = layer.strokeColor || '#000000';
                ctx.lineWidth = layer.strokeWidth;
                ctx.lineJoin = 'round';
                ctx.strokeText(line, 0, y);
            }
            ctx.fillStyle = layer.color || '#ffffff';
            ctx.fillText(line, 0, y);
        } else {
            const chars = Array.from(line);
            const totalW = chars.reduce((s, c) => s + ctx.measureText(c).width + spacing, -spacing);
            let x = -totalW / 2;
            ctx.save();
            ctx.textAlign = 'left';
            for (const ch of chars) {
                if ((layer.strokeWidth || 0) > 0) {
                    ctx.strokeStyle = layer.strokeColor || '#000000';
                    ctx.lineWidth = layer.strokeWidth;
                    ctx.lineJoin = 'round';
                    ctx.strokeText(ch, x, y);
                }
                ctx.fillStyle = layer.color || '#ffffff';
                ctx.fillText(ch, x, y);
                x += ctx.measureText(ch).width + spacing;
            }
            ctx.restore();
        }
    });
}

let rainbowHue = 0;

export function drawBrushSegment(ctx, x0, y0, x1, y1, brush) {
    const size = Math.max(1, brush.size || 14);
    const opacity = brush.opacity ?? 1;
    const type = brush.type || 'soft';
    const color = brush.color || '#ffffff';

    ctx.save();
    if (type === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.restore();
        return;
    }

    ctx.globalAlpha = type === 'marker' ? opacity * 0.42 : opacity;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (type === 'hard' || type === 'marker') {
        ctx.strokeStyle = color; ctx.lineWidth = size;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (type === 'soft') {
        ctx.strokeStyle = color; ctx.lineWidth = size;
        ctx.shadowColor = color; ctx.shadowBlur = size * 0.55;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (type === 'neon') {
        ctx.shadowColor = color; ctx.shadowBlur = size * 1.4;
        ctx.strokeStyle = color; ctx.lineWidth = size * 1.15;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.shadowBlur = size * 0.4; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, size * 0.42);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (type === 'dashed') {
        ctx.strokeStyle = color; ctx.lineWidth = size; ctx.setLineDash([size * 1.8, size * 1.5]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (type === 'calligraphy') {
        ctx.fillStyle = color;
        const dist = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
        const steps = Math.ceil(dist / 2);
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            ctx.save();
            ctx.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
            ctx.rotate(-Math.PI / 4);
            ctx.fillRect(-size * 0.65, -size * 0.16, size * 1.3, size * 0.32);
            ctx.restore();
        }
    } else if (type === 'spray') {
        ctx.fillStyle = color;
        const dist = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
        const dots = Math.max(14, Math.round(size * 1.6));
        const steps = Math.max(1, Math.ceil(dist / (size * 0.3)));
        for (let s = 0; s < steps; s++) {
            const cx = x0 + ((x1 - x0) * s) / steps;
            const cy = y0 + ((y1 - y0) * s) / steps;
            for (let i = 0; i < dots; i++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.sqrt(Math.random()) * size * 0.9;
                ctx.fillRect(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 1.8, 1.8);
            }
        }
    } else if (type === 'rainbow') {
        rainbowHue = (rainbowHue + 5) % 360;
        ctx.strokeStyle = `hsl(${rainbowHue}, 95%, 58%)`;
        ctx.lineWidth = size;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (type === 'sparkle') {
        const dist = Math.hypot(x1 - x0, y1 - y0);
        if (dist >= size * 0.45 || (x0 === x1 && y0 === y1)) {
            const count = 2 + Math.floor(Math.random() * 2);
            for (let i = 0; i < count; i++) {
                const px = x1 + (Math.random() - 0.5) * size * 2.2;
                const py = y1 + (Math.random() - 0.5) * size * 2.2;
                const r = size * (0.25 + Math.random() * 0.55);
                ctx.save(); ctx.translate(px, py);
                ctx.fillStyle = i % 2 === 0 ? color : '#ffffff';
                ctx.shadowColor = color; ctx.shadowBlur = r;
                ctx.beginPath();
                for (let k = 0; k < 8; k++) {
                    const rad = k % 2 === 0 ? r : r * 0.25;
                    const a = (Math.PI / 4) * k;
                    if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
                }
                ctx.closePath(); ctx.fill(); ctx.restore();
            }
        }
    }
    ctx.restore();
}

export function renderLightLeak(ctx, w, h, leak) {
    if (!leak || !leak.id || leak.id === 'none' || (leak.opacity ?? 0) <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = leak.opacity ?? 0.55;
    const id = leak.id;

    if (id === 'sunflare') {
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(w * 0.14, h * 0.12, 0, w * 0.14, h * 0.12, Math.max(w, h) * 0.85);
        g.addColorStop(0, 'rgba(255,244,200,0.95)'); g.addColorStop(0.25, 'rgba(255,165,65,0.65)');
        g.addColorStop(0.55, 'rgba(255,80,100,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else if (id === 'prism') {
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, 'rgba(255,0,128,0.45)'); g.addColorStop(0.3, 'rgba(255,210,0,0.28)');
        g.addColorStop(0.6, 'rgba(0,220,255,0.38)'); g.addColorStop(1, 'rgba(130,0,255,0.48)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else if (id === 'warmglow') {
        ctx.globalCompositeOperation = 'screen';
        const g1 = ctx.createRadialGradient(0, h, 0, 0, h, Math.max(w, h) * 0.72);
        g1.addColorStop(0, 'rgba(255,95,45,0.85)'); g1.addColorStop(0.5, 'rgba(255,155,55,0.35)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);
        const g2 = ctx.createRadialGradient(w, 0, 0, w, 0, Math.max(w, h) * 0.6);
        g2.addColorStop(0, 'rgba(255,210,110,0.55)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    } else if (id === 'bokeh') {
        ctx.globalCompositeOperation = 'screen';
        let seed = 1337;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        const colors = ['#ffd166', '#ff6b9d', '#64dfdf', '#ffffff', '#f7971e'];
        for (let i = 0; i < 24; i++) {
            const cx = rnd() * w, cy = rnd() * h;
            const r = Math.min(w, h) * (0.03 + rnd() * 0.09);
            const col = colors[i % colors.length];
            const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
            g.addColorStop(0, col + '99'); g.addColorStop(0.75, col + '33'); g.addColorStop(1, col + '00');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        }
    } else if (id === 'grain' || id === 'dust') {
        ctx.globalCompositeOperation = 'overlay';
        let seed = id === 'grain' ? 42 : 99;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        const count = id === 'grain' ? 2600 : 280;
        for (let i = 0; i < count; i++) {
            const x = rnd() * w, y = rnd() * h;
            const s = id === 'grain' ? (1 + rnd() * 2) : (1.5 + rnd() * 4);
            ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.55)';
            ctx.fillRect(x, y, s, s);
        }
        if (id === 'dust') {
            ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
            for (let i = 0; i < 8; i++) {
                const x = rnd() * w;
                ctx.beginPath(); ctx.moveTo(x, rnd() * h * 0.4); ctx.lineTo(x + (rnd() - 0.5) * 8, h * (0.6 + rnd() * 0.4)); ctx.stroke();
            }
        }
    }
    ctx.restore();
}

export function applyShapeMask(ctx, w, h, mask) {
    if (!mask || !mask.id || mask.id === 'none') return;
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    tmp.getContext('2d').drawImage(ctx.canvas, 0, 0);

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (mask.bgColor && mask.bgColor !== 'transparent') {
        ctx.fillStyle = mask.bgColor;
        ctx.fillRect(0, 0, w, h);
    }
    const sc = (mask.scale ?? 88) / 100;
    const mw = Math.min(w, h) * sc;
    const mh = mask.id === 'arch' ? h * sc : mw;
    ctx.translate(w / 2, h / 2);
    traceShapePath(ctx, mask.id, mw, mh);
    ctx.clip();
    ctx.translate(-w / 2, -h / 2);
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
}

export function renderFrame(ctx, w, h, frame) {
    if (!frame || !frame.id || frame.id === 'none') return;
    const size = Math.max(8, Math.round(Math.min(w, h) * ((frame.thickness ?? 6) / 100)));
    const col = frame.color || '#ffffff';
    ctx.save();

    switch (frame.id) {
        case 'minimal':
            ctx.strokeStyle = col; ctx.lineWidth = size * 2; ctx.strokeRect(0, 0, w, h); break;
        case 'polaroid': {
            const side = size, bot = Math.round(size * 3.4);
            ctx.fillStyle = col;
            ctx.fillRect(0, 0, w, side); ctx.fillRect(0, 0, side, h); ctx.fillRect(w - side, 0, side, h); ctx.fillRect(0, h - bot, w, bot);
            ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2; ctx.strokeRect(side, side, w - side * 2, h - side - bot);
            break;
        }
        case 'film': {
            const bar = Math.max(24, Math.round(size * 1.4));
            ctx.fillStyle = '#101012';
            ctx.fillRect(0, 0, bar, h); ctx.fillRect(w - bar, 0, bar, h);
            ctx.fillRect(0, 0, w, Math.round(bar * 0.45)); ctx.fillRect(0, h - Math.round(bar * 0.45), w, Math.round(bar * 0.45));
            ctx.fillStyle = '#f2f2f2';
            const holeW = Math.round(bar * 0.48), holeH = Math.round(bar * 0.62), step = Math.round(holeH * 1.65);
            for (let y = Math.round(bar * 0.7); y < h - holeH; y += step) {
                ctx.beginPath();
                ctx.roundRect((bar - holeW) / 2, y, holeW, holeH, 4);
                ctx.roundRect(w - bar + (bar - holeW) / 2, y, holeW, holeH, 4);
                ctx.fill();
            }
            break;
        }
        case 'neon':
            ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, size * 0.5); ctx.shadowColor = col; ctx.shadowBlur = size * 1.8;
            ctx.strokeRect(size, size, w - size * 2, h - size * 2);
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, size * 0.18);
            ctx.strokeRect(size, size, w - size * 2, h - size * 2);
            break;
        case 'gallery':
            ctx.fillStyle = '#141417';
            ctx.fillRect(0, 0, w, size); ctx.fillRect(0, h - size, w, size); ctx.fillRect(0, 0, size, h); ctx.fillRect(w - size, 0, size, h);
            ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, size * 0.14);
            ctx.strokeRect(size * 1.35, size * 1.35, w - size * 2.7, h - size * 2.7);
            break;
        case 'gradient': {
            const g = ctx.createLinearGradient(0, 0, w, h);
            g.addColorStop(0, col); g.addColorStop(0.5, '#ff4ecd'); g.addColorStop(1, '#00d2ff');
            ctx.strokeStyle = g; ctx.lineWidth = size * 2; ctx.strokeRect(0, 0, w, h);
            break;
        }
        case 'double':
            ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, size * 0.4); ctx.strokeRect(size * 0.5, size * 0.5, w - size, h - size);
            ctx.lineWidth = Math.max(2, size * 0.18); ctx.strokeRect(size * 1.2, size * 1.2, w - size * 2.4, h - size * 2.4);
            break;
        case 'rounded': {
            const r = size * 1.5;
            ctx.fillStyle = col; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.roundRect(size, size, w - size * 2, h - size * 2, r); ctx.fill('evenodd');
            break;
        }
    }
    ctx.restore();
}

export function drawSelectionBox(ctx, layer, viewScale) {
    if (!layer || layer.type === 'paint') return;
    const { w, h } = getLayerBounds(ctx, layer);
    const sw = w * Math.abs(layer.scaleX ?? 1);
    const sh = h * Math.abs(layer.scaleY ?? 1);
    const inv = 1 / Math.max(0.15, viewScale);

    ctx.save();
    ctx.translate(layer.x, layer.y);
    ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);

    ctx.strokeStyle = '#1DB954';
    ctx.lineWidth = 2 * inv;
    ctx.setLineDash([6 * inv, 4 * inv]);
    ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
    ctx.setLineDash([]);

    const rotY = -sh / 2 - 28 * inv;
    ctx.beginPath(); ctx.moveTo(0, -sh / 2); ctx.lineTo(0, rotY); ctx.stroke();

    const hr = 7 * inv;
    const handles = [[-sw / 2, -sh / 2], [sw / 2, -sh / 2], [sw / 2, sh / 2], [-sw / 2, sh / 2], [0, rotY]];
    for (const [hx, hy] of handles) {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1DB954'; ctx.lineWidth = 2 * inv;
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
}

export function hitTestLayerHandle(ctx, layer, cx, cy, viewScale) {
    if (!layer || layer.type === 'paint') return null;
    const { w, h } = getLayerBounds(ctx, layer);
    const sw = w * Math.abs(layer.scaleX ?? 1);
    const sh = h * Math.abs(layer.scaleY ?? 1);
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const dx = cx - layer.x, dy = cy - layer.y;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    const tol = 20 / Math.max(0.15, viewScale);
    const rotY = -sh / 2 - 28 / Math.max(0.15, viewScale);

    if (Math.hypot(lx, ly - rotY) <= tol) return 'rotate';
    const corners = [[-sw / 2, -sh / 2], [sw / 2, -sh / 2], [sw / 2, sh / 2], [-sw / 2, sh / 2]];
    for (const [hx, hy] of corners) {
        if (Math.hypot(lx - hx, ly - hy) <= tol) return 'scale';
    }
    if (Math.abs(lx) <= sw / 2 + tol * 0.4 && Math.abs(ly) <= sh / 2 + tol * 0.4) return 'move';
    return null;
}
