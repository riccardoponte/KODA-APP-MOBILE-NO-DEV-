import { el, toast, confirm } from '../utils.js';
import { settings, exportAll, importAll, wipeAll, progress } from '../storage.js';
import { techniqueLegend } from '../data/exercises.js';
import { programs } from '../data/exercises.js';

const ICONS = {
  sound: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  vibe: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 9v6M21 9v6"/>',
  rest: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  last: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  up: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  dumbbell: '<path d="M7 12h10M5 8v8M3 10v4M19 8v8M21 10v4"/>'
};
const ico = (name) => {
  const box = el('span', { class: 'opt-ico' });
  box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return box;
};
const chevron = () => { const c = el('span', { class: 'opt-chev' }); c.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'; return c; };

export function renderSettings() {
  const root = el('div', { class: 'view-section stack opt-screen' });
  const s = settings.get();

  // Allenamento
  root.appendChild(el('div', { class: 'section-title' }, 'Allenamento'));
  const prefs = el('div', { class: 'opt-group' });
  prefs.appendChild(toggle('sound', 'Suoni timer', s.sound, v => settings.set({ sound: v })));
  prefs.appendChild(toggle('vibe', 'Vibrazione', s.vibration, v => settings.set({ vibration: v })));
  prefs.appendChild(toggle('rest', 'Avvia recupero automatico', s.autoStartRest, v => settings.set({ autoStartRest: v })));
  prefs.appendChild(toggle('last', 'Mostra "ultima volta"', s.showLast, v => settings.set({ showLast: v })));
  root.appendChild(prefs);

  // Progresso schede
  root.appendChild(el('div', { class: 'section-title' }, 'Progresso schede'));
  const progGroup = el('div', { class: 'opt-group' });
  programs.forEach(p => {
    const pr = progress.get(p.id);
    const row = el('div', { class: 'opt-row' });
    const badge = ico('dumbbell'); badge.style.setProperty('--pc', p.color); badge.classList.add('tinted');
    row.appendChild(badge);
    row.appendChild(el('div', { class: 'opt-text' },
      el('div', { class: 'opt-label' }, p.name),
      el('div', { class: 'opt-sub' }, `Sett. ${pr.week} · Giorno ${pr.day}`)));
    row.appendChild(el('button', { class: 'opt-pill', onclick: async () => {
      if (await confirm({ title: 'Reset progresso', message: `Riportare ${p.name} alla Settimana 1?`, danger: true, confirmLabel: 'Reset' })) {
        progress.set(p.id, 1, 1); toast('Reset eseguito'); location.reload();
      }
    }}, 'Azzera'));
    progGroup.appendChild(row);
  });
  root.appendChild(progGroup);

  // Dati e riferimenti
  root.appendChild(el('div', { class: 'section-title' }, 'Dati'));
  const data = el('div', { class: 'opt-group' });
  const importInput = el('input', { type: 'file', accept: 'application/json', style: { display: 'none' } });
  importInput.onchange = importData;
  data.appendChild(linkRow('down', 'Esporta backup', 'Salva workout, cibo e impostazioni in un file', exportData));
  data.appendChild(linkRow('up', 'Importa backup', 'Ripristina i dati da un file salvato', () => importInput.click()));
  data.appendChild(linkRow('book', 'Legenda tecniche', 'WU, F, W, B, SST, Drop, Rest pause', () => { location.hash = '#/legenda'; }));
  data.appendChild(importInput);
  root.appendChild(data);

  const danger = el('div', { class: 'opt-group' });
  const wipe = linkRow('trash', 'Cancella tutti i dati', null, async () => {
    if (await confirm({ title: 'Cancellare tutto?', message: 'TUTTI i workout, dati food e impostazioni verranno persi. Azione irreversibile.', danger: true, confirmLabel: 'Cancella tutto' })) {
      wipeAll(); toast('Tutto azzerato'); setTimeout(() => location.reload(), 500);
    }
  });
  wipe.classList.add('danger');
  danger.appendChild(wipe);
  root.appendChild(danger);

  root.appendChild(el('div', { class: 'opt-foot' }, 'Allen.AI · v1.0 · dati salvati solo sul tuo dispositivo'));
  return root;
}

function linkRow(icon, label, sub, onClick) {
  const row = el('button', { class: 'opt-row opt-link', type: 'button', onclick: onClick });
  row.appendChild(ico(icon));
  const text = el('div', { class: 'opt-text' }, el('div', { class: 'opt-label' }, label));
  if (sub) text.appendChild(el('div', { class: 'opt-sub' }, sub));
  row.appendChild(text);
  row.appendChild(chevron());
  return row;
}

function toggle(icon, label, value, onChange) {
  const row = el('label', { class: 'opt-row' });
  row.appendChild(ico(icon));
  row.appendChild(el('div', { class: 'opt-text' }, el('div', { class: 'opt-label' }, label)));
  const sw = el('input', { type: 'checkbox', class: 'opt-switch-input' });
  sw.checked = !!value;
  sw.onchange = () => onChange(sw.checked);
  row.appendChild(sw);
  row.appendChild(el('span', { class: 'opt-switch', 'aria-hidden': 'true' }));
  return row;
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#ffffff' : '#0a0a0a');
}

function exportData() {
  const data = exportAll();
  const filename = `allen-ai-backup-${new Date().toISOString().slice(0,10)}.json`;
  const json = JSON.stringify(data, null, 2);
  const nativeSave = window.KodaApp?.saveFile || window.parent?.KodaApp?.saveFile;
  if (typeof nativeSave === 'function') {
    nativeSave({ filename, mimeType: 'application/json', content: json });
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Backup esportato', 'success');
}

async function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!await confirm({ title: 'Importare?', message: 'I dati attuali verranno sovrascritti con quelli del file.', danger: true, confirmLabel: 'Importa' })) return;
    importAll(data);
    toast('Importato', 'success');
    setTimeout(() => location.reload(), 500);
  } catch (err) {
    toast('File non valido', 'error');
  }
}

// ===== Legenda =====
export function renderLegend() {
  const root = el('div', { class: 'view-section stack' });
  root.appendChild(el('div', { class: 'card' },
    el('div', { class: 'card-title' }, '📖 Legenda tecniche'),
    el('div', { class: 'card-sub' }, 'Glossario notazione esercizi e tecniche di intensità')
  ));
  const legendGrid = el('div', { class: 'grid-cards' });
  techniqueLegend.forEach(item => {
    const card = el('div', { class: 'card' });
    const row = el('div', { class: 'row', style: { gap: '8px', marginBottom: '4px' } });
    row.appendChild(el('span', { class: `pattern-tag ${item.tag}` }, item.tag));
    row.appendChild(el('strong', {}, item.name));
    card.appendChild(row);
    card.appendChild(el('div', { class: 'small muted' }, item.desc));
    legendGrid.appendChild(card);
  });
  root.appendChild(legendGrid);
  return root;
}
