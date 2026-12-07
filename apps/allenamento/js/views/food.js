import { el, clear, fmtDate, toast, modal, confirm, todayKey, startOfWeek, addDays } from '../utils.js';
import { food, foodCache, foodGoals, uid } from '../storage.js';

let currentDate = todayKey();

export function renderFood() {
  const root = el('div', { class: 'view-section stack' });

  // Date selector
  const hdr = el('div', { class: 'row between' });
  hdr.appendChild(el('button', { class: 'btn small ghost', onclick: () => { currentDate = shiftDate(currentDate, -1); rerender(); } }, '‹'));
  const dateLabel = el('div', {}, formatDay(currentDate));
  dateLabel.style.fontWeight = '700';
  hdr.appendChild(dateLabel);
  hdr.appendChild(el('button', {
    class: 'btn small ghost',
    onclick: () => { if (currentDate < todayKey()) { currentDate = shiftDate(currentDate, 1); rerender(); } }
  }, '›'));
  root.appendChild(hdr);

  // Daily summary
  const goals = foodGoals.get();
  const entries = food.byDate(currentDate);
  const tot = sumMacros(entries);

  const summary = el('div', { class: 'card', style: { marginTop: '8px' } });
  const ringWrap = el('div', { class: 'row', style: { gap: '16px', alignItems: 'center' } });
  const pct = Math.min(100, Math.round((tot.kcal / goals.kcal) * 100));
  const ring = el('div', { class: 'kcal-ring', style: { '--p': String(pct), '--c': tot.kcal > goals.kcal ? 'var(--danger)' : 'var(--accent)' } });
  ring.appendChild(el('div', { class: 'val' }, String(Math.round(tot.kcal))));
  ring.appendChild(el('div', { class: 'lbl' }, `/ ${goals.kcal} kcal`));
  ringWrap.appendChild(ring);

  const macros = el('div', { style: { flex: 1 } });
  ['protein','carbs','sugars','fat'].forEach(k => {
    const labels = { protein:'Proteine', carbs:'Carboidrati', sugars:'Zuccheri', fat:'Grassi' };
    const colors = { protein:'#3498db', carbs:'#f39c12', sugars:'#e91e63', fat:'#9c27b0' };
    const v = tot[k] || 0;
    const g = goals[k] || 1;
    const p = Math.min(100, (v / g) * 100);
    const row = el('div', { class: 'macro' });
    row.appendChild(el('div', { class: 'name' }, labels[k]));
    const bar = el('div', { class: 'bar' });
    bar.appendChild(el('div', { class: 'fill' + (v > g ? ' over' : ''), style: { width: p + '%', background: colors[k] } }));
    row.appendChild(bar);
    row.appendChild(el('div', { class: 'val' }, `${Math.round(v)}/${g}g`));
    macros.appendChild(row);
  });
  ringWrap.appendChild(macros);
  summary.appendChild(ringWrap);
  root.appendChild(summary);

  // Add buttons
  const addRow = el('div', { class: 'food-actions' });
  addRow.appendChild(el('button', { class: 'btn primary full', onclick: () => openScanner(rerender) }, '📷 Scansiona'));
  addRow.appendChild(el('button', { class: 'btn ghost full', onclick: () => openManualAdd(rerender) }, '✏️ Manuale'));
  addRow.appendChild(el('button', { class: 'btn ghost full food-barcode-btn', onclick: () => openBarcodeInput(rerender) }, '⌨️ Inserisci barcode'));
  root.appendChild(addRow);

  // Entries by meal
  root.appendChild(el('div', { class: 'section-title' }, 'Pasti'));
  const mealsGrid = el('div', { class: 'grid-cards' });
  const meals = ['colazione','pranzo','cena','spuntino'];
  meals.forEach(meal => {
    const list = entries.filter(e => (e.meal || 'spuntino') === meal);
    const card = el('div', { class: 'card' });
    const sub = sumMacros(list);
    card.appendChild(el('div', { class: 'row between' },
      el('div', { class: 'card-title', style: { textTransform: 'capitalize' } }, meal),
      el('div', { class: 'small muted' }, `${Math.round(sub.kcal)} kcal`)
    ));
    if (!list.length) {
      card.appendChild(el('div', { class: 'small muted', style: { marginTop: '4px' } }, '—'));
    } else {
      list.forEach(e => card.appendChild(renderEntry(e, rerender)));
    }
    mealsGrid.appendChild(card);
  });
  root.appendChild(mealsGrid);

  // Weekly
  root.appendChild(renderWeeklySummary());

  // Goals
  root.appendChild(el('button', { class: 'btn ghost full', style: { marginTop: '8px' }, onclick: () => openGoals(rerender) }, '🎯 Modifica obiettivi'));

  return root;

  function rerender() {
    const view = document.getElementById('view');
    clear(view);
    view.appendChild(renderFood());
  }
}

