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
  }, '+ Nuova scheda'));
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
      }, '✎ Modifica scheda'));
      customActions.appendChild(el('button', {
        class: 'btn danger full',
        onclick: async () => {
          if (await confirm({ title: 'Eliminare scheda?', message: `"${p.name}" verrà rimossa. Lo storico dei workout già fatti resta.`, danger: true, confirmLabel: 'Elimina' })) {
            customPrograms.delete(p.id);
            toast('Scheda eliminata');
            location.hash = '#/schede';
          }
        }
      }, '🗑 Elimina scheda'));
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
    const item = el('a', { class: 'list-item', href: `#/schede/${p.id}/${week.number}/${d.number}` });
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
  }, '↺ Imposta questa settimana come attuale'));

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
    card.appendChild(el('div', { class: 'card-title' }, `${i+1}. ${ex.name}`));
    const meta = el('div', { class: 'row wrap', style: { marginTop: '4px', gap: '6px' } });
    meta.appendChild(el('span', { class: 'chip' }, `${ex.sets} serie`));
    meta.appendChild(el('span', { class: 'chip' }, ex.reps));
    if (ex.rest) meta.appendChild(el('span', { class: 'chip' }, `🕐 ${ex.rest}s`));
    if (ex.morning) meta.appendChild(el('span', { class: 'chip warning' }, '🌅 mattino'));
    card.appendChild(meta);
    if (ex.pattern) {
      const pat = el('div', { style: { marginTop: '6px' } });
      ex.pattern.forEach(t => pat.appendChild(el('span', { class: `pattern-tag ${t}` }, t)));
      card.appendChild(pat);
    }
    if (ex.notes) card.appendChild(el('div', { class: 'ex-notes' }, ex.notes));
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
  }, '▶ Inizia allenamento'));

  return root;
}

// ===== Editor scheda custom =====
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const COLORS = ['#1DB954', '#3498db', '#9b59b6', '#e74c3c', '#f39c12', '#1abc9c', '#e84393', '#95a5a6'];
const xBtn = (label, onClick) => { const b = el('button', { type: 'button', class: 'ed-x', 'aria-label': label, onclick: onClick }); b.innerHTML = X_ICON; return b; };
function field(label, input) { return el('label', { class: 'ed-field' }, el('span', { class: 'ed-label' }, label), input); }
function edSwitch(label, checked, onChange) {
  const row = el('label', { class: 'ed-switch' });
  const c = el('input', { type: 'checkbox', class: 'opt-switch-input' });
  c.checked = !!checked; c.onchange = () => onChange(c.checked);
  row.append(el('span', {}, label), c, el('span', { class: 'opt-switch', 'aria-hidden': 'true' }));
  return row;
}

function openProgramEditor(programId) {
  const existing = programId ? customPrograms.get(programId) : null;
  const draft = existing
    ? JSON.parse(JSON.stringify(existing))
    : {
        id: 'custom-' + uid(),
        custom: true,
        name: '',
        description: '',
        color: COLORS[1],
        weeks: [{ number: 1, title: 'Settimana 1', days: [{ number: 1, title: 'Giorno 1', exercises: [] }] }]
      };

  const body = el('div', { class: 'ed' });

  // Dati della scheda
  const info = el('div', { class: 'ed-group' });
  const nm = el('input', { class: 'input', placeholder: 'Es. Push Pull Legs' });
  nm.value = draft.name; nm.oninput = () => { draft.name = nm.value; };
  const desc = el('input', { class: 'input', placeholder: 'Breve descrizione' });
  desc.value = draft.description; desc.oninput = () => { draft.description = desc.value; };
  info.append(field('Nome scheda', nm), field('Descrizione', desc));

  const swatches = el('div', { class: 'ed-swatches', role: 'radiogroup', 'aria-label': 'Colore' });
  const paint = () => swatches.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.c.toLowerCase() === String(draft.color).toLowerCase())));
  const palette = COLORS.includes(draft.color) ? COLORS : [...COLORS, draft.color];
  palette.forEach(c => {
    const b = el('button', { type: 'button', role: 'radio', 'data-c': c, 'aria-label': c, style: { background: c }, onclick: () => { draft.color = c; paint(); } });
    swatches.appendChild(b);
  });
  paint();
  info.appendChild(el('div', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Colore'), swatches));
  body.appendChild(info);

  const weeksWrap = el('div', { class: 'ed-weeks' });
  body.appendChild(weeksWrap);
  renderWeeksEditor(weeksWrap, draft);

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
      { label: 'Salva', class: 'primary', onClick: () => {
        if (!draft.name.trim()) { toast('Nome obbligatorio', 'error'); nm.focus(); return false; }
        // pulizia: rimuovi esercizi vuoti
        draft.weeks.forEach(w => w.days.forEach(d => {
          d.exercises = d.exercises.filter(ex => ex.name && ex.name.trim());
        }));
        customPrograms.save(draft);
        toast('Scheda salvata', 'success');
        saved = true;
      }}
    ]
  });
}

