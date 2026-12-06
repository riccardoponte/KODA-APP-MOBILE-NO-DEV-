// Bootstrap + router hash-based
import { initSkin } from './koda-skin.js';
import { $, clear } from './utils.js';
import { renderHome } from './views/home.js';
import { renderSchede, renderWeek, renderDay } from './views/schede.js';
import { renderWorkout } from './views/workout.js';
import { renderStorico, renderWorkoutDetail } from './views/storico.js';
import { renderFood } from './views/food.js';
import { renderSettings, renderLegend, applyTheme } from './views/settings.js';
import { settings } from './storage.js';

// Tema: lo stesso scelto in Koda (Impostazioni > Tema)
const kodaTheme = () => { try { return localStorage.getItem('koda-theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
applyTheme(kodaTheme());
window.addEventListener('storage', e => { if (e.key === 'koda-theme') applyTheme(kodaTheme()); });
window.addEventListener('message', e => { if (e.origin === location.origin && e.data?.type === 'koda-theme') applyTheme(kodaTheme()); });

// Dentro Koda: dalla schermata principale "indietro" torna alla sezione Apps.
// Nella Home di Koda (app predefinita) non c'è nulla da chiudere.
const IN_KODA = window.parent !== window;
const IN_HOME = new URLSearchParams(location.search).has('home');
// Nella Home di Koda: niente barra del titolo e schede in alto (in basso c'è già la barra di Koda).
if (IN_HOME) document.documentElement.classList.add('in-home');
let currentDepth = 0;
let lastHash = '';
const closeApp = () => { try { window.parent.postMessage({ type: 'koda-close-app', depth: currentDepth }, location.origin); } catch {} };

const TOP_TABS = new Set(['#/home', '#/schede', '#/storico', '#/food', '#/settings']);

const routes = [
  { match: /^#\/home$/, render: renderHome, tab: 'home', title: 'Allen.AI', back: false },
  { match: /^#\/schede$/, render: renderSchede, tab: 'schede', title: 'Schede', back: false },
  { match: /^#\/schede\/([^/]+)$/, render: (m) => renderWeek(m[1]), tab: 'schede', title: 'Settimane', back: '#/schede' },
  { match: /^#\/schede\/([^/]+)\/(\d+)$/, render: (m) => renderWeek(m[1], parseInt(m[2],10)), tab: 'schede', title: 'Giorni', back: (m) => `#/schede/${m[1]}` },
  { match: /^#\/schede\/([^/]+)\/(\d+)\/(\d+)$/, render: (m) => renderDay(m[1], +m[2], +m[3]), tab: 'schede', title: 'Giorno', back: (m) => `#/schede/${m[1]}/${m[2]}` },
  { match: /^#\/workout\/([^/]+)\/(\d+)\/(\d+)$/, render: (m) => renderWorkout(m[1], +m[2], +m[3]), tab: null, title: 'Allenamento', back: '#/home' },
  { match: /^#\/workout\/resume$/, render: () => renderWorkout('__resume__'), tab: null, title: 'Allenamento', back: '#/home' },
  { match: /^#\/storico$/, render: renderStorico, tab: 'storico', title: 'Storico', back: false },
  { match: /^#\/storico\/([^/]+)$/, render: (m) => renderWorkoutDetail(m[1]), tab: 'storico', title: 'Dettaglio', back: '#/storico' },
  { match: /^#\/food$/, render: renderFood, tab: 'food', title: 'Cibo', back: false },
  { match: /^#\/settings$/, render: renderSettings, tab: 'settings', title: 'Impostazioni', back: false },
  { match: /^#\/legenda$/, render: renderLegend, tab: 'settings', title: 'Legenda tecniche', back: '#/settings' }
];

function goTab(targetHash) {
  const cur = location.hash || '#/home';
  if (targetHash === cur) return;
  if (targetHash === '#/home') {
    if (currentDepth > 0) {
      if (currentDepth === 1) history.back();
      else history.go(-currentDepth);
      return;
    }
    history.replaceState({ allenDepth: 0, allenHash: '#/home' }, '', '#/home');
    currentDepth = 0;
    lastHash = '#/home';
    route();
    return;
  }
  if (currentDepth === 1 && TOP_TABS.has(cur) && cur !== '#/home') {
    history.replaceState({ allenDepth: 1, allenHash: targetHash }, '', targetHash);
    lastHash = targetHash;
    route();
    return;
  }
  currentDepth = currentDepth + 1;
  history.pushState({ allenDepth: currentDepth, allenHash: targetHash }, '', targetHash);
  lastHash = targetHash;
  route();
}

function route() {
  const hash = location.hash || '#/home';
  for (const r of routes) {
    const m = hash.match(r.match);
    if (m) {
      const view = $('#view');
      clear(view);
      // Stile delle schermate a schede; la schermata di allenamento resta com'è
      document.body.dataset.screen = r.tab ? 'tab' : 'workout';
      const node = r.render(m);
      if (node) view.appendChild(node);
      // top bar
      const title = $('#page-title');
      title.textContent = typeof r.title === 'function' ? r.title(m) : r.title;
      // back
      const back = $('#back-btn');
      const b = typeof r.back === 'function' ? r.back(m) : r.back;
      if (b === false) {
        // Dalla Home chiude l'app (dentro Koda); dalle altre tab principali torna a Home.
        if (hash === '#/home') {
          back.hidden = !IN_KODA || IN_HOME;
          back.onclick = closeApp;
        } else {
          back.hidden = false;
          back.onclick = () => goTab('#/home');
        }
      } else {
        back.hidden = false;
        back.onclick = () => {
          if (currentDepth > 0) {
            history.back();
          } else {
            history.replaceState({ allenDepth: 0, allenHash: b }, '', b);
            lastHash = b;
            route();
          }
        };
      }
      // active tab
      document.querySelectorAll('#tabbar a').forEach(a => {
        a.classList.toggle('active', a.dataset.tab === r.tab);
      });
      // scroll top
      window.scrollTo(0, 0);
      return;
    }
  }
  history.replaceState({ allenDepth: currentDepth, allenHash: '#/home' }, '', '#/home');
  lastHash = '#/home';
  route();
}

function syncRouteFromBrowser(isPop = false) {
  const hash = location.hash || '#/home';
  const st = history.state;
  if (st && typeof st.allenDepth === 'number') {
    currentDepth = st.allenDepth;
  } else if (!isPop || hash !== lastHash) {
    currentDepth = currentDepth + 1;
    history.replaceState({ allenDepth: currentDepth, allenHash: hash }, '', hash);
  }
  if (hash !== lastHash) {
    lastHash = hash;
    route();
  }
}

window.addEventListener('popstate', () => syncRouteFromBrowser(true));
window.addEventListener('hashchange', () => syncRouteFromBrowser(false));
// Ridisegna la schermata attuale (es. dopo aver salvato una scheda)
window.addEventListener('allen-refresh', () => route());
window.addEventListener('DOMContentLoaded', () => {
  initSkin();
  const initialHash = location.hash || '#/home';
  currentDepth = 0;
  lastHash = initialHash;
  history.replaceState({ allenDepth: 0, allenHash: initialHash }, '', initialHash);
  route();
  // intercetta i tap sulla tabbar per mantenere una cronologia pulita per il tasto Indietro
  document.querySelectorAll('#tabbar a').forEach(a => {
    a.addEventListener('click', e => {
      const target = a.getAttribute('href');
      if (target && target.startsWith('#/')) {
        e.preventDefault();
        goTab(target);
      }
    });
  });
  // menu btn → settings
  $('#menu-btn').onclick = () => goTab('#/settings');
});

// Il service worker è quello di Koda (offline per tutto il sito).

// Indicatore stato offline
function updateOnlineBadge() {
  let badge = document.getElementById('offline-badge');
  if (!navigator.onLine) {
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'offline-badge';
      badge.textContent = 'Offline';
      document.body.appendChild(badge);
    }
  } else if (badge) {
    badge.remove();
  }
}
window.addEventListener('online', updateOnlineBadge);
window.addEventListener('offline', updateOnlineBadge);
window.addEventListener('DOMContentLoaded', updateOnlineBadge);