function formatDay(key) {
  const d = new Date(key + 'T12:00:00');
  if (key === todayKey()) return 'Oggi · ' + d.toLocaleDateString((window.KODA_LOCALE || 'it-IT'), { weekday: 'long', day: '2-digit', month: 'short' });
  return d.toLocaleDateString((window.KODA_LOCALE || 'it-IT'), { weekday: 'long', day: '2-digit', month: 'short' });
}
function shiftDate(key, n) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0,10);
}

function macrosFromEntry(e) {
  const f = e.grams / 100;
  const p = e.per100 || {};
  return {
    kcal: (p.kcal || 0) * f,
    protein: (p.protein || 0) * f,
    carbs: (p.carbs || 0) * f,
    sugars: (p.sugars || 0) * f,
    fat: (p.fat || 0) * f,
    fiber: (p.fiber || 0) * f,
    salt: (p.salt || 0) * f
  };
}
function sumMacros(entries) {
  return entries.reduce((a, e) => {
    const m = macrosFromEntry(e);
    Object.keys(m).forEach(k => a[k] = (a[k] || 0) + m[k]);
    return a;
  }, { kcal: 0, protein: 0, carbs: 0, sugars: 0, fat: 0, fiber: 0, salt: 0 });
}

function renderEntry(e, refresh) {
  const m = macrosFromEntry(e);
  const item = el('div', {
    class: 'list-item', style: { marginTop: '6px' },
    onclick: () => openEditEntry(e, refresh)
  });
  const lead = el('div', { class: 'lead' });
  lead.appendChild(el('div', { class: 'title' }, e.name));
  lead.appendChild(el('div', { class: 'sub' },
    `${e.grams}g · ${Math.round(m.kcal)} kcal · P:${Math.round(m.protein)} C:${Math.round(m.carbs)} G:${Math.round(m.fat)}`));
  item.appendChild(lead);
  return item;
}

function renderWeeklySummary() {
  const card = el('div', { class: 'card', style: { marginTop: '12px' } });
  card.appendChild(el('div', { class: 'card-title' }, '📅 Settimana corrente'));
  const start = startOfWeek();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return { date: d.toISOString().slice(0,10), label: (window.KODA_LOCALE && window.KODA_LOCALE.startsWith('en') ? ['M','T','W','T','F','S','S'] : ['L','M','M','G','V','S','D'])[i] };
  });
  const goals = foodGoals.get();
  const max = Math.max(goals.kcal, ...days.map(d => sumMacros(food.byDate(d.date)).kcal)) || 1;
  const wrap = el('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '6px', height: '120px', marginTop: '8px' } });
  days.forEach(d => {
    const m = sumMacros(food.byDate(d.date));
    const h = Math.max(2, (m.kcal / max) * 100);
    const col = el('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%' } });
    const spacer = el('div', { style: { flex: 1 } });
    col.appendChild(spacer);
    const bar = el('div', { style: {
      width: '100%', height: h + '%',
      background: m.kcal > goals.kcal ? 'var(--danger)' : 'var(--accent)',
      borderRadius: '4px 4px 0 0',
      opacity: d.date === todayKey() ? '1' : '.7'
    }, title: `${Math.round(m.kcal)} kcal` });
    col.appendChild(bar);
    col.appendChild(el('div', { class: 'tiny faint' }, d.label));
    wrap.appendChild(col);
  });
  card.appendChild(wrap);

  // tot settimanale
  let totKcal = 0, totP = 0, totC = 0, totF = 0;
  days.forEach(d => { const m = sumMacros(food.byDate(d.date)); totKcal += m.kcal; totP += m.protein; totC += m.carbs; totF += m.fat; });
  card.appendChild(el('div', { class: 'small muted', style: { marginTop: '8px' } },
    `Totale settimana: ${Math.round(totKcal)} kcal · P:${Math.round(totP)} C:${Math.round(totC)} G:${Math.round(totF)}`));
  return card;
}

