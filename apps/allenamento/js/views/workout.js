import { el, clear, beep, beepSequence, vibrate, toast, modal, confirm,
  requestWakeLock, releaseWakeLock, fmtMMSS, fmtDuration, fmtDate } from '../utils.js';
import { getProgram, getDay } from '../data/exercises.js';
import { openExerciseEditor } from './schede.js';
import { activeWorkout, workouts, settings, progress, uid } from '../storage.js';

const SUPERSET_COLORS = ['#9b59b6', '#e67e22', '#1abc9c', '#e84393', '#3498db', '#f1c40f'];
const supersetColor = n => SUPERSET_COLORS[(Math.max(1, n) - 1) % SUPERSET_COLORS.length];

let state = null;        // workout corrente
let restTimer = null;    // intervallo countdown recupero a tutto schermo
let restRemaining = 0;
let restCallback = null;
let restPopHandler = null;
let elapsedTimer = null; // intervallo aggiornamento timer trascorso
let slideDir = null;     // animazione entrata dopo swipe ('left' | 'right')

// ===== Creazione/ripresa workout =====
function buildWorkout(programId, weekNum, dayNum) {
  const p = getProgram(programId);
  const day = getDay(programId, weekNum, dayNum);
  if (!p || !day) return null;
  return {
    id: uid(),
    programId, programName: p.name,
    week: weekNum, day: dayNum,
    dayTitle: day.title,
    startedAt: Date.now(),
    activeIdx: 0,
    exercises: day.exercises.map(ex => buildExerciseState(ex)),
    note: '',
    durationSec: 0
  };
}

function buildExerciseState(ex) {
  const superset = ex.superset || null;
  const setsCount = Math.max(1, ex.sets || (Array.isArray(ex.setItems) ? ex.setItems.length : 1));
  const pattern = Array.isArray(ex.pattern) ? ex.pattern.slice() : null;
  return {
    name: ex.name,
    ref: ex.name,
    notes: ex.notes || '',
    pattern,
    morning: !!ex.morning,
    superset,
    supersetGroup: ex.supersetGroup || null,
    timed: ex.timed || 0,
    rest: ex.rest || 0,
    reps: ex.reps || '',
    setReps: Array.isArray(ex.setReps) ? ex.setReps.slice() : null,
    setWeights: Array.isArray(ex.setWeights) ? ex.setWeights.slice() : null,
    color: ex.color || null,
    bodyPart: ex.bodyPart || '',
    equipment: ex.equipment || '',
    instructions: ex.instructions || '',
    sets: Array.from({ length: setsCount }, (_, i) => makeSetState(superset, pattern?.[i])),
    skipped: false
  };
}

function makeSetState(superset, patternTag = null) {
  const base = { weight: '', reps: '', rpe: null, done: false, note: '' };
  if (patternTag === 'WU') base.type = 'WU';
  else if (patternTag === 'F') base.type = 'F';
  if (superset) {
    base.subs = superset.map(() => ({ done: false, reps: '', weight: '' }));
  }
  return base;
}

function ensureSubs(ex) {
  if (!ex.superset) return;
  ex.sets.forEach(s => {
    if (!Array.isArray(s.subs) || s.subs.length !== ex.superset.length) {
      s.subs = ex.superset.map(() => ({ done: false, reps: '', weight: '' }));
      if (s.done) s.subs.forEach(x => { x.done = true; });
    }
  });
}

function isExerciseDone(ex) {
  return ex.skipped || (ex.sets.length > 0 && ex.sets.every(s => s.done));
}

function firstIncompleteIdx() {
  if (!state || !state.exercises.length) return 0;
  const i = state.exercises.findIndex(ex => !isExerciseDone(ex));
  return i >= 0 ? i : state.exercises.length - 1;
}

function clampActiveIdx() {
  if (!state || !state.exercises.length) { if (state) state.activeIdx = 0; return; }
  if (typeof state.activeIdx !== 'number' || state.activeIdx < 0 || state.activeIdx >= state.exercises.length) {
    state.activeIdx = firstIncompleteIdx();
  }
}

// ===== Renderer principale =====
export function renderWorkout(programId, weekNum, dayNum) {
  if (programId === '__resume__') {
    state = activeWorkout.get();
    if (!state) { location.hash = '#/home'; return el('div'); }
  } else {
    const existing = activeWorkout.get();
    if (existing && existing.programId === programId && existing.week === weekNum && existing.day === dayNum) {
      state = existing;
    } else {
      state = buildWorkout(programId, weekNum, dayNum);
      if (state) activeWorkout.set(state);
    }
  }

  if (!state) return el('div', { class: 'empty' }, 'Errore caricamento workout');
  clampActiveIdx();

  requestWakeLock();
  const root = el('div', { class: 'view-section wp-shell' });
  startElapsedTimer(root);
  render(root);
  return root;
}

function startElapsedTimer(root) {
  stopElapsedTimer();
  elapsedTimer = setInterval(() => {
    if (!state || !root.isConnected) {
      stopElapsedTimer();
      stopRest(false);
      return;
    }
    const sec = Math.round((Date.now() - state.startedAt) / 1000);
    document.querySelectorAll('.work-elapsed').forEach(n => { n.textContent = fmtMMSS(sec); });
  }, 1000);
}
function stopElapsedTimer() {
  if (elapsedTimer) clearInterval(elapsedTimer);
  elapsedTimer = null;
}

function save() {
  if (!state) return;
  state.durationSec = Math.round((Date.now() - state.startedAt) / 1000);
  activeWorkout.set(state);
}

// ===== Statistiche workout =====
function computeStats() {
  let totalSets = 0, doneSets = 0, volumeKg = 0, doneEx = 0;
  const totalEx = state.exercises.length;
  state.exercises.forEach(ex => {
    if (isExerciseDone(ex)) doneEx++;
    if (ex.skipped) return;
    ex.sets.forEach((s, si) => {
      totalSets++;
      if (!s.done) return;
      doneSets++;
      const isWarmup = s.type === 'WU' || s.type === 'warmup' || ex.pattern?.[si] === 'WU';
      if (isWarmup) return;
      const w = parseFloat(String(s.weight || '').replace(',', '.')) || 0;
      const r = parseFloat(String(s.reps || '').replace(',', '.')) || 0;
      if (w > 0 && r > 0) volumeKg += w * r;
    });
  });
  return { totalSets, doneSets, volumeKg: Math.round(volumeKg), doneEx, totalEx };
}

function setTagFor(ex, si) {
  const s = ex.sets[si];
  if (s?.type === 'WU' || s?.type === 'warmup') return 'WU';
  if (s?.type === 'F' || s?.type === 'feeder') return 'F';
  if (ex.pattern && ex.pattern[si]) return ex.pattern[si];
  return null;
}

