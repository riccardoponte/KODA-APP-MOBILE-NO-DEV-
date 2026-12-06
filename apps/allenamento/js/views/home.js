import { el } from '../utils.js';
import { programs } from '../data/exercises.js';
import { progress, workouts, activeWorkout } from '../storage.js';
import { fmtDate, fmtDuration } from '../utils.js';

const DUMBBELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10M5 8v8M3 10v4M19 8v8M21 10v4"/></svg>';

// Intestazione e scheda programma in stile Koda
export function progCard(p, prog, { link = false } = {}) {
  const card = el(link ? 'a' : 'div', { class: 'card prog-card', ...(link ? { href: `#/schede/${p.id}` } : {}) });
  card.style.setProperty('--pc', p.color);
  const head = el('div', { class: 'prog-head' });
  const badge = el('div', { class: 'prog-badge' }); badge.innerHTML = DUMBBELL;
  head.appendChild(badge);
  head.appendChild(el('div', { style: { minWidth: 0 } },
    el('div', { class: 'card-title' }, p.name),
    el('div', { class: 'card-sub' }, p.description)));
  card.appendChild(head);
  const pct = Math.round(((prog.week - 1) / Math.max(1, p.weeks.length)) * 100);
  const bar = el('div', { class: 'progress' }, el('div', { class: 'fill', style: { width: `${Math.max(4, pct)}%` } }));
  card.appendChild(el('div', { class: 'prog-progress' }, `Sett. ${prog.week}/${p.weeks.length}`, bar));
  return card;
}

export function renderHome() {
  const root = el('div', { class: 'view-section stack' });
  const hero = el('header', { class: 'allen-hero' });
  hero.appendChild(el('img', { src: '../allenamento-icon.svg', alt: '' }));
  hero.appendChild(el('p', {}, 'Le tue schede di allenamento, settimana dopo settimana. I dati restano sul tuo dispositivo.'));
  root.appendChild(hero);

  // Hero
  const active = activeWorkout.get();
  if (active) {
    const hero = el('div', { class: 'card accent' });
    hero.appendChild(el('div', { class: 'card-title' }, '▶ Workout in corso'));
    hero.appendChild(el('div', { class: 'card-sub' },
      `${active.programName} · Sett. ${active.week} · ${active.dayTitle}`));
    const row = el('div', { class: 'row', style: { marginTop: '12px', gap: '8px' } });
    row.appendChild(el('a', { class: 'btn primary full', href: '#/workout/resume' }, 'Riprendi'));
    hero.appendChild(row);
    root.appendChild(hero);
  }

  // Programmi: prossimo workout
  root.appendChild(el('div', { class: 'section-title' }, 'Prossimo workout'));
  const progGrid = el('div', { class: 'grid-cards' });
  programs.forEach(p => {
    const prog = progress.get(p.id);
    const week = p.weeks.find(w => w.number === prog.week) || p.weeks[0];
    const day = week.days.find(d => d.number === prog.day) || week.days[0];
    const card = progCard(p, prog);
    if (day) card.appendChild(el('div', { class: 'row wrap' }, el('span', { class: 'chip accent' }, day.title)));
    const actions = el('div', { class: 'row actions' });
    if (day && !day.rest) {
      actions.appendChild(el('a', {
        class: 'btn primary full',
        href: `#/workout/${p.id}/${prog.week}/${prog.day}`
      }, '▶ Inizia'));
    } else if (day && day.rest) {
      actions.appendChild(el('div', { class: 'btn ghost full', style: { opacity: '.7' } }, '🛌 Giorno di riposo'));
    }
    actions.appendChild(el('a', { class: 'btn ghost', href: `#/schede/${p.id}` }, 'Vedi'));
    card.appendChild(actions);
    progGrid.appendChild(card);
  });
  root.appendChild(progGrid);

  // Ultimi workout
  const recent = workouts.all().slice(0, 5);
  if (recent.length) {
    root.appendChild(el('div', { class: 'section-title' }, 'Ultimi allenamenti'));
    const recentGrid = el('div', { class: 'grid-cards' });
    recent.forEach(w => {
      const item = el('a', { class: 'list-item', href: `#/storico/${w.id}` });
      const lead = el('div', { class: 'lead' });
      lead.appendChild(el('div', { class: 'title' }, w.programName));
      lead.appendChild(el('div', { class: 'sub' },
        `${fmtDate(w.endedAt || w.startedAt)} · Sett. ${w.week} · ${w.dayTitle}`));
      item.appendChild(lead);
      item.appendChild(el('div', { class: 'trail' }, fmtDuration(w.durationSec || 0)));
      recentGrid.appendChild(item);
    });
    root.appendChild(recentGrid);
  } else {
    root.appendChild(el('div', { class: 'empty' },
      el('div', { class: 'icon' }, '💪'),
      el('div', {}, 'Nessun allenamento ancora.'),
      el('div', { class: 'small muted' }, 'Inizia il tuo primo workout dalla card sopra.')
    ));
  }

  return root;
}
