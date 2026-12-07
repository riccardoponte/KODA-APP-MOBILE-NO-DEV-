// =====================================================================
// PixStudio — Controller Principale Studio Editor, Collage, Home & Gesture
// =====================================================================

import { initKodaBridge, closeKodaMiniApp, IN_KODA, LANG, T, saveOrShareBlob, canShare } from './i18n.js';
import {
    defaultAdjustments, defaultCurves, CURVE_PRESETS, buildCurveLUT, FX_CATALOG,
    processBaseImage, computeAutoEnhance, applyLiquifyBrush, applyRetouchBrush,
    magicWandErase, smartRemoveBackground, bucketFloodFill
} from './pixel-engine.js';
import {
    FONT_FAMILIES, BLEND_MODES, SHAPES_CATALOG, CALLOUT_TYPES,
    SVG_STICKERS, EMOJI_STICKERS, FRAMES_CATALOG, MASKS_CATALOG,
    LIGHT_LEAKS, BRUSH_TYPES, renderLayer, drawBrushSegment,
    renderLightLeak, applyShapeMask, renderFrame, drawSelectionBox, hitTestLayerHandle
} from './overlays.js';
import {
    COLLAGE_LAYOUTS, COLLAGE_RATIOS, renderCollageCanvas, hitTestCollageCell, TEMPLATES
} from './collage.js';
import { listProjects, getProject, saveProject, deleteProject } from './storage.js';

initKodaBridge();

const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const MAX_SIDE = 1920;

const PALETTE = [
    '#ffffff', '#000000', '#1DB954', '#ff3b30', '#ff9500', '#ffcc00',
    '#34c759', '#00c7be', '#007aff', '#5856d6', '#af52de', '#ff2d55',
    '#ffd166', '#06d6a0', '#118ab2', '#f72585', '#7209b7', '#e5e5ea'
];

// =====================================================================
// UI HELPERS (Toast, Busy, Localization)
// =====================================================================
function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function setBusy(on, text = T('Elaborazione...', 'Processing...')) {
    $('busy').hidden = !on;
    $('busyText').textContent = text;
}

function localizeStaticUI() {
    if (LANG !== 'en') return;
    const map = {
        openPhoto: 'Open Photo', camera: 'Camera', createNew: 'Create',
        blankCanvas: 'Blank Canvas', collage: 'Collage', freeDraw: 'Draw',
        removeBg: 'Remove BG', templates: 'Templates', savedProjects: 'Saved Projects',
        noProjects: 'Saved projects appear here. Reopen them anytime to keep editing layers and filters.',
        collageHint: 'Tap a cell to load a photo', pickPhotos: 'Load photos', save: 'Save',
        spacing: 'Spacing', radius: 'Corners', layers: 'Layers', opacity: 'Opacity',
        blend: 'Blend', newCanvasTitle: 'New Canvas', width: 'Width', height: 'Height',
        background: 'Background'
    };
    document.querySelectorAll('[data-t]').forEach(el => {
        if (map[el.dataset.t]) el.textContent = map[el.dataset.t];
    });
    $('homeSubtitle').textContent = 'Photo editor, retouch, layers, filters, drawing, collage & background removal — 100% offline on your device.';
    $('btnCollageToEditor').textContent = 'Edit';
    $('btnAddPaintLayer').textContent = '+ Paint';
    $('btnLayerDup').textContent = 'Duplicate';
    $('btnFlatten').textContent = 'Flatten All';
    $('btnBlankCancel').textContent = 'Cancel';
    $('btnBlankCreate').textContent = 'Create Canvas';
}
localizeStaticUI();

// =====================================================================
// GLOBAL APP STATE
// =====================================================================
let currentScreen = 'home'; // 'home' | 'collage' | 'editor'
let openPhotoTargetDock = 'adjust';

const state = {
    projectId: null,
    projectName: 'PixStudio',
    baseCanvas: null,
    originalCanvas: null,
    processedCanvas: null,
    processedDirty: true,
    bgReplace: { mode: 'transparent', color1: '#ffffff', color2: '#1DB954' },
    adj: defaultAdjustments(),
    curves: defaultCurves(),
    fx: { id: 'none', intensity: 100, color1: '#1a0b2e', color2: '#1DB954' },
    frame: { id: 'none', thickness: 6, color: '#ffffff' },
    mask: { id: 'none', scale: 92, bgColor: '#0e0e10' },
    leak: { id: 'none', opacity: 0.55 },
    layers: [],
    selectedLayerId: null,
    comparing: false,
    view: { scale: 1, tx: 0, ty: 0 },
    history: [],
    historyIdx: -1,

    // Active tools & sub-options
    dock: 'adjust',
    toolsSub: 'crop',       // crop | transform | liquify | clone | perspective | resize
    cropRatio: 'free',
    cropRect: null,         // { x, y, w, h } in canvas coords
    straighten: 0,
    tiltX: 0,
    tiltY: 0,
    liquifyMode: 'push',    // push | bloat | pinch | swirlCW | swirlCCW
    liquifySize: 60,
    liquifyStrength: 60,
    retouchMode: 'smooth',  // smooth | whiten | detail | smudge | heal | clone
    retouchSize: 42,
    retouchStrength: 65,
    cloneSource: null,      // { x, y }
    cloneOffset: null,
    clonePicking: false,
    curveChannel: 'rgb',
    fxCat: 'color',
    cutoutSub: 'wand',      // wand | erase | restore | lasso | bg
    cutoutTol: 32,
    cutoutFeather: 8,
    cutoutBrush: 38,
    lassoPoints: [],
    brush: { type: 'soft', size: 18, opacity: 1, color: '#1DB954', eyedropper: false },
    stickersTab: 'svg',     // svg | emoji | shapes | photo
    framesTab: 'frames',    // frames | masks | leaks
    fit: { ratio: '1:1', bgMode: 'blur', color1: '#ffffff', color2: '#1DB954', scale: 88, radius: 18, shadow: true },
    exportOpts: { format: 'image/png', quality: 92, scale: 1, filename: 'pixstudio' }
};

// =====================================================================
// NAVIGATION & SCREENS
// =====================================================================
// Tasto indietro del telefono: chiude prima Livelli o Nuova tela, poi torna alla Home di PixStudio,
// e solo dalla Home chiude l'app. Ogni schermata aperta ha la sua voce nella cronologia.
function showScreen(name) {
    if (name === currentScreen) { applyScreen(name); return; }
    if (name === 'home') {
        if (history.state?.psScreen) { history.back(); return; }
        history.replaceState({}, '');
    } else if (currentScreen === 'home' && !history.state?.psScreen) {
        history.pushState({ psScreen: name }, '');
    } else {
        history.replaceState({ psScreen: name }, '');
    }
    applyScreen(name);
}
function openOverlay(id, kind) {
    $(id).hidden = false;
    history.pushState({ ...(history.state || {}), psOverlay: kind }, '');
}
// Chiude una finestra; la promessa si risolve quando la cronologia è tornata indietro.
function closeOverlay(id, kind) {
    $(id).hidden = true;
    if (history.state?.psOverlay !== kind) return Promise.resolve();
    return new Promise(res => {
        const done = () => { window.removeEventListener('popstate', done); res(); };
        window.addEventListener('popstate', done);
        history.back();
        setTimeout(done, 400);
    });
}
window.addEventListener('popstate', e => {
    const st = e.state || {};
    if (!$('layersDrawer').hidden && st.psOverlay !== 'layers') { $('layersDrawer').hidden = true; return; }
    if (!$('blankModal').hidden && st.psOverlay !== 'blank') { $('blankModal').hidden = true; return; }
    const target = st.psScreen || 'home';
    if (target !== currentScreen) applyScreen(target);
});

// ---------- Modifica di una singola immagine (livello) con tutti gli strumenti ----------
const ISO_KEYS = ['projectId', 'projectName', 'baseCanvas', 'originalCanvas', 'processedCanvas', 'processedDirty', 'bgReplace',
    'adj', 'curves', 'fx', 'frame', 'mask', 'leak', 'layers', 'selectedLayerId', 'history', 'historyIdx', 'cropRect',
    'straighten', 'tiltX', 'tiltY', 'cloneSource', 'lassoPoints', 'dock', 'view'];
function startImageEdit(layer) {
    if (!layer || layer.type !== 'image' || !layer.img || state.iso) return;
    const stash = {};
    ISO_KEYS.forEach(k => { stash[k] = state[k]; });
    stash.exportOpts = { ...state.exportOpts };
    const img = layer.img;
    const c = makeCanvas(img.naturalWidth || img.width, img.naturalHeight || img.height);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    resetEditorMeta(layer.name || 'Foto', stash.projectId);
    state.projectName = T('Modifica: ', 'Edit: ') + (layer.name || T('immagine', 'image'));
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    state.view = { scale: 1, tx: 0, ty: 0 };
    state.dock = 'adjust';
    state.panelCollapsed = false;
    state.iso = { layerId: layer.id, stash, discard: false };
    pushHistory();
    history.pushState({ ...(history.state || {}), psIso: true }, '');
    applyScreen('editor');
    toast(T('Modifica solo questa immagine, poi premi Fatto', 'Edit just this image, then tap Done'));
}
async function finishImageEdit() {
    const iso = state.iso;
    if (!iso) return;
    const result = iso.discard ? null : renderCompositeCanvas(false);
    ISO_KEYS.forEach(k => { state[k] = iso.stash[k]; });
    Object.assign(state.exportOpts, iso.stash.exportOpts);
    state.iso = null;
    if (result) {
        const layer = state.layers.find(l => l.id === iso.layerId);
        if (layer) {
            const url = result.toDataURL('image/png');
            const im = await loadImageElement(url);
            layer.img = im;
            layer.src = url;
            layer.h = Math.round(layer.w * result.height / result.width);
            state.selectedLayerId = layer.id;
            pushHistory();
        }
    }
    applyScreen('editor');
}
function endImageEdit(discard) {
    if (!state.iso) return;
    state.iso.discard = discard;
    if (history.state?.psIso) history.back(); else finishImageEdit();
}
window.addEventListener('popstate', e => {
    if (state.iso && !e.state?.psIso) finishImageEdit();
});
function syncIsoUi() {
    const iso = !!state.iso;
    const sel = state.layers.find(l => l.id === state.selectedLayerId);
    $('isoBar').hidden = !iso;
    $('btnEditImageLayer').hidden = iso || !(sel && sel.type === 'image');
    $('btnHudAddImage').hidden = iso;
    $('btnLayers').hidden = iso;
    $('btnQuickExport').hidden = iso;
}

function applyScreen(name) {
    currentScreen = name;
    $('screenHome').hidden = name !== 'home';
    $('screenCollage').hidden = name !== 'collage';
    $('screenEditor').hidden = name !== 'editor';
    $('editorTopActions').hidden = name !== 'editor';
    $('collageTopActions').hidden = name !== 'collage';
    $('topTitle').textContent = name === 'collage' ? 'Collage' : name === 'editor' ? state.projectName : 'PixStudio';
    $('btnBack').hidden = name === 'home' && !IN_KODA;

    if (name === 'home') renderProjectsList();
    if (name === 'collage') drawCollage();
    if (name === 'editor') {
        resizeStageCanvas();
        fitViewToStage();
        renderDock();
        renderToolPanel();
        renderStage();
    }
}

$('btnBack').addEventListener('click', () => {
    if (state.iso) { endImageEdit(false); return; }
    if (currentScreen !== 'home') {
        showScreen('home');
        return;
    }
    closeKodaMiniApp();
});

// =====================================================================
// HOME SCREEN: TEMPLATES, BLANK CANVAS, PHOTO OPEN, SAVED PROJECTS
// =====================================================================
// Barra di navigazione inferiore della Home: Crea, Modelli, Progetti
function showHomeTab(tab) {
    document.querySelectorAll('[data-home-tab]').forEach(el => { el.hidden = el.dataset.homeTab !== tab; });
    document.querySelectorAll('#homeTabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    const sc = document.querySelector('#screenHome .home-scroll'); if (sc) sc.scrollTop = 0;
    if (tab === 'projects') renderProjectsList();
}
document.querySelectorAll('#homeTabbar button').forEach(b => b.addEventListener('click', () => showHomeTab(b.dataset.tab)));
$('isoText').textContent = T('Stai modificando solo questa immagine', 'Editing just this image');
$('btnIsoCancel').textContent = T('Annulla', 'Cancel');
$('btnIsoDone').textContent = T('Fatto', 'Done');
$('btnAddImageLayer').textContent = T('+ Immagine', '+ Image');
[['tabCreate', 'Crea', 'Create'], ['tabTemplates', 'Modelli', 'Templates'], ['tabProjects', 'Progetti', 'Projects'], ['editThisImage', 'Modifica', 'Edit'], ['addImage', '+ Foto', '+ Photo']]
    .forEach(([k, it, en]) => document.querySelectorAll(`[data-t="${k}"]`).forEach(el => { el.textContent = T(it, en); }));

function initHome() {
    const grid = $('templatesGrid');
    grid.innerHTML = '';
    TEMPLATES.forEach(tpl => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tpl-card';
        btn.innerHTML = `
            <div class="tpl-preview" style="background:${tpl.previewBg}">${tpl.previewLabel}</div>
            <div class="tpl-meta"><b>${T(tpl.it, tpl.en)}</b><span>${tpl.dim}</span></div>
        `;
        btn.addEventListener('click', () => loadTemplate(tpl));
        grid.appendChild(btn);
    });

    $('btnHomeOpen').addEventListener('click', () => { openPhotoTargetDock = 'adjust'; $('inputOpenPhoto').click(); });
    $('btnHomeCamera').addEventListener('click', () => { openPhotoTargetDock = 'adjust'; $('inputCameraPhoto').click(); });
    $('btnQuickCutout').addEventListener('click', () => { openPhotoTargetDock = 'cutout'; $('inputOpenPhoto').click(); });
    $('btnQuickCollage').addEventListener('click', () => showScreen('collage'));
    $('btnQuickDraw').addEventListener('click', () => {
        createBlankDocument(1080, 1080, { type: 'solid', c1: '#141418' }, T('Disegno', 'Drawing'));
        state.dock = 'draw';
        ensurePaintLayer();
        showScreen('editor');
    });
    $('btnQuickBlank').addEventListener('click', openBlankModal);

    // Drag & Drop on Home Hero
    const dz = $('homeDropZone');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag-over'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag-over'); }));
    dz.addEventListener('drop', e => {
        const f = e.dataTransfer?.files?.[0];
        if (f && f.type.startsWith('image/')) openImageFile(f);
    });

    $('inputOpenPhoto').addEventListener('change', e => {
        if (e.target.files?.[0]) openImageFile(e.target.files[0]);
        e.target.value = '';
    });
    $('inputCameraPhoto').addEventListener('change', e => {
        if (e.target.files?.[0]) openImageFile(e.target.files[0]);
        e.target.value = '';
    });
    $('inputAddOverlay').addEventListener('change', e => {
        if (e.target.files?.[0]) { if (!$('layersDrawer').hidden) closeOverlay('layersDrawer', 'layers'); addImageOverlayFile(e.target.files[0]); }
        e.target.value = '';
    });
}

async function renderProjectsList() {
    const items = await listProjects();
    const grid = $('projectsGrid');
    $('projectsCount').textContent = items.length ? String(items.length) : '';
    $('projectsEmpty').hidden = items.length > 0;
    $('projectsBadge').hidden = !items.length; $('projectsBadge').textContent = String(items.length);
    grid.innerHTML = '';
    items.forEach(p => {
        const card = document.createElement('div');
        card.className = 'proj-card';
        const dStr = new Date(p.updatedAt || Date.now()).toLocaleDateString(LANG === 'en' ? 'en-GB' : 'it-IT', { day: '2-digit', month: 'short' });
        card.innerHTML = `
            <button type="button" class="proj-thumb">${p.thumb ? `<img src="${p.thumb}" alt="">` : ''}</button>
            <div class="proj-info">
                <div><b>${escapeHtml(p.name || 'Progetto')}</b><span>${p.width}×${p.height} · ${dStr}</span></div>
                <button type="button" class="proj-del" title="${T('Elimina', 'Delete')}">
                    <svg class="i" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
                </button>
            </div>
        `;
        card.querySelector('.proj-thumb').addEventListener('click', () => loadSavedProject(p.id));
        card.querySelector('.proj-del').addEventListener('click', async e => {
            e.stopPropagation();
            await deleteProject(p.id);
            renderProjectsList();
            toast(T('Progetto eliminato', 'Project deleted'));
        });
        grid.appendChild(card);
    });
}