function cycleSetType(ex, si) {
  const s = ex.sets[si];
  const raw = s.type || ex.pattern?.[si] || 'W';
  const cur = (raw === 'WU' || raw === 'warmup') ? 'WU' : ((raw === 'F' || raw === 'feeder') ? 'F' : 'W');
  const order = ['W', 'WU', 'F'];
  const next = order[(order.indexOf(cur) + 1) % order.length];
  s.type = next === 'W' ? undefined : next;
  if (!Array.isArray(ex.pattern)) {
    if (next !== 'W') {
      ex.pattern = ex.sets.map((_, i) => (i === si ? next : 'W'));
    }
  } else {
    ex.pattern[si] = next;
    if (ex.pattern.every(t => t === 'W')) ex.pattern = null;
  }
}

function scrollToExercise(root, idx) {
  requestAnimationFrame(() => {
    const target = root.querySelector(`.wp-card[data-ex-idx="${idx}"]`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// ===== Render principale a scorrimento verticale (stile Koda) =====
function render(root) {
  const preserveScroll = root.childNodes.length > 0;
  const prevY = preserveScroll ? window.scrollY : 0;
  clear(root);
  clampActiveIdx();
  const stats = computeStats();
  const elapsedSec = Math.round((Date.now() - state.startedAt) / 1000);

  // 1. Header compatto centrato
  const head = el('div', { class: 'wp-header' });
  const pct = stats.totalSets ? Math.round((stats.doneSets / stats.totalSets) * 100) : 0;
  head.appendChild(el('div', { class: 'wp-head-top' },
    el('span', { class: 'wp-head-title' }, state.dayTitle),
    el('span', { class: 'wp-stat-sep' }, '·'),
    el('span', { class: 'work-elapsed wp-clock' }, fmtMMSS(elapsedSec)),
    el('span', { class: 'wp-stat-sep' }, '·'),
    el('span', { class: 'wp-prog-lbl' }, `${stats.doneSets}/${stats.totalSets}`)
  ));
  head.appendChild(el('div', { class: 'progress wp-head-prog' }, el('div', { class: 'fill', style: { width: `${pct}%` } })));

  head.appendChild(el('div', { class: 'pair-actions wp-head-actions' },
    el('button', {
      type: 'button', class: 'btn small ghost', 'aria-label': 'Elenco esercizi',
      onclick: () => openIndex(root)
    }, 'Esercizi'),
    el('button', {
      type: 'button', class: 'btn small wp-finish-btn',
      onclick: () => openFinishSummary(root)
    }, 'Termina')
  ));
  root.appendChild(head);

  // 2. Tutti gli esercizi impilati verticalmente nella stessa pagina
  if (!state.exercises.length) {
    root.appendChild(el('div', { class: 'mwp-empty' },
      el('div', { class: 'mwp-empty-title' }, 'Nessun esercizio in questo workout')
    ));
  } else {
    state.exercises.forEach((ex, i) => {
      ensureSubs(ex);
      root.appendChild(renderFocusedExercise(ex, i, root));
    });
  }

  // 3. Aggiungi esercizio libero
  root.appendChild(el('button', {
    type: 'button',
    class: 'ed-add big',
    onclick: () => openAddExercise(root)
  }, 'Aggiungi esercizio'));

  // 4. Note allenamento
  const noteCard = el('div', { class: 'card wp-note-card' });
  noteCard.appendChild(el('div', { class: 'ed-label' }, 'Note allenamento'));
  const ta = el('textarea', { class: 'textarea', placeholder: 'Sensazioni, forma, carichi, infortuni...' });
  ta.value = state.note || '';
  ta.oninput = () => { state.note = ta.value; save(); };
  noteCard.appendChild(ta);
  root.appendChild(noteCard);

  // 5. Azioni finali affiancate (1 parola)
  const actions = el('div', { class: 'pair-actions wp-bottom-actions' });
  actions.appendChild(el('button', {
    type: 'button',
    class: 'btn ghost',
    onclick: async () => {
      if (await confirm({
        title: 'Annulla workout',
        message: 'Tutti i dati di questo allenamento verranno persi. Continuare?',
        confirmLabel: 'Termina',
        danger: true
      })) {
        cancelWorkout();
      }
    }
  }, 'Annulla'));
  actions.appendChild(el('button', {
    type: 'button',
    class: 'btn primary',
    onclick: () => openFinishSummary(root)
  }, 'Termina'));
  root.appendChild(actions);

  if (preserveScroll) window.scrollTo(0, prevY);
}

// ===== Card singolo esercizio =====
function renderFocusedExercise(ex, idx, root) {
  const allDone = ex.sets.length > 0 && ex.sets.every(s => s.done);
  const accentColor = ex.supersetGroup ? supersetColor(ex.supersetGroup) : (ex.color || 'var(--accent)');

  const card = el('div', {
    class: 'wp-card' + (allDone ? ' done' : '') + (ex.skipped ? ' skipped' : ''),
    'data-ex-idx': String(idx)
  });
  card.style.setProperty('--ec', accentColor);

  const titleRow = el('div', { class: 'wp-title-row' });
  const titleLeft = el('div', { class: 'row wrap', style: { gap: '6px', minWidth: '0' } },
    el('h2', { class: 'wp-ex-title' }, ex.name)
  );
  if (ex.supersetGroup) {
    const peers = state.exercises
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.supersetGroup === ex.supersetGroup && x.i !== idx && !x.e.skipped);
    const ssBtn = el('button', {
      type: 'button',
      class: 'mwp-ss-chip wp-ss-jump',
      title: peers.length ? peers[0].e.name : '',
      onclick: () => {
        if (peers.length) {
          state.activeIdx = peers[0].i;
          save();
          scrollToExercise(root, peers[0].i);
        }
      }
    }, `Superset ${ex.supersetGroup}`);
    ssBtn.style.setProperty('--sc', supersetColor(ex.supersetGroup));
    titleLeft.appendChild(ssBtn);
  }
  titleRow.appendChild(titleLeft);
  const titleActs = el('div', { class: 'wp-title-acts' });
  titleActs.appendChild(el('button', {
    type: 'button',
    class: 'wp-rest-chip',
    onclick: () => openRestEditor(ex, root)
  }, ex.rest ? `Recupero ${ex.rest}s` : 'Recupero Off'));
  titleActs.appendChild(el('button', {
    type: 'button',
    class: 'wp-util-btn' + (ex.notes ? ' has' : ''),
    onclick: () => openNotesEditor(ex, root)
  }, 'Note'));
  if (ex.instructions) {
    titleActs.appendChild(el('button', {
      type: 'button',
      class: 'wp-util-btn has',
      onclick: () => openHowToModal(ex)
    }, 'Guida'));
  }
  const editBtn = el('button', {
    type: 'button',
    class: 'wp-edit-btn',
    'aria-label': 'Modifica esercizio',
    title: 'Modifica esercizio',
    onclick: () => openQuickEditExercise(ex, idx, root)
  });
  editBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  titleActs.appendChild(editBtn);
  titleActs.appendChild(el('button', {
    type: 'button',
    class: 'wp-edit-btn wp-dots-btn',
    'aria-label': 'Opzioni esercizio',
    title: 'Opzioni esercizio',
    onclick: () => openExerciseMenu(ex, idx, root)
  }, '⋯'));
  titleRow.appendChild(titleActs);
  card.appendChild(titleRow);

  // Ultima volta
  const last = workouts.lastForExercise(ex.ref || ex.name);
  if (last && settings.get().showLast) {
    const summary = last.sets.map(s => {
      const w = s.weight ? `${s.weight}kg` : '';
      const r = s.reps || '-';
      return [w, r].filter(Boolean).join('×');
    }).join(' · ');
    card.appendChild(el('div', { class: 'wp-last' }, `📅 ${fmtDate(last.date)}: ${summary}`));
  }

  if (ex.notes) {
    card.appendChild(el('div', { class: 'wp-note-box', onclick: () => openNotesEditor(ex, root) }, ex.notes));
  }

  if (ex.skipped) {
    card.appendChild(el('div', { class: 'wp-skipped-box' },
      el('span', { class: 'chip warning' }, 'Saltato'),
      el('button', {
        type: 'button', class: 'btn small ghost',
        onclick: () => { ex.skipped = false; save(); render(root); }
      }, 'Reinserisci')
    ));
    return card;
  }

  if (ex.superset) {
    card.appendChild(el('div', { class: 'small muted', style: { marginBottom: '6px' } },
      'Superset: ' + ex.superset.map(s => s.name + (s.timed ? ` (${s.timed}s)` : '')).join(' → ')));
    const ssList = el('div', { class: 'wp-sets-box' });
    ex.sets.forEach((_, si) => ssList.appendChild(renderSupersetSetRow(ex, si, root, idx)));
    card.appendChild(ssList);
    card.appendChild(el('button', {
      type: 'button', class: 'ed-add small', style: { width: '100%' },
      onclick: () => { ex.sets.push(makeSetState(ex.superset)); save(); render(root); }
    }, 'Round'));
    return card;
  }

  // Tabella serie
  const setsBox = el('div', { class: 'wp-sets-box' });
  const nextSetIdx = ex.sets.findIndex(s => !s.done);

  const colHead = el('div', { class: 'wp-set-row head' + (ex.timed ? ' timed' : '') });
  const timerHead = ex.timed ? el('div', { class: 'center wp-head-ico', 'aria-label': 'Timer' }) : null;
  if (timerHead) {
    timerHead.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9.5 2h5"/></svg>';
  }
  colHead.append(...[
    el('div', { class: 'center' }, 'Serie'),
    el('div', { class: 'center' }, 'kg'),
    el('div', { class: 'center' }, 'rep'),
    timerHead,
    el('div', { class: 'center' }, '✓')
  ].filter(Boolean));
  setsBox.appendChild(colHead);

  ex.sets.forEach((_, si) => {
    const lastSet = last?.sets?.[si] || null;
    setsBox.appendChild(renderSetRow(ex, si, root, idx, si === nextSetIdx, lastSet));
  });
  card.appendChild(setsBox);

  const setFoot = el('div', { class: 'wp-sets-foot' });
  setFoot.appendChild(el('button', {
    type: 'button', class: 'ed-add small', style: { flex: '1' },
    onclick: () => {
      const prev = ex.sets[ex.sets.length - 1];
      ex.sets.push({ weight: prev?.weight || '', reps: '', rpe: null, done: false, note: '' });
      if (Array.isArray(ex.pattern)) ex.pattern.push('W');
      save();
      render(root);
    }
  }, 'Aggiungi serie'));
  if (ex.sets.length > 1) {
    setFoot.appendChild(el('button', {
      type: 'button', class: 'wp-del-set-btn',
      title: 'Rimuovi ultima serie',
      onclick: () => {
        ex.sets.pop();
        if (Array.isArray(ex.pattern)) ex.pattern.pop();
        save();
        render(root);
      }
    }, 'Rimuovi'));
  }
  card.appendChild(setFoot);

  return card;
}

function renderSetRow(ex, si, root, exIdx, isCurrent, lastSet) {
  const s = ex.sets[si];
  const tag = setTagFor(ex, si);
  const row = el('div', {
    class: 'wp-set-row' + (ex.timed ? ' timed' : '') + (s.done ? ' done' : '') + (isCurrent ? ' current' : '')
  });

  const isBuiltinTag = tag && !['W', 'WU', 'F'].includes(tag);
  const badgeClass = 'wp-set-badge' + (tag === 'WU' ? ' warmup' : '') + (tag === 'F' ? ' feeder' : '') + (isBuiltinTag ? ' special' : '');
  const badge = el('button', {
    type: 'button',
    class: badgeClass,
    title: isBuiltinTag ? tag : 'Tocca per cambiare tipo serie',
    onclick: () => {
      if (isBuiltinTag) return;
      cycleSetType(ex, si);
      save();
      render(root);
    }
  }, tag && tag !== 'W' ? tag : String(si + 1));
  row.appendChild(badge);

  const targetW = ex.setWeights?.[si] || lastSet?.weight || '';
  const wi = el('input', {
    class: 'input center',
    type: 'number',
    inputmode: 'decimal',
    placeholder: targetW ? String(targetW) : '0',
    step: '0.5'
  });
  wi.value = s.weight;
  wi.onchange = () => { s.weight = wi.value; save(); };
  row.appendChild(wi);

  const targetR = ex.timed ? (lastSet?.reps || '') : (ex.setReps?.[si] || lastSet?.reps || ex.reps || '');
  const cleanTargetR = targetR ? String(targetR).replace(/[^0-9-]/g, '') : '';
  const ri = el('input', {
    class: 'input center',
    type: 'number',
    inputmode: 'numeric',
    placeholder: cleanTargetR || '0'
  });
  ri.value = s.reps;
  ri.onchange = () => { s.reps = ri.value; save(); };
  row.appendChild(ri);

  if (ex.timed) {
    const t = el('button', {
      type: 'button',
      class: 'btn-play' + (s.done ? ' done' : ''),
      title: `Avvia ${ex.timed}s`,
      'aria-label': `Avvia ${ex.timed}s`,
      onclick: () => runTimedSet(ex, si, root, exIdx)
    });
    t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="8.5,5.5 19.5,12 8.5,18.5" fill="currentColor"/></svg>';
    row.appendChild(t);
  }

  const ck = el('button', {
    type: 'button',
    class: 'check' + (s.done ? ' done' : ''),
    'aria-label': `Completa serie ${si + 1}`,
    onclick: () => toggleSet(ex, si, root, exIdx)
  }, s.done ? '✓' : '');
  row.appendChild(ck);

  return row;
}

function runTimedSet(ex, si, root, exIdx) {
  const s = ex.sets[si];
  const sec = parseInt(String(ex.setReps?.[si] || ex.timed || 30), 10) || 30;
  startWorkTimer(sec, ex.name, () => {
    if (!s.done) toggleSet(ex, si, root, exIdx);
  });
}

// ===== Dock inferiore compatto =====

// ===== Completamento serie + logica intelligente Superset & Drop Set =====
function toggleSet(ex, si, root, exIdx) {
  const s = ex.sets[si];
  s.done = !s.done;

  if (s.done && !s.reps && !ex.timed) {
    const target = ex.setReps?.[si] || ex.reps;
    const num = target ? String(target).match(/\d+/)?.[0] : '';
    if (num) s.reps = num;
  }
  if (s.done && !s.weight && ex.setWeights?.[si]) {
    s.weight = String(ex.setWeights[si]);
  }

  save();

  if (s.done) {
    if (settings.get().sound) beep(880, 0.12);
    if (settings.get().vibration) vibrate(40);

    const nextTag = si + 1 < ex.sets.length ? setTagFor(ex, si + 1) : null;
    if (nextTag === 'DROP') {
      toast('Drop Set — subito senza recupero!', 'info');
      render(root);
      return;
    }

    if (ex.supersetGroup) {
      const group = state.exercises
        .map((e, i) => ({ e, i }))
        .filter(x => x.e.supersetGroup === ex.supersetGroup && !x.e.skipped);

      if (group.length >= 2) {
        const pos = group.findIndex(x => x.i === exIdx);
        let nextPeer = null;
        for (let step = 1; step < group.length; step++) {
          const cand = group[(pos + step) % group.length];
          if (cand.e.sets[si] && !cand.e.sets[si].done) {
            nextPeer = cand;
            break;
          }
        }
        if (nextPeer) {
          state.activeIdx = nextPeer.i;
          save();
          toast(`Passa a ${nextPeer.e.name}`);
          render(root);
          scrollToExercise(root, nextPeer.i);
          return;
        }
        const maxRest = Math.max(...group.map(g => g.e.rest || 0));
        const firstUndone = group.find(g => g.e.sets.some(set => !set.done));
        if (firstUndone) {
          state.activeIdx = firstUndone.i;
          save();
        }
        if (settings.get().autoStartRest && maxRest > 0 && hasAnyUndoneSet()) {
          startRest(maxRest);
        }
        render(root);
        return;
      }
    }

    if (settings.get().autoStartRest && ex.rest > 0 && hasAnyUndoneSet()) {
      startRest(ex.rest);
    }
  }
  render(root);
}

function hasAnyUndoneSet() {
  return state.exercises.some(e => !e.skipped && e.sets.some(s => !s.done));
}

// ===== Timer di recupero A TUTTO SCHERMO =====
function startRest(seconds, onDone = null) {
  stopRest(false);
  restRemaining = Math.max(1, seconds);
  restCallback = onDone;
  showRestOverlay();
  restTimer = setInterval(() => {
    restRemaining--;
    updateRestOverlay();
    if (restRemaining <= 3 && restRemaining > 0 && settings.get().sound) beep(660, 0.08);
    if (restRemaining <= 0) stopRest(true);
  }, 1000);
}

function stopRest(natural = false, fromHistory = false) {
  if (restTimer) clearInterval(restTimer);
  restTimer = null;
  if (restPopHandler) { window.removeEventListener('popstate', restPopHandler); restPopHandler = null; }
  const ov = document.getElementById('rest-overlay');
  if (ov) ov.remove();
  if (!fromHistory && history.state?.allenOverlay === 'rest') history.back();
  if (natural) {
    if (settings.get().sound) beepSequence([[880, 0.15], [1100, 0.15, 0.05], [1320, 0.25, 0.05]]);
    if (settings.get().vibration) vibrate([100, 40, 100, 40, 200]);
  }
  if (restCallback) { restCallback(); restCallback = null; }
}

function showRestOverlay() {
  let ov = document.getElementById('rest-overlay');
  if (!ov) {
    ov = el('div', { id: 'rest-overlay' });
    ov.innerHTML = `
      <div class="label">Recupero</div>
      <div class="clock"></div>
      <div class="actions">
        <button class="btn ghost" data-act="-15">−15s</button>
        <button class="btn ghost" data-act="+15">+15s</button>
        <button class="btn primary" data-act="skip">Salta</button>
      </div>`;
    document.body.appendChild(ov);
    history.pushState({ ...(history.state || {}), allenOverlay: 'rest' }, '');
    restPopHandler = () => { if (history.state?.allenOverlay !== 'rest') stopRest(false, true); };
    window.addEventListener('popstate', restPopHandler);
    ov.addEventListener('click', e => {
      const act = e.target.dataset?.act;
      if (act === '-15') { restRemaining = Math.max(1, restRemaining - 15); updateRestOverlay(); }
      else if (act === '+15') { restRemaining += 15; updateRestOverlay(); }
      else if (act === 'skip') { stopRest(false); }
    });
  }
  updateRestOverlay();
}

function updateRestOverlay() {
  const ov = document.getElementById('rest-overlay');
  if (!ov) return;
  const clk = ov.querySelector('.clock');
  clk.textContent = fmtMMSS(restRemaining);
  clk.classList.toggle('warning', restRemaining <= 5 && restRemaining > 0);
  clk.classList.toggle('done', restRemaining <= 0);
}

// ===== Render set row per superset built-in =====
function renderSupersetSetRow(ex, si, root, exIdx) {
  const s = ex.sets[si];
  const wrap = el('div', { class: 'superset-row' + (s.done ? ' done' : '') });

  const head = el('div', { class: 'row between', style: { marginBottom: '6px' } });
  head.appendChild(el('div', { class: 'set-num' }, String(si + 1)));
  const ck = el('button', { type: 'button', class: 'check' + (s.done ? ' done' : ''), onclick: () => toggleSet(ex, si, root, exIdx) }, s.done ? '✓' : '');
  const allBtn = el('button', {
    type: 'button',
    class: 'btn small ' + (s.done ? 'ghost' : 'primary'),
    onclick: () => runSupersetRound(ex, si, root)
  }, s.done ? 'Rifai' : 'Avvia');
  head.appendChild(el('div', { class: 'row', style: { gap: '6px' } }, allBtn, ck));
  wrap.appendChild(head);

  const steps = el('div', { class: 'ss-steps' });
  ex.superset.forEach((sub, ki) => {
    const subState = s.subs[ki];
    const step = el('div', { class: 'ss-step' + (subState.done ? ' done' : '') });
    const top = el('div', { class: 'row between' });
    top.appendChild(el('div', { class: 'ss-step-name' }, `${ki + 1}. ${sub.name}`));
    if (sub.timed) top.appendChild(el('div', { class: 'tiny muted mono' }, `${sub.timed}s`));
    step.appendChild(top);

    const ctrl = el('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } });
    if (sub.timed) {
      ctrl.appendChild(el('button', {
        type: 'button',
        class: 'btn small ' + (subState.done ? 'ghost' : 'primary'),
        onclick: () => startWorkTimer(sub.timed, sub.name, () => {
          subState.done = true;
          subState.reps = String(sub.timed);
          checkSetCompletion(ex, si);
          save(); render(root);
        })
      }, subState.done ? 'Rifai' : 'Start'));
    } else {
      const ri = el('input', { class: 'input', type: 'number', inputmode: 'numeric', placeholder: 'reps', style: { flex: 1, minWidth: '60px' } });
      ri.value = subState.reps || '';
      ri.onchange = () => { subState.reps = ri.value; save(); };
      ctrl.appendChild(ri);
    }
    ctrl.appendChild(el('button', {
      type: 'button',
      class: 'check small' + (subState.done ? ' done' : ''),
      onclick: () => {
        subState.done = !subState.done;
        if (subState.done && sub.timed && !subState.reps) subState.reps = String(sub.timed);
        checkSetCompletion(ex, si);
        if (settings.get().sound) beep(880, 0.1);
        save(); render(root);
      }
    }, subState.done ? '✓' : ''));
    step.appendChild(ctrl);
    steps.appendChild(step);
  });
  wrap.appendChild(steps);
  return wrap;
}

function checkSetCompletion(ex, si) {
  const s = ex.sets[si];
  if (s.subs && s.subs.every(x => x.done)) {
    if (!s.done) {
      s.done = true;
      s.reps = s.subs.map(x => x.reps || '?').join('/');
      if (settings.get().autoStartRest && ex.rest > 0 && hasAnyUndoneSet()) startRest(ex.rest);
    }
  } else if (s.done) {
    s.done = false;
  }
}

async function runSupersetRound(ex, si, root) {
  const s = ex.sets[si];
  for (let ki = 0; ki < ex.superset.length; ki++) {
    const sub = ex.superset[ki];
    const subState = s.subs[ki];
    if (subState.done && !sub.timed) continue;
    if (sub.timed) {
      await new Promise(res => startWorkTimer(sub.timed, sub.name, () => {
        subState.done = true;
        subState.reps = String(sub.timed);
        save(); render(root);
        res();
      }));
    } else {
      const ok = await new Promise(res => {
        const inp = el('input', { class: 'input', type: 'number', value: subState.reps || '' });
        const body = el('div', { class: 'stack' },
          el('p', {}, `Esegui: ${sub.name}`),
          el('div', { class: 'label' }, 'Reps fatte'),
          inp
        );
        modal({
          title: `Step ${ki + 1}/${ex.superset.length}`, body,
          actions: [
            { label: 'Salta', class: 'ghost', onClick: () => res(false) },
            { label: 'Fatto', class: 'primary', onClick: () => { subState.reps = inp.value; subState.done = true; res(true); } }
          ],
          onClose: () => res(false)
        });
      });
      if (!ok) break;
    }
  }
  checkSetCompletion(ex, si);
  save(); render(root);
}

// ===== Modali utility =====
function openNotesEditor(ex, root) {
  const ta = el('textarea', { class: 'textarea', placeholder: 'Aggiungi note...', style: { minHeight: '110px' } });
  ta.value = ex.notes || '';
  modal({
    title: 'Note',
    body: el('div', { class: 'stack' }, el('div', { class: 'small muted' }, ex.name), ta),
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => { ex.notes = ta.value.trim(); save(); render(root); } }
    ]
  });
}

function openHowToModal(ex) {
  modal({
    title: ex.name,
    body: el('div', { class: 'mwp-howto-body', style: { marginTop: '0', fontSize: '.9rem' } }, ex.instructions),
    actions: [{ label: 'Chiudi', class: 'primary' }]
  });
}

function openRestEditor(ex, root) {
  const inp = el('input', { class: 'input center numeric', type: 'number', inputmode: 'numeric', min: '0', value: String(ex.rest || 0) });
  const presets = el('div', { class: 'ed-presets ed-presets-6' });
  [0, 30, 60, 90, 120, 180].forEach(val => {
    presets.appendChild(el('button', {
      type: 'button',
      class: 'ed-preset',
      'aria-pressed': String((ex.rest || 0) === val),
      onclick: () => { inp.value = String(val); }
    }, val === 0 ? 'Off' : `${val}s`));
  });
  modal({
    title: 'Recupero',
    body: el('div', { class: 'ed-grams-row' }, inp, presets),
    actions: [
      { label: 'Annulla', class: 'ghost' },
      {
        label: 'Salva', class: 'primary',
        onClick: () => {
          ex.rest = Math.max(0, parseInt(inp.value, 10) || 0);
          save();
          render(root);
        }
      }
    ]
  });
}

function openAddExercise(root) {
  openExerciseEditor({
    exercise: { sets: 3, reps: '10', rest: 60 },
    isNew: true,
    onSave: exData => {
      state.exercises.push(buildExerciseState(exData));
      state.activeIdx = state.exercises.length - 1;
      save();
      render(root);
    }
  });
}

function applyExerciseReplacement(ex, data, root) {
  ex.name = data.name;
  ex.ref = data.ref || data.name;
  ex.notes = data.notes || '';
  if (data.color) ex.color = data.color;
  if (data.timed) ex.timed = data.timed;
  else ex.timed = 0;
  if (data.rest != null) ex.rest = data.rest;
  if (data.instructions) ex.instructions = data.instructions;
  if (data.bodyPart) ex.bodyPart = data.bodyPart;
  if (data.equipment) ex.equipment = data.equipment;
  if (Array.isArray(data.targetReps) && data.targetReps.length) {
    applyReplacementTargets(ex, data);
  }
  save();
  toast('Sostituito', 'success');
  render(root);
}

// Copia serie, ripetizioni e carichi target dall'esercizio di un workout precedente.
// Le serie gia compilate o completate nel workout in corso non vengono toccate.
function applyReplacementTargets(ex, data) {
  const prevCount = data.targetReps.length;
  const hasProgress = ex.sets.some(s =>
    s.done || s.weight || s.reps || s.rpe || s.note ||
    (Array.isArray(s.subs) && s.subs.some(x => x.done || x.reps || x.weight))
  );
  if (!hasProgress && !ex.superset && prevCount !== ex.sets.length) {
    const pat = Array.isArray(data.pattern) ? data.pattern : null;
    ex.sets = Array.from({ length: prevCount }, (_, i) => makeSetState(null, pat?.[i] || null));
  }
  const n = ex.sets.length;
  const pick = (arr, i) => {
    if (!Array.isArray(arr) || !arr.length) return '';
    const v = arr[i] ?? arr[arr.length - 1];
    return v == null ? '' : String(v).trim();
  };
  const repsArr = Array.from({ length: n }, (_, i) => pick(data.targetReps, i));
  const weightsArr = Array.from({ length: n }, (_, i) => pick(data.targetWeights, i));
  ex.setReps = repsArr.some(r => r !== '') ? repsArr : null;
  ex.setWeights = weightsArr.some(w => w !== '') ? weightsArr : null;
  if (Array.isArray(data.pattern) && data.pattern.length) {
    ex.pattern = Array.from({ length: n }, (_, i) => data.pattern[i] ?? 'W');
  } else {
    ex.pattern = null;
  }
  if (data.reps) {
    ex.reps = data.reps;
  } else if (ex.setReps) {
    const uniq = [...new Set(ex.setReps.filter(Boolean))];
    if (uniq.length) ex.reps = uniq.join('-');
  }
}

// Esercizi gia svolti in workout salvati (esclusi quelli mai completati o saltati)
function previousWorkoutExercises() {
  const seen = new Map();
  const list = workouts.all()
    .slice()
    .sort((a, b) => ((b.endedAt || b.startedAt) || 0) - ((a.endedAt || a.startedAt) || 0));
  list.forEach(w => {
    (w.exercises || []).forEach(wex => {
      if (!wex || !wex.name || wex.skipped) return;
      const doneSets = (wex.sets || []).filter(s => s.done);
      if (!doneSets.length) return;
      const key = wex.name.trim().toLowerCase();
      if (seen.has(key)) return;
      const targetReps = doneSets.map((s, i) => {
        const r = String(s.reps ?? '').trim();
        if (r) return r;
        const sr = Array.isArray(wex.setReps) ? String(wex.setReps[i] ?? '').trim() : '';
        return sr || String(wex.reps ?? '').trim();
      });
      const targetWeights = doneSets.map((s, i) => {
        const w = String(s.weight ?? '').trim();
        if (w) return w;
        return Array.isArray(wex.setWeights) ? String(wex.setWeights[i] ?? '').trim() : '';
      });
      const repUniq = [...new Set(targetReps.filter(Boolean))];
      const repsSummary = String(wex.reps ?? '').trim() ||
        (repUniq.length === 1 ? repUniq[0] : repUniq.join('-'));
      const pattern = Array.isArray(wex.pattern) && wex.pattern.length
        ? doneSets.map((_, i) => wex.pattern[i] ?? 'W')
        : null;
      seen.set(key, {
        name: wex.name,
        ref: wex.ref || wex.name,
        notes: wex.notes || '',
        color: wex.color || null,
        timed: wex.timed || 0,
        rest: wex.rest,
        instructions: wex.instructions || '',
        bodyPart: wex.bodyPart || '',
        equipment: wex.equipment || '',
        reps: repsSummary,
        targetReps,
        targetWeights,
        pattern,
        lastDate: w.endedAt || w.startedAt
      });
    });
  });
  return Array.from(seen.values());
}

function openReplaceExercise(ex, root) {
  const prevList = previousWorkoutExercises();
  const body = el('div', { class: 'ed' });
  const listWrap = el('div', { class: 'mwp-ex-list' });
  let m = null;

  const drawList = (query = '') => {
    listWrap.innerHTML = '';
    if (!prevList.length) {
      listWrap.appendChild(el('div', { class: 'small muted' }, 'Nessun esercizio da workout precedenti.'));
      return;
    }
    const q = query.trim().toLowerCase();
    const items = prevList.filter(item => !q || item.name.toLowerCase().includes(q));
    if (!items.length) {
      listWrap.appendChild(el('div', { class: 'small muted' }, 'Nessun risultato.'));
      return;
    }
    items.forEach(item => {
      const row = el('div', {
        class: 'wp-idx-row',
        onclick: () => {
          applyExerciseReplacement(ex, item, root);
          m.close();
        }
      },
        el('div', { class: 'lead' },
          el('div', { class: 'title' }, item.name),
          el('div', { class: 'sub' }, `📅 ${fmtDate(item.lastDate)}`)
        )
      );
      if (item.color) row.style.setProperty('--ec', item.color);
      listWrap.appendChild(row);
    });
  };

  if (prevList.length) {
    body.appendChild(el('div', { class: 'ed-label' }, 'Workout precedenti'));
    const search = el('input', { class: 'input', placeholder: 'Cerca esercizio...', autocomplete: 'off' });
    search.oninput = () => drawList(search.value);
    body.appendChild(search);
  }
  drawList();
  body.appendChild(listWrap);

  let openCustom = false;
  m = modal({
    title: 'Sostituisci esercizio',
    body,
    className: 'editor-full',
    onAfterClose: () => {
      if (openCustom) { openCustom = false; openReplacementEditor(ex, root); }
    },
    actions: [
      { label: 'Chiudi', class: 'ghost' },
      {
        label: 'Crea esercizio personalizzato', class: 'primary',
        onClick: () => { openCustom = true; }
      }
    ]
  });
}

function openReplacementEditor(ex, root) {
  openExerciseEditor({
    exercise: {
      name: '',
      sets: ex.sets.length,
      reps: ex.reps || '10',
      timed: ex.timed || 0,
      rest: ex.rest || 60,
      color: ex.color || undefined
    },
    isNew: true,
    onSave: exData => {
      applyExerciseReplacement(ex, { ...exData, ref: exData.name }, root);
    }
  });
}

function openQuickEditExercise(ex, idx, root) {
  const inp = el('input', { class: 'input', value: ex.name, placeholder: 'Nome esercizio...' });
  const body = el('div', { class: 'ed' });
  body.appendChild(el('label', { class: 'ed-field' },
    el('span', { class: 'ed-label' }, 'Nome esercizio'),
    inp
  ));
  let mRef = null;
  body.appendChild(el('button', {
    type: 'button',
    class: 'btn danger full',
    onclick: async () => {
      if (await confirm({
        title: 'Elimina esercizio',
        message: `Eliminare "${ex.name}" da questo allenamento?`,
        confirmLabel: 'Elimina',
        danger: true
      })) {
        state.exercises.splice(idx, 1);
        state.activeIdx = Math.max(0, Math.min(state.activeIdx, state.exercises.length - 1));
        if (mRef) mRef.close();
        save();
        render(root);
      }
    }
  }, 'Elimina esercizio'));

  mRef = modal({
    title: 'Modifica esercizio',
    body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      {
        label: 'Salva', class: 'primary',
        onClick: () => {
          const v = inp.value.trim();
          if (!v) {
            toast('Nome obbligatorio', 'error');
            inp.focus();
            return false;
          }
          ex.name = v;
          ex.ref = v;
          save();
          render(root);
        }
      }
    ]
  });
}

// ===== Menu esercizio (testi essenziali) =====
function openExerciseMenu(ex, idx, root) {
  const body = el('div', { class: 'stack' });
  let afterClose = null;
  const next = state.exercises[idx + 1];
  const canLinkGroup = !ex.superset && next && !next.superset && !(ex.supersetGroup && ex.supersetGroup === next.supersetGroup);
  const opts = [
    { label: ex.skipped ? 'Reinserisci' : 'Salta', class: 'ghost', onClick: () => { ex.skipped = !ex.skipped; save(); render(root); } },
    { label: 'Sostituisci', class: 'ghost', onClick: () => { openReplaceExercise(ex, root); return true; } },
    { label: 'Rinomina', class: 'ghost', onClick: () => { renameExercise(ex, root); return false; } },
    {
      label: 'Timer', class: 'ghost',
      onClick: () => {
        // Avvia il timer solo dopo la chiusura del menu: il back della cronologia
        // del modale chiuderebbe subito l'overlay del timer.
        afterClose = () => startWorkTimer(ex.timed || 30, ex.name);
        m.close();
        return false;
      }
    }
  ];
  if (canLinkGroup) opts.push({
    label: 'Superset', class: 'ghost',
    onClick: () => {
      const used = new Set(state.exercises.map(e => e.supersetGroup).filter(Boolean));
      const g = ex.supersetGroup || next.supersetGroup || (() => { let n = 1; while (used.has(n)) n++; return n; })();
      ex.supersetGroup = g;
      next.supersetGroup = g;
      save(); render(root);
      toast(`Superset ${g} attivo`, 'success');
    }
  });
  if (ex.supersetGroup) opts.push({
    label: 'Sciogli', class: 'ghost',
    onClick: () => {
      const g = ex.supersetGroup;
      delete ex.supersetGroup;
      const left = state.exercises.filter(e => e.supersetGroup === g);
      if (left.length < 2) left.forEach(e => { delete e.supersetGroup; });
      save(); render(root);
    }
  });
  if (ex.superset) opts.push(
    { label: 'Sciogli', class: 'ghost', onClick: () => { unmakeSuperset(idx, root); } },
    { label: 'Modifica', class: 'ghost', onClick: () => { editSuperset(ex, root); return false; } }
  );
  opts.push(
    { label: 'Sposta su', class: 'ghost', onClick: () => {
      if (idx > 0) {
        [state.exercises[idx - 1], state.exercises[idx]] = [state.exercises[idx], state.exercises[idx - 1]];
        state.activeIdx = idx - 1;
        save(); render(root);
      }
    }},
    { label: 'Sposta giù', class: 'ghost', onClick: () => {
      if (idx < state.exercises.length - 1) {
        [state.exercises[idx + 1], state.exercises[idx]] = [state.exercises[idx], state.exercises[idx + 1]];
        state.activeIdx = idx + 1;
        save(); render(root);
      }
    }},
    { label: 'Rimuovi', class: 'danger', onClick: async () => {
      if (await confirm({ title: 'Rimuovere?', message: `Rimuovere "${ex.name}" da questo workout?`, confirmLabel: 'Rimuovi', danger: true })) {
        state.exercises.splice(idx, 1);
        clampActiveIdx();
        save(); render(root);
      }
    }}
  );
  opts.forEach(o => body.appendChild(el('button', {
    type: 'button',
    class: 'btn ' + o.class + ' full',
    onclick: () => { const r = o.onClick(); if (r !== false) m.close(); }
  }, o.label)));
  const m = modal({
    title: ex.name,
    body,
    onAfterClose: () => {
      if (!afterClose) return;
      const fn = afterClose;
      afterClose = null;
      fn();
    }
  });
}

function unmakeSuperset(idx, root) {
  const ex = state.exercises[idx];
  if (!ex.superset) return;
  const children = ex.superset.map(sub => ({
    name: sub.name, ref: sub.name, notes: '', pattern: null, morning: ex.morning,
    superset: null, supersetGroup: null, timed: sub.timed || 0, rest: ex.rest,
    reps: sub.timed ? `${sub.timed}s` : ex.reps,
    sets: Array.from({ length: ex.sets.length }, () => makeSetState(null)),
    skipped: false
  }));
  state.exercises.splice(idx, 1, ...children);
  save(); render(root);
}

function editSuperset(ex, root) {
  const body = el('div', { class: 'stack' });
  body.appendChild(el('div', { class: 'small muted' }, 'Aggiungi, rimuovi o riordina i sub-esercizi del superset.'));
  const list = el('div', { class: 'stack' });
  body.appendChild(list);
  function renderList() {
    list.innerHTML = '';
    ex.superset.forEach((sub, ki) => {
      const row = el('div', { class: 'row', style: { gap: '4px' } });
      const nm = el('input', { class: 'input', placeholder: 'Nome', style: { flex: 2 } });
      nm.value = sub.name; nm.oninput = () => { sub.name = nm.value; };
      const tm = el('input', { class: 'input', type: 'number', placeholder: 'sec (0=reps)', style: { flex: 1 } });
      tm.value = sub.timed || ''; tm.oninput = () => { sub.timed = parseInt(tm.value, 10) || 0; };
      const rm = el('button', { type: 'button', class: 'btn small danger', onclick: () => {
        if (ex.superset.length <= 1) { toast('Almeno 1 sub-esercizio', 'error'); return; }
        ex.superset.splice(ki, 1);
        ex.sets.forEach(s => { if (s.subs) s.subs.splice(ki, 1); });
        renderList();
      }}, '✕');
      row.append(nm, tm, rm);
      list.appendChild(row);
    });
  }
  renderList();
  body.appendChild(el('button', { type: 'button', class: 'btn ghost small', onclick: () => {
    ex.superset.push({ name: '', timed: 0 });
    ex.sets.forEach(s => { if (s.subs) s.subs.push({ done: false, reps: '', weight: '' }); });
    renderList();
  }}, 'Sub-esercizio'));
  modal({
    title: 'Modifica superset', body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => {
        ex.superset = ex.superset.filter(s => s.name && s.name.trim());
        if (ex.superset.length < 2) { toast('Servono almeno 2 sub-esercizi', 'error'); return false; }
        ensureSubs(ex);
        save(); render(root);
      }}
    ]
  });
}

