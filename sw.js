/* =====================================================================
   Koda AI — Service Worker
   - Offline (app shell + runtime della cache)
   - Notifiche sopra l'icona dell'app quando i cataloghi (video / AI)
     vengono aggiornati (Notification + Badging API)
   - Periodic Background Sync per controllare gli aggiornamenti anche ad
     app chiusa (best-effort, supportato principalmente su Chrome/Android)
   ===================================================================== */

const CACHE_VERSION = 'koda-v180';
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
// Librerie, font e modelli OCR locali (cartella vendor/): cambiano solo quando si aggiorna una libreria.
// Cache dedicata, mai sfoltita: aumentare il numero quando si sostituisce un file in vendor/.
const LIB_CACHE = 'koda-lib-1';
const PREFS_CACHE = 'koda-prefs'; // non versionato: conserva preferenze/stato tra gli aggiornamenti
const MAX_RUNTIME_ENTRIES = 120;

// File principali dell'app (percorsi relativi allo scope del SW)
const APP_SHELL = [
    './',
    './index.html',
    './css/koda.css',
    './css/koda-overlays.css',
    './css/koda-design.css',
    './js/translations.js',
    './js/admin.js',
    './js/app.js',
    './js/extras.js',
    './apps/markdown.html',
    './apps/markitdown-icon.svg',
    './apps/craftpdf.html',
    './apps/craftpdf-icon.svg',
    './apps/framelab.html',
    './apps/framelab-icon.svg',
    './apps/framelab-worker.js',
    './apps/framelab-upscale-worker.js',
    './apps/qradar.html',
    './apps/scriba.html',
    './apps/scriba-icon.svg',
    './apps/scriba-worker.js',
    './apps/scriba-models.js',
    './apps/gemma.html',
    './apps/gemma-icon.svg',
    './apps/prompt.html',
    './apps/prompt-library.js',
    './apps/prompt-icon.svg',
    './apps/qradar-icon.svg',
    './apps/allenamento-icon.svg',
    './apps/allenamento/index.html',
    './apps/allenamento/css/theme.css',
    './apps/allenamento/css/layout.css',
    './apps/allenamento/css/components.css',
    './apps/allenamento/css/tabs.css',
    './apps/allenamento/js/app.js',
    './apps/allenamento/js/koda-skin.js',
    './apps/allenamento/js/storage.js',
    './apps/allenamento/js/utils.js',
    './apps/allenamento/js/data/addome.js',
    './apps/allenamento/js/data/exercises.js',
    './apps/allenamento/js/data/forza.js',
    './apps/allenamento/js/views/food.js',
    './apps/allenamento/js/views/home.js',
    './apps/allenamento/js/views/schede.js',
    './apps/allenamento/js/views/settings.js',
    './apps/allenamento/js/views/storico.js',
    './apps/allenamento/js/views/workout.js',
    './manifest.json',
    './icons/icon-144x144.png',
    './icons/icon-192x192.png',
    './icons/icon-512x512.png',
    './icons/icon-maskable-512x512.png'
];

// Moduli necessari per avviare l'app prima che il SW abbia osservato richieste runtime
const STARTUP_DEPENDENCIES = [
    './vendor/firebase/firebase-app.js',
    './vendor/firebase/firebase-firestore.js',
    './vendor/fonts/montserrat.css',
    './vendor/fonts/montserrat-latin.woff2',
    './vendor/fonts/montserrat-latin-ext.woff2',
    './images/logo-koda.webp',
    './images/logo-koda-dark.webp',
    './images/developers/riccardo.png',
    './images/developers/davide.png',
    './images/sfondo-koda.webp'
];

// Librerie delle mini-app e dell'area admin: salvate all'installazione così
// funzionano offline anche se non sono mai state aperte (l'OCR di Doc2MD, ~20 MB, resta su richiesta)
const OFFLINE_LIBS = [
    './vendor/firebase/firebase-auth.js',
    './vendor/qrcode-generator/qrcode.min.js',
    './vendor/zxing/index.min.js',
    './vendor/imagetracerjs/imagetracer.js',
    './vendor/pdf-lib/pdf-lib.min.js',
    './vendor/pdfjs/pdf.min.mjs',
    './vendor/pdfjs/pdf.worker.min.mjs',
    './vendor/sortablejs/Sortable.min.js',
    './vendor/fonts/dancing-script-latin-600.woff2'
];

