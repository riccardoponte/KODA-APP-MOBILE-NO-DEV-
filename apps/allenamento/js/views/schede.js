import { el, modal, confirm, toast } from '../utils.js';
import { programs, getProgram, getDay, isCustom } from '../data/exercises.js';
import { progress, customPrograms, uid } from '../storage.js';
import { progCard } from './home.js';

export function renderSchede() {
  const root = el('div', { class: 'view-section stack' });
  root.appendChild(el('div', { class: 'section-title' }, 'Le tue schede'));
  const progGrid = el('div', { class: 'grid-cards' });
  programs.forEach(p => {
    const card = progCard(p, progress.get(p.id), { link: true });
    if (isCustom(p.id)) card.appendChild(el('div', { class: 'row wrap' }, el('span', { class: 'chip info' }, 'Custom')));
    progGrid.appendChild(card);
  });
  root.appendChild(progGrid);

  const actions = el('div', { class: 'pair-actions' });
  actions.appendChild(el('button', {
    class: 'btn primary',
    onclick: () => openProgramEditor(null)
  }, 'Crea scheda'));
  actions.appendChild(el('a', { class: 'btn ghost', href: '#/legenda' }, '📖 Legenda'));
  root.appendChild(actions);
  return root;
}

export function renderWeek(programId, weekNum) {
  const p = getProgram(programId);
  if (!p) return el('div', { class: 'empty' }, 'Scheda non trovata');
  const root = el('div', { class: 'view-section stack' });
  const prog = progress.get(p.id);

  // Header scheda
  root.appendChild(progCard(p, prog));

  if (!weekNum) {
    // Lista settimane
    root.appendChild(el('div', { class: 'section-title' }, 'Settimane'));
    const weeksGrid = el('div', { class: 'grid-cards grid-lg-3' });
    p.weeks.forEach(w => {
      const item = el('a', { class: 'list-item', href: `#/schede/${p.id}/${w.number}` });
      const lead = el('div', { class: 'lead' });
      lead.appendChild(el('div', { class: 'title' }, w.title || `Settimana ${w.number}`));
      if (w.note) lead.appendChild(el('div', { class: 'sub' }, w.note.slice(0, 80)));
      item.appendChild(lead);
      if (prog.week === w.number) item.appendChild(el('span', { class: 'chip accent' }, 'Attuale'));
      else item.appendChild(el('div', { class: 'trail' }, '›'));
      weeksGrid.appendChild(item);
    });
    root.appendChild(weeksGrid);

    if (isCustom(p.id)) {
      const customActions = el('div', { class: 'action-row', style: { marginTop: '12px' } });
      customActions.appendChild(el('button', {
        class: 'btn ghost full',
        onclick: () => openProgramEditor(p.id)
      }, 'Modifica'));
      customActions.appendChild(el('button', {
        class: 'btn danger full',
        onclick: async () => {
          if (await confirm({ title: 'Eliminare scheda?', message: `"${p.name}" verrà rimossa. Lo storico dei workout già fatti resta.`, danger: true, confirmLabel: 'Elimina' })) {
            customPrograms.delete(p.id);
            toast('Scheda eliminata');
            location.hash = '#/schede';
          }
        }
      }, 'Elimina'));
      root.appendChild(customActions);
    }

    return root;
  }

  // Vista settimana → giorni
  const week = p.weeks.find(w => w.number === weekNum);
  if (!week) return el('div', { class: 'empty' }, 'Settimana non trovata');
  root.appendChild(el('div', { class: 'section-title' }, week.title || `Settimana ${week.number}`));
  if (week.note) root.appendChild(el('div', { class: 'card compact', style: { fontSize: '.85rem', color: 'var(--text-dim)' } }, week.note));

  const daysGrid = el('div', { class: 'grid-cards' });
  week.days.forEach(d => {
    const item = el('a', { class: 'list-item day-item', href: `#/schede/${p.id}/${week.number}/${d.number}` });
    item.style.setProperty('--dc', dayColor(d.number));
    item.appendChild(el('span', { class: 'ed-day-dot' }, `G${d.number}`));
    const lead = el('div', { class: 'lead' });
    lead.appendChild(el('div', { class: 'title' }, d.title));
    lead.appendChild(el('div', { class: 'sub' },
      d.rest ? 'Riposo' : `${d.exercises.length} esercizi`));
    item.appendChild(lead);
    if (d.rest) item.appendChild(el('span', { class: 'chip' }, '🛌'));
    else item.appendChild(el('div', { class: 'trail' }, '›'));
    daysGrid.appendChild(item);
  });
  root.appendChild(daysGrid);

  // CTA imposta come corrente
  root.appendChild(el('button', {
    class: 'btn ghost full', style: { marginTop: '12px' },
    onclick: () => { progress.set(p.id, week.number, week.days[0]?.number || 1); location.hash = '#/home'; }
  }, 'Usa settimana'));

  return root;
}