function renameExercise(ex, root) {
  const inp = el('input', { class: 'input', value: ex.name });
  const body = el('div', { class: 'stack' },
    el('div', { class: 'label' }, 'Nuovo nome esercizio'),
    inp,
    el('div', { class: 'small muted' }, 'Lo storico continuerà a tracciarlo sotto il nome originale.')
  );
  modal({
    title: 'Rinomina', body,
    actions: [
      { label: 'Annulla', class: 'ghost' },
      { label: 'Salva', class: 'primary', onClick: () => { ex.name = inp.value.trim() || ex.name; save(); render(root); } }
    ]
  });
}

// ===== Elenco & Riordino Esercizi =====
function openIndex(root) {
  const body = el('div', { class: 'ed' });
  const list = el('div', { class: 'mwp-ex-list' });
  body.appendChild(list);

  let mRef = null;
  function drawList() {
    list.innerHTML = '';
    state.exercises.forEach((ex, i) => {
      const done = !ex.skipped && ex.sets.length > 0 && ex.sets.every(s => s.done);
      const active = i === state.activeIdx;
      const row = el('div', {
        class: 'wp-idx-row' + (done ? ' done' : ''),
        onclick: () => {
          state.activeIdx = i;
          save();
          if (mRef) mRef.close();
          scrollToExercise(root, i);
        }
      });
      const c = ex.supersetGroup ? supersetColor(ex.supersetGroup) : (ex.color || 'var(--accent)');
      row.style.setProperty('--ec', c);

      const lead = el('div', { class: 'lead' },
        el('div', { class: 'title' }, `${i + 1}. ${ex.name}`),
        el('div', { class: 'sub' },
          `${ex.sets.filter(s => s.done).length}/${ex.sets.length} serie` +
          (ex.supersetGroup ? ` · Superset ${ex.supersetGroup}` : '')
        )
      );
      row.appendChild(lead);

      if (ex.skipped) row.appendChild(el('span', { class: 'chip warning' }, 'skip'));
      else if (done) row.appendChild(el('span', { class: 'chip success' }, '✓'));
      list.appendChild(row);
    });
  }
  drawList();

  mRef = modal({
    title: 'Esercizi',
    body,
    className: 'editor-full',
    actions: [{ label: 'Chiudi', class: 'ghost' }]
  });
}