// ===== Scanner (BarcodeDetector) =====
const SCANNER_BLACK_POSTER = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"%3E%3Crect width="1" height="1" fill="%23000"/%3E%3C/svg%3E';

async function openScanner(refresh) {
  if (!('BarcodeDetector' in window)) {
    toast('Scanner non supportato in questo browser. Usa "Inserisci barcode".', 'error');
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
  } catch (firstErr) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } catch (e) {
      toast('Permesso fotocamera negato', 'error');
      return;
    }
  }
  const ov = el('div', { id: 'scanner-view' });
  const video = el('video', {
    autoplay: true,
    playsinline: true,
    'webkit-playsinline': true,
    muted: true,
    poster: SCANNER_BLACK_POSTER,
  });
  // Proprietà IDL esplicite: su Android WebView il solo attributo HTML non imposta sempre muted/playsInline.
  video.muted = true;
  video.defaultMuted = true;
  video.autoplay = true;
  video.playsInline = true;
  video.controls = false;
  video.disablePictureInPicture = true;

  ov.appendChild(video);
  ov.appendChild(el('div', { class: 'scan-frame' }));

  // Fallback discreto se Android WebView blocca l'autoplay dopo il prompt async di getUserMedia
  const tapStartBtn = el('button', {
    type: 'button',
    class: 'btn primary scan-tap-play',
    style: { display: 'none' },
    onclick: () => tryStartVideo(true),
  }, 'Tocca per avviare la fotocamera');
  ov.appendChild(tapStartBtn);

  const actions = el('div', { class: 'scan-actions' });
  actions.appendChild(el('button', { class: 'btn ghost full', onclick: () => close() }, 'Annulla'));
  ov.appendChild(actions);
  document.body.appendChild(ov);

  const detector = new BarcodeDetector({ formats: ['ean_13','ean_8','upc_a','upc_e','code_128','code_39'] });
  let stopped = false;
  let loopStarted = false;
  let playCheckTimer = null;

  history.pushState({ ...(history.state || {}), allenOverlay: 'scanner' }, '');
  function onScannerPop() {
    if (history.state?.allenOverlay !== 'scanner') close(true);
  }
  window.addEventListener('popstate', onScannerPop);

  function close(fromHistory = false, afterPop = null) {
    if (stopped) return;
    stopped = true;
    clearTimeout(playCheckTimer);
    window.removeEventListener('popstate', onScannerPop);
    try { video.pause(); video.srcObject = null; } catch {}
    stream.getTracks().forEach(t => t.stop());
    ov.remove();
    if (!fromHistory && history.state?.allenOverlay === 'scanner') {
      if (afterPop) {
        let done = false;
        const finish = () => { if (done) return; done = true; window.removeEventListener('popstate', finish); afterPop(); };
        window.addEventListener('popstate', finish, { once: true });
        setTimeout(finish, 120);
      }
      history.back();
    } else if (afterPop) {
      afterPop();
    }
  }

  function startLoop() {
    if (loopStarted || stopped) return;
    loopStarted = true;
    loop();
  }

  async function tryStartVideo(fromUserTap = false) {
    if (stopped) return;
    try {
      video.muted = true;
      await video.play();
      tapStartBtn.style.display = 'none';
      startLoop();
    } catch (err) {
      if (!stopped) {
        tapStartBtn.style.display = '';
        if (fromUserTap) {
          toast('Impossibile avviare il video della fotocamera', 'error');
        }
      }
    }
  }

  video.addEventListener('loadedmetadata', () => {
    tryStartVideo(false);
  }, { once: true });

  video.addEventListener('playing', () => {
    tapStartBtn.style.display = 'none';
    startLoop();
  });

  // Consenti anche il tocco diretto sul video se WebView richiede un gesto per partire
  video.addEventListener('click', () => {
    if (video.paused) tryStartVideo(true);
  });

  video.srcObject = stream;
  tryStartVideo(false);
  playCheckTimer = setTimeout(() => {
    if (!stopped && video.paused) tapStartBtn.style.display = '';
  }, 450);

  async function loop() {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth > 0 && !video.paused) {
      try {
        const codes = await detector.detect(video);
        if (codes.length) {
          const code = codes[0].rawValue;
          close(false, () => lookupBarcode(code, refresh));
          return;
        }
      } catch {}
    }
    requestAnimationFrame(loop);
  }
}