export function renderDay(programId, weekNum, dayNum) {
  const p = getProgram(programId);
  const day = getDay(programId, weekNum, dayNum);
  if (!p || !day) return el('div', { class: 'empty' }, 'Giorno non trovato');
  const root = el('div', { class: 'view-section stack' });
  root.appendChild(el('div', { class: 'card', style: { borderLeft: `4px solid ${p.color}` } },
    el('div', { class: 'card-title' }, day.title),
    el('div', { class: 'card-sub' }, `${p.name} · Settimana ${weekNum}`)
  ));

  if (day.rest) {
    root.appendChild(el('div', { class: 'empty' },
      el('div', { class: 'icon' }, '🛌'),
      el('div', {}, 'Giorno di riposo'),
      el('div', { class: 'small muted' }, 'Recupera e idratati bene.')
    ));
    return root;
  }

  const exGrid = el('div', { class: 'grid-cards' });
  day.exercises.forEach((ex, i) => {
    const card = el('div', { class: 'card' });
    if (ex.supersetGroup) {
      card.style.borderLeft = `4px solid ${supersetColor(ex.supersetGroup)}`;
    } else if (ex.color) {
      card.style.borderLeft = `4px solid ${ex.color}`;
    }
    card.appendChild(el('div', { class: 'card-title' }, `${i + 1}. ${ex.name}`));
    const meta = el('div', { class: 'row wrap', style: { marginTop: '4px', gap: '6px' } });
    meta.appendChild(el('span', { class: 'chip' }, `${ex.sets} serie`));
    meta.appendChild(el('span', { class: 'chip' }, ex.reps || '—'));
    if (ex.rest) meta.appendChild(el('span', { class: 'chip' }, `🕐 ${ex.rest}s`));
    if (ex.supersetGroup) {
      const ss = el('span', { class: 'chip mwp-ss-chip' }, `Superset ${ex.supersetGroup}`);
      ss.style.setProperty('--sc', supersetColor(ex.supersetGroup));
      meta.appendChild(ss);
    }
    if (ex.morning) meta.appendChild(el('span', { class: 'chip warning' }, '🌅 mattino'));
    card.appendChild(meta);
    if (ex.pattern) {
      const pat = el('div', { style: { marginTop: '6px' } });
      ex.pattern.forEach(t => pat.appendChild(el('span', { class: `pattern-tag ${t}` }, t)));
      card.appendChild(pat);
    }
    if (ex.notes) card.appendChild(el('div', { class: 'ex-notes' }, ex.notes));
    if (ex.instructions) {
      card.appendChild(el('details', { class: 'mwp-howto', style: { marginTop: '8px' } },
        el('summary', {}, 'Come eseguirlo'),
        el('div', { class: 'mwp-howto-body' }, ex.instructions)
      ));
    }
    if (ex.superset) {
      const ss = el('div', { class: 'small muted', style: { marginTop: '4px' } },
        '🔁 ' + ex.superset.map(s => s.name).join(' → '));
      card.appendChild(ss);
    }
    exGrid.appendChild(card);
  });
  root.appendChild(exGrid);

  root.appendChild(el('a', {
    class: 'btn primary full big',
    href: `#/workout/${programId}/${weekNum}/${dayNum}`,
    style: { marginTop: '16px' }
  }, 'Inizia'));

  return root;
}

// ===== Colori e utility condivise =====
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CHEV_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

const COLORS = ['#1DB954', '#3498db', '#9b59b6', '#e74c3c', '#f39c12', '#1abc9c', '#e84393', '#95a5a6'];
const DAY_COLORS = ['#3498db', '#e67e22', '#9b59b6', '#1abc9c', '#e84393', '#f1c40f', '#2ecc71'];
const SUPERSET_COLORS = ['#9b59b6', '#e67e22', '#1abc9c', '#e84393', '#3498db', '#f1c40f'];
const REST_PRESETS = [0, 30, 60, 90, 120, 180];
const SET_TYPES = [
  { id: 'normal', code: 'N', pattern: 'W', label: 'Normale', desc: 'Serie allenante standard' },
  { id: 'warmup', code: 'WU', pattern: 'WU', label: 'Warm Up', desc: 'Riscaldamento' },
  { id: 'drop', code: 'DROP', pattern: 'DROP', label: 'Drop Set', desc: 'Serie a scalare senza recupero' }
];

export const dayColor = n => DAY_COLORS[(Math.max(1, n) - 1) % DAY_COLORS.length];
function supersetColor(n) { return SUPERSET_COLORS[(Math.max(1, n) - 1) % SUPERSET_COLORS.length]; }

function xBtn(label, onClick) {
  const b = el('button', { type: 'button', class: 'ed-x', 'aria-label': label, onclick: onClick });
  b.innerHTML = X_ICON;
  return b;
}
function field(label, input) {
  return el('label', { class: 'ed-field' }, el('span', { class: 'ed-label' }, label), input);
}
function edSwitch(label, checked, onChange) {
  const row = el('label', { class: 'ed-switch' });
  const c = el('input', { type: 'checkbox', class: 'opt-switch-input' });
  c.checked = !!checked;
  c.onchange = () => onChange(c.checked);
  row.append(el('span', {}, label), c, el('span', { class: 'opt-switch', 'aria-hidden': 'true' }));
  return row;
}

// ===== Normalizzazione esercizi tra formato compatto Allen.AI e serie dettagliate My Workout Plan =====
function exerciseToDraft(ex) {
  const isTimed = !!(ex.timed || ex.tracking === 'duration' || ex.tracking === 'distance');
  let setItems;
  if (Array.isArray(ex.setItems) && ex.setItems.length) {
    setItems = ex.setItems.map(s => ({
      type: s.type || 'normal',
      reps: s.reps != null ? String(s.reps) : (isTimed ? String(ex.timed || 45) : '10'),
      weight: s.weight != null ? String(s.weight) : ''
    }));
  } else {
    const count = Math.max(1, ex.sets || (Array.isArray(ex.setReps) ? ex.setReps.length : 3));
    setItems = Array.from({ length: count }, (_, i) => {
      const pTag = Array.isArray(ex.pattern) ? ex.pattern[i] : null;
      const type = pTag === 'WU' ? 'warmup' : (pTag === 'DROP' ? 'drop' : 'normal');
      let repVal;
      if (isTimed) {
        const raw = Array.isArray(ex.setReps) && ex.setReps[i] ? String(ex.setReps[i]).replace(/s$/i, '') : String(ex.timed || 45);
        repVal = raw || '45';
      } else {
        repVal = Array.isArray(ex.setReps) && ex.setReps[i] ? String(ex.setReps[i]) : String(ex.reps || '10');
      }
      const wVal = Array.isArray(ex.setWeights) && ex.setWeights[i] != null ? String(ex.setWeights[i]) : '';
      return { type, reps: repVal, weight: wVal };
    });
  }

  return {
    name: ex.name || '',
    tracking: isTimed ? 'duration' : (ex.tracking || 'weight'),
    bodyPart: ex.bodyPart || '',
    equipment: ex.equipment || '',
    muscles: Array.isArray(ex.muscles) ? ex.muscles.map(m => ({ name: m.name, score: m.score ?? 8 })) : [],
    color: ex.color || COLORS[0],
    rest: ex.rest != null ? ex.rest : 60,
    notes: ex.notes || '',
    instructions: ex.instructions || '',
    supersetGroup: ex.supersetGroup || null,
    setItems
  };
}