// Blank Canvas Modal
const BLANK_PRESETS = [
    { label: '1:1 Post', w: 1080, h: 1080 },
    { label: '9:16 Story', w: 1080, h: 1920 },
    { label: '4:5 Portrait', w: 1080, h: 1350 },
    { label: '16:9 HD', w: 1600, h: 900 },
    { label: 'A4', w: 1240, h: 1754 }
];
let blankBgType = 'solid';

function openBlankModal() {
    const pBox = $('blankPresets');
    pBox.innerHTML = '';
    BLANK_PRESETS.forEach((p, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (idx === 0 ? ' active' : '');
        b.textContent = p.label;
        b.addEventListener('click', () => {
            pBox.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            b.classList.add('active');
            $('blankW').value = p.w;
            $('blankH').value = p.h;
        });
        pBox.appendChild(b);
    });
    openOverlay('blankModal', 'blank');
}

$('blankBgMode').addEventListener('click', e => {
    const btn = e.target.closest('[data-bg]');
    if (!btn) return;
    blankBgType = btn.dataset.bg;
    $('blankBgMode').querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
    $('blankColorsRow').hidden = blankBgType === 'transparent';
    $('blankC2Wrap').hidden = blankBgType !== 'gradient';
});
$('btnBlankCancel').addEventListener('click', () => { closeOverlay('blankModal', 'blank'); });
$('btnBlankCreate').addEventListener('click', async () => {
    await closeOverlay('blankModal', 'blank');
    const w = clamp(parseInt($('blankW').value, 10) || 1080, 100, 3000);
    const h = clamp(parseInt($('blankH').value, 10) || 1080, 100, 3000);
    createBlankDocument(w, h, { type: blankBgType, c1: $('blankC1').value, c2: $('blankC2').value }, T('Tela', 'Canvas'));
    state.dock = 'draw';
    showScreen('editor');
});

// =====================================================================
// DOCUMENT LOADERS (Image, Blank, Template, Saved Project)
// =====================================================================
function resetEditorMeta(name = 'PixStudio', id = null) {
    state.projectId = id || ('proj_' + uid() + Date.now().toString(36));
    state.projectName = name;
    state.bgReplace = { mode: 'transparent', color1: '#ffffff', color2: '#1DB954' };
    state.adj = defaultAdjustments();
    state.curves = defaultCurves();
    state.fx = { id: 'none', intensity: 100, color1: '#1a0b2e', color2: '#1DB954' };
    state.frame = { id: 'none', thickness: 6, color: '#ffffff' };
    state.mask = { id: 'none', scale: 92, bgColor: '#0e0e10' };
    state.leak = { id: 'none', opacity: 0.55 };
    state.layers = [];
    state.selectedLayerId = null;
    state.comparing = false;
    state.cropRect = null;
    state.straighten = 0;
    state.tiltX = 0;
    state.tiltY = 0;
    state.cloneSource = null;
    state.lassoPoints = [];
    state.history = [];
    state.historyIdx = -1;
    state.processedDirty = true;
    state.exportOpts.filename = name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_') || 'pixstudio';
}

function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function cloneCanvas(src) {
    const c = makeCanvas(src.width, src.height);
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
}

function loadImageElement(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

async function openImageFile(file) {
    setBusy(true, T('Caricamento foto...', 'Loading photo...'));
    try {
        const url = URL.createObjectURL(file);
        const img = await loadImageElement(url);
        URL.revokeObjectURL(url);
        let w = img.naturalWidth, h = img.naturalHeight;
        if (Math.max(w, h) > MAX_SIDE) {
            const sc = MAX_SIDE / Math.max(w, h);
            w = Math.round(w * sc);
            h = Math.round(h * sc);
        }
        const cleanName = (file.name || 'Foto').replace(/\.[^.]+$/, '');
        resetEditorMeta(cleanName);
        state.baseCanvas = makeCanvas(w, h);
        state.baseCanvas.getContext('2d').drawImage(img, 0, 0, w, h);
        state.originalCanvas = cloneCanvas(state.baseCanvas);
        state.dock = openPhotoTargetDock || 'adjust';
        pushHistory();
        showScreen('editor');
    } catch {
        toast(T('Impossibile aprire questa immagine', 'Could not open image'));
    } finally {
        setBusy(false);
    }
}

function createBlankDocument(w, h, bg, name) {
    resetEditorMeta(name);
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    if (bg.type === 'solid') {
        ctx.fillStyle = bg.c1 || '#16161c';
        ctx.fillRect(0, 0, w, h);
    } else if (bg.type === 'gradient') {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, bg.c1 || '#16161c');
        g.addColorStop(1, bg.c2 || '#1DB954');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    }
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    pushHistory();
}

function loadTemplate(tpl) {
    const def = tpl.build(uid);
    createBlankDocument(def.width, def.height, def.bg, T(tpl.it, tpl.en));
    state.layers = def.layers;
    state.selectedLayerId = def.layers[def.layers.length - 1]?.id || null;
    state.history = [];
    state.historyIdx = -1;
    state.dock = 'text';
    pushHistory();
    showScreen('editor');
}

async function addImageOverlayFile(file) {
    try {
        const url = URL.createObjectURL(file);
        const img = await loadImageElement(url);
        const dataUrl = (() => {
            const sc = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
            const c = makeCanvas(Math.round(img.naturalWidth * sc), Math.round(img.naturalHeight * sc));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL('image/png');
        })();
        URL.revokeObjectURL(url);
        const loaded = await loadImageElement(dataUrl);
        const bw = state.baseCanvas.width, bh = state.baseCanvas.height;
        const maxD = Math.min(bw, bh) * 0.55;
        const sc = Math.min(maxD / loaded.naturalWidth, maxD / loaded.naturalHeight);
        const layer = {
            id: uid(),
            type: 'image',
            name: (file.name || 'Foto').slice(0, 18),
            img: loaded,
            src: dataUrl,
            x: bw / 2,
            y: bh / 2,
            w: Math.round(loaded.naturalWidth * sc),
            h: Math.round(loaded.naturalHeight * sc),
            radius: 0,
            opacity: 1,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            blend: 'source-over',
            visible: true
        };
        state.layers.push(layer);
        state.selectedLayerId = layer.id;
        pushHistory();
        renderStage();
        renderToolPanel();
        updateLayersBadge();
        toast(T('Foto aggiunta come livello', 'Photo added as layer'));
    } catch {
        toast(T('Errore caricamento immagine', 'Error loading image'));
    }
}

// =====================================================================
// COLLAGE MAKER
// =====================================================================
const collageState = {
    layout: '4grid',
    ratio: '1:1',
    gap: 16,
    radius: 14,
    bgColor: '#121216',
    images: [],
    activeCell: 0,
    offsets: [],
    selected: null
};

function initCollage() {
    const lTabs = $('collageLayoutTabs');
    lTabs.innerHTML = '';
    COLLAGE_LAYOUTS.forEach(l => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (l.id === collageState.layout ? ' active' : '');
        b.textContent = l.name;
        b.addEventListener('click', () => {
            collageState.layout = l.id;
            lTabs.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === b));
            drawCollage();
        });
        lTabs.appendChild(b);
    });

    const rTabs = $('collageRatioTabs');
    rTabs.innerHTML = '';
    COLLAGE_RATIOS.forEach(r => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (r.id === collageState.ratio ? ' active' : '');
        b.textContent = r.id;
        b.addEventListener('click', () => {
            collageState.ratio = r.id;
            rTabs.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === b));
            drawCollage();
        });
        rTabs.appendChild(b);
    });

    $('collageGap').addEventListener('input', e => {
        collageState.gap = +e.target.value;
        $('collageGapVal').textContent = e.target.value;
        drawCollage();
    });
    $('collageRadius').addEventListener('input', e => {
        collageState.radius = +e.target.value;
        $('collageRadiusVal').textContent = e.target.value;
        drawCollage();
    });

    buildSwatches($('collageBgSwatches'), collageState.bgColor, col => {
        collageState.bgColor = col;
        drawCollage();
    });

    // Collage interattivo: trascina una foto per spostarla nella sua casella,
    // rilasciala su un'altra casella per scambiarle, tocca per selezionarla.
    const cc = $('collageCanvas');
    const toCanvasPt = e => {
        const rect = cc.getBoundingClientRect();
        return { x: (e.clientX - rect.left) * (cc.width / rect.width), y: (e.clientY - rect.top) * (cc.height / rect.height), k: cc.width / rect.width };
    };
    const cPointers = new Map();
    let cDrag = null;
    cc.style.touchAction = 'none';
    cc.addEventListener('pointerdown', e => {
        try { cc.setPointerCapture(e.pointerId); } catch (_) { /* puntatore sintetico */ }
        cPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const p = toCanvasPt(e);
        const cell = hitTestCollageCell(cc, collageState, p.x, p.y);
        if (cPointers.size === 2 && cDrag && collageState.images[cDrag.cell]) {
            const pts = [...cPointers.values()];
            const o = collageState.offsets[cDrag.cell];
            cDrag = { ...cDrag, pinch: true, dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom0: o.zoom, moved: true };
            return;
        }
        if (cell < 0) { cDrag = null; return; }
        collageState.offsets ||= [];
        const o = collageState.offsets[cell] ||= { x: 0, y: 0, zoom: 1 };
        cDrag = { cell, start: p, ox: o.x, oy: o.y, moved: false };
    });
    cc.addEventListener('pointermove', e => {
        if (!cDrag || !cPointers.has(e.pointerId)) return;
        cPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const o = collageState.offsets[cDrag.cell];
        if (cDrag.pinch && cPointers.size === 2) {
            const pts = [...cPointers.values()];
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            o.zoom = Math.min(4, Math.max(1, cDrag.zoom0 * d / Math.max(10, cDrag.dist)));
            syncCellBar(); drawCollage();
            return;
        }
        if (!collageState.images[cDrag.cell]) return;
        const p = toCanvasPt(e);
        const dx = p.x - cDrag.start.x, dy = p.y - cDrag.start.y;
        if (!cDrag.moved && Math.hypot(dx, dy) < 8 * p.k) return;
        cDrag.moved = true;
        o.x = cDrag.ox + dx; o.y = cDrag.oy + dy;
        const over = hitTestCollageCell(cc, collageState, p.x, p.y);
        cDrag.over = over;
        drawCollage(over >= 0 && over !== cDrag.cell ? over : collageState.selected ?? -1);
    });
    const endCollagePointer = e => {
        cPointers.delete(e.pointerId);
        if (!cDrag || cPointers.size > 0) return;
        const d = cDrag; cDrag = null;
        if (!d.moved) {
            // Tocco: casella vuota -> scegli foto; casella piena -> seleziona
            collageState.activeCell = d.cell;
            if (!collageState.images[d.cell]) { $('inputCollageCell').click(); return; }
            collageState.selected = collageState.selected === d.cell ? null : d.cell;
        } else if (!d.pinch && d.over >= 0 && d.over !== d.cell) {
            // Rilasciata su un'altra casella: scambia le due foto
            const I = collageState.images, O = collageState.offsets;
            [I[d.cell], I[d.over]] = [I[d.over], I[d.cell]];
            O[d.cell] = { x: 0, y: 0, zoom: 1 }; O[d.over] = { x: 0, y: 0, zoom: 1 };
            collageState.selected = d.over;
        } else if (!d.pinch) {
            collageState.selected = d.cell;
        }
        syncCellBar(); drawCollage();
    };
    cc.addEventListener('pointerup', endCollagePointer);
    cc.addEventListener('pointercancel', endCollagePointer);
    cc.addEventListener('wheel', e => {
        const p = toCanvasPt(e);
        const cell = hitTestCollageCell(cc, collageState, p.x, p.y);
        if (cell < 0 || !collageState.images[cell]) return;
        e.preventDefault();
        const o = (collageState.offsets ||= [])[cell] ||= { x: 0, y: 0, zoom: 1 };
        o.zoom = Math.min(4, Math.max(1, o.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
        collageState.selected = cell; syncCellBar(); drawCollage();
    }, { passive: false });

    // Barra della foto selezionata: zoom, sostituisci, rimuovi
    const bar = document.createElement('div');
    bar.className = 'collage-cellbar'; bar.id = 'collageCellBar'; bar.hidden = true;
    bar.innerHTML = `
        <div class="slider-row"><label>${T('Zoom foto', 'Photo zoom')}</label><input type="range" id="collageZoom" min="100" max="400" value="100"><span class="slider-val" id="collageZoomVal">1.0×</span></div>
        <div class="cellbar-actions">
            <button type="button" class="btn small" id="btnCellReplace">${T('Sostituisci', 'Replace')}</button>
            <button type="button" class="btn small" id="btnCellCenter">${T('Centra', 'Center')}</button>
            <button type="button" class="btn small danger" id="btnCellRemove">${T('Rimuovi', 'Remove')}</button>
        </div>`;
    const controls = document.querySelector('.collage-controls');
    controls.prepend(bar);
    const ch = document.createElement('button');
    ch.type = 'button'; ch.className = 'panel-handle'; ch.setAttribute('aria-label', T('Chiudi o apri pannello', 'Toggle panel'));
    ch.addEventListener('click', () => controls.classList.toggle('collapsed'));
    controls.prepend(ch);
    $('collageZoom').addEventListener('input', e => {
        const i = collageState.selected; if (i == null) return;
        collageState.offsets[i].zoom = +e.target.value / 100; syncCellBar(); drawCollage();
    });
    $('btnCellReplace').addEventListener('click', () => { if (collageState.selected == null) return; collageState.activeCell = collageState.selected; $('inputCollageCell').click(); });
    $('btnCellCenter').addEventListener('click', () => { const i = collageState.selected; if (i == null) return; collageState.offsets[i] = { x: 0, y: 0, zoom: 1 }; syncCellBar(); drawCollage(); });
    $('btnCellRemove').addEventListener('click', () => {
        const i = collageState.selected; if (i == null) return;
        collageState.images[i] = null; collageState.offsets[i] = { x: 0, y: 0, zoom: 1 }; collageState.selected = null; syncCellBar(); drawCollage();
    });

    $('inputCollageCell').addEventListener('change', async e => {
        const f = e.target.files?.[0];
        if (!f) return;
        const url = URL.createObjectURL(f);
        try {
            collageState.images[collageState.activeCell] = await loadImageElement(url);
            (collageState.offsets ||= [])[collageState.activeCell] = { x: 0, y: 0, zoom: 1 };
            collageState.selected = collageState.activeCell;
            syncCellBar();
            drawCollage();
        } finally {
            e.target.value = '';
        }
    });

    $('btnCollageFillAll').addEventListener('click', () => $('inputCollageMulti').click());
    $('inputCollageMulti').addEventListener('change', async e => {
        const files = Array.from(e.target.files || []);
        for (let i = 0; i < files.length && i < 9; i++) {
            const url = URL.createObjectURL(files[i]);
            collageState.images[i] = await loadImageElement(url);
            (collageState.offsets ||= [])[i] = { x: 0, y: 0, zoom: 1 };
        }
        collageState.selected = null; syncCellBar();
        drawCollage();
        e.target.value = '';
    });

    $('btnCollageToEditor').addEventListener('click', () => {
        const c = $('collageCanvas');
        renderCollageCanvas(c, collageState, -1);
        setTimeout(() => drawCollage(), 0);
        resetEditorMeta('Collage');
        state.baseCanvas = cloneCanvas(c);
        state.originalCanvas = cloneCanvas(c);
        state.dock = 'fx';
        pushHistory();
        showScreen('editor');
    });

    $('btnCollageExport').addEventListener('click', async () => {
        const c = $('collageCanvas');
        renderCollageCanvas(c, collageState, -1);
        setTimeout(() => drawCollage(), 0);
        c.toBlob(async blob => {
            if (blob) {
                await saveOrShareBlob(blob, `collage_${Date.now()}.png`, false);
                toast(T('Collage salvato!', 'Collage saved!'));
            }
        }, 'image/png');
    });
}

function drawCollage(highlight) {
    collageState.accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1DB954';
    const sel = collageState.selected != null && collageState.images[collageState.selected] ? collageState.selected : -1;
    renderCollageCanvas($('collageCanvas'), collageState, highlight ?? sel);
}
function syncCellBar() {
    const bar = $('collageCellBar'); if (!bar) return;
    const i = collageState.selected;
    const has = i != null && !!collageState.images[i];
    bar.hidden = !has;
    if (!has) return;
    const z = collageState.offsets?.[i]?.zoom || 1;
    $('collageZoom').value = String(Math.round(z * 100));
    $('collageZoomVal').textContent = z.toFixed(1) + '×';
}

// =====================================================================
// HISTORY (UNDO / REDO) & PROJECT SERIALIZATION
// =====================================================================
function serializeLayers(layers) {
    return layers.map(l => {
        const copy = { ...l };
        if (l.type === 'paint' && l.canvas) {
            copy.paintData = l.canvas.toDataURL('image/png');
            delete copy.canvas;
        }
        if (l.type === 'image') {
            delete copy.img;
        }
        return copy;
    });
}

async function deserializeLayers(rawLayers, w, h) {
    const out = [];
    for (const raw of rawLayers || []) {
        const l = { ...raw };
        if (l.type === 'paint') {
            const c = makeCanvas(w, h);
            if (l.paintData) {
                const img = await loadImageElement(l.paintData);
                c.getContext('2d').drawImage(img, 0, 0);
            }
            l.canvas = c;
            delete l.paintData;
        } else if (l.type === 'image' && l.src) {
            l.img = await loadImageElement(l.src);
        }
        out.push(l);
    }
    return out;
}

function captureSnapshot() {
    return {
        w: state.baseCanvas.width,
        h: state.baseCanvas.height,
        baseData: state.baseCanvas.toDataURL('image/png'),
        bgReplace: { ...state.bgReplace },
        adj: { ...state.adj },
        curves: JSON.parse(JSON.stringify(state.curves)),
        fx: { ...state.fx },
        frame: { ...state.frame },
        mask: { ...state.mask },
        leak: { ...state.leak },
        layers: serializeLayers(state.layers),
        selectedLayerId: state.selectedLayerId
    };
}

function pushHistory() {
    if (!state.baseCanvas) return;
    const snap = captureSnapshot();
    state.history = state.history.slice(0, state.historyIdx + 1);
    state.history.push(snap);
    if (state.history.length > 22) state.history.shift();
    state.historyIdx = state.history.length - 1;
    updateHistoryButtons();
}

async function restoreSnapshot(snap) {
    const img = await loadImageElement(snap.baseData);
    state.baseCanvas = makeCanvas(snap.w, snap.h);
    state.baseCanvas.getContext('2d').drawImage(img, 0, 0);
    state.bgReplace = { ...snap.bgReplace };
    state.adj = { ...snap.adj };
    state.curves = JSON.parse(JSON.stringify(snap.curves));
    state.fx = { ...snap.fx };
    state.frame = { ...snap.frame };
    state.mask = { ...snap.mask };
    state.leak = { ...snap.leak };
    state.layers = await deserializeLayers(snap.layers, snap.w, snap.h);
    state.selectedLayerId = snap.selectedLayerId;
    state.processedDirty = true;
    updateHistoryButtons();
    updateLayersBadge();
    renderToolPanel();
    renderStage();
}

function updateHistoryButtons() {
    $('btnUndo').disabled = state.historyIdx <= 0;
    $('btnRedo').disabled = state.historyIdx >= state.history.length - 1;
}

$('btnUndo').addEventListener('click', () => {
    if (state.historyIdx > 0) {
        state.historyIdx--;
        restoreSnapshot(state.history[state.historyIdx]);
    }
});
$('btnRedo').addEventListener('click', () => {
    if (state.historyIdx < state.history.length - 1) {
        state.historyIdx++;
        restoreSnapshot(state.history[state.historyIdx]);
    }
});

async function saveCurrentProjectToDb() {
    setBusy(true, T('Salvataggio progetto...', 'Saving project...'));
    try {
        const comp = renderCompositeCanvas(false);
        const tw = 360, th = Math.round(comp.height * (tw / comp.width));
        const tc = makeCanvas(tw, th);
        tc.getContext('2d').drawImage(comp, 0, 0, tw, th);
        const snap = captureSnapshot();
        await saveProject({
            id: state.projectId,
            name: state.exportOpts.filename || state.projectName,
            width: state.baseCanvas.width,
            height: state.baseCanvas.height,
            thumb: tc.toDataURL('image/jpeg', 0.8),
            origData: state.originalCanvas.toDataURL('image/png'),
            snap
        });
        toast(T('Progetto salvato nei Progetti!', 'Saved to Projects!'));
    } catch {
        toast(T('Errore salvataggio progetto', 'Error saving project'));
    } finally {
        setBusy(false);
    }
}

async function loadSavedProject(id) {
    setBusy(true, T('Apertura progetto...', 'Opening project...'));
    try {
        const proj = await getProject(id);
        if (!proj?.snap) return;
        resetEditorMeta(proj.name, proj.id);
        await restoreSnapshot(proj.snap);
        if (proj.origData) {
            const origImg = await loadImageElement(proj.origData);
            state.originalCanvas = makeCanvas(origImg.naturalWidth, origImg.naturalHeight);
            state.originalCanvas.getContext('2d').drawImage(origImg, 0, 0);
        } else {
            state.originalCanvas = cloneCanvas(state.baseCanvas);
        }
        state.history = [proj.snap];
        state.historyIdx = 0;
        updateHistoryButtons();
        state.dock = 'adjust';
        showScreen('editor');
    } finally {
        setBusy(false);
    }
}

// =====================================================================
// COMPOSITING PIPELINE & STAGE RENDERER
// =====================================================================
function ensureProcessedBase() {
    if (state.processedDirty || !state.processedCanvas) {
        state.processedCanvas = processBaseImage(state.baseCanvas, state.adj, state.curves, state.fx);
        state.processedDirty = false;
    }
    return state.processedCanvas;
}

function renderCompositeCanvas(includeGuides = false) {
    const w = state.baseCanvas.width, h = state.baseCanvas.height;
    const out = makeCanvas(w, h);
    const ctx = out.getContext('2d');

    if (state.comparing && state.originalCanvas) {
        ctx.drawImage(state.originalCanvas, 0, 0, w, h);
        return out;
    }

    // 1. Cutout background replacement (under base image)
    const bg = state.bgReplace;
    if (bg.mode === 'solid') {
        ctx.fillStyle = bg.color1;
        ctx.fillRect(0, 0, w, h);
    } else if (bg.mode === 'gradient') {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, bg.color1);
        g.addColorStop(1, bg.color2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    } else if (bg.mode === 'blur' && state.originalCanvas) {
        ctx.save();
        ctx.filter = 'blur(18px)';
        ctx.drawImage(state.originalCanvas, -20, -20, w + 40, h + 40);
        ctx.restore();
    }

    // 2. Processed Base Photo (with optional live straighten / tilt preview)
    const base = ensureProcessedBase();
    if (Math.abs(state.straighten) > 0.1 || Math.abs(state.tiltX) > 0.1 || Math.abs(state.tiltY) > 0.1) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        const rad = (state.straighten * Math.PI) / 180;
        const sc = 1 + Math.abs(Math.sin(rad)) * 0.45 + (Math.abs(state.tiltX) + Math.abs(state.tiltY)) * 0.008;
        ctx.rotate(rad);
        ctx.transform(1, state.tiltY * 0.008, state.tiltX * 0.008, 1, 0, 0);
        ctx.scale(sc, sc);
        ctx.drawImage(base, -w / 2, -h / 2);
        ctx.restore();
    } else {
        ctx.drawImage(base, 0, 0);
    }

    // 3. Layers stack (paint, shapes, stickers, images, text, callouts)
    for (const layer of state.layers) {
        renderLayer(ctx, layer, () => renderStage());
    }

    // 4. Light Leaks / Grain
    renderLightLeak(ctx, w, h, state.leak);

    // 5. Shape Mask
    applyShapeMask(ctx, w, h, state.mask);

    // 6. Frame
    renderFrame(ctx, w, h, state.frame);

    // 7. Interactive Selection Handles (editor view only)
    if (includeGuides && state.selectedLayerId && !isPixelBrushActive()) {
        const sel = state.layers.find(l => l.id === state.selectedLayerId && l.visible !== false);
        if (sel) drawSelectionBox(ctx, sel, state.view.scale);
    }

    return out;
}