function openBarcodeInput(refresh) {
  const body = el('div', { class: 'stack' });
  body.appendChild(el('div', { class: 'label' }, 'Codice a barre'));
  const inp = el('input', { class: 'input', type: 'tel', inputmode: 'numeric', placeholder: 'es. 8001505005707' });
  body.appendChild(inp);
  modal({
    title: 'Cerca per barcode', body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Cerca', class: 'primary', onClick: () => {
        const c = inp.value.trim();
        if (c) lookupBarcode(c, refresh);
      }}
    ]
  });
}

async function lookupBarcode(code, refresh) {
  // cache
  const cached = foodCache.get(code);
  if (cached) {
    openAddFromProduct(cached, code, refresh);
    return;
  }
  toast('Cerco prodotto...');
  try {
    if (!navigator.onLine) {
      toast('Offline: il prodotto non è in cache. Aggiungi manualmente.', 'error');
      openManualAdd(refresh, { barcode: code });
      return;
    }
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
    const j = await res.json();
    if (j.status !== 1 || !j.product) {
      toast('Prodotto non trovato', 'error');
      openManualAdd(refresh, { barcode: code });
      return;
    }
    const p = j.product;
    const n = p.nutriments || {};
    const data = {
      name: p.product_name || p.product_name_it || 'Prodotto',
      brand: p.brands || '',
      per100: {
        kcal: round(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g']/4.184 : 0)),
        protein: round(n['proteins_100g']),
        carbs: round(n['carbohydrates_100g']),
        sugars: round(n['sugars_100g']),
        fat: round(n['fat_100g']),
        fiber: round(n['fiber_100g']),
        salt: round(n['salt_100g'])
      },
      serving: p.serving_quantity ? +p.serving_quantity : null
    };
    foodCache.set(code, data);
    openAddFromProduct(data, code, refresh);
  } catch (e) {
    toast('Errore rete', 'error');
    openManualAdd(refresh, { barcode: code });
  }
}
function round(v) { return v == null ? 0 : Math.round(v * 10) / 10; }

function openAddFromProduct(data, barcode, refresh) {
  const body = el('div', { class: 'stack' });
  body.appendChild(el('div', { class: 'card-title' }, data.name));
  if (data.brand) body.appendChild(el('div', { class: 'card-sub' }, data.brand));
  body.appendChild(el('div', { class: 'small muted', style: { marginTop: '6px' } },
    `Per 100g: ${Math.round(data.per100.kcal)} kcal · P:${data.per100.protein} C:${data.per100.carbs} Z:${data.per100.sugars} G:${data.per100.fat}`));
  body.appendChild(el('div', { class: 'label', style: { marginTop: '12px' } }, 'Grammi consumati'));
  const grams = el('input', { class: 'input numeric center', type: 'number', inputmode: 'decimal', value: String(data.serving || 100), min: '1' });
  body.appendChild(grams);
  body.appendChild(el('div', { class: 'label', style: { marginTop: '12px' } }, 'Pasto'));
  const meal = el('select', { class: 'select' });
  ['colazione','pranzo','cena','spuntino'].forEach(m => meal.appendChild(el('option', { value: m }, m[0].toUpperCase() + m.slice(1))));
  meal.value = guessMeal();
  body.appendChild(meal);

  modal({
    title: 'Aggiungi al diario', body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => {
        food.add({
          id: uid(), date: currentDate, ts: Date.now(),
          name: data.name, brand: data.brand, barcode,
          grams: Math.max(1, +grams.value || 100),
          per100: data.per100,
          meal: meal.value
        });
        toast('Aggiunto', 'success');
        refresh();
      }}
    ]
  });
}