function draftToExercise(d) {
  const isTimed = d.tracking === 'duration' || d.tracking === 'distance';
  const items = (d.setItems && d.setItems.length)
    ? d.setItems
    : [{ type: 'normal', reps: isTimed ? '45' : '10', weight: '' }];

  const setReps = items.map(s => {
    const v = String(s.reps || '').trim();
    if (isTimed) return (v || '45').replace(/s$/i, '') + 's';
    return v || '10';
  });
  const allSame = setReps.every(r => r === setReps[0]);
  const repsSummary = allSame ? setReps[0] : setReps.join('-');

  const hasSpecialType = items.some(s => s.type && s.type !== 'normal');
  const pattern = hasSpecialType
    ? items.map(s => (SET_TYPES.find(t => t.id === s.type) || SET_TYPES[0]).pattern)
    : undefined;

  const hasWeights = !isTimed && items.some(s => String(s.weight || '').trim() !== '');
  const setWeights = hasWeights ? items.map(s => String(s.weight || '').trim()) : undefined;

  const firstSec = isTimed ? (parseInt(String(items[0].reps || '45'), 10) || 45) : 0;

  const out = {
    name: d.name.trim(),
    sets: items.length,
    reps: repsSummary,
    rest: Math.max(0, parseInt(d.rest, 10) || 0),
    tracking: d.tracking || 'weight',
    color: d.color || COLORS[0],
    setItems: items.map(s => ({
      type: s.type || 'normal',
      reps: String(s.reps || '').trim() || (isTimed ? '45' : '10'),
      weight: isTimed ? '' : String(s.weight || '').trim()
    }))
  };

  if (isTimed) out.timed = firstSec;
  if (!allSame || isTimed) out.setReps = setReps;
  if (pattern) out.pattern = pattern;
  if (setWeights) out.setWeights = setWeights;
  if (d.bodyPart) out.bodyPart = d.bodyPart;
  if (d.equipment) out.equipment = d.equipment;
  if (d.muscles && d.muscles.length) out.muscles = d.muscles.map(m => ({ name: m.name, score: m.score }));
  if (d.notes && d.notes.trim()) out.notes = d.notes.trim();
  if (d.supersetGroup) out.supersetGroup = d.supersetGroup;
  return out;
}