// ------------------------- INSTALL -------------------------
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(APP_SHELL_CACHE);
        // Un SW installato deve avere tutto il necessario per il primo avvio offline
        // cache: 'reload' scavalca la cache HTTP del browser: niente copie vecchie nella nuova versione
        await cache.addAll([...APP_SHELL, ...STARTUP_DEPENDENCIES].map(u => new Request(u, { cache: 'reload' })));
        // Le librerie vanno nella cache dedicata: si scaricano solo quelle che mancano
        try {
            const libs = await caches.open(LIB_CACHE);
            for (const u of OFFLINE_LIBS) {
                if (!(await libs.match(u))) await libs.add(new Request(u, { cache: 'reload' }));
            }
        } catch (e) { /* si riproverà al primo utilizzo */ }
        await self.skipWaiting();
    })());
});

// ------------------------- ACTIVATE -------------------------
self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        // Abilita la navigation preload se disponibile
        if (self.registration.navigationPreload) {
            try { await self.registration.navigationPreload.enable(); } catch (e) { /* noop */ }
        }
        // Pulisci le vecchie cache versionate (mantieni PREFS_CACHE)
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => {
            if (key.startsWith('koda-v') && key !== APP_SHELL_CACHE && key !== RUNTIME_CACHE) {
                return caches.delete(key);
            }
            if (key.startsWith('koda-lib-') && key !== LIB_CACHE) return caches.delete(key);
        }));
        await self.clients.claim();
    })());
});

// ------------------------- FETCH -------------------------
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Non intercettare le chiamate API dinamiche (Firestore, auth, analytics, ecc.)
    const isApi = /firestore\.googleapis\.com|identitytoolkit|firebaseinstallations|google-analytics|firebaselogging|firebasedatabase/.test(url.href);
    if (isApi) return; // lascia gestire alla rete

    // File di vendor/: prima la cache (anche quella dell'installazione), poi la rete una sola volta
    if (url.origin === self.location.origin && url.pathname.includes('/vendor/')) {
        event.respondWith((async () => {
            const hit = await caches.match(req, { ignoreSearch: true });
            if (hit) return hit;
            const res = await fetch(req);
            // I modelli di Scriba.AI (e il loro motore) li salva l'app stessa nella sua cache: niente doppioni
            const managedByApp = /\/vendor\/whisper\/|ort-wasm-simd-threaded\.jsep\.wasm/.test(url.pathname);
            if (res.ok && res.status === 200 && !managedByApp) {
                const copy = res.clone();
                event.waitUntil(caches.open(LIB_CACHE).then(c => c.put(req, copy)).catch(() => {}));
            }
            return res;
        })());
        return;
    }

    // Richieste di navigazione: network-first con fallback alla shell offline
    // Solo la pagina principale: le mini-app in iframe (destination 'iframe') seguono le regole sotto
    if (req.mode === 'navigate' && req.destination !== 'iframe') {
        event.respondWith((async () => {
            try {
                const preload = await event.preloadResponse;
                if (preload && preload.ok) {
                    caches.open(APP_SHELL_CACHE).then((c) => c.put('./', preload.clone())).catch(() => {});
                    return preload;
                }
                const net = await fetch(req);
                if (!net.ok) throw new Error(`Navigation failed with ${net.status}`);
                // Salva una copia della pagina per la navigazione offline (qualsiasi nome file)
                caches.open(APP_SHELL_CACHE).then((c) => c.put('./', net.clone())).catch(() => {});
                return net;
            } catch (e) {
                const cache = await caches.open(APP_SHELL_CACHE);
                return (await cache.match('./')) || (await cache.match(req)) || (await cache.match('./index.html')) || Response.error();
            }
        })());
        return;
    }

    // I moduli core devono aggiornarsi insieme al service worker. La cache resta
    // disponibile come fallback offline, ma non deve eseguire codice obsoleto.
    const isCoreModule = url.origin === self.location.origin && (
        [
            '/index.html',
            '/css/koda.css',
            '/css/koda-overlays.css',
            '/css/koda-design.css',
            '/js/translations.js',
            '/js/app.js',
            '/js/admin.js',
            '/js/extras.js',
            '/apps/markdown.html',
            '/apps/craftpdf.html',
            '/apps/framelab.html',
            '/apps/framelab-worker.js',
            '/apps/framelab-upscale-worker.js',
            '/apps/qradar.html',
            '/apps/scriba.html',
            '/apps/scriba-worker.js',
            '/apps/scriba-models.js',
            '/apps/gemma.html',
            '/apps/prompt.html',
            '/apps/prompt-library.js',
            '/manifest.json'
        ].some(path => url.pathname.endsWith(path)) ||
        url.pathname.includes('/apps/allenamento/')
    );
    if (isCoreModule) {
        event.respondWith((async () => {
            try {
                // no-cache: chiede sempre al server se il file è cambiato (niente versioni vecchie dalla cache HTTP)
                const response = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
                if (!response.ok) throw new Error(`Core asset failed with ${response.status}`);
                const cache = await caches.open(APP_SHELL_CACHE);
                await cache.put(req, response.clone());
                return response;
            } catch (error) {
                return (await caches.match(req)) || Response.error();
            }
        })());
        return;
    }

    // Asset statici / CDN: cache-first con aggiornamento in background (stale-while-revalidate)
    const staticDestinations = new Set(['style', 'script', 'font', 'image', 'manifest', 'worker']);
    if (url.origin !== self.location.origin && !staticDestinations.has(req.destination)) return;

    const network = fetch(req).then(async (res) => {
        const cacheControl = res.headers.get('Cache-Control') || '';
        // Le risposte "opache" (immagini di altri siti senza CORS) occupano molto spazio
        // nella quota del browser: si salvano solo per script e fogli di stile.
        const cacheableOpaque = res.type === 'opaque' && (req.destination === 'script' || req.destination === 'style');
        if ((res.ok || cacheableOpaque) && !/no-store/i.test(cacheControl)) {
            const cache = await caches.open(RUNTIME_CACHE);
            await cache.put(req, res.clone());
            const keys = await cache.keys();
            await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_RUNTIME_ENTRIES)).map((key) => cache.delete(key)));
        }
        return res;
    }).catch(() => null);

    event.waitUntil(network.then(() => undefined));
    event.respondWith((async () => (await caches.match(req)) || (await network) || Response.error())());
});