// ===== Timer di esecuzione (esercizi a tempo) =====
function startWorkTimer(seconds, name, onDone) {
  const sec = seconds || 30;
  let r = sec;
  const ov = el('div', { id: 'rest-overlay', class: 'work' });
  ov.innerHTML = `<div class="label">Esecuzione — ${name || ''}</div><div class="clock"></div><div class="actions"><button class="btn ghost" data-act="-5">−5s</button><button class="btn ghost" data-act="+5">+5s</button><button class="btn primary" data-act="stop">Stop</button></div>`;
  document.body.appendChild(ov);
  const clk = ov.querySelector('.clock');
  clk.textContent = fmtMMSS(r);
  if (settings.get().sound) beep(660, 0.15);
  let workClosed = false;
  history.pushState({ ...(history.state || {}), allenOverlay: 'work' }, '');
  function onWorkPop() {
    if (history.state?.allenOverlay !== 'work') cleanup(true);
  }
  window.addEventListener('popstate', onWorkPop);
  function cleanup(fromHistory = false, done = null) {
    if (workClosed) return;
    workClosed = true;
    clearInterval(t);
    window.removeEventListener('popstate', onWorkPop);
    ov.remove();
    if (!fromHistory && history.state?.allenOverlay === 'work') {
      // Aspetta il popstate del back: se onDone apre subito un altro overlay
      // (es. recupero), il pushState verrebbe annullato dal back in sospeso.
      let settled = false;
      const run = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('popstate', afterBack);
        if (done) done();
      };
      const afterBack = () => { if (history.state?.allenOverlay !== 'work') run(); };
      window.addEventListener('popstate', afterBack);
      history.back();
      setTimeout(run, 200);
      return;
    }
    if (done) done();
  }
  const t = setInterval(() => {
    r--;
    clk.textContent = fmtMMSS(r);
    clk.classList.toggle('warning', r <= 3 && r > 0);
    if (r <= 3 && r > 0 && settings.get().sound) beep(660, 0.08);
    if (r <= 0) {
      if (settings.get().sound) beepSequence([[880, 0.15], [1320, 0.25, 0.05]]);
      if (settings.get().vibration) vibrate([100, 40, 200]);
      cleanup(false, onDone);
    }
  }, 1000);
  ov.addEventListener('click', e => {
    const act = e.target.dataset?.act;
    if (act === '-5') { r = Math.max(1, r - 5); clk.textContent = fmtMMSS(r); }
    else if (act === '+5') { r += 5; clk.textContent = fmtMMSS(r); }
    else if (act === 'stop') { cleanup(false, onDone); }
  });
}

