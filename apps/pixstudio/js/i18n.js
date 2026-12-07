// =====================================================================
// PixStudio — Integrazione Koda (tema, colore, lingua, export nativo)
// =====================================================================

const readStore = key => { try { return localStorage.getItem(key); } catch { return null; } };

export const LANG = readStore('koda-lang') === 'en' ? 'en' : 'it';
export const IN_KODA = window.parent !== window;

export function T(it, en) {
    return LANG === 'en' ? en : it;
}

export function applyTheme() {
    document.documentElement.classList.toggle('light', readStore('koda-theme') === 'light');
}

export function applyAccent() {
    const color = readStore('koda-accent-color') || '#1DB954';
    const full = color.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3');
    const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    document.documentElement.style.setProperty('--accent', color);
    document.documentElement.style.setProperty('--accent-ink', lum > 0.55 ? '#0b0b0b' : '#ffffff');
}

export function initKodaBridge() {
    document.documentElement.lang = LANG;
    applyTheme();
    applyAccent();
    window.addEventListener('storage', e => {
        if (e.key === 'koda-theme') applyTheme();
        if (e.key === 'koda-accent-color') applyAccent();
        if (e.key === 'koda-lang') location.reload();
    });
    window.addEventListener('message', e => {
        if (e.origin === location.origin && e.data?.type === 'koda-theme') applyTheme();
    });
}

export function closeKodaMiniApp() {
    try {
        window.parent.postMessage({ type: 'koda-close-app', depth: 0 }, location.origin);
    } catch { /* noop */ }
}

function bytesToBase64(bytes) {
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(s);
}

export async function saveOrShareBlob(blob, filename, share = false) {
    const mimeType = blob.type || 'image/png';
    const buf = new Uint8Array(await blob.arrayBuffer());

    if (share) {
        const nativeShare = window.KodaApp?.shareFile || window.parent?.KodaApp?.shareFile;
        if (typeof nativeShare === 'function') {
            nativeShare({ filename, mimeType, content: bytesToBase64(buf), encoding: 'base64' });
            return true;
        }
        try {
            const file = new File([blob], filename, { type: mimeType });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: filename });
                return true;
            }
        } catch (err) {
            if (err?.name === 'AbortError') return false;
        }
    }

    const nativeSave = window.KodaApp?.saveFile || window.parent?.KodaApp?.saveFile;
    if (typeof nativeSave === 'function') {
        nativeSave({ filename, mimeType, content: bytesToBase64(buf), encoding: 'base64' });
        return true;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
}

export function canShare() {
    const nativeShare = window.KodaApp?.shareFile || window.parent?.KodaApp?.shareFile;
    return typeof nativeShare === 'function' || typeof navigator.share === 'function';
}