// ------------------------- PREFERENZE (storage nel SW) -------------------------
async function prefsGet(key, fallback) {
    try {
        const cache = await caches.open(PREFS_CACHE);
        const res = await cache.match('https://koda.local/' + key);
        if (!res) return fallback;
        return await res.json();
    } catch (e) { return fallback; }
}
async function prefsSet(key, value) {
    try {
        const cache = await caches.open(PREFS_CACHE);
        await cache.put('https://koda.local/' + key, new Response(JSON.stringify(value), {
            headers: { 'Content-Type': 'application/json' }
        }));
    } catch (e) { /* noop */ }
}

// ------------------------- MESSAGGI DALLA PAGINA -------------------------
self.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'koda-notif-prefs') {
        event.waitUntil(prefsSet('prefs', data.prefs || {}));
    } else if (data.type === 'koda-check-now') {
        event.waitUntil(checkForContentUpdates());
    } else if (data.type === 'koda-skip-waiting') {
        self.skipWaiting();
    } else if (data.type === 'koda-clear-caches') {
        // Hard refresh richiesto dalla pagina: svuota solo il codice dell'app (cache versionate).
        // Restano preferenze, librerie (koda-lib) e modelli AI scaricati (OCR, Scriba.AI).
        event.waitUntil((async () => {
            try {
                const keys = await caches.keys();
                await Promise.all(keys
                    .filter((key) => key.startsWith('koda-v'))
                    .map((key) => caches.delete(key)));
            } catch (e) { /* noop */ }
            // Conferma all'eventuale porta del messaggio
            if (event.ports && event.ports[0]) {
                event.ports[0].postMessage({ type: 'koda-caches-cleared' });
            }
        })());
    }
});

// ------------------------- PERIODIC BACKGROUND SYNC -------------------------
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'koda-content-check') {
        event.waitUntil(checkForContentUpdates());
    }
});

// Fallback: Background Sync una tantum
self.addEventListener('sync', (event) => {
    if (event.tag === 'koda-content-check-once') {
        event.waitUntil(checkForContentUpdates());
    }
});