// ===== Editor scheda custom (stile My Workout Plan + Koda) =====
function openProgramEditor(programId) {
  const existing = programId ? customPrograms.get(programId) : null;
  const planCount = customPrograms.list().length + 1;
  const draft = existing
    ? JSON.parse(JSON.stringify(existing))
    : {
        id: 'custom-' + uid(),
        custom: true,
        name: `Scheda #${planCount}`,
        description: '',
        color: COLORS[0],
        weeks: [{ number: 1, title: 'Settimana 1', days: [{ number: 1, title: 'Giorno 1', exercises: [] }] }]
      };

  const openWeeks = new Set([0]);
  const openDays = new Set(['0:0']);
  let editTarget = null; // null | { wi, di, mode: 'superset' | 'reorder' }
  const ssSelection = new Set();

  const body = el('div', { class: 'ed pb-editor' });

  // 1. Card nome scheda (100% verticale e pulita)
  const headCard = el('div', { class: 'pb-head' });
  const colorDot = el('button', {
    type: 'button',
    class: 'pb-color-dot',
    'aria-label': 'Colore scheda',
    style: { background: draft.color },
    onclick: () => openPlanSettings()
  });
  const nm = el('input', {
    class: 'pb-plan-name',
    placeholder: `Scheda #${planCount}`,
    'aria-label': 'Nome scheda'
  });
  nm.value = draft.name;
  nm.oninput = () => { draft.name = nm.value; };
  const optsBtn = el('button', {
    type: 'button',
    class: 'icon-btn pb-more-btn',
    'aria-label': 'Opzioni scheda',
    onclick: () => openPlanSettings()
  }, '⋯');

  headCard.appendChild(el('div', { class: 'pb-plan-row' }, colorDot, nm, optsBtn));
  body.appendChild(headCard);

  function openPlanSettings() {
    const sb = el('div', { class: 'ed' });
    const descI = el('input', { class: 'input', placeholder: 'Breve descrizione (opzionale)' });
    descI.value = draft.description || '';
    descI.oninput = () => { draft.description = descI.value; };
    const sw = el('div', { class: 'ed-swatches', role: 'radiogroup', 'aria-label': 'Colore' });
    const paint = () => sw.querySelectorAll('button').forEach(b =>
      b.setAttribute('aria-checked', String(b.dataset.c.toLowerCase() === String(draft.color).toLowerCase()))
    );
    const palette = COLORS.includes(draft.color) ? COLORS : [...COLORS, draft.color];
    palette.forEach(c => {
      sw.appendChild(el('button', {
        type: 'button', role: 'radio', 'data-c': c, 'aria-label': c,
        style: { background: c },
        onclick: () => { draft.color = c; colorDot.style.background = c; paint(); }
      }));
    });
    paint();
    sb.appendChild(el('div', { class: 'ed-group' },
      field('Descrizione', descI),
      el('div', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Colore'), sw)
    ));
    modal({
      title: 'Opzioni scheda',
      body: sb,
      actions: [{ label: 'Fatto', class: 'primary' }]
    });
  }

  function clearEditMode() {
    editTarget = null;
    ssSelection.clear();
  }

  function openWeekMenu(wk, wi) {
    const mb = el('div', { class: 'pb-menu' });
    let mRef = null;
    const item = (label, onClick, danger = false) => el('button', {
      type: 'button',
      class: 'pb-menu-item' + (danger ? ' danger' : ''),
      onclick: () => { if (mRef) mRef.close(); onClick(); }
    }, label);

    mb.appendChild(item('Rinomina settimana', () => {
      const inp = el('input', { class: 'input', value: wk.title || `Settimana ${wk.number}`, placeholder: `Settimana ${wk.number}` });
      modal({
        title: 'Rinomina settimana',
        body: el('label', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Titolo settimana'), inp),
        actions: [
          { label: 'Annulla', class: 'ghost' },
          {
            label: 'Salva', class: 'primary',
            onClick: () => {
              wk.title = inp.value.trim() || `Settimana ${wk.number}`;
              renderWorkspace();
            }
          }
        ]
      });
    }));

    mb.appendChild(item('Duplica settimana', () => {
      const n = draft.weeks.length + 1;
      const copy = JSON.parse(JSON.stringify(wk));
      copy.number = n;
      copy.title = `Settimana ${n}`;
      copy.days.forEach((day, i) => { day.number = i + 1; });
      draft.weeks.push(copy);
      const newWi = draft.weeks.length - 1;
      openWeeks.clear();
      openWeeks.add(newWi);
      openDays.add(`${newWi}:0`);
      clearEditMode();
      toast(`Settimana ${n} creata`, 'success');
      renderWorkspace();
    }));

    if (draft.weeks.length > 1) {
      mb.appendChild(item('Elimina settimana', () => {
        draft.weeks.splice(wi, 1);
        draft.weeks.forEach((x, i) => { x.number = i + 1; });
        openWeeks.clear();
        openWeeks.add(Math.max(0, wi - 1));
        openDays.clear();
        openDays.add(`${Math.max(0, wi - 1)}:0`);
        clearEditMode();
        renderWorkspace();
      }, true));
    }

    mRef = modal({
      title: wk.title || `Settimana ${wk.number}`,
      body: mb,
      actions: [{ label: 'Chiudi', class: 'ghost' }]
    });
  }

  function openDayMenu(w, wi, d, di) {
    const mb = el('div', { class: 'pb-menu' });
    let mRef = null;
    const isTarget = mode => editTarget && editTarget.wi === wi && editTarget.di === di && editTarget.mode === mode;
    const item = (label, onClick, danger = false) => el('button', {
      type: 'button',
      class: 'pb-menu-item' + (danger ? ' danger' : ''),
      onclick: () => { if (mRef) mRef.close(); onClick(); }
    }, label);

    if (!d.rest && d.exercises.length >= 2) {
      mb.appendChild(item(isTarget('superset') ? 'Esci da Superset' : 'Superset', () => {
        editTarget = isTarget('superset') ? null : { wi, di, mode: 'superset' };
        ssSelection.clear();
        openDays.add(`${wi}:${di}`);
        renderWorkspace();
      }));
      mb.appendChild(item(isTarget('reorder') ? 'Esci da Riordina' : 'Riordina esercizi', () => {
        editTarget = isTarget('reorder') ? null : { wi, di, mode: 'reorder' };
        ssSelection.clear();
        openDays.add(`${wi}:${di}`);
        renderWorkspace();
      }));
    }
    mb.appendChild(item('Duplica giorno', () => {
      const copy = JSON.parse(JSON.stringify(d));
      copy.number = w.days.length + 1;
      copy.title = `${d.title || `Giorno ${d.number}`} (copia)`;
      w.days.push(copy);
      openDays.add(`${wi}:${w.days.length - 1}`);
      clearEditMode();
      toast('Giorno duplicato');
      renderWorkspace();
    }));
    if (w.days.length > 1) {
      mb.appendChild(item('Elimina giorno', () => {
        w.days.splice(di, 1);
        w.days.forEach((x, i) => { x.number = i + 1; });
        openDays.delete(`${wi}:${di}`);
        openDays.add(`${wi}:${Math.max(0, di - 1)}`);
        clearEditMode();
        renderWorkspace();
      }, true));
    }
    mRef = modal({
      title: d.title || `Giorno ${d.number}`,
      body: mb,
      actions: [{ label: 'Chiudi', class: 'ghost' }]
    });
  }

  // 2. Lista verticale Settimane → Giorni → Esercizi
  const workspace = el('div', { class: 'pb-workspace' });
  body.appendChild(workspace);

  function renderWorkspace() {
    workspace.innerHTML = '';

    draft.weeks.forEach((wk, wi) => {
      const isWeekOpen = openWeeks.has(wi);
      const totalEx = wk.days.reduce((acc, day) => acc + (day.rest ? 0 : (day.exercises?.length || 0)), 0);
      const weekCard = el('div', { class: 'pb-week-card' + (isWeekOpen ? ' open' : '') });

      const wkChev = el('span', { class: 'pb-chev' + (isWeekOpen ? ' open' : ''), 'aria-hidden': 'true' });
      wkChev.innerHTML = CHEV_ICON;

      const wkMeta = `${wk.days.length} ${wk.days.length === 1 ? 'giorno' : 'giorni'}` +
        (totalEx ? ` · ${totalEx} ${totalEx === 1 ? 'esercizio' : 'esercizi'}` : '');

      const wkHead = el('div', {
        class: 'pb-week-head',
        onclick: () => {
          if (openWeeks.has(wi)) openWeeks.delete(wi);
          else openWeeks.add(wi);
          renderWorkspace();
        }
      },
        el('div', { class: 'pb-week-lead' },
          el('div', { class: 'pb-week-title' }, wk.title || `Settimana ${wk.number}`),
          el('div', { class: 'pb-week-sub' }, wkMeta)
        ),
        el('button', {
          type: 'button',
          class: 'icon-btn pb-more-btn',
          'aria-label': 'Opzioni settimana',
          onclick: e => { e.stopPropagation(); openWeekMenu(wk, wi); }
        }, '⋯'),
        wkChev
      );
      weekCard.appendChild(wkHead);

      if (isWeekOpen) {
        const wkBody = el('div', { class: 'pb-week-body' });

        wk.days.forEach((d, di) => {
          const dayKey = `${wi}:${di}`;
          const isDayOpen = openDays.has(dayKey);
          const editMode = (editTarget && editTarget.wi === wi && editTarget.di === di) ? editTarget.mode : null;

          const dayCard = el('div', { class: 'pb-day-card' + (isDayOpen ? ' open' : '') + (d.rest ? ' rest' : '') });
          dayCard.style.setProperty('--dc', dayColor(d.number));

          const dayChev = el('span', { class: 'pb-chev' + (isDayOpen ? ' open' : ''), 'aria-hidden': 'true' });
          dayChev.innerHTML = CHEV_ICON;

          const daySubTxt = d.rest
            ? 'Riposo'
            : (d.exercises.length ? `${d.exercises.length} ${d.exercises.length === 1 ? 'esercizio' : 'esercizi'}` : 'Vuoto');

          const dayHead = el('div', {
            class: 'pb-day-head',
            onclick: () => {
              if (openDays.has(dayKey)) openDays.delete(dayKey);
              else openDays.add(dayKey);
              renderWorkspace();
            }
          });
          dayHead.appendChild(el('span', { class: 'pb-day-dot' }));

          if (isDayOpen) {
            const dt = el('input', {
              class: 'pb-day-title',
              placeholder: `Giorno ${d.number}`,
              'aria-label': 'Titolo giorno',
              onclick: e => e.stopPropagation()
            });
            dt.value = d.title || '';
            dt.oninput = () => { d.title = dt.value; };
            dayHead.appendChild(dt);

            dayHead.appendChild(el('button', {
              type: 'button',
              class: 'pb-rest-toggle' + (d.rest ? ' on' : ''),
              'aria-pressed': String(!!d.rest),
              onclick: e => {
                e.stopPropagation();
                d.rest = !d.rest;
                if (d.rest) { d.exercises = []; clearEditMode(); }
                renderWorkspace();
              }
            }, 'Riposo'));
          } else {
            dayHead.appendChild(el('div', { class: 'pb-day-collapsed-lead' },
              el('span', { class: 'pb-day-collapsed-title' }, d.title || `Giorno ${d.number}`),
              el('span', { class: 'pb-day-collapsed-sub' }, daySubTxt)
            ));
          }

          dayHead.appendChild(el('button', {
            type: 'button',
            class: 'icon-btn pb-more-btn',
            'aria-label': 'Opzioni giorno',
            onclick: e => { e.stopPropagation(); openDayMenu(wk, wi, d, di); }
          }, '⋯'));
          dayHead.appendChild(dayChev);
          dayCard.appendChild(dayHead);

          if (isDayOpen) {
            const dayBody = el('div', { class: 'pb-day-body' });

            if (d.rest) {
              dayBody.appendChild(el('div', { class: 'pb-empty-inline' },
                el('div', { class: 'pb-empty-title' }, 'Giorno di riposo'),
                el('div', { class: 'pb-empty-sub' }, 'Disattiva Riposo per aggiungere esercizi.')
              ));
            } else {
              if (editMode === 'superset') {
                const ssBar = el('div', { class: 'mwp-ss-banner' });
                ssBar.appendChild(el('div', { class: 'mwp-ss-hint' }, 'Tocca gli esercizi per collegarli in superset'));
                const ssActs = el('div', { class: 'row', style: { gap: '8px' } });
                if (ssSelection.size >= 2) {
                  ssActs.appendChild(el('button', {
                    type: 'button',
                    class: 'btn small primary',
                    onclick: () => {
                      const used = new Set(d.exercises.map(e => e.supersetGroup).filter(Boolean));
                      let nextGroup = 1;
                      while (used.has(nextGroup)) nextGroup++;
                      ssSelection.forEach(idx => {
                        if (d.exercises[idx]) d.exercises[idx].supersetGroup = nextGroup;
                      });
                      ssSelection.clear();
                      toast(`Superset ${nextGroup} creato`, 'success');
                      renderWorkspace();
                    }
                  }, `Collega (${ssSelection.size})`));
                }
                if (ssSelection.size >= 1 && [...ssSelection].some(idx => d.exercises[idx]?.supersetGroup)) {
                  ssActs.appendChild(el('button', {
                    type: 'button',
                    class: 'btn small ghost',
                    onclick: () => {
                      ssSelection.forEach(idx => {
                        if (d.exercises[idx]) delete d.exercises[idx].supersetGroup;
                      });
                      normalizeSupersetGroups(d.exercises);
                      ssSelection.clear();
                      toast('Superset rimosso');
                      renderWorkspace();
                    }
                  }, 'Sciogli'));
                }
                ssActs.appendChild(el('button', {
                  type: 'button',
                  class: 'btn small ghost',
                  onclick: () => { clearEditMode(); renderWorkspace(); }
                }, 'Fatto'));
                ssBar.appendChild(ssActs);
                dayBody.appendChild(ssBar);
              } else if (editMode === 'reorder') {
                dayBody.appendChild(el('div', { class: 'mwp-ss-banner pb-reorder-bar' },
                  el('div', { class: 'mwp-ss-hint' }, 'Riordina o rimuovi gli esercizi'),
                  el('button', {
                    type: 'button',
                    class: 'btn small primary',
                    onclick: () => { clearEditMode(); renderWorkspace(); }
                  }, 'Fatto')
                ));
              }

              if (d.exercises.length) {
                const list = el('div', { class: 'pb-ex-list' });
                d.exercises.forEach((ex, ei) => {
                  list.appendChild(renderExerciseTile(ex, ei, d.exercises.length, {
                    editMode,
                    selected: editMode === 'superset' && ssSelection.has(ei),
                    onTap: () => {
                      if (editMode === 'superset') {
                        if (ssSelection.has(ei)) ssSelection.delete(ei);
                        else ssSelection.add(ei);
                        renderWorkspace();
                        return;
                      }
                      if (editMode === 'reorder') return;
                      openExerciseEditor({
                        exercise: ex,
                        isNew: false,
                        onSave: updated => {
                          d.exercises[ei] = updated;
                          renderWorkspace();
                        },
                        onDelete: () => {
                          d.exercises.splice(ei, 1);
                          normalizeSupersetGroups(d.exercises);
                          renderWorkspace();
                        }
                      });
                    },
                    onMoveUp: () => {
                      if (ei === 0) return;
                      const [item] = d.exercises.splice(ei, 1);
                      d.exercises.splice(ei - 1, 0, item);
                      renderWorkspace();
                    },
                    onMoveDown: () => {
                      if (ei >= d.exercises.length - 1) return;
                      const [item] = d.exercises.splice(ei, 1);
                      d.exercises.splice(ei + 1, 0, item);
                      renderWorkspace();
                    },
                    onRemove: () => {
                      d.exercises.splice(ei, 1);
                      normalizeSupersetGroups(d.exercises);
                      renderWorkspace();
                    }
                  }));
                });
                dayBody.appendChild(list);
              } else {
                dayBody.appendChild(el('div', { class: 'pb-empty-inline' },
                  el('div', { class: 'pb-empty-sub' }, 'Nessun esercizio in questo giorno')
                ));
              }

              if (!editMode) {
                dayBody.appendChild(el('button', {
                  type: 'button',
                  class: 'ed-add small pb-add-ex',
                  onclick: () => openExerciseEditor({
                    exercise: { sets: 3, reps: '10', rest: 60 },
                    isNew: true,
                    onSave: ex => { d.exercises.push(ex); renderWorkspace(); }
                  })
                }, 'Aggiungi esercizio'));
              }
            }

            dayCard.appendChild(dayBody);
          }

          wkBody.appendChild(dayCard);
        });

        wkBody.appendChild(el('button', {
          type: 'button',
          class: 'pb-add-day-btn',
          onclick: () => {
            const n = wk.days.length + 1;
            wk.days.push({ number: n, title: `Giorno ${n}`, exercises: [] });
            openDays.add(`${wi}:${wk.days.length - 1}`);
            clearEditMode();
            renderWorkspace();
          }
        }, 'Aggiungi giorno'));

        weekCard.appendChild(wkBody);
      }

      workspace.appendChild(weekCard);
    });

    workspace.appendChild(el('button', {
      type: 'button',
      class: 'ed-add big pb-add-week-btn',
      onclick: () => {
        const lastWk = draft.weeks[draft.weeks.length - 1];
        const n = draft.weeks.length + 1;
        const baseDays = lastWk.days.map((day, i) => ({
          ...JSON.parse(JSON.stringify(day)),
          number: i + 1
        }));
        draft.weeks.push({ number: n, title: `Settimana ${n}`, days: baseDays });
        const newWi = draft.weeks.length - 1;
        openWeeks.clear();
        openWeeks.add(newWi);
        openDays.add(`${newWi}:0`);
        clearEditMode();
        toast(`Settimana ${n} creata`, 'success');
        renderWorkspace();
      }
    }, 'Aggiungi settimana'));
  }

  renderWorkspace();

  let saved = false;
  modal({
    title: existing ? 'Modifica scheda' : 'Nuova scheda',
    body,
    className: 'editor-full',
    onAfterClose: () => {
      if (!saved) return;
      if (location.hash === '#/schede') window.dispatchEvent(new Event('allen-refresh'));
      else location.hash = '#/schede';
    },
    actions: [
      { label: 'Annulla', class: 'ghost' },
      {
        label: 'Salva',
        class: 'primary',
        onClick: () => {
          if (!draft.name.trim()) {
            toast('Nome obbligatorio', 'error');
            nm.focus();
            return false;
          }
          draft.weeks.forEach((wk, wi) => {
            wk.number = wi + 1;
            wk.days.forEach((day, di) => {
              day.number = di + 1;
              day.exercises = (day.exercises || []).filter(ex => ex.name && ex.name.trim());
              normalizeSupersetGroups(day.exercises);
            });
          });
          customPrograms.save(draft);
          toast('Scheda salvata', 'success');
          saved = true;
        }
      }
    ]
  });
}

function normalizeSupersetGroups(exercises) {
  const counts = {};
  exercises.forEach(e => {
    if (e.supersetGroup) counts[e.supersetGroup] = (counts[e.supersetGroup] || 0) + 1;
  });
  const remap = {};
  let next = 1;
  exercises.forEach(e => {
    if (!e.supersetGroup) return;
    if (counts[e.supersetGroup] < 2) {
      delete e.supersetGroup;
    } else {
      if (!remap[e.supersetGroup]) remap[e.supersetGroup] = next++;
      e.supersetGroup = remap[e.supersetGroup];
    }
  });
}

function summarizeExerciseMeta(ex) {
  const isTimed = !!(ex.timed || ex.tracking === 'duration' || ex.tracking === 'distance');
  const items = Array.isArray(ex.setItems) && ex.setItems.length ? ex.setItems : null;
  let setsTxt = '';
  if (items) {
    const allNormal = items.every(s => !s.type || s.type === 'normal');
    const sameReps = items.every(s => String(s.reps) === String(items[0].reps));
    const sameWeight = items.every(s => String(s.weight || '') === String(items[0].weight || ''));
    if (allNormal && sameReps && sameWeight) {
      const r = isTimed ? `${String(items[0].reps).replace(/s$/i, '')}s` : items[0].reps;
      const w = !isTimed && items[0].weight ? ` · ${items[0].weight} kg` : '';
      setsTxt = `${items.length} × ${r}${w}`;
    } else {
      setsTxt = items.map(s => {
        const pre = s.type === 'warmup' ? 'WU ' : (s.type === 'drop' ? 'D ' : '');
        const r = isTimed ? `${String(s.reps).replace(/s$/i, '')}s` : s.reps;
        return pre + (!isTimed && s.weight ? `${s.weight}kg×${r}` : r);
      }).join(' · ');
    }
  } else {
    setsTxt = `${ex.sets || 3} × ${ex.reps || '10'}`;
  }
  const restTxt = ex.rest ? `Recupero ${ex.rest}s` : 'Recupero Off';
  return `${setsTxt}  ·  ${restTxt}`;
}

function renderExerciseTile(ex, idx, total, { editMode, selected, onTap, onMoveUp, onMoveDown, onRemove }) {
  const tile = el('div', {
    class: 'pb-ex-row' + (selected ? ' selected' : '') + (editMode === 'superset' ? ' selectable' : ''),
    onclick: onTap
  });
  const accentColor = ex.supersetGroup ? supersetColor(ex.supersetGroup) : (ex.color || COLORS[0]);
  tile.style.setProperty('--ec', accentColor);

  if (editMode === 'superset') {
    tile.appendChild(el('span', { class: 'mwp-check' + (selected ? ' on' : '') }, selected ? '✓' : ''));
  }

  const main = el('div', { class: 'pb-ex-main' });
  const titleLine = el('div', { class: 'pb-ex-title-line' },
    el('span', { class: 'pb-ex-name' }, ex.name || 'Senza nome')
  );
  if (ex.supersetGroup) {
    const ss = el('span', { class: 'mwp-ss-chip' }, `Superset ${ex.supersetGroup}`);
    ss.style.setProperty('--sc', supersetColor(ex.supersetGroup));
    titleLine.appendChild(ss);
  }
  main.appendChild(titleLine);
  main.appendChild(el('div', { class: 'pb-ex-sub' }, summarizeExerciseMeta(ex)));
  if (ex.notes) {
    main.appendChild(el('div', { class: 'pb-ex-note' }, ex.notes));
  }
  tile.appendChild(main);

  if (editMode === 'reorder') {
    const ctrls = el('div', { class: 'mwp-reorder-ctrls' });
    ctrls.appendChild(el('button', {
      type: 'button', class: 'mwp-ord-btn', disabled: idx === 0, 'aria-label': 'Sposta su',
      onclick: e => { e.stopPropagation(); onMoveUp(); }
    }, '↑'));
    ctrls.appendChild(el('button', {
      type: 'button', class: 'mwp-ord-btn', disabled: idx === total - 1, 'aria-label': 'Sposta giù',
      onclick: e => { e.stopPropagation(); onMoveDown(); }
    }, '↓'));
    ctrls.appendChild(xBtn('Elimina esercizio', e => { e.stopPropagation(); onRemove(); }));
    tile.appendChild(ctrls);
  } else if (!editMode) {
    const chev = el('span', { class: 'mwp-chev', 'aria-hidden': 'true' });
    chev.innerHTML = CHEV_ICON;
    tile.appendChild(chev);
  }
  return tile;
}

// ===== Dettagli Esercizio (creazione manuale diretta: Nome → Serie → Recupero subito in alto) =====
export function openExerciseEditor({ exercise, isNew, onSave, onDelete, onParentClose }) {
  const draft = exerciseToDraft(exercise || {});
  const body = el('div', { class: 'ed' });

  // 1. Nome esercizio subito in alto
  const nameInput = el('input', { class: 'input mwp-ex-name-input', placeholder: 'Nome esercizio...', autocomplete: 'off' });
  nameInput.value = draft.name;
  nameInput.oninput = () => { draft.name = nameInput.value; };
  body.appendChild(nameInput);

  // 2. Modalità tracciamento + Serie individuali + Recupero subito accessibili
  const setsGroup = el('div', { class: 'ed-group' });
  const trackSeg = el('div', { class: 'ed-seg ed-seg-2', role: 'tablist', 'aria-label': 'Tipo tracciamento' });
  const trackBtns = [];
  const setsListWrap = el('div', { class: 'mwp-sets-wrap' });

  const setTrackMode = next => {
    if ((draft.tracking === 'duration') === (next === 'duration')) return;
    draft.tracking = next;
    draft.setItems.forEach(s => {
      if (next === 'duration') {
        s.weight = '';
        if (!s.reps || /[^0-9]/.test(s.reps) || parseInt(s.reps, 10) < 15) s.reps = '45';
      } else {
        if (!s.reps || parseInt(s.reps, 10) >= 30) s.reps = '10';
      }
    });
    trackBtns.forEach(([k, btn]) => btn.setAttribute('aria-pressed', String((draft.tracking === 'duration') === (k === 'duration'))));
    renderSets();
  };

  [['weight', 'Pesi / Corpo libero'], ['duration', 'Tempo / Distanza']].forEach(([k, lbl]) => {
    const b = el('button', {
      type: 'button',
      role: 'tab',
      'aria-pressed': String((draft.tracking === 'duration') === (k === 'duration')),
      onclick: () => setTrackMode(k)
    }, lbl);
    trackBtns.push([k, b]);
    trackSeg.appendChild(b);
  });
  setsGroup.appendChild(trackSeg);
  setsGroup.appendChild(setsListWrap);

  function renderSets() {
    setsListWrap.innerHTML = '';
    const isTimed = draft.tracking === 'duration' || draft.tracking === 'distance';

    const hdr = el('div', { class: 'mwp-set-row head' + (isTimed ? ' timed' : '') },
      el('span', {}, '#'),
      el('span', {}, 'Tipo'),
      isTimed ? null : el('span', { class: 'center' }, 'kg'),
      el('span', { class: 'center' }, isTimed ? 'Secondi' : 'Reps'),
      el('span', {})
    );
    setsListWrap.appendChild(hdr);

    draft.setItems.forEach((s, si) => {
      const row = el('div', { class: 'mwp-set-row' + (isTimed ? ' timed' : '') });
      row.appendChild(el('span', { class: 'mwp-set-num' }, String(si + 1)));

      const tDef = SET_TYPES.find(t => t.id === s.type) || SET_TYPES[0];
      const typeBtn = el('button', {
        type: 'button',
        class: 'mwp-type-btn ' + tDef.id,
        title: `${tDef.label}: ${tDef.desc}`,
        onclick: () => {
          const nextIdx = (SET_TYPES.findIndex(t => t.id === s.type) + 1) % SET_TYPES.length;
          s.type = SET_TYPES[nextIdx].id;
          renderSets();
        }
      }, tDef.code);
      row.appendChild(typeBtn);

      if (!isTimed) {
        const wInp = el('input', { class: 'input center', type: 'number', inputmode: 'decimal', step: '0.5', placeholder: '—' });
        wInp.value = s.weight || '';
        wInp.oninput = () => { s.weight = wInp.value; };
        row.appendChild(wInp);
      }

      const rInp = el('input', {
        class: 'input center',
        type: isTimed ? 'number' : 'text',
        inputmode: isTimed ? 'numeric' : 'text',
        placeholder: isTimed ? '45' : '10'
      });
      rInp.value = s.reps || '';
      rInp.oninput = () => { s.reps = rInp.value; };
      row.appendChild(rInp);

      if (draft.setItems.length > 1) {
        row.appendChild(xBtn('Elimina serie', () => {
          draft.setItems.splice(si, 1);
          renderSets();
        }));
      } else {
        row.appendChild(el('span', {}));
      }
      setsListWrap.appendChild(row);
    });

    setsListWrap.appendChild(el('div', { class: 'mwp-type-legend' }, 'Tocca N / WU / DROP per cambiare tipo serie'));
    setsListWrap.appendChild(el('button', {
      type: 'button',
      class: 'ed-add small',
      onclick: () => {
        const last = draft.setItems[draft.setItems.length - 1] || { type: 'normal', reps: isTimed ? '45' : '10', weight: '' };
        draft.setItems.push({ type: last.type === 'warmup' ? 'normal' : last.type, reps: last.reps, weight: last.weight });
        renderSets();
      }
    }, 'Aggiungi serie'));
  }
  renderSets();

  // Recupero tra le serie (griglia responsive anti-overflow)
  const restField = el('div', { class: 'ed-field' });
  const restInput = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', placeholder: '60' });
  restInput.value = draft.rest ? String(draft.rest) : '';
  const restBtns = [];
  const syncRestBtns = () => {
    const cur = parseInt(draft.rest, 10) || 0;
    restBtns.forEach(([val, b]) => b.setAttribute('aria-pressed', String(cur === val)));
  };
  restInput.oninput = () => {
    draft.rest = Math.max(0, parseInt(restInput.value, 10) || 0);
    syncRestBtns();
  };
  const restPresets = el('div', { class: 'ed-presets ed-presets-6' });
  REST_PRESETS.forEach(val => {
    const b = el('button', {
      type: 'button',
      class: 'ed-preset',
      onclick: () => {
        draft.rest = val;
        restInput.value = val ? String(val) : '';
        syncRestBtns();
      }
    }, val === 0 ? 'Off' : `${val}s`);
    restBtns.push([val, b]);
    restPresets.appendChild(b);
  });
  syncRestBtns();
  restField.append(
    el('span', { class: 'ed-label' }, 'Recupero tra le serie'),
    el('div', { class: 'ed-grams-row' }, restInput, restPresets)
  );
  setsGroup.appendChild(restField);
  body.appendChild(setsGroup);

  // 3. Dettagli opzionali (Colore, Note, Istruzioni)
  const metaGroup = el('div', { class: 'ed-group' });

  const swatches = el('div', { class: 'ed-swatches', role: 'radiogroup', 'aria-label': 'Colore esercizio' });
  const paintSwatches = () => swatches.querySelectorAll('button').forEach(b =>
    b.setAttribute('aria-checked', String(b.dataset.c.toLowerCase() === String(draft.color).toLowerCase()))
  );
  COLORS.forEach(c => {
    swatches.appendChild(el('button', {
      type: 'button', role: 'radio', 'data-c': c, 'aria-label': c,
      style: { background: c },
      onclick: () => { draft.color = c; paintSwatches(); }
    }));
  });
  paintSwatches();
  metaGroup.appendChild(el('div', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Colore esercizio'), swatches));

  const notesArea = el('textarea', { class: 'textarea', placeholder: 'Aggiungi note...' });
  notesArea.value = draft.notes;
  notesArea.oninput = () => { draft.notes = notesArea.value; };
  metaGroup.appendChild(field('Note', notesArea));

  if (draft.instructions) {
    metaGroup.appendChild(el('details', { class: 'mwp-howto' },
      el('summary', {}, 'Come eseguirlo'),
      el('div', { class: 'mwp-howto-body' }, draft.instructions)
    ));
  }
  body.appendChild(metaGroup);

  let savedFlag = false;
  let closeParent = false;
  let edModal = null;

  if (!isNew && onDelete) {
    body.appendChild(el('button', {
      type: 'button',
      class: 'btn danger full',
      onclick: async () => {
        if (await confirm({ title: 'Elimina esercizio', message: `Eliminare "${draft.name || 'questo esercizio'}" dalla routine?`, danger: true, confirmLabel: 'Elimina' })) {
          onDelete();
          if (edModal) edModal.close();
        }
      }
    }, 'Elimina'));
  }

  edModal = modal({
    title: 'Dettagli esercizio',
    body,
    className: 'editor-full',
    onAfterClose: () => {
      if (savedFlag && closeParent && onParentClose) onParentClose();
    },
    actions: [
      { label: 'Annulla', class: 'ghost' },
      {
        label: isNew ? 'Aggiungi' : 'Fatto',
        class: 'primary',
        onClick: () => {
          if (!draft.name.trim()) {
            toast('Nome obbligatorio', 'error');
            nameInput.focus();
            return false;
          }
          const built = draftToExercise(draft);
          const res = onSave(built);
          savedFlag = true;
          if (res === 'close-parent') closeParent = true;
        }
      }
    ]
  });
}