const stageCanvas = $('stageCanvas');
const stageCtx = stageCanvas.getContext('2d');
let renderQueued = false;

function scheduleRender(dirtyBase = false) {
    if (dirtyBase) state.processedDirty = true;
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
        renderQueued = false;
        renderStage();
    });
}

function resizeStageCanvas() {
    const box = $('canvasStage');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rw = Math.max(100, box.clientWidth);
    const rh = Math.max(100, box.clientHeight);
    stageCanvas.width = Math.round(rw * dpr);
    stageCanvas.height = Math.round(rh * dpr);
    stageCanvas.style.width = rw + 'px';
    stageCanvas.style.height = rh + 'px';
}

function fitViewToStage() {
    if (!state.baseCanvas) return;
    const box = $('canvasStage');
    const pad = 28;
    // Su telefono il pannello degli strumenti copre ~16px in basso della tela (angoli arrotondati)
    const overlap = window.innerWidth < 900 ? 16 : 0;
    const availW = Math.max(60, box.clientWidth - pad * 2);
    const availH = Math.max(60, box.clientHeight - overlap - pad * 2);
    const sc = Math.min(availW / state.baseCanvas.width, availH / state.baseCanvas.height, 1.6);
    state.view.scale = sc;
    state.view.tx = (box.clientWidth - state.baseCanvas.width * sc) / 2;
    state.view.ty = (box.clientHeight - overlap - state.baseCanvas.height * sc) / 2;
    state.view.fitted = true;
    updateHud();
}
// Se la tela cambia dimensione (pannello più alto o più basso, rotazione) e non hai
// spostato o ingrandito l'immagine a mano, l'immagine resta centrata e intera.
new ResizeObserver(() => {
    if (state.baseCanvas && state.view.fitted !== false) { fitViewToStage(); renderStage(); }
}).observe($('canvasStage'));

function updateHud() {
    if (!state.baseCanvas) return;
    $('hudZoom').textContent = Math.round(state.view.scale * 100) + '%';
    $('hudDims').textContent = `${state.baseCanvas.width}×${state.baseCanvas.height}`;
    updateLayersBadge();
}

function setHint(text = '') {
    const el = $('hudHint');
    el.hidden = !text;
    el.textContent = text;
}

function updateLayersBadge() {
    $('layersCount').textContent = String(state.layers.length + 1);
}

function renderStage() {
    if (!state.baseCanvas || currentScreen !== 'editor') return;
    syncIsoUi();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vw = stageCanvas.width / dpr;
    const vh = stageCanvas.height / dpr;

    stageCtx.save();
    stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stageCtx.clearRect(0, 0, vw, vh);

    const { scale, tx, ty } = state.view;
    const dw = state.baseCanvas.width * scale;
    const dh = state.baseCanvas.height * scale;

    // Checkerboard under document
    drawCheckerboard(stageCtx, tx, ty, dw, dh);

    // Composite document
    const comp = renderCompositeCanvas(true);
    stageCtx.save();
    stageCtx.shadowColor = 'rgba(0,0,0,0.45)';
    stageCtx.shadowBlur = 24;
    stageCtx.drawImage(comp, tx, ty, dw, dh);
    stageCtx.restore();

    // Crop Overlay
    if (state.dock === 'tools' && state.toolsSub === 'crop' && state.cropRect) {
        drawCropOverlay(stageCtx, tx, ty, scale, state.baseCanvas.width, state.baseCanvas.height, state.cropRect);
    }

    // Clone Source Crosshair
    if (((state.dock === 'tools' && state.toolsSub === 'clone') || (state.dock === 'retouch' && state.retouchMode === 'clone')) && state.cloneSource) {
        const sx = tx + state.cloneSource.x * scale;
        const sy = ty + state.cloneSource.y * scale;
        stageCtx.save();
        stageCtx.strokeStyle = '#1DB954';
        stageCtx.lineWidth = 2;
        stageCtx.beginPath();
        stageCtx.arc(sx, sy, 10, 0, Math.PI * 2);
        stageCtx.moveTo(sx - 15, sy); stageCtx.lineTo(sx + 15, sy);
        stageCtx.moveTo(sx, sy - 15); stageCtx.lineTo(sx, sy + 15);
        stageCtx.stroke();
        stageCtx.restore();
    }

    // Lasso Path Preview
    if (state.dock === 'cutout' && state.cutoutSub === 'lasso' && state.lassoPoints.length > 1) {
        stageCtx.save();
        stageCtx.strokeStyle = '#1DB954';
        stageCtx.lineWidth = 2;
        stageCtx.setLineDash([6, 4]);
        stageCtx.beginPath();
        state.lassoPoints.forEach((p, idx) => {
            const sx = tx + p.x * scale, sy = ty + p.y * scale;
            if (idx === 0) stageCtx.moveTo(sx, sy); else stageCtx.lineTo(sx, sy);
        });
        stageCtx.stroke();
        stageCtx.restore();
    }

    stageCtx.restore();
    updateHud();
}

function drawCheckerboard(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const s = 12;
    ctx.fillStyle = '#25252b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1a1a1f';
    for (let py = Math.floor(y); py < y + h; py += s) {
        for (let px = Math.floor(x); px < x + w; px += s) {
            if ((((px - Math.floor(x)) / s + (py - Math.floor(y)) / s) | 0) % 2 === 0) {
                ctx.fillRect(px, py, s, s);
            }
        }
    }
    ctx.restore();
}

function drawCropOverlay(ctx, tx, ty, sc, cw, ch, r) {
    const rx = tx + r.x * sc, ry = ty + r.y * sc, rw = r.w * sc, rh = r.h * sc;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.rect(tx, ty, cw * sc, ch * sc);
    ctx.rect(rx, ry, rw, rh);
    ctx.fill('evenodd');

    // Rule of thirds
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(rx + (rw * i) / 3, ry); ctx.lineTo(rx + (rw * i) / 3, ry + rh);
        ctx.moveTo(rx, ry + (rh * i) / 3); ctx.lineTo(rx + rw, ry + (rh * i) / 3);
        ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    // Corner handles
    ctx.fillStyle = '#1DB954';
    const corners = [[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]];
    for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    ctx.restore();
}

window.addEventListener('resize', () => {
    if (currentScreen === 'editor') {
        resizeStageCanvas();
        fitViewToStage();
        renderStage();
    }
});

$('hudZoom').addEventListener('click', () => { fitViewToStage(); renderStage(); });
$('btnHudAddImage').addEventListener('click', () => $('inputAddOverlay').click());
$('btnEditImageLayer').addEventListener('click', () => startImageEdit(state.layers.find(l => l.id === state.selectedLayerId)));
$('btnIsoDone').addEventListener('click', () => endImageEdit(false));
$('btnIsoCancel').addEventListener('click', () => endImageEdit(true));

// Before/After Compare Button (hold)
const cmpBtn = $('btnCompare');
const startCmp = () => { state.comparing = true; cmpBtn.classList.add('active'); renderStage(); };
const endCmp = () => { if (!state.comparing) return; state.comparing = false; cmpBtn.classList.remove('active'); renderStage(); };
cmpBtn.addEventListener('pointerdown', startCmp);
window.addEventListener('pointerup', endCmp);
window.addEventListener('pointercancel', endCmp);

$('btnQuickExport').addEventListener('click', () => {
    state.dock = 'export';
    renderDock();
    renderToolPanel();
});

// =====================================================================
// CANVAS GESTURES (Pointer, Touch Pinch/Pan, Brushes, Crop, Overlays)
// =====================================================================
function isPixelBrushActive() {
    if (state.dock === 'draw') return true;
    if (state.dock === 'retouch') return true;
    if (state.dock === 'cutout' && state.cutoutSub !== 'bg') return true;
    if (state.dock === 'tools' && (state.toolsSub === 'liquify' || state.toolsSub === 'clone' || state.toolsSub === 'crop')) return true;
    return false;
}

function screenToCanvas(clientX, clientY) {
    const rect = stageCanvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
        x: (sx - state.view.tx) / state.view.scale,
        y: (sy - state.view.ty) / state.view.scale,
        sx, sy
    };
}

function ensurePaintLayer() {
    let layer = state.layers.find(l => l.id === state.selectedLayerId && l.type === 'paint');
    if (!layer) layer = [...state.layers].reverse().find(l => l.type === 'paint');
    if (!layer) {
        layer = {
            id: uid(),
            type: 'paint',
            name: T('Disegno', 'Paint'),
            canvas: makeCanvas(state.baseCanvas.width, state.baseCanvas.height),
            opacity: 1,
            blend: 'source-over',
            visible: true
        };
        state.layers.push(layer);
        state.selectedLayerId = layer.id;
        updateLayersBadge();
    }
    return layer;
}