const MEAL_LIST = [
  { id: 'colazione', label: 'Colazione', color: '#f39c12' },
  { id: 'pranzo', label: 'Pranzo', color: '#1DB954' },
  { id: 'cena', label: 'Cena', color: '#3498db' },
  { id: 'spuntino', label: 'Spuntino', color: '#9b59b6' }
];
const MEAL_COLORS = Object.fromEntries(MEAL_LIST.map(m => [m.id, m.color]));
const MACRO_FIELDS = [
  { key: 'kcal', label: 'Calorie (kcal)', color: 'var(--accent)' },
  { key: 'protein', label: 'Proteine (g)', color: '#3498db' },
  { key: 'carbs', label: 'Carboidrati (g)', color: '#f39c12' },
  { key: 'sugars', label: 'Zuccheri (g)', color: '#e91e63' },
  { key: 'fat', label: 'Grassi (g)', color: '#9c27b0' }
];
const GRAM_PRESETS = [50, 100, 150, 200];
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function parseNum(v) {
  if (v == null || v === '') return 0;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function fmtInputNum(n) {
  if (!n) return '';
  return String(round(n));
}
function edField(label, input, dotColor = null) {
  const lbl = el('span', { class: 'ed-label' });
  if (dotColor) {
    const dot = el('span', { class: 'ed-dot' });
    dot.style.setProperty('--c', dotColor);
    lbl.appendChild(dot);
  }
  lbl.appendChild(document.createTextNode(label));
  return el('label', { class: 'ed-field' }, lbl, input);
}
function edXBtn(label, onClick) {
  const b = el('button', { type: 'button', class: 'ed-x', 'aria-label': label, onclick: onClick });
  b.innerHTML = X_ICON;
  return b;
}
function itemPer100(item) {
  const g = Math.max(1, parseNum(item.grams) || 100);
  const f = item.mode === 'portion' ? 100 / g : 1;
  return {
    kcal: round(parseNum(item.kcal) * f),
    protein: round(parseNum(item.protein) * f),
    carbs: round(parseNum(item.carbs) * f),
    sugars: round(parseNum(item.sugars) * f),
    fat: round(parseNum(item.fat) * f)
  };
}
function itemTotals(item) {
  const g = Math.max(1, parseNum(item.grams) || 100);
  const f = item.mode === 'portion' ? 1 : g / 100;
  return {
    grams: g,
    kcal: parseNum(item.kcal) * f,
    protein: parseNum(item.protein) * f,
    carbs: parseNum(item.carbs) * f,
    sugars: parseNum(item.sugars) * f,
    fat: parseNum(item.fat) * f
  };
}
function itemHasData(item) {
  return !!(item.name.trim() || item.barcode || MACRO_FIELDS.some(m => parseNum(item[m.key]) > 0));
}

function openManualAdd(refresh, prefill = {}) {
  const makeItem = (p = {}) => ({
    name: p.name || '',
    brand: p.brand || '',
    barcode: p.barcode || null,
    grams: p.grams != null ? String(p.grams) : '100',
    mode: 'per100',
    kcal: '',
    protein: '',
    carbs: '',
    sugars: '',
    fat: ''
  });

  const draft = {
    meal: prefill.meal || guessMeal(),
    items: [makeItem(prefill)]
  };

  const body = el('div', { class: 'ed' });

  // Card 1: Pasto e riepilogo live
  const mealCard = el('div', { class: 'ed-group' });
  const mealSeg = el('div', { class: 'ed-seg ed-seg-4', role: 'tablist', 'aria-label': 'Pasto' });
  const mealButtons = [];
  MEAL_LIST.forEach(m => {
    const b = el('button', {
      type: 'button',
      role: 'tab',
      'aria-pressed': String(draft.meal === m.id),
      onclick: () => {
        draft.meal = m.id;
        paintMeal();
      }
    }, m.label);
    b.style.setProperty('--mc', m.color);
    mealButtons.push([m.id, b]);
    mealSeg.appendChild(b);
  });
  mealCard.appendChild(el('div', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Pasto'), mealSeg));

  const totKcal = el('span', { class: 'ed-food-tot-kcal' }, '0 kcal');
  const totMacros = el('span', { class: 'ed-food-tot-macros' }, 'P 0g · C 0g · Z 0g · G 0g');
  mealCard.appendChild(el('div', { class: 'ed-food-tot' }, totKcal, totMacros));
  body.appendChild(mealCard);

  // Elenco alimenti
  const itemsWrap = el('div', { class: 'ed-foods' });
  body.appendChild(itemsWrap);

  let cardRefs = [];

  function paintMeal() {
    const color = MEAL_COLORS[draft.meal] || 'var(--accent)';
    mealButtons.forEach(([id, b]) => b.setAttribute('aria-pressed', String(draft.meal === id)));
    cardRefs.forEach(r => r.card.style.setProperty('--dc', color));
  }

  function updateSummary() {
    let kcal = 0, p = 0, c = 0, z = 0, g = 0;
    draft.items.forEach((item, i) => {
      const t = itemTotals(item);
      kcal += t.kcal; p += t.protein; c += t.carbs; z += t.sugars; g += t.fat;
      if (cardRefs[i]) {
        cardRefs[i].sub.textContent = `${Math.round(t.grams)}g · ${Math.round(t.kcal)} kcal`;
      }
    });
    totKcal.textContent = `${Math.round(kcal)} kcal`;
    totMacros.textContent = `P ${Math.round(p)}g · C ${Math.round(c)}g · Z ${Math.round(z)}g · G ${Math.round(g)}g`;
  }

  function renderItems(focusIndex = -1) {
    itemsWrap.innerHTML = '';
    cardRefs = [];
    itemsWrap.appendChild(el('div', { class: 'section-title' }, 'Alimenti'));
    const mealColor = MEAL_COLORS[draft.meal] || 'var(--accent)';

    draft.items.forEach((item, idx) => {
      const card = el('div', { class: 'ed-food' });
      card.style.setProperty('--dc', mealColor);

      const sub = el('span', { class: 'ed-food-sub' }, '');
      const head = el('div', { class: 'ed-head' },
        el('span', { class: 'ed-day-dot' }, `#${idx + 1}`),
        sub
      );
      if (item.barcode) head.appendChild(el('span', { class: 'chip' }, item.barcode));
      if (draft.items.length > 1) {
        head.appendChild(edXBtn('Elimina alimento', () => {
          draft.items.splice(idx, 1);
          renderItems();
        }));
      }
      card.appendChild(head);

      const nameInput = el('input', {
        class: 'input',
        placeholder: 'Es. Petto di pollo',
        autocomplete: 'off'
      });
      nameInput.value = item.name;
      nameInput.oninput = () => { item.name = nameInput.value; };
      card.appendChild(edField('Nome alimento', nameInput));

      // Grammi + scorciatoie porzione
      const gramsInput = el('input', {
        class: 'input',
        type: 'number',
        inputmode: 'decimal',
        min: '1',
        step: 'any',
        placeholder: '100'
      });
      gramsInput.value = item.grams;
      const presetBtns = [];
      const syncPresets = () => {
        const cur = parseNum(item.grams);
        presetBtns.forEach(([val, btn]) => btn.setAttribute('aria-pressed', String(cur === val)));
      };
      gramsInput.oninput = () => {
        item.grams = gramsInput.value;
        syncPresets();
        updateSummary();
      };
      const presets = el('div', { class: 'ed-presets' });
      GRAM_PRESETS.forEach(val => {
        const btn = el('button', {
          type: 'button',
          class: 'ed-preset',
          onclick: () => {
            item.grams = String(val);
            gramsInput.value = String(val);
            syncPresets();
            updateSummary();
          }
        }, `${val}g`);
        presetBtns.push([val, btn]);
        presets.appendChild(btn);
      });
      syncPresets();
      card.appendChild(el('div', { class: 'ed-field' },
        el('span', { class: 'ed-label' }, 'Grammi'),
        el('div', { class: 'ed-grams-row' }, gramsInput, presets)
      ));

      // Valori: Per 100g | Per porzione
      const macroInputs = {};
      const modeSeg = el('div', { class: 'ed-seg ed-seg-2', role: 'tablist', 'aria-label': 'Valori nutrizionali' });
      const modeBtns = [];
      const setItemMode = next => {
        if (item.mode === next) return;
        const g = Math.max(1, parseNum(item.grams) || 100);
        const factor = next === 'portion' ? g / 100 : 100 / g;
        MACRO_FIELDS.forEach(m => {
          const cur = parseNum(item[m.key]);
          if (cur > 0) {
            item[m.key] = fmtInputNum(cur * factor);
            macroInputs[m.key].value = item[m.key];
          }
        });
        item.mode = next;
        modeBtns.forEach(([v, b]) => b.setAttribute('aria-pressed', String(item.mode === v)));
        updateSummary();
      };
      [['per100', 'Per 100g'], ['portion', 'Per porzione']].forEach(([v, label]) => {
        const b = el('button', {
          type: 'button',
          role: 'tab',
          'aria-pressed': String(item.mode === v),
          onclick: () => setItemMode(v)
        }, label);
        modeBtns.push([v, b]);
        modeSeg.appendChild(b);
      });
      card.appendChild(el('div', { class: 'ed-field' },
        el('span', { class: 'ed-label' }, 'Valori nutrizionali'),
        modeSeg
      ));

      const macrosGrid = el('div', { class: 'ed-food-macros' });
      MACRO_FIELDS.forEach(m => {
        const inp = el('input', {
          class: 'input',
          type: 'number',
          inputmode: 'decimal',
          min: '0',
          step: 'any',
          placeholder: '0'
        });
        inp.value = item[m.key];
        inp.oninput = () => {
          item[m.key] = inp.value;
          updateSummary();
        };
        macroInputs[m.key] = inp;
        macrosGrid.appendChild(edField(m.label, inp, m.color));
      });
      card.appendChild(macrosGrid);

      cardRefs.push({ card, sub, nameInput });
      itemsWrap.appendChild(card);
    });

    if (!prefill.barcode) {
      itemsWrap.appendChild(el('button', {
        type: 'button',
        class: 'ed-add big',
        onclick: () => {
          draft.items.push(makeItem());
          renderItems(draft.items.length - 1);
        }
      }, 'Alimento'));
    }

    updateSummary();
    if (focusIndex >= 0 && cardRefs[focusIndex]) {
      cardRefs[focusIndex].nameInput.focus();
    }
  }

  renderItems();

  let saved = false;
  modal({
    title: 'Nuovo alimento',
    body,
    className: 'editor-full',
    onAfterClose: () => { if (saved) refresh(); },
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => {
        // Se una riga ha dati inseriti ma manca il nome, segnala subito
        for (let i = 0; i < draft.items.length; i++) {
          const item = draft.items[i];
          if (!item.name.trim() && itemHasData(item)) {
            toast('Nome obbligatorio', 'error');
            cardRefs[i]?.nameInput.focus();
            return false;
          }
        }
        const valid = draft.items.filter(item => item.name.trim());
        if (!valid.length) {
          toast('Nome obbligatorio', 'error');
          cardRefs[0]?.nameInput.focus();
          return false;
        }
        const now = Date.now();
        [...valid].reverse().forEach((item, offset) => {
          const grams = Math.max(1, parseNum(item.grams) || 100);
          const per100 = itemPer100(item);
          const name = item.name.trim();
          const brand = item.brand.trim();
          food.add({
            id: uid(),
            date: currentDate,
            ts: now + offset,
            name,
            brand: brand || undefined,
            barcode: item.barcode || null,
            grams,
            per100,
            meal: draft.meal
          });
          if (item.barcode) {
            foodCache.set(item.barcode, { name, brand, per100, serving: grams });
          }
        });
        toast(valid.length > 1 ? `${valid.length} alimenti aggiunti` : 'Aggiunto', 'success');
        saved = true;
      }}
    ]
  });
}

function openEditEntry(entry, refresh) {
  const body = el('div', { class: 'stack' });
  body.appendChild(el('div', { class: 'card-title' }, entry.name));
  if (entry.brand) body.appendChild(el('div', { class: 'card-sub' }, entry.brand));
  body.appendChild(el('div', { class: 'label', style: { marginTop: '12px' } }, 'Grammi'));
  const g = el('input', { class: 'input numeric center', type: 'number', value: String(entry.grams) });
  body.appendChild(g);
  body.appendChild(el('div', { class: 'label', style: { marginTop: '8px' } }, 'Pasto'));
  const meal = el('select', { class: 'select' });
  ['colazione','pranzo','cena','spuntino'].forEach(m => meal.appendChild(el('option', { value: m }, m[0].toUpperCase() + m.slice(1))));
  meal.value = entry.meal || 'spuntino';
  body.appendChild(meal);
  modal({
    title: 'Modifica', body,
    actions: [
      { label: 'Elimina', class: 'danger', onClick: async () => {
        if (await confirm({ title: 'Eliminare?', message: entry.name, danger: true })) { food.delete(entry.id); refresh(); }
      }},
      { label: 'Salva', class: 'primary', onClick: () => {
        food.update(entry.id, { grams: +g.value || entry.grams, meal: meal.value });
        refresh();
      }}
    ]
  });
}

function openGoals(refresh) {
  const goals = foodGoals.get();
  const body = el('div', { class: 'stack' });
  const fields = {};
  [
    ['kcal', 'Calorie giornaliere'],
    ['protein', 'Proteine (g)'],
    ['carbs', 'Carboidrati (g)'],
    ['sugars', 'Zuccheri (g)'],
    ['fat', 'Grassi (g)']
  ].forEach(([k, lbl]) => {
    body.appendChild(el('div', { class: 'label' }, lbl));
    fields[k] = el('input', { class: 'input', type: 'number', value: String(goals[k]) });
    body.appendChild(fields[k]);
  });
  modal({
    title: 'Obiettivi nutrizionali', body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => {
        const patch = {};
        Object.entries(fields).forEach(([k, i]) => patch[k] = +i.value || goals[k]);
        foodGoals.set(patch);
        refresh();
      }}
    ]
  });
}

function guessMeal() {
  const h = new Date().getHours();
  if (h < 11) return 'colazione';
  if (h < 15) return 'pranzo';
  if (h < 18) return 'spuntino';
  if (h < 22) return 'cena';
  return 'spuntino';
}