function renderWeeksEditor(wrap, draft) {
  wrap.innerHTML = '';
  wrap.appendChild(el('div', { class: 'section-title' }, 'Settimane'));
  draft.weeks.forEach((w, wi) => {
    const wCard = el('div', { class: 'ed-week' });
    const wt = el('input', { class: 'ed-title', placeholder: `Settimana ${w.number}`, 'aria-label': 'Titolo settimana' });
    wt.value = w.title || ''; wt.oninput = () => { w.title = wt.value; };
    wCard.appendChild(el('div', { class: 'ed-head' },
      el('span', { class: 'ed-num' }, String(w.number)), wt,
      xBtn('Elimina settimana', () => {
        if (draft.weeks.length === 1) { toast('Almeno una settimana', 'error'); return; }
        draft.weeks.splice(wi, 1);
        draft.weeks.forEach((x, i) => x.number = i + 1);
        renderWeeksEditor(wrap, draft);
      })));

    w.days.forEach((d, di) => {
      const dCard = el('div', { class: 'ed-day' + (d.rest ? ' rest' : '') });
      const dt = el('input', { class: 'ed-title small', placeholder: `Giorno ${d.number}`, 'aria-label': 'Titolo giorno' });
      dt.value = d.title || ''; dt.oninput = () => { d.title = dt.value; };
      dCard.appendChild(el('div', { class: 'ed-head' }, dt,
        edSwitch('Riposo', d.rest, v => { d.rest = v; if (v) d.exercises = []; renderWeeksEditor(wrap, draft); }),
        xBtn('Elimina giorno', () => {
          if (w.days.length === 1) { toast('Almeno un giorno', 'error'); return; }
          w.days.splice(di, 1);
          w.days.forEach((x, i) => x.number = i + 1);
          renderWeeksEditor(wrap, draft);
        })));

      if (!d.rest) {
        d.exercises.forEach((ex, ei) => {
          const exRow = el('div', { class: 'ed-ex' });
          const exName = el('input', { class: 'input', placeholder: 'Nome esercizio' });
          exName.value = ex.name || ''; exName.oninput = () => { ex.name = exName.value; };
          exRow.appendChild(el('div', { class: 'ed-ex-head' }, exName,
            xBtn('Elimina esercizio', () => { d.exercises.splice(ei, 1); renderWeeksEditor(wrap, draft); })));
          const setsI = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '1' });
          setsI.value = ex.sets || ''; setsI.oninput = () => { ex.sets = parseInt(setsI.value, 10) || 1; };
          const repsI = el('input', { class: 'input', placeholder: '8-10' });
          repsI.value = ex.reps || ''; repsI.oninput = () => { ex.reps = repsI.value; };
          const restI = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0' });
          restI.value = ex.rest || ''; restI.oninput = () => { ex.rest = parseInt(restI.value, 10) || 0; };
          exRow.appendChild(el('div', { class: 'ed-ex-meta' },
            field('Serie', setsI), field('Ripetizioni', repsI), field('Recupero (s)', restI)));
          dCard.appendChild(exRow);
        });
        dCard.appendChild(el('button', {
          type: 'button', class: 'ed-add',
          onclick: () => { d.exercises.push({ name: '', sets: 3, reps: '10', rest: 60 }); renderWeeksEditor(wrap, draft); }
        }, '+ Esercizio'));
      }
      wCard.appendChild(dCard);
    });

    wCard.appendChild(el('button', {
      type: 'button', class: 'ed-add',
      onclick: () => {
        const n = w.days.length + 1;
        w.days.push({ number: n, title: `Giorno ${n}`, exercises: [] });
        renderWeeksEditor(wrap, draft);
      }
    }, '+ Giorno'));
    wrap.appendChild(wCard);
  });

  wrap.appendChild(el('button', {
    type: 'button', class: 'ed-add big',
    onclick: () => {
      const n = draft.weeks.length + 1;
      draft.weeks.push({ number: n, title: `Settimana ${n}`, days: [{ number: 1, title: 'Giorno 1', exercises: [] }] });
      renderWeeksEditor(wrap, draft);
    }
  }, '+ Settimana'));
}