const activePointers = new Map();
let gesture = null; // { kind, ... }
let lastTapTime = 0;

stageCanvas.addEventListener('pointerdown', e => {
    if (!state.baseCanvas) return;
    stageCanvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom & pan
    if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        gesture = {
            kind: 'pinch',
            dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
            midX: (pts[0].x + pts[1].x) / 2,
            midY: (pts[0].y + pts[1].y) / 2,
            startScale: state.view.scale,
            startTx: state.view.tx,
            startTy: state.view.ty
        };
        return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);
    const now = Date.now();

    // 1. CROP MODE
    if (state.dock === 'tools' && state.toolsSub === 'crop' && state.cropRect) {
        const r = state.cropRect;
        const tol = 22 / state.view.scale;
        const corners = [
            ['tl', r.x, r.y], ['tr', r.x + r.w, r.y],
            ['br', r.x + r.w, r.y + r.h], ['bl', r.x, r.y + r.h]
        ];
        for (const [handle, cx, cy] of corners) {
            if (Math.hypot(pt.x - cx, pt.y - cy) <= tol) {
                gesture = { kind: 'crop', handle, startPt: pt, orig: { ...r } };
                return;
            }
        }
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
            gesture = { kind: 'crop', handle: 'move', startPt: pt, orig: { ...r } };
            return;
        }
    }

    // 2. DRAW MODE
    if (state.dock === 'draw') {
        if (state.brush.eyedropper) {
            const comp = renderCompositeCanvas(false);
            const px = clamp(Math.round(pt.x), 0, comp.width - 1);
            const py = clamp(Math.round(pt.y), 0, comp.height - 1);
            const d = comp.getContext('2d').getImageData(px, py, 1, 1).data;
            const hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
            state.brush.color = hex;
            state.brush.eyedropper = false;
            renderToolPanel();
            toast(T(`Colore prelevato: ${hex}`, `Color picked: ${hex}`));
            return;
        }
        const paintLayer = ensurePaintLayer();
        if (state.brush.type === 'bucket') {
            bucketFloodFill(paintLayer.canvas.getContext('2d'), pt.x, pt.y, state.brush.color, state.brush.opacity);
            pushHistory();
            renderStage();
            return;
        }
        gesture = { kind: 'draw', layer: paintLayer, last: pt };
        drawBrushSegment(paintLayer.canvas.getContext('2d'), pt.x, pt.y, pt.x + 0.1, pt.y + 0.1, state.brush);
        renderStage();
        return;
    }

    // 3. LIQUIFY
    if (state.dock === 'tools' && state.toolsSub === 'liquify') {
        gesture = { kind: 'liquify', last: pt };
        if (state.liquifyMode !== 'push') {
            applyLiquifyBrush(state.baseCanvas.getContext('2d'), pt.x, pt.y, 0, 0, state.liquifySize, state.liquifyStrength / 100, state.liquifyMode);
            scheduleRender(true);
        }
        return;
    }

    // 4. CLONE STAMP / RETOUCH
    if ((state.dock === 'tools' && state.toolsSub === 'clone') || state.dock === 'retouch') {
        const isClone = state.dock === 'tools' || state.retouchMode === 'clone';
        if (isClone && (state.clonePicking || !state.cloneSource)) {
            state.cloneSource = { x: pt.x, y: pt.y };
            state.clonePicking = false;
            setHint(T('Sorgente impostata! Dipingi per clonare', 'Source set! Paint to clone'));
            renderStage();
            renderToolPanel();
            return;
        }
        if (isClone) {
            state.cloneOffset = { dx: state.cloneSource.x - pt.x, dy: state.cloneSource.y - pt.y };
        }
        gesture = { kind: 'retouch', last: pt, mode: isClone ? 'clone' : state.retouchMode };
        applyRetouchBrush(state.baseCanvas.getContext('2d'), pt.x, pt.y, 0, 0, state.retouchSize, state.retouchStrength / 100, gesture.mode, state.cloneOffset);
        scheduleRender(true);
        return;
    }

    // 5. CUTOUT (Magic Wand, Erase, Restore, Lasso)
    if (state.dock === 'cutout' && state.cutoutSub !== 'bg') {
        if (state.cutoutSub === 'wand') {
            magicWandErase(state.baseCanvas.getContext('2d'), pt.x, pt.y, state.cutoutTol, state.cutoutFeather);
            state.processedDirty = true;
            pushHistory();
            renderStage();
            toast(T('Area rimossa', 'Area erased'));
            return;
        }
        if (state.cutoutSub === 'lasso') {
            state.lassoPoints = [{ x: pt.x, y: pt.y }];
            gesture = { kind: 'lasso' };
            renderStage();
            return;
        }
        gesture = { kind: 'cutoutBrush', sub: state.cutoutSub, last: pt };
        applyCutoutBrush(pt.x, pt.y, pt.x + 0.1, pt.y + 0.1, state.cutoutSub);
        scheduleRender(true);
        return;
    }

    // 6. OVERLAY SELECTION & DIRECT MANIPULATION
    const testCtx = state.baseCanvas.getContext('2d');
    const selected = state.layers.find(l => l.id === state.selectedLayerId && l.visible !== false);
    if (selected) {
        const hit = hitTestLayerHandle(testCtx, selected, pt.x, pt.y, state.view.scale);
        if (hit) {
            if (hit === 'move' && now - lastTapTime < 320 && (selected.type === 'text' || selected.type === 'callout')) {
                // Double tap to focus text input
                state.dock = 'text';
                renderDock();
                renderToolPanel();
                setTimeout(() => document.getElementById('txtEditArea')?.focus(), 40);
                lastTapTime = 0;
                return;
            }
            lastTapTime = now;
            gesture = {
                kind: 'layer',
                mode: hit,
                layer: selected,
                startPt: pt,
                origX: selected.x,
                origY: selected.y,
                origRot: selected.rotation || 0,
                origSX: selected.scaleX ?? 1,
                origSY: selected.scaleY ?? 1,
                startDist: Math.max(10, Math.hypot(pt.x - selected.x, pt.y - selected.y)),
                startAngle: Math.atan2(pt.y - selected.y, pt.x - selected.x)
            };
            return;
        }
    }

    // Check hitting any other visible non-paint layer top-down
    for (let i = state.layers.length - 1; i >= 0; i--) {
        const l = state.layers[i];
        if (l.visible === false || l.type === 'paint') continue;
        const hit = hitTestLayerHandle(testCtx, l, pt.x, pt.y, state.view.scale);
        if (hit) {
            state.selectedLayerId = l.id;
            lastTapTime = now;
            gesture = {
                kind: 'layer', mode: 'move', layer: l, startPt: pt,
                origX: l.x, origY: l.y, origRot: l.rotation || 0, origSX: l.scaleX ?? 1, origSY: l.scaleY ?? 1
            };
            renderStage();
            renderToolPanel();
            return;
        }
    }

    // Otherwise pan viewport
    state.selectedLayerId = null;
    gesture = { kind: 'pan', startX: e.clientX, startY: e.clientY, startTx: state.view.tx, startTy: state.view.ty };
    renderStage();
});

stageCanvas.addEventListener('pointermove', e => {
    const pt = screenToCanvas(e.clientX, e.clientY);
    updateBrushCursor(e.clientX, e.clientY);

    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (!gesture) return;

    if (gesture.kind === 'pinch' && activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const factor = dist / Math.max(10, gesture.dist);
        const newScale = clamp(gesture.startScale * factor, 0.12, 8);
        const rect = stageCanvas.getBoundingClientRect();
        const mx = gesture.midX - rect.left, my = gesture.midY - rect.top;
        state.view.scale = newScale;
        state.view.fitted = false;
        state.view.tx = (midX - rect.left) - ((mx - gesture.startTx) / gesture.startScale) * newScale;
        state.view.ty = (midY - rect.top) - ((my - gesture.startTy) / gesture.startScale) * newScale;
        scheduleRender(false);
        return;
    }

    if (gesture.kind === 'pan') {
        state.view.fitted = false;
        state.view.tx = gesture.startTx + (e.clientX - gesture.startX);
        state.view.ty = gesture.startTy + (e.clientY - gesture.startY);
        scheduleRender(false);
        return;
    }

    if (gesture.kind === 'draw') {
        drawBrushSegment(gesture.layer.canvas.getContext('2d'), gesture.last.x, gesture.last.y, pt.x, pt.y, state.brush);
        gesture.last = pt;
        scheduleRender(false);
        return;
    }

    if (gesture.kind === 'liquify') {
        const dx = pt.x - gesture.last.x, dy = pt.y - gesture.last.y;
        applyLiquifyBrush(state.baseCanvas.getContext('2d'), pt.x, pt.y, dx, dy, state.liquifySize, state.liquifyStrength / 100, state.liquifyMode);
        gesture.last = pt;
        scheduleRender(true);
        return;
    }

    if (gesture.kind === 'retouch') {
        const dx = pt.x - gesture.last.x, dy = pt.y - gesture.last.y;
        applyRetouchBrush(state.baseCanvas.getContext('2d'), pt.x, pt.y, dx, dy, state.retouchSize, state.retouchStrength / 100, gesture.mode, state.cloneOffset);
        gesture.last = pt;
        scheduleRender(true);
        return;
    }

    if (gesture.kind === 'cutoutBrush') {
        applyCutoutBrush(gesture.last.x, gesture.last.y, pt.x, pt.y, gesture.sub);
        gesture.last = pt;
        scheduleRender(true);
        return;
    }

    if (gesture.kind === 'lasso') {
        const last = state.lassoPoints[state.lassoPoints.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 4) {
            state.lassoPoints.push({ x: pt.x, y: pt.y });
            scheduleRender(false);
        }
        return;
    }

    if (gesture.kind === 'crop') {
        const o = gesture.orig;
        const bw = state.baseCanvas.width, bh = state.baseCanvas.height;
        const dx = pt.x - gesture.startPt.x, dy = pt.y - gesture.startPt.y;
        const r = state.cropRect;
        if (gesture.handle === 'move') {
            r.x = clamp(o.x + dx, 0, bw - o.w);
            r.y = clamp(o.y + dy, 0, bh - o.h);
        } else {
            let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
            if (gesture.handle.includes('l')) x1 = clamp(o.x + dx, 0, x2 - 40);
            if (gesture.handle.includes('r')) x2 = clamp(o.x + o.w + dx, x1 + 40, bw);
            if (gesture.handle.includes('t')) y1 = clamp(o.y + dy, 0, y2 - 40);
            if (gesture.handle.includes('b')) y2 = clamp(o.y + o.h + dy, y1 + 40, bh);
            // Enforce ratio if locked
            const ratioVal = parseCropRatio(state.cropRatio);
            if (ratioVal) {
                const nw = x2 - x1;
                const nh = clamp(nw / ratioVal, 40, bh);
                if (gesture.handle.includes('t')) y1 = Math.max(0, y2 - nh);
                else y2 = Math.min(bh, y1 + nh);
            }
            r.x = x1; r.y = y1; r.w = x2 - x1; r.h = y2 - y1;
        }
        scheduleRender(false);
        return;
    }

    if (gesture.kind === 'layer') {
        const l = gesture.layer;
        if (gesture.mode === 'move') {
            let nx = gesture.origX + (pt.x - gesture.startPt.x);
            let ny = gesture.origY + (pt.y - gesture.startPt.y);
            // Gentle center snap
            const cx = state.baseCanvas.width / 2, cy = state.baseCanvas.height / 2;
            if (Math.abs(nx - cx) < 14 / state.view.scale) nx = cx;
            if (Math.abs(ny - cy) < 14 / state.view.scale) ny = cy;
            l.x = nx; l.y = ny;
        } else if (gesture.mode === 'scale') {
            const dist = Math.max(10, Math.hypot(pt.x - l.x, pt.y - l.y));
            const fac = clamp(dist / gesture.startDist, 0.1, 10);
            l.scaleX = gesture.origSX * fac;
            l.scaleY = gesture.origSY * fac;
        } else if (gesture.mode === 'rotate') {
            const ang = Math.atan2(pt.y - l.y, pt.x - l.x);
            let deg = gesture.origRot + ((ang - gesture.startAngle) * 180) / Math.PI;
            if (Math.abs(deg % 90) < 4) deg = Math.round(deg / 90) * 90;
            l.rotation = deg;
        }
        scheduleRender(false);
    }
});

function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (!gesture) return;
    const g = gesture;
    gesture = null;

    if (g.kind === 'draw' || g.kind === 'liquify' || g.kind === 'retouch' || g.kind === 'cutoutBrush' || g.kind === 'layer') {
        pushHistory();
    } else if (g.kind === 'lasso' && state.lassoPoints.length > 4) {
        applyLassoCutout(state.lassoPoints);
        state.lassoPoints = [];
        state.processedDirty = true;
        pushHistory();
        renderStage();
        toast(T('Ritaglio lazo applicato!', 'Lasso cutout applied!'));
    }
}
stageCanvas.addEventListener('pointerup', endPointer);
stageCanvas.addEventListener('pointercancel', endPointer);
stageCanvas.addEventListener('pointerleave', () => { $('brushCursor').style.display = 'none'; });

// Desktop Wheel Zoom
stageCanvas.addEventListener('wheel', e => {
    if (!state.baseCanvas) return;
    e.preventDefault();
    const rect = stageCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const newScale = clamp(state.view.scale * factor, 0.12, 8);
    state.view.tx = mx - ((mx - state.view.tx) / state.view.scale) * newScale;
    state.view.ty = my - ((my - state.view.ty) / state.view.scale) * newScale;
    state.view.scale = newScale;
    state.view.fitted = false;
    scheduleRender(false);
}, { passive: false });

function updateBrushCursor(clientX, clientY) {
    const cur = $('brushCursor');
    let size = 0;
    if (state.dock === 'draw' && !state.brush.eyedropper && state.brush.type !== 'bucket') size = state.brush.size;
    else if (state.dock === 'tools' && state.toolsSub === 'liquify') size = state.liquifySize * 2;
    else if (state.dock === 'retouch' || (state.dock === 'tools' && state.toolsSub === 'clone')) size = state.retouchSize * 2;
    else if (state.dock === 'cutout' && (state.cutoutSub === 'erase' || state.cutoutSub === 'restore')) size = state.cutoutBrush * 2;
    if (!size) { cur.style.display = 'none'; return; }
    const rect = $('canvasStage').getBoundingClientRect();
    const px = Math.max(8, size * state.view.scale);
    cur.style.display = 'block';
    cur.style.left = (clientX - rect.left) + 'px';
    cur.style.top = (clientY - rect.top) + 'px';
    cur.style.width = px + 'px';
    cur.style.height = px + 'px';
}

function applyCutoutBrush(x0, y0, x1, y1, mode) {
    const ctx = state.baseCanvas.getContext('2d');
    const r = state.cutoutBrush;
    ctx.save();
    if (mode === 'erase') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = r * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
    } else if (mode === 'restore' && state.originalCanvas) {
        ctx.beginPath();
        ctx.arc(x1, y1, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(state.originalCanvas, 0, 0, state.baseCanvas.width, state.baseCanvas.height);
    }
    ctx.restore();
}

function applyLassoCutout(points) {
    const w = state.baseCanvas.width, h = state.baseCanvas.height;
    const tmp = cloneCanvas(state.baseCanvas);
    const ctx = state.baseCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
}