// ===== Riepilogo finale ("Ottimo allenamento!") =====
function openFinishSummary() {
  const stats = computeStats();
  const elapsedSec = Math.round((Date.now() - state.startedAt) / 1000);

  const body = el('div', { class: 'ed' });
  body.appendChild(el('div', { class: 'ed-group wp-sum-hero' },
    el('div', { class: 'wp-sum-title' }, stats.doneSets > 0 ? 'Ottimo allenamento!' : 'Nessuna serie completata'),
    el('div', { class: 'card-sub' }, `${state.dayTitle} · ${state.programName} · Sett. ${state.week}`)
  ));

  const grid = el('div', { class: 'grid stats-grid' });
  const statCard = (val, lbl) => el('div', { class: 'card wp-stat-card' },
    el('div', { class: 'wp-stat-val' }, val),
    el('div', { class: 'wp-stat-lbl' }, lbl)
  );
  grid.append(
    statCard(fmtDuration(elapsedSec), 'Durata'),
    statCard(`${stats.doneSets}/${stats.totalSets}`, 'Serie fatte'),
    statCard(stats.volumeKg ? `${stats.volumeKg} kg` : '—', 'Volume tot.'),
    statCard(`${stats.doneEx}/${stats.totalEx}`, 'Esercizi')
  );
  body.appendChild(grid);

  if (stats.doneSets > 0 && stats.doneSets < stats.totalSets) {
    body.appendChild(el('div', { class: 'mwp-ss-banner' },
      el('div', { class: 'mwp-ss-hint' }, `Restano ancora ${stats.totalSets - stats.doneSets} serie non segnate. Puoi salvare ora oppure continuare.`)
    ));
  }

  const noteGroup = el('div', { class: 'ed-group' });
  const ta = el('textarea', { class: 'textarea', placeholder: 'Sensazioni, forma, carichi, infortuni...' });
  ta.value = state.note || '';
  ta.oninput = () => { state.note = ta.value; save(); };
  noteGroup.appendChild(el('label', { class: 'ed-field' }, el('span', { class: 'ed-label' }, 'Note allenamento'), ta));
  body.appendChild(noteGroup);

  let doFinish = false;
  let mRef = null;
  body.appendChild(el('button', {
    type: 'button',
    class: 'btn danger full',
    onclick: async () => {
      if (await confirm({ title: 'Annulla workout', message: 'Tutti i dati di questo allenamento verranno persi. Continuare?', confirmLabel: 'Termina', danger: true })) {
        if (mRef) mRef.close();
        cancelWorkout();
      }
    }
  }, 'Annulla workout'));

  mRef = modal({
    title: 'Riepilogo',
    body,
    className: 'editor-full',
    onAfterClose: () => {
      if (doFinish) finishWorkout();
    },
    actions: [
      { label: 'Continua', class: 'ghost' },
      {
        label: 'Salva',
        class: 'primary',
        onClick: () => {
          if (stats.doneSets === 0) {
            toast('Nessuna serie completata', 'error');
            return false;
          }
          doFinish = true;
        }
      }
    ]
  });
}