// ------------------------- CONTROLLO AGGIORNAMENTI CATALOGHI -------------------------
async function fetchCollectionLatest(projectId, apiKey, collection, tsFields) {
    try {
        const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}`;
        const url = `${base}?pageSize=300${apiKey ? `&key=${encodeURIComponent(apiKey)}` : ''}`;
        const res = await fetch(url);
        if (!res.ok) return { count: 0, max: 0 };
        const data = await res.json();
        const docs = data.documents || [];
        let max = 0;
        for (const d of docs) {
            const f = d.fields || {};
            for (const field of tsFields) {
                const v = f[field];
                if (v && v.timestampValue) {
                    const ms = Date.parse(v.timestampValue);
                    if (ms > max) max = ms;
                }
            }
        }
        return { count: docs.length, max };
    } catch (e) {
        return { count: 0, max: 0 };
    }
}

async function setBadgeSafe(total) {
    try {
        if (total > 0 && self.navigator && self.navigator.setAppBadge) {
            await self.navigator.setAppBadge(total);
        } else if (self.navigator && self.navigator.clearAppBadge) {
            await self.navigator.clearAppBadge();
        }
    } catch (e) { /* noop */ }
}

async function checkForContentUpdates() {
    const prefs = await prefsGet('prefs', null);
    if (!prefs || !prefs.enabled) return;

    const projectId = prefs.projectId;
    const apiKey = prefs.apiKey;
    if (!projectId) return;

    const categories = [
        { on: prefs.video, collection: 'videos', tsFields: ['createdAt'], key: 'last-videos', titleIt: 'Nuovi video 🎬', titleEn: 'New videos 🎬', bodyIt: (n) => `${n} nuovi contenuti nel catalogo video`, bodyEn: (n) => `${n} new items in the video catalog`, tag: 'koda-video', url: '#cinema' },
        { on: prefs.ai, collection: 'tools', tsFields: ['createdAt', 'timestamp'], key: 'last-tools', titleIt: 'Nuovi strumenti AI 🤖', titleEn: 'New AI tools 🤖', bodyIt: (n) => `${n} nuovi strumenti AI disponibili`, bodyEn: (n) => `${n} new AI tools available`, tag: 'koda-ai', url: '#explore' }
    ];

    const isIT = (prefs.lang || 'it') === 'it';
    let badgeTotal = 0;

    for (const cat of categories) {
        if (!cat.on) continue;
        const { count, max } = await fetchCollectionLatest(projectId, apiKey, cat.collection, cat.tsFields);
        const stored = await prefsGet(cat.key, null); // { max, count }
        if (max <= 0) continue;

        if (!stored || !stored.max) {
            // Prima esecuzione: salva il riferimento senza notificare
            await prefsSet(cat.key, { max, count });
            continue;
        }

        if (max > stored.max) {
            const newCount = Math.max(1, count - (stored.count || 0));
            badgeTotal += newCount;
            await self.registration.showNotification(isIT ? cat.titleIt : cat.titleEn, {
                body: isIT ? cat.bodyIt(newCount) : cat.bodyEn(newCount),
                tag: cat.tag,
                renotify: true,
                icon: 'icons/icon-192x192.png',
                badge: 'icons/icon-144x144.png',
                data: { url: cat.url }
            });
            await prefsSet(cat.key, { max, count });
        }
    }

    if (badgeTotal > 0) await setBadgeSafe(badgeTotal);
}

// ------------------------- PUSH (predisposizione futura) -------------------------
self.addEventListener('push', (event) => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = { body: event.data && event.data.text() }; }
    const title = payload.title || 'Koda AI';
    const options = {
        body: payload.body || '',
        tag: payload.tag || 'koda-push',
        renotify: true,
        icon: 'icons/icon-192x192.png',
        badge: 'icons/icon-144x144.png',
        data: { url: payload.url || '#' }
    };
    event.waitUntil((async () => {
        await self.registration.showNotification(title, options);
        if (payload.badge != null) await setBadgeSafe(payload.badge);
    })());
});

// ------------------------- CLICK SULLA NOTIFICA -------------------------
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const requestedHash = String((event.notification.data && event.notification.data.url) || '#');
    const targetHash = /^#[a-z0-9-]*$/i.test(requestedHash) ? requestedHash : '#';
    event.waitUntil((async () => {
        const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of allClients) {
            if ('focus' in client) {
                client.postMessage({ type: 'koda-open', url: targetHash });
                return client.focus();
            }
        }
        if (self.clients.openWindow) {
            return self.clients.openWindow('./' + (targetHash.startsWith('#') ? targetHash : ''));
        }
    })());
});