// =====================================================================
// TOOL DOCK (12 WORKSPACES)
// =====================================================================
const DOCK_ITEMS = [
    { id: 'tools', it: 'Strumenti', en: 'Tools', icon: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>' },
    { id: 'adjust', it: 'Regola', en: 'Adjust', icon: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>' },
    { id: 'curves', it: 'Curve', en: 'Curves', icon: '<path d="M3 20C9 20 11 4 21 4"/><rect x="3" y="3" width="18" height="18" rx="2" stroke-opacity=".35"/>' },
    { id: 'fx', it: 'Effetti', en: 'FX', icon: '<path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"/>' },
    { id: 'retouch', it: 'Ritocco', en: 'Retouch', icon: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>' },
    { id: 'cutout', it: 'Scontorna', en: 'Cutout', icon: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/>' },
    { id: 'draw', it: 'Disegna', en: 'Draw', icon: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>' },
    { id: 'text', it: 'Testo', en: 'Text', icon: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>' },
    { id: 'stickers', it: 'Sticker', en: 'Stickers', icon: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>' },
    { id: 'frames', it: 'Cornici', en: 'Frames', icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>' },
    { id: 'fit', it: 'Adatta', en: 'Fit', icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="6" width="10" height="12" rx="1"/>' },
    { id: 'export', it: 'Esporta', en: 'Export', icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>' }
];

function renderDock() {
    const dock = $('toolDock');
    dock.innerHTML = '';
    DOCK_ITEMS.filter(item => !(state.iso && (item.id === 'export' || item.id === 'fit'))).forEach(item => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dock-btn' + (state.dock === item.id ? ' active' : '') + (state.dock === item.id && state.panelCollapsed ? ' collapsed' : '');
        b.innerHTML = `<svg class="i" viewBox="0 0 24 24">${item.icon}</svg><span>${T(item.it, item.en)}</span>`;
        b.addEventListener('click', () => {
            // Commit pending straighten/tilt if leaving tools
            if (state.dock === 'tools' && item.id !== 'tools' && (state.straighten || state.tiltX || state.tiltY)) {
                commitTransformGeometry();
            }
            // Stesso strumento: chiude o riapre il pannello
            if (state.dock === item.id) { setPanelCollapsed(!state.panelCollapsed); return; }
            state.panelCollapsed = false;
            state.dock = item.id;
            if (item.id === 'tools' && state.toolsSub === 'crop') initCropRect();
            else state.cropRect = null;
            setHint('');
            renderDock();
            renderToolPanel();
            renderStage();
        });
        dock.appendChild(b);
    });
}

// =====================================================================
// CONTEXTUAL TOOL PANELS
// =====================================================================
function setPanelCollapsed(v) {
    state.panelCollapsed = v;
    $('toolPanel').hidden = v;
    renderDock();
}
function renderToolPanel() {
    const panel = $('toolPanel');
    panel.innerHTML = '';
    panel.hidden = !!state.panelCollapsed;
    if (!state.baseCanvas) return;
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'panel-handle';
    handle.setAttribute('aria-label', T('Chiudi pannello', 'Close panel'));
    handle.addEventListener('click', () => setPanelCollapsed(true));
    panel.appendChild(handle);

    switch (state.dock) {
        case 'tools': renderToolsPanel(panel); break;
        case 'adjust': renderAdjustPanel(panel); break;
        case 'curves': renderCurvesPanel(panel); break;
        case 'fx': renderFxPanel(panel); break;
        case 'retouch': renderRetouchPanel(panel); break;
        case 'cutout': renderCutoutPanel(panel); break;
        case 'draw': renderDrawPanel(panel); break;
        case 'text': renderTextPanel(panel); break;
        case 'stickers': renderStickersPanel(panel); break;
        case 'frames': renderFramesPanel(panel); break;
        case 'fit': renderFitPanel(panel); break;
        case 'export': renderExportPanel(panel); break;
    }
}

function makeSlider(label, min, max, value, step, onInput, onCommit = null, suffix = '') {
    const row = document.createElement('div');
    row.className = 'slider-row';
    row.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><span class="slider-val">${value}${suffix}</span>`;
    const inp = row.querySelector('input');
    const val = row.querySelector('.slider-val');
    inp.addEventListener('input', () => {
        val.textContent = inp.value + suffix;
        onInput(parseFloat(inp.value));
    });
    if (onCommit) inp.addEventListener('change', () => onCommit(parseFloat(inp.value)));
    return row;
}

function buildSwatches(container, activeColor, onSelect, includeTransparent = false) {
    container.innerHTML = '';
    if (includeTransparent) {
        const tr = document.createElement('button');
        tr.type = 'button';
        tr.className = 'swatch' + (activeColor === 'transparent' ? ' active' : '');
        tr.style.background = 'repeating-conic-gradient(#666 0% 25%, #333 0% 50%) 50%/10px 10px';
        tr.title = T('Trasparente', 'Transparent');
        tr.addEventListener('click', () => {
            container.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
            tr.classList.add('active');
            onSelect('transparent');
        });
        container.appendChild(tr);
    }
    const pickerWrap = document.createElement('label');
    pickerWrap.className = 'swatch-picker';
    pickerWrap.title = T('Colore personalizzato', 'Custom color');
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = activeColor && activeColor.startsWith('#') ? activeColor : '#ffffff';
    picker.addEventListener('input', () => onSelect(picker.value));
    pickerWrap.appendChild(picker);
    container.appendChild(pickerWrap);

    PALETTE.forEach(hex => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch' + (activeColor?.toLowerCase() === hex.toLowerCase() ? ' active' : '');
        b.style.background = hex;
        b.addEventListener('click', () => {
            container.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
            b.classList.add('active');
            picker.value = hex;
            onSelect(hex);
        });
        container.appendChild(b);
    });
}

// ---------- 1. TOOLS PANEL (Crop, Transform, Liquify, Clone, Perspective, Resize) ----------
function parseCropRatio(id) {
    if (id === '1:1') return 1;
    if (id === '4:5') return 4 / 5;
    if (id === '16:9') return 16 / 9;
    if (id === '9:16') return 9 / 16;
    if (id === '3:2') return 3 / 2;
    if (id === '4:3') return 4 / 3;
    return null;
}

function initCropRect() {
    const w = state.baseCanvas.width, h = state.baseCanvas.height;
    const ratio = parseCropRatio(state.cropRatio);
    if (!ratio) {
        state.cropRect = { x: Math.round(w * 0.05), y: Math.round(h * 0.05), w: Math.round(w * 0.9), h: Math.round(h * 0.9) };
        return;
    }
    let rw = w, rh = Math.round(w / ratio);
    if (rh > h) { rh = h; rw = Math.round(h * ratio); }
    state.cropRect = { x: Math.round((w - rw) / 2), y: Math.round((h - rh) / 2), w: rw, h: rh };
}

function applyCropNow() {
    const r = state.cropRect;
    if (!r) return;
    const nx = Math.max(0, Math.round(r.x)), ny = Math.max(0, Math.round(r.y));
    const nw = Math.max(20, Math.round(r.w)), nh = Math.max(20, Math.round(r.h));
    const c = makeCanvas(nw, nh);
    c.getContext('2d').drawImage(state.baseCanvas, nx, ny, nw, nh, 0, 0, nw, nh);
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    // Shift layers
    state.layers.forEach(l => {
        if (l.type === 'paint' && l.canvas) {
            const pc = makeCanvas(nw, nh);
            pc.getContext('2d').drawImage(l.canvas, nx, ny, nw, nh, 0, 0, nw, nh);
            l.canvas = pc;
        } else {
            l.x -= nx;
            l.y -= ny;
        }
    });
    state.cropRect = null;
    state.processedDirty = true;
    pushHistory();
    fitViewToStage();
    renderStage();
    toast(T('Immagine ritagliata!', 'Image cropped!'));
}

function rotateBase90(dir) {
    const ow = state.baseCanvas.width, oh = state.baseCanvas.height;
    const c = makeCanvas(oh, ow);
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((dir * Math.PI) / 2);
    ctx.drawImage(state.baseCanvas, -ow / 2, -oh / 2);
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    state.layers.forEach(l => {
        if (l.type === 'paint' && l.canvas) {
            const pc = makeCanvas(oh, ow);
            const pctx = pc.getContext('2d');
            pctx.translate(pc.width / 2, pc.height / 2);
            pctx.rotate((dir * Math.PI) / 2);
            pctx.drawImage(l.canvas, -ow / 2, -oh / 2);
            l.canvas = pc;
        } else {
            const rx = l.x - ow / 2, ry = l.y - oh / 2;
            l.x = c.width / 2 + (dir > 0 ? -ry : ry);
            l.y = c.height / 2 + (dir > 0 ? rx : -rx);
            l.rotation = (l.rotation || 0) + dir * 90;
        }
    });
    state.processedDirty = true;
    pushHistory();
    fitViewToStage();
    renderStage();
}

function flipBase(axis) {
    const w = state.baseCanvas.width, h = state.baseCanvas.height;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.translate(axis === 'h' ? w : 0, axis === 'v' ? h : 0);
    ctx.scale(axis === 'h' ? -1 : 1, axis === 'v' ? -1 : 1);
    ctx.drawImage(state.baseCanvas, 0, 0);
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    state.processedDirty = true;
    pushHistory();
    renderStage();
}

function commitTransformGeometry() {
    const w = state.baseCanvas.width, h = state.baseCanvas.height;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.translate(w / 2, h / 2);
    const rad = (state.straighten * Math.PI) / 180;
    const sc = 1 + Math.abs(Math.sin(rad)) * 0.45 + (Math.abs(state.tiltX) + Math.abs(state.tiltY)) * 0.008;
    ctx.rotate(rad);
    ctx.transform(1, state.tiltY * 0.008, state.tiltX * 0.008, 1, 0, 0);
    ctx.scale(sc, sc);
    ctx.drawImage(state.baseCanvas, -w / 2, -h / 2);
    state.baseCanvas = c;
    state.straighten = 0;
    state.tiltX = 0;
    state.tiltY = 0;
    state.processedDirty = true;
    pushHistory();
    renderStage();
}

function renderToolsPanel(panel) {
    const tabs = document.createElement('div');
    tabs.className = 'pill-tabs';
    [
        ['crop', T('Ritaglia', 'Crop')],
        ['transform', T('Ruota/Specchia', 'Rotate/Flip')],
        ['liquify', T('Liquify/Espandi', 'Liquify/Stretch')],
        ['clone', T('Clona', 'Clone')],
        ['perspective', T('Prospettiva', 'Perspective')],
        ['resize', T('Ridimensiona', 'Resize')]
    ].forEach(([id, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.toolsSub === id ? ' active' : '');
        b.textContent = label;
        b.addEventListener('click', () => {
            state.toolsSub = id;
            if (id === 'crop') initCropRect(); else state.cropRect = null;
            setHint(id === 'clone' ? T('Tocca la foto per scegliere la sorgente', 'Tap photo to pick source point') : id === 'liquify' ? T('Trascina sulla foto per deformare', 'Drag on photo to warp') : '');
            renderToolPanel();
            renderStage();
        });
        tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    if (state.toolsSub === 'crop') {
        if (!state.cropRect) initCropRect();
        const rRow = document.createElement('div');
        rRow.className = 'pill-tabs';
        ['free', '1:1', '4:5', '16:9', '9:16', '3:2', '4:3'].forEach(r => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip' + (state.cropRatio === r ? ' active' : '');
            b.textContent = r === 'free' ? T('Libero', 'Free') : r;
            b.addEventListener('click', () => {
                state.cropRatio = r;
                initCropRect();
                renderToolPanel();
                renderStage();
            });
            rRow.appendChild(b);
        });
        panel.appendChild(rRow);
        const act = document.createElement('div');
        act.style.cssText = 'display:flex;gap:8px;';
        act.innerHTML = `<button type="button" class="btn small primary" style="flex:1;" id="btnApplyCrop">${T('Applica Ritaglio', 'Apply Crop')}</button><button type="button" class="btn small" id="btnResetCrop">${T('Reset', 'Reset')}</button>`;
        act.querySelector('#btnApplyCrop').addEventListener('click', applyCropNow);
        act.querySelector('#btnResetCrop').addEventListener('click', () => { initCropRect(); renderStage(); });
        panel.appendChild(act);
    } else if (state.toolsSub === 'transform') {
        const g = document.createElement('div');
        g.className = 'tool-grid';
        [
            [T('Ruota -90°', 'Rotate -90°'), () => rotateBase90(-1)],
            [T('Ruota +90°', 'Rotate +90°'), () => rotateBase90(1)],
            [T('Specchia Oriz.', 'Flip H'), () => flipBase('h')],
            [T('Specchia Vert.', 'Flip V'), () => flipBase('v')]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'tool-tile';
            b.textContent = lbl;
            b.addEventListener('click', fn);
            g.appendChild(b);
        });
        panel.appendChild(g);
        panel.appendChild(makeSlider(T('Raddrizza', 'Straighten'), -45, 45, state.straighten, 0.5, v => {
            state.straighten = v;
            scheduleRender(false);
        }, null, '°'));
        const ap = document.createElement('button');
        ap.type = 'button'; ap.className = 'btn small primary'; ap.textContent = T('Applica Inclinazione', 'Apply Angle');
        ap.addEventListener('click', () => { commitTransformGeometry(); renderToolPanel(); toast(T('Applicato', 'Applied')); });
        panel.appendChild(ap);
    } else if (state.toolsSub === 'liquify') {
        const mRow = document.createElement('div');
        mRow.className = 'pill-tabs';
        [
            ['push', T('Spingi', 'Push')],
            ['bloat', T('Ingrandisci', 'Bloat')],
            ['pinch', T('Riduci', 'Pinch')],
            ['swirlCW', T('Vortice ↻', 'Swirl CW')],
            ['swirlCCW', T('Vortice ↺', 'Swirl CCW')]
        ].forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'chip' + (state.liquifyMode === id ? ' active' : '');
            b.textContent = lbl;
            b.addEventListener('click', () => { state.liquifyMode = id; renderToolPanel(); });
            mRow.appendChild(b);
        });
        panel.appendChild(mRow);
        panel.appendChild(makeSlider(T('Dimensione', 'Size'), 15, 160, state.liquifySize, 1, v => { state.liquifySize = v; }, null, 'px'));
        panel.appendChild(makeSlider(T('Potenza', 'Power'), 10, 100, state.liquifyStrength, 1, v => { state.liquifyStrength = v; }, null, '%'));
    } else if (state.toolsSub === 'clone') {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center;';
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'btn small ' + (state.clonePicking || !state.cloneSource ? 'primary' : '');
        pickBtn.textContent = T('Scegli Punto Sorgente', 'Pick Source Point');
        pickBtn.addEventListener('click', () => {
            state.clonePicking = true;
            setHint(T('Tocca sulla foto il punto da clonare', 'Tap the source area to clone'));
            renderToolPanel();
        });
        row.appendChild(pickBtn);
        panel.appendChild(row);
        panel.appendChild(makeSlider(T('Dimensione', 'Size'), 10, 140, state.retouchSize, 1, v => { state.retouchSize = v; }, null, 'px'));
        panel.appendChild(makeSlider(T('Intensità', 'Strength'), 15, 100, state.retouchStrength, 1, v => { state.retouchStrength = v; }, null, '%'));
    } else if (state.toolsSub === 'perspective') {
        panel.appendChild(makeSlider(T('Inclinaz. Oriz.', 'Tilt H'), -35, 35, state.tiltX, 1, v => { state.tiltX = v; scheduleRender(false); }));
        panel.appendChild(makeSlider(T('Inclinaz. Vert.', 'Tilt V'), -35, 35, state.tiltY, 1, v => { state.tiltY = v; scheduleRender(false); }));
        const ap = document.createElement('button');
        ap.type = 'button'; ap.className = 'btn small primary'; ap.textContent = T('Applica Prospettiva', 'Apply Perspective');
        ap.addEventListener('click', () => { commitTransformGeometry(); renderToolPanel(); toast(T('Applicato', 'Applied')); });
        panel.appendChild(ap);
    } else if (state.toolsSub === 'resize') {
        const box = document.createElement('div');
        box.style.cssText = 'display:flex;gap:8px;align-items:center;';
        box.innerHTML = `
            <input type="number" id="resW" class="field-input" value="${state.baseCanvas.width}" min="64" max="3000" style="width:96px;">
            <span>×</span>
            <input type="number" id="resH" class="field-input" value="${state.baseCanvas.height}" min="64" max="3000" style="width:96px;">
            <button type="button" class="btn small primary" id="btnDoResize">${T('Applica', 'Apply')}</button>
        `;
        const wIn = box.querySelector('#resW'), hIn = box.querySelector('#resH');
        const ratio = state.baseCanvas.width / state.baseCanvas.height;
        wIn.addEventListener('input', () => { hIn.value = Math.max(64, Math.round((+wIn.value || 100) / ratio)); });
        box.querySelector('#btnDoResize').addEventListener('click', () => {
            const nw = clamp(+wIn.value || 100, 64, 3000);
            const nh = clamp(+hIn.value || 100, 64, 3000);
            const sx = nw / state.baseCanvas.width, sy = nh / state.baseCanvas.height;
            const c = makeCanvas(nw, nh);
            c.getContext('2d').drawImage(state.baseCanvas, 0, 0, nw, nh);
            state.baseCanvas = c;
            state.originalCanvas = cloneCanvas(c);
            state.layers.forEach(l => {
                if (l.type === 'paint' && l.canvas) {
                    const pc = makeCanvas(nw, nh);
                    pc.getContext('2d').drawImage(l.canvas, 0, 0, nw, nh);
                    l.canvas = pc;
                } else { l.x *= sx; l.y *= sy; }
            });
            state.processedDirty = true;
            pushHistory();
            fitViewToStage();
            renderStage();
            toast(`${nw}×${nh}`);
        });
        panel.appendChild(box);
    }
}

// ---------- 2. ADJUST PANEL (12 Sliders + Auto-Enhance) ----------
function renderAdjustPanel(panel) {
    const hd = document.createElement('div');
    hd.className = 'panel-header';
    hd.innerHTML = `<span class="panel-title">${T('Regolazioni', 'Adjustments')}</span>
        <div class="panel-actions">
            <button type="button" class="btn small primary" id="btnAutoEnh">${T('Auto Migliora', 'Auto Enhance')}</button>
            <button type="button" class="btn small" id="btnResetAdj">${T('Reset', 'Reset')}</button>
        </div>`;
    hd.querySelector('#btnAutoEnh').addEventListener('click', () => {
        state.adj = computeAutoEnhance(state.baseCanvas);
        state.processedDirty = true;
        pushHistory();
        renderToolPanel();
        renderStage();
        toast(T('Miglioramento automatico applicato', 'Auto-enhance applied'));
    });
    hd.querySelector('#btnResetAdj').addEventListener('click', () => {
        state.adj = defaultAdjustments();
        state.processedDirty = true;
        pushHistory();
        renderToolPanel();
        renderStage();
    });
    panel.appendChild(hd);

    const defs = [
        ['brightness', T('Luminosità', 'Brightness'), -100, 100],
        ['contrast', T('Contrasto', 'Contrast'), -100, 100],
        ['exposure', T('Esposizione', 'Exposure'), -100, 100],
        ['saturation', T('Saturazione', 'Saturation'), -100, 100],
        ['vibrance', T('Vividezza', 'Vibrance'), -100, 100],
        ['warmth', T('Temperatura', 'Warmth'), -100, 100],
        ['tint', T('Tinta', 'Tint'), -100, 100],
        ['highlights', T('Luci', 'Highlights'), -100, 100],
        ['shadows', T('Ombre', 'Shadows'), -100, 100],
        ['clarity', T('Chiarezza', 'Clarity'), -100, 100],
        ['sharpen', T('Nitidezza', 'Sharpen'), 0, 100],
        ['vignette', T('Vignettatura', 'Vignette'), 0, 100]
    ];
    defs.forEach(([key, label, min, max]) => {
        panel.appendChild(makeSlider(label, min, max, state.adj[key], 1,
            v => { state.adj[key] = v; scheduleRender(true); },
            () => pushHistory()
        ));
    });
}

// ---------- 3. CURVES PANEL (Interactive RGB Spline) ----------
function renderCurvesPanel(panel) {
    const hd = document.createElement('div');
    hd.className = 'panel-header';
    hd.innerHTML = `<span class="panel-title">${T('Curve Tonali', 'Tone Curves')}</span>
        <button type="button" class="btn small" id="btnResetCurves">${T('Reset', 'Reset')}</button>`;
    hd.querySelector('#btnResetCurves').addEventListener('click', () => {
        state.curves = defaultCurves();
        state.processedDirty = true;
        pushHistory();
        renderToolPanel();
        renderStage();
    });
    panel.appendChild(hd);

    const wrap = document.createElement('div');
    wrap.className = 'curves-wrap';
    wrap.innerHTML = `<canvas id="curvesCanvas" width="170" height="170"></canvas><div class="curves-side" id="curvesSide"></div>`;
    panel.appendChild(wrap);

    const side = wrap.querySelector('#curvesSide');
    const chTabs = document.createElement('div');
    chTabs.className = 'pill-tabs';
    [['rgb', 'RGB'], ['r', T('Rosso', 'Red')], ['g', T('Verde', 'Green')], ['b', T('Blu', 'Blue')]].forEach(([ch, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.curveChannel === ch ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.curveChannel = ch; renderToolPanel(); });
        chTabs.appendChild(b);
    });
    side.appendChild(chTabs);

    const preTabs = document.createElement('div');
    preTabs.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
    [
        ['linear', T('Lineare', 'Linear')],
        ['scurve', 'S-Curve'],
        ['matte', T('Opaco', 'Matte')],
        ['highContrast', T('Contrasto', 'Punch')],
        ['crossProcess', 'Cross'],
        ['invert', T('Inverti', 'Invert')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn small';
        b.textContent = lbl;
        b.addEventListener('click', () => {
            state.curves = CURVE_PRESETS[id]();
            state.processedDirty = true;
            pushHistory();
            drawCurvesWidget();
            renderStage();
        });
        preTabs.appendChild(b);
    });
    side.appendChild(preTabs);

    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:11px;color:var(--muted);';
    hint.textContent = T('Tocca la curva per aggiungere punti; doppio tap su un punto per rimuoverlo.', 'Tap curve to add points; double-tap a point to delete it.');
    side.appendChild(hint);

    const cc = wrap.querySelector('#curvesCanvas');
    let dragIdx = -1;

    function drawCurvesWidget() {
        const g = cc.getContext('2d');
        const W = cc.width, H = cc.height;
        g.clearRect(0, 0, W, H);
        // Grid
        g.strokeStyle = 'rgba(255,255,255,0.1)';
        g.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            g.beginPath(); g.moveTo((W * i) / 4, 0); g.lineTo((W * i) / 4, H); g.stroke();
            g.beginPath(); g.moveTo(0, (H * i) / 4); g.lineTo(W, (H * i) / 4); g.stroke();
        }
        g.strokeStyle = 'rgba(255,255,255,0.18)';
        g.beginPath(); g.moveTo(0, H); g.lineTo(W, 0); g.stroke();

        const pts = state.curves[state.curveChannel];
        const lut = buildCurveLUT(pts);
        const colMap = { rgb: '#ffffff', r: '#ff5252', g: '#1DB954', b: '#40a9ff' };
        g.strokeStyle = colMap[state.curveChannel];
        g.lineWidth = 2.2;
        g.beginPath();
        for (let x = 0; x < 256; x++) {
            const px = (x / 255) * W;
            const py = H - (lut[x] / 255) * H;
            if (x === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();

        pts.forEach(p => {
            const px = (p.x / 255) * W, py = H - (p.y / 255) * H;
            g.fillStyle = colMap[state.curveChannel];
            g.strokeStyle = '#111';
            g.lineWidth = 2;
            g.beginPath(); g.arc(px, py, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
        });
    }

    function ptFromEvent(e) {
        const r = cc.getBoundingClientRect();
        return {
            x: clamp(Math.round(((e.clientX - r.left) / r.width) * 255), 0, 255),
            y: clamp(Math.round((1 - (e.clientY - r.top) / r.height) * 255), 0, 255)
        };
    }

    cc.addEventListener('pointerdown', e => {
        cc.setPointerCapture(e.pointerId);
        const p = ptFromEvent(e);
        const pts = state.curves[state.curveChannel];
        dragIdx = pts.findIndex(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 22);
        if (dragIdx === -1 && pts.length < 8) {
            pts.push(p);
            pts.sort((a, b) => a.x - b.x);
            dragIdx = pts.indexOf(p);
            drawCurvesWidget();
            scheduleRender(true);
        }
    });
    cc.addEventListener('pointermove', e => {
        if (dragIdx < 0) return;
        const p = ptFromEvent(e);
        const pts = state.curves[state.curveChannel];
        if (dragIdx === 0) pts[0].y = p.y;
        else if (dragIdx === pts.length - 1) pts[pts.length - 1].y = p.y;
        else {
            pts[dragIdx].x = clamp(p.x, pts[dragIdx - 1].x + 6, pts[dragIdx + 1].x - 6);
            pts[dragIdx].y = p.y;
        }
        drawCurvesWidget();
        scheduleRender(true);
    });
    cc.addEventListener('pointerup', () => {
        if (dragIdx >= 0) { dragIdx = -1; pushHistory(); }
    });
    cc.addEventListener('dblclick', e => {
        const p = ptFromEvent(e);
        const pts = state.curves[state.curveChannel];
        const idx = pts.findIndex((pt, i) => i > 0 && i < pts.length - 1 && Math.hypot(pt.x - p.x, pt.y - p.y) < 24);
        if (idx > 0) {
            pts.splice(idx, 1);
            drawCurvesWidget();
            state.processedDirty = true;
            pushHistory();
            renderStage();
        }
    });

    drawCurvesWidget();
}

// ---------- 4. FX & FILTERS PANEL ----------
function renderFxPanel(panel) {
    const cats = document.createElement('div');
    cats.className = 'pill-tabs';
    [
        ['color', T('Colore / Film', 'Color / Film')],
        ['bw', T('B&N', 'B&W')],
        ['art', T('Artistici / FX', 'Artistic / FX')],
        ['blur', T('Sfocatura', 'Blur')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.fxCat === id ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.fxCat = id; renderToolPanel(); });
        cats.appendChild(b);
    });
    panel.appendChild(cats);

    // Small thumbnail source for fast live filter previews
    const thumbSrc = makeCanvas(56, 56);
    const tctx = thumbSrc.getContext('2d');
    const sw = state.baseCanvas.width, sh = state.baseCanvas.height;
    const sc = Math.max(56 / sw, 56 / sh);
    tctx.drawImage(state.baseCanvas, (56 - sw * sc) / 2, (56 - sh * sc) / 2, sw * sc, sh * sc);

    const strip = document.createElement('div');
    strip.className = 'h-strip';
    const items = FX_CATALOG.filter(f => f.cat === state.fxCat || f.id === 'none');
    items.forEach(item => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'fx-card' + (state.fx.id === item.id ? ' active' : '');
        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'fx-thumb';
        const preview = processBaseImage(thumbSrc, null, null, { id: item.id, intensity: 100, color1: state.fx.color1, color2: state.fx.color2 });
        thumbWrap.appendChild(preview);
        card.appendChild(thumbWrap);
        const lbl = document.createElement('span');
        lbl.textContent = T(item.it, item.en);
        card.appendChild(lbl);
        card.addEventListener('click', () => {
            state.fx.id = item.id;
            state.processedDirty = true;
            pushHistory();
            renderToolPanel();
            renderStage();
        });
        strip.appendChild(card);
    });
    panel.appendChild(strip);

    if (state.fx.id !== 'none') {
        panel.appendChild(makeSlider(T('Intensità', 'Intensity'), 0, 100, state.fx.intensity, 1,
            v => { state.fx.intensity = v; scheduleRender(true); },
            () => pushHistory(), '%'
        ));
    }

    if (state.fx.id === 'duotone') {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:12px;align-items:center;';
        row.innerHTML = `
            <label style="font-size:12px;color:var(--muted);">${T('Ombre', 'Shadows')} <input type="color" id="duo1" value="${state.fx.color1}"></label>
            <label style="font-size:12px;color:var(--muted);">${T('Luci', 'Highlights')} <input type="color" id="duo2" value="${state.fx.color2}"></label>
        `;
        row.querySelector('#duo1').addEventListener('input', e => { state.fx.color1 = e.target.value; scheduleRender(true); });
        row.querySelector('#duo2').addEventListener('input', e => { state.fx.color2 = e.target.value; scheduleRender(true); });
        panel.appendChild(row);
    }
}

// ---------- 5. RETOUCH / BEAUTIFY PANEL ----------
function renderRetouchPanel(panel) {
    const modes = document.createElement('div');
    modes.className = 'pill-tabs';
    [
        ['smooth', T('Pelle Liscia', 'Smooth Skin')],
        ['whiten', T('Sbianca', 'Whiten')],
        ['detail', T('Dettagli', 'Sharpen')],
        ['smudge', T('Sfuma', 'Smudge')],
        ['heal', T('Rimozione Macchie', 'Blemish Heal')],
        ['clone', T('Clona', 'Clone')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.retouchMode === id ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => {
            state.retouchMode = id;
            setHint(id === 'clone' ? T('Tocca per impostare il punto sorgente', 'Tap to set clone source') : T('Passa il dito sulla zona da ritoccare', 'Brush over area to retouch'));
            renderToolPanel();
        });
        modes.appendChild(b);
    });
    panel.appendChild(modes);

    if (state.retouchMode === 'clone') {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn small primary'; b.textContent = T('Reimposta Sorgente', 'Pick New Source');
        b.addEventListener('click', () => { state.clonePicking = true; setHint(T('Tocca sulla foto la sorgente', 'Tap source point')); });
        panel.appendChild(b);
    }

    panel.appendChild(makeSlider(T('Dimensione', 'Brush Size'), 10, 140, state.retouchSize, 1, v => { state.retouchSize = v; }, null, 'px'));
    panel.appendChild(makeSlider(T('Intensità', 'Strength'), 10, 100, state.retouchStrength, 1, v => { state.retouchStrength = v; }, null, '%'));
}

// ---------- 6. CUTOUT / REMOVE BACKGROUND PANEL ----------
function renderCutoutPanel(panel) {
    const top = document.createElement('div');
    top.className = 'panel-header';
    top.innerHTML = `<span class="panel-title">${T('Scontorno & Sfondo', 'Cutout & Background')}</span>
        <button type="button" class="btn small primary" id="btnSmartBg">${T('Auto Rimuovi Sfondo', 'Auto Remove BG')}</button>`;
    top.querySelector('#btnSmartBg').addEventListener('click', () => {
        smartRemoveBackground(state.baseCanvas.getContext('2d'), state.cutoutTol, state.cutoutFeather);
        state.processedDirty = true;
        pushHistory();
        renderStage();
        toast(T('Sfondo rimosso! Rifinisci con Gomma o Bacchetta.', 'Background removed! Refine with Eraser or Wand.'));
    });
    panel.appendChild(top);

    const tabs = document.createElement('div');
    tabs.className = 'pill-tabs';
    [
        ['wand', T('Bacchetta', 'Magic Wand')],
        ['erase', T('Gomma', 'Erase')],
        ['restore', T('Ripristina', 'Restore')],
        ['lasso', T('Lazo', 'Lasso')],
        ['bg', T('Sostituisci Sfondo', 'Replace BG')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.cutoutSub === id ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => {
            state.cutoutSub = id;
            setHint(
                id === 'wand' ? T('Tocca lo sfondo da cancellare', 'Tap background area to remove') :
                id === 'lasso' ? T('Disegna il contorno del soggetto', 'Draw around the subject') :
                id === 'erase' ? T('Cancella manualmente lo sfondo', 'Erase manually') :
                id === 'restore' ? T('Dipingi per ripristinare la foto originale', 'Paint to restore original pixels') : ''
            );
            renderToolPanel();
        });
        tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    if (state.cutoutSub === 'wand') {
        panel.appendChild(makeSlider(T('Tolleranza', 'Tolerance'), 5, 95, state.cutoutTol, 1, v => { state.cutoutTol = v; }));
        panel.appendChild(makeSlider(T('Sfumatura Bordo', 'Edge Feather'), 0, 30, state.cutoutFeather, 1, v => { state.cutoutFeather = v; }));
    } else if (state.cutoutSub === 'erase' || state.cutoutSub === 'restore') {
        panel.appendChild(makeSlider(T('Dimensione', 'Brush Size'), 8, 120, state.cutoutBrush, 1, v => { state.cutoutBrush = v; }, null, 'px'));
    } else if (state.cutoutSub === 'bg') {
        const bgTabs = document.createElement('div');
        bgTabs.className = 'pill-tabs';
        [
            ['transparent', T('Trasparente', 'Transparent')],
            ['solid', T('Colore', 'Solid Color')],
            ['gradient', T('Sfumatura', 'Gradient')],
            ['blur', T('Sfondo Sfocato', 'Blurred BG')]
        ].forEach(([m, lbl]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip' + (state.bgReplace.mode === m ? ' active' : '');
            b.textContent = lbl;
            b.addEventListener('click', () => {
                state.bgReplace.mode = m;
                pushHistory();
                renderToolPanel();
                renderStage();
            });
            bgTabs.appendChild(b);
        });
        panel.appendChild(bgTabs);

        if (state.bgReplace.mode === 'solid' || state.bgReplace.mode === 'gradient') {
            const sw = document.createElement('div');
            sw.className = 'swatches';
            buildSwatches(sw, state.bgReplace.color1, c => { state.bgReplace.color1 = c; renderStage(); });
            panel.appendChild(sw);
        }
        if (state.bgReplace.mode === 'gradient') {
            const sw2 = document.createElement('div');
            sw2.className = 'swatches';
            buildSwatches(sw2, state.bgReplace.color2, c => { state.bgReplace.color2 = c; renderStage(); });
            panel.appendChild(sw2);
        }
    }
}

// ---------- 7. DRAW & BRUSHES PANEL ----------
function renderDrawPanel(panel) {
    const hd = document.createElement('div');
    hd.className = 'panel-header';
    hd.innerHTML = `<span class="panel-title">${T('Disegno & Pennelli', 'Draw & Brushes')}</span>
        <div class="panel-actions">
            <button type="button" class="btn small ${state.brush.eyedropper ? 'primary' : ''}" id="btnEye">${T('Contagocce', 'Pick')}</button>
            <button type="button" class="btn small danger" id="btnClearPaint">${T('Pulisci', 'Clear')}</button>
        </div>`;
    hd.querySelector('#btnEye').addEventListener('click', () => {
        state.brush.eyedropper = !state.brush.eyedropper;
        setHint(state.brush.eyedropper ? T('Tocca la foto per copiare un colore', 'Tap canvas to pick color') : '');
        renderToolPanel();
    });
    hd.querySelector('#btnClearPaint').addEventListener('click', () => {
        const l = state.layers.find(x => x.id === state.selectedLayerId && x.type === 'paint') || [...state.layers].reverse().find(x => x.type === 'paint');
        if (l?.canvas) {
            l.canvas.getContext('2d').clearRect(0, 0, l.canvas.width, l.canvas.height);
            pushHistory();
            renderStage();
            toast(T('Livello disegno pulito', 'Paint layer cleared'));
        }
    });
    panel.appendChild(hd);

    const bStrip = document.createElement('div');
    bStrip.className = 'pill-tabs';
    BRUSH_TYPES.forEach(b => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip' + (state.brush.type === b.id ? ' active' : '');
        btn.textContent = T(b.it, b.en);
        btn.addEventListener('click', () => {
            state.brush.type = b.id;
            state.brush.eyedropper = false;
            renderToolPanel();
        });
        bStrip.appendChild(btn);
    });
    panel.appendChild(bStrip);

    const sw = document.createElement('div');
    sw.className = 'swatches';
    buildSwatches(sw, state.brush.color, col => { state.brush.color = col; });
    panel.appendChild(sw);

    panel.appendChild(makeSlider(T('Dimensione', 'Size'), 2, 120, state.brush.size, 1, v => { state.brush.size = v; }, null, 'px'));
    panel.appendChild(makeSlider(T('Opacità', 'Opacity'), 5, 100, Math.round(state.brush.opacity * 100), 1, v => { state.brush.opacity = v / 100; }, null, '%'));
}

// ---------- 8. TEXT & CALLOUTS PANEL ----------
function renderTextPanel(panel) {
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
    const addTxt = document.createElement('button');
    addTxt.type = 'button'; addTxt.className = 'btn small primary';
    addTxt.textContent = T('+ Aggiungi Testo', '+ Add Text');
    addTxt.addEventListener('click', () => {
        const w = state.baseCanvas.width, h = state.baseCanvas.height;
        const layer = {
            id: uid(), type: 'text', name: T('Testo', 'Text'),
            text: T('Il tuo testo', 'Your text'),
            font: 'modern', fontSize: Math.max(42, Math.round(Math.min(w, h) * 0.08)),
            color: '#ffffff', align: 'center', letterSpacing: 0,
            strokeWidth: 0, strokeColor: '#000000',
            shadowBlur: 12, shadowColor: 'rgba(0,0,0,0.65)',
            bgEnabled: false, bgColor: '#000000', curve: 0,
            x: w / 2, y: h / 2, opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true
        };
        state.layers.push(layer);
        state.selectedLayerId = layer.id;
        pushHistory();
        renderToolPanel();
        renderStage();
    });
    top.appendChild(addTxt);

    CALLOUT_TYPES.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn small';
        b.textContent = '+ ' + T(c.it, c.en);
        b.addEventListener('click', () => {
            const w = state.baseCanvas.width, h = state.baseCanvas.height;
            const bw = Math.round(Math.min(w, h) * 0.52);
            const layer = {
                id: uid(), type: 'callout', name: T(c.it, c.en), calloutType: c.id,
                text: T('Ciao!', 'Hello!'), font: 'modern', fontSize: Math.max(28, Math.round(bw * 0.12)),
                fillColor: '#ffffff', textColor: '#111111', strokeWidth: 4, strokeColor: '#111111',
                x: w / 2, y: h / 2, w: bw, h: Math.round(bw * 0.52),
                opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true
            };
            state.layers.push(layer);
            state.selectedLayerId = layer.id;
            pushHistory();
            renderToolPanel();
            renderStage();
        });
        top.appendChild(b);
    });
    panel.appendChild(top);

    const sel = state.layers.find(l => l.id === state.selectedLayerId && (l.type === 'text' || l.type === 'callout'));
    if (!sel) {
        const note = document.createElement('div');
        note.style.cssText = 'font-size:12px;color:var(--muted);';
        note.textContent = T('Aggiungi un testo o un fumetto, oppure toccane uno sulla foto per personalizzarlo.', 'Add text or a callout, or tap one on the canvas to style it.');
        panel.appendChild(note);
        return;
    }

    const ta = document.createElement('textarea');
    ta.id = 'txtEditArea';
    ta.className = 'field-textarea';
    ta.rows = 2;
    ta.value = sel.text || '';
    ta.addEventListener('input', () => { sel.text = ta.value; sel.name = (ta.value || 'Testo').slice(0, 16); renderStage(); });
    ta.addEventListener('change', () => pushHistory());
    panel.appendChild(ta);

    // Font selector
    const fonts = document.createElement('div');
    fonts.className = 'pill-tabs';
    FONT_FAMILIES.forEach(f => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (sel.font === f.id ? ' active' : '');
        b.textContent = f.label;
        b.addEventListener('click', () => { sel.font = f.id; pushHistory(); renderToolPanel(); renderStage(); });
        fonts.appendChild(b);
    });
    panel.appendChild(fonts);

    // Colors
    const sw = document.createElement('div');
    sw.className = 'swatches';
    buildSwatches(sw, sel.type === 'callout' ? sel.fillColor : sel.color, col => {
        if (sel.type === 'callout') sel.fillColor = col; else sel.color = col;
        renderStage();
    });
    panel.appendChild(sw);

    panel.appendChild(makeSlider(T('Dimensione', 'Size'), 16, 220, sel.fontSize || 64, 1, v => { sel.fontSize = v; renderStage(); }, () => pushHistory(), 'px'));
    panel.appendChild(makeSlider(T('Bordo', 'Outline'), 0, 24, sel.strokeWidth || 0, 1, v => { sel.strokeWidth = v; renderStage(); }, () => pushHistory(), 'px'));

    if (sel.type === 'text') {
        panel.appendChild(makeSlider(T('Curva', 'Arc Curve'), -80, 80, sel.curve || 0, 1, v => { sel.curve = v; renderStage(); }, () => pushHistory()));
        panel.appendChild(makeSlider(T('Spaziatura', 'Spacing'), -4, 30, sel.letterSpacing || 0, 1, v => { sel.letterSpacing = v; renderStage(); }, () => pushHistory()));
        panel.appendChild(makeSlider(T('Ombra', 'Shadow'), 0, 40, sel.shadowBlur || 0, 1, v => { sel.shadowBlur = v; renderStage(); }, () => pushHistory()));

        const toggles = document.createElement('div');
        toggles.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
        const bgBtn = document.createElement('button');
        bgBtn.type = 'button'; bgBtn.className = 'chip' + (sel.bgEnabled ? ' active' : '');
        bgBtn.textContent = T('Sfondo Pill', 'Pill BG');
        bgBtn.addEventListener('click', () => { sel.bgEnabled = !sel.bgEnabled; pushHistory(); renderToolPanel(); renderStage(); });
        toggles.appendChild(bgBtn);

        const strokePick = document.createElement('label');
        strokePick.className = 'chip';
        strokePick.innerHTML = `${T('Colore Bordo', 'Stroke')} <input type="color" value="${sel.strokeColor || '#000000'}" style="width:18px;height:18px;border:0;background:none;">`;
        strokePick.querySelector('input').addEventListener('input', e => { sel.strokeColor = e.target.value; renderStage(); });
        toggles.appendChild(strokePick);

        const delBtn = document.createElement('button');
        delBtn.type = 'button'; delBtn.className = 'btn small danger'; delBtn.textContent = T('Elimina', 'Delete');
        delBtn.addEventListener('click', () => removeLayer(sel.id));
        toggles.appendChild(delBtn);
        panel.appendChild(toggles);
    } else {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center;';
        row.innerHTML = `<label class="chip">${T('Testo', 'Text')} <input type="color" id="coTxtCol" value="${sel.textColor || '#111111'}" style="width:18px;height:18px;border:0;"></label>
            <button type="button" class="btn small danger" id="coDel">${T('Elimina', 'Delete')}</button>`;
        row.querySelector('#coTxtCol').addEventListener('input', e => { sel.textColor = e.target.value; renderStage(); });
        row.querySelector('#coDel').addEventListener('click', () => removeLayer(sel.id));
        panel.appendChild(row);
    }
}

// ---------- 9. STICKERS, SHAPES & ADD PHOTO PANEL ----------
function renderStickersPanel(panel) {
    const tabs = document.createElement('div');
    tabs.className = 'pill-tabs';
    [
        ['svg', T('Sticker Grafici', 'Vector Stickers')],
        ['emoji', 'Emoji'],
        ['shapes', T('Forme', 'Shapes')],
        ['photo', T('+ Aggiungi Foto', '+ Add Photo')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.stickersTab === id ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => {
            if (id === 'photo') { $('inputAddOverlay').click(); return; }
            state.stickersTab = id;
            renderToolPanel();
        });
        tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    const bw = state.baseCanvas.width, bh = state.baseCanvas.height;
    const baseSize = Math.round(Math.min(bw, bh) * 0.28);

    if (state.stickersTab === 'svg') {
        const grid = document.createElement('div');
        grid.className = 'sticker-grid';
        SVG_STICKERS.forEach(s => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sticker-btn';
            b.innerHTML = `<svg viewBox="0 0 64 64" fill="currentColor" color="var(--text)">${s.path}</svg>`;
            b.addEventListener('click', () => {
                const layer = {
                    id: uid(), type: 'sticker', name: s.id, svgId: s.id, color: '#ffffff',
                    x: bw / 2, y: bh / 2, w: baseSize, h: baseSize,
                    opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true
                };
                state.layers.push(layer);
                state.selectedLayerId = layer.id;
                pushHistory();
                renderToolPanel();
                renderStage();
            });
            grid.appendChild(b);
        });
        panel.appendChild(grid);
        const sel = state.layers.find(l => l.id === state.selectedLayerId && l.type === 'sticker' && l.svgId);
        if (sel) {
            const sw = document.createElement('div');
            sw.className = 'swatches';
            buildSwatches(sw, sel.color, c => { sel.color = c; renderStage(); });
            panel.appendChild(sw);
        }
    } else if (state.stickersTab === 'emoji') {
        const grid = document.createElement('div');
        grid.className = 'sticker-grid';
        EMOJI_STICKERS.forEach(em => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sticker-btn';
            b.textContent = em;
            b.addEventListener('click', () => {
                const layer = {
                    id: uid(), type: 'sticker', name: em, emoji: em,
                    x: bw / 2, y: bh / 2, w: baseSize, h: baseSize,
                    opacity: 1, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true
                };
                state.layers.push(layer);
                state.selectedLayerId = layer.id;
                pushHistory();
                renderStage();
            });
            grid.appendChild(b);
        });
        panel.appendChild(grid);
    } else if (state.stickersTab === 'shapes') {
        const grid = document.createElement('div');
        grid.className = 'tool-grid';
        SHAPES_CATALOG.forEach(sh => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'tool-tile';
            b.textContent = T(sh.it, sh.en);
            b.addEventListener('click', () => {
                const layer = {
                    id: uid(), type: 'shape', name: T(sh.it, sh.en), shapeType: sh.id,
                    fillEnabled: true, fillColor: '#1DB954', gradientEnd: '', strokeColor: '#ffffff', strokeWidth: 0,
                    x: bw / 2, y: bh / 2, w: baseSize, h: sh.id === 'line' ? 30 : baseSize,
                    opacity: 0.92, rotation: 0, scaleX: 1, scaleY: 1, blend: 'source-over', visible: true
                };
                state.layers.push(layer);
                state.selectedLayerId = layer.id;
                pushHistory();
                renderToolPanel();
                renderStage();
            });
            grid.appendChild(b);
        });
        panel.appendChild(grid);

        const sel = state.layers.find(l => l.id === state.selectedLayerId && l.type === 'shape');
        if (sel) {
            const sw = document.createElement('div');
            sw.className = 'swatches';
            buildSwatches(sw, sel.fillColor, c => { sel.fillColor = c; renderStage(); });
            panel.appendChild(sw);
            panel.appendChild(makeSlider(T('Spessore Bordo', 'Stroke'), 0, 36, sel.strokeWidth || 0, 1, v => { sel.strokeWidth = v; renderStage(); }, () => pushHistory(), 'px'));
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
            const fillTgl = document.createElement('button');
            fillTgl.type = 'button'; fillTgl.className = 'chip' + (sel.fillEnabled !== false ? ' active' : '');
            fillTgl.textContent = T('Riempimento', 'Fill');
            fillTgl.addEventListener('click', () => { sel.fillEnabled = sel.fillEnabled === false; if (!sel.fillEnabled && !sel.strokeWidth) sel.strokeWidth = 8; pushHistory(); renderToolPanel(); renderStage(); });
            row.appendChild(fillTgl);

            const del = document.createElement('button');
            del.type = 'button'; del.className = 'btn small danger'; del.textContent = T('Elimina', 'Delete');
            del.addEventListener('click', () => removeLayer(sel.id));
            row.appendChild(del);
            panel.appendChild(row);
        }
    }
}

// ---------- 10. FRAMES, MASKS & LIGHT LEAKS PANEL ----------
function renderFramesPanel(panel) {
    const tabs = document.createElement('div');
    tabs.className = 'pill-tabs';
    [
        ['frames', T('Cornici', 'Frames')],
        ['masks', T('Maschere Forma', 'Shape Masks')],
        ['leaks', T('Effetti Luce & Grana', 'Light Leaks & Grain')]
    ].forEach(([id, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.framesTab === id ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.framesTab = id; renderToolPanel(); });
        tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    if (state.framesTab === 'frames') {
        const strip = document.createElement('div');
        strip.className = 'pill-tabs';
        FRAMES_CATALOG.forEach(f => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip' + (state.frame.id === f.id ? ' active' : '');
            b.textContent = T(f.it, f.en);
            b.addEventListener('click', () => { state.frame.id = f.id; pushHistory(); renderToolPanel(); renderStage(); });
            strip.appendChild(b);
        });
        panel.appendChild(strip);
        if (state.frame.id !== 'none') {
            panel.appendChild(makeSlider(T('Spessore', 'Size'), 2, 16, state.frame.thickness, 1, v => { state.frame.thickness = v; renderStage(); }, () => pushHistory(), '%'));
            const sw = document.createElement('div');
            sw.className = 'swatches';
            buildSwatches(sw, state.frame.color, c => { state.frame.color = c; renderStage(); });
            panel.appendChild(sw);
        }
    } else if (state.framesTab === 'masks') {
        const strip = document.createElement('div');
        strip.className = 'pill-tabs';
        MASKS_CATALOG.forEach(m => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip' + (state.mask.id === m.id ? ' active' : '');
            b.textContent = T(m.it, m.en);
            b.addEventListener('click', () => { state.mask.id = m.id; pushHistory(); renderToolPanel(); renderStage(); });
            strip.appendChild(b);
        });
        panel.appendChild(strip);
        if (state.mask.id !== 'none') {
            panel.appendChild(makeSlider(T('Scala Forma', 'Mask Scale'), 40, 100, state.mask.scale, 1, v => { state.mask.scale = v; renderStage(); }, () => pushHistory(), '%'));
            const sw = document.createElement('div');
            sw.className = 'swatches';
            buildSwatches(sw, state.mask.bgColor, c => { state.mask.bgColor = c; renderStage(); }, true);
            panel.appendChild(sw);
        }
    } else {
        const strip = document.createElement('div');
        strip.className = 'pill-tabs';
        LIGHT_LEAKS.forEach(l => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip' + (state.leak.id === l.id ? ' active' : '');
            b.textContent = T(l.it, l.en);
            b.addEventListener('click', () => { state.leak.id = l.id; pushHistory(); renderToolPanel(); renderStage(); });
            strip.appendChild(b);
        });
        panel.appendChild(strip);
        if (state.leak.id !== 'none') {
            panel.appendChild(makeSlider(T('Intensità', 'Opacity'), 10, 100, Math.round(state.leak.opacity * 100), 1, v => { state.leak.opacity = v / 100; renderStage(); }, () => pushHistory(), '%'));
        }
    }
}

// ---------- 11. SQUARE FIT / SOCIAL PAD PANEL ----------
function applySquareFit() {
    const comp = renderCompositeCanvas(false);
    const ratios = { '1:1': [1080, 1080], '4:5': [1080, 1350], '9:16': [1080, 1920], '16:9': [1600, 900], '3:4': [1080, 1440], '3:2': [1500, 1000] };
    const [tw, th] = ratios[state.fit.ratio] || [1080, 1080];
    const c = makeCanvas(tw, th);
    const ctx = c.getContext('2d');

    if (state.fit.bgMode === 'blur') {
        const bgSc = Math.max(tw / comp.width, th / comp.height) * 1.08;
        ctx.save();
        ctx.filter = 'blur(26px) brightness(0.82)';
        ctx.drawImage(comp, (tw - comp.width * bgSc) / 2, (th - comp.height * bgSc) / 2, comp.width * bgSc, comp.height * bgSc);
        ctx.restore();
    } else if (state.fit.bgMode === 'solid') {
        ctx.fillStyle = state.fit.color1;
        ctx.fillRect(0, 0, tw, th);
    } else if (state.fit.bgMode === 'gradient') {
        const g = ctx.createLinearGradient(0, 0, tw, th);
        g.addColorStop(0, state.fit.color1);
        g.addColorStop(1, state.fit.color2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, tw, th);
    }

    const frac = state.fit.scale / 100;
    const fgSc = Math.min((tw * frac) / comp.width, (th * frac) / comp.height);
    const dw = Math.round(comp.width * fgSc), dh = Math.round(comp.height * fgSc);
    const dx = Math.round((tw - dw) / 2), dy = Math.round((th - dh) / 2);

    ctx.save();
    if (state.fit.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.roundRect(dx, dy, dw, dh, state.fit.radius);
        ctx.fill();
        ctx.shadowColor = 'transparent';
    }
    ctx.beginPath();
    ctx.roundRect(dx, dy, dw, dh, state.fit.radius);
    ctx.clip();
    ctx.drawImage(comp, dx, dy, dw, dh);
    ctx.restore();

    // Commit flattened fitted result
    state.baseCanvas = c;
    state.originalCanvas = cloneCanvas(c);
    state.layers = [];
    state.selectedLayerId = null;
    state.adj = defaultAdjustments();
    state.curves = defaultCurves();
    state.fx.id = 'none';
    state.frame.id = 'none';
    state.mask.id = 'none';
    state.leak.id = 'none';
    state.processedDirty = true;
    pushHistory();
    fitViewToStage();
    renderStage();
    toast(T(`Adattato a ${state.fit.ratio}!`, `Fitted to ${state.fit.ratio}!`));
}

function renderFitPanel(panel) {
    const rTabs = document.createElement('div');
    rTabs.className = 'pill-tabs';
    ['1:1', '4:5', '9:16', '16:9', '3:4', '3:2'].forEach(r => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.fit.ratio === r ? ' active' : '');
        b.textContent = r;
        b.addEventListener('click', () => { state.fit.ratio = r; renderToolPanel(); });
        rTabs.appendChild(b);
    });
    panel.appendChild(rTabs);

    const bTabs = document.createElement('div');
    bTabs.className = 'pill-tabs';
    [
        ['blur', T('Sfondo Sfocato', 'Blurred BG')],
        ['solid', T('Colore', 'Solid')],
        ['gradient', T('Sfumatura', 'Gradient')],
        ['transparent', T('Trasparente', 'Transparent')]
    ].forEach(([m, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.fit.bgMode === m ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.fit.bgMode = m; renderToolPanel(); });
        bTabs.appendChild(b);
    });
    panel.appendChild(bTabs);

    if (state.fit.bgMode === 'solid' || state.fit.bgMode === 'gradient') {
        const sw = document.createElement('div');
        sw.className = 'swatches';
        buildSwatches(sw, state.fit.color1, c => { state.fit.color1 = c; });
        panel.appendChild(sw);
    }

    panel.appendChild(makeSlider(T('Scala Foto', 'Photo Scale'), 50, 100, state.fit.scale, 1, v => { state.fit.scale = v; }, null, '%'));
    panel.appendChild(makeSlider(T('Angoli', 'Radius'), 0, 80, state.fit.radius, 1, v => { state.fit.radius = v; }, null, 'px'));

    const ap = document.createElement('button');
    ap.type = 'button'; ap.className = 'btn small primary block';
    ap.textContent = T(`Applica Adatta (${state.fit.ratio})`, `Apply Fit (${state.fit.ratio})`);
    ap.addEventListener('click', applySquareFit);
    panel.appendChild(ap);
}

// ---------- 12. EXPORT & SAVE PANEL ----------
function renderExportPanel(panel) {
    const nameRow = document.createElement('div');
    nameRow.innerHTML = `<input type="text" class="field-input" id="expName" value="${escapeHtml(state.exportOpts.filename)}" placeholder="${T('Nome file', 'File name')}">`;
    nameRow.querySelector('#expName').addEventListener('input', e => { state.exportOpts.filename = e.target.value; });
    panel.appendChild(nameRow);

    const fmtTabs = document.createElement('div');
    fmtTabs.className = 'pill-tabs';
    [['image/png', 'PNG'], ['image/jpeg', 'JPEG'], ['image/webp', 'WebP']].forEach(([m, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.exportOpts.format === m ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.exportOpts.format = m; renderToolPanel(); });
        fmtTabs.appendChild(b);
    });
    panel.appendChild(fmtTabs);

    if (state.exportOpts.format !== 'image/png') {
        panel.appendChild(makeSlider(T('Qualità', 'Quality'), 20, 100, state.exportOpts.quality, 1, v => { state.exportOpts.quality = v; }, null, '%'));
    }

    const scTabs = document.createElement('div');
    scTabs.className = 'pill-tabs';
    [[0.5, '0.5×'], [1, '1× (Orig.)'], [2, '2× HD']].forEach(([sc, lbl]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.exportOpts.scale === sc ? ' active' : '');
        b.textContent = lbl;
        b.addEventListener('click', () => { state.exportOpts.scale = sc; renderToolPanel(); });
        scTabs.appendChild(b);
    });
    panel.appendChild(scTabs);

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button'; saveBtn.className = 'btn primary'; saveBtn.style.flex = '1';
    saveBtn.textContent = T('Salva Immagine', 'Save Image');
    saveBtn.addEventListener('click', () => exportImage(false));
    btns.appendChild(saveBtn);

    if (canShare()) {
        const shBtn = document.createElement('button');
        shBtn.type = 'button'; shBtn.className = 'btn';
        shBtn.textContent = T('Condividi', 'Share');
        shBtn.addEventListener('click', () => exportImage(true));
        btns.appendChild(shBtn);
    }

    const projBtn = document.createElement('button');
    projBtn.type = 'button'; projBtn.className = 'btn'; projBtn.style.width = '100%';
    projBtn.textContent = T('Salva nei Progetti (con Livelli)', 'Save to Projects (with Layers)');
    projBtn.addEventListener('click', saveCurrentProjectToDb);
    btns.appendChild(projBtn);

    panel.appendChild(btns);
}

async function exportImage(share) {
    setBusy(true, T('Esportazione...', 'Exporting...'));
    try {
        const comp = renderCompositeCanvas(false);
        const sc = state.exportOpts.scale || 1;
        const out = sc === 1 ? comp : (() => {
            const c = makeCanvas(Math.round(comp.width * sc), Math.round(comp.height * sc));
            c.getContext('2d').drawImage(comp, 0, 0, c.width, c.height);
            return c;
        })();
        const mime = state.exportOpts.format;
        const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
        const fname = (state.exportOpts.filename || 'pixstudio').trim().replace(/\.(png|jpg|jpeg|webp)$/i, '') + '.' + ext;
        const blob = await new Promise(res => out.toBlob(res, mime, state.exportOpts.quality / 100));
        if (blob) {
            await saveOrShareBlob(blob, fname, share);
            toast(share ? T('Pronto per la condivisione', 'Ready to share') : T(`Salvato: ${fname}`, `Saved: ${fname}`));
        }
    } finally {
        setBusy(false);
    }
}

// =====================================================================
// LAYERS DRAWER
// =====================================================================
function removeLayer(id) {
    state.layers = state.layers.filter(l => l.id !== id);
    if (state.selectedLayerId === id) state.selectedLayerId = state.layers[state.layers.length - 1]?.id || null;
    pushHistory();
    renderLayersDrawer();
    renderToolPanel();
    renderStage();
}

function initLayersDrawer() {
    const sel = $('layerBlend');
    sel.innerHTML = '';
    BLEND_MODES.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = T(m.it, m.en);
        sel.appendChild(opt);
    });

    $('btnLayers').addEventListener('click', () => {
        renderLayersDrawer();
        openOverlay('layersDrawer', 'layers');
    });
    $('btnCloseLayers').addEventListener('click', () => { closeOverlay('layersDrawer', 'layers'); });
    $('layersDrawer').addEventListener('click', e => { if (e.target === $('layersDrawer')) closeOverlay('layersDrawer', 'layers'); });

    $('btnAddImageLayer').addEventListener('click', () => $('inputAddOverlay').click());
    $('btnAddPaintLayer').addEventListener('click', () => {
        const layer = {
            id: uid(), type: 'paint', name: T('Disegno', 'Paint') + ' ' + (state.layers.length + 1),
            canvas: makeCanvas(state.baseCanvas.width, state.baseCanvas.height),
            opacity: 1, blend: 'source-over', visible: true
        };
        state.layers.push(layer);
        state.selectedLayerId = layer.id;
        pushHistory();
        renderLayersDrawer();
        updateLayersBadge();
    });

    $('layerOpacity').addEventListener('input', e => {
        const l = state.layers.find(x => x.id === state.selectedLayerId);
        if (!l) return;
        l.opacity = +e.target.value / 100;
        $('layerOpacityVal').textContent = e.target.value + '%';
        renderStage();
    });
    $('layerOpacity').addEventListener('change', () => pushHistory());

    $('layerBlend').addEventListener('change', e => {
        const l = state.layers.find(x => x.id === state.selectedLayerId);
        if (!l) return;
        l.blend = e.target.value;
        pushHistory();
        renderStage();
    });

    $('btnLayerDup').addEventListener('click', () => {
        const l = state.layers.find(x => x.id === state.selectedLayerId);
        if (!l) return;
        const copy = { ...l, id: uid(), name: (l.name || l.type) + ' +' };
        if (l.type === 'paint' && l.canvas) copy.canvas = cloneCanvas(l.canvas);
        else { copy.x = (l.x || 0) + 24; copy.y = (l.y || 0) + 24; }
        state.layers.push(copy);
        state.selectedLayerId = copy.id;
        pushHistory();
        renderLayersDrawer();
        renderStage();
    });

    $('btnFlatten').addEventListener('click', () => {
        const comp = renderCompositeCanvas(false);
        state.baseCanvas = comp;
        state.layers = [];
        state.selectedLayerId = null;
        state.adj = defaultAdjustments();
        state.curves = defaultCurves();
        state.fx.id = 'none';
        state.frame.id = 'none';
        state.mask.id = 'none';
        state.leak.id = 'none';
        state.processedDirty = true;
        pushHistory();
        renderLayersDrawer();
        renderStage();
        toast(T('Tutti i livelli uniti', 'All layers flattened'));
    });
}

function renderLayersDrawer() {
    const list = $('layersList');
    list.innerHTML = '';

    // Top-down order
    for (let i = state.layers.length - 1; i >= 0; i--) {
        const l = state.layers[i];
        const row = document.createElement('div');
        row.className = 'layer-item' + (l.id === state.selectedLayerId ? ' selected' : '') + (l.visible === false ? ' hidden-layer' : '');
        const ico = l.type === 'text' ? 'T' : l.type === 'callout' ? '💬' : l.type === 'shape' ? '◆' : l.type === 'paint' ? '✎' : l.emoji || '★';
        row.innerHTML = `
            <div class="layer-preview">${l.type === 'image' && l.src ? `<img src="${l.src}" alt="">` : ico}</div>
            <div class="layer-meta">
                <b>${escapeHtml(l.name || l.type)}</b>
                <span>${Math.round((l.opacity ?? 1) * 100)}% · ${l.blend === 'source-over' ? T('Normale', 'Normal') : l.blend}</span>
            </div>
            <div class="layer-btns">
                ${l.type === 'image' ? `<button type="button" class="icon-btn accent" data-act="edit" title="${T('Modifica immagine', 'Edit image')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>` : ''}
                <button type="button" class="icon-btn" data-act="up" title="Su"><svg class="i" viewBox="0 0 24 24"><polyline points="18 15 12 9 6 15"/></svg></button>
                <button type="button" class="icon-btn" data-act="down" title="Giù"><svg class="i" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button>
                <button type="button" class="icon-btn" data-act="vis" title="Visibilità"><svg class="i" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
                <button type="button" class="icon-btn" data-act="del" title="Elimina"><svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>
            </div>
        `;
        row.addEventListener('click', () => {
            state.selectedLayerId = l.id;
            renderLayersDrawer();
            renderToolPanel();
            renderStage();
        });
        row.querySelector('[data-act="edit"]')?.addEventListener('click', async e => {
            e.stopPropagation();
            await closeOverlay('layersDrawer', 'layers');
            startImageEdit(l);
        });
        row.querySelector('[data-act="up"]').addEventListener('click', e => {
            e.stopPropagation();
            if (i < state.layers.length - 1) {
                [state.layers[i], state.layers[i + 1]] = [state.layers[i + 1], state.layers[i]];
                pushHistory(); renderLayersDrawer(); renderStage();
            }
        });
        row.querySelector('[data-act="down"]').addEventListener('click', e => {
            e.stopPropagation();
            if (i > 0) {
                [state.layers[i], state.layers[i - 1]] = [state.layers[i - 1], state.layers[i]];
                pushHistory(); renderLayersDrawer(); renderStage();
            }
        });
        row.querySelector('[data-act="vis"]').addEventListener('click', e => {
            e.stopPropagation();
            l.visible = l.visible === false;
            pushHistory(); renderLayersDrawer(); renderStage();
        });
        row.querySelector('[data-act="del"]').addEventListener('click', e => {
            e.stopPropagation();
            removeLayer(l.id);
        });
        list.appendChild(row);
    }

    // Base Photo row
    const baseRow = document.createElement('div');
    baseRow.className = 'layer-item';
    baseRow.style.opacity = '.85';
    baseRow.innerHTML = `<div class="layer-preview">🖼</div><div class="layer-meta"><b>${T('Foto Base', 'Base Image')}</b><span>${state.baseCanvas.width}×${state.baseCanvas.height}</span></div>`;
    list.appendChild(baseRow);

    const sel = state.layers.find(x => x.id === state.selectedLayerId);
    $('layerPropsBox').hidden = !sel;
    if (sel) {
        const pct = Math.round((sel.opacity ?? 1) * 100);
        $('layerOpacity').value = pct;
        $('layerOpacityVal').textContent = pct + '%';
        $('layerBlend').value = sel.blend || 'source-over';
    }
    updateLayersBadge();
}

function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Keyboard shortcuts (desktop)
window.addEventListener('keydown', e => {
    if (currentScreen !== 'editor') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) $('btnRedo').click(); else $('btnUndo').click();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedLayerId) {
        const sel = state.layers.find(l => l.id === state.selectedLayerId);
        if (sel && sel.type !== 'paint') removeLayer(sel.id);
    }
});

// =====================================================================
// BOOT
// =====================================================================
initHome();
initCollage();
initLayersDrawer();
showScreen('home');

// Expose debug handle
window.__pixstudio = { state, showScreen, loadTemplate, renderCompositeCanvas };