// ===== Salva e chiudi workout =====
function finishWorkout() {
  stopRest(false);
  state.endedAt = Date.now();
  state.durationSec = Math.round((state.endedAt - state.startedAt) / 1000);
  const anyDone = state.exercises.some(ex => !ex.skipped && ex.sets.some(s => s.done));
  if (!anyDone) {
    toast('Nessuna serie completata', 'error');
    return;
  }
  workouts.save(state);
  const p = getProgram(state.programId);
  if (p) {
    const week = p.weeks.find(w => w.number === state.week);
    const days = week ? week.days.filter(d => !d.rest) : [];
    const curIdx = days.findIndex(d => d.number === state.day);
    if (curIdx >= 0 && curIdx < days.length - 1) {
      progress.set(state.programId, state.week, days[curIdx + 1].number);
    } else {
      const nextWeek = p.weeks.find(w => w.number === state.week + 1);
      if (nextWeek) {
        const first = nextWeek.days.find(d => !d.rest) || nextWeek.days[0];
        progress.set(state.programId, nextWeek.number, first ? first.number : 1);
      }
    }
  }
  activeWorkout.clear();
  releaseWakeLock();
  stopElapsedTimer();
  toast('Workout salvato 💪', 'success');
  location.hash = '#/storico/' + state.id;
}

function cancelWorkout() {
  stopRest(false);
  activeWorkout.clear();
  releaseWakeLock();
  stopElapsedTimer();
  location.hash = '#/home';
}
