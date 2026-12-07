import { translations } from './translations.js';
import { createKodaAdmin } from './admin.js';
        // --- FIREBASE IMPORTS ---
        import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
        import { getFirestore, doc, getDoc, updateDoc, arrayUnion, arrayRemove, collection, query, where, getDocs, orderBy, limit, startAfter, documentId } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

        // --- FIREBASE CONFIG ---
        const firebaseConfig = {
            apiKey: "AIzaSyDLouTZcRN28riyxBY06XYkWCsGkYbYm-o",
            authDomain: "n8n-riccardo-29-aprile.firebaseapp.com",
            projectId: "n8n-riccardo-29-aprile",
            storageBucket: "n8n-riccardo-29-aprile.firebaseapp.com",
            messagingSenderId: "785683001992",
            appId: "1:785683001992:web:d24e375041fb7c0f18653d",
            measurementId: "G-B78J4HK2NX"
        };

        // --- FIREBASE INITIALIZATION ---
        const app = initializeApp(firebaseConfig);
        const db = getFirestore(app);

        // NUOVO: Definizioni SVG per le icone della password
        const eyeIconSVG = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
        const eyeSlashIconSVG = `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>`;

        // NUOVO: Funzione per gestire il toggle della visibilità della password
        const handlePasswordVisibilityToggle = (button) => {
            const inputId = button.dataset.toggleFor;
            const input = document.getElementById(inputId);
            if (!input) return;

            if (input.type === "password") {
                input.type = "text";
                button.innerHTML = eyeSlashIconSVG;
            } else {
                input.type = "password";
                button.innerHTML = eyeIconSVG;
            }
        };

        // **NUOVO:** Espone funzioni e oggetti Firestore globalmente per i componenti React
        window.db = db;
        window.getDocs = getDocs;
        window.getDoc = getDoc; // Aggiunto per recuperare singoli documenti
        window.doc = doc; // Aggiunto per creare riferimenti a documenti
        window.collection = collection;

        const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);

        const normalizeToolKeyFeatures = (value, lang = currentLanguage) => {
            const items = Array.isArray(value)
                ? value
                : (typeof value === 'string' ? value.split(/\r?\n|,/) : []);
            return [...new Set(items.map(item => {
                if (typeof item === 'string') return item.trim();
                if (!item || typeof item !== 'object') return '';
                const label = item.label;
                if (typeof label === 'string') return label.trim();
                if (label && typeof label === 'object') {
                    const fallback = Object.values(label).find(value => typeof value === 'string');
                    return String(label[lang] || label.en || label.it || fallback || '').trim();
                }
                return String(item.name || '').trim();
            }).filter(Boolean))];
        };

        const readStoredValue = (key, fallback, isValid = () => true) => {
            try {
                const value = localStorage.getItem(key);
                return value !== null && isValid(value) ? value : fallback;
            } catch (error) {
                console.error(`Unable to read local data for "${key}":`, error);
                return fallback;
            }
        };

        const readStoredJSON = (key, fallback) => {
            try {
                const rawValue = localStorage.getItem(key);
                if (rawValue === null) return fallback;
                const value = JSON.parse(rawValue);
                if (Array.isArray(fallback)) return Array.isArray(value) ? value : fallback;
                if (fallback && typeof fallback === 'object') {
                    return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback;
                }
                return value ?? fallback;
            } catch (error) {
                try {
                    localStorage.removeItem(key);
                } catch (storageError) {
                    console.error(`Unable to clear invalid local data for "${key}":`, storageError);
                }
                return fallback;
            }
        };

        const showStorageFailure = () => {
            if (!document.body || document.getElementById('koda-storage-error')) return;
            const banner = document.createElement('div');
            banner.id = 'koda-storage-error';
            banner.setAttribute('role', 'alert');
            banner.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:10020;display:flex;align-items:center;justify-content:space-between;gap:16px;max-width:560px;margin:auto;padding:14px 16px;border:1px solid #ff6b6b;border-radius:8px;background:var(--Koda-card,#181818);color:var(--Koda-text,#fff);box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:14px;line-height:1.4;';
            const message = document.createElement('span');
            message.textContent = document.documentElement.lang === 'en'
                ? 'Changes could not be saved. Free some browser storage and try again.'
                : 'Impossibile salvare le modifiche. Libera spazio nel browser e riprova.';
            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Close' : 'Chiudi');
            closeButton.textContent = '×';
            closeButton.style.cssText = 'flex:0 0 auto;border:0;background:none;color:inherit;font-size:24px;line-height:1;cursor:pointer;';
            closeButton.addEventListener('click', () => banner.remove());
            banner.append(message, closeButton);
            document.body.appendChild(banner);
        };

        const writeStoredJSON = (key, value) => {
            try {
                localStorage.setItem(key, JSON.stringify(value));
                return true;
            } catch (error) {
                console.error(`Unable to save local data for "${key}":`, error);
                showStorageFailure();
                return false;
            }
        };

        const writeStoredValue = (key, value) => {
            try {
                localStorage.setItem(key, String(value));
                return true;
            } catch (error) {
                console.error(`Unable to save local data for "${key}":`, error);
                showStorageFailure();
                return false;
            }
        };

        const removeStoredValue = (key) => {
            try {
                localStorage.removeItem(key);
                return true;
            } catch (error) {
                console.error(`Unable to remove local data for "${key}":`, error);
                showStorageFailure();
                return false;
            }
        };

        window.kodaStorage = Object.freeze({
            read: readStoredValue,
            write: writeStoredValue,
            remove: removeStoredValue
        });

        const normalizeWebURL = (value) => {
            try {
                const source = String(value ?? '').trim();
                if (!source) return null;
                const url = new URL(source, document.baseURI);
                return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
            } catch (error) {
                return null;
            }
        };

        const safeHref = (value) => escapeHTML(normalizeWebURL(value) || '#');
        const safeImageSrc = (value) => {
            const source = String(value ?? '');
            if (/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(source)) return escapeHTML(source);
            if (source.startsWith('blob:')) return escapeHTML(source);
            return escapeHTML(normalizeWebURL(source) || '');
        };
        const getYouTubeVideoId = (value) => {
            try {
                const url = new URL(String(value ?? ''));
                const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
                let videoId = '';
                if (hostname === 'youtu.be') {
                    videoId = url.pathname.split('/').filter(Boolean)[0] || '';
                } else if (['youtube.com', 'm.youtube.com'].includes(hostname)) {
                    const pathParts = url.pathname.split('/').filter(Boolean);
                    videoId = url.searchParams.get('v') || (['embed', 'shorts'].includes(pathParts[0]) ? pathParts[1] : '') || '';
                }
                return /^[A-Za-z0-9_-]{6,20}$/.test(videoId) ? videoId : '';
            } catch (error) {
                return '';
            }
        };
        const openExternalUrl = (value) => {
            const url = normalizeWebURL(value);
            if (!url) return false;
            window.open(url, '_blank', 'noopener,noreferrer');
            return true;
        };
        window.openExternalUrl = openExternalUrl;

        document.addEventListener('click', (event) => {
            const anchor = event.target.closest('a[href]');
            if (!anchor) return;
            if (!normalizeWebURL(anchor.getAttribute('href'))) {
                event.preventDefault();
                return;
            }
            if (anchor.target === '_blank') anchor.rel = 'noopener noreferrer';
        }, true);



        document.addEventListener('DOMContentLoaded', () => {

            // --- LOGICA DI TRADUZIONE ---
            window.translations = translations;

            const applyTranslations = (lang) => {
                const t = translations[lang];
                document.querySelectorAll('[data-translate]').forEach(el => {
                    const key = el.dataset.translate;
                    if (t[key]) {
                        if (el.placeholder) el.placeholder = t[key];
                        else el.textContent = t[key];
                    }
                });
                // Re-render settings modal content if visible
                const settingsModal = document.getElementById('settings-modal');
                if (settingsModal && settingsModal.classList.contains('visible')) {
                    const activeSection = settingsModal.querySelector('.settings-screen')?.dataset.section;
                    window.openSettingsModal(activeSection && activeSection !== 'menu' ? activeSection : '', false); // Re-open to regenerate content with new language
                }
                // Re-render add app modal content if visible
                const addAppModal = document.getElementById('add-app-modal');
                if (addAppModal && addAppModal.classList.contains('visible')) {
                    openAddAppModal(); // Re-open to regenerate content with new language
                }
                // Re-render replace featured modal content if visible
                const replaceFeaturedModal = document.getElementById('replace-featured-modal');
                if (replaceFeaturedModal && replaceFeaturedModal.classList.contains('visible')) {
                    // Need to know which static tool was being replaced to re-open correctly
                    // This requires storing the staticToolId when the modal is opened.
                    // For simplicity now, we'll just close it on language change.
                    closeModal();
                }
            };

            // --- DATABASE PERSONALIZZATO (CARICATO DA FIREBASE) ---
            let aiToolsData = []; // Questa variabile verrà popolata dinamicamente da Firestore
            let aiRankingsData = []; // NUOVO: Questa variabile conterrà i dati delle classifiche da Firestore
            let youtubeVideosData = []; // NUOVO: Conterrà i video da Firebase
            const newsData = [];
            const getLocalizedNewsValue = () => '';
            const getNewsHashtags = () => [];
            const FIRESTORE_LIMITS = { rankings: 100 };
            const FIRESTORE_PAGE_SIZES = { tools: 48, videos: 24 };
            const firestorePageState = {
                tools: { cursor: null, hasMore: true, loaded: 0 },
                videos: { cursor: null, hasMore: true, loaded: 0 }
            };
            let useFallbackVideoOrdering = false;

            const snapshotToCatalogPage = (querySnapshot, pageSize) => ({
                items: querySnapshot.docs.map(documentSnapshot => ({ ...documentSnapshot.data(), id: documentSnapshot.id })),
                cursor: querySnapshot.docs.at(-1) || null,
                hasMore: querySnapshot.size === pageSize
            });

            const emptyCatalogPage = () => ({ items: [], cursor: null, hasMore: false });

            // NUOVA FUNZIONE per caricare gli strumenti da Firestore
            const fetchToolsFromFirestore = async ({ cursor = null, pageSize = FIRESTORE_PAGE_SIZES.tools } = {}) => {
                try {
                    const toolsCollectionRef = collection(db, "tools");
                    const constraints = [orderBy(documentId())];
                    if (cursor) constraints.push(startAfter(cursor));
                    constraints.push(limit(pageSize));
                    return snapshotToCatalogPage(await getDocs(query(toolsCollectionRef, ...constraints)), pageSize);
                } catch (error) {
                    console.error("Error fetching tools from Firestore:", error);
                    showToast("Could not load AI tools from the database.");
                    return emptyCatalogPage();
                }
            };
            // NUOVA FUNZIONE per caricare le classifiche da Firestore
            const fetchRankingsFromFirestore = async () => {
                try {
                    const rankingsCollectionRef = collection(db, "rankings");
                    const q = query(rankingsCollectionRef, limit(FIRESTORE_LIMITS.rankings));
                    const querySnapshot = await getDocs(q);
                    const firestoreRankings = [];
                    querySnapshot.forEach((doc) => {
                        firestoreRankings.push({ ...doc.data(), id: doc.id });
                    });
                    return firestoreRankings;
                } catch (error) {
                    console.error("Error fetching rankings from Firestore:", error);
                    showToast("Could not load AI rankings from the database.");
                    return [];
                }
            };

            // NUOVA FUNZIONE per caricare i video da Firestore (ordinati per campo 'order' o data)
            const fetchVideosFromFirestore = async ({ cursor = null, pageSize = FIRESTORE_PAGE_SIZES.videos } = {}) => {
                const executeVideoQuery = async fallbackOrdering => {
                    const videosCollectionRef = collection(db, "videos");
                    const constraints = fallbackOrdering
                        ? [orderBy("createdAt", "desc")]
                        : [orderBy("order", "asc"), orderBy("createdAt", "desc")];
                    if (cursor) constraints.push(startAfter(cursor));
                    constraints.push(limit(pageSize));
                    return snapshotToCatalogPage(await getDocs(query(videosCollectionRef, ...constraints)), pageSize);
                };
                try {
                    return await executeVideoQuery(useFallbackVideoOrdering);
                } catch (error) {
                    if (error.code === 'failed-precondition' && !useFallbackVideoOrdering) {
                        console.warn("Composite index for videos not found, falling back to createdAt ordering. Please create the index in Firebase.");
                        useFallbackVideoOrdering = true;
                        return executeVideoQuery(true);
                    }
                    console.error("Error fetching videos from Firestore:", error);
                    return emptyCatalogPage();
                }
            };

            const appendUniqueCatalogItems = (currentItems, nextItems) => [
                ...new Map([...currentItems, ...nextItems].map(item => [String(item.id), item])).values()
            ];

            const waitForCatalogIdle = () => new Promise(resolve => {
                if ('requestIdleCallback' in window) {
                    window.requestIdleCallback(() => resolve(), { timeout: 700 });
                } else {
                    setTimeout(resolve, 40);
                }
            });

            const updateCatalogPageState = (key, page, totalLoaded) => {
                firestorePageState[key] = {
                    cursor: page.cursor,
                    hasMore: page.hasMore && Boolean(page.cursor),
                    loaded: totalLoaded
                };
                window.kodaCatalogLoadState = {
                    tools: { ...firestorePageState.tools, cursor: undefined },
                    videos: { ...firestorePageState.videos, cursor: undefined }
                };
                window.dispatchEvent(new CustomEvent('koda-catalog-progress', {
                    detail: { section: key, loaded: totalLoaded, hasMore: firestorePageState[key].hasMore }
                }));
            };

            const loadRemainingCatalogData = async () => {
                const loadSection = async (key, fetchPage, readItems, writeItems) => {
                    while (firestorePageState[key].hasMore) {
                        await waitForCatalogIdle();
                        const page = await fetchPage({ cursor: firestorePageState[key].cursor });
                        const mergedItems = appendUniqueCatalogItems(readItems(), page.items);
                        writeItems(mergedItems);
                        updateCatalogPageState(key, page, mergedItems.length);
                    }
                };

                await Promise.all([
                    loadSection('tools', fetchToolsFromFirestore, () => aiToolsData, items => {
                        aiToolsData = items;
                        window.aiToolsData = aiToolsData;
                    }),
                    loadSection('videos', fetchVideosFromFirestore, () => youtubeVideosData, items => { youtubeVideosData = items; })
                ]);

                updateCinemaNotificationBadge();
                updateExploreNotificationBadge();
                const canRefreshCurrentView = ['top-ai', 'explore', 'cinema'].includes(currentView)
                    && el.mainContent.scrollTop < 80;
                if (canRefreshCurrentView) renderView();
                window.dispatchEvent(new CustomEvent('koda-catalog-loaded'));
            };
            // NUOVO: Funzione per controllare se un tool è stato aggiunto negli ultimi 7 giorni
            const isToolNew = (tool) => {
                let toolTimeMs = 0;

                // 1. Formato Firestore Timestamp (usato dall'Admin)
                if (tool.createdAt && tool.createdAt.seconds) {
                    toolTimeMs = tool.createdAt.seconds * 1000;
                } else if (tool.timestamp && tool.timestamp.seconds) {
                    toolTimeMs = tool.timestamp.seconds * 1000;
                } 
                // 2. Formato JS Millisecondi (usato per le app custom aggiunte dall'utente)
                else if (typeof tool.createdAt === 'number') {
                    toolTimeMs = tool.createdAt;
                } else if (typeof tool.timestamp === 'number') {
                    toolTimeMs = tool.timestamp;
                }

                // Se lo strumento nel database non ha una data salvata, non è considerato "Nuovo"
                if (!toolTimeMs) return false;

                const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
                return (Date.now() - toolTimeMs) <= sevenDaysInMs;
            };

            // NUOVO: Cronologia "Visti di recente" (max 20, salvata in localStorage)
            const RECENTLY_VIEWED_KEY = 'koda-recently-viewed';
            const RECENTLY_VIEWED_MAX = 20;

            const trackRecentlyViewed = (toolId) => {
                if (!toolId) return;
                try {
                    let history = readStoredJSON(RECENTLY_VIEWED_KEY, []);
                    history = history.filter(id => id !== toolId);
                    history.unshift(toolId);
                    if (history.length > RECENTLY_VIEWED_MAX) history = history.slice(0, RECENTLY_VIEWED_MAX);
                    writeStoredJSON(RECENTLY_VIEWED_KEY, history);
                } catch (e) {
                    console.error('Errore nel salvataggio della cronologia:', e);
                }
            };

            const getRecentlyViewedTools = () => {
                try {
                    const history = readStoredJSON(RECENTLY_VIEWED_KEY, []);
                    const allTools = getAllToolsForCurrentUser();
                    return history
                        .map(id => allTools.find(t => t.id === id))
                        .filter(Boolean);
                } catch (e) {
                    return [];
                }
            };

            // Funzione globale accessibile anche dallo script React
            window.getLocalizedToolsData = (lang) => {
                return aiToolsData.map(tool => ({
                    ...tool,
                    description: tool.description[lang] || tool.description.en,
                    keyFeatures: normalizeToolKeyFeatures(tool.keyFeatures, lang)
                }));
            }
            window.aiToolsData = aiToolsData; // Keep static data accessible

            // MODIFICA: Le categorie ora hanno un ID e nomi traducibili (con supporto override/custom da Firestore)
            const builtInCategories = [
                { id: 'Multimodali', name: { it: 'Multimodali', en: 'Multimodal' }, color: '#17A2B8' },
                { id: 'Testo', name: { it: 'Testo', en: 'Text' }, color: '#2659A9' },
                { id: 'Immagini', name: { it: 'Immagini', en: 'Images' }, color: '#8D49F2' },
                { id: 'Video', name: { it: 'Video', en: 'Video' }, color: '#AF2896' },
                { id: 'Presentazioni', name: { it: 'Presentazioni', en: 'Presentations' }, color: '#E13300' },
                { id: 'Codice', name: { it: 'Codice', en: 'Code' }, color: '#BA5D07' },
                { id: 'Audio', name: { it: 'Audio', en: 'Audio' }, color: '#006450' },
                { id: 'Automation Tools', name: { it: 'Automazioni', en: 'Automation Tools' }, color: '#008080' },
                { id: 'Browser AI', name: { it: 'Browser AI', en: 'AI Browser' }, color: '#FF8C00' },
                { id: 'AI Playground', name: { it: 'AI Playground', en: 'AI Playground' }, color: '#FF69B4' },
                { id: 'Agenti AI', name: { it: 'Agenti AI', en: 'AI Agents' }, color: '#6C63FF' },
            ];
            let customCategories = [];
            let categoryOverrides = {};
            let categories = [...builtInCategories];

            const fetchCategoriesFromFirestore = async () => {
                try {
                    const querySnapshot = await getDocs(collection(db, "categories"));
                    const customs = [];
                    const overrides = {};
                    querySnapshot.forEach((docSnap) => {
                        const data = docSnap.data();
                        if (data.builtInId) {
                            overrides[data.builtInId] = {
                                nameIt: data.nameIt,
                                nameEn: data.nameEn,
                                color: data.color,
                                hidden: !!data.hidden
                            };
                        } else {
                            customs.push({
                                id: docSnap.id,
                                name: {
                                    it: data.nameIt || data.nameEn || 'Categoria',
                                    en: data.nameEn || data.nameIt || 'Category'
                                },
                                color: data.color || '#1db954',
                                isCustom: true
                            });
                        }
                    });
                    customs.sort((a, b) => a.name.it.localeCompare(b.name.it));
                    return { customs, overrides };
                } catch (error) {
                    console.error("Errore nel caricamento delle categorie:", error);
                    return { customs: [], overrides: {} };
                }
            };

            const getEffectiveBuiltIns = () => builtInCategories.map(b => {
                const ov = categoryOverrides[b.id];
                if (!ov) return { ...b };
                return {
                    ...b,
                    name: {
                        it: ov.nameIt || b.name.it,
                        en: ov.nameEn || b.name.en
                    },
                    color: ov.color || b.color,
                    hidden: !!ov.hidden
                };
            });

            const rebuildCategories = () => {
                categories = [
                    ...getEffectiveBuiltIns().filter(c => !c.hidden),
                    ...customCategories
                ];
            };

            const reloadCategories = async () => {
                const catData = await fetchCategoriesFromFirestore();
                customCategories = catData.customs;
                categoryOverrides = catData.overrides;
                rebuildCategories();
            };
            const countries = [...new Set(aiToolsData.map(t => t.country))]
                .filter(c => c !== 'Global' && c !== 'Italia') // <-- Rimuove anche "Italia"
                .map(c => {
                    // Se il paese è 'undefined', lo rinominiamo in "Nazione" e gli diamo una bandiera generica
                    if (c === undefined) {
                        return { name: 'Nazione', flag: '🏳️' };
                    }
                    // Altrimenti, procediamo come prima
                    return { name: c, flag: { 'USA': '🇺🇸', 'Cina': '🇨🇳', 'Europe': '🇪🇺' }[c] || '🏳️' };
                });

            // currentUser will now include Firestore data (favorites, userTools, userFeaturedTools, userFeaturedReplacements)
            // and the privileged status loaded from Firestore
            let currentUser = {};
            let kodaAdmin = null;
            let currentView = 'home';
            let activeFilter = 'All'; // Filter for Favorites page
            let exploreFilter = { type: null, value: null }; // Filter for Explore page
            let rankingFilter = 'All'; // Filter for Top AI page
            let libraryTab = 'favorites'; // Variabile per la scheda attiva in Libreria
            let librarySearchQuery = ''; // Ricerca live in Preferiti / Collezioni
            let collectionDetailSearchQuery = ''; // Ricerca live dentro una collezione
            let exploreMultiSelectMode = false; // Modalità selezione multipla per explore
            let exploreSelectedTools = []; // Array di ID degli strumenti selezionati in explore
            let collections = readStoredJSON('collections', []); // Array di collezioni
            let activeCollectionId = null; // ID della collezione attualmente visualizzata
            let selectionMode = false; // Modalità selezione multipla
            let selectedTools = new Set(); // Set di tool IDs selezionati
            let conversations = {};
            const sideMenuSectionsExpanded = { history: false };
            let activeConversationId = null;
            let currentLanguage = readStoredValue('koda-lang', 'it', value => ['it', 'en'].includes(value));
            let currentTheme = readStoredValue('koda-theme', 'dark', value => ['dark', 'light'].includes(value));
            let searchTimeout = null; // For debouncing user search

            // NUOVO: Personalizzazione Visiva
            let currentAccentColor = readStoredValue('koda-accent-color', '#1db954', value => /^#[0-9a-f]{6}$/i.test(value));
            let isCompactMode = readStoredValue('koda-compact-mode', 'false', value => value === 'true' || value === 'false') === 'true';

            // App della sezione Apps. Ogni app è una pagina a sé nella cartella apps/,
            // aperta a tutto schermo dentro Koda (iframe dello stesso sito).
            // La schermata Apps riempie lo spazio fino alla barra di navigazione, senza fasce nere.
            window.kodaFitLauncher = () => requestAnimationFrame(() => {
                const launcher = document.querySelector('.koda-launcher');
                if (!launcher) return;
                const top = launcher.getBoundingClientRect().top + window.scrollY;
                const nav = document.querySelector('.nav-btn')?.closest('nav');
                const navRect = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;
                // Barra in basso (telefono) oppure laterale (computer)
                const bottom = navRect && navRect.top > window.innerHeight / 2 ? navRect.top : window.innerHeight;
                launcher.style.minHeight = Math.max(0, Math.floor(bottom - top)) + 'px';
            });
            window.addEventListener('resize', () => window.kodaFitLauncher());
            const KODA_MINI_APPS = [
                {
                    id: 'markdown',
                    url: 'apps/markdown.html',
                    iconUrl: 'apps/markitdown-icon.svg',
                    name: { it: 'Doc2MD', en: 'Doc2MD' },
                    background: 'transparent',
                    icon: '<img src="apps/markitdown-icon.svg" alt="" width="62" height="62" style="width:100%;height:100%;display:block;border-radius:inherit;">'
                }
                ,{
                    id: 'craftpdf',
                    url: 'apps/craftpdf.html',
                    iconUrl: 'apps/craftpdf-icon.svg',
                    name: { it: 'CraftPDF', en: 'CraftPDF' },
                    background: 'transparent',
                    icon: '<img src="apps/craftpdf-icon.svg" alt="" width="62" height="62" style="width:100%;height:100%;display:block;border-radius:inherit;">'
                }
                ,{
                    id: 'allenamento',
                    url: 'apps/allenamento/index.html',
                    iconUrl: 'apps/allenamento-icon.svg',
                    name: { it: 'Allen.AI', en: 'Allen.AI' },
                    background: 'transparent',
                    icon: '<img src="apps/allenamento-icon.svg" alt="" width="62" height="62" style="width:100%;height:100%;display:block;border-radius:inherit;">'
                }
                ,{
                    id: 'pixstudio',
                    url: 'apps/pixstudio/index.html',
                    iconUrl: 'apps/pixstudio-icon.svg',
                    name: { it: 'PixStudio', en: 'PixStudio' },
                    background: 'transparent',
                    icon: '<img src="apps/pixstudio-icon.svg" alt="" width="62" height="62" style="width:100%;height:100%;display:block;border-radius:inherit;">'
                }
            ];
            const closeKodaApp = (fromHistory = false, iframeDepth = 0) => {
                const windowEl = document.getElementById('koda-app-window');
                if (!windowEl) return;
                windowEl.classList.remove('is-open');
                setTimeout(() => windowEl.remove(), 260);
                if (!fromHistory && history.state?.kodaApp) {
                    const steps = Math.max(1, Number(iframeDepth || 0) + 1);
                    ignoreNextPopstate = true;
                    setTimeout(() => { ignoreNextPopstate = false; }, 200);
                    if (steps === 1) history.back();
                    else history.go(-steps);
                }
            };
            const openKodaApp = (appId, sourceEl) => {
                const app = KODA_MINI_APPS.find(item => item.id === appId);
                if (!app || document.getElementById('koda-app-window')) return;
                const it = currentLanguage === 'it';
                const windowEl = document.createElement('div');
                windowEl.id = 'koda-app-window';
                windowEl.setAttribute('role', 'dialog');
                windowEl.setAttribute('aria-modal', 'true');
                windowEl.setAttribute('aria-label', app.name[it ? 'it' : 'en']);
                // L'app "esce" dall'icona toccata.
                const rect = sourceEl?.getBoundingClientRect?.();
                if (rect) windowEl.style.transformOrigin = `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`;
                // Salva lo stato nella cronologia prima di montare l'iframe così il tasto Indietro
                // gestisce prima la navigazione interna all'app e poi la chiusura.
                history.pushState({ ...(history.state || {}), kodaApp: app.id }, '', location.hash || '#apps');
                // Ogni app ha la sua barra in alto: il suo pulsante "indietro" chiede a Koda di chiuderla.
                windowEl.innerHTML = `<iframe class="koda-app-frame" src="${app.url}" title="${escapeHTML(app.name[it ? 'it' : 'en'])}" allow="clipboard-write; camera"></iframe>`;
                document.body.appendChild(windowEl);
                requestAnimationFrame(() => requestAnimationFrame(() => windowEl.classList.add('is-open')));
                if (window.triggerHaptic) window.triggerHaptic('light');
            };
            window.openKodaApp = openKodaApp;
            window.addEventListener('message', event => {
                if (event.origin === location.origin && event.data?.type === 'koda-close-app') {
                    closeKodaApp(false, event.data.depth || 0);
                }
            });
            window.addEventListener('popstate', event => {
                if (!event.state?.kodaApp) closeKodaApp(true);
            });

            // NUOVO: Configurazione personalizzata della Barra di Navigazione (salvata nel browser)
            const defaultNavConfig = [
                { id: 'home', icon: '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0z" fill="none" /><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" /></svg>', translateKey: 'navHome', visible: true },
                { id: 'top-ai', icon: '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0z" fill="none" /><path d="M5 9.2h3V19H5zM10.6 5h3v14h-3zm5.6 8H19v6h-2.8z" /></svg>', translateKey: 'navTopAI', visible: true },
                { id: 'explore', icon: '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0z" fill="none" /><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" /></svg>', translateKey: 'navSearch', visible: true },
                { id: 'favorites', icon: '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0z" fill="none" /><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" /></svg>', translateKey: 'navLibrary', visible: true },
                { id: 'apps', icon: '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0z" fill="none" /><path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm13 0h-2v3h-3v2h3v3h2v-3h3v-2h-3z" /></svg>', translateKey: 'navApps', visible: true }
            ];
            let userNavConfig = readStoredJSON('koda-nav-config', defaultNavConfig);
            if (!Array.isArray(userNavConfig) || userNavConfig.length === 0) userNavConfig = defaultNavConfig; // Sicurezza extra
            // La sezione Notizie è stata sostituita da Apps: aggiorna anche le barre personalizzate salvate.
            userNavConfig = userNavConfig.map(item => item && item.id === 'news'
                ? { ...defaultNavConfig.find(entry => entry.id === 'apps'), visible: item.visible !== false }
                : item);

            // App Android di Koda: le passa il colore principale, che usa per la K dell'animazione di apertura.
            window.kodaSendAccentToApp = color => {
                try { window.KodaNative?.postMessage(JSON.stringify({ type: 'accent', color: String(color || '') })); } catch (e) { /* noop */ }
            };
            window.kodaSendAccentToApp(currentAccentColor);

            // Applica subito Colore e Layout al caricamento della pagina
            document.documentElement.style.setProperty('--Koda-accent', currentAccentColor);
            if (isCompactMode) document.body.classList.add('compact-mode');

            // State for K button click counter (still local)
            let kButtonClickCount = 0;
            let lastKButtonClickTime = 0;
            let kButtonClickTimeout = null;
            const K_BUTTON_CLICK_THRESHOLD = 5;
            const K_BUTTON_CLICK_RESET_DELAY = 500; // ms

            const sunIcon = `<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79zM1 10.5h3v2H1zM11 .55h2V3.5h-2zm8.04 1.49l1.79-1.8-1.41-1.41-1.8 1.79zM20 10.5h3v2h-3zm-9.24 10.96l1.8 1.79 1.41-1.41-1.79-1.79zm-6.36-1.8l-1.79 1.8 1.41 1.41 1.8-1.79zM12 5.5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z"/></svg>`;
            const moonIcon = `<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M9.37 5.51A7.35 7.35 0 009.1 7.5c0 4.08 3.32 7.4 7.4 7.4.68 0 1.35-.09 1.99-.27C17.45 17.19 14.93 19 12 19c-3.86 0-7-3.14-7-7 0-2.93 1.81-5.45 4.37-6.49z"/></svg>`;
            // Pencil icon SVG for editing
            const pencilIcon = `<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M14.06 9.02l.92.92L5.92 18H5v-.92l9.06-9.06zm4.6-4.6l-1.39-1.39c-.2-.2-.51-.2-.71 0l-1.83 1.83 3.29 3.29 1.83-1.83c.2-.2.2-.51 0-.71zM3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z"/></svg>`;


            const el = {
                mainContent: document.getElementById('main-content'),
                bottomNav: document.getElementById('bottom-nav'),
                modalContainer: document.getElementById('modal-container'),
                appContainer: document.getElementById('app-container'),
                authOverlay: document.getElementById('auth-overlay'),
                sideMenuOverlay: document.getElementById('side-menu-overlay'),
                sideMenu: document.getElementById('side-menu'),
                conversationListContainer: document.getElementById('conversation-list-container'),
            };

            const ACCESSIBLE_MODAL_SELECTOR = [
                '.modal-overlay.visible',
                '.utility-modal-overlay.visible',
                '.review-modal.visible',
                '.confirm-modal.visible',
                '.privacy-modal.visible',
                '.privacy-reminder-modal.visible',
                '.playlist-modal.visible',
                '.category-modal.visible',
                '.add-to-collection-modal.visible',
                '.news-detail-modal.visible'
            ].join(',');
            const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
            const modalFocusOrigins = new WeakMap();
            let activeAccessibleModal = null;
            let modalTitleSequence = 0;
            let modalSyncScheduled = false;

            const getVisibleModals = () => Array.from(document.querySelectorAll(ACCESSIBLE_MODAL_SELECTOR))
                .filter(modal => {
                    const style = window.getComputedStyle(modal);
                    return style.display !== 'none' && style.visibility !== 'hidden';
                });

            const getTopVisibleModal = () => getVisibleModals().reduce((topModal, modal) => {
                if (!topModal) return modal;
                const topZIndex = Number.parseInt(window.getComputedStyle(topModal).zIndex, 10) || 0;
                const modalZIndex = Number.parseInt(window.getComputedStyle(modal).zIndex, 10) || 0;
                return modalZIndex >= topZIndex ? modal : topModal;
            }, null);

            const getFocusableElements = (modal) => Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR))
                .filter(element => element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true');

            const prepareAccessibleModal = (modal) => {
                if (!modalFocusOrigins.has(modal)) {
                    modalFocusOrigins.set(modal, document.activeElement instanceof HTMLElement ? document.activeElement : null);
                }
                if (!modal.hasAttribute('role')) modal.setAttribute('role', 'dialog');
                modal.setAttribute('aria-modal', 'true');
                if (!modal.hasAttribute('aria-label') && !modal.hasAttribute('aria-labelledby')) {
                    const heading = modal.querySelector('h1, h2, h3, [class*="title"]');
                    if (heading) {
                        if (!heading.id) heading.id = `koda-modal-title-${++modalTitleSequence}`;
                        modal.setAttribute('aria-labelledby', heading.id);
                    } else {
                        modal.setAttribute('aria-label', currentLanguage === 'it' ? 'Finestra di dialogo' : 'Dialog');
                    }
                }
            };

            const syncAccessibleModals = () => {
                const nextModal = getTopVisibleModal();
                if (nextModal) prepareAccessibleModal(nextModal);
                const hasBlockingSurface = Boolean(nextModal || document.querySelector('#side-menu.visible, #notifications-modal.visible'));
                document.body.classList.toggle('koda-scroll-locked', hasBlockingSurface);

                let focusOrigin = null;
                if (activeAccessibleModal && activeAccessibleModal !== nextModal) {
                    focusOrigin = modalFocusOrigins.get(activeAccessibleModal);
                    modalFocusOrigins.delete(activeAccessibleModal);
                }

                if (nextModal && nextModal !== activeAccessibleModal && !nextModal.contains(document.activeElement)) {
                    requestAnimationFrame(() => {
                        if (!nextModal.isConnected || getTopVisibleModal() !== nextModal) return;
                        if (focusOrigin?.isConnected && nextModal.contains(focusOrigin)) {
                            focusOrigin.focus();
                        } else {
                            const firstFocusable = getFocusableElements(nextModal)[0];
                            if (firstFocusable) {
                                firstFocusable.focus();
                            } else {
                                nextModal.tabIndex = -1;
                                nextModal.focus();
                            }
                        }
                    });
                } else if (!nextModal && focusOrigin?.isConnected) {
                    requestAnimationFrame(() => focusOrigin.isConnected && focusOrigin.focus());
                }
                activeAccessibleModal = nextModal;
            };

            const scheduleAccessibleModalSync = () => {
                if (modalSyncScheduled) return;
                modalSyncScheduled = true;
                queueMicrotask(() => {
                    modalSyncScheduled = false;
                    syncAccessibleModals();
                });
            };

            const modalObserver = new MutationObserver(scheduleAccessibleModalSync);
            modalObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

            document.addEventListener('keydown', (event) => {
                const modal = getTopVisibleModal();
                if (!modal) return;

                if (event.key === 'Escape') {
                    const closeControl = modal.querySelector('[data-action*="close"], [data-action="confirm-cancel"], .modal-close-btn, .review-modal-close');
                    if (closeControl) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                        closeControl.click();
                    }
                    return;
                }

                if (event.key !== 'Tab') return;
                const focusableElements = getFocusableElements(modal);
                if (focusableElements.length === 0) {
                    event.preventDefault();
                    modal.focus();
                    return;
                }

                const firstElement = focusableElements[0];
                const lastElement = focusableElements[focusableElements.length - 1];
                if (event.shiftKey && (document.activeElement === firstElement || !modal.contains(document.activeElement))) {
                    event.preventDefault();
                    lastElement.focus();
                } else if (!event.shiftKey && document.activeElement === lastElement) {
                    event.preventDefault();
                    firstElement.focus();
                }
            });

            const getStorageKey = () => `conversations_${currentUser.uid || 'guest'}`;

            // Le bolle "sta caricando" sono temporanee: non vanno salvate né ripristinate
            // (se l'app si chiude a metà risposta resterebbero bloccate per sempre).
            const withoutLoadingBubbles = source => {
                const clean = {};
                for (const [id, conversation] of Object.entries(source || {})) {
                    clean[id] = conversation && Array.isArray(conversation.messages)
                        ? { ...conversation, messages: conversation.messages.filter(message => message?.sender !== 'loading') }
                        : conversation;
                }
                return clean;
            };

            const loadConversations = () => {
                conversations = withoutLoadingBubbles(readStoredJSON(getStorageKey(), {}));
                const savedActiveId = readStoredValue(`activeConversationId_${currentUser.uid || 'guest'}`, null, value => value.length <= 200);
                activeConversationId = savedActiveId && conversations[savedActiveId] ? savedActiveId : null;

                if (Object.keys(conversations).length === 0 || !activeConversationId) {
                    startNewChat(false);
                }
            };

            const saveConversations = (newConversations) => {
                if (!writeStoredJSON(getStorageKey(), withoutLoadingBubbles(newConversations))) {
                    conversations = readStoredJSON(getStorageKey(), {});
                    return false;
                }
                conversations = newConversations;
                return true;
            };

            const saveActiveConversationId = () => {
                return writeStoredValue(`activeConversationId_${currentUser.uid || 'guest'}`, activeConversationId);
            }

            const startNewChat = (remountApp = true) => {
                const newId = `chat-${Date.now()}`;
                const t = translations[currentLanguage];
                conversations[newId] = { id: newId, title: t.newChatTitle, messages: [], timestamp: Date.now() };
                activeConversationId = newId;
                saveConversations(conversations);
                saveActiveConversationId();
                if (remountApp) {
                    renderView();
                }
                toggleSideMenu(false);
            };
            window.startNewKodaChat = () => startNewChat(true);

            const showToast = (message) => {
                // Disabilitato per richiesta
            };
            window.showToast = showToast;

            // Il modello AI locale è stato rimosso: si libera lo spazio dei modelli già scaricati.
            void (async () => {
                try {
                    const root = await navigator.storage?.getDirectory?.();
                    if (root?.entries) {
                        for await (const [name] of root.entries()) {
                            if (name.startsWith('koda-transformers-cache')) await root.removeEntry(name, { recursive: true }).catch(() => {});
                        }
                    }
                    if (window.caches?.delete) await caches.delete('transformers-cache');
                    ['koda-local-ai-model', 'koda-local-ai-downloaded-models-smollm2-v1', 'koda-local-ai-inflight', 'koda-local-ai-crashed']
                        .forEach(key => localStorage.removeItem(key));
                } catch (error) { /* pulizia non essenziale */ }
            })();

            // --- UI/UX: HAPTIC FEEDBACK ---
            const triggerHaptic = (type = 'light') => {
                if (!navigator.vibrate) return;
                try {
                    if (type === 'light') navigator.vibrate(10); // Tap leggero (es. switch tab)
                    if (type === 'medium') navigator.vibrate(25); // Tap medio (es. click bottone)
                    if (type === 'heavy') navigator.vibrate([30, 50, 30]); // Doppio tap (es. errore o eliminazione)
                    if (type === 'success') navigator.vibrate([15, 30, 15, 30, 20]); // Successo (es. aggiunto ai preferiti)
                } catch (e) { /* Ignora su dispositivi non supportati */ }
            };
            window.triggerHaptic = triggerHaptic;

            // --- UI/UX: SKELETON LOADERS ---
            const getSkeletonHTML = (mode = 'list', count = 6) => {
                let html = '';
                for (let i = 0; i < count; i++) {
                    if (mode === 'grid') {
                        html += `
                        <div class="skeleton-grid-card">
                            <div class="skeleton-box skeleton-grid-img"></div>
                            <div class="skeleton-box skeleton-grid-text"></div>
                            <div class="skeleton-box skeleton-grid-badge"></div>
                        </div>`;
                    } else {
                        html += `
                        <div class="skeleton-list-card">
                            <div class="skeleton-box skeleton-list-img"></div>
                            <div class="skeleton-box skeleton-list-content">
                                <div class="skeleton-box skeleton-list-title"></div>
                                <div class="skeleton-box skeleton-list-sub"></div>
                            </div>
                        </div>`;
                    }
                }
                return html;
            };

            // NUOVA FUNZIONE: Ottiene il nome tradotto di una categoria
            const getTranslatedCategoryName = (categoryId) => {
                const category = categories.find(c => c.id === categoryId);
                return category ? category.name[currentLanguage] : categoryId;
            };

            // NUOVO: Set di icone SVG custom a tema Koda AI (sostituiscono le emoji tradizionali)
            const KODA_ICON_PATHS = {
                multimodali: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
                testo: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="14" y2="18"/>',
                immagini: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="M21 15l-5-5L5 21"/>',
                video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2.5"/>',
                presentazioni: '<path d="M2 3h20"/><path d="M3 3v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V3"/><path d="M12 16v5"/><path d="M8 21h8"/>',
                codice: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
                audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
                automation: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
                browser: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
                playground: '<rect x="2" y="6" width="20" height="12" rx="3"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/>',
                agente: '<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M12 8V4.5"/><circle cx="12" cy="3.5" r="1.2"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9.5 17h5"/>',
                star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
                library: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
                featured: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M11 3 8 9l4 12 4-12-3-6"/><path d="M2 9h20"/>',
                sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
                clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
                free: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
                download: '<path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 21h14"/>',
                freemium: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
                paid: '<rect x="1" y="4" width="22" height="16" rx="2.5"/><line x1="1" y1="10" x2="23" y2="10"/>',
                tutorial: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
                education: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
                news: '<path d="M4 22a2 2 0 0 1-2-2v-9a1 1 0 0 1 1-1h3"/><path d="M6 22h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2"/><line x1="10" y1="7" x2="18" y2="7"/><line x1="10" y1="11" x2="18" y2="11"/><line x1="10" y1="15" x2="14" y2="15"/>',
                tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.1 2.1-2.2-.5-.5-2.2 2.2-2.1z"/>',
                categories: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
                compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
                bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
                globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
                trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
                heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
                heartOff: '<line x1="2" y1="2" x2="22" y2="22"/><path d="M16.5 16.5 12 21l-7-7c-1.5-1.45-3-3.2-3-5.5a5.5 5.5 0 0 1 2.14-4.35"/><path d="M8.76 3.1c1.15.22 2.13.78 3.24 1.9 1.5-1.5 2.74-2 4.5-2A5.5 5.5 0 0 1 22 8.5c0 2.12-1.3 3.78-2.67 5.17"/>',
                playlistAdd: '<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>',
                warning: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
                link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
                plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
                clapperboard: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
                wave: '<path d="M18 11V6a2 2 0 0 0-4 0v0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
                dot: '<circle cx="12" cy="12" r="4"/>'
            };
            // categoryId -> nome icona Koda
            const categoryEmojiMap = {
                'Multimodali': 'multimodali',
                'Testo': 'testo',
                'Immagini': 'immagini',
                'Video': 'video',
                'Presentazioni': 'presentazioni',
                'Codice': 'codice',
                'Audio': 'audio',
                'Automation Tools': 'automation',
                'Browser AI': 'browser',
                'AI Playground': 'playground',
                'Agenti AI': 'agente'
            };
            // Restituisce il markup SVG di un'icona Koda (size in px opzionale)
            const kodaIcon = (name, size) => {
                const paths = KODA_ICON_PATHS[name] || KODA_ICON_PATHS.dot;
                const dim = size ? ` width="${size}" height="${size}"` : '';
                return `<svg class="koda-icon" viewBox="0 0 24 24"${dim} aria-hidden="true">${paths}</svg>`;
            };
            window.kodaIcon = kodaIcon;
            const getCategoryEmoji = (categoryId) => kodaIcon(categoryEmojiMap[categoryId] || 'dot');


            // NEW FUNCTION: Get all tools (static + user's)
            window.getAllToolsForCurrentUser = () => { // Make it globally accessible for React
                const staticTools = window.getLocalizedToolsData(currentLanguage);
                const userTools = currentUser.userTools || []; // userTools now comes from currentUser (synced with Firestore)
                // Ensure user tools have localized descriptions if possible, or fallback
                const localizedUserTools = userTools.map(tool => ({
                    ...tool,
                    description: typeof tool.description === 'object' ? (tool.description[currentLanguage] || tool.description['en'] || '') : tool.description
                }));
                // Filtro per eliminare duplicati per id
                const allTools = [...staticTools, ...localizedUserTools];
                return allTools.filter((tool, idx, arr) => arr.findIndex(t => t.id === tool.id) === idx);
            };

            const normalizeCatalogMatchText = value => String(value ?? '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLocaleLowerCase()
                .replace(/[^a-z0-9]+/g, ' ')
                .trim();

            const CATALOG_TOOL_ALIASES = Object.freeze({
                'chat gpt': 'chatgpt',
                'gpt': 'chatgpt',
                'mid journey': 'midjourney',
                'mid journey ai': 'midjourney',
                'dall e': 'dall e',
                'dalle': 'dall e'
            });

            const getLocalizedCatalogField = (item, field) => {
                const value = item?.[field];
                if (typeof value === 'string') return value;
                if (value && typeof value === 'object' && !Array.isArray(value)) {
                    return value[currentLanguage] || value.it || value.en || '';
                }
                return '';
            };

            const getContentSearchText = item => [
                getLocalizedCatalogField(item, 'title'),
                getLocalizedCatalogField(item, 'description'),
                getLocalizedCatalogField(item, 'content'),
                ...(Array.isArray(item?.hashtags) ? item.hashtags : [])
            ].filter(Boolean).join(' ');

            const getExplicitContentToolIds = item => {
                const ids = [item?.mentionedToolId, item?.toolId, item?.relatedToolId];
                for (const field of ['mentionedToolIds', 'toolIds', 'relatedToolIds']) {
                    if (Array.isArray(item?.[field])) ids.push(...item[field]);
                }
                return [...new Set(ids.map(value => String(value || '')).filter(Boolean))];
            };

            const catalogTextContainsTerm = (normalizedText, normalizedTerm) => normalizedTerm.length >= 3
                && ` ${normalizedText} `.includes(` ${normalizedTerm} `);

            const contentMentionsTool = (item, tool, suppliedText = '') => {
                if (!item || !tool) return false;
                if (getExplicitContentToolIds(item).includes(String(tool.id))) return true;
                const normalizedText = normalizeCatalogMatchText(suppliedText || getContentSearchText(item));
                const normalizedName = normalizeCatalogMatchText(tool.name);
                if (catalogTextContainsTerm(normalizedText, normalizedName)) return true;
                return Object.entries(CATALOG_TOOL_ALIASES).some(([alias, canonical]) =>
                    canonical === normalizedName && catalogTextContainsTerm(normalizedText, alias));
            };

            const getMentionedToolsForContent = (item, suppliedText = '', maxItems = 6) => {
                const allTools = getAllToolsForCurrentUser();
                const explicitIds = getExplicitContentToolIds(item);
                const explicitTools = explicitIds.map(id => allTools.find(tool => String(tool.id) === id)).filter(Boolean);
                const matchedTools = allTools
                    .filter(tool => !explicitIds.includes(String(tool.id)) && contentMentionsTool(item, tool, suppliedText))
                    .sort((left, right) => String(right.name || '').length - String(left.name || '').length);
                return [...new Map([...explicitTools, ...matchedTools].map(tool => [String(tool.id), tool])).values()].slice(0, maxItems);
            };

            const getToolSpecializationTypes = tool => [...new Set((Array.isArray(tool?.specializations) ? tool.specializations : [])
                .map(item => normalizeCatalogMatchText(typeof item === 'string' ? item : item?.type))
                .filter(Boolean))];

            const getToolCapabilityKeys = tool => [...new Set((Array.isArray(tool?.specializations) ? tool.specializations : []).flatMap(item => {
                if (!item || typeof item !== 'object') return [];
                return Object.entries(item.capabilities || {})
                    .filter(([, enabled]) => enabled === true)
                    .map(([operation]) => `${normalizeCatalogMatchText(item.type)}:${operation}`);
            }))];

            const getToolUsageSignals = tool => [tool?.platform, tool?.platforms, tool?.bestFor]
                .flatMap(value => Array.isArray(value) ? value : [value])
                .map(value => typeof value === 'object' ? (value[currentLanguage] || value.it || value.en || '') : value)
                .map(normalizeCatalogMatchText)
                .filter(Boolean);

            const catalogSpecializationLabel = type => {
                const labels = {
                    audio: { it: 'audio', en: 'audio' }, automation: { it: 'automazione', en: 'automation' },
                    data: { it: 'dati', en: 'data' }, images: { it: 'immagini', en: 'images' },
                    video: { it: 'video', en: 'video' }, word: { it: 'testo', en: 'text' },
                    code: { it: 'codice', en: 'code' }, presentation: { it: 'presentazioni', en: 'presentations' }
                };
                return labels[type]?.[currentLanguage] || type;
            };

            const getExplainableRecommendations = (sourceTool, maxItems = 3) => {
                const explicitIds = new Set([
                    sourceTool?.recommendationId,
                    ...(Array.isArray(sourceTool?.recommendationIds) ? sourceTool.recommendationIds : [])
                ].map(value => String(value || '')).filter(Boolean));
                const sourceSpecializations = getToolSpecializationTypes(sourceTool);
                const sourceCapabilities = getToolCapabilityKeys(sourceTool);
                const sourceUsage = getToolUsageSignals(sourceTool);

                return getAllToolsForCurrentUser()
                    .filter(candidate => String(candidate.id) !== String(sourceTool.id))
                    .map(candidate => {
                        let score = 0;
                        const reasons = [];
                        if (explicitIds.has(String(candidate.id))) {
                            score += 500;
                            reasons.push(currentLanguage === 'it' ? 'selezione editoriale' : 'editorial selection');
                        }
                        if (candidate.category && candidate.category === sourceTool.category) {
                            score += 60;
                            reasons.push(currentLanguage === 'it'
                                ? `stessa categoria: ${getTranslatedCategoryName(candidate.category)}`
                                : `same category: ${getTranslatedCategoryName(candidate.category)}`);
                        }
                        const sharedSpecializations = getToolSpecializationTypes(candidate).filter(type => sourceSpecializations.includes(type));
                        if (sharedSpecializations.length) {
                            score += sharedSpecializations.length * 45;
                            reasons.push(`${currentLanguage === 'it' ? 'specializzazioni in comune' : 'shared specializations'}: ${sharedSpecializations.map(catalogSpecializationLabel).join(', ')}`);
                        }
                        const sharedCapabilities = getToolCapabilityKeys(candidate).filter(key => sourceCapabilities.includes(key));
                        if (sharedCapabilities.length) {
                            score += Math.min(sharedCapabilities.length, 6) * 6;
                            const operations = [...new Set(sharedCapabilities.map(key => key.split(':')[1]))];
                            const operationLabels = currentLanguage === 'it'
                                ? { create: 'creazione', read: 'lettura', edit: 'modifica' }
                                : { create: 'creation', read: 'reading', edit: 'editing' };
                            reasons.push(`${currentLanguage === 'it' ? 'capacità condivise' : 'shared capabilities'}: ${operations.map(operation => operationLabels[operation] || operation).join(', ')}`);
                        }
                        if (candidate.pricing && candidate.pricing === sourceTool.pricing) {
                            score += 12;
                            reasons.push(currentLanguage === 'it' ? 'stessa fascia di prezzo' : 'same pricing tier');
                        }
                        const sharedUsage = getToolUsageSignals(candidate).filter(signal => sourceUsage.includes(signal));
                        if (sharedUsage.length) {
                            score += 25;
                            reasons.push(currentLanguage === 'it' ? 'uso o piattaforma compatibile' : 'compatible use or platform');
                        }
                        return { tool: candidate, score, reasons };
                    })
                    .filter(item => item.score >= 25)
                    .sort((left, right) => right.score - left.score || String(left.tool.name).localeCompare(String(right.tool.name)))
                    .slice(0, maxItems);
            };

            const getRelevantPromptsForTool = tool => {
                const category = getTranslatedCategoryName(tool.category || 'AI');
                return currentLanguage === 'it' ? [
                    `Confronta ${tool.name} con le migliori alternative per ${category}, considerando capacità, prezzo, privacy e facilità d'uso.`,
                    `Crea un flusso di lavoro pratico con ${tool.name} per [obiettivo]. Indica input, passaggi, controlli e risultato atteso.`,
                    `Valuta se ${tool.name} è adatto a [caso d'uso]. Elenca requisiti, limiti, costi e una prova concreta da eseguire.`
                ] : [
                    `Compare ${tool.name} with the best alternatives for ${category}, considering capabilities, pricing, privacy, and ease of use.`,
                    `Create a practical workflow with ${tool.name} for [goal]. Specify inputs, steps, checks, and the expected result.`,
                    `Assess whether ${tool.name} fits [use case]. List requirements, limitations, costs, and one practical test to run.`
                ];
            };

            const buildToolConnectionsHTML = (tool, recommendations = getExplainableRecommendations(tool)) => {
                const relatedVideos = youtubeVideosData.filter(video => contentMentionsTool(video, tool)).slice(0, 3);
                const relatedNews = newsData.filter(item => contentMentionsTool(item, tool)).slice(0, 3);
                const prompts = getRelevantPromptsForTool(tool);
                const section = (icon, title, content) => content
                    ? `<section class="tool-connection-section"><h3 class="tool-connection-heading">${kodaIcon(icon, 18)} ${title}</h3><div class="tool-connection-grid">${content}</div></section>`
                    : '';
                const videosHTML = relatedVideos.map(video => {
                    const youtubeId = getYouTubeVideoId(video.youtubeUrl);
                    const thumbnail = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg` : safeImageSrc(video.thumbnailUrl || '');
                    return `<button class="tool-connection-card" data-action="open-video-detail" data-video-id="${escapeHTML(video.id)}"><img class="tool-connection-thumb" src="${thumbnail}" alt=""><span class="tool-connection-copy"><span class="tool-connection-kicker">Video</span><span class="tool-connection-title">${escapeHTML(getLocalizedCatalogField(video, 'title'))}</span></span></button>`;
                }).join('');
                const newsHTML = relatedNews.map(item => `<button class="tool-connection-card" data-action="open-news-detail" data-id="${escapeHTML(item.id)}"><img class="tool-connection-thumb" src="${safeImageSrc(item.imageUrl || 'https://i.postimg.cc/bN4DrwdT/Sfondo-website-koda.png')}" alt=""><span class="tool-connection-copy"><span class="tool-connection-kicker">News</span><span class="tool-connection-title">${escapeHTML(getLocalizedCatalogField(item, 'title'))}</span></span></button>`).join('');
                const promptsHTML = prompts.map(prompt => `<button class="tool-connection-card tool-prompt-card" data-action="copy-related-prompt" data-prompt="${escapeHTML(prompt)}"><span class="tool-connection-copy"><span class="tool-connection-kicker">${currentLanguage === 'it' ? 'Copia prompt' : 'Copy prompt'}</span><span class="tool-connection-title">${escapeHTML(prompt)}</span></span>${kodaIcon('copy', 18)}</button>`).join('');
                return `<div class="tool-connections">
                    ${section('video', currentLanguage === 'it' ? 'Video pertinenti' : 'Related videos', videosHTML)}
                    ${section('news', currentLanguage === 'it' ? 'News pertinenti' : 'Related news', newsHTML)}
                    ${section('prompt', currentLanguage === 'it' ? 'Prompt pronti' : 'Ready-to-use prompts', promptsHTML)}
                </div>`;
            };

            // ========================================
            // FUNZIONI PER GESTIRE LE COLLEZIONI
            // ========================================

            const saveCollections = (nextCollections = collections) => {
                if (!writeStoredJSON('collections', nextCollections)) return false;
                collections = nextCollections;
                return true;
            };

            const createCollection = (name, coverImage = null, toolIds = []) => {
                const newCollection = {
                    id: `collection-${Date.now()}`,
                    name: name,
                    coverImage: coverImage,
                    toolIds: Array.from(new Set(toolIds)),
                    createdAt: Date.now()
                };
                return saveCollections([...collections, newCollection]) ? newCollection : null;
            };

            const deleteCollection = (collectionId) => {
                return saveCollections(collections.filter(c => c.id !== collectionId));
            };

            const renameCollection = (collectionId, newName) => {
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return false;
                return saveCollections(collections.map(c => c.id === collectionId ? { ...c, name: newName } : c));
            };

            const updateCollectionCover = (collectionId, coverImage) => {
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return false;
                return saveCollections(collections.map(c => c.id === collectionId ? { ...c, coverImage } : c));
            };

            const addToolsToCollection = (collectionId, toolIds) => {
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return false;
                const nextToolIds = Array.from(new Set([...collection.toolIds, ...toolIds]));
                if (nextToolIds.length === collection.toolIds.length) return true;
                return saveCollections(collections.map(c => c.id === collectionId ? { ...c, toolIds: nextToolIds } : c));
            };

            const addToolToCollection = (collectionId, toolId) => addToolsToCollection(collectionId, [toolId]);

            const removeToolsFromCollection = (collectionId, toolIds) => {
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return false;
                const removedIds = new Set(toolIds);
                const nextToolIds = collection.toolIds.filter(id => !removedIds.has(id));
                if (nextToolIds.length === collection.toolIds.length) return true;
                return saveCollections(collections.map(c => c.id === collectionId ? { ...c, toolIds: nextToolIds } : c));
            };

            const removeToolFromCollection = async (collectionId, toolId, skipConfirm = false) => {
                if (!skipConfirm) {
                    const confirmed = await showConfirmModal({
                        title: currentLanguage === 'it' ? 'Rimuovi dalla collezione' : 'Remove from collection',
                        message: currentLanguage === 'it'
                            ? 'Vuoi rimuovere questa AI dalla collezione?'
                            : 'Do you want to remove this AI from the collection?',
                        icon: 'trash',
                        confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                        cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                    });

                    if (!confirmed) {
                        return false; // Annulla l'operazione
                    }
                }

                const collection = collections.find(c => c.id === collectionId);
                if (collection) {
                    return removeToolsFromCollection(collectionId, [toolId]);
                }
                return false;
            };

            const isToolInCollection = (collectionId, toolId) => {
                const collection = collections.find(c => c.id === collectionId);
                return collection ? collection.toolIds.includes(toolId) : false;
            };

            // NUOVO: Funzioni per la selezione multipla
            const toggleSelectionMode = () => {
                selectionMode = !selectionMode;
                selectedTools.clear();
                renderView();
            };

            const toggleToolSelection = (toolId) => {
                if (selectedTools.has(toolId)) {
                    selectedTools.delete(toolId);
                } else {
                    selectedTools.add(toolId);
                }

                // Aggiorna lo stato del pulsante Rimuovi
                const count = selectedTools.size;
                const removeBtn = document.querySelector('[data-action="remove-selected-from-collection"]');
                if (removeBtn) {
                    if (count === 0) {
                        removeBtn.setAttribute('disabled', 'true');
                    } else {
                        removeBtn.removeAttribute('disabled');
                    }
                }

                // Aggiorna visivamente la checkbox
                const checkboxes = document.querySelectorAll(`[data-action="toggle-tool-selection"][data-id="${toolId}"]`);
                checkboxes.forEach(cb => cb.classList.toggle('selected'));
            };

            const removeSelectedFromCollection = async () => {
                if (selectedTools.size === 0 || !activeCollectionId) return;

                const t = translations[currentLanguage];
                const count = selectedTools.size;
                const confirmed = await showConfirmModal({
                    title: currentLanguage === 'it' ? 'Rimuovi dalla collezione' : 'Remove from collection',
                    message: currentLanguage === 'it'
                        ? `Sei sicuro di voler rimuovere ${count} ${count === 1 ? 'elemento' : 'elementi'} da questa collezione?`
                        : `Do you want to remove ${count} ${count === 1 ? 'item' : 'items'} from this collection?`,
                    icon: 'trash',
                    confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                    cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                });

                if (!confirmed) return;

                if (!removeToolsFromCollection(activeCollectionId, selectedTools)) return;

                // Reset selezione
                selectedTools.clear();
                selectionMode = false;

                renderView();
            };

            const getCollectionById = (collectionId) => {
                return collections.find(c => c.id === collectionId);
            };

            // ===========================================================
            // SOCIAL LEGGERO: Condivisione tramite link (senza Firestore)
            // - Deep link a un tool:      ?tool=<id>
            // - Collezione condivisibile: ?c=<base64 del payload>
            // ===========================================================

            // URL base pulito (senza query/hash), per costruire i link condivisibili
            const getShareBaseUrl = () => `${window.location.origin}${window.location.pathname}`;

            // Codifica/decodifica base64 sicura per UTF-8
            const b64EncodeUnicode = (str) => {
                try { return btoa(unescape(encodeURIComponent(str))); }
                catch (e) { return ''; }
            };
            const b64DecodeUnicode = (str) => {
                try { return decodeURIComponent(escape(atob(str))); }
                catch (e) { return ''; }
            };

            // Link diretto alla scheda di un tool
            const buildToolShareLink = (toolId) => `${getShareBaseUrl()}?tool=${encodeURIComponent(toolId)}`;

            const buildVideoShareLink = (videoId) => `${getShareBaseUrl()}?video=${encodeURIComponent(videoId)}`;
            const buildNewsShareLink = (newsId) => `${getShareBaseUrl()}?news=${encodeURIComponent(newsId)}`;

            // Link di sola lettura di una collezione (dati incorporati nel link)
            const buildCollectionShareLink = (collection) => {
                const payload = { v: 1, n: collection.name, t: collection.toolIds || [] };
                if (collection.coverImage && !String(collection.coverImage).startsWith('data:')) {
                    payload.c = collection.coverImage; // includi cover solo se è un URL (non base64 pesante)
                }
                const encoded = b64EncodeUnicode(JSON.stringify(payload));
                return `${getShareBaseUrl()}?c=${encodeURIComponent(encoded)}`;
            };

            const normalizeSharedPlaylist = (data) => {
                if (!data || data.v !== 1 || typeof data.n !== 'string' || !Array.isArray(data.t)) return null;
                const name = data.n.trim().slice(0, 80);
                if (!name) return null;
                const knownVideoIds = new Set(youtubeVideosData.map(video => video.id));
                const videos = [...new Set(data.t
                    .filter(id => typeof id === 'string' && id.length <= 128 && knownVideoIds.has(id)))]
                    .slice(0, 100);
                return { v: 1, n: name, t: videos };
            };

            const buildPlaylistShareLink = (playlist) => {
                const payload = normalizeSharedPlaylist({ v: 1, n: playlist.name, t: playlist.videos || [] });
                if (!payload) return '';
                const encoded = b64EncodeUnicode(JSON.stringify(payload));
                return encoded ? `${getShareBaseUrl()}?p=${encodeURIComponent(encoded)}` : '';
            };

            const getMedianBridges = () => [window.median, window.gonative]
                .filter((bridge, index, bridges) => bridge && bridges.indexOf(bridge) === index);

            const SHORT_SHARE_CACHE_KEY = 'koda-short-share-links';
            const SHORT_SHARE_CACHE_LIMIT = 120;
            const SHORT_SHARE_MAX_URL_LENGTH = 5000;
            const SHORT_SHARE_API_URL = 'https://spoo.me/api/v1/shorten';
            const SHORT_SHARE_REQUEST_TIMEOUT = 8000;
            const pendingShortShareLinks = new Map();

            const hashShareUrl = (value, seed) => {
                let hash = seed;
                for (let index = 0; index < value.length; index += 1) {
                    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
                }
                return (hash >>> 0).toString(36);
            };

            const buildShortShareAlias = (url) => `K${hashShareUrl(url, 2166136261)}${hashShareUrl(url, 3339675911)}`;

            const normalizeShortShareUrl = (value) => {
                try {
                    const url = new URL(value);
                    if (url.protocol !== 'https:' || url.hostname !== 'spoo.me') return '';
                    if (!/^\/[A-Za-z0-9_-]{3,16}$/.test(url.pathname) || url.search || url.hash) return '';
                    return url.href;
                } catch (error) {
                    return '';
                }
            };

            const requestShortenerJSON = async (longUrl, alias = '') => {
                const controller = new AbortController();
                const timeoutId = window.setTimeout(() => controller.abort(), SHORT_SHARE_REQUEST_TIMEOUT);
                try {
                    const response = await fetch(SHORT_SHARE_API_URL, {
                        method: 'POST',
                        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                        body: JSON.stringify(alias ? { long_url: longUrl, alias } : { long_url: longUrl }),
                        credentials: 'omit',
                        referrerPolicy: 'no-referrer',
                        signal: controller.signal
                    });
                    let data = null;
                    try { data = await response.json(); }
                    catch (error) { /* risposta non JSON */ }
                    return { ok: response.ok, status: response.status, data };
                } finally {
                    window.clearTimeout(timeoutId);
                }
            };

            const cacheShortShareUrl = (longUrl, shortUrl) => {
                const cachedLinks = readStoredJSON(SHORT_SHARE_CACHE_KEY, []);
                const validLinks = Array.isArray(cachedLinks) ? cachedLinks : [];
                const nextLinks = [
                    { longUrl, shortUrl },
                    ...validLinks.filter(item => item && item.longUrl !== longUrl && normalizeShortShareUrl(item.shortUrl))
                ].slice(0, SHORT_SHARE_CACHE_LIMIT);
                writeStoredJSON(SHORT_SHARE_CACHE_KEY, nextLinks);
            };

            const createShortShareUrl = async (longUrl) => {
                if (typeof longUrl !== 'string' || longUrl.length === 0 || longUrl.length > SHORT_SHARE_MAX_URL_LENGTH) return '';

                const alias = buildShortShareAlias(longUrl);
                const customResult = await requestShortenerJSON(longUrl, alias);
                const customUrl = normalizeShortShareUrl(customResult.data?.short_url);
                if (customResult.ok && customResult.data?.long_url === longUrl && customUrl) return customUrl;
                if (customResult.status !== 409) return '';

                const generatedResult = await requestShortenerJSON(longUrl);
                const generatedUrl = normalizeShortShareUrl(generatedResult.data?.short_url);
                return generatedResult.ok && generatedResult.data?.long_url === longUrl ? generatedUrl : '';
            };

            const getShortShareUrl = async (longUrl) => {
                const cachedLinks = readStoredJSON(SHORT_SHARE_CACHE_KEY, []);
                if (Array.isArray(cachedLinks)) {
                    const cachedLink = cachedLinks.find(item => item?.longUrl === longUrl && normalizeShortShareUrl(item.shortUrl));
                    if (cachedLink) return normalizeShortShareUrl(cachedLink.shortUrl);
                }

                if (pendingShortShareLinks.has(longUrl)) return pendingShortShareLinks.get(longUrl);

                const pendingLink = createShortShareUrl(longUrl)
                    .then(shortUrl => {
                        if (shortUrl) cacheShortShareUrl(longUrl, shortUrl);
                        return shortUrl;
                    })
                    .catch(error => {
                        console.warn('Unable to create the short share link:', error);
                        return '';
                    })
                    .finally(() => pendingShortShareLinks.delete(longUrl));

                pendingShortShareLinks.set(longUrl, pendingLink);
                return pendingLink;
            };

            const shareViaMedian = async (text, url) => {
                for (const bridge of getMedianBridges()) {
                    if (typeof bridge.share?.sharePage !== 'function') continue;
                    try {
                        await Promise.resolve(bridge.share.sharePage({ url, text }));
                        return true;
                    } catch (error) {
                        console.warn('Median native share failed:', error);
                    }
                }
                return false;
            };

            const copyViaMedian = async (text) => {
                for (const bridge of getMedianBridges()) {
                    if (typeof bridge.clipboard?.set !== 'function') continue;
                    try {
                        await Promise.resolve(bridge.clipboard.set({ data: text }));
                        return true;
                    } catch (error) {
                        console.warn('Median native clipboard failed:', error);
                    }
                }
                return false;
            };

            // Nell'app Median usa il bridge nativo; browser e PWA usano Web Share.
            const shareViaSystem = async (title, text, url) => {
                const isIT = currentLanguage === 'it';
                if (await shareViaMedian(text, url)) return;
                try {
                    if (navigator.share) {
                        await navigator.share({ title, text, url });
                        return;
                    }
                } catch (e) {
                    // L'utente ha annullato la condivisione nativa: non mostrare errori
                    if (e && e.name === 'AbortError') return;
                }
                if (await copyViaMedian(url)) {
                    showToast(isIT ? 'Link copiato negli appunti!' : 'Link copied to clipboard!');
                    return;
                }
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(url);
                        showToast(isIT ? 'Link copiato negli appunti!' : 'Link copied to clipboard!');
                        return;
                    }
                } catch (e) { /* fallthrough */ }
                // Fallback finale: prompt manuale
                window.prompt(isIT ? 'Copia il link:' : 'Copy the link:', url);
            };

            let shortShareInProgress = false;
            const shareWithNeutralLink = async (title, text, longUrl) => {
                if (shortShareInProgress) return;
                shortShareInProgress = true;
                try {
                    const shortUrl = await getShortShareUrl(longUrl);
                    if (!shortUrl) {
                        showToast(currentLanguage === 'it'
                            ? 'Impossibile creare il link breve. Riprova tra poco.'
                            : 'Could not create the short link. Try again shortly.');
                        return;
                    }
                    await shareViaSystem(title, text, shortUrl);
                } finally {
                    shortShareInProgress = false;
                }
            };

            // Azione: condividi un tool
            const shareTool = (toolId) => {
                const tool = getAllToolsForCurrentUser().find(t => t.id === toolId);
                const isIT = currentLanguage === 'it';
                const name = tool ? tool.name : 'AI';
                const title = `Koda · ${name}`;
                const text = isIT ? `Dai un'occhiata a ${name} su Koda` : `Check out ${name} on Koda`;
                if (window.triggerHaptic) window.triggerHaptic('light');
                shareWithNeutralLink(title, text, buildToolShareLink(toolId));
            };

            // Azione: condividi una collezione (link di sola lettura)
            const shareCollection = (collectionId) => {
                const collection = getCollectionById(collectionId);
                if (!collection) return;
                const isIT = currentLanguage === 'it';
                const title = `Koda · ${collection.name}`;
                const text = isIT ? `Guarda la mia collezione "${collection.name}" su Koda` : `Check out my "${collection.name}" collection on Koda`;
                if (window.triggerHaptic) window.triggerHaptic('light');
                shareWithNeutralLink(title, text, buildCollectionShareLink(collection));
            };

            const shareVideo = (videoId) => {
                const video = youtubeVideosData.find(item => item.id === videoId);
                if (!video) return;
                const isIT = currentLanguage === 'it';
                if (window.triggerHaptic) window.triggerHaptic('light');
                shareWithNeutralLink(
                    `Koda · ${video.title}`,
                    isIT ? `Guarda "${video.title}" su Koda` : `Watch "${video.title}" on Koda`,
                    buildVideoShareLink(videoId)
                );
            };

            const shareNews = (newsId) => {
                const news = newsData.find(item => item.id === newsId);
                if (!news) return;
                const isIT = currentLanguage === 'it';
                const newsTitle = getLocalizedNewsValue(news, 'title');
                if (window.triggerHaptic) window.triggerHaptic('light');
                shareWithNeutralLink(
                    `Koda · ${newsTitle}`,
                    isIT ? `Leggi "${newsTitle}" su Koda` : `Read "${newsTitle}" on Koda`,
                    buildNewsShareLink(newsId)
                );
            };

            const sharePlaylist = (playlistId) => {
                const playlist = readStoredJSON('video-playlists', []).find(item => item.id === playlistId);
                if (!playlist) return;
                const url = buildPlaylistShareLink(playlist);
                if (!url) return;
                const isIT = currentLanguage === 'it';
                if (window.triggerHaptic) window.triggerHaptic('light');
                shareWithNeutralLink(
                    `Koda · ${playlist.name}`,
                    isIT ? `Guarda la playlist "${playlist.name}" su Koda` : `Watch the "${playlist.name}" playlist on Koda`,
                    url
                );
            };

            const decodeSharedPlaylist = (encoded) => {
                try {
                    return normalizeSharedPlaylist(JSON.parse(b64DecodeUnicode(decodeURIComponent(encoded))));
                } catch (error) {
                    return null;
                }
            };

            const openSharedPlaylistModal = (data) => {
                const playlist = normalizeSharedPlaylist(data);
                if (!playlist) return;
                const isIT = currentLanguage === 'it';
                const videos = playlist.t.map(id => youtubeVideosData.find(video => video.id === id)).filter(Boolean);
                const videoCountText = videos.length === 1 ? '1 video' : `${videos.length} ${isIT ? 'video' : 'videos'}`;
                const videosHTML = videos.length
                    ? videos.map(video => {
                        const youtubeId = getYouTubeVideoId(video.youtubeUrl);
                        const youtubeUrl = youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : '';
                        return `<div class="video-card" style="display:flex;flex-direction:column;align-self:start;padding:0;background:var(--Koda-bg-light);border-radius:8px;overflow:hidden;">
                            ${youtubeId ? `<img src="https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg" alt="${escapeHTML(video.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;">` : ''}
                            <div style="padding:12px;display:flex;flex-direction:column;gap:10px;">
                                <strong style="font-size:14px;line-height:1.35;">${escapeHTML(video.title)}</strong>
                                <button class="button" data-action="watch-youtube-video" data-url="${safeHref(youtubeUrl)}" ${youtubeUrl ? '' : 'disabled'} style="margin-top:auto;padding:8px;">${isIT ? 'Guarda' : 'Watch'}</button>
                            </div>
                        </div>`;
                    }).join('')
                    : `<div id="empty-state" style="grid-column:1/-1;">${isIT ? 'Questa playlist non contiene video disponibili.' : 'This playlist has no available videos.'}</div>`;

                window.pendingSharedPlaylist = playlist;
                el.modalContainer.insertAdjacentHTML('beforeend', `
                    <div id="shared-playlist-modal" class="modal-overlay visible">
                        <div class="modal-content" style="max-width:760px;max-height:calc(100dvh - 32px);overflow-y:auto;">
                            <button class="modal-close-btn" data-action="close-shared-playlist">×</button>
                            <div style="margin-bottom:20px;padding-right:36px;">
                                <div style="font-size:12px;font-weight:800;color:var(--Koda-accent);text-transform:uppercase;">${isIT ? 'Playlist condivisa' : 'Shared playlist'}</div>
                                <h2 style="margin:8px 0 4px;">${escapeHTML(playlist.n)}</h2>
                                <p style="color:var(--Koda-text-secondary);margin:0;">${videoCountText}</p>
                            </div>
                            <div class="video-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));align-items:start;gap:16px;min-height:0;">${videosHTML}</div>
                            <button class="button" data-action="save-shared-playlist" style="width:100%;margin-top:20px;background:var(--Koda-accent);color:#000;">${isIT ? 'Salva playlist' : 'Save playlist'}</button>
                        </div>
                    </div>`);
                history.pushState({ modal: 'shared-playlist' }, '', '');
            };

            const saveSharedPlaylist = () => {
                const playlist = normalizeSharedPlaylist(window.pendingSharedPlaylist);
                if (!playlist) return;
                const playlists = readStoredJSON('video-playlists', []);
                playlists.push({ id: `playlist-${Date.now()}`, name: playlist.n, videos: playlist.t });
                if (!writeStoredJSON('video-playlists', playlists)) return;
                window.pendingSharedPlaylist = null;
                document.getElementById('shared-playlist-modal')?.remove();
                if (window.triggerHaptic) window.triggerHaptic('medium');
                showToast(currentLanguage === 'it' ? `Playlist "${playlist.n}" salvata!` : `Playlist "${playlist.n}" saved!`);
            };

            // Decodifica i dati di una collezione condivisa dal parametro URL
            const decodeSharedCollection = (encoded) => {
                const json = b64DecodeUnicode(decodeURIComponent(encoded));
                if (!json) return null;
                try {
                    const data = JSON.parse(json);
                    if (!data || typeof data.n !== 'string' || !Array.isArray(data.t)) return null;
                    // Sanifica: accetta solo stringhe come id
                    data.t = data.t.filter(id => typeof id === 'string').slice(0, 200);
                    return data;
                } catch (e) { return null; }
            };

            // Modale di sola lettura per una collezione condivisa
            const openSharedCollectionModal = (data) => {
                const isIT = currentLanguage === 'it';
                const allTools = getAllToolsForCurrentUser();
                const sharedTools = data.t.map(id => allTools.find(t => t.id === id)).filter(Boolean);
                const count = sharedTools.length;
                const sharedNameHTML = escapeHTML(data.n);
                const countText = count === 1
                    ? (isIT ? '1 strumento' : '1 tool')
                    : `${count} ${isIT ? 'strumenti' : 'tools'}`;

                const logoUrl = currentTheme === 'light'
                    ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                    : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';
                const coverHTML = data.c
                    ? `<img src="${safeImageSrc(data.c)}" alt="${sharedNameHTML}" style="width: 100%; height: 100%; object-fit: cover;">`
                    : `<img src="${logoUrl}" alt="Koda" style="width: 100%; height: 100%; object-fit: cover; background: var(--Koda-card);">`;

                const toolsHTML = sharedTools.length > 0
                    ? sharedTools.map(tool => createListCard(tool, 'shared-collection')).join('')
                    : `<div id="empty-state" style="padding: 40px 20px; text-align: center; color: var(--Koda-text-secondary);">${isIT ? 'Nessuno strumento disponibile in questa collezione.' : 'No available tools in this collection.'}</div>`;

                // Salva i dati in attesa di un eventuale salvataggio dell'utente
                window.pendingSharedCollection = data;

                const modalHTML = `
                <div id="shared-collection-modal" class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 10007; align-items: flex-start; padding: 0; overflow-y: auto;">
                    <div style="width: 100%; max-width: 600px; margin: 0 auto; min-height: 100vh; display: flex; flex-direction: column;">
                        <div style="position: sticky; top: 0; background: var(--Koda-bg); padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; z-index: 10; border-bottom: 1px solid rgba(128,128,128,0.1);">
                            <span style="font-size: 12px; font-weight: 800; color: var(--Koda-accent); text-transform: uppercase; letter-spacing: 1px; display: inline-flex; align-items: center; gap: 6px;">${kodaIcon('link', 14)} ${isIT ? 'Collezione condivisa' : 'Shared collection'}</span>
                            <button data-action="close-shared-collection" style="background: none; border: none; color: var(--Koda-text-secondary); font-size: 32px; cursor: pointer; line-height: 1;">&times;</button>
                        </div>
                        <div style="padding: 24px 20px 12px;">
                            <div style="display: flex; align-items: center; gap: 16px;">
                                <div style="width: 88px; height: 88px; border-radius: 12px; overflow: hidden; flex-shrink: 0; box-shadow: 0 8px 24px rgba(0,0,0,0.3);">${coverHTML}</div>
                                <div style="min-width: 0;">
                                    <h1 style="font-size: 26px; font-weight: 900; margin: 0 0 4px 0; color: var(--Koda-text); word-break: break-word;">${sharedNameHTML}</h1>
                                    <div style="font-size: 13px; color: var(--Koda-text-secondary);">${countText}</div>
                                </div>
                            </div>
                            <button data-action="save-shared-collection" style="width: 100%; margin-top: 20px; padding: 14px; border-radius: 500px; background-color: var(--Koda-accent); color: #000; font-size: 15px; font-weight: 800; border: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px;">
                                ${kodaIcon('plus', 17)} ${isIT ? 'Salva nelle mie collezioni' : 'Save to my collections'}
                            </button>
                        </div>
                        <div class="list-container" style="padding: 8px 16px 40px;">
                            ${toolsHTML}
                        </div>
                    </div>
                </div>`;
                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
                history.pushState({ modal: 'shared-collection' }, '', '');
            };

            // Salva una collezione condivisa tra le proprie
            const saveSharedCollection = () => {
                const data = window.pendingSharedCollection;
                if (!data) return;
                const isIT = currentLanguage === 'it';
                const newCollection = createCollection(data.n, data.c || null, data.t);
                if (!newCollection) return;
                window.pendingSharedCollection = null;
                if (window.triggerHaptic) window.triggerHaptic('medium');
                showToast(isIT ? `"${data.n}" salvata nelle tue collezioni!` : `"${data.n}" saved to your collections!`);
                const modal = document.getElementById('shared-collection-modal');
                if (modal) modal.remove();
            };

            // Gestione dei deep link all'avvio dell'app
            const handleDeepLinks = () => {
                const params = new URLSearchParams(window.location.search);
                const toolId = params.get('tool');
                const videoId = params.get('video');
                const newsId = params.get('news');
                const sharedCollection = params.get('c');
                const sharedPlaylist = params.get('p');

                // Pulisci i parametri dall'URL per non riaprire i modali al refresh/navigazione
                const cleanUrl = () => {
                    const url = getShareBaseUrl() + (window.location.hash || '');
                    history.replaceState(history.state, '', url);
                };

                if (toolId) {
                    cleanUrl();
                    setTimeout(() => window.openDetailModal(toolId), 300);
                    return;
                }
                if (videoId) {
                    const video = youtubeVideosData.find(item => item.id === videoId);
                    cleanUrl();
                    if (video) {
                        setTimeout(() => window.openVideoDetailPage(videoId), 300);
                    } else {
                        showToast(currentLanguage === 'it' ? 'Video non disponibile.' : 'Video unavailable.');
                    }
                    return;
                }
                if (newsId) {
                    const news = newsData.find(item => item.id === newsId);
                    cleanUrl();
                    if (news) {
                        setTimeout(() => {
                            const trigger = document.createElement('button');
                            trigger.hidden = true;
                            trigger.dataset.action = 'open-news-detail';
                            trigger.dataset.id = newsId;
                            document.body.appendChild(trigger);
                            trigger.click();
                            trigger.remove();
                        }, 300);
                    } else {
                        showToast(currentLanguage === 'it' ? 'Notizia non disponibile.' : 'News item unavailable.');
                    }
                    return;
                }
                if (sharedCollection) {
                    const data = decodeSharedCollection(sharedCollection);
                    cleanUrl();
                    if (data) {
                        setTimeout(() => openSharedCollectionModal(data), 300);
                    } else {
                        showToast(currentLanguage === 'it' ? 'Link della collezione non valido.' : 'Invalid collection link.');
                    }
                    return;
                }
                if (sharedPlaylist) {
                    const data = decodeSharedPlaylist(sharedPlaylist);
                    cleanUrl();
                    if (data) {
                        setTimeout(() => openSharedPlaylistModal(data), 300);
                    } else {
                        showToast(currentLanguage === 'it' ? 'Link della playlist non valido.' : 'Invalid playlist link.');
                    }
                }
            };

            const getPricingBadgeHTML = (pricing) => {
                if (!pricing) return '';
                const t = translations[currentLanguage];
                const icons = {
                    free: kodaIcon('free'),
                    freemium: kodaIcon('freemium'),
                    paid: kodaIcon('paid')
                };
                const labels = {
                    free: t.pricingFree,
                    freemium: t.pricingFreemium,
                    paid: t.pricingPaid
                };
                if (!Object.hasOwn(icons, pricing)) return '';
                return `<span class="pricing-badge ${pricing}">${icons[pricing]} ${labels[pricing]}</span>`;
            };

            // Helper function to generate category badge HTML for videos
            const getCategoryBadgeHTML = (category) => {
                if (!category) return '';
                const t = translations[currentLanguage];
                const icons = {
                    tutorial: kodaIcon('tutorial'),
                    education: kodaIcon('education'),
                    development: kodaIcon('codice'),
                    news: kodaIcon('news')
                };
                const labels = {
                    tutorial: t.categoryTutorial,
                    education: t.categoryEducation,
                    development: t.categoryDevelopment,
                    news: t.categoryNews
                };
                if (!Object.hasOwn(icons, category)) return '';
                return `<span class="category-badge ${category}">${icons[category]} ${labels[category]}</span>`;
            };

            // Modified createGridCard to optionally show an edit icon and specify its action
            const createGridCard = (tool, context, options = {}) => {
                let editIconHTML = '';
                let removeIconHTML = '';
                let selectionCheckboxHTML = '';
                const isUserTool = tool.id.startsWith('user-');
                const t = translations[currentLanguage];
                const toolIdAttr = escapeHTML(tool.id);
                const toolNameHTML = escapeHTML(tool.name);
                const toolLogoSrc = safeImageSrc(tool.logoUrl);

                // NUOVO: Mostra checkbox in modalità selezione per collezioni
                if (context === 'collection' && selectionMode) {
                    const isSelected = selectedTools.has(tool.id);
                    selectionCheckboxHTML = `<div class="selection-checkbox ${isSelected ? 'selected' : ''}" data-action="toggle-tool-selection" data-id="${toolIdAttr}">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                    </div>`;
                }

                // NUOVO: Mostra pulsante X per rimuovere dai preferiti
                if (context === 'favorites') {
                    removeIconHTML = `<div class="remove-favorite-icon" data-action="toggle-favorite" data-id="${toolIdAttr}" title="${t.detailModalRemoveFavorite}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></div>`;
                }
                // NUOVO: Mostra pulsante X per rimuovere dalla collezione (solo se non in modalità selezione)
                else if (context === 'collection' && !selectionMode) {
                    removeIconHTML = `<div class="remove-favorite-icon" data-action="remove-from-collection" data-id="${toolIdAttr}" title="${currentLanguage === 'it' ? 'Rimuovi dalla collezione' : 'Remove from collection'}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></div>`;
                }

                // Mostra icona di rimozione per guest users (app custom locali)
                if (!currentUser.uid && tool.id.startsWith('guest-')) {
                    editIconHTML = `<div class="edit-icon" data-action="remove-guest-tool" data-id="${toolIdAttr}" title="Rimuovi">&times;</div>`;
                }

                const cardClass = selectionMode && context === 'collection' ? 'tool-card-grid stagger-item selectable' : 'tool-card-grid stagger-item';
                const pricingHTML = getPricingBadgeHTML(tool.pricing);
                const newBadgeHTML = isToolNew(tool) ? `<div class="new-badge-overlay">${t.newBadge || 'NEW'}</div>` : '';
                return `<div class="${cardClass}" data-id="${toolIdAttr}"><div class="logo-container"><img src="${toolLogoSrc}" class="tool-logo" alt="${toolNameHTML}" loading="lazy">${newBadgeHTML}${selectionCheckboxHTML}${removeIconHTML}${editIconHTML}</div><div class="tool-name">${toolNameHTML}</div>${pricingHTML}</div>`;
            };

            const createListCard = (tool, context) => {
                const isUserTool = tool.id.startsWith('user-');
                const isFavorited = currentUser.favorites.includes(tool.id);
                const t = translations[currentLanguage];
                const toolIdAttr = escapeHTML(tool.id);
                const toolNameHTML = escapeHTML(tool.name);
                const toolLogoSrc = safeImageSrc(tool.logoUrl);

                // NUOVO: Mostra checkbox in modalità selezione per collezioni
                let favoriteIconHTML = '';
                if (context === 'collection' && selectionMode) {
                    const isSelected = selectedTools.has(tool.id);
                    favoriteIconHTML = `<div class="selection-checkbox-list ${isSelected ? 'selected' : ''}" data-action="toggle-tool-selection" data-id="${toolIdAttr}">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                    </div>`;
                }
                // NUOVO: Mostra X invece di cuore nei preferiti
                else if (context === 'favorites') {
                    favoriteIconHTML = `<div class="remove-favorite-icon-list" data-action="toggle-favorite" data-id="${toolIdAttr}" title="${t.detailModalRemoveFavorite}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></div>`;
                }
                // NUOVO: Mostra X per rimuovere dalla collezione
                else if (context === 'collection') {
                    favoriteIconHTML = `<div class="remove-favorite-icon-list" data-action="remove-from-collection" data-id="${toolIdAttr}" title="${currentLanguage === 'it' ? 'Rimuovi dalla collezione' : 'Remove from collection'}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></div>`;
                }
                else {
                    favoriteIconHTML = `<div class="favorite-icon ${isFavorited ? 'favorited' : ''}" data-action="toggle-favorite" data-id="${toolIdAttr}">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                        </svg>
                    </div>`;
                }

                let editIconHTML = '';
                // Mostra l'icona di rimozione per le app custom degli utenti non loggati
                if (!currentUser.uid && tool.id.startsWith('guest-')) {
                    editIconHTML = `<div class="edit-icon" data-action="remove-guest-tool" data-id="${toolIdAttr}" title="Rimuovi">&times;</div>`;
                }
                const adminEditBtnHTML = (kodaAdmin && kodaAdmin.isAdmin() && !tool.id.startsWith('guest-') && !isUserTool)
                    ? `<button type="button" class="koda-admin-inline-edit" data-action="admin-edit-tool" data-id="${toolIdAttr}" title="${currentLanguage === 'it' ? 'Modifica AI (Admin)' : 'Edit AI (Admin)'}" aria-label="${currentLanguage === 'it' ? 'Modifica AI' : 'Edit AI'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>`
                    : '';

                const pricingHTML = getPricingBadgeHTML(tool.pricing);
                const newBadgeHTML = isToolNew(tool) ? `<div class="new-badge-overlay" style="font-size: 8px; padding: 1px 4px; top: 4px; left: 4px;">${t.newBadge || 'NEW'}</div>` : '';
                const isSelectedInCollection = context === 'collection' && selectionMode && selectedTools.has(tool.id);
                const extraClass = isSelectedInCollection ? ' selected' : '';
                return `<div class="tool-card-list stagger-item${extraClass}" data-id="${toolIdAttr}"><div class="logo-container"><img src="${toolLogoSrc}" class="tool-logo" alt="${toolNameHTML}" loading="lazy">${newBadgeHTML}${editIconHTML}</div><div class="info"><div class="tool-name">${toolNameHTML}</div><div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;"><div class="tool-subtext">${getTranslatedCategoryName(tool.category)}</div>${pricingHTML}</div></div>${adminEditBtnHTML}${favoriteIconHTML}</div>`;
            };

            const createCategoryCard = (category) => {
                const currentTools = window.getLocalizedToolsData(currentLanguage);
                const toolForLogo = currentTools.find(t => t.category === category.id) || { logoUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAAcBAMAAACAI8KnAAAAFVBMVEX///+ZmZkZGRlZWVmRkZEAAABGRkb6Me63AAAAHElEQVR4AWMYUCBkwKyIxHVNYAsZVFyEIwcSAADWIQrDIppSoAAAAABJRU5ErkJggg==' }; // Fallback per logo
                // Usa category.id per il filtro e category.name per la visualizzazione
                return `<div class="category-card stagger-item" style="background-color: ${category.color};" data-action="set-explore-filter" data-filter-type="category" data-filter-value="${category.id}"><h3>${category.name[currentLanguage]}</h3><div class="logo-container"><img src="${toolForLogo.logoUrl}" class="tool-logo" loading="lazy"></div></div>`;
            };
            const createCountryCard = (country) => `<div class="category-card stagger-item" style="background-color: #333;" data-action="set-explore-filter" data-filter-type="country" data-filter-value="${country.name}"><h3 style="font-size: 24px;">${country.flag} ${country.name}</h3></div>`;

            window.openDetailModal = async (toolId, addToHistory = true) => {
                // NUOVO: Aggiungi alla cronologia del browser
                if (addToHistory) {
                    history.pushState({ modal: 'detail', toolId: toolId, page: currentView }, '', '');
                }

                // Mostra un caricamento immediato per una migliore UX
                el.modalContainer.innerHTML = `
                <div id="detail-modal" class="modal-overlay visible">
                    <div class="modal-content" style="display: flex; align-items: center; justify-content: center; min-height: 200px;">
                        <div class="chat-bubble loading"><span></span><span></span><span></span></div>
                    </div>
                </div>
            `;

                let tool = null;

                // 1. Cerca lo strumento nella lista locale dell'utente corrente
                const localTools = getAllToolsForCurrentUser();
                tool = localTools.find(t => t.id === toolId);

                // 2. Se non è stato trovato ed è un'app utente, recuperala da Firestore
                if (!tool && toolId && toolId.startsWith('user-')) {
                    try {
                        // L'ID dell'utente che ha creato l'app è incorporato nell'ID dell'app stessa
                        const creatorId = toolId.split('-')[1];
                        if (creatorId) {
                            const userDocRef = doc(db, "users", creatorId);
                            const userDocSnap = await getDoc(userDocRef);
                            if (userDocSnap.exists()) {
                                const creatorTools = userDocSnap.data().userTools || [];
                                const remoteTool = creatorTools.find(t => t.id === toolId);
                                if (remoteTool) {
                                    // Traduci la descrizione prima di assegnarla
                                    const description = typeof remoteTool.description === 'object'
                                        ? (remoteTool.description[currentLanguage] || remoteTool.description['en'])
                                        : remoteTool.description;
                                    tool = { ...remoteTool, description };
                                }
                            }
                        }
                    } catch (error) {
                        console.error("Errore nel recupero dello strumento remoto:", error);
                    }
                }

                // 3. Se lo strumento non è ancora stato trovato, esci
                if (!tool) {
                    showToast("Dettagli dello strumento non trovati.");
                    closeModal();
                    return;
                }

                // NUOVO: Registra lo strumento nella cronologia "Visti di recente"
                trackRecentlyViewed(toolId);

                // 4. Ora che abbiamo lo strumento, costruisci e renderizza il modale completo
                const t = translations[currentLanguage];
                const isFavorited = currentUser.favorites.includes(toolId);
                const isUserTool = tool.id.startsWith('user-');
                const isMyUserTool = isUserTool && tool.id.includes(currentUser.uid); // Controlla se è la MIA app custom
                const isUserFeatured = isMyUserTool && currentUser.userFeaturedTools?.includes(toolId);
                const toolIdAttr = escapeHTML(tool.id);
                const toolNameHTML = escapeHTML(tool.name);
                const toolDescriptionHTML = escapeHTML(tool.description);
                const toolCountryHTML = escapeHTML(tool.country || 'N/A');
                const toolCategoryHTML = escapeHTML(getTranslatedCategoryName(tool.category || 'N/A'));
                const toolWebsiteHref = safeHref(tool.website);
                const keyFeatures = normalizeToolKeyFeatures(tool.keyFeatures, currentLanguage);
                const featuresStatus = keyFeatures.length
                    ? String(keyFeatures.length)
                    : (currentLanguage === 'it' ? 'In verifica' : 'Under review');
                const featuresContentHTML = keyFeatures.length
                    ? `<ul class="tool-features-list">${keyFeatures.map(feature => `<li>${escapeHTML(feature)}</li>`).join('')}</ul>`
                    : `<div class="tool-features-empty">${currentLanguage === 'it' ? 'Le feature di questo strumento sono in fase di verifica.' : 'This tool’s features are being verified.'}</div>`;
                const featuresHTML = `
                    <details class="tool-features">
                        <summary><span>Features</span><span class="tool-features-count">${featuresStatus}</span></summary>
                        ${featuresContentHTML}
                    </details>`;

                const recommendations = getExplainableRecommendations(tool);
                const connectionsHTML = buildToolConnectionsHTML(tool, recommendations);

                let userToolActionsHTML = '';
                // I pulsanti di modifica/evidenza appaiono solo se sono loggato e sto guardando una delle MIE app custom
                if (isMyUserTool && currentUser.isPrivileged) {
                    userToolActionsHTML = `<button class="button" data-action="toggle-user-featured" data-id="${toolIdAttr}">${isUserFeatured ? t.unmarkAsFeatured : t.markAsFeatured}</button>`;
                }
                const adminDetailActionHTML = (kodaAdmin && kodaAdmin.isAdmin() && !isUserTool && !tool.id.startsWith('guest-'))
                    ? `<button type="button" class="button koda-admin-detail-btn" data-action="admin-edit-tool" data-id="${toolIdAttr}">${currentLanguage === 'it' ? 'Modifica AI (Admin)' : 'Edit AI (Admin)'}</button>`
                    : '';

                // Recupera il colore della categoria per l'Ambient Glow
                const categoryObj = categories.find(c => c.id === tool.category) || { color: 'var(--Koda-accent)' };
                const ambientColor = categoryObj.color;

                const modalHTML = `
                <div id="detail-modal" class="modal-overlay visible">
                    <div class="modal-content" style="position: relative; overflow: hidden; background: linear-gradient(180deg, rgba(40,40,40,0.8) 0%, var(--Koda-card) 100%);">
                        <div class="ambient-glow" style="background-color: ${ambientColor};"></div>
                        <button class="modal-close-btn" data-action="close-modal" style="z-index: 10;">×</button>
                        <div id="detail-content" style="position: relative; z-index: 2;">
                            <h2>${toolNameHTML}</h2>
                            <p>${toolDescriptionHTML}</p>
                            <div class="detail-tags">
                                <span class="tag" style="display:inline-flex;align-items:center;gap:5px;">${kodaIcon('globe')} ${toolCountryHTML}</span>
                                <span class="tag">${toolCategoryHTML}</span>
                                ${tool.pricing ? getPricingBadgeHTML(tool.pricing) : ''}
                            </div>
                            ${featuresHTML}
                            <div class="detail-actions">
                                ${userToolActionsHTML}
                                <button class="button" data-action="toggle-favorite" data-id="${toolIdAttr}">${isFavorited ? t.detailModalRemoveFavorite : t.detailModalAddFavorite}</button>
                                <button class="button koda-detail-collection-btn" data-action="add-to-collection" data-tool-id="${toolIdAttr}">${t.addToCollection}</button>
                                <a href="${toolWebsiteHref}" target="_blank" rel="noopener noreferrer" class="button" style="text-decoration: none; display: flex; justify-content: center; align-items: center; background: #8b5cf6; color: white;">${t.visitWebsite}</a>
                                <button class="button" data-action="share-tool" data-id="${toolIdAttr}" style="display: flex; justify-content: center; align-items: center; gap: 8px; background: rgba(128,128,128,0.18); color: var(--Koda-text);">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                                    ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                                </button>
                                ${adminDetailActionHTML}
                            </div>
                            ${connectionsHTML}
                        </div>
                    </div>
                </div>`;
                el.modalContainer.innerHTML = modalHTML;

                // NUOVO: Inizializza lo stato del pulsante "Aggiungi a collezione"
                setTimeout(() => {
                    updateAddToCollectionButton(toolId);
                }, 100);
            };

            let ignoreNextPopstate = false;
            const closeModal = () => {
                el.modalContainer.innerHTML = '';
                closeUserProfileDropdown();

                // NUOVO: Se c'è uno stato modale nella cronologia, torna indietro
                if (window.history.state && window.history.state.modal) {
                    ignoreNextPopstate = true;
                    setTimeout(() => { ignoreNextPopstate = false; }, 150);
                    if (window.history.state.fromSettingsMenu) {
                        window.history.go(-2);
                    } else {
                        window.history.back();
                    }
                }
            };

            // --- LOGICA MINI-PLAYER GLOBALE ---
            window.activeMiniPlayerVideoId = null; // Traccia quale video sta suonando

            window.closeMiniPlayer = () => {
                const player = document.getElementById('koda-mini-player');
                const container = document.getElementById('mini-player-iframe-container');
                if (player) player.classList.remove('visible');
                // Aspetta l'animazione poi svuota per fermare l'audio
                setTimeout(() => { if (container) container.innerHTML = ''; }, 300);
                window.activeMiniPlayerVideoId = null;
            };

            window.restoreVideoDetail = () => {
                // Chiude il mini player e riapre la pagina grande dello stesso video
                if (!window.activeMiniPlayerVideoId) return;
                const vidToRestore = window.activeMiniPlayerVideoId;
                window.closeMiniPlayer();
                window.openVideoDetailPage(vidToRestore);
            };

            window.activateMiniPlayer = (videoIdFromUrl, fullVideoId) => {
                const player = document.getElementById('koda-mini-player');
                const container = document.getElementById('mini-player-iframe-container');
                if (!player || !container || !/^[A-Za-z0-9_-]{6,20}$/.test(videoIdFromUrl)) return;

                // Crea un nuovo iframe autoplay per il mini player
                container.innerHTML = `
                    <iframe 
                        style="width: 100%; height: 100%; border: none;"
                        src="https://www.youtube.com/embed/${videoIdFromUrl}?autoplay=1&enablejsapi=1" 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowfullscreen>
                    </iframe>
                `;
                window.activeMiniPlayerVideoId = fullVideoId;
                player.classList.add('visible');
                if (window.triggerHaptic) window.triggerHaptic('light');
            };
            // ----------------------------------

            // NUOVO: Funzione per aprire il modale di dettaglio video
            // MODIFICATO: Ora apre una pagina invece di un modale
            window.openVideoDetailPage = (videoId, addToHistory = true) => {
                // Chiude eventuali overlay di dettaglio playlist prima di aprire il video
                document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                const cinemaFab = document.getElementById('cinema-fab-btn');
                if (cinemaFab) cinemaFab.style.display = 'none';

                // Se apriamo un video a schermo intero, chiudiamo il mini player (se era acceso)
                if (window.activeMiniPlayerVideoId) {
                    window.closeMiniPlayer();
                }

                // Salva l'ID del video corrente
                window.currentVideoId = videoId;

                // Cambia vista a video-detail
                currentView = 'video-detail';

                // NUOVO: Aggiungi alla cronologia del browser
                if (addToHistory) {
                    history.pushState({ page: 'video-detail', videoId: videoId }, '', `#video-${videoId}`);
                }

                // Renderizza la vista
                renderView();
                el.mainContent.scrollTop = 0;
            };

            // Mantieni la vecchia funzione per compatibilità
            window.openVideoDetailModal = window.openVideoDetailPage;

            // NUOVA FUNZIONE: Renderizza la pagina di dettaglio video
            const renderVideoDetailPage = (contentArea, t) => {
                const videoId = window.currentVideoId;
                const video = youtubeVideosData.find(v => v.id === videoId);

                if (!video) {
                    contentArea.innerHTML = `
                        <div style="padding: 40px; text-align: center;">
                            <h2>${t.videoNotFound || 'Video non trovato'}</h2>
                            <button class="button" data-action="back-to-cinema">${t.backToCinema || 'Torna al Cinema'}</button>
                        </div>
                    `;
                    return;
                }

                const videoFavorites = readStoredJSON('video-favorites', []);
                const isFavorited = videoFavorites.includes(videoId);

                const videoIdFromUrl = getYouTubeVideoId(video.youtubeUrl);

                const thumbnailUrl = videoIdFromUrl ? `https://img.youtube.com/vi/${videoIdFromUrl}/maxresdefault.jpg` : '';
                const videoDate = video.createdAt ? new Date(video.createdAt.seconds * 1000).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-US') : '';
                const rawDescription = typeof video.description === 'object'
                    ? (video.description[currentLanguage] || video.description.en || '')
                    : (video.description || '');
                const description = escapeHTML(rawDescription);
                const videoIdAttr = escapeHTML(videoId);
                const videoTitleHTML = escapeHTML(video.title);
                const videoCategoryHTML = escapeHTML(video.category || '');

                // --- INIZIO SMART CINEMA LOGIC ---
                const allTools = window.getAllToolsForCurrentUser();
                const mentionedTools = allTools.filter(tool => {
                    if (!tool.name) return false;
                    // Protegge la stringa per usarla in una RegEx e usa \b per trovare solo la parola intera
                    const safeName = tool.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const regex = new RegExp(`\\b${safeName}\\b`, 'i');
                    const textToSearch = `${video.title} ${description}`;
                    return regex.test(textToSearch);
                });

                let mentionedToolsHTML = '';
                if (mentionedTools.length > 0) {
                    // Genera le card usando la funzione esistente (formato 'explore' per la lista)
                    const toolsCards = mentionedTools.map(tool => createListCard(tool, 'explore')).join('');
                    mentionedToolsHTML = `
                        <div style="margin-top: 32px; border-top: 1px solid rgba(128, 128, 128, 0.2); padding-top: 24px;">
                            <h3 style="font-size: 18px; margin-bottom: 16px;">${t.toolsInThisVideo || 'Strumenti menzionati in questo video'}</h3>
                            <div class="list-container">
                                ${toolsCards}
                            </div>
                        </div>
                    `;
                }
                // --- FINE SMART CINEMA LOGIC ---

                contentArea.innerHTML = `
                    <div class="video-detail-page" style="padding: 20px; max-width: 1200px; margin: 0 auto;">
                        <div class="video-detail-container" style="background: var(--Koda-card); border-radius: 12px; overflow: hidden;">
                            <div class="video-player-container" style="position: relative; padding-bottom: 56.25%; height: 0; background: #000;">
                                <iframe 
                                    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;"
                                    src="https://www.youtube.com/embed/${videoIdFromUrl}?autoplay=0" 
                                    frameborder="0" 
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                                    allowfullscreen>
                                </iframe>
                            </div>

                            <div class="video-detail-info" style="padding: 24px;">
                                <h1 style="font-size: 24px; margin-bottom: 12px;">${videoTitleHTML}</h1>
                                ${videoDate || video.category ? `<div style="color: var(--Koda-text-secondary); margin-bottom: 16px; font-size: 14px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">${videoDate ? `<span>${videoDate}</span>` : ''}${video.category ? getCategoryBadgeHTML(videoCategoryHTML) : ''}</div>` : ''}

                                <div class="video-actions" style="display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap;">
                                    <button class="button video-action-btn" data-action="toggle-video-favorite" data-video-id="${videoIdAttr}" style="background: ${isFavorited ? 'var(--Koda-accent)' : 'var(--Koda-card)'}; color: ${isFavorited ? '#000' : 'var(--Koda-text)'}; border: 1px solid ${isFavorited ? 'var(--Koda-accent)' : 'rgba(128, 128, 128, 0.2)'}; font-weight: 600; text-transform: uppercase; font-size: 13px; letter-spacing: 0.5px;">
                                        ${isFavorited ? ' ' : ' '}${isFavorited ? (t.removeFromFavorites || 'Rimuovi dai preferiti') : (t.addToFavorites || 'Aggiungi ai preferiti')}
                                    </button>
                                    <button class="button video-action-btn" data-action="add-to-playlist" data-video-id="${videoIdAttr}" style="background: #6b46c1; color: white; border: 1px solid #6b46c1; font-weight: 600; text-transform: uppercase; font-size: 13px; letter-spacing: 0.5px;">
                                         ${t.addToPlaylist || 'Aggiungi a playlist'}
                                    </button>
                                    <button class="button video-action-btn" data-action="share-video" data-video-id="${videoIdAttr}" style="display: inline-flex; align-items: center; justify-content: center; gap: 8px; background: rgba(128,128,128,0.18); color: var(--Koda-text); border: 1px solid rgba(128,128,128,0.2); font-weight: 600; text-transform: uppercase; font-size: 13px; letter-spacing: 0.5px;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11C16.5 7.69 17.21 8 18 8c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                                        ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                                    </button>
                                    <a href="${safeHref(video.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="button video-action-btn" style="text-decoration: none; display: inline-flex; align-items: center; justify-content: center; background: #ff0000; color: white; border: 1px solid #ff0000; font-weight: 600; text-transform: uppercase; font-size: 13px; letter-spacing: 0.5px;">
                                         ${t.watchOnYouTube || 'Guarda su YouTube'}
                                    </a>
                                </div>

                                ${description ? `
                                    <div style="background: var(--Koda-bg-light); padding: 16px; border-radius: 8px;">
                                        <h3 style="font-size: 16px; margin-bottom: 12px;">${t.description || 'Descrizione'}</h3>
                                        <p style="line-height: 1.6; white-space: pre-wrap;">${description}</p>
                                    </div>
                                ` : ''}

                                ${mentionedToolsHTML}
                            </div>
                        </div>
                    </div>
                `;
            };

            // NUOVO: Funzione per mostrare un modale di conferma custom in stile Koda (Koda Style)
            const showConfirmModal = (options) => {
                return new Promise((resolve) => {
                    const { title, message, icon = '', confirmText, cancelText } = options;

                    // Determina se è un'azione distruttiva per colorare il bottone
                    const isDestructive = confirmText.toLowerCase().includes('elimina') ||
                        confirmText.toLowerCase().includes('delete') ||
                        confirmText.toLowerCase().includes('rimuovi') ||
                        confirmText.toLowerCase().includes('remove');

                    const btnColor = isDestructive ? '#ff4444' : 'var(--Koda-accent)';
                    const btnTextColor = isDestructive ? '#fff' : '#000';
                    const titleHTML = escapeHTML(title);
                    const messageHTML = escapeHTML(message);
                    const confirmIconMap = { '🗑️': 'trash', '💔': 'heartOff', '📝': 'playlistAdd', '❤️': 'heart', '⚠️': 'warning' };
                    const resolvedIcon = confirmIconMap[icon] || icon;
                    const isThemedIcon = Boolean(resolvedIcon && KODA_ICON_PATHS[resolvedIcon]);
                    const iconColor = isDestructive ? '#ff4444' : 'var(--Koda-accent)';
                    const iconBg = isDestructive ? 'rgba(255, 68, 68, 0.14)' : 'color-mix(in srgb, var(--Koda-accent) 16%, transparent)';
                    const iconMarkup = isThemedIcon
                        ? `<div class="confirm-modal-icon" style="width: 68px; height: 68px; font-size: 30px; border-radius: 50%; background: ${iconBg}; color: ${iconColor}; display: flex; align-items: center; justify-content: center; margin-bottom: 20px;">${kodaIcon(resolvedIcon)}</div>`
                        : (icon ? `<div style="font-size: 48px; margin-bottom: 24px;">${escapeHTML(icon)}</div>` : '');
                    const confirmTextHTML = escapeHTML(confirmText);
                    const cancelTextHTML = escapeHTML(cancelText);

                    const modalHTML = `
                        <div class="confirm-modal koda-confirm-overlay visible" role="dialog" aria-modal="true" aria-label="${titleHTML}">
                            <div class="koda-confirm-card">
                                ${iconMarkup}

                                <h2 class="koda-confirm-title">
                                    ${titleHTML}
                                </h2>

                                <p class="koda-confirm-message">
                                    ${messageHTML}
                                </p>

                                <div class="koda-modal-btn-row">
                                    <button data-action="confirm-cancel" class="koda-btn-secondary">
                                        ${cancelTextHTML}
                                    </button>

                                    <button data-action="confirm-ok" class="koda-btn-primary" style="background-color: ${btnColor}; color: ${btnTextColor};">
                                        ${confirmTextHTML}
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;

                    const modalContainer = document.createElement('div');
                    modalContainer.innerHTML = modalHTML;
                    document.body.appendChild(modalContainer);

                    const modal = modalContainer.querySelector('.confirm-modal');
                    let settled = false;

                    // Gestisci i click sui pulsanti
                    const handleClick = (confirmed) => {
                        if (settled) return;
                        settled = true;
                        modal.classList.remove('visible');
                        setTimeout(() => {
                            modalContainer.remove();
                            resolve(confirmed);
                        }, 300);
                    };

                    modal.querySelector('[data-action="confirm-ok"]').addEventListener('click', () => handleClick(true));
                    modal.querySelector('[data-action="confirm-cancel"]').addEventListener('click', () => handleClick(false));
                });
            };

            // Variable to store pending favorite action
            let pendingFavoriteAction = null;

            const toggleFavorite = async (toolId) => {
                const t = translations[currentLanguage];

                // Logica per utenti LOGGATI (usa Firestore)
                if (currentUser.uid) {
                    const userDocRef = doc(db, "users", currentUser.uid);
                    const isFavorited = currentUser.favorites.includes(toolId);

                    // NUOVO: Chiedi conferma con modale custom prima di rimuovere dai preferiti
                    if (isFavorited) {
                        const confirmed = await showConfirmModal({
                            title: currentLanguage === 'it' ? 'Rimuovi dai preferiti' : 'Remove from favorites',
                            message: currentLanguage === 'it'
                                ? 'Sei sicuro di voler rimuovere questa AI dai preferiti?'
                                : 'Do you want to remove this AI from favorites?',
                            icon: 'heartOff',
                            confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                            cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                        });

                        if (!confirmed) {
                            return; // Annulla l'operazione
                        }
                    }

                    try {
                        if (isFavorited) {
                            await updateDoc(userDocRef, { favorites: arrayRemove(toolId) });
                            currentUser.favorites = currentUser.favorites.filter(id => id !== toolId);
                        } else {
                            await updateDoc(userDocRef, { favorites: arrayUnion(toolId) });
                            currentUser.favorites.push(toolId);
                        }
                    } catch (error) {
                        console.error("Error updating favorites:", error);
                        showToast("Could not update favorites. Please try again.");
                        return;
                    }
                }
                // Logica per utenti OSPITI (usa localStorage)
                else {
                    let guestFavorites = readStoredJSON('guest-favorites', []);
                    const isFavorited = guestFavorites.includes(toolId);

                    // NUOVO: Chiedi conferma con modale custom prima di rimuovere dai preferiti
                    if (isFavorited) {
                        const confirmed = await showConfirmModal({
                            title: currentLanguage === 'it' ? 'Rimuovi dai preferiti' : 'Remove from favorites',
                            message: currentLanguage === 'it'
                                ? 'Sei sicuro di voler rimuovere questa AI dai preferiti?'
                                : 'Do you want to remove this AI from favorites?',
                            icon: 'heartOff',
                            confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                            cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                        });

                        if (!confirmed) {
                            return; // Annulla l'operazione
                        }

                        guestFavorites = guestFavorites.filter(id => id !== toolId);
                        showToast(t.favoriteRemoved); // Notifica di rimozione
                    } else {
                        guestFavorites.push(toolId);
                        showToast(t.favoriteAdded); // Notifica di aggiunta
                    }

                    if (!writeStoredJSON('guest-favorites', guestFavorites)) return;
                    // Aggiorna l'oggetto currentUser locale per riflettere il cambiamento nella UI
                    currentUser.favorites = guestFavorites;
                }

                // Aggiorna immediatamente tutte le icone favorite per questo tool
                const isFavorited = currentUser.favorites.includes(toolId);
                document.querySelectorAll(`[data-action="toggle-favorite"][data-id="${toolId}"]`).forEach(icon => {
                    if (icon.classList.contains('favorite-icon')) {
                        if (isFavorited) {
                            icon.classList.add('favorited');
                        } else {
                            icon.classList.remove('favorited');
                        }
                    }
                });

                // Re-render della vista per aggiornare le icone dei preferiti
                renderView();
                // Se il modale di dettaglio è aperto, aggiornalo
                if (document.getElementById('detail-modal')) {
                    window.openDetailModal(toolId);
                }
            };

            // NUOVO: Funzioni per la selezione multipla
            const updateMultiSelectUI = () => {
                const t = translations[currentLanguage];
                const toolbar = document.getElementById('multi-select-toolbar');
                const listContainer = document.getElementById('filtered-tools-list');

                if (!toolbar || !listContainer) return;

                if (exploreMultiSelectMode) {
                    // Mostra la toolbar
                    const selectedCount = exploreSelectedTools.length;
                    const countText = t.itemsSelected.replace('%d', selectedCount);

                    toolbar.innerHTML = `
                        <button class="pill-btn active" data-action="toggle-multi-select">
                            ${t.multiSelect} ${selectedCount > 0 ? `(${selectedCount})` : ''}
                        </button>
                        ${selectedCount > 0 ? `
                            <button class="pill-btn koda-ico-pill" data-action="multi-select-favorites" title="${t.addToFavorites}" aria-label="${t.addToFavorites}">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--Koda-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                            </button>
                            <button class="pill-btn koda-ico-pill" data-action="multi-select-collection" title="${t.addToCollection}" aria-label="${t.addToCollection}">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--Koda-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                            </button>
                        ` : ''}
                    `;

                    // Aggiungi classe multi-select-mode alle card
                    const cards = listContainer.querySelectorAll('.tool-card-list');
                    cards.forEach(card => {
                        card.classList.add('multi-select-mode');
                        const toolId = card.dataset.id;

                        // Aggiungi checkbox se non esiste
                        if (!card.querySelector('.select-checkbox')) {
                            const checkbox = document.createElement('div');
                            checkbox.className = 'select-checkbox';
                            checkbox.dataset.action = 'toggle-tool-selection';
                            checkbox.dataset.toolId = toolId;
                            card.insertBefore(checkbox, card.firstChild);
                        }

                        // Aggiorna stato selezionato
                        if (exploreSelectedTools.includes(toolId)) {
                            card.classList.add('selected');
                        } else {
                            card.classList.remove('selected');
                        }
                    });
                } else {
                    // Mostra solo il pulsante di attivazione
                    toolbar.innerHTML = `
                        <button class="pill-btn" data-action="toggle-multi-select">
                            ${t.multiSelect}
                        </button>
                    `;

                    // Rimuovi classe multi-select-mode e checkbox
                    const cards = listContainer.querySelectorAll('.tool-card-list');
                    cards.forEach(card => {
                        card.classList.remove('multi-select-mode', 'selected');
                        const checkbox = card.querySelector('.select-checkbox');
                        if (checkbox) checkbox.remove();
                    });
                }
            };

            const addSelectedToFavorites = async () => {
                const t = translations[currentLanguage];

                if (exploreSelectedTools.length === 0) return;

                // Logica per utenti LOGGATI
                if (currentUser.uid) {
                    const userDocRef = doc(db, "users", currentUser.uid);
                    try {
                        const favoritesToAdd = exploreSelectedTools.filter(id => !currentUser.favorites.includes(id));

                        if (favoritesToAdd.length > 0) {
                            const updatedFavorites = [...currentUser.favorites, ...favoritesToAdd];
                            await updateDoc(userDocRef, { favorites: updatedFavorites });
                            currentUser.favorites = updatedFavorites;
                        }

                        showToast(currentLanguage === 'it'
                            ? `${exploreSelectedTools.length} AI aggiunte ai preferiti!`
                            : `${exploreSelectedTools.length} AI added to favorites!`);
                    } catch (error) {
                        console.error("Error adding to favorites:", error);
                        showToast("Error adding to favorites: " + error.message);
                    }
                }
                // Logica per utenti OSPITI
                else {
                    let guestFavorites = readStoredJSON('guest-favorites', []);
                    exploreSelectedTools.forEach(toolId => {
                        if (!guestFavorites.includes(toolId)) {
                            guestFavorites.push(toolId);
                        }
                    });
                    if (!writeStoredJSON('guest-favorites', guestFavorites)) return;
                    currentUser.favorites = guestFavorites;
                    showToast(currentLanguage === 'it'
                        ? `${exploreSelectedTools.length} AI aggiunte ai preferiti!`
                        : `${exploreSelectedTools.length} AI added to favorites!`);
                }

                // Reset selezione
                exploreMultiSelectMode = false;
                exploreSelectedTools = [];
                renderView();
            };

            const openCollectionSelectorForMultiSelect = () => {
                const t = translations[currentLanguage];

                if (exploreSelectedTools.length === 0) return;

                // Ottieni le collezioni da localStorage (disponibili per tutti gli utenti)
                const userCollections = collections || [];

                // Crea un modale per selezionare la collezione o crearne una nuova
                const modal = document.createElement('div');
                modal.className = 'review-modal visible';
                modal.setAttribute('role', 'dialog');
                modal.setAttribute('aria-modal', 'true');
                modal.setAttribute('aria-label', t.addToCollection);
                modal.innerHTML = `
                    <div class="review-modal-content">
                        <div class="review-modal-header">
                            <h3 class="review-modal-title">${t.addToCollection}</h3>
                            <button class="review-modal-close" data-action="close-collection-selector" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                        </div>
                        <div style="max-height: 400px; overflow-y: auto;">
                            ${userCollections.length > 0 ? userCollections.map(collection => `
                                <div class="user-profile-item" data-action="add-to-collection-multi" data-collection-id="${escapeHTML(collection.id)}" style="cursor: pointer;">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--Koda-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                    </svg>
                                    <span>${escapeHTML(collection.name)}</span>
                                </div>
                            `).join('') : `
                                <div style="text-align: center; padding: 24px; color: var(--Koda-text-secondary);">
                                    ${currentLanguage === 'it' ? 'Nessuna collezione trovata' : 'No collections found'}
                                </div>
                            `}
                        </div>
                        <div style="padding: 16px 0 0 0; border-top: 1px solid rgba(128, 128, 128, 0.2); margin-top: 16px;">
                            <button class="add-review-btn" data-action="create-new-collection-multi" style="width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px;">
                                ${t.createCollection}
                            </button>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);

                // Gestisci chiusura e azioni
                modal.addEventListener('click', (e) => {
                    if (e.target === modal || e.target.dataset.action === 'close-collection-selector') {
                        modal.remove();
                    }
                    if (e.target.dataset.action === 'add-to-collection-multi' || e.target.closest('[data-action="add-to-collection-multi"]')) {
                        const collectionId = (e.target.dataset.collectionId || e.target.closest('[data-action="add-to-collection-multi"]').dataset.collectionId);
                        addSelectedToCollection(collectionId);
                        modal.remove();
                    }
                    if (e.target.dataset.action === 'create-new-collection-multi' || e.target.closest('[data-action="create-new-collection-multi"]')) {
                        modal.remove();
                        openCreateCollectionModalForMultiSelect();
                    }
                });
            };

            const openCreateCollectionModalForMultiSelect = async () => {
                const t = translations[currentLanguage];

                // Handler per il submit (definito prima per poterlo usare nell'onclick)
                window.handleMultiCollectionSubmit = async () => {
                    const input = document.getElementById('multi-select-collection-name');
                    const collectionName = input?.value.trim();

                    if (!collectionName) {
                        showToast(currentLanguage === 'it' ? 'Inserisci un nome' : 'Enter a name');
                        return;
                    }

                    try {
                        // Crea la collezione usando la funzione esistente (localStorage)
                        const newCollection = createCollection(collectionName, null, exploreSelectedTools);
                        if (!newCollection) return;

                        // Aggiungi anche ai preferiti
                        if (currentUser.uid) {
                            // Utente loggato - usa Firestore
                            const userDocRef = doc(db, "users", currentUser.uid);
                            const favoritesToAdd = exploreSelectedTools.filter(id => !currentUser.favorites.includes(id));

                            if (favoritesToAdd.length > 0) {
                                const updatedFavorites = [...currentUser.favorites, ...favoritesToAdd];
                                await updateDoc(userDocRef, { favorites: updatedFavorites });
                                currentUser.favorites = updatedFavorites;
                            }
                        } else {
                            // Utente ospite - usa localStorage
                            let guestFavorites = readStoredJSON('guest-favorites', []);
                            exploreSelectedTools.forEach(toolId => {
                                if (!guestFavorites.includes(toolId)) {
                                    guestFavorites.push(toolId);
                                }
                            });
                            if (!writeStoredJSON('guest-favorites', guestFavorites)) return;
                            currentUser.favorites = guestFavorites;
                        }

                        showToast(currentLanguage === 'it'
                            ? `Collezione "${collectionName}" creata con ${exploreSelectedTools.length} AI!`
                            : `Collection "${collectionName}" created with ${exploreSelectedTools.length} AI!`);

                        const modal = document.getElementById('multi-select-create-collection-modal');
                        if (modal) modal.remove();

                        // Reset selezione
                        exploreMultiSelectMode = false;
                        exploreSelectedTools = [];
                        renderView();
                    } catch (error) {
                        console.error("Error creating collection:", error);
                        showToast("Error: " + error.message);
                    }
                };

                const modal = document.createElement('div');
                modal.className = 'review-modal visible';
                modal.id = 'multi-select-create-collection-modal';
                modal.innerHTML = `
                    <div class="review-modal-content">
                        <div class="review-modal-header">
                            <h3 class="review-modal-title">${t.createCollection}</h3>
                            <button class="review-modal-close" onclick="document.getElementById('multi-select-create-collection-modal').remove()">×</button>
                        </div>
                        <div style="padding: 16px 0;">
                            <label style="display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px;">
                                ${t.collectionName}
                            </label>
                            <input 
                                type="text" 
                                id="multi-select-collection-name" 
                                placeholder="${t.collectionNamePlaceholder}"
                                style="width: 100%; padding: 12px; border: 1px solid rgba(128, 128, 128, 0.2); border-radius: 8px; background-color: var(--Koda-bg-light); color: var(--Koda-text); font-family: inherit; font-size: 14px;"
                                onkeypress="if(event.key === 'Enter') window.handleMultiCollectionSubmit()"
                            />
                        </div>
                        <div class="review-modal-actions" style="margin-top: 8px;">
                            <button class="review-cancel-btn" onclick="document.getElementById('multi-select-create-collection-modal').remove()">
                                ${t.cancel}
                            </button>
                            <button class="review-submit-btn" onclick="window.handleMultiCollectionSubmit()">
                                ${t.createCollectionButton}
                            </button>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);

                // Focus sull'input
                setTimeout(() => {
                    const input = document.getElementById('multi-select-collection-name');
                    if (input) input.focus();
                }, 100);
            };

            const addSelectedToCollection = async (collectionId) => {
                if (exploreSelectedTools.length === 0) return;

                try {
                    if (!addToolsToCollection(collectionId, exploreSelectedTools)) return;

                    // Aggiungi anche ai preferiti
                    if (currentUser.uid) {
                        // Utente loggato - usa Firestore
                        const userDocRef = doc(db, "users", currentUser.uid);
                        const favoritesToAdd = exploreSelectedTools.filter(id => !currentUser.favorites.includes(id));

                        if (favoritesToAdd.length > 0) {
                            const updatedFavorites = [...currentUser.favorites, ...favoritesToAdd];
                            await updateDoc(userDocRef, { favorites: updatedFavorites });
                            currentUser.favorites = updatedFavorites;
                        }
                    } else {
                        // Utente ospite - usa localStorage
                        let guestFavorites = readStoredJSON('guest-favorites', []);
                        exploreSelectedTools.forEach(toolId => {
                            if (!guestFavorites.includes(toolId)) {
                                guestFavorites.push(toolId);
                            }
                        });
                        if (!writeStoredJSON('guest-favorites', guestFavorites)) return;
                        currentUser.favorites = guestFavorites;
                    }

                    showToast(currentLanguage === 'it'
                        ? `${exploreSelectedTools.length} AI aggiunte alla collezione!`
                        : `${exploreSelectedTools.length} AI added to collection!`);

                    // Reset selezione
                    exploreMultiSelectMode = false;
                    exploreSelectedTools = [];
                    renderView();
                } catch (error) {
                    console.error("Error adding to collection:", error);
                    showToast("Error adding to collection: " + error.message);
                }
            };




            const renderSideMenu = () => {
                const sortedConversations = Object.values(conversations)
                    .filter(conv => conv.messages && conv.messages.length > 0) // Nascondi le chat vuote (evita doppione "Nuova chat")
                    .sort((a, b) => b.timestamp - a.timestamp);
                el.conversationListContainer.innerHTML = sortedConversations.map(conv => `
                <button class="conversation-item" data-action="select-conversation" data-id="${escapeHTML(conv.id)}">
                    ${escapeHTML(conv.title)}
                </button>
            `).join('');
                const histTitle = document.getElementById('history-section-title');
                const historyContent = document.getElementById('history-section-content');
                if (histTitle) {
                    histTitle.style.display = sortedConversations.length ? '' : 'none';
                    histTitle.setAttribute('aria-expanded', String(sideMenuSectionsExpanded.history));
                }
                if (historyContent) historyContent.hidden = !sideMenuSectionsExpanded.history;
                el.conversationListContainer.querySelector(`[data-id="${activeConversationId}"]`)?.classList.add('active');

                applyTranslations(currentLanguage); // Apply translations to menu items
            };

            const toggleSideMenuSection = (section) => {
                if (!Object.hasOwn(sideMenuSectionsExpanded, section)) return;
                sideMenuSectionsExpanded[section] = !sideMenuSectionsExpanded[section];
                renderSideMenu();
            };

            const toggleSideMenu = (show) => {
                if (show) {
                    renderSideMenu(); // Render menu content before showing
                    el.sideMenuOverlay.classList.add('visible');
                    el.sideMenu.classList.remove('hidden'); /* Ensure it's not hidden by mistake */
                    el.sideMenu.classList.add('visible');
                    // Aggiungi alla cronologia del browser
                    history.pushState({ sideMenu: true, page: currentView }, '', '');
                } else {
                    el.sideMenuOverlay.classList.remove('visible');
                    el.sideMenu.classList.remove('visible');
                    // Add a small delay before hiding overlay completely to allow transition
                    setTimeout(() => {
                        el.sideMenuOverlay.classList.add('hidden');
                    }, 300); // Match CSS transition duration
                }
            };

            // User Profile Dropdown Functions
            const toggleUserProfileDropdown = () => {
                const dropdown = document.getElementById('user-profile-dropdown');
                if (dropdown) {
                    const isVisible = dropdown.classList.contains('visible');
                    if (isVisible) {
                        closeUserProfileDropdown();
                    } else {
                        openUserProfileDropdown();
                    }
                }
            };

            const openUserProfileDropdown = () => {
                const dropdown = document.getElementById('user-profile-dropdown');
                const overlay = document.getElementById('profile-menu-overlay');

                if (dropdown) {
                    // Close any other open dropdowns first
                    closeUserProfileDropdown();

                    // Aggiungi alla cronologia del browser
                    history.pushState({ dropdown: 'user-profile', page: currentView }, '', '');

                    // Update user info in dropdown
                    const nameElement = dropdown.querySelector('.user-profile-name');
                    const emailElement = dropdown.querySelector('.user-profile-email');
                    const avatarElement = dropdown.querySelector('.user-profile-avatar');

                    if (nameElement) nameElement.textContent = currentUser.nickname || currentUser.name;
                    if (emailElement) emailElement.textContent = currentUser.name;
                    // Se non ci sono immagini, lascia che sia l'HTML generato (che già ha l'img) a prevalere, oppure aggiorna il testo
                    if (avatarElement && !avatarElement.querySelector('img')) {
                        avatarElement.textContent = currentUser.nickname ? currentUser.nickname.charAt(0).toUpperCase() : currentUser.name.charAt(0).toUpperCase();
                    }

                    // Apply translations
                    applyTranslations(currentLanguage);

                    // Mostra dropdown e overlay
                    dropdown.classList.add('visible');
                    if (overlay) overlay.classList.add('visible');
                }
            };

            const closeUserProfileDropdown = () => {
                const dropdown = document.getElementById('user-profile-dropdown');
                const overlay = document.getElementById('profile-menu-overlay');
                if (dropdown) {
                    dropdown.classList.remove('visible');
                    if (overlay) overlay.classList.remove('visible');
                }
            };

            const getGlobalControlsHTML = (options = {}) => {
                // La lingua si cambia dalle Impostazioni: in alto niente pulsante IT/EN.
                const { includeLangToggle = false } = options;

                const themeIcon = currentTheme === 'dark' ? sunIcon : moonIcon;
                const isGuest = !currentUser.uid;
                const userInitial = isGuest ? '?' : (currentUser.nickname ? currentUser.nickname.charAt(0).toUpperCase() : 'U');

                // Logica condizionale per il contenuto dell'avatar
                const defaultLogo = currentTheme === 'light'
                    ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                    : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                // Recupera l'avatar dal local storage (Guest) o usa il default
                const savedAvatar = readStoredValue('guest-avatar', null);
                const userAvatar = safeImageSrc(savedAvatar || defaultLogo) || safeImageSrc(defaultLogo);
                const profileName = escapeHTML(currentUser.nickname || currentUser.name || (currentLanguage === 'it' ? 'Ospite' : 'Guest'));
                const accountName = escapeHTML(currentUser.name || profileName);
                const profileLabel = currentLanguage === 'it' ? 'Apri profilo' : 'Open profile';

                const avatarContentHTML = `<img src="${userAvatar}" alt="" aria-hidden="true" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;

                // The avatar is now always rendered in the top-bar, but its click action depends on login status
                const avatarHTML = `
            <div class="user-profile-container">
                <button type="button" class="user-avatar" data-action="profile-avatar-click" aria-label="${profileLabel}" title="${profileLabel}">${avatarContentHTML}</button>

                <!-- Overlay scuro per il menu laterale -->
                <div class="profile-menu-overlay" id="profile-menu-overlay" data-action="close-profile-menu"></div>

                <div class="user-profile-dropdown" id="user-profile-dropdown" role="dialog" aria-modal="true" aria-label="${profileLabel}">
                    <div class="user-profile-header">
                        <button type="button" class="user-profile-close-btn" data-action="close-profile-menu" aria-label="${currentLanguage === 'it' ? 'Chiudi profilo' : 'Close profile'}">&times;</button>
                        <div class="user-profile-avatar">${avatarContentHTML}</div>
                        <div class="user-profile-name">${profileName}</div>
                        <div class="user-profile-email">${accountName}</div>
                    </div>
                    <div class="user-profile-menu">

                        <button type="button" class="user-profile-item" data-action="open-settings">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="currentColor"/>
                            </svg>
                            <span data-translate="settingsTitle">Impostazioni</span>
                        </button>
                        <button type="button" class="user-profile-item" data-action="open-appearance">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" fill="currentColor"/>
                            </svg>
                            <span>${currentLanguage === 'it' ? 'Aspetto' : 'Appearance'}</span>
                        </button>
                        <button type="button" class="user-profile-item" data-action="open-menu-customization">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M3 15h18v-2H3v2zm0 4h18v-2H3v2zm0-8h18V9H3v2zm0-6v2h18V5H3z" fill="currentColor"/>
                            </svg>
                            <span>${currentLanguage === 'it' ? 'Personalizza' : 'Customization'}</span>
                        </button>


                    </div>
                </div>
            </div>
        `;

                let otherControlsHTML = '';

                // NUOVO: Pulsante Catalogo Video
                otherControlsHTML += `
    <button id="video-catalog-btn" class="global-btn" data-action="open-video-catalog" title="${translations[currentLanguage].videoCatalogTitle}" style="color: var(--Koda-accent);">
        <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M10 16.5l6-4.5-6-4.5v9zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>
        <span id="cinema-notification-badge" class="notification-badge hidden">0</span>
    </button>
`;



                // Ricerca e tema non sono più nella barra in alto: il tema si cambia dalle Impostazioni.

                if (includeLangToggle) {
                    otherControlsHTML += `
    <button id="lang-toggle-btn" class="global-btn" data-action="toggle-lang">${currentLanguage.toUpperCase()}</button>
`;
                }

                otherControlsHTML += `
<button type="button" class="global-btn koda-settings-gear" data-action="open-settings" aria-label="${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}" title="${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}">
    <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
</button>
`;

                // Return as an object to pass to React
                return { avatar: avatarHTML, otherControls: otherControlsHTML };
            };

            // ========================================
            // FUNZIONI PER I MODAL DELLE COLLEZIONI
            // ========================================

            // NUOVO: Variabile per tracciare il tool corrente nel modal
            let currentToolIdInModal = null;

            const openAddToCollectionModal = (toolId) => {
                const t = translations[currentLanguage];
                currentToolIdInModal = toolId;

                const collectionsListHTML = collections.map(collection => {
                    const isInCollection = isToolInCollection(collection.id, toolId);
                    const count = collection.toolIds.length;
                    const countText = count === 1 ? t.toolCount.replace('%d', count) : t.toolsCount.replace('%d', count);
                    const logoUrl = currentTheme === 'light'
                        ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                        : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                    const coverHTML = collection.coverImage
                        ? `<img src="${collection.coverImage}" alt="${collection.name}">`
                        : `<img src="${logoUrl}" alt="Koda Logo" style="width: 100%; height: 100%; object-fit: cover; background: var(--Koda-card);">`;

                    return `
                        <div class="collection-list-item ${isInCollection ? 'selected' : ''}" data-action="toggle-tool-in-collection" data-collection-id="${collection.id}" data-tool-id="${toolId}" style="background: transparent; border: 1px solid rgba(128,128,128,0.1); margin-bottom: 12px;">
                            <div class="collection-list-item-cover">${coverHTML}</div>
                            <div class="collection-list-item-info">
                                <div class="collection-list-item-name" style="font-size: 16px; font-weight: 700;">${collection.name}</div>
                                <div class="collection-list-item-count" style="font-size: 13px; color: var(--Koda-text-secondary);">${countText}</div>
                            </div>
                            <div class="collection-list-item-check" style="${isInCollection ? 'background: var(--Koda-accent); border-color: var(--Koda-accent);' : 'border-color: #727272;'}">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${isInCollection ? '#000' : 'transparent'}"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                            </div>
                        </div>
                    `;
                }).join('');

                const hasCollections = collections.length > 0;

                const modalHTML = `
                    <div class="add-to-collection-modal koda-sheet-overlay visible">
                        <div class="koda-sheet">
                            <div class="koda-sheet-header">
                                <h2>${t.addToCollection}</h2>
                                <button class="koda-sheet-close" data-action="close-add-to-collection-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">&times;</button>
                            </div>

                            <div class="koda-sheet-body">
                                ${hasCollections ? `<div class="collections-list">${collectionsListHTML}</div>` : `<p class="koda-sheet-empty">${t.emptyCollections}</p>`}
                            </div>

                            <div class="koda-sheet-footer koda-modal-btn-row">
                                <button data-action="create-collection-from-modal" class="koda-btn-secondary">
                                    ${t.createCollection}
                                </button>
                                ${hasCollections ? `
                                    <button data-action="close-add-to-collection-modal" class="koda-btn-primary">
                                        ${currentLanguage === 'it' ? 'Fine' : 'Done'}
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                `;

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
            };

            const closeAddToCollectionModal = () => {
                const modal = document.querySelector('.add-to-collection-modal');
                if (modal) {
                    modal.classList.remove('visible');
                    setTimeout(() => modal.remove(), 300);
                }
            };

            // NUOVO: Modale per aggiungere AI alla collezione corrente
            const openAddToolsToCollectionModal = (collectionId) => {
                const t = translations[currentLanguage];
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return;

                const allTools = getAllToolsForCurrentUser();
                const availableTools = allTools.filter(tool => !collection.toolIds.includes(tool.id));

                if (availableTools.length === 0) {
                    showToast(currentLanguage === 'it' ? 'Tutte le AI sono già nella collezione!' : 'All AI tools are already in the collection!');
                    return;
                }

                let selectedToolsForAdd = new Set();
                let activeFilters = { categories: [], pricing: [] };
                let searchQuery = '';

                const getFilteredTools = () => {
                    return availableTools.filter(tool => {
                        if (activeFilters.categories.length > 0 && !activeFilters.categories.includes(tool.category)) return false;
                        if (activeFilters.pricing.length > 0 && !activeFilters.pricing.includes(tool.pricing)) return false;
                        if (searchQuery) {
                            const query = searchQuery.toLowerCase();
                            const name = tool.name.toLowerCase();
                            const description = typeof tool.description === 'object' ? (tool.description[currentLanguage] || tool.description['en'] || '') : tool.description;
                            const desc = description.toLowerCase();
                            if (!name.includes(query) && !desc.includes(query)) return false;
                        }
                        return true;
                    });
                };

                const renderToolsList = () => {
                    const filteredTools = getFilteredTools();
                    const toolsContainer = document.getElementById('add-tools-list');
                    if (!toolsContainer) return;

                    if (filteredTools.length === 0) {
                        toolsContainer.innerHTML = `<div id="empty-state">${currentLanguage === 'it' ? 'Nessuna AI trovata' : 'No AI found'}</div>`;
                        return;
                    }

                    toolsContainer.innerHTML = filteredTools.map(tool => {
                        const description = typeof tool.description === 'object' ? (tool.description[currentLanguage] || tool.description['en'] || '') : tool.description;
                        const isSelected = selectedToolsForAdd.has(tool.id);
                        return `
                            <div class="tool-card-list multi-select-mode ${isSelected ? 'selected' : ''}" data-action="toggle-tool-for-add" data-tool-id="${tool.id}" style="cursor: pointer; transition: all 0.2s;">
                                <div class="select-checkbox"></div>
                                <div class="logo-container">
                                    <img src="${safeImageSrc(tool.logoUrl)}" alt="${escapeHTML(tool.name)}" class="tool-logo">
                                </div>
                                <div class="info">
                                    <div class="tool-name">${escapeHTML(tool.name)}</div>
                                    <div class="tool-subtext">${description.split('.')[0]}.</div>
                                </div>
                            </div>
                        `;
                    }).join('');
                };

                const updateConfirmButton = () => {
                    const confirmBtn = document.getElementById('confirm-add-tools-btn');
                    if (confirmBtn) {
                        confirmBtn.disabled = selectedToolsForAdd.size === 0;
                        confirmBtn.textContent = selectedToolsForAdd.size > 0
                            ? `${currentLanguage === 'it' ? 'Aggiungi' : 'Add'} (${selectedToolsForAdd.size})`
                            : (currentLanguage === 'it' ? 'Aggiungi' : 'Add');
                    }
                };

                // Ottieni categorie e prezzi unici
                const categories = [...new Set(availableTools.map(t => t.category))].filter(Boolean);
                const pricingOptions = [...new Set(availableTools.map(t => t.pricing))].filter(Boolean);

                const filtersHTML = `
                    <div class="koda-add-tools-controls">
                        <input type="text" id="search-tools-input" class="modal-search-input" placeholder="${currentLanguage === 'it' ? 'Cerca AI...' : 'Search AI...'}">
                        <div class="koda-add-tools-bar">
                            <div class="filter-pills" style="display: flex; gap: 8px; overflow-x: auto; flex: 1; min-width: 0;">
                                ${categories.length > 0 ? `<button class="pill-btn" data-filter-action="show-categories">${kodaIcon('categories')}${currentLanguage === 'it' ? 'Categorie' : 'Categories'}</button>` : ''}
                                ${pricingOptions.length > 0 ? `<button class="pill-btn" data-filter-action="show-pricing">${currentLanguage === 'it' ? 'Prezzo' : 'Price'}</button>` : ''}
                            </div>
                            <button id="confirm-add-tools-btn" disabled>
                                ${currentLanguage === 'it' ? 'Aggiungi' : 'Add'}
                            </button>
                        </div>
                    </div>
                    <div id="filter-options" class="koda-add-tools-filter-options" style="display: none;"></div>
                `;

                const modalHTML = `
                    <div id="add-tools-modal" class="modal-overlay visible">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h2>${currentLanguage === 'it' ? 'Aggiungi AI a' : 'Add AI to'} "${escapeHTML(collection.name)}"</h2>
                                <button class="modal-close-btn" data-action="close-add-tools-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                            </div>
                            <div class="modal-body">
                                ${filtersHTML}
                                <div class="list-container" id="add-tools-list"></div>
                            </div>
                        </div>
                    </div>
                `;

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
                renderToolsList();

                // Event listener per la barra di ricerca
                const searchInput = document.getElementById('search-tools-input');
                if (searchInput) {
                    searchInput.addEventListener('input', (e) => {
                        searchQuery = e.target.value;
                        renderToolsList();
                    });
                }

                // Event delegation
                const modal = document.getElementById('add-tools-modal');
                modal.addEventListener('click', (e) => {
                    // Gestione filtri
                    const filterBtn = e.target.closest('[data-filter-action]');
                    if (filterBtn) {
                        const action = filterBtn.dataset.filterAction;
                        const filterOptions = document.getElementById('filter-options');

                        // Rimuovi active da tutti i pulsanti filtro
                        document.querySelectorAll('.filter-pills .pill-btn').forEach(btn => btn.classList.remove('active'));

                        // Se clicco su un filtro già attivo, lo disattivo
                        const wasActive = filterBtn.classList.contains('active');

                        if (action === 'show-categories') {
                            if (wasActive) {
                                // Chiudi il pannello filtri
                                filterOptions.style.display = 'none';
                            } else {
                                filterBtn.classList.add('active');
                                filterOptions.style.display = 'block';
                                filterOptions.innerHTML = categories.map(cat => {
                                    const catName = getTranslatedCategoryName(cat);
                                    const isActive = activeFilters.categories.includes(cat);
                                    return `<button class="pill-btn ${isActive ? 'active' : ''}" data-category="${cat}" style="margin: 4px;">${catName}</button>`;
                                }).join('');
                            }
                        } else if (action === 'show-pricing') {
                            if (wasActive) {
                                // Chiudi il pannello filtri
                                filterOptions.style.display = 'none';
                            } else {
                                filterBtn.classList.add('active');
                                filterOptions.style.display = 'block';
                                filterOptions.innerHTML = pricingOptions.map(price => {
                                    const isActive = activeFilters.pricing.includes(price);
                                    const priceLabel = price === 'free' ? t.pricingFree : price === 'freemium' ? t.pricingFreemium : t.pricingPaid;
                                    return `<button class="pill-btn ${isActive ? 'active' : ''}" data-pricing="${price}" style="margin: 4px;">${priceLabel}</button>`;
                                }).join('');
                            }
                        }
                        return;
                    }

                    // Toggle categoria
                    const catBtn = e.target.closest('[data-category]');
                    if (catBtn) {
                        const cat = catBtn.dataset.category;
                        if (activeFilters.categories.includes(cat)) {
                            activeFilters.categories = activeFilters.categories.filter(c => c !== cat);
                            catBtn.classList.remove('active');
                        } else {
                            activeFilters.categories.push(cat);
                            catBtn.classList.add('active');
                        }
                        renderToolsList();
                        return;
                    }

                    // Toggle pricing
                    const priceBtn = e.target.closest('[data-pricing]');
                    if (priceBtn) {
                        const price = priceBtn.dataset.pricing;
                        if (activeFilters.pricing.includes(price)) {
                            activeFilters.pricing = activeFilters.pricing.filter(p => p !== price);
                            priceBtn.classList.remove('active');
                        } else {
                            activeFilters.pricing.push(price);
                            priceBtn.classList.add('active');
                        }
                        renderToolsList();
                        return;
                    }

                    // Selezione tool
                    const toolCard = e.target.closest('[data-action="toggle-tool-for-add"]');
                    if (toolCard) {
                        const toolId = toolCard.dataset.toolId;
                        if (selectedToolsForAdd.has(toolId)) {
                            selectedToolsForAdd.delete(toolId);
                            toolCard.classList.remove('selected');
                        } else {
                            selectedToolsForAdd.add(toolId);
                            toolCard.classList.add('selected');
                        }
                        updateConfirmButton();
                        return;
                    }

                    if (e.target.closest('[data-action="close-add-tools-modal"]')) {
                        modal.remove();
                        return;
                    }

                    if (e.target.closest('#confirm-add-tools-btn') && selectedToolsForAdd.size > 0) {
                        if (!addToolsToCollection(collectionId, selectedToolsForAdd)) return;
                        showToast(currentLanguage === 'it'
                            ? `${selectedToolsForAdd.size} AI aggiunte alla collezione!`
                            : `${selectedToolsForAdd.size} AI added to collection!`);
                        modal.remove();
                        // Assicurati di tornare alla vista library con la collezione attiva
                        currentView = 'favorites';
                        activeCollectionId = collectionId;
                        renderView();
                        updateBottomNav();
                    }
                });
            };

            // RIMOSSO: Modali per aggiungere AI/Video alle collezioni/playlist
            /*
            const openAddMultipleToolsModal = (collectionId) => {
                const t = translations[currentLanguage];
                const collection = collections.find(c => c.id === collectionId);
                if (!collection) return;

                const allTools = getAllToolsForCurrentUser();
                const availableTools = allTools.filter(tool => !collection.toolIds.includes(tool.id));

                // Get unique categories from available tools
                const categories = [...new Set(availableTools.map(tool => tool.category))].filter(Boolean);

                // Initialize filter state for this modal
                if (!window.collectionModalFilters) {
                    window.collectionModalFilters = {
                        categories: [],
                        pricing: []
                    };
                }

                const hasActiveFilters = window.collectionModalFilters.categories.length > 0 || window.collectionModalFilters.pricing.length > 0;
                const categoryCountText = window.collectionModalFilters.categories.length > 0 ? ` (${window.collectionModalFilters.categories.length})` : '';
                const pricingCountText = window.collectionModalFilters.pricing.length > 0 ? ` (${window.collectionModalFilters.pricing.length})` : '';

                const categoryFiltersHTML = `
                    <div style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 16px;">
                        <button class="filter-btn ${!hasActiveFilters ? 'active' : ''}" data-action="clear-collection-filters">
                            ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                        </button>
                        <button class="filter-btn ${window.collectionModalFilters.categories.length > 0 ? 'active' : ''}" data-action="open-collection-category-page" data-collection-id="${collectionId}">
                            ${kodaIcon('categories')}
                            ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${categoryCountText}
                        </button>
                        <button class="filter-btn ${window.collectionModalFilters.pricing.length > 0 ? 'active' : ''}" data-action="open-collection-pricing-page" data-collection-id="${collectionId}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/></svg>
                            ${currentLanguage === 'it' ? 'Prezzo' : 'Price'}${pricingCountText}
                        </button>
                    </div>
                `;

                const toolsListHTML = availableTools.map(tool => `
                    <div class="collection-list-item tool-item-selectable" data-action="toggle-tool-selection-for-add" data-tool-id="${tool.id}" data-category="${tool.category || ''}" data-pricing="${tool.pricing || ''}" style="cursor: pointer;">
                        <div class="collection-list-item-cover">
                            <img src="${safeImageSrc(tool.logoUrl)}" alt="${escapeHTML(tool.name)}" style="width: 100%; height: 100%; object-fit: cover;">
                        </div>
                        <div class="collection-list-item-info">
                            <div class="collection-list-item-name">${escapeHTML(tool.name)}</div>
                            ${tool.category ? `<div class="collection-list-item-count" style="font-size: 11px;">${escapeHTML(tool.category)}</div>` : ''}
                        </div>
                        <div class="collection-list-item-check">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                        </div>
                    </div>
                `).join('');

                const modalHTML = `
                    <div class="add-to-collection-modal visible" id="add-multiple-tools-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: var(--Koda-bg); z-index: 10000; display: flex; flex-direction: column;">
                        <div class="add-to-collection-content" style="max-width: 100%; width: 100%; height: 100%; border-radius: 0; display: flex; flex-direction: column;">
                            <div class="add-to-collection-header" style="flex-shrink: 0;">
                                <h3 class="add-to-collection-title">${currentLanguage === 'it' ? 'Aggiungi AI a' : 'Add AI to'} "${collection.name}"</h3>
                                <button class="add-to-collection-close" data-action="close-add-multiple-tools-modal">×</button>
                            </div>
                            ${availableTools.length > 0 ? `
                                <div style="padding: 0 16px; flex-shrink: 0;">
                                    <input type="text" id="search-tools-input" placeholder="${currentLanguage === 'it' ? 'Cerca AI...' : 'Search AI...'}" style="width: 100%; padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(128, 128, 128, 0.2); background: var(--Koda-card); color: var(--Koda-text); font-size: 14px; margin-bottom: 16px;">
                                    ${categoryFiltersHTML}
                                </div>
                            ` : ''}
                            <div class="collections-list" id="tools-list-container" style="flex: 1; overflow-y: auto; padding: 0 16px;">
                                ${availableTools.length > 0 ? toolsListHTML : `<p style="text-align: center; color: var(--Koda-text-secondary); padding: 20px;">${currentLanguage === 'it' ? 'Tutti gli AI sono già nella collezione' : 'All AI tools are already in the collection'}</p>`}
                            </div>
                            ${availableTools.length > 0 ? `
                                <div style="display: flex; gap: 12px; padding: 16px; border-top: 1px solid rgba(128, 128, 128, 0.2); flex-shrink: 0;">
                                    <button class="create-new-collection-btn" data-action="close-add-multiple-tools-modal" style="flex: 1; background: var(--Koda-card); color: var(--Koda-text);">
                                        ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                    </button>
                                    <button class="create-new-collection-btn" data-action="confirm-add-multiple-tools" data-collection-id="${collectionId}" style="flex: 1;">
                                        ${currentLanguage === 'it' ? 'Aggiungi' : 'Add'}
                                    </button>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);

                // Add search functionality and apply initial filters
                if (availableTools.length > 0) {
                    const searchInput = document.getElementById('search-tools-input');

                    // Function to apply all filters
                    const applyCollectionFilters = () => {
                        const query = searchInput ? searchInput.value.toLowerCase() : '';
                        const toolItems = document.querySelectorAll('.tool-item-selectable');
                        const selectedCategories = window.collectionModalFilters.categories;
                        const selectedPricing = window.collectionModalFilters.pricing;

                        toolItems.forEach(item => {
                            const name = item.querySelector('.collection-list-item-name').textContent.toLowerCase();
                            const matchesSearch = !query || name.includes(query);
                            const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(item.dataset.category);
                            const matchesPricing = selectedPricing.length === 0 || selectedPricing.includes(item.dataset.pricing);
                            item.style.display = (matchesSearch && matchesCategory && matchesPricing) ? '' : 'none';
                        });
                    };

                    // Store the filter function globally so it can be called from modal actions
                    window.applyCollectionFilters = applyCollectionFilters;

                    // Apply initial filters
                    applyCollectionFilters();

                    searchInput?.addEventListener('input', applyCollectionFilters);
                }

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
            };

            // NUOVO: Modal per aggiungere multipli video a una playlist
            const openAddMultipleVideosModal = (playlistId) => {
                const playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);
                if (!playlist) return;

                const availableVideos = youtubeVideosData.filter(video => !playlist.videos.includes(video.id));

                // Get unique categories from available videos
                const videoCategories = [...new Set(availableVideos.map(video => video.category))].filter(Boolean);

                // Initialize filter state for video modal
                if (!window.playlistModalFilters) {
                    window.playlistModalFilters = {
                        categories: []
                    };
                }

                const hasActiveVideoFilters = window.playlistModalFilters.categories.length > 0;
                const videoCategoryCountText = window.playlistModalFilters.categories.length > 0 ? ` (${window.playlistModalFilters.categories.length})` : '';

                const categoryFiltersHTML = `
                    <div style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 16px;">
                        <button class="filter-btn ${!hasActiveVideoFilters ? 'active' : ''}" data-action="clear-playlist-filters">
                            ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                        </button>
                        <button class="filter-btn ${window.playlistModalFilters.categories.length > 0 ? 'active' : ''}" data-action="open-playlist-category-page" data-playlist-id="${playlistId}">
                            ${kodaIcon('categories')}
                            ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${videoCategoryCountText}
                        </button>
                    </div>
                `;

                const videosListHTML = availableVideos.map(video => {
                    let videoIdYT = '';
                    try {
                        const url = new URL(video.youtubeUrl);
                        videoIdYT = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
                    } catch (e) { }
                    const thumbnailUrl = videoIdYT ? `https://img.youtube.com/vi/${videoIdYT}/mqdefault.jpg` : '';

                    return `
                        <div class="collection-list-item video-item-selectable" data-action="toggle-video-selection-for-add" data-video-id="${video.id}" data-category="${video.category || ''}" style="cursor: pointer;">
                            <div class="collection-list-item-cover">
                                <img src="${thumbnailUrl}" alt="${video.title}" style="width: 100%; height: 100%; object-fit: cover;">
                            </div>
                            <div class="collection-list-item-info">
                                <div class="collection-list-item-name">${video.title}</div>
                                ${video.category ? `<div class="collection-list-item-count" style="font-size: 11px;">${video.category}</div>` : ''}
                            </div>
                            <div class="collection-list-item-check">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                            </div>
                        </div>
                    `;
                }).join('');

                const modalHTML = `
                    <div class="add-to-collection-modal visible" id="add-multiple-videos-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: var(--Koda-bg); z-index: 10000; display: flex; flex-direction: column;">
                        <div class="add-to-collection-content" style="max-width: 100%; width: 100%; height: 100%; border-radius: 0; display: flex; flex-direction: column;">
                            <div class="add-to-collection-header" style="flex-shrink: 0;">
                                <h3 class="add-to-collection-title">${currentLanguage === 'it' ? 'Aggiungi Video a' : 'Add Videos to'} "${playlist.name}"</h3>
                                <button class="add-to-collection-close" data-action="close-add-multiple-videos-modal">×</button>
                            </div>
                            ${availableVideos.length > 0 ? `
                                <div style="padding: 0 16px; flex-shrink: 0;">
                                    <input type="text" id="search-videos-input" placeholder="${currentLanguage === 'it' ? 'Cerca video...' : 'Search videos...'}" style="width: 100%; padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(128, 128, 128, 0.2); background: var(--Koda-card); color: var(--Koda-text); font-size: 14px; margin-bottom: 16px;">
                                    ${categoryFiltersHTML}
                                </div>
                            ` : ''}
                            <div class="collections-list" id="videos-list-container" style="flex: 1; overflow-y: auto; padding: 0 16px;">
                                ${availableVideos.length > 0 ? videosListHTML : `<p style="text-align: center; color: var(--Koda-text-secondary); padding: 20px;">${currentLanguage === 'it' ? 'Tutti i video sono già nella playlist' : 'All videos are already in the playlist'}</p>`}
                            </div>
                            ${availableVideos.length > 0 ? `
                                <div style="display: flex; gap: 12px; padding: 16px; border-top: 1px solid rgba(128, 128, 128, 0.2); flex-shrink: 0;">
                                    <button class="create-new-collection-btn" data-action="close-add-multiple-videos-modal" style="flex: 1; background: var(--Koda-card); color: var(--Koda-text);">
                                        ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                    </button>
                                    <button class="create-new-collection-btn" data-action="confirm-add-multiple-videos" data-playlist-id="${playlistId}" style="flex: 1;">
                                        ${currentLanguage === 'it' ? 'Aggiungi' : 'Add'}
                                    </button>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);

                // Add search functionality and apply initial filters
                if (availableVideos.length > 0) {
                    const searchInput = document.getElementById('search-videos-input');

                    // Function to apply all filters
                    const applyPlaylistFilters = () => {
                        const query = searchInput ? searchInput.value.toLowerCase() : '';
                        const videoItems = document.querySelectorAll('.video-item-selectable');
                        const selectedCategories = window.playlistModalFilters.categories;

                        videoItems.forEach(item => {
                            const name = item.querySelector('.collection-list-item-name').textContent.toLowerCase();
                            const matchesSearch = !query || name.includes(query);
                            const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(item.dataset.category);
                            item.style.display = (matchesSearch && matchesCategory) ? '' : 'none';
                        });
                    };

                    // Store the filter function globally so it can be called from modal actions
                    window.applyPlaylistFilters = applyPlaylistFilters;

                    // Apply initial filters
                    applyPlaylistFilters();

                    searchInput?.addEventListener('input', applyPlaylistFilters);
                }

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
            };
            */
            // FINE RIMOZIONE MODALI

            const toggleToolInCollection = async (collectionId, toolId) => {
                const t = translations[currentLanguage];
                const isInCollection = isToolInCollection(collectionId, toolId);

                if (isInCollection) {
                    const removed = await removeToolFromCollection(collectionId, toolId);
                    if (removed) {
                        showToast(t.removedFromCollection);
                    } else {
                        return; // L'utente ha annullato
                    }
                } else {
                    if (!addToolToCollection(collectionId, toolId)) return;
                    showToast(t.addedToCollection);

                    // NUOVO: Aggiorna il pulsante "Aggiungi a collezione" nel modal dei dettagli
                    updateAddToCollectionButton(toolId);
                }

                // Aggiorna il modal
                const listItem = document.querySelector(`.collection-list-item[data-collection-id="${collectionId}"][data-tool-id="${toolId}"]`);
                if (listItem) {
                    listItem.classList.toggle('selected');
                }
            };

            // NUOVO: Funzione per aggiornare visivamente il pulsante "Aggiungi a collezione"
            const updateAddToCollectionButton = (toolId) => {
                const addButton = document.querySelector(`button[data-action="add-to-collection"][data-tool-id="${toolId}"]`);
                if (addButton) {
                    const t = translations[currentLanguage];
                    const hasCollections = collections.some(col => col.toolIds.includes(toolId));

                    if (hasCollections) {
                        // Cambia il pulsante per mostrare che è stato aggiunto
                        addButton.innerHTML = `✓ ${t.addedToCollection || (currentLanguage === 'it' ? 'Aggiunto' : 'Added')}`;
                        addButton.style.background = 'var(--Koda-accent)';
                        addButton.style.color = '#000';

                        // Animazione di feedback
                        addButton.style.transform = 'scale(1.05)';
                        setTimeout(() => {
                            addButton.style.transform = 'scale(1)';
                        }, 200);
                    } else {
                        // Ripristina lo stato originale con colore bianco
                        addButton.innerHTML = t.addToCollection;
                        addButton.style.background = 'white';
                        addButton.style.color = '#000';
                    }
                }
            };

            let activeContextMenu = null;

            const openCollectionContextMenu = (collectionId, buttonElement) => {
                const t = translations[currentLanguage];

                // Chiudi menu precedente se esiste
                if (activeContextMenu) {
                    activeContextMenu.remove();
                }

                const menuHTML = `
                    <div class="collection-context-menu visible" style="position: fixed;">
                        <div class="collection-context-menu-item" data-action="rename-collection" data-collection-id="${escapeHTML(collectionId)}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                            ${t.renameCollection}
                        </div>
                        <div class="collection-context-menu-item" data-action="change-collection-cover" data-collection-id="${escapeHTML(collectionId)}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                            ${t.changeCover}
                        </div>
                        <div class="collection-context-menu-item" data-action="share-collection" data-collection-id="${escapeHTML(collectionId)}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                            ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                        </div>
                        <div class="collection-context-menu-item danger" data-action="delete-collection" data-collection-id="${escapeHTML(collectionId)}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                            ${t.deleteCollection}
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', menuHTML);
                const menu = document.querySelector('.collection-context-menu');
                activeContextMenu = menu;

                // Posiziona il menu vicino al pulsante restando sempre dentro lo schermo
                const rect = buttonElement.getBoundingClientRect();
                const mw = menu.offsetWidth || 210;
                const mh = menu.offsetHeight || 190;
                const pad = 12;
                let left = rect.right - mw;
                if (left < pad) left = Math.max(pad, rect.left);
                if (left + mw > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - mw - pad);
                let top = rect.bottom + 6;
                if (top + mh > window.innerHeight - pad) top = Math.max(pad, rect.top - mh - 6);
                menu.style.left = `${Math.round(left)}px`;
                menu.style.top = `${Math.round(top)}px`;
                menu.style.right = 'auto';

                // Chiudi menu quando si clicca fuori
                setTimeout(() => {
                    document.addEventListener('click', function closeMenuOnClickOutside(e) {
                        if (!menu.contains(e.target) && !buttonElement.contains(e.target)) {
                            menu.classList.remove('visible');
                            setTimeout(() => menu.remove(), 200);
                            document.removeEventListener('click', closeMenuOnClickOutside);
                            activeContextMenu = null;
                        }
                    });
                }, 100);
            };

            const handleRenameCollection = (collectionId) => {
                const collection = getCollectionById(collectionId);
                if (!collection) return;
                openRenameCollectionModal(collectionId, collection.name);
                // Chiude il menu contestuale dopo l'azione
                if (activeContextMenu) {
                    activeContextMenu.remove();
                    activeContextMenu = null;
                }
            };

            const handleChangeCollectionCover = (collectionId) => {
                const t = translations[currentLanguage];
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/jpeg,image/png,image/webp';

                input.onchange = async (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        try {
                            const imageData = await prepareImageForStorage(file);
                            if (!updateCollectionCover(collectionId, imageData)) return;
                            showToast(t.coverChanged);
                            renderView();
                        } catch (error) {
                            showFileLimitToast(currentLanguage === 'it');
                        }
                    }
                };

                input.click();

                if (activeContextMenu) {
                    activeContextMenu.remove();
                    activeContextMenu = null;
                }
            };

            const handleDeleteCollection = async (collectionId) => {
                const t = translations[currentLanguage];

                const confirmed = await showConfirmModal({
                    title: currentLanguage === 'it' ? 'Elimina collezione' : 'Delete collection',
                    message: t.confirmDeleteCollection,
                    icon: 'trash',
                    confirmText: currentLanguage === 'it' ? 'Elimina' : 'Delete',
                    cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                });

                if (confirmed) {
                    if (!deleteCollection(collectionId)) return;
                    showToast(t.collectionDeleted);
                    renderView();
                }

                if (activeContextMenu) {
                    activeContextMenu.remove();
                    activeContextMenu = null;
                }
            };

            const openCollectionDetail = (collectionId) => {
                activeCollectionId = collectionId;
                collectionDetailSearchQuery = '';
                renderView();
                updateBottomNavFAB(); // Aggiorna il FAB per mostrare il pulsante Aggiungi AI
            };

            // NUOVO: Funzione per aggiornare il pulsante FAB nella bottom nav
            const updateBottomNavFAB = (tab) => {
                const fabBtn = document.getElementById('bottom-nav-fab');
                const wrenchFab = document.getElementById('wrench-fab');
                if (!fabBtn) return;

                const t = translations[currentLanguage];

                // Mostra il FAB solo nella pagina Library
                if (currentView === 'favorites') {
                    // Se siamo dentro una collezione, mostra il pulsante per aggiungere AI nel FAB centrale
                    if (activeCollectionId) {
                        fabBtn.style.display = 'flex';
                        fabBtn.dataset.action = 'add-tools-to-collection';
                        fabBtn.dataset.collectionId = activeCollectionId;
                        fabBtn.title = currentLanguage === 'it' ? 'Aggiungi AI' : 'Add AI';
                        fabBtn.querySelector('.fab-icon').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" height="28" viewBox="0 0 24 24" width="28" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`;
                        // Nascondi il wrench FAB quando c'è il FAB centrale
                        if (wrenchFab) wrenchFab.style.display = 'none';
                    }
                    // Se siamo nel tab collezioni, mostra il pulsante per creare collezione nel FAB centrale
                    else if (tab === 'collections') {
                        fabBtn.style.display = 'flex';
                        fabBtn.dataset.action = 'create-collection';
                        fabBtn.title = t.createCollection;
                        fabBtn.querySelector('.fab-icon').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" height="28" viewBox="0 0 24 24" width="28" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`;
                        // Nascondi il wrench FAB quando c'è il FAB centrale
                        if (wrenchFab) wrenchFab.style.display = 'none';
                    } else {
                        // Nascondi il FAB centrale e mostra il wrench FAB fisso sulla destra
                        fabBtn.style.display = 'none';
                        if (wrenchFab) {
                            wrenchFab.style.display = 'flex';
                            wrenchFab.title = t.addCustomApp || 'Add Custom App';
                        }
                    }
                } else {
                    // Nascondi entrambi i FAB nelle altre pagine
                    fabBtn.style.display = 'none';
                    if (wrenchFab) wrenchFab.style.display = 'none';
                }
            };

            // NUOVA FUNZIONE: Crea o aggiorna la bottom nav del Cinema con le traduzioni corrette
            const createOrUpdateCinemaNav = () => {
                const t = translations[currentLanguage];
                const existingNav = document.querySelector('.cinema-bottom-nav');

                // Salva il tab attivo se esiste
                let activeTab = 'videos';
                if (existingNav) {
                    const activeBtn = existingNav.querySelector('.cinema-nav-btn.active');
                    if (activeBtn) {
                        activeTab = activeBtn.dataset.tab;
                    }
                    // Rimuovi la nav esistente
                    existingNav.remove();
                }
                document.getElementById('cinema-fab-btn')?.remove();

                // Crea la nuova nav con le traduzioni aggiornate (bottom bar su mobile, sidebar richiudibile su desktop)
                const cinemaNavHTML = `
                    <nav class="cinema-bottom-nav">
                        <div class="koda-sidebar-brand">
                            <span class="koda-sidebar-title">Koda Cinema</span>
                            <button type="button" class="koda-sidebar-toggle" data-action="toggle-desktop-sidebar" title="${currentLanguage === 'it' ? 'Apri/chiudi barra laterale' : 'Toggle sidebar'}" aria-label="${currentLanguage === 'it' ? 'Apri/chiudi barra laterale' : 'Toggle sidebar'}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/></svg>
                            </button>
                        </div>
                        <button class="cinema-nav-btn ${activeTab === 'videos' ? 'active' : ''}" data-action="set-cinema-tab" data-tab="videos" title="${t.navCinemaVideos || (currentLanguage === 'it' ? 'Video' : 'Videos')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M0 0h24v24H0V0z" fill="none"/>
                                <path d="M10 16.5l6-4.5-6-4.5v9zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
                            </svg>
                            <span>${t.navCinemaVideos || (currentLanguage === 'it' ? 'Video' : 'Videos')}</span>
                        </button>
                        <button class="cinema-nav-btn ${activeTab === 'uni' ? 'active' : ''}" data-action="set-cinema-tab" data-tab="uni" title="Uni">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/>
                            </svg>
                            <span>Uni</span>
                        </button>
                        <button class="cinema-nav-btn ${activeTab === 'favorites' ? 'active' : ''}" data-action="set-cinema-tab" data-tab="favorites" title="${t.navCinemaFavorites || (currentLanguage === 'it' ? 'Preferiti' : 'Favorites')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                            </svg>
                            <span>${t.navCinemaFavorites || (currentLanguage === 'it' ? 'Preferiti' : 'Favorites')}</span>
                        </button>
                        <button class="cinema-nav-btn ${activeTab === 'playlists' ? 'active' : ''}" data-action="set-cinema-tab" data-tab="playlists" title="${t.navCinemaPlaylists || (currentLanguage === 'it' ? 'Playlist' : 'Playlists')}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                <path d="M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z"/>
                            </svg>
                            <span>${t.navCinemaPlaylists || (currentLanguage === 'it' ? 'Playlist' : 'Playlists')}</span>
                        </button>
                        <div class="koda-sidebar-footer">
                            ${kodaAdmin && kodaAdmin.isAdmin() ? `
                            <button class="koda-sidebar-action is-admin" data-action="open-admin-console" title="Admin">
                                <span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg></span>
                                <span>Admin</span>
                            </button>` : ''}
                            <button class="koda-sidebar-action" data-action="exit-cinema" title="${currentLanguage === 'it' ? 'Torna a Koda' : 'Back to Koda'}">
                                <span class="icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg></span>
                                <span>${currentLanguage === 'it' ? 'Torna a Koda' : 'Back to Koda'}</span>
                            </button>
                            <button class="koda-sidebar-action" data-action="open-settings-modal" title="${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}">
                                <span class="icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg></span>
                                <span>${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}</span>
                            </button>
                        </div>
                    </nav>
                    <button id="cinema-fab-btn" class="nav-btn-fab" data-action="create-playlist" title="${currentLanguage === 'it' ? 'Crea playlist' : 'Create playlist'}" style="display: none;">
                        <div class="fab-icon">
                            <svg xmlns="http://www.w3.org/2000/svg" height="28" viewBox="0 0 24 24" width="28" fill="currentColor">
                                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                            </svg>
                        </div>
                    </button>
                `;
                document.body.insertAdjacentHTML('beforeend', cinemaNavHTML);
            };

            // Funzione per aggiornare il badge di notifica del Cinema
            const updateCinemaNotificationBadge = () => {
                const badge = document.getElementById('cinema-notification-badge');
                if (!badge) return;

                const lastVisit = Number.parseInt(readStoredValue('lastCinemaVisit', '0', value => /^\d+$/.test(value)), 10);
                const newVideosCount = youtubeVideosData.filter(video => {
                    if (!video.createdAt || !video.createdAt.seconds) return false;
                    const videoTimestamp = video.createdAt.seconds * 1000;
                    return videoTimestamp > lastVisit;
                }).length;

                if (newVideosCount > 0) {
                    badge.textContent = newVideosCount > 99 ? '99+' : newVideosCount.toString();
                    badge.classList.remove('hidden');
                } else {
                    badge.classList.add('hidden');
                }
            };

            // NUOVO: Funzione per aggiornare il badge di notifica del Catalogo
            const updateExploreNotificationBadge = () => {
                const badge = document.getElementById('explore-notification-badge');
                if (!badge) return;

                const lastVisit = Number.parseInt(readStoredValue('lastExploreVisit', '0', value => /^\d+$/.test(value)), 10);
                const newToolsCount = aiToolsData.filter(tool => {
                    // Controlla se lo strumento ha un timestamp (quelli vecchi potrebbero non averlo)
                    const toolTime = tool.createdAt?.seconds || tool.timestamp?.seconds;
                    if (!toolTime) return false;
                    return (toolTime * 1000) > lastVisit;
                }).length;

                if (newToolsCount > 0) {
                    badge.textContent = newToolsCount > 99 ? '99+' : newToolsCount.toString();
                    badge.classList.remove('hidden');
                } else {
                    badge.classList.add('hidden');
                }
            };

            // ===========================================================
            // NOTIFICHE PUSH/LOCALI + BADGE SULL'ICONA APP
            // (notifica quando i cataloghi video/AI vengono aggiornati)
            // ===========================================================
            const NOTIF = {
                ENABLED: 'koda-notif-enabled',     // master: '1' attivo
                VIDEO: 'koda-notif-video',         // categoria: '0' = off
                AI: 'koda-notif-ai',
                LAST_VIDEO: 'koda-notif-last-video', // ms ultimo elemento già notificato
                LAST_AI: 'koda-notif-last-ai'
            };
            const isNotifMasterOn = () => readStoredValue(NOTIF.ENABLED, '0', value => value === '0' || value === '1') === '1';
            const isNotifCategoryOn = (cat) => {
                if (!isNotifMasterOn()) return false;
                const key = cat === 'video' ? NOTIF.VIDEO : NOTIF.AI;
                return readStoredValue(key, '1', value => value === '0' || value === '1') !== '0'; // default attivo
            };

            // Calcola, per ogni categoria, il numero di nuovi elementi (rispetto alla visita)
            // e il timestamp massimo presente nel catalogo.
            const computeNotifStats = () => {
                const vLast = Number.parseInt(readStoredValue('lastCinemaVisit', '0', value => /^\d+$/.test(value)), 10);
                const aLast = Number.parseInt(readStoredValue('lastExploreVisit', '0', value => /^\d+$/.test(value)), 10);
                let vNew = 0, vMax = 0, aNew = 0, aMax = 0;
                (youtubeVideosData || []).forEach(v => {
                    const ts = v.createdAt && v.createdAt.seconds ? v.createdAt.seconds * 1000 : 0;
                    if (ts > vMax) vMax = ts;
                    if (ts > vLast) vNew++;
                });
                (aiToolsData || []).forEach(t => {
                    const s = (t.createdAt && t.createdAt.seconds) || (t.timestamp && t.timestamp.seconds) || 0;
                    const ts = s * 1000;
                    if (ts > aMax) aMax = ts;
                    if (ts > aLast) aNew++;
                });
                return { video: { new: vNew, max: vMax }, ai: { new: aNew, max: aMax } };
            };

            // Aggiorna il badge numerico sull'icona dell'app installata (Badging API)
            const updateAppIconBadge = () => {
                if (!('setAppBadge' in navigator)) return;
                if (!isNotifMasterOn()) { navigator.clearAppBadge && navigator.clearAppBadge().catch(() => {}); return; }
                const s = computeNotifStats();
                let total = 0;
                if (isNotifCategoryOn('video')) total += s.video.new;
                if (isNotifCategoryOn('ai')) total += s.ai.new;
                if (total > 0) navigator.setAppBadge(total).catch(() => {});
                else navigator.clearAppBadge && navigator.clearAppBadge().catch(() => {});
            };

            // Mostra una notifica di sistema (preferendo il Service Worker).
            // IMPORTANTE: su Android Chrome il costruttore new Notification() NON e'
            // supportato (lancia "Illegal constructor"): le notifiche DEVONO passare
            // dal Service Worker. Inoltre navigator.serviceWorker.ready puo' restare
            // pending all'infinito se nessun SW si attiva, quindi non lo usiamo da solo.
            const showSystemNotification = async (title, body, tag, url) => {
                if (!('Notification' in window) || Notification.permission !== 'granted') return;
                const options = {
                    body, tag, renotify: true,
                    icon: 'icons/icon-192x192.png',
                    badge: 'icons/icon-144x144.png',
                    data: { url }
                };
                try {
                    if (navigator.serviceWorker) {
                        // getRegistration() risponde subito (anche con undefined),
                        // a differenza di .ready che puo' restare pending all'infinito.
                        let reg = await navigator.serviceWorker.getRegistration();
                        if (!reg || !reg.active) {
                            reg = await Promise.race([
                                navigator.serviceWorker.ready,
                                new Promise((res) => setTimeout(() => res(null), 3000))
                            ]);
                        }
                        if (reg && reg.showNotification) {
                            await reg.showNotification(title, options);
                            return;
                        }
                    }
                } catch (e) { /* fallthrough */ }
                // Fallback desktop (su Android lancia un errore, qui catturato).
                try { new Notification(title, options); } catch (e) { /* noop */ }
            };

            // Controlla gli aggiornamenti dei cataloghi e notifica (con dedup via timestamp)
            const runContentNotificationCheck = (silent = false) => {
                if (!isNotifMasterOn()) { updateAppIconBadge(); return; }
                const it = currentLanguage === 'it';
                const s = computeNotifStats();
                const cats = [
                    { on: isNotifCategoryOn('video'), stat: s.video, key: NOTIF.LAST_VIDEO, title: it ? 'Nuovi video 🎬' : 'New videos 🎬', body: (c) => it ? `${c} nuovi contenuti nel catalogo video` : `${c} new items in the video catalog`, tag: 'koda-video', url: '#cinema' },
                    { on: isNotifCategoryOn('ai'), stat: s.ai, key: NOTIF.LAST_AI, title: it ? 'Nuovi strumenti AI 🤖' : 'New AI tools 🤖', body: (c) => it ? `${c} nuovi strumenti AI disponibili` : `${c} new AI tools available`, tag: 'koda-ai', url: '#explore' }
                ];
                cats.forEach(c => {
                    if (!c.on || c.stat.max <= 0) return;
                    const last = Number.parseInt(readStoredValue(c.key, '0', value => /^\d+$/.test(value)), 10);
                    if (last === 0) { writeStoredValue(c.key, c.stat.max); return; } // baseline, non notificare al primo avvio
                    if (c.stat.max > last) {
                        if (!silent && c.stat.new > 0) showSystemNotification(c.title, c.body(c.stat.new), c.tag, c.url);
                        writeStoredValue(c.key, c.stat.max);
                    }
                });
                updateAppIconBadge();
            };

            // ===========================================================
            // NUOVO: Banner "Novità" in-app (alternativa alle notifiche)
            // Mostra all'avvio i nuovi contenuti dall'ultima visita, una volta
            // per sessione. Toccandolo si va alla sezione relativa.
            // ===========================================================
            const showNewContentBanner = () => {
                // Non mostrarlo durante il primissimo avvio (onboarding/registrazione)
                if (!readStoredValue('koda-guest-registered', null, value => value === 'true')) return;
                if (!readStoredValue('koda-onboarding-done', null, value => value === 'true')) return;
                // Una sola volta per sessione
                if (sessionStorage.getItem('koda-novita-shown')) return;
                // Solo in Home, evita sovrapposizioni con modali aperti
                if (currentView !== 'home') return;
                if (document.getElementById('first-launch-modal') || document.getElementById('koda-onboarding-overlay')) return;
                if (document.getElementById('koda-novita-banner')) return;

                const it = currentLanguage === 'it';
                const s = computeNotifStats();
                const parts = [];
                if (s.ai.new > 0) parts.push({ page: 'explore', target: null, count: s.ai.new, label: it ? `${s.ai.new} nuovi strumenti` : `${s.ai.new} new tools`, icon: 'agente' });
                if (s.video.new > 0) parts.push({ page: 'cinema', target: '#video-catalog-btn', count: s.video.new, label: it ? `${s.video.new} nuovi video` : `${s.video.new} new videos`, icon: 'clapperboard' });
                if (parts.length === 0) return;

                sessionStorage.setItem('koda-novita-shown', '1');

                // Ordina per quantità: la categoria con più novità guida il tap
                parts.sort((a, b) => b.count - a.count);
                const primary = parts[0];
                const text = parts.map(p => `<span style="display:inline-flex;align-items:center;gap:5px;"><span style="display:inline-flex;font-size:15px;color:var(--Koda-accent);">${kodaIcon(p.icon)}</span>${escapeHTML(p.label)}</span>`).join('<span style="opacity:0.5;margin:0 6px;">·</span>');

                const banner = document.createElement('div');
                banner.id = 'koda-novita-banner';
                banner.setAttribute('role', 'button');
                banner.setAttribute('tabindex', '0');
                banner.style.cssText = 'position:fixed; top:14px; left:50%; transform:translateX(-50%) translateY(-160%); z-index:9000; display:flex; align-items:center; gap:10px; max-width:calc(100% - 28px); width:max-content; background:var(--Koda-card); color:var(--Koda-text); border:1px solid color-mix(in srgb, var(--Koda-accent) 40%, transparent); border-radius:500px; padding:11px 14px 11px 16px; box-shadow:0 8px 28px rgba(0,0,0,0.45); cursor:pointer; transition:transform 0.4s cubic-bezier(0.25,1,0.5,1), opacity 0.3s ease; font-family:var(--font-family);';
                banner.innerHTML = `
                    <span style="display:inline-flex; color:var(--Koda-accent); font-size:18px;">${kodaIcon('sparkle')}</span>
                    <span style="font-size:13.5px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${text}</span>
                    <button type="button" id="koda-novita-close" aria-label="${it ? 'Chiudi' : 'Close'}" style="background:none; border:none; color:var(--Koda-text-secondary); font-size:20px; line-height:1; cursor:pointer; padding:0 2px; margin-left:2px;">&times;</button>
                `;
                document.body.appendChild(banner);
                requestAnimationFrame(() => { banner.style.transform = 'translateX(-50%) translateY(0)'; });

                let dismissTimer = null;
                const dismiss = () => {
                    if (dismissTimer) clearTimeout(dismissTimer);
                    banner.style.transform = 'translateX(-50%) translateY(-160%)';
                    banner.style.opacity = '0';
                    setTimeout(() => banner.remove(), 400);
                };
                const goToSection = () => {
                    if (window.triggerHaptic) window.triggerHaptic('light');
                    dismiss();
                    if (primary.target) {
                        const el2 = document.querySelector(primary.target);
                        if (el2) { el2.click(); return; }
                    }
                    const navBtn = document.querySelector(`#bottom-nav .nav-btn[data-page="${primary.page}"]`);
                    if (navBtn) navBtn.click();
                };

                banner.querySelector('#koda-novita-close').addEventListener('click', (ev) => { ev.stopPropagation(); dismiss(); });
                banner.addEventListener('click', goToSection);
                banner.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); goToSection(); } });
                dismissTimer = setTimeout(dismiss, 6500);
            };
            window.showNewContentBanner = showNewContentBanner;

            // ---------------------------------------------------------------
            // HARD REFRESH: svuota le cache + aggiorna il Service Worker e
            // ricarica l'app (scarica nuovo sw.js e asset). Le preferenze e il
            // profilo restano in localStorage, quindi NON viene rifatta la
            // creazione del profilo ospite.
            // ---------------------------------------------------------------
            let kodaHardRefreshInProgress = false;
            const kodaHardRefresh = async () => {
                if (kodaHardRefreshInProgress) return;
                kodaHardRefreshInProgress = true;
                try {
                    // 1) Aggiorna la registrazione del SW per scaricare il nuovo sw.js
                    if ('serviceWorker' in navigator) {
                        const reg = await navigator.serviceWorker.getRegistration();
                        if (reg) {
                            try { await reg.update(); } catch (e) { /* noop */ }
                            // Se c'è un worker in attesa, attivalo subito
                            if (reg.waiting) reg.waiting.postMessage({ type: 'koda-skip-waiting' });
                            // 2) Chiedi al SW di svuotare le cache versionate (mantiene le preferenze)
                            const ctrl = navigator.serviceWorker.controller;
                            if (ctrl) {
                                await new Promise((resolve) => {
                                    const channel = new MessageChannel();
                                    const done = setTimeout(resolve, 1500);
                                    channel.port1.onmessage = () => { clearTimeout(done); resolve(); };
                                    try {
                                        ctrl.postMessage({ type: 'koda-clear-caches' }, [channel.port2]);
                                    } catch (e) { clearTimeout(done); resolve(); }
                                });
                            }
                        }
                    }
                    // 3) Fallback: svuota le cache anche direttamente dalla pagina
                    if (window.caches) {
                        const keys = await caches.keys();
                        await Promise.all(keys
                            .filter((k) => k !== 'koda-prefs')
                            .map((k) => caches.delete(k)));
                    }
                } catch (e) {
                    console.warn('Hard refresh: pulizia cache non riuscita', e);
                }
                // 4) Ricarica forzando il bypass della cache HTTP
                const url = new URL(window.location.href);
                url.searchParams.set('_r', Date.now().toString());
                window.location.replace(url.toString());
            };
            window.kodaHardRefresh = kodaHardRefresh;

            // ---------------------------------------------------------------
            // PULL-TO-REFRESH GLOBALE: trascina verso il basso (in cima a
            // qualsiasi schermata) per fare un hard refresh dell'app.
            // ---------------------------------------------------------------
            const setupGlobalPullToRefresh = () => {
                if (window.__kodaPTRSetup) return;
                window.__kodaPTRSetup = true;

                const indicator = document.createElement('div');
                indicator.id = 'koda-global-ptr';
                indicator.innerHTML = '<div class="koda-ptr-spinner"></div>';
                document.body.appendChild(indicator);
                const spinner = indicator.querySelector('.koda-ptr-spinner');

                const THRESHOLD = 90;   // px (dopo lo smorzamento) per attivare
                const MAX = 150;        // px di trascinamento massimo
                const START_TOP = 56;   // deve combaciare con top:-56px nel CSS
                let startY = 0, pulling = false, refreshing = false, scrollEl = null;

                const getScrollParent = (node) => {
                    let el = node;
                    while (el && el !== document.body && el.nodeType === 1) {
                        const oy = getComputedStyle(el).overflowY;
                        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return el;
                        el = el.parentElement;
                    }
                    return el.mainContent || document.getElementById('main-content');
                };

                const setIndicator = (dist) => {
                    const h = Math.min(dist, MAX);
                    indicator.style.transform = `translateX(-50%) translateY(${START_TOP + h}px)`;
                    indicator.style.opacity = Math.min(dist / THRESHOLD, 1).toString();
                    if (spinner) spinner.style.transform = `rotate(${dist * 2.2}deg)`;
                    indicator.classList.toggle('ready', dist >= THRESHOLD);
                };

                const reset = () => {
                    indicator.style.transition = 'transform .3s ease, opacity .3s ease';
                    indicator.style.transform = 'translateX(-50%) translateY(0)';
                    indicator.style.opacity = '0';
                    indicator.classList.remove('ready');
                    setTimeout(() => { indicator.style.transition = ''; }, 320);
                };

                const blockedByOverlay = () => !!document.querySelector(
                    '.modal-overlay.visible, .utility-modal-overlay, #notifications-modal, #side-menu.visible, #koda-app-window, .category-modal.visible'
                );

                document.addEventListener('touchstart', (e) => {
                    if (refreshing || e.touches.length !== 1) { pulling = false; return; }
                    // La sezione News ha un suo pull-to-refresh dedicato
                                        if (blockedByOverlay()) { pulling = false; return; }
                    scrollEl = getScrollParent(e.target);
                    if (scrollEl && scrollEl.scrollTop <= 0) {
                        startY = e.touches[0].clientY;
                        pulling = true;
                    } else {
                        pulling = false;
                    }
                }, { passive: true });

                document.addEventListener('touchmove', (e) => {
                    if (!pulling || refreshing) return;
                    const dist = e.touches[0].clientY - startY;
                    if (dist > 0 && (!scrollEl || scrollEl.scrollTop <= 0)) {
                        setIndicator(dist * 0.5);
                    } else {
                        pulling = false;
                        reset();
                    }
                }, { passive: true });

                const onEnd = (e) => {
                    if (!pulling || refreshing) return;
                    const endY = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientY : startY;
                    const dist = (endY - startY) * 0.5;
                    pulling = false;
                    if (dist >= THRESHOLD) {
                        refreshing = true;
                        indicator.classList.add('refreshing');
                        setIndicator(THRESHOLD);
                        if (window.triggerHaptic) window.triggerHaptic('medium');
                        kodaHardRefresh();
                    } else {
                        reset();
                    }
                };
                document.addEventListener('touchend', onEnd, { passive: true });
                document.addEventListener('touchcancel', () => {
                    if (refreshing) return;
                    pulling = false;
                    reset();
                }, { passive: true });
            };
            window.setupGlobalPullToRefresh = setupGlobalPullToRefresh;


            const sendNotifPrefsToSW = () => {
                try {
                    const ctrl = navigator.serviceWorker && navigator.serviceWorker.controller;
                    if (!ctrl) return;
                    ctrl.postMessage({
                        type: 'koda-notif-prefs',
                        prefs: {
                            enabled: isNotifMasterOn(),
                            video: isNotifCategoryOn('video'),
                            ai: isNotifCategoryOn('ai'),
                            lang: currentLanguage,
                            projectId: 'n8n-riccardo-29-aprile',
                            apiKey: 'AIzaSyDLouTZcRN28riyxBY06XYkWCsGkYbYm-o'
                        }
                    });
                } catch (e) { /* noop */ }
            };

            // Registra / rimuove il Periodic Background Sync per il controllo ad app chiusa
            const registerPeriodicContentSync = async () => {
                try {
                    const reg = navigator.serviceWorker && await navigator.serviceWorker.ready;
                    if (reg && 'periodicSync' in reg) {
                        const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
                        if (status.state === 'granted') {
                            await reg.periodicSync.register('koda-content-check', { minInterval: 6 * 60 * 60 * 1000 });
                        }
                    }
                } catch (e) { /* non supportato: si userà il controllo all'apertura */ }
            };
            const unregisterPeriodicContentSync = async () => {
                try {
                    const reg = navigator.serviceWorker && await navigator.serviceWorker.ready;
                    if (reg && 'periodicSync' in reg) await reg.periodicSync.unregister('koda-content-check');
                } catch (e) { /* noop */ }
            };

            // Richiede il permesso per le notifiche
            const requestNotifPermission = async () => {
                const it = currentLanguage === 'it';
                if (!('Notification' in window)) {
                    showToast(it ? 'Notifiche non supportate da questo browser.' : 'Notifications not supported.');
                    return false;
                }
                if (Notification.permission === 'granted') return true;
                if (Notification.permission === 'denied') {
                    showToast(it ? 'Notifiche bloccate: abilitale dalle impostazioni del sito (icona del lucchetto nella barra degli indirizzi).' : 'Notifications blocked: enable them in the site settings (lock icon in the address bar).');
                    return false;
                }
                // Richiede il permesso. Gestisce sia la forma con Promise sia quella con callback (browser piu' vecchi).
                let perm;
                try {
                    perm = await new Promise((resolve) => {
                        let settled = false;
                        const finish = (p) => { if (!settled) { settled = true; resolve(p); } };
                        const maybePromise = Notification.requestPermission(finish);
                        if (maybePromise && typeof maybePromise.then === 'function') {
                            maybePromise.then(finish).catch(() => finish(Notification.permission));
                        }
                    });
                } catch (e) {
                    perm = Notification.permission;
                }
                if (perm === 'granted') return true;
                if (perm === 'denied') {
                    showToast(it ? 'Notifiche bloccate: abilitale dalle impostazioni del sito (icona del lucchetto nella barra degli indirizzi).' : 'Notifications blocked: enable them in the site settings (lock icon in the address bar).');
                } else {
                    // 'default': l'utente ha chiuso o ignorato il prompt senza scegliere
                    showToast(it ? 'Permesso non concesso. Tocca di nuovo e scegli "Consenti".' : 'Permission not granted. Tap again and choose "Allow".');
                }
                return false;
            };

            // Attiva/disattiva il master delle notifiche
            const toggleNotifMaster = async () => {
                const it = currentLanguage === 'it';
                if (!isNotifMasterOn()) {
                    const ok = await requestNotifPermission();
                    if (!ok) return;
                    writeStoredValue(NOTIF.ENABLED, '1');
                    if (window.triggerHaptic) window.triggerHaptic('light');
                    await registerPeriodicContentSync();
                    runContentNotificationCheck(true); // baseline silenzioso
                    sendNotifPrefsToSW();
                    showToast(it ? 'Notifiche attivate' : 'Notifications enabled');
                    // Notifica di conferma immediata: prova concreta che le notifiche
                    // di sistema funzionano (su Android passa dal Service Worker).
                    showSystemNotification(
                        'Koda AI',
                        it ? 'Notifiche attivate! Ti avviseremo quando arrivano nuovi video o strumenti AI.' : "Notifications enabled! We'll alert you about new videos and AI tools.",
                        'koda-welcome',
                        '#home'
                    );
                } else {
                    writeStoredValue(NOTIF.ENABLED, '0');
                    if (window.triggerHaptic) window.triggerHaptic('light');
                    await unregisterPeriodicContentSync();
                    navigator.clearAppBadge && navigator.clearAppBadge().catch(() => {});
                    sendNotifPrefsToSW();
                    showToast(it ? 'Notifiche disattivate' : 'Notifications disabled');
                }
                if (document.getElementById('notifications-modal')) openNotificationsModal();
            };

            // Attiva/disattiva una singola categoria
            const toggleNotifCategory = (cat) => {
                const key = cat === 'video' ? NOTIF.VIDEO : NOTIF.AI;
                const current = readStoredValue(key, '1', value => value === '0' || value === '1') !== '0';
                writeStoredValue(key, current ? '0' : '1');
                if (window.triggerHaptic) window.triggerHaptic('light');
                updateAppIconBadge();
                sendNotifPrefsToSW();
                if (document.getElementById('notifications-modal')) openNotificationsModal();
            };

            // Inizializza le notifiche all'avvio dell'app
            const initNotifications = () => {
                // Sincronizza le preferenze con il SW quando prende il controllo
                if (navigator.serviceWorker) {
                    if (navigator.serviceWorker.controller) sendNotifPrefsToSW();
                    navigator.serviceWorker.addEventListener('controllerchange', sendNotifPrefsToSW);
                }
                // Ricontrolla gli aggiornamenti quando l'app torna in primo piano
                if (!window._kodaNotifVisibilityBound) {
                    window._kodaNotifVisibilityBound = true;
                    document.addEventListener('visibilitychange', () => {
                        if (document.visibilityState === 'visible') runContentNotificationCheck(false);
                    });
                    // Messaggio dal Service Worker (click su notifica) → naviga alla sezione
                    if (navigator.serviceWorker) {
                        navigator.serviceWorker.addEventListener('message', (event) => {
                            const d = event.data || {};
                            if (d.type === 'koda-open' && d.url && d.url.startsWith('#')) {
                                const page = d.url.substring(1);
                                const validPages = ['home', 'top-ai', 'explore', 'favorites', 'apps', 'cinema'];
                                if (validPages.includes(page)) {
                                    currentView = page;
                                    if (page === 'explore') { writeStoredValue('lastExploreVisit', Date.now()); updateExploreNotificationBadge(); }
                                    if (page === 'cinema') { writeStoredValue('lastCinemaVisit', Date.now()); updateCinemaNotificationBadge(); }
                                    try { renderView(); } catch (e) { window.location.hash = d.url; }
                                    updateAppIconBadge();
                                }
                            }
                        });
                    }
                }
                runContentNotificationCheck(false);
            };

            // Modale impostazioni notifiche
            const openNotificationsModal = () => {
                const it = currentLanguage === 'it';
                const masterOn = isNotifMasterOn();
                const supported = ('Notification' in window);
                const denied = supported && Notification.permission === 'denied';

                const row = (titleTxt, descTxt, isOn, action, dataAttr = '', disabled = false) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:16px;background:rgba(128,128,128,0.1);border-radius:12px;${disabled ? 'opacity:0.5;pointer-events:none;' : 'cursor:pointer;'}" ${disabled ? '' : `data-action="${action}" ${dataAttr}`}>
                        <div style="text-align:left;">
                            <div style="font-weight:700;font-size:15px;color:var(--Koda-text);">${titleTxt}</div>
                            <div style="font-size:12px;color:var(--Koda-text-secondary);margin-top:4px;line-height:1.3;">${descTxt}</div>
                        </div>
                        <div style="width:48px;height:28px;background:${isOn ? 'var(--Koda-accent)' : '#3e3e3e'};border-radius:14px;position:relative;transition:background 0.3s;flex-shrink:0;">
                            <div style="width:24px;height:24px;background:#fff;border-radius:50%;position:absolute;top:2px;left:${isOn ? '22px' : '2px'};transition:left 0.3s;box-shadow:0 2px 4px rgba(0,0,0,0.2);"></div>
                        </div>
                    </div>`;

                const categoriesHTML = masterOn ? `
                    <label style="display:block;font-size:12px;font-weight:800;color:var(--Koda-text-secondary);text-transform:uppercase;margin:24px 0 12px;text-align:left;">${it ? 'Categorie' : 'Categories'}</label>
                    <div style="display:flex;flex-direction:column;gap:10px;">
                        ${row(`<span style="display:inline-flex;align-items:center;gap:8px;">${kodaIcon('video')} ${it ? 'Video' : 'Videos'}</span>`, it ? 'Nuovi video nel catalogo' : 'New videos in the catalog', isNotifCategoryOn('video'), 'toggle-notif-video')}
                        ${row(`<span style="display:inline-flex;align-items:center;gap:8px;">${kodaIcon('agente')} ${it ? 'Strumenti AI' : 'AI Tools'}</span>`, it ? 'Nuovi strumenti AI aggiunti' : 'New AI tools added', isNotifCategoryOn('ai'), 'toggle-notif-ai')}
                    </div>` : '';

                const deniedHTML = denied ? `<div style="margin-top:16px;padding:14px;border-radius:10px;background:rgba(226,85,106,0.12);color:#e2556a;font-size:13px;text-align:left;display:flex;align-items:flex-start;gap:10px;"><span style="display:inline-flex;font-size:18px;margin-top:1px;flex-shrink:0;">${kodaIcon('warning')}</span><span>${it ? 'Le notifiche sono bloccate nel browser. Abilitale dalle impostazioni del sito per riceverle.' : 'Notifications are blocked. Enable them in your browser site settings.'}</span></div>` : '';
                const unsupportedHTML = !supported ? `<div style="margin-top:16px;padding:14px;border-radius:10px;background:rgba(128,128,128,0.12);color:var(--Koda-text-secondary);font-size:13px;text-align:left;">${it ? 'Questo browser non supporta le notifiche.' : 'This browser does not support notifications.'}</div>` : '';

                const modalHTML = `
                <div id="notifications-modal" class="modal-overlay visible" style="background:var(--Koda-bg);z-index:10006;align-items:flex-start;padding:0;overflow-y:auto;">
                    <div class="modal-content" style="text-align:left;width:100%;max-width:500px;min-height:100vh;border-radius:0;margin:0 auto;padding:40px 24px;">
                        <button class="modal-close-btn" data-action="close-modal" style="top:20px;right:24px;font-size:36px;">×</button>
                        <h2 style="margin-bottom:8px;display:flex;align-items:center;gap:10px;"><span style="display:inline-flex;color:var(--Koda-accent);">${kodaIcon('bell')}</span> ${it ? 'Notifiche' : 'Notifications'}</h2>
                        <p style="font-size:13px;color:var(--Koda-text-secondary);margin-bottom:28px;line-height:1.4;">${it ? "Ricevi un avviso sull'icona dell'app quando vengono aggiunti nuovi video o strumenti AI." : 'Get an alert on the app icon when new videos or AI tools are added.'}</p>
                        ${row(it ? 'Abilita notifiche' : 'Enable notifications', it ? 'Attiva gli avvisi di aggiornamento' : 'Turn on update alerts', masterOn, 'toggle-notif-master', '', !supported)}
                        ${categoriesHTML}
                        ${deniedHTML}
                        ${unsupportedHTML}
                    </div>
                </div>`;
                if (!document.getElementById('notifications-modal')) {
                    history.pushState({ modal: 'notifications', page: currentView }, '', '');
                }
                el.modalContainer.innerHTML = modalHTML;
            };
            window.openNotificationsModal = openNotificationsModal;

            const renderView = () => {
                const initialLoader = document.getElementById('initial-loader');
                if (initialLoader) {
                    initialLoader.remove();
                }

                // GESTIONE VISIBILITÀ BARRA DI NAVIGAZIONE E PADDING
                // Nascondi la bottom nav se siamo nel cinema o dettaglio video
                if (currentView === 'cinema' || currentView === 'video-detail') {
                    el.bottomNav.style.display = 'none';
                    el.mainContent.style.paddingBottom = '0';
                } else {
                    el.bottomNav.style.display = 'flex';
                    el.mainContent.style.paddingBottom = `var(--bottom-nav-height)`;
                }

                // La home lascia scorrere solo il pannello messaggi, mantenendo fermo lo sfondo.
                el.mainContent.classList.toggle('chatbot-view', currentView === 'home');
                el.mainContent.style.overflowY = currentView === 'home' ? 'hidden' : 'auto';

                // Close any open dropdowns when navigating
                closeUserProfileDropdown();
                el.mainContent.innerHTML = '';

                const t = translations[currentLanguage];
                const staticTools = window.getLocalizedToolsData(currentLanguage);
                const allTools = getAllToolsForCurrentUser(); // Use combined list for search/explore
                const isGuest = !currentUser.uid;
                // Check privileged status loaded from Firestore
                const isPrivileged = currentUser.uid && currentUser.isPrivileged;
                const pageTitles = { home: t.pageTitleHome, 'top-ai': t.pageTitleTopAI, explore: t.pageTitleSearch, favorites: t.pageTitleLibrary, cinema: t.pageTitleCinema, news: t.pageTitleNews, apps: t.pageTitleApps };

                // Top bar is only rendered for non-home views
                if (currentView !== 'home') {
                    const globalControls = getGlobalControlsHTML();
                    const pageTitle = pageTitles[currentView] || currentView;
                    const t = translations[currentLanguage];

                    // Top bar speciale per Cinema con pulsante di uscita
                    if (currentView === 'cinema') {
                        const topBarHTML = `<div class="user-chat-header">
                        <button class="chat-header-btn" data-action="exit-cinema" title="${t.backToApp || 'Torna all\'app'}">
                            <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
                                <path d="M0 0h24v24H0z" fill="none"/>
                                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
                            </svg>
                        </button>
                        <div id="profile-avatar-menu" style="margin-left: 8px;">${globalControls.avatar}</div>
                        <div class="user-chat-info" style="flex-grow: 1;">
                            <span style="font-weight: 600; font-size: 18px;">${pageTitle}</span>
                        </div>
                        <div id="global-controls">
                            <button class="global-btn" id="cinema-home-btn" data-action="exit-cinema" title="${t.backToApp || 'Torna all\'app'}">
                                <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
    <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
</svg>
                            </button>
                            ${globalControls.otherControls.replace(/<button id="video-catalog-btn"[^>]*>[\s\S]*?<\/button>/g, '')}
                        </div>
                    </div>`;
                        el.mainContent.insertAdjacentHTML('beforeend', topBarHTML);
                    } else if (currentView === 'video-detail') {
                        // Top bar per dettaglio video con pulsante indietro
                        const topBarHTML = `<div class="user-chat-header">
                        <button class="chat-header-btn" data-action="back-to-cinema" title="${t.back || 'Indietro'}">
                            <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor">
                                <path d="M0 0h24v24H0z" fill="none"/>
                                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
                            </svg>
                        </button>
                        <div id="profile-avatar-menu" style="margin-left: 8px;">${globalControls.avatar}</div>
                        <div class="user-chat-info" style="flex-grow: 1;">
                            <span style="font-weight: 500;">${t.videoDetail || 'Dettaglio Video'}</span>
                        </div>
                        <div id="global-controls">
                            ${globalControls.otherControls.replace(/<button id="video-catalog-btn"[^>]*>[\s\S]*?<\/button>/g, '')}
                        </div>
                    </div>`;
                        el.mainContent.insertAdjacentHTML('beforeend', topBarHTML);
                    } else {
                        // Top bar normale per altre pagine
                        const topBarHTML = `<div class="user-chat-header">
                        <div id="profile-avatar-menu" style="margin-left: 8px;">${globalControls.avatar}</div>
                        <div class="user-chat-info" style="flex-grow: 1;"><span style="font-weight: 600; font-size: 18px;">${pageTitle || 'Koda'}</span></div>
                        <div id="global-controls">${globalControls.otherControls}</div>
                    </div>`;
                        el.mainContent.insertAdjacentHTML('beforeend', topBarHTML);
                    }
                }

                const contentArea = document.createElement('div');
                contentArea.id = 'content-area';
                // Aggiungi animazione di transizione pagina
                contentArea.classList.add('page-transition');

                if (currentView === 'home') {
                    // Home: solo lo sfondo animato e una barra che avvia il tutorial.
                    // In alto restano Cinema e l'ingranaggio delle impostazioni (servono anche al tour).
                    const globalControls = getGlobalControlsHTML();
                    const it = currentLanguage === 'it';
                    const homeTitle = pageTitles.home || 'Home';
                    el.mainContent.insertAdjacentHTML('beforeend', `<div class="user-chat-header">
                    <div id="profile-avatar-menu" style="margin-left: 8px;">${globalControls.avatar}</div>
                    <div class="user-chat-info" style="flex-grow: 1;"><span style="font-weight: 600; font-size: 18px;">${escapeHTML(homeTitle)}</span></div>
                    <div id="global-controls">${globalControls.otherControls}</div>
                </div>`);
                    const home = document.createElement('div');
                    home.id = 'koda-home';
                    home.className = 'koda-home';
                    // App predefinita (Impostazioni > App nella Home): all'avvio di Koda si apre a tutto
                    // schermo con la sua barra in alto e la sua barra in basso, come aprirla da Apps.
                    // Il suo "indietro" (o il tasto indietro del telefono) torna a questa Home normale.
                    const homeApp = KODA_MINI_APPS.find(app => app.id === readStoredValue('koda-home-app', ''));
                    if (homeApp && !window.kodaHomeAppOpened && !document.getElementById('koda-app-window')) {
                        window.kodaHomeAppOpened = true;
                        setTimeout(() => {
                            if (currentView === 'home' && !document.getElementById('koda-app-window')) openKodaApp(homeApp.id);
                        }, 0);
                    }
                    {
                    home.innerHTML = `
                        <div class="koda-home-logo" aria-hidden="true"><span>Koda</span> <span class="koda-home-logo-ai">AI</span></div>
                        <button type="button" class="koda-home-bar" data-action="replay-tutorial" aria-label="${it ? 'Avvia il tutorial di Koda' : 'Start the Koda tutorial'}">
                            <span class="koda-home-bar-text">${it ? 'Tocca per scoprire Koda' : 'Tap to discover Koda'}</span>
                            <span class="koda-home-bar-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
                        </button>`;
                    el.mainContent.appendChild(home);
                    if (kodaAdmin) kodaAdmin.registerHomeEasterEgg(home.querySelector('.koda-home-logo'));
                    }
                } else if (currentView === 'top-ai') {

                    // --- LOGICA AI DEL GIORNO ---
                    // Calcoliamo l'indice in base al giorno dell'anno, così cambia ogni 24h
                    const dayOfYear = Math.floor(Date.now() / 86400000);
                    const dailyAiIndex = dayOfYear % staticTools.length;
                    const aiOfTheDay = staticTools[dailyAiIndex] || staticTools[0];

                    const dailyAiHTML = `
                        <div class="koda-daily-card" data-action="open-detail-modal" data-id="${aiOfTheDay.id}">
                            <div class="koda-daily-bg">${kodaIcon('sparkle', 120)}</div>
                            <div class="koda-daily-kicker">
                                <span style="display:inline-flex;">${kodaIcon('sparkle')}</span> ${currentLanguage === 'it' ? 'La Scoperta di Oggi' : 'App of the Day'}
                            </div>
                            <div class="koda-daily-body">
                                <img src="${safeImageSrc(aiOfTheDay.logoUrl)}" class="koda-daily-logo" alt="${escapeHTML(aiOfTheDay.name)}">
                                <div class="koda-daily-info">
                                    <h3 class="koda-daily-title">${escapeHTML(aiOfTheDay.name)}</h3>
                                    <p class="koda-daily-desc">${aiOfTheDay.description}</p>
                                </div>
                            </div>
                            <div class="koda-daily-foot">
                                <span style="display:inline-flex;">${kodaIcon('clock')}</span> ${currentLanguage === 'it' ? 'Nuova scoperta ogni giorno' : 'A new discovery every day'}
                            </div>
                        </div>
                    `;
                    // --- FINE AI DEL GIORNO ---

                    // Limita a 4 le AI In evidenza
                    const featuredTools = staticTools.filter(t => t.isFeatured).slice(0, 4); // Solo 4 AI In evidenza
                    let contentHTML = dailyAiHTML + `<div class="section-title"><span class="section-title-icon" style="color:var(--Koda-accent);display:inline-flex;vertical-align:-0.14em;">${kodaIcon('featured')}</span> <span data-translate="featured">${t.featured}</span><span class="featured-disclaimer" data-translate="featuredDisclaimer">${t.featuredDisclaimer}</span></div><div class="grid-container featured-ai-grid">`;

                    // Render static featured tools, potentially replaced by user tools
                    contentHTML += featuredTools.map(staticTool => {
                        const replacementToolId = currentUser.uid && currentUser.userFeaturedReplacements ? currentUser.userFeaturedReplacements[staticTool.id] : null;
                        const toolToDisplay = replacementToolId ? (currentUser.userTools || []).find(ut => ut.id === replacementToolId) : staticTool;
                        if (!toolToDisplay) return '';
                        // Passiamo l'ID dello strumento statico originale come opzione, in modo che createGridCard sappia come gestire la rimozione della sostituzione
                        return createGridCard(toolToDisplay, 'top-ai-featured', { staticToolId: staticTool.id });
                    }).join('');

                    contentHTML += `</div>`; // Close grid-container



                    const rankingCategoryIdentifiers = ["All", ...new Set(aiRankingsData.map(r => r.category))];
                    const filtersHTML = `<div class="filters-container">
                    <div class="filter-pills" id="ranking-filters">
                        ${rankingCategoryIdentifiers.map(id => `<button class="pill-btn ${rankingFilter === id ? 'active' : ''}" data-action="set-ranking-filter" data-filter="${id}">${id === 'All' ? t.filterAll : getTranslatedCategoryName(id)}</button>`).join('')}
                    </div>
                </div>`;

                    const createRankingItem = (toolId, rank, ranking) => {
                        // Find the tool in the static list first, then user tools if not found
                        const tool = staticTools.find(t => t.id === toolId) || (currentUser.userTools || []).find(t => t.id === toolId);
                        if (!tool) return '';
                        const localizedReason = ranking?.reasons?.[toolId]?.[currentLanguage]
                            || ranking?.reasons?.[toolId]
                            || (() => {
                                const details = [];
                                if (tool.pricing) details.push(tool.pricing);
                                const specs = getToolSpecializationTypes(tool).map(catalogSpecializationLabel);
                                if (specs.length) details.push(specs.join(', '));
                                if (!details.length) return '';
                                return `${currentLanguage === 'it' ? 'Caratteristiche' : 'Features'}: ${details.join(' · ')}`;
                            })();
                        return `
                        <li class="ranking-item stagger-item" data-id="${tool.id}">
                            <span class="ranking-item-rank">${rank}</span>
                            <img src="${safeImageSrc(tool.logoUrl)}" alt="${escapeHTML(tool.name)}" class="ranking-item-logo" loading="lazy">
                            <div class="ranking-item-info">
                                <div class="tool-name">${escapeHTML(tool.name)}</div>
                                <div class="ranking-item-reason">${escapeHTML(localizedReason)}</div>
                            </div>
                        </li>
                    `;
                    };

                    const rankingsHTML = `
<div class="section-title koda-admin-section-row" style="margin-top: 40px;">
    <span data-translate="rankingsTitle">${t.rankingsTitle}</span>
    ${kodaAdmin && kodaAdmin.isAdmin() ? `<button type="button" class="koda-admin-quick-pill" data-action="admin-manage-rankings">${currentLanguage === 'it' ? 'Gestisci Classifiche' : 'Manage Rankings'}</button>` : ''}
</div>
${filtersHTML}
<div class="ranking-section-container">
    ${aiRankingsData.map(ranking => `
        <div class="ranking-card" data-ranking-category="${ranking.category}">
            <h3>${currentLanguage === 'it' ? ranking.title_it : ranking.title_en}</h3>
            <p class="ranking-methodology">${escapeHTML((currentLanguage === 'it' ? ranking.methodology_it : ranking.methodology_en) || (currentLanguage === 'it' ? 'Gli strumenti sono valutati per capacità, costi e opinioni personali.' : 'Tools are evaluated based on capabilities, costs, and personal opinions.'))}</p>
            <ol class="ranking-list">
                ${ranking.toolIds.map((id, index) => createRankingItem(id, index + 1, ranking)).join('')}
            </ol>
        </div>
    `).join('')}
</div>
`;

                    contentHTML += rankingsHTML;
                    contentArea.innerHTML = contentHTML;
                    el.mainContent.appendChild(contentArea);

                    const rankingCards = document.querySelectorAll('.ranking-card');
                    rankingCards.forEach(card => {
                        if (rankingFilter !== 'All' && card.dataset.rankingCategory !== rankingFilter) {
                            card.classList.add('hidden');
                        } else {
                            card.classList.remove('hidden'); // Ensure it's visible if filter matches or is 'All'
                        }
                    });

                } else if (currentView === 'apps') {
                    // Sezione Apps: un "telefono nel telefono" con app pronte da aprire e usare.
                    const it = currentLanguage === 'it';
                    const appIcons = KODA_MINI_APPS.map((app, index) => `
                        <button type="button" class="koda-launcher-app" data-action="open-koda-app" data-app="${app.id}" style="--i:${index}" aria-label="${escapeHTML(app.name[it ? 'it' : 'en'])}">
                            <span class="koda-launcher-icon" style="background:${app.background};">${app.icon}</span>
                            <span class="koda-launcher-label">${escapeHTML(app.name[it ? 'it' : 'en'])}</span>
                        </button>`).join('');
                    contentArea.innerHTML = `
                        <section class="koda-launcher" aria-label="${it ? 'App di Koda' : 'Koda apps'}">
                            <div class="koda-launcher-grid">${appIcons}
                                <div class="koda-launcher-app is-soon" style="--i:${KODA_MINI_APPS.length}" aria-hidden="true">
                                    <span class="koda-launcher-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>
                                    <span class="koda-launcher-label">${it ? 'In arrivo' : 'Coming soon'}</span>
                                </div>
                            </div>
                            <button type="button" class="koda-launcher-default" data-action="open-home-app-settings">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
                                <span>${it ? 'App predefinita' : 'Default app'}: <b>${escapeHTML((KODA_MINI_APPS.find(app => app.id === readStoredValue('koda-home-app', ''))?.name[it ? 'it' : 'en']) || (it ? 'nessuna' : 'none'))}</b></span>
                            </button>
                            <p class="koda-launcher-hint">${it ? 'Ogni app/file rimane 100% offline.' : 'Every app/file stays 100% offline.'}</p>
                        </section>`;
                    el.mainContent.appendChild(contentArea);
                    window.kodaFitLauncher();
                } else if (currentView === 'cinema') {
                    // NUOVA PAGINA CINEMA - Stile identico a top-ai
                    renderCinemaPage(contentArea, t);
                    el.mainContent.appendChild(contentArea);

                    // MODIFICATO: Crea o aggiorna la bottom nav del Cinema
                    createOrUpdateCinemaNav();
                } else if (currentView === 'video-detail') {
                    // NUOVA PAGINA DETTAGLIO VIDEO
                    renderVideoDetailPage(contentArea, t);
                    el.mainContent.appendChild(contentArea);

                } else if (currentView === 'explore') {
                    // Load AI filter state
                    const aiSelectedCategories = readStoredJSON('ai-selected-categories', []);
                    const aiSelectedPricing = readStoredJSON('ai-selected-pricing', []);
                    const hasActiveFilters = aiSelectedCategories.length > 0 || aiSelectedPricing.length > 0;
                    const categoryCountText = aiSelectedCategories.length > 0
                        ? ` (${aiSelectedCategories.length})`
                        : '';
                    const pricingCountText = aiSelectedPricing.length > 0
                        ? ` (${aiSelectedPricing.length})`
                        : '';

                    el.mainContent.insertAdjacentHTML('beforeend', `
                        <div class="search-bar-container">
                            <input type="text" id="search-input" placeholder="${t.searchPlaceholder}">
                        </div>
                        <div class="koda-filter-bar">
                            <button class="filter-btn ${!hasActiveFilters ? 'active' : ''}" data-action="clear-ai-filters">
                                ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                            </button>
                            <button class="filter-btn ${aiSelectedCategories.length > 0 ? 'active' : ''}" data-action="open-ai-category-modal">
                                ${kodaIcon('categories')}
                                ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${categoryCountText}
                            </button>
                            <button class="filter-btn ${aiSelectedPricing.length > 0 ? 'active' : ''}" data-action="open-ai-pricing-modal">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/></svg>
                                ${currentLanguage === 'it' ? 'Prezzo' : 'Price'}${pricingCountText}
                            </button>
                        </div>
                    `);


                    if (exploreFilter.type) {
                        const allTools = getAllToolsForCurrentUser();
                        const uniqueTools = allTools.filter((tool, idx, arr) => arr.findIndex(t => t.id === tool.id) === idx);
                        let filteredTools = uniqueTools.filter(t => t[exploreFilter.type] === exploreFilter.value);

                        // Apply pricing filter if active
                        if (aiSelectedPricing.length > 0) {
                            filteredTools = filteredTools.filter(tool => aiSelectedPricing.includes(tool.pricing));
                        }

                        const title = exploreFilter.type === 'category' ? `${getCategoryEmoji(exploreFilter.value)} ${getTranslatedCategoryName(exploreFilter.value)}` : `${t.toolsFrom} ${exploreFilter.value}`;

                        contentArea.innerHTML = `
                            <div class="back-button" data-action="back-to-explore">${t.backToSearch}</div>
                            <div class="koda-explore-head">
                                <h2 class="section-title">${title}</h2>
                                <div id="multi-select-toolbar">
                                    <button class="pill-btn" data-action="toggle-multi-select">
                                        ${t.multiSelect}
                                    </button>
                                </div>
                            </div>
                            <div class="list-container" id="filtered-tools-list">
                                ${filteredTools.map(tool => createListCard(tool, 'explore')).join('')}
                            </div>
                        `;

                    } else {
                        const toolsByCategory = {};
                        let allTools = getAllToolsForCurrentUser();

                        // Apply category filter
                        if (aiSelectedCategories.length > 0) {
                            allTools = allTools.filter(tool => aiSelectedCategories.includes(tool.category));
                        }

                        // Apply pricing filter
                        if (aiSelectedPricing.length > 0) {
                            allTools = allTools.filter(tool => aiSelectedPricing.includes(tool.pricing));
                        }

                        allTools.forEach(tool => {
                            const category = tool.category;
                            if (!toolsByCategory[category]) {
                                toolsByCategory[category] = [];
                            }
                            toolsByCategory[category].push(tool);
                        });

                        let feedHTML = '';

                        // NUOVO: Sezione "Visti di recente"
                        const recentTools = getRecentlyViewedTools();
                        if (recentTools.length > 0) {
                            feedHTML += `
                                <div class="feed-section">
                                    <div class="feed-section-header">
                                        <h2 class="feed-section-title">${kodaIcon('clock')} ${currentLanguage === 'it' ? 'Visti di recente' : 'Recently viewed'}</h2>
                                        <button class="see-all-btn" data-action="clear-recently-viewed">
                                            ${currentLanguage === 'it' ? 'Cancella' : 'Clear'}
                                        </button>
                                    </div>
                                    <div class="horizontal-scroll-container">
                                        ${recentTools.map(tool => `
                                            <div class="tool-item-horizontal stagger-item" data-id="${tool.id}">
                                                <div class="tool-item-logo-container">
                                                    <img src="${safeImageSrc(tool.logoUrl)}" class="tool-logo" alt="${escapeHTML(tool.name)}" loading="lazy">
                                                </div>
                                                <div class="tool-item-name">${escapeHTML(tool.name)}</div>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                        }

                        // NUOVO: Sezione "Nuovi Arrivi"
                        const newTools = allTools.filter(t => isToolNew(t));
                        if (newTools.length > 0) {
                            feedHTML += `
                                <div class="feed-section">
                                    <div class="feed-section-header">
                                        <h2 class="feed-section-title section-title-accent">${kodaIcon('sparkle')} ${t.newArrivals || 'Nuovi Arrivi'}</h2>
                                    </div>
                                    <div class="horizontal-scroll-container">
                                        ${newTools.map(tool => `
                                            <div class="tool-item-horizontal stagger-item" data-id="${tool.id}">
                                                <div class="tool-item-logo-container" style="position: relative;">
                                                    <div class="new-badge-overlay">${t.newBadge || 'NEW'}</div>
                                                    <img src="${safeImageSrc(tool.logoUrl)}" class="tool-logo" alt="${escapeHTML(tool.name)}" loading="lazy">
                                                </div>
                                                <div class="tool-item-name">${escapeHTML(tool.name)}</div>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                        }

                        categories.forEach(category => {
                            const categoryId = category.id;
                            const categoryName = getTranslatedCategoryName(categoryId);
                            const tools = toolsByCategory[categoryId] || [];

                            if (tools.length > 0) {
                                // Cambiato t.browseAll in una stringa fissa per evitare errori se t non è definito qui
                                const seeAllText = (t && t.browseAll) ? t.browseAll : 'Vedi tutti';
                                feedHTML += `
                                <div class="feed-section">
                                    <div class="feed-section-header">
                                        <h2 class="feed-section-title">${getCategoryEmoji(categoryId)} ${categoryName}</h2>
                                        <button class="see-all-btn" data-action="set-explore-filter" data-filter-type="category" data-filter-value="${categoryId}">
                                            ${seeAllText} >
                                        </button>
                                    </div>
                                    <div class="horizontal-scroll-container">
                                        ${tools.map(tool => `
                                            <div class="tool-item-horizontal stagger-item" data-id="${tool.id}">
                                                <div class="tool-item-logo-container">
                                                    <img src="${safeImageSrc(tool.logoUrl)}" class="tool-logo" alt="${escapeHTML(tool.name)}" loading="lazy">
                                                </div>
                                                <div class="tool-item-name">${escapeHTML(tool.name)}</div>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                            }
                        });

                        contentArea.innerHTML = feedHTML;
                    }

                    el.mainContent.appendChild(contentArea);
                } else if (currentView === 'favorites') { // NUOVO: Vista Libreria stile Koda
                    // Se stiamo visualizzando una collezione specifica
                    if (activeCollectionId) {
                        const collection = getCollectionById(activeCollectionId);
                        if (!collection) {
                            activeCollectionId = null;
                            renderView();
                            return;
                        }

                        const count = collection.toolIds.length;
                        const countText = count === 1 ? t.toolCount.replace('%d', count) : t.toolsCount.replace('%d', count);
                        const logoUrl = currentTheme === 'light'
                            ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                            : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                        const coverHTML = collection.coverImage
                            ? `<img src="${safeImageSrc(collection.coverImage)}" alt="${escapeHTML(collection.name)}">`
                            : `<img src="${logoUrl}" alt="Koda Logo" style="width: 100%; height: 100%; object-fit: cover; background: var(--Koda-card);">`;

                        const headerHTML = `
                            <div class="collection-detail-header">
                                <div class="collection-detail-cover">${coverHTML}</div>
                                <div class="collection-detail-info">
                                    <div class="collection-detail-type">${t.libraryCollections}</div>
                                    <h1 class="collection-detail-name">${escapeHTML(collection.name)}</h1>
                                    <div class="collection-detail-count">${countText}</div>
                                </div>
                            </div>
                        `;

                        const backButtonHTML = `
                            <div class="koda-collection-toolbar">
                                ${!selectionMode ? `
                                    <button class="pill-btn" data-action="back-to-collections">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
                                        ${currentLanguage === 'it' ? 'Indietro' : 'Back'}
                                    </button>
                                    <button class="pill-btn" data-action="share-collection" data-collection-id="${escapeHTML(collection.id)}">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                                        ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                                    </button>
                                ` : ''}
                                ${collection.toolIds.length > 0 && selectionMode ? `
                                    <button class="pill-btn" data-action="toggle-selection-mode" id="selection-mode-btn">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                                        ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                    </button>
                                    <button class="pill-btn" data-action="remove-selected-from-collection" ${selectedTools.size === 0 ? 'disabled' : ''}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                                        ${currentLanguage === 'it' ? 'Rimuovi' : 'Remove'}
                                    </button>
                                ` : ''}
                                ${collection.toolIds.length > 0 && !selectionMode ? `
                                    <button class="pill-btn koda-collection-toolbar-right" data-action="toggle-selection-mode" id="selection-mode-btn">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                                        ${currentLanguage === 'it' ? 'Seleziona' : 'Select'}
                                    </button>
                                ` : ''}
                            </div>
                        `;

                        const searchDetailHTML = collection.toolIds.length > 0 ? `
                            <div class="koda-library-search-wrap">
                                <input type="search" id="collection-detail-search-input" class="modal-search-input"
                                    placeholder="${currentLanguage === 'it' ? 'Cerca nella collezione...' : 'Search in collection...'}"
                                    value="${escapeHTML(collectionDetailSearchQuery)}" autocomplete="off">
                            </div>
                        ` : '';

                        contentArea.innerHTML = backButtonHTML + headerHTML + searchDetailHTML;

                        // Renderizza gli strumenti della collezione come lista filtrabile per nome
                        const toolsContainer = document.createElement('div');
                        toolsContainer.className = 'list-container';
                        toolsContainer.id = 'collection-detail-tools-list';

                        const allTools = getAllToolsForCurrentUser();
                        const collectionTools = collection.toolIds
                            .map(id => allTools.find(t => t.id === id))
                            .filter(Boolean);

                        const renderCollectionTools = () => {
                            if (collectionTools.length === 0) {
                                toolsContainer.innerHTML = `<div id="empty-state">${t.emptyCollection}</div>`;
                                return;
                            }
                            const q = collectionDetailSearchQuery.trim().toLowerCase();
                            const filtered = q
                                ? collectionTools.filter(tool => (tool.name || '').toLowerCase().includes(q))
                                : collectionTools;
                            toolsContainer.innerHTML = filtered.length > 0
                                ? filtered.map(tool => createListCard(tool, 'collection')).join('')
                                : `<div id="empty-state">${t.noResultsFor} "${escapeHTML(collectionDetailSearchQuery.trim())}"</div>`;
                        };

                        renderCollectionTools();
                        contentArea.appendChild(toolsContainer);
                        el.mainContent.appendChild(contentArea);

                        const detailSearchInput = document.getElementById('collection-detail-search-input');
                        if (detailSearchInput) {
                            detailSearchInput.addEventListener('input', (e) => {
                                collectionDetailSearchQuery = e.target.value;
                                renderCollectionTools();
                            });
                        }
                        return;
                    }

                    // --- STRUTTURA LIBRERIA CON FILTRI E RICERCA ---
                    const librarySearchPlaceholder = libraryTab === 'favorites'
                        ? (currentLanguage === 'it' ? 'Cerca nei preferiti...' : 'Search favorites...')
                        : (currentLanguage === 'it' ? 'Cerca nelle collezioni...' : 'Search collections...');

                    const filtersHTML = `
                        <div class="koda-library-topbar">
                            <div id="library-filters-container">
                                <div class="filter-pills" id="library-filters">
                                    <button class="pill-btn ${libraryTab === 'favorites' ? 'active' : ''}" data-action="set-library-tab" data-tab="favorites">${kodaIcon('star')} ${t.libraryFavorites}</button>
                                    <button class="pill-btn ${libraryTab === 'collections' ? 'active' : ''}" data-action="set-library-tab" data-tab="collections">${kodaIcon('library')} ${t.libraryCollections}</button>
                                </div>
                            </div>
                            <div class="koda-library-search-wrap">
                                <input type="search" id="library-search-input" class="modal-search-input"
                                    placeholder="${librarySearchPlaceholder}"
                                    value="${escapeHTML(librarySearchQuery)}" autocomplete="off">
                            </div>
                        </div>
                    `;

                    const contentListHTML = `<div id="library-content-list" class="list-container"></div>`;

                    contentArea.innerHTML = filtersHTML + contentListHTML;

                    // NUOVO: Aggiorna il pulsante centrale della bottom nav in base al tab attivo
                    updateBottomNavFAB(libraryTab);

                    let cachedFavoriteTools = null;

                    const paintLibraryList = (tab) => {
                        const listContainer = document.getElementById('library-content-list');
                        if (!listContainer) return;

                        listContainer.className = 'list-container';
                        listContainer.style.padding = '';

                        const q = librarySearchQuery.trim().toLowerCase();
                        let contentHTML = '';

                        if (tab === 'favorites') {
                            const favoriteTools = cachedFavoriteTools || [];
                            if (favoriteTools.length > 0) {
                                const filtered = q
                                    ? favoriteTools.filter(tool => (tool.name || '').toLowerCase().includes(q))
                                    : favoriteTools;
                                contentHTML = filtered.length > 0
                                    ? filtered.map(tool => createListCard(tool, 'favorites')).join('')
                                    : `<div id="empty-state">${t.noResultsFor} "${escapeHTML(librarySearchQuery.trim())}"</div>`;
                            } else {
                                contentHTML = `
                                    <div id="empty-state" class="empty-state-rich">
                                        <div class="empty-state-icon">${kodaIcon('star')}</div>
                                        <div class="empty-state-title">${t.emptyFavorites}</div>
                                        <div class="empty-state-text">${currentLanguage === 'it' ? 'Tocca la stella su un\u2019AI per ritrovarla qui in un attimo.' : 'Tap the star on any AI to find it here in a snap.'}</div>
                                        <button class="empty-state-cta" data-action="go-to-page" data-page="explore">${currentLanguage === 'it' ? 'Esplora le AI' : 'Explore AIs'}</button>
                                    </div>`;
                            }
                        } else if (tab === 'collections') {
                            if (collections.length > 0) {
                                const filteredCollections = q
                                    ? collections.filter(c => (c.name || '').toLowerCase().includes(q))
                                    : collections;

                                if (filteredCollections.length > 0) {
                                    const logoUrl = currentTheme === 'light'
                                        ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                                        : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                                    contentHTML = filteredCollections.map(collection => {
                                        const count = collection.toolIds.length;
                                        const countText = count === 1 ? t.toolCount.replace('%d', count) : t.toolsCount.replace('%d', count);
                                        const coverHTML = collection.coverImage
                                            ? `<img src="${safeImageSrc(collection.coverImage)}" alt="${escapeHTML(collection.name)}">`
                                            : `<img src="${logoUrl}" alt="Koda Logo">`;

                                        return `
                                            <div class="collection-card collection-card-list stagger-item" data-collection-id="${escapeHTML(collection.id)}">
                                                <div class="collection-cover-list">${coverHTML}</div>
                                                <div class="collection-info-list">
                                                    <div class="collection-name">${escapeHTML(collection.name)}</div>
                                                    <div class="collection-count">${countText}</div>
                                                </div>
                                                <button class="collection-menu-btn collection-menu-btn-list" data-action="open-collection-menu" data-collection-id="${escapeHTML(collection.id)}" aria-label="${currentLanguage === 'it' ? 'Opzioni collezione' : 'Collection options'}">
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
                                                </button>
                                            </div>
                                        `;
                                    }).join('');
                                } else {
                                    contentHTML = `<div id="empty-state">${t.noResultsFor} "${escapeHTML(librarySearchQuery.trim())}"</div>`;
                                }
                            } else {
                                contentHTML = `
                                    <div id="empty-state" class="empty-state-rich">
                                        <div class="empty-state-icon">${kodaIcon('library')}</div>
                                        <div class="empty-state-title">${t.emptyCollections}</div>
                                        <div class="empty-state-text">${currentLanguage === 'it' ? 'Organizza le tue AI preferite in raccolte tematiche.' : 'Organize your favorite AIs into themed collections.'}</div>
                                        <button class="empty-state-cta" data-action="create-collection">${currentLanguage === 'it' ? 'Crea collezione' : 'Create collection'}</button>
                                    </div>`;
                            }
                        }
                        listContainer.innerHTML = contentHTML;
                    };

                    // --- FUNZIONE PER RENDERIZZARE IL CONTENUTO DELLA SCHEDA ATTIVA ---
                    const renderLibraryContent = async (tab) => {
                        const listContainer = document.getElementById('library-content-list');
                        if (!listContainer) return;

                        listContainer.className = 'list-container';
                        listContainer.style.padding = '';
                        listContainer.innerHTML = getSkeletonHTML('list', 6);

                        if (tab === 'favorites') {
                            const favoriteIds = currentUser.favorites || [];
                            if (favoriteIds.length > 0) {
                                const localTools = getAllToolsForCurrentUser();
                                const fetchedUsersCache = new Map();
                                const favoriteToolsPromises = favoriteIds.map(async (toolId) => {
                                    let tool = localTools.find(t => t.id === toolId);
                                    if (tool) return tool;
                                    if (toolId.startsWith('user-')) {
                                        const creatorId = toolId.split('-')[1];
                                        if (!creatorId) return null;
                                        let creatorData = fetchedUsersCache.get(creatorId);
                                        if (!creatorData) {
                                            const userDocRef = doc(db, "users", creatorId);
                                            const userDocSnap = await getDoc(userDocRef);
                                            creatorData = userDocSnap.exists() ? userDocSnap.data() : null;
                                            fetchedUsersCache.set(creatorId, creatorData);
                                        }
                                        if (creatorData) return (creatorData.userTools || []).find(t => t.id === toolId) || null;
                                    }
                                    return null;
                                });
                                cachedFavoriteTools = (await Promise.all(favoriteToolsPromises)).filter(Boolean);
                            } else {
                                cachedFavoriteTools = [];
                            }
                        }
                        paintLibraryList(tab);
                    };

                    // Renderizza il contenuto della scheda iniziale, con un timeout per garantire che il DOM sia pronto
                    setTimeout(() => {
                        renderLibraryContent(libraryTab);
                        const libSearchInput = document.getElementById('library-search-input');
                        if (libSearchInput) {
                            libSearchInput.addEventListener('input', (e) => {
                                librarySearchQuery = e.target.value;
                                paintLibraryList(libraryTab);
                            });
                        }
                    }, 0);
                    el.mainContent.appendChild(contentArea);
                }

                updateNavActiveState();
                applyTranslations(currentLanguage); // Apply translations after rendering content

                // NUOVO: Aggiorna il pulsante FAB nella bottom nav
                updateBottomNavFAB(libraryTab);

                // NUOVO: Aggiorna sempre i badge di notifica dopo ogni cambio di vista
                setTimeout(() => {
                    updateCinemaNotificationBadge();
                    updateExploreNotificationBadge();
                }, 100);
            };

            const renderBottomNav = () => {
                const t = translations[currentLanguage];
                let html = `
                    <div class="koda-sidebar-brand">
                        <span class="koda-sidebar-title">Koda AI</span>
                        <button type="button" class="koda-sidebar-toggle" data-action="toggle-desktop-sidebar" title="${currentLanguage === 'it' ? 'Apri/chiudi barra laterale' : 'Toggle sidebar'}" aria-label="${currentLanguage === 'it' ? 'Apri/chiudi barra laterale' : 'Toggle sidebar'}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/></svg>
                        </button>
                    </div>
                `;

                userNavConfig.forEach((item) => {
                    if (!item.visible) return;

                    // Aggiunge dinamicamente il badge html se la pagina è explore o news
                    let badgeHtml = '';
                    if (item.id === 'explore') badgeHtml = '<span id="explore-notification-badge" class="notification-badge hidden">0</span>';
                    if (item.id === 'news') badgeHtml = '<span id="news-notification-badge" class="notification-badge hidden">0</span>';

                    html += `
                        <button class="nav-btn ${item.id === currentView ? 'active' : ''}" data-page="${item.id}" title="${escapeHTML(t[item.translateKey] || item.id)}">
                            <span class="icon">
                                ${item.icon}
                                ${badgeHtml}
                            </span>
                            <span data-translate="${item.translateKey}">${t[item.translateKey]}</span>
                        </button>
                    `;
                });

                html += `
                    <div class="koda-sidebar-footer">
                        ${kodaAdmin && kodaAdmin.isAdmin() ? `
                        <button class="koda-sidebar-action is-admin" data-action="open-admin-console" title="Admin">
                            <span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg></span>
                            <span>Admin</span>
                        </button>` : ''}
                        <button class="koda-sidebar-action" data-action="open-video-catalog" title="Cinema">
                            <span class="icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10 16.5l6-4.5-6-4.5v9zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg></span>
                            <span>Cinema</span>
                        </button>
                        <button class="koda-sidebar-action" data-action="open-settings-modal" title="${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}">
                            <span class="icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg></span>
                            <span>${currentLanguage === 'it' ? 'Impostazioni' : 'Settings'}</span>
                        </button>
                    </div>
                `;

                // Garantisce che il FAB fluttuante esista fuori dalla barra di navigazione
                if (!document.getElementById('bottom-nav-fab')) {
                    const fab = document.createElement('button');
                    fab.className = 'nav-btn-fab';
                    fab.id = 'bottom-nav-fab';
                    fab.dataset.action = '';
                    fab.style.display = 'none';
                    fab.innerHTML = '<span class="fab-icon"></span>';
                    document.body.appendChild(fab);
                }

                el.bottomNav.innerHTML = html;
                updateBottomNavFAB(libraryTab); // Riaggancia il FAB al nuovo DOM
            };

            const updateNavActiveState = () => {
                renderBottomNav(); // Ricrea la nav dinamicamente basandosi sull'ordine e visibilità dell'utente
            };

            // --- AUTENTICAZIONE ---
            // L'app è usata esclusivamente da utenti ospiti: la UI di login/registrazione
            // è stata rimossa. `triggerAuthFlow` resta come no-op per i (pochi) percorsi
            // legacy del dispatcher che potrebbero ancora richiamarla.
            const triggerAuthFlow = () => { /* no-op: app solo ospite */ };

            // --- SETTINGS MODAL FUNCTIONS (Copied from index.html and adapted) ---

            // Impostazioni: un elenco di voci; ogni voce apre la sua schermata (con "indietro").
            window.openSettingsModal = (section = '', addToHistory = true) => {
                const normalizedSection = ['profile', 'language', 'theme', 'homeApp'].includes(section) ? section : '';
                if (addToHistory) {
                    const prev = window.history.state;
                    const alreadySame = prev && prev.modal === 'settings' && (prev.section || '') === normalizedSection;
                    if (!alreadySame) {
                        const fromSettingsMenu = Boolean(prev && prev.modal === 'settings' && !prev.section && normalizedSection);
                        history.pushState({ modal: 'settings', section: normalizedSection, fromSettingsMenu, page: currentView }, '', '');
                    }
                }
                section = normalizedSection;
                const t = translations[currentLanguage];
                const it = currentLanguage === 'it';
                const defaultAvatar = currentTheme === 'light'
                    ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                    : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';
                const settingsAvatar = safeImageSrc(readStoredValue('guest-avatar', defaultAvatar)) || safeImageSrc(defaultAvatar);
                const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
                const ICONS = {
                    profile: icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
                    language: icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
                    theme: icon('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
                    homeApp: icon('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
                    appearance: icon('<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 22a10 10 0 1 1 10-10c0 2.5-2 3.5-4 3.5h-2a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22z"/>'),
                    customize: icon('<path d="M4 6h16M4 12h10M4 18h16"/><circle cx="18" cy="12" r="2"/>'),
                    tutorial: icon('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
                    policy: icon('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>')
                };
                const languageName = it ? 'Italiano' : 'English';
                const themeName = currentTheme === 'light' ? (it ? 'Chiaro' : 'Light') : (it ? 'Scuro' : 'Dark');
                const profileName = currentUser.nickname || (it ? 'Ospite' : 'Guest');
                const SECTIONS = {
                    profile: it ? 'Profilo' : 'Profile',
                    language: it ? 'Lingua' : 'Language',
                    theme: it ? 'Tema' : 'Theme',
                    homeApp: it ? 'App predefinita' : 'Default app'
                };
                const homeAppId = readStoredValue('koda-home-app', '');
                const homeAppEntry = KODA_MINI_APPS.find(app => app.id === homeAppId);
                const homeAppName = homeAppEntry ? homeAppEntry.name[it ? 'it' : 'en'] : (it ? 'Nessuna' : 'None');
                const row = (id, action, label, value = '') => `
                    <button type="button" class="settings-menu-row" data-action="${action}" ${action === 'settings-section' ? `data-section="${id}"` : ''}>
                        <span class="settings-menu-icon">${ICONS[id]}</span>
                        <span class="settings-menu-label">${escapeHTML(label)}</span>
                        ${value ? `<span class="settings-menu-value">${escapeHTML(value)}</span>` : ''}
                        <span class="settings-menu-chevron" aria-hidden="true">›</span>
                    </button>`;
                const option = (action, key, value, current, label) => `
                    <button type="button" class="settings-choice" data-action="${action}" data-${key}="${value}" aria-pressed="${current === value}">
                        <span>${label}</span><span class="settings-choice-check" aria-hidden="true">✓</span>
                    </button>`;

                let title = t.settingsTitle;
                let body = '';
                if (section === 'profile') {
                    title = SECTIONS.profile;
                    body = `
                        <div class="settings-profile">
                            <div class="settings-avatar-control" onclick="document.getElementById('settings-avatar-upload').click()">
                                <img id="settings-avatar-preview" src="${settingsAvatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid var(--Koda-text-secondary);">
                                <input type="file" id="settings-avatar-upload" accept="image/jpeg,image/png,image/webp" style="display: none;">
                                <div style="position: absolute; right: 4px; bottom: 4px; background: var(--Koda-accent); border-radius: 50%; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border: 2px solid var(--Koda-bg);">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="black"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                                </div>
                            </div>
                            <div style="width: 100%;">
                                <label for="profile-nickname" class="settings-field-label">Nickname</label>
                                <input type="text" id="profile-nickname" class="settings-input" maxlength="40" placeholder="${t.registerNicknamePlaceholder}" value="${escapeHTML(currentUser.nickname || '')}">
                            </div>
                        </div>
                        <button id="update-profile-btn" class="settings-save-button">${it ? 'Salva Profilo' : 'Save Profile'}</button>`;
                } else if (section === 'language') {
                    title = SECTIONS.language;
                    body = `<div class="settings-choices" role="group" aria-label="${SECTIONS.language}">
                        ${option('set-lang', 'lang', 'it', currentLanguage, '<span class="settings-choice-icon is-lang">IT</span>Italiano')}
                        ${option('set-lang', 'lang', 'en', currentLanguage, '<span class="settings-choice-icon is-lang">EN</span>English')}
                    </div>`;
                } else if (section === 'homeApp') {
                    title = SECTIONS.homeApp;
                    body = `<p class="settings-hint">${it
                        ? 'L\'app scelta si apre a tutto schermo quando avvii Koda. Con il pulsante indietro torni alla Home normale.'
                        : 'The chosen app opens full screen when you start Koda. Use the back button to return to the normal Home.'}</p>
                        <div class="settings-choices" role="group" aria-label="${SECTIONS.homeApp}">
                        ${option('set-home-app', 'app', '', homeAppEntry ? homeAppId : '', it ? 'Nessuna (sfondo e tutorial)' : 'None (background and tutorial)')}
                        ${KODA_MINI_APPS.map(app => option('set-home-app', 'app', app.id, homeAppEntry ? homeAppId : '', `<img src="${app.iconUrl}" alt="" style="width:26px;height:26px;border-radius:7px;vertical-align:middle;margin-right:10px;">${escapeHTML(app.name[it ? 'it' : 'en'])}`)).join('')}
                    </div>`;
                } else if (section === 'theme') {
                    title = SECTIONS.theme;
                    body = `<div class="settings-choices" role="group" aria-label="${SECTIONS.theme}">
                        ${option('set-theme', 'theme', 'dark', currentTheme, `<span class="settings-choice-icon is-dark">${icon('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>')}</span>${it ? 'Scuro' : 'Dark'}`)}
                        ${option('set-theme', 'theme', 'light', currentTheme, `<span class="settings-choice-icon is-light">${icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')}</span>${it ? 'Chiaro' : 'Light'}`)}
                    </div>`;
                } else {
                    section = '';
                    body = `
                        <div class="settings-menu-group">
                            ${row('profile', 'settings-section', SECTIONS.profile, profileName)}
                            ${row('language', 'settings-section', SECTIONS.language, languageName)}
                            ${row('theme', 'settings-section', SECTIONS.theme, themeName)}
                            ${row('homeApp', 'settings-section', SECTIONS.homeApp, homeAppName)}
                        </div>
                        <div class="settings-menu-group">
                            ${row('appearance', 'open-appearance', it ? 'Aspetto' : 'Appearance')}
                            ${row('customize', 'open-menu-customization', it ? 'Personalizza barra' : 'Customize bar')}
                        </div>
                        <div class="settings-menu-group">
                            ${row('tutorial', 'replay-tutorial', it ? 'Rivedi il tutorial' : 'Replay tutorial')}
                            ${row('policy', 'open-cinema-policy', 'Privacy e Policy')}
                        </div>
                        ${kodaAdmin && kodaAdmin.isAdmin() ? `
                        <div class="settings-menu-group">
                            ${row('policy', 'open-admin-console', 'Console Admin', it ? 'Attivo' : 'Active')}
                        </div>` : ''}`;
                }

                el.modalContainer.innerHTML = `
                <div id="settings-modal" class="modal-overlay visible" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}" style="background: var(--Koda-bg); z-index: 10006; overflow-y: auto; padding: 0;">
                    <div class="settings-screen settings-page" data-section="${section || 'menu'}">
                        <div class="settings-header">
                            ${section
                                ? `<button type="button" class="settings-back" data-action="settings-section" data-section="" aria-label="${it ? 'Indietro' : 'Back'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>`
                                : `<button type="button" class="settings-back" data-action="close-modal" aria-label="${it ? 'Indietro' : 'Back'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>`}
                            <h2>${escapeHTML(title)}</h2>
                        </div>
                        ${body}
                    </div>
                </div>`;

                if (section === 'profile') {
                    document.getElementById('update-profile-btn')?.addEventListener('click', handleNicknameUpdate);
                    const settingsAvatarInput = document.getElementById('settings-avatar-upload');
                    const settingsAvatarPreview = document.getElementById('settings-avatar-preview');
                    settingsAvatarInput?.addEventListener('change', async event => {
                        const file = event.target.files[0];
                        if (!file) return;
                        try {
                            settingsAvatarPreview.src = await prepareImageForStorage(file, 512);
                        } catch (error) {
                            showFileLimitToast(it);
                            event.target.value = '';
                        }
                    });
                }
            };

            const handleNicknameUpdate = async () => {
                const nicknameInput = document.getElementById('profile-nickname');
                const newNickname = nicknameInput.value.trim();
                const avatarPreview = document.getElementById('settings-avatar-preview');
                const t = translations[currentLanguage];

                if (!newNickname) {
                    showToast(t.nicknameRequired);
                    return;
                }

                // Salvataggio dell'avatar in Local Storage (valido per tutti)
                if (avatarPreview && avatarPreview.src.startsWith('data:image')) {
                    writeStoredValue('guest-avatar', avatarPreview.src);
                }

                if (currentUser.uid) {
                    // Logica Firebase (mantiene compatibilità se mai abilitato, ma salviamo avatar solo in local)
                    try {
                        const userDocRef = doc(db, "users", currentUser.uid);
                        await updateDoc(userDocRef, { nickname: newNickname });
                        currentUser.nickname = newNickname;
                        showToast(t.nicknameUpdateSuccess);
                        closeModal();
                        renderView();
                    } catch (error) {
                        console.error("Error updating nickname:", error);
                        showToast(`Error: ${error.message}`);
                    }
                } else {
                    // Logica LOCAL STORAGE (Guest Mode)
                    writeStoredValue('guest-nickname', newNickname);
                    currentUser.nickname = newNickname;
                    currentUser.name = newNickname;
                    showToast('Profilo aggiornato con successo!');
                    closeModal();
                    renderView(); // Aggiorna per mostrare la nuova foto/nome
                }
            };

            // NEW FUNCTION: Open Add App Modal (Stile Koda)
            const openAddAppModal = () => {
                const t = translations[currentLanguage];
                history.pushState({ modal: 'add-app', page: currentView }, '', '');

                let logoInputHTML = '';
                if (currentUser.uid) {
                    // Firebase User: URL Input styled like Koda
                    logoInputHTML = `
                        <div style="margin-bottom: 32px;">
                            <label for="add-app-logo-url" style="display: block; font-size: 12px; font-weight: 700; color: var(--Koda-text-secondary); text-transform: uppercase; margin-bottom: 8px;">${t.logoURLLabel}</label>
                            <input type="url" id="add-app-logo-url" placeholder="${t.logoURLPlaceholder}" style="width: 100%; padding: 14px; font-size: 16px; background-color: transparent; border: 1px solid var(--Koda-text-secondary); border-radius: 4px; color: var(--Koda-text); outline: none; transition: border-color 0.2s ease;" onfocus="this.style.borderColor='var(--Koda-text)';" onblur="this.style.borderColor='var(--Koda-text-secondary)';">
                        </div>
                    `;
                } else {
                    // Guest User: Visual Image Uploader
                    logoInputHTML = `
                        <div style="margin-bottom: 40px; text-align: center;">
                            <div style="position: relative; width: 120px; height: 120px; cursor: pointer; transition: transform 0.2s ease; margin: 0 auto;" id="add-app-logo-container" onclick="document.getElementById('add-app-logo').click()">
                                <img id="add-app-logo-preview" src="" alt="Logo Preview" style="display: none; width: 100%; height: 100%; border-radius: 24px; object-fit: cover; border: 1px solid var(--Koda-text-secondary);">
                                <div id="add-app-logo-placeholder" style="width: 100%; height: 100%; border-radius: 24px; background: var(--Koda-card); display: flex; flex-direction: column; align-items: center; justify-content: center; border: 2px dashed var(--Koda-text-secondary);">
                                    <span style="display:inline-flex; color: var(--Koda-text-secondary); margin-bottom: 4px;">${kodaIcon('immagini', 32)}</span>
                                    <span style="font-size: 11px; font-weight: 700; color: var(--Koda-text-secondary); text-transform: uppercase;">Carica Logo</span>
                                </div>
                                <input type="file" id="add-app-logo" accept="image/jpeg,image/png,image/webp" style="display: none;">
                            </div>
                        </div>
                    `;
                }

                const modalHTML = `
                 <div id="add-app-modal" class="modal-overlay visible" role="dialog" aria-modal="true" aria-label="${escapeHTML(t.addAppTitle)}" style="background: var(--Koda-bg); z-index: 10006; align-items: flex-start; padding: 0;">
                     <div style="width: 100%; max-width: 600px; margin: 0 auto; display: flex; flex-direction: column; height: 100vh;">

                         <!-- Sticky Header -->
                         <div style="position: sticky; top: 0; background: var(--Koda-bg); padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; z-index: 10;">
                             <h2 style="font-size: 24px; font-weight: 900; margin: 0; color: var(--Koda-text);">${t.addAppTitle}</h2>
                             <button data-action="close-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}" style="background: none; border: none; color: var(--Koda-text-secondary); font-size: 32px; cursor: pointer;">&times;</button>
                         </div>

                         <!-- Form Content -->
                         <div style="flex: 1; overflow-y: auto; padding: 20px 24px;">
                             ${logoInputHTML}

                             <div style="display: flex; flex-direction: column; gap: 24px;">
                                 <div>
                                     <label for="add-app-name" style="display: block; font-size: 12px; font-weight: 700; color: var(--Koda-text-secondary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">${t.appNameLabel}</label>
                                     <input type="text" id="add-app-name" maxlength="80" placeholder="${t.appNamePlaceholder}" style="width: 100%; padding: 14px; font-size: 16px; background-color: transparent; border: 1px solid var(--Koda-text-secondary); border-radius: 4px; color: var(--Koda-text); outline: none; transition: border-color 0.2s ease;" onfocus="this.style.borderColor='var(--Koda-text)';" onblur="this.style.borderColor='var(--Koda-text-secondary)';">
                                 </div>

                                 <div>
                                     <label for="add-app-description" style="display: block; font-size: 12px; font-weight: 700; color: var(--Koda-text-secondary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">${t.appDescriptionLabel}</label>
                                     <textarea id="add-app-description" maxlength="1000" placeholder="${t.appDescriptionPlaceholder}" rows="3" style="width: 100%; padding: 14px; font-size: 16px; background-color: transparent; border: 1px solid var(--Koda-text-secondary); border-radius: 4px; color: var(--Koda-text); outline: none; resize: vertical; font-family: var(--font-family); transition: border-color 0.2s ease;" onfocus="this.style.borderColor='var(--Koda-text)';" onblur="this.style.borderColor='var(--Koda-text-secondary)';"></textarea>
                                 </div>

                                 <div>
                                     <label for="add-app-website" style="display: block; font-size: 12px; font-weight: 700; color: var(--Koda-text-secondary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">${t.appWebsiteLabel}</label>
                                     <input type="url" id="add-app-website" maxlength="2048" placeholder="${t.appWebsitePlaceholder}" style="width: 100%; padding: 14px; font-size: 16px; background-color: transparent; border: 1px solid var(--Koda-text-secondary); border-radius: 4px; color: var(--Koda-text); outline: none; transition: border-color 0.2s ease;" onfocus="this.style.borderColor='var(--Koda-text)';" onblur="this.style.borderColor='var(--Koda-text-secondary)';">
                                 </div>
                             </div>
                         </div>

                         <!-- Sticky Footer Buttons -->
                         <div style="position: sticky; bottom: 0; background: linear-gradient(to top, var(--Koda-bg) 80%, transparent); padding: 24px; display: flex; flex-direction: row-reverse; gap: 12px; padding-bottom: max(24px, env(safe-area-inset-bottom));">
                             <button id="add-app-btn" style="flex: 1 1 0; min-width: 0; padding: 14px; border-radius: 500px; background-color: var(--Koda-accent); color: #000; font-size: 16px; font-weight: 700; border: none; cursor: pointer; transition: transform 0.2s ease, background-color 0.2s ease;" onmouseover="this.style.transform='scale(1.04)'; this.style.backgroundColor='#1ed760';" onmouseout="this.style.transform='scale(1)'; this.style.backgroundColor='var(--Koda-accent)';">
                                 ${t.addAppButton}
                             </button>
                             <button data-action="close-modal" style="flex: 1 1 0; min-width: 0; padding: 14px; border-radius: 500px; background-color: transparent; border: 1px solid var(--Koda-text-secondary); color: var(--Koda-text); font-size: 16px; font-weight: 700; cursor: pointer; transition: border-color 0.2s ease;" onmouseover="this.style.borderColor='var(--Koda-text)';" onmouseout="this.style.borderColor='var(--Koda-text-secondary)';">
                                 ${t.cancel}
                             </button>
                         </div>
                     </div>
                 </div>
             `;
                el.modalContainer.innerHTML = modalHTML;

                // Attach listener to the add app button
                document.getElementById('add-app-btn')?.addEventListener('click', handleAddApp);

                // Attach listener for file input change ONLY if it exists (for guests)
                const logoInput = document.getElementById('add-app-logo');
                if (logoInput) {
                    const logoPreview = document.getElementById('add-app-logo-preview');
                    const logoPlaceholder = document.getElementById('add-app-logo-placeholder');
                    const logoChangeBtn = document.getElementById('add-app-logo-change-btn');
                    const uploadArea = document.querySelector('.logo-upload-area');

                    logoInput.addEventListener('change', async (event) => {
                        const file = event.target.files[0];
                        if (file) {
                            try {
                                const logoData = await prepareImageForStorage(file, 512);
                                logoInput._preparedDataUrl = logoData;
                                logoPreview.src = logoData;
                                logoPreview.style.display = 'block';
                                if (logoPlaceholder) logoPlaceholder.style.display = 'none';
                                if (logoChangeBtn) logoChangeBtn.style.display = 'flex';
                                if (uploadArea) uploadArea.classList.add('has-image');
                            } catch (error) {
                                logoInput._preparedDataUrl = '';
                                event.target.value = '';
                                showFileLimitToast(currentLanguage === 'it');
                            }
                        } else {
                            logoInput._preparedDataUrl = '';
                            logoPreview.src = '';
                            logoPreview.style.display = 'none';
                            if (logoPlaceholder) logoPlaceholder.style.display = 'flex';
                            if (logoChangeBtn) logoChangeBtn.style.display = 'none';
                            if (uploadArea) uploadArea.classList.remove('has-image');
                        }
                    });
                }
            };

            // NEW FUNCTION: Open Appearance Modal
            const openAppearanceModal = (addToHistory = true) => {
                if (addToHistory && window.history.state?.modal !== 'appearance') {
                    const fromSettingsMenu = Boolean(window.history.state?.modal === 'settings' && !window.history.state.section);
                    history.pushState({ modal: 'appearance', fromSettingsMenu, page: currentView }, '', '');
                }

                const modalHTML = `
                <div id="appearance-modal" class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 10006; align-items: flex-start; padding: 0; overflow-y: auto;">
                    <div class="modal-content" style="text-align: left; width: 100%; max-width: 500px; min-height: 100vh; border-radius: 0; margin: 0 auto; padding: 40px 24px;">
                        <div class="settings-header settings-subheader">
                            <button type="button" class="settings-back" data-action="settings-section" data-section="" aria-label="${currentLanguage === 'it' ? 'Indietro' : 'Back'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
                            <h2>${currentLanguage === 'it' ? 'Aspetto' : 'Appearance'}</h2>
                        </div>

                        <label style="display: block; font-size: 12px; font-weight: 800; color: var(--Koda-text-secondary); text-transform: uppercase; margin-bottom: 12px;">${currentLanguage === 'it' ? 'Colore App' : 'App Color'}</label>
                        <div style="display: flex; gap: 12px; justify-content: space-between; margin-bottom: 24px; padding: 0 8px;">
                            ${[
                                { hex: '#1db954' }, { hex: '#9146FF' }, { hex: '#1DA1F2' }, { hex: '#FF7A00' }, { hex: '#FF4081' }
                            ].map(c => `
                                <div class="color-swatch ${currentAccentColor === c.hex ? 'active' : ''}" 
                                     style="background-color: ${c.hex};" 
                                     data-action="set-accent-color" data-color="${c.hex}"></div>
                            `).join('')}
                        </div>

                        <label style="display: block; font-size: 12px; font-weight: 800; color: var(--Koda-text-secondary); text-transform: uppercase; margin-bottom: 12px;">${currentLanguage === 'it' ? 'Colore personalizzato' : 'Custom color'}</label>
                        <div style="display: flex; align-items: center; gap: 16px; padding: 14px 16px; background: rgba(128,128,128,0.1); border-radius: 12px; margin-bottom: 32px;">
                            <label for="custom-accent-picker" style="position: relative; width: 44px; height: 44px; border-radius: 50%; overflow: hidden; flex-shrink: 0; cursor: pointer; border: 3px solid rgba(255,255,255,0.15); box-shadow: 0 4px 12px rgba(0,0,0,0.3); background-color: ${currentAccentColor};">
                                <input type="color" id="custom-accent-picker" value="${currentAccentColor}" style="position: absolute; top: -8px; left: -8px; width: 64px; height: 64px; border: none; padding: 0; cursor: pointer; opacity: 0;">
                            </label>
                            <div style="flex: 1;">
                                <div style="font-weight: 700; font-size: 15px; color: var(--Koda-text);">${currentLanguage === 'it' ? 'Scegli un colore' : 'Pick a color'}</div>
                                <div id="custom-accent-value" style="font-size: 13px; color: var(--Koda-text-secondary); margin-top: 2px; text-transform: uppercase; letter-spacing: 0.5px;">${currentAccentColor}</div>
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px; background: rgba(128,128,128,0.1); border-radius: 12px; cursor: pointer; transition: background 0.2s;" data-action="toggle-compact-mode" onmouseover="this.style.background='rgba(128,128,128,0.15)'" onmouseout="this.style.background='rgba(128,128,128,0.1)'">
                            <div>
                                <div style="font-weight: 700; font-size: 15px; color: var(--Koda-text);">${currentLanguage === 'it' ? 'Layout Compatto' : 'Compact Layout'}</div>
                                <div style="font-size: 12px; color: var(--Koda-text-secondary); margin-top: 4px; line-height: 1.3;">${currentLanguage === 'it' ? 'Nascondi le descrizioni per mostrare più elementi' : 'Hide descriptions to show more items'}</div>
                            </div>
                            <div style="width: 48px; height: 28px; background: ${isCompactMode ? 'var(--Koda-accent)' : '#3e3e3e'}; border-radius: 14px; position: relative; transition: background 0.3s cubic-bezier(0.25, 1, 0.5, 1); flex-shrink: 0;">
                                <div style="width: 24px; height: 24px; background: #fff; border-radius: 50%; position: absolute; top: 2px; left: ${isCompactMode ? '22px' : '2px'}; transition: left 0.3s cubic-bezier(0.25, 1, 0.5, 1); box-shadow: 0 2px 4px rgba(0,0,0,0.2);"></div>
                            </div>
                        </div>
                    </div>
                </div>`;
                el.modalContainer.innerHTML = modalHTML;

                // Color picker personalizzato: applica e salva il colore scelto in tempo reale
                const customPicker = document.getElementById('custom-accent-picker');
                if (customPicker) {
                    const applyCustomColor = (color) => {
                        currentAccentColor = color;
                        writeStoredValue('koda-accent-color', color);
                        window.kodaSendAccentToApp?.(color);
                        document.documentElement.style.setProperty('--Koda-accent', color);
                        const swatchLabel = customPicker.closest('label');
                        if (swatchLabel) swatchLabel.style.backgroundColor = color;
                        const valueEl = document.getElementById('custom-accent-value');
                        if (valueEl) valueEl.textContent = color;
                        // Aggiorna lo stato attivo dei preset
                        document.querySelectorAll('.color-swatch').forEach(sw => {
                            sw.classList.toggle('active', sw.dataset.color && sw.dataset.color.toLowerCase() === color.toLowerCase());
                        });
                    };
                    customPicker.addEventListener('input', (e) => applyCustomColor(e.target.value));
                    customPicker.addEventListener('change', () => { if (window.triggerHaptic) window.triggerHaptic('light'); });
                }
            };

            // NEW FUNCTION: Open Menu Customization Modal
            const openMenuCustomizationModal = (addToHistory = true) => {
                if (addToHistory && window.history.state?.modal !== 'menu-customization') {
                    const fromSettingsMenu = Boolean(window.history.state?.modal === 'settings' && !window.history.state.section);
                    history.pushState({ modal: 'menu-customization', fromSettingsMenu, page: currentView }, '', '');
                }
                const t = translations[currentLanguage];

                const modalHTML = `
                <div id="menu-customization-modal" class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 10006; align-items: flex-start; padding: 0; overflow-y: auto;">
                    <div class="modal-content" style="text-align: left; width: 100%; max-width: 500px; min-height: 100vh; border-radius: 0; margin: 0 auto; padding: 40px 24px;">
                        <div class="settings-header settings-subheader">
                            <button type="button" class="settings-back" data-action="settings-section" data-section="" aria-label="${currentLanguage === 'it' ? 'Indietro' : 'Back'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
                            <h2>${currentLanguage === 'it' ? 'Personalizza barra' : 'Customize bar'}</h2>
                        </div>
                        <p style="font-size: 13px; color: var(--Koda-text-secondary); margin-bottom: 24px; line-height: 1.4;">${currentLanguage === 'it' ? 'Riordina (▲/▼) o nascondi le sezioni in basso.' : 'Reorder (▲/▼) or hide bottom sections.'}</p>

                        <div id="nav-customization-list" style="display: flex; flex-direction: column; gap: 8px;">
                            ${userNavConfig.map((item, index) => `
                                <div data-nav-id="${item.id}" style="display: flex; align-items: center; justify-content: space-between; background: rgba(128,128,128,0.1); padding: 12px; border-radius: 12px; border: 1px solid rgba(128,128,128,0.05); transition: background 0.2s;">
                                    <div style="display: flex; align-items: center; gap: 12px;">
                                        <div style="display: flex; flex-direction: column; gap: 2px;">
                                            <button data-action="nav-move-up" data-id="${item.id}" ${index === 0 ? 'disabled' : ''} aria-label="${currentLanguage === 'it' ? 'Sposta su' : 'Move up'}" style="background: none; border: none; padding: 2px; cursor: ${index === 0 ? 'default' : 'pointer'}; color: ${index === 0 ? 'rgba(128,128,128,0.3)' : 'var(--Koda-text-secondary)'}; display: flex; align-items: center; justify-content: center;">
                                                <svg xmlns="http://www.w3.org/2000/svg" height="20" viewBox="0 0 24 24" width="20" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>
                                            </button>
                                            <button data-action="nav-move-down" data-id="${item.id}" ${index === userNavConfig.length - 1 ? 'disabled' : ''} aria-label="${currentLanguage === 'it' ? 'Sposta giù' : 'Move down'}" style="background: none; border: none; padding: 2px; cursor: ${index === userNavConfig.length - 1 ? 'default' : 'pointer'}; color: ${index === userNavConfig.length - 1 ? 'rgba(128,128,128,0.3)' : 'var(--Koda-text-secondary)'}; display: flex; align-items: center; justify-content: center;">
                                                <svg xmlns="http://www.w3.org/2000/svg" height="20" viewBox="0 0 24 24" width="20" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>
                                            </button>
                                        </div>
                                        <div class="drag-handle" style="cursor: grab; display: flex; align-items: center; color: var(--Koda-text-secondary);">
                                            <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M3 15h18v-2H3v2zm0 4h18v-2H3v2zm0-8h18V9H3v2zm0-6v2h18V5H3z"/></svg>
                                        </div>
                                        <div style="display: flex; align-items: center; gap: 12px; color: ${item.visible ? 'var(--Koda-text)' : 'var(--Koda-text-secondary)'}; transition: color 0.3s;">
                                            <span style="width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">${item.icon}</span>
                                            <span style="font-weight: 700; font-size: 15px;">${t[item.translateKey]}</span>
                                        </div>
                                    </div>

                                    <div data-action="nav-toggle-visible" data-id="${item.id}" style="width: 48px; height: 28px; background: ${item.visible ? 'var(--Koda-accent)' : '#3e3e3e'}; border-radius: 14px; position: relative; transition: background 0.3s cubic-bezier(0.25, 1, 0.5, 1); cursor: pointer; flex-shrink: 0;">
                                         <div style="width: 24px; height: 24px; background: #fff; border-radius: 50%; position: absolute; top: 2px; left: ${item.visible ? '22px' : '2px'}; transition: left 0.3s cubic-bezier(0.25, 1, 0.5, 1); box-shadow: 0 2px 4px rgba(0,0,0,0.2); pointer-events: none;"></div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>`;
                el.modalContainer.innerHTML = modalHTML;

                const navListEl = document.getElementById('nav-customization-list');
                if (navListEl && window.Sortable) {
                    new Sortable(navListEl, {
                        handle: '.drag-handle',
                        animation: 200,
                        ghostClass: 'sortable-ghost',
                        onEnd: function () {
                            const newOrderIds = Array.from(navListEl.children).map(child => child.dataset.navId);
                            userNavConfig = newOrderIds.map(id => userNavConfig.find(item => item.id === id));
                            writeStoredJSON('koda-nav-config', userNavConfig);
                            if (window.triggerHaptic) window.triggerHaptic('light');
                            updateNavActiveState();
                        }
                    });
                }
            };



            // NUOVA FUNZIONE: Apre il modale per creare una collezione (Stile Koda)
            const openCreateCollectionModal = () => {
                const t = translations[currentLanguage];
                const modalHTML = `
                <div id="create-collection-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${escapeHTML(t.createCollection)}">
                    <div class="koda-sheet">
                        <div class="koda-sheet-header">
                            <h2>${t.createCollection}</h2>
                            <button class="koda-sheet-close" data-action="close-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                        </div>
                        <div class="koda-center-sheet-body">
                            <input type="text" id="new-collection-name" class="koda-underline-input" maxlength="80" placeholder="${t.collectionNamePlaceholder}"
                                onkeyup="if(event.key === 'Enter') document.querySelector('[data-action=submit-create-collection]').click()">
                            <div class="koda-modal-btn-row koda-center-actions">
                                <button data-action="close-modal" class="koda-btn-secondary">${t.cancel}</button>
                                <button data-action="submit-create-collection" class="koda-btn-primary">${t.createCollectionButton}</button>
                            </div>
                        </div>
                    </div>
                </div>`;
                el.modalContainer.innerHTML = modalHTML;
                setTimeout(() => document.getElementById('new-collection-name')?.focus(), 100);
            };

            // NUOVA FUNZIONE: Apre il modale per rinominare una collezione
            const openRenameCollectionModal = (collectionId, currentName) => {
                const t = translations[currentLanguage];
                const modalHTML = `
                <div id="rename-collection-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${escapeHTML(t.renameCollection)}">
                    <div class="koda-sheet">
                        <div class="koda-sheet-header">
                            <h2>${t.renameCollection}</h2>
                            <button class="koda-sheet-close" data-action="close-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                        </div>
                        <div class="koda-center-sheet-body">
                            <input type="text" id="rename-collection-name" class="koda-underline-input" maxlength="80" value="${escapeHTML(currentName)}" placeholder="${t.collectionNamePlaceholder}"
                                onkeyup="if(event.key === 'Enter') document.querySelector('[data-action=submit-rename-collection]').click()">
                            <div class="koda-modal-btn-row koda-center-actions">
                                <button class="koda-btn-secondary" data-action="close-modal">${t.cancel}</button>
                                <button class="koda-btn-primary" data-action="submit-rename-collection" data-collection-id="${escapeHTML(collectionId)}">${t.saveChanges}</button>
                            </div>
                        </div>
                    </div>
                </div>`;
                el.modalContainer.innerHTML = modalHTML;
                setTimeout(() => {
                    const input = document.getElementById('rename-collection-name');
                    if (input) { input.focus(); input.select(); }
                }, 100);
            };

            // NEW FUNCTION: Handle Add App submission (Firestore)
            const handleAddApp = async () => {
                const t = translations[currentLanguage];
                const name = document.getElementById('add-app-name').value.trim();
                const description = document.getElementById('add-app-description').value.trim();
                const website = document.getElementById('add-app-website').value.trim();

                // Validazione campi comuni
                if (!name) { showToast(t.appNameRequired); return; }
                if (!website) { showToast(t.appWebsiteRequired); return; }

                // Logica per utenti LOGGATI (usa Firebase e URL per il logo)
                if (currentUser.uid) {
                    const logoUrl = document.getElementById('add-app-logo-url').value.trim();
                    if (!logoUrl) { showToast(t.logoURLPlaceholder); return; } // Usa una traduzione appropriata se disponibile

                    const newTool = {
                        id: `user-${currentUser.uid}-${Date.now()}`,
                        name: name,
                        description: { it: description, en: description },
                        website: website,
                        logoUrl: logoUrl,
                        category: 'custom',
                        country: 'User Added',
                    };

                    const userDocRef = doc(db, "users", currentUser.uid);
                    try {
                        // Aggiungi l'app e automaticamente ai preferiti
                        await updateDoc(userDocRef, {
                            userTools: arrayUnion(newTool),
                            favorites: arrayUnion(newTool.id)
                        });
                        currentUser.userTools = [...(currentUser.userTools || []), newTool];
                        currentUser.favorites = [...(currentUser.favorites || []), newTool.id];
                        showToast(t.addAppSuccess);
                    } catch (error) {
                        console.error("Errore nell'aggiungere l'app utente:", error);
                        showToast(t.addAppError.replace('%s', error.message));
                        return; // Esce in caso di errore
                    }
                }
                // Logica per utenti OSPITI (usa localStorage e caricamento file)
                else {
                    const logoInput = document.getElementById('add-app-logo');
                    const file = logoInput.files[0];
                    if (!file) { showToast(t.appLogoRequired); return; }

                    const logoUrl = logoInput._preparedDataUrl || await prepareImageForStorage(file, 512);

                    const newTool = {
                        id: `guest-${Date.now()}`,
                        name: name,
                        description: description, // Per gli ospiti, una stringa semplice è sufficiente
                        website: website,
                        logoUrl: logoUrl, // Stringa Base64
                        category: 'custom',
                        country: 'User Added',
                    };

                    let guestUserTools = readStoredJSON('guest-userTools', []);
                    guestUserTools.push(newTool);
                    if (!writeStoredJSON('guest-userTools', guestUserTools)) return;
                    currentUser.userTools = guestUserTools;

                    // Aggiungi automaticamente ai preferiti guest
                    let guestFavorites = readStoredJSON('guest-favorites', []);
                    if (!guestFavorites.includes(newTool.id)) {
                        guestFavorites.push(newTool.id);
                        if (writeStoredJSON('guest-favorites', guestFavorites)) {
                            currentUser.favorites = guestFavorites;
                        }
                    }

                    showToast(t.addAppSuccess);
                }

                // Azioni comuni dopo il successo
                closeModal();
                renderView();
            };

            // NEW FUNCTION: Handle guest app removal
            const removeGuestTool = (toolId) => {
                if (currentUser.uid) return; // Sicurezza: solo per ospiti
                let guestUserTools = readStoredJSON('guest-userTools', []);
                guestUserTools = guestUserTools.filter(tool => tool.id !== toolId);
                if (!writeStoredJSON('guest-userTools', guestUserTools)) return;
                currentUser.userTools = guestUserTools; // Aggiorna lo stato locale
                showToast("App rimossa con successo!");
                renderView(); // Ricarica la vista per mostrare la rimozione
            };

            // --- NUOVA FUNZIONE PER CATALOGO VIDEO (UTENTE) ---
            // FUNZIONE: Modale custom per modificare nome playlist
            const openEditPlaylistModal = (playlistId) => {
                const playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);

                if (!playlist) return;

                const modalHTML = `
                    <div class="playlist-modal koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${currentLanguage === 'it' ? 'Modifica playlist' : 'Edit playlist'}">
                        <div class="koda-sheet">
                            <div class="koda-sheet-header">
                                <h2>${currentLanguage === 'it' ? 'Modifica playlist' : 'Edit playlist'}</h2>
                                <button class="koda-sheet-close" data-action="close-playlist-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                            </div>
                            <div class="koda-center-sheet-body">
                                <input type="text" class="koda-underline-input" id="edit-playlist-name" maxlength="80" value="${escapeHTML(playlist.name)}" placeholder="${currentLanguage === 'it' ? 'Nome playlist' : 'Playlist name'}"
                                    onkeyup="if(event.key === 'Enter') document.querySelector('[data-action=save-playlist-name]').click()">
                                <div class="koda-modal-btn-row koda-center-actions">
                                    <button class="koda-btn-secondary" data-action="close-playlist-modal">${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}</button>
                                    <button class="koda-btn-primary" data-action="save-playlist-name" data-playlist-id="${escapeHTML(playlistId)}">
                                        ${currentLanguage === 'it' ? 'Salva' : 'Save'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);
                setTimeout(() => {
                    const input = document.getElementById('edit-playlist-name');
                    if (input) {
                        input.focus();
                        input.select();
                    }
                }, 100);
            };

            // FUNZIONE: Apre il modale della Policy (YouTube) Sovrascrivendo le impostazioni
            const openCinemaPolicyModal = (addToHistory = true) => {
                if (addToHistory && window.history.state?.modal !== 'cinema-policy') {
                    const fromSettingsMenu = Boolean(window.history.state?.modal === 'settings' && !window.history.state.section);
                    history.pushState({ modal: 'cinema-policy', fromSettingsMenu, page: currentView }, '', '');
                }
                const t = translations[currentLanguage];

                const originalPolicy = currentLanguage === 'it' ? `
                    <h3 style="margin-top: 24px; margin-bottom: 12px; font-weight: 800;">Uso di Video YouTube</h3>
                    <p style="margin-bottom: 16px;">La sezione <strong>Cinema</strong> utilizza video pubblici di YouTube incorporati tramite l'API ufficiale. Non ospitiamo né scarichiamo alcun contenuto video sui nostri server.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 12px; font-weight: 800;">Diritti d'Autore</h3>
                    <p style="margin-bottom: 16px;">Tutti i video appartengono ai rispettivi creatori su YouTube. L'applicazione rispetta i Termini di Servizio della piattaforma YouTube.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 12px; font-weight: 800;">Dati Locali</h3>
                    <p style="margin-bottom: 16px;">Le tue playlist e i tuoi video preferiti sono salvati esclusivamente nel Local Storage del tuo browser e non vengono mai trasmessi a server esterni.</p>
                ` : `
                    <h3 style="margin-top: 24px; margin-bottom: 12px; font-weight: 800;">YouTube Videos</h3>
                    <p style="margin-bottom: 16px;">The <strong>Cinema</strong> section uses public YouTube videos embedded via the official API. We do not host or download any video content on our servers.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 12px; font-weight: 800;">Copyright</h3>
                    <p style="margin-bottom: 16px;">All videos belong to their respective creators on YouTube. The app respects the platform's Terms of Service.</p>
                `;

                const yourPrivacyPolicy = `
                    <hr style="margin: 40px 0; border: 0; border-top: 1px solid #727272;">
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Termini di servizio</h3>
                    <p style="margin-bottom: 16px;"><strong>Ultimo aggiornamento: 21 luglio 2026</strong></p>
                    <p style="margin-bottom: 16px;">Questa applicazione ("Koda AI") è fornita da Riccardo Giorgio Ponte e Davide Narracci.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Titolare del trattamento dei dati</h3>
                    <p style="margin-bottom: 16px;"><strong>Riccardo Giorgio Ponte & Davide Narracci</strong><br>Indirizzo email di contatto del titolare: [koda.aihelp@gmail.com]</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Tipi di dati trattati</h3>
                    <p style="margin-bottom: 16px;">Questa applicazione non raccoglie dati personali identificativi come nome o email, né utilizza cookie di profilazione o strumenti di analisi statistica.</p>
                    <p style="margin-bottom: 16px;">Le mini-app integrate (come Doc2MD e Allen.AI) elaborano file e dati 100% offline sul tuo dispositivo: nessun documento viene caricato su server esterni.</p>
                    <p style="margin-bottom: 16px;"><strong>Dati di navigazione:</strong> Durante il normale funzionamento, i sistemi informatici acquisiscono alcuni dati tecnici impliciti nei protocolli internet (come l'indirizzo IP) al solo scopo di caricare l'app e il catalogo pubblico.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Archiviazione locale dei dati (Local Storage)</h3>
                    <p style="margin-bottom: 16px;">L'applicazione utilizza il local storage del browser per salvare alcune informazioni direttamente sul dispositivo dell'utente.</p>
                    <p style="margin-bottom: 8px;"><strong>Cosa viene salvato nel local storage:</strong></p>
                    <p style="margin-bottom: 16px; line-height: 1.8;">• Preferenze dell'utente: lingua, tema (chiaro/scuro), colore principale, app predefinita e barra di navigazione.<br>• Collezioni, preferiti e playlist: le tue raccolte di strumenti AI e i tuoi video salvati vengono memorizzati solo sul tuo dispositivo.<br>• Dati delle mini-app offline: preferenze e dati salvati localmente sul dispositivo.<br>• Stato dell'applicazione: informazioni tecniche necessarie al corretto funzionamento dell'app (es. completamento del tutorial).</p>
                    <p style="margin-bottom: 8px;"><strong>Importante da sapere:</strong></p>
                    <p style="margin-bottom: 16px; line-height: 1.8;">• Tutti questi dati rimangono solo sul tuo dispositivo e non vengono mai inviati ai nostri server.<br>• Puoi cancellare questi dati in qualsiasi momento dalle impostazioni del dispositivo o del browser.<br>• Se cancelli i dati locali, perderai le tue preferenze, i preferiti e le collezioni salvate.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Finalità del trattamento</h3>
                    <p style="margin-bottom: 16px;">L'indirizzo IP è usato tecnicamente solo per scaricare l'interfaccia dell'app e il catalogo pubblico. Noi non raccogliamo, vendiamo né archiviamo dati personali.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Destinatari dei dati (terze parti)</h3>
                    <p style="margin-bottom: 16px;">L'app utilizza servizi di terze parti esclusivamente per fornire i contenuti pubblici:<br><strong>Firebase (Google)</strong> per il catalogo di strumenti, classifiche e video; <strong>YouTube</strong> per la riproduzione dei video in Cinema; <strong>jsDelivr</strong> per scaricare al primo uso i lettori PDF/OCR locali di Doc2MD (senza mai inviare i tuoi file).</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Diritti dell'interessato</h3>
                    <p style="margin-bottom: 8px;">Ai sensi del regolamento europeo 679/2016 (GDPR), l'utente ha diritto di:</p>
                    <p style="margin-bottom: 16px; line-height: 1.8;">• Chiedere al titolare del trattamento l'accesso ai dati personali, la rettifica, la cancellazione o la limitazione del trattamento.<br>• Opporsi al trattamento.<br>• Proporre reclamo a un'autorità di controllo.</p>
                    <h3 style="margin-top: 24px; margin-bottom: 8px;">Modifiche a questa privacy policy</h3>
                    <p style="margin-bottom: 16px;">Il titolare del trattamento si riserva il diritto di apportare modifiche alla presente privacy policy in qualunque momento, dandone pubblicità agli utenti su questa pagina.</p>
                `;

                const policyContent = originalPolicy + yourPrivacyPolicy;

                const modalHTML = `
                    <div class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 10007; align-items: center; justify-content: center;">
                        <div style="width: 100%; max-width: 600px; height: 100vh; overflow-y: auto; text-align: left; padding: 24px 24px 80px 24px;">
                            <div class="settings-header settings-subheader" style="position: sticky; top: 0; background: var(--Koda-bg); padding: 10px 0; z-index: 2;">
                                <button type="button" class="settings-back" data-action="settings-section" data-section="" aria-label="${currentLanguage === 'it' ? 'Indietro' : 'Back'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
                                <h2>${currentLanguage === 'it' ? 'Privacy e Policy' : 'Privacy and Policy'}</h2>
                            </div>
                            <div style="font-size: 15px; line-height: 1.7; color: var(--Koda-text-secondary); font-weight: 500;">
                                ${policyContent}
                            </div>
                            <button type="button" data-action="settings-section" data-section="" class="button" style="width: 100%; margin-top: 40px; font-weight: 800;">${currentLanguage === 'it' ? 'Torna alle impostazioni' : 'Back to settings'}</button>
                        </div>
                    </div>
                `;

                el.modalContainer.innerHTML = modalHTML;
            };

            // FUNZIONE: Gestisce il cambio tab nella pagina Cinema
            const handleCinemaTabChange = (tab, addToHistory = true) => {
                // NUOVO: Chiudi la pagina di dettaglio playlist se aperta
                document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());

                // NUOVO: Reset dello stato della playlist
                activePlaylistId = null;
                playlistSelectionMode = false;
                selectedPlaylistVideos.clear();

                // NUOVO: Chiudi eventuali modali aperti
                document.querySelectorAll('.add-to-collection-modal').forEach(m => m.remove());

                const t = translations[currentLanguage];
                const videoFavorites = readStoredJSON('video-favorites', []);
                const videoPlaylists = readStoredJSON('video-playlists', []);
                const videoViewMode = 'grid';
                const selectedCategories = readStoredJSON('video-selected-categories', []);
                const filterMode = readStoredValue('video-filter-mode', 'all', value => ['all', 'categories'].includes(value)); // 'all' or 'categories'

                // NUOVO: Aggiungi alla cronologia del browser
                if (addToHistory) {
                    const state = { page: 'cinema', cinemaTab: tab };
                    history.pushState(state, '', `#cinema-${tab}`);
                }

                // Aggiorna i pulsanti attivi nella bottom nav
                document.querySelectorAll('.cinema-nav-btn').forEach(btn => {
                    btn.classList.remove('active');
                    if (btn.dataset.tab === tab) {
                        btn.classList.add('active');
                    }
                });

                // Aggiorna il FAB del Cinema
                updateCinemaFAB();

                // Funzione per generare card (copia dalla renderCinemaPage)
                const generateVideoCard = (video, index, viewMode = 'grid') => {
                    const videoId = getYouTubeVideoId(video.youtubeUrl);
                    const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
                    const videoDate = video.createdAt ? new Date(video.createdAt.seconds * 1000).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-US') : '';
                    const isFavorited = videoFavorites.includes(video.id);
                    const rawDescription = typeof video.description === 'object'
                        ? (video.description[currentLanguage] || video.description.en || '')
                        : (video.description || '');
                    const description = escapeHTML(rawDescription);
                    video = { ...video, id: escapeHTML(video.id), title: escapeHTML(video.title) };

                    if (viewMode === 'list') {
                        return `
                            <div class="video-card-list" data-action="open-video-detail" data-video-id="${video.id}" data-title="${video.title}">
                                <button class="video-options-btn" data-action="show-video-options" data-video-id="${video.id}">⋯</button>
                                <div class="video-options-menu" id="options-menu-${video.id}">
                                    <div class="video-options-item" data-action="add-to-playlist" data-video-id="${video.id}">${currentLanguage === 'it' ? 'Aggiungi a playlist' : 'Add to playlist'}</div>
                                </div>
                                <button class="video-favorite-btn ${isFavorited ? 'favorited' : ''}" data-action="toggle-favorite" data-video-id="${video.id}">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                                    </svg>
                                </button>
                                <img src="${thumbnailUrl}" class="video-thumbnail" alt="Thumbnail">
                                <div class="video-info">
                                    <h4>${video.title}</h4>
                                    ${video.category ? `<div style="margin-top: 4px;">${getCategoryBadgeHTML(video.category)}</div>` : ''}
                                    ${description ? `<div class="video-description">${description}</div>` : ''}
                                    ${videoDate ? `<div class="video-date">${videoDate}</div>` : ''}
                                </div>
                            </div>
                        `;
                    } else {
                        return `
                            <div class="video-card-grid" data-action="open-video-detail" data-video-id="${video.id}" data-title="${video.title}">
                                <button class="video-options-btn" data-action="show-video-options" data-video-id="${video.id}">⋯</button>
                                <div class="video-options-menu" id="options-menu-${video.id}">
                                    <div class="video-options-item" data-action="add-to-playlist" data-video-id="${video.id}">${currentLanguage === 'it' ? 'Aggiungi a playlist' : 'Add to playlist'}</div>
                                </div>
                                <button class="video-favorite-btn ${isFavorited ? 'favorited' : ''}" data-action="toggle-favorite" data-video-id="${video.id}">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                                    </svg>
                                </button>
                                <img src="${thumbnailUrl}" class="video-thumbnail" alt="Thumbnail">
                                <div class="video-info">
                                    <h4 style="margin: 0;">${video.title}</h4>
                                    ${video.category ? `<div style="margin-top: 4px;">${getCategoryBadgeHTML(video.category)}</div>` : ''}
                                    ${videoDate ? `<div class="video-date" style="margin-top: 4px;">${videoDate}</div>` : ''}
                                </div>
                            </div>
                        `;
                    }
                };

                const contentArea = document.getElementById('cinema-content-area');

                // Se non siamo nella pagina cinema, naviga prima alla pagina cinema
                if (!contentArea) {
                    currentView = 'cinema';
                    renderView();
                    // Richiama la funzione dopo che la pagina è stata renderizzata
                    setTimeout(() => handleCinemaTabChange(tab, false), 100);
                    return;
                }

                if (tab === 'videos' || tab === 'home') {
                    // Filter videos based on selected categories
                    let filteredVideos = youtubeVideosData;
                    if (filterMode === 'categories' && selectedCategories.length > 0) {
                        filteredVideos = youtubeVideosData.filter(v => selectedCategories.includes(v.category));
                    }

                    const allVideosHTML = filteredVideos.map((v, i) => generateVideoCard(v, i, videoViewMode)).join('');
                    const categoryCountText = filterMode === 'categories' && selectedCategories.length > 0
                        ? ` (${selectedCategories.length})`
                        : '';

                    contentArea.innerHTML = `
                        <div class="video-search-bar">
                            <input type="text" class="video-search-input" placeholder="${currentLanguage === 'it' ? 'Cerca video...' : 'Search videos...'}" id="video-search-input">
                        </div>
                        <div class="cinema-filter-bar">
                            <button class="filter-btn ${filterMode === 'all' ? 'active' : ''}" data-action="set-filter-mode" data-mode="all">
                                ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                            </button>
                            <button class="filter-btn ${filterMode === 'categories' ? 'active' : ''}" data-action="open-category-modal">
                                ${kodaIcon('categories')}
                                ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${categoryCountText}
                            </button>
                            ${kodaAdmin && kodaAdmin.isAdmin() ? `
                            <button class="filter-btn koda-admin-cinema-btn" data-action="admin-manage-videos">
                                ${currentLanguage === 'it' ? 'Gestisci Video' : 'Manage Videos'}
                            </button>` : ''}
                        </div>
                        <div class="${videoViewMode === 'grid' ? 'video-grid' : 'video-list-view'}" id="video-grid-home" style="padding-bottom: 20px;">
                            ${allVideosHTML}
                        </div>
                    `;

                    // Riattiva la ricerca e aggiungi event listeners per le card
                    setTimeout(() => {
                        const searchInput = document.getElementById('video-search-input');
                        if (searchInput) {
                            searchInput.addEventListener('input', (e) => {
                                const query = e.target.value.toLowerCase();
                                const videoCards = document.querySelectorAll('#video-grid-home .video-card-grid, #video-grid-home .video-card-list');
                                videoCards.forEach(card => {
                                    const title = card.dataset.title.toLowerCase();
                                    card.style.display = title.includes(query) ? '' : 'none';
                                });
                            });
                        }

                        // Aggiungi click listener per aprire il modale video
                        const videoCards = document.querySelectorAll('.video-card-grid, .video-card-list');
                        videoCards.forEach(card => {
                            card.addEventListener('click', (e) => {
                                // Ignora click su pulsanti interni
                                if (e.target.closest('.video-favorite-btn') || e.target.closest('.video-options-btn')) {
                                    return;
                                }
                                const videoId = card.dataset.videoId;
                                if (videoId) {
                                    window.openVideoDetailModal(videoId);
                                }
                            });
                        });
                    }, 100);

                } else if (tab === 'favorites') {
                    // Mostra solo i preferiti
                    let favoriteVideos = youtubeVideosData.filter(v => videoFavorites.includes(v.id));

                    // Apply category filter to favorites
                    if (filterMode === 'categories' && selectedCategories.length > 0) {
                        favoriteVideos = favoriteVideos.filter(v => selectedCategories.includes(v.category));
                    }

                    const favoritesHTML = favoriteVideos.length > 0
                        ? favoriteVideos.map((v, i) => generateVideoCard(v, i, videoViewMode)).join('')
                        : `<div id="empty-state">${translations[currentLanguage].emptyVideoFavorites}</div>`;

                    const categoryCountText = filterMode === 'categories' && selectedCategories.length > 0
                        ? ` (${selectedCategories.length})`
                        : '';

                    contentArea.innerHTML = `
                        <div class="video-search-bar">
                            <input type="search" class="video-search-input" placeholder="${currentLanguage === 'it' ? 'Cerca nei preferiti...' : 'Search favorites...'}" id="cinema-favorites-search-input" autocomplete="off">
                        </div>
                        <div class="cinema-filter-bar">
                            <button class="filter-btn ${filterMode === 'all' ? 'active' : ''}" data-action="set-filter-mode" data-mode="all">
                                ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                            </button>
                            <button class="filter-btn ${filterMode === 'categories' ? 'active' : ''}" data-action="open-category-modal">
                                ${kodaIcon('categories')}
                                ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${categoryCountText}
                            </button>
                        </div>
                        <div class="${videoViewMode === 'grid' ? 'video-grid' : 'video-list-view'}" id="video-grid-favorites" style="padding-bottom: 20px;">
                            ${favoritesHTML}
                        </div>
                    `;

                    // Ricerca live e click listener per aprire il modale video
                    setTimeout(() => {
                        const favSearchInput = document.getElementById('cinema-favorites-search-input');
                        if (favSearchInput) {
                            favSearchInput.addEventListener('input', (e) => {
                                const query = e.target.value.trim().toLowerCase();
                                const cards = document.querySelectorAll('#video-grid-favorites .video-card-grid, #video-grid-favorites .video-card-list');
                                cards.forEach(card => {
                                    const title = (card.dataset.title || '').toLowerCase();
                                    card.style.display = title.includes(query) ? '' : 'none';
                                });
                            });
                        }
                        const videoCards = document.querySelectorAll('.video-card-grid, .video-card-list');
                        videoCards.forEach(card => {
                            card.addEventListener('click', (e) => {
                                // Ignora click su pulsanti interni
                                if (e.target.closest('.video-favorite-btn') || e.target.closest('.video-options-btn')) {
                                    return;
                                }
                                const videoId = card.dataset.videoId;
                                if (videoId) {
                                    window.openVideoDetailModal(videoId);
                                }
                            });
                        });
                    }, 100);

                } else if (tab === 'uni') {
                    // Mostra solo i video con categoria "education"
                    const educationVideos = youtubeVideosData.filter(v => v.category === 'education');

                    const uniHTML = educationVideos.length > 0
                        ? educationVideos.map((v, i) => generateVideoCard(v, i, videoViewMode)).join('')
                        : `<div id="empty-state">${currentLanguage === 'it' ? 'Nessun video educativo disponibile' : 'No educational videos available'}</div>`;

                    contentArea.innerHTML = `
                        <div class="video-search-bar">
                            <input type="search" class="video-search-input" placeholder="${currentLanguage === 'it' ? 'Cerca in Uni...' : 'Search Uni...'}" id="cinema-uni-search-input" autocomplete="off">
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 8px; flex-wrap: wrap;">
                            <span style="color: var(--Koda-text-secondary); font-size: 13.5px; font-weight: 500;">${translations[currentLanguage].educationalPurpose}</span>
                        </div>
                        <div class="${videoViewMode === 'grid' ? 'video-grid' : 'video-list-view'}" id="video-grid-uni" style="padding-bottom: 20px;">
                            ${uniHTML}
                        </div>
                    `;

                    // Ricerca live e click listener per aprire il modale video
                    setTimeout(() => {
                        const uniSearchInput = document.getElementById('cinema-uni-search-input');
                        if (uniSearchInput) {
                            uniSearchInput.addEventListener('input', (e) => {
                                const query = e.target.value.trim().toLowerCase();
                                const cards = document.querySelectorAll('#video-grid-uni .video-card-grid, #video-grid-uni .video-card-list');
                                cards.forEach(card => {
                                    const title = (card.dataset.title || '').toLowerCase();
                                    card.style.display = title.includes(query) ? '' : 'none';
                                });
                            });
                        }
                        const videoCards = document.querySelectorAll('.video-card-grid, .video-card-list');
                        videoCards.forEach(card => {
                            card.addEventListener('click', (e) => {
                                // Ignora click su pulsanti interni
                                if (e.target.closest('.video-favorite-btn') || e.target.closest('.video-options-btn')) {
                                    return;
                                }
                                const videoId = card.dataset.videoId;
                                if (videoId) {
                                    window.openVideoDetailModal(videoId);
                                }
                            });
                        });
                    }, 100);

                } else if (tab === 'playlists') {
                    // Renderizza le playlist come lista a righe (come Collezioni) con ricerca live per nome
                    const logoUrl = currentTheme === 'light'
                        ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                        : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                    const renderCinemaPlaylists = (query = '') => {
                        const listEl = document.getElementById('playlist-list-container');
                        if (!listEl) return;

                        if (videoPlaylists.length === 0) {
                            listEl.innerHTML = `
                                <div id="empty-state" class="empty-state-rich">
                                    <div class="empty-state-icon">${kodaIcon('video')}</div>
                                    <div class="empty-state-title">${translations[currentLanguage].emptyPlaylists}</div>
                                    <div class="empty-state-text">${currentLanguage === 'it' ? 'Crea una playlist per raccogliere i tuoi video preferiti.' : 'Create a playlist to organize your favorite videos.'}</div>
                                    <button class="empty-state-cta" data-action="create-playlist">${currentLanguage === 'it' ? 'Nuova Playlist' : 'New Playlist'}</button>
                                </div>`;
                            return;
                        }

                        const q = query.trim().toLowerCase();
                        const filtered = q
                            ? videoPlaylists.filter(p => (p.name || '').toLowerCase().includes(q))
                            : videoPlaylists;

                        if (filtered.length === 0) {
                            listEl.innerHTML = `<div id="empty-state">${translations[currentLanguage].noResultsFor} "${escapeHTML(query.trim())}"</div>`;
                            return;
                        }

                        listEl.innerHTML = filtered.map(playlist => {
                            const coverHTML = playlist.coverImage
                                ? `<img src="${safeImageSrc(playlist.coverImage)}" alt="${escapeHTML(playlist.name)}">`
                                : `<img src="${logoUrl}" alt="Koda Logo">`;
                            const countText = `${playlist.videos.length} ${currentLanguage === 'it' ? 'video' : 'videos'}`;

                            return `
                                <div class="koda-playlist-card-list stagger-item" data-action="open-playlist" data-playlist-id="${escapeHTML(playlist.id)}">
                                    <div class="collection-cover-list">${coverHTML}</div>
                                    <div class="collection-info-list">
                                        <div class="collection-name">${escapeHTML(playlist.name)}</div>
                                        <div class="collection-count">${countText}</div>
                                    </div>
                                    <button class="collection-menu-btn collection-menu-btn-list" data-action="toggle-playlist-options" data-playlist-id="${escapeHTML(playlist.id)}" aria-label="${currentLanguage === 'it' ? 'Opzioni playlist' : 'Playlist options'}">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
                                    </button>
                                    <div class="video-options-menu" id="playlist-options-${escapeHTML(playlist.id)}">
                                        <button class="video-options-item" data-action="edit-playlist" data-playlist-id="${escapeHTML(playlist.id)}">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                                            ${currentLanguage === 'it' ? 'Rinomina' : 'Rename'}
                                        </button>
                                        <button class="video-options-item" data-action="change-playlist-cover" data-playlist-id="${escapeHTML(playlist.id)}">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                                            ${currentLanguage === 'it' ? 'Cambia copertina' : 'Change cover'}
                                        </button>
                                        <button class="video-options-item" data-action="share-playlist" data-playlist-id="${escapeHTML(playlist.id)}">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11C16.5 7.69 17.21 8 18 8c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                                            ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                                        </button>
                                        <button class="video-options-item danger" data-action="delete-playlist" data-playlist-id="${escapeHTML(playlist.id)}">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                                            ${currentLanguage === 'it' ? 'Elimina playlist' : 'Delete playlist'}
                                        </button>
                                    </div>
                                </div>
                            `;
                        }).join('');
                    };

                    contentArea.innerHTML = `
                        <div class="koda-library-search-wrap">
                            <input type="search" id="cinema-playlists-search-input" class="modal-search-input"
                                placeholder="${currentLanguage === 'it' ? 'Cerca nelle playlist...' : 'Search playlists...'}" autocomplete="off">
                        </div>
                        <div class="list-container" id="playlist-list-container" style="padding-bottom: 80px;"></div>
                    `;
                    renderCinemaPlaylists('');

                    const playlistsSearchInput = document.getElementById('cinema-playlists-search-input');
                    if (playlistsSearchInput) {
                        playlistsSearchInput.addEventListener('input', (e) => {
                            renderCinemaPlaylists(e.target.value);
                        });
                    }
                }
            };

            // NUOVO: Funzione per aggiornare il pulsante FAB del Cinema
            const updateCinemaFAB = () => {
                const cinemaFab = document.getElementById('cinema-fab-btn');
                if (!cinemaFab) return;

                const currentTab = document.querySelector('.cinema-nav-btn.active')?.dataset.tab;

                if (currentTab === 'playlists') {
                    cinemaFab.style.display = 'flex';
                    // Se siamo dentro una playlist, cambia l'azione per aggiungere video
                    if (activePlaylistId) {
                        cinemaFab.dataset.action = 'add-videos-to-playlist';
                        cinemaFab.dataset.playlistId = activePlaylistId;
                        cinemaFab.title = currentLanguage === 'it' ? 'Aggiungi Video' : 'Add Video';
                    } else {
                        cinemaFab.dataset.action = 'create-playlist';
                        cinemaFab.title = currentLanguage === 'it' ? 'Crea playlist' : 'Create playlist';
                    }
                } else {
                    cinemaFab.style.display = 'none';
                }
            };

            // NUOVA FUNZIONE: Renderizza la pagina Cinema (non più modale)
            const renderCinemaPage = (contentArea, t) => {
                // Carica i dati da localStorage
                const videoFavorites = readStoredJSON('video-favorites', []);
                const videoPlaylists = readStoredJSON('video-playlists', []);

                const videoViewMode = 'grid';

                // Sezione corrente (home, favorites, playlists)
                let currentVideoSection = 'home';

                // Verifica che ci siano video
                if (!youtubeVideosData || youtubeVideosData.length === 0) {
                    console.warn('No videos available');
                    contentArea.innerHTML = `
                        <div class="filters-container" style="top: 64px; margin-bottom: 20px;">
                            <div class="filter-pills" id="cinema-filters">
                                <button class="pill-btn active" data-action="set-cinema-tab" data-tab="home">${currentLanguage === 'it' ? 'Tutti' : 'All'}</button>
                                <button class="pill-btn" data-action="set-cinema-tab" data-tab="favorites">${currentLanguage === 'it' ? 'Preferiti' : 'Favorites'}</button>
                                <button class="pill-btn" data-action="set-cinema-tab" data-tab="playlists">${currentLanguage === 'it' ? 'Playlist' : 'Playlists'}</button>
                            </div>
                        </div>
                        <div id="cinema-content-area">
                            <div id="empty-state">${currentLanguage === 'it' ? 'Nessun video disponibile. Carica alcuni video nel database Firebase.' : 'No videos available. Please add some videos to the Firebase database.'}</div>
                        </div>
                    `;
                    return;
                }

                // Funzione per generare una card video
                const generateVideoCard = (video, index, viewMode = 'grid') => {
                    const videoId = getYouTubeVideoId(video.youtubeUrl);
                    const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
                    const videoDate = video.createdAt ? new Date(video.createdAt.seconds * 1000).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-US') : '';
                    const isFavorited = videoFavorites.includes(video.id);
                    const rawDescription = typeof video.description === 'object'
                        ? (video.description[currentLanguage] || video.description.en || '')
                        : (video.description || '');
                    const description = escapeHTML(rawDescription);
                    video = { ...video, id: escapeHTML(video.id), title: escapeHTML(video.title) };

                    if (viewMode === 'list') {
                        return `
                            <div class="video-card-list" data-action="open-video-detail" data-video-id="${video.id}" data-title="${video.title}">
                                <button class="video-options-btn" data-action="show-video-options" data-video-id="${video.id}">⋯</button>
                                <div class="video-options-menu" id="options-menu-${video.id}">
                                    <div class="video-options-item" data-action="add-to-playlist" data-video-id="${video.id}">${currentLanguage === 'it' ? 'Aggiungi a playlist' : 'Add to playlist'}</div>
                                </div>
                                <button class="video-favorite-btn ${isFavorited ? 'favorited' : ''}" data-action="toggle-favorite" data-video-id="${video.id}">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                                    </svg>
                                </button>
                                <img src="${thumbnailUrl}" class="video-thumbnail" alt="Thumbnail">
                                <div class="video-info">
                                    <h4>${video.title}</h4>
                                    ${video.category ? `<div style="margin-top: 4px;">${getCategoryBadgeHTML(video.category)}</div>` : ''}
                                    ${description ? `<div class="video-description">${description}</div>` : ''}
                                    ${videoDate ? `<div class="video-date">${videoDate}</div>` : ''}
                                </div>
                            </div>
                        `;
                    } else {
                        return `
                            <div class="video-card-grid" data-action="open-video-detail" data-video-id="${video.id}" data-title="${video.title}">
                                <button class="video-options-btn" data-action="show-video-options" data-video-id="${video.id}">⋯</button>
                                <div class="video-options-menu" id="options-menu-${video.id}">
                                    <div class="video-options-item" data-action="add-to-playlist" data-video-id="${video.id}">${currentLanguage === 'it' ? 'Aggiungi a playlist' : 'Add to playlist'}</div>
                                </div>
                                <button class="video-favorite-btn ${isFavorited ? 'favorited' : ''}" data-action="toggle-favorite" data-video-id="${video.id}">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                                    </svg>
                                </button>
                                <img src="${thumbnailUrl}" class="video-thumbnail" alt="Thumbnail">
                                <div class="video-info">
                                    <h4 style="margin: 0;">${video.title}</h4>
                                    ${video.category ? `<div style="margin-top: 4px;">${getCategoryBadgeHTML(video.category)}</div>` : ''}
                                    ${videoDate ? `<div class="video-date" style="margin-top: 4px;">${videoDate}</div>` : ''}
                                </div>
                            </div>
                        `;
                    }
                };

                // Load filter state
                const selectedCategories = readStoredJSON('video-selected-categories', []);
                const filterMode = readStoredValue('video-filter-mode', 'all', value => ['all', 'categories'].includes(value));

                // Filter videos based on selected categories
                let filteredVideos = youtubeVideosData;
                if (filterMode === 'categories' && selectedCategories.length > 0) {
                    filteredVideos = youtubeVideosData.filter(v => selectedCategories.includes(v.category));
                }

                // Sezione Home/Tutti
                const allVideosHTML = filteredVideos.map((v, i) => generateVideoCard(v, i, videoViewMode)).join('');
                const categoryCountText = filterMode === 'categories' && selectedCategories.length > 0
                    ? ` (${selectedCategories.length})`
                    : '';

                // Sezione Preferiti
                const favoriteVideos = youtubeVideosData.filter(v => videoFavorites.includes(v.id));
                const favoritesHTML = favoriteVideos.length > 0
                    ? favoriteVideos.map((v, i) => generateVideoCard(v, i, videoViewMode)).join('')
                    : `<div id="empty-state">${translations[currentLanguage].emptyVideoFavorites}</div>`;

                // Sezione Playlist (come le collezioni)
                const playlistsHTML = videoPlaylists.length > 0
                    ? videoPlaylists.map(playlist => `
                        <div class="playlist-item" data-action="open-playlist" data-playlist-id="${escapeHTML(playlist.id)}">
                            <h4>${escapeHTML(playlist.name)}</h4>
                            <p>${playlist.videos.length} ${currentLanguage === 'it' ? 'video' : 'videos'}</p>
                        </div>
                    `).join('')
                    : `<div id="empty-state">${currentLanguage === 'it' ? '' : ''}</div>`;

                // Contenuto iniziale (sezione Video) - senza tab in alto
                let contentHTML = '';
                contentHTML += `
                    <div id="cinema-content-area" style="padding-bottom: 80px;">
                        <div class="video-search-bar">
                            <input type="text" class="video-search-input" placeholder="${currentLanguage === 'it' ? 'Cerca video...' : 'Search videos...'}" id="video-search-input">
                        </div>
                        <div class="cinema-filter-bar">
                            <button class="filter-btn ${filterMode === 'all' ? 'active' : ''}" data-action="set-filter-mode" data-mode="all">
                                ${currentLanguage === 'it' ? 'Tutti' : 'All'}
                            </button>
                            <button class="filter-btn ${filterMode === 'categories' ? 'active' : ''}" data-action="open-category-modal">
                                ${kodaIcon('categories')}
                                ${currentLanguage === 'it' ? 'Categorie' : 'Categories'}${categoryCountText}
                            </button>
                            ${kodaAdmin && kodaAdmin.isAdmin() ? `
                            <button class="filter-btn koda-admin-cinema-btn" data-action="admin-manage-videos">
                                ${currentLanguage === 'it' ? 'Gestisci Video' : 'Manage Videos'}
                            </button>` : ''}
                        </div>
                        <div class="${videoViewMode === 'grid' ? 'video-grid' : 'video-list-view'}" id="video-grid-home">
                            ${allVideosHTML.length > 0 ? allVideosHTML : `<div id="empty-state">${currentLanguage === 'it' ? 'Nessun video disponibile.' : 'No videos available.'}</div>`}
                        </div>
                    </div>
                `;

                contentArea.innerHTML = contentHTML;

                // Gestione ricerca video in tempo reale e click sulle card
                setTimeout(() => {
                    const searchInput = document.getElementById('video-search-input');
                    if (searchInput) {
                        searchInput.addEventListener('input', (e) => {
                            const query = e.target.value.toLowerCase();
                            const videoCards = document.querySelectorAll('#video-grid-home .video-card-grid, #video-grid-home .video-card-list');
                            videoCards.forEach(card => {
                                const title = card.dataset.title.toLowerCase();
                                card.style.display = title.includes(query) ? '' : 'none';
                            });
                        });
                    }

                    // Aggiungi click listener per aprire il modale video
                    const videoCards = document.querySelectorAll('.video-card-grid, .video-card-list');
                    videoCards.forEach(card => {
                        card.addEventListener('click', (e) => {
                            // Ignora click su pulsanti interni
                            if (e.target.closest('.video-favorite-btn') || e.target.closest('.video-options-btn')) {
                                return;
                            }
                            const videoId = card.dataset.videoId;
                            if (videoId) {
                                window.openVideoDetailModal(videoId);
                            }
                        });
                    });
                }, 100);

            };

            // MODIFICA 1-4: Funzione completamente rinnovata per il catalogo video con nav dedicata
            // NUOVO: Funzione per aprire il modale di selezione categorie AI
            const openAICategoryModal = () => {
                const t = translations[currentLanguage];
                const aiSelectedCategories = readStoredJSON('ai-selected-categories', []);

                // Aggiungi alla cronologia del browser
                history.pushState({ modal: 'ai-category-filter', page: currentView }, '', '');

                const aiCategories = categories.map(cat => ({
                    id: cat.id,
                    label: cat.name[currentLanguage] || cat.name.it || cat.id,
                    icon: getCategoryEmoji(cat.id)
                }));

                const categoriesHTML = aiCategories.map(cat => `
                    <div class="category-option ${aiSelectedCategories.includes(cat.id) ? 'selected' : ''}" data-category-id="${cat.id}">
                        <div class="category-checkbox"></div>
                        <div class="category-label">
                            <span>${cat.icon}</span>
                            <span>${cat.label}</span>
                        </div>
                    </div>
                `).join('');

                const modalHTML = `
                    <div class="category-modal visible" id="ai-category-modal">
                        <div class="category-modal-content">
                            <div class="category-modal-header">
                                <h3 class="category-modal-title">${currentLanguage === 'it' ? 'Seleziona Categorie AI' : 'Select AI Categories'}</h3>
                                <button class="category-modal-close" data-action="close-ai-category-modal">×</button>
                            </div>
                            <div class="category-options">
                                ${categoriesHTML}
                            </div>
                            <div class="category-modal-actions">
                                <button class="category-cancel-btn" data-action="close-ai-category-modal">
                                    ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                </button>
                                <button class="category-apply-btn" data-action="apply-ai-category-filter">
                                    ${currentLanguage === 'it' ? 'Applica' : 'Apply'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);

                // Add click handlers for category options
                setTimeout(() => {
                    const categoryOptions = document.querySelectorAll('#ai-category-modal .category-option');
                    categoryOptions.forEach(option => {
                        option.addEventListener('click', () => {
                            option.classList.toggle('selected');
                        });
                    });
                }, 50);
            };

            const closeAICategoryModal = () => {
                const modal = document.getElementById('ai-category-modal');
                if (modal) {
                    modal.classList.remove('visible');
                    setTimeout(() => modal.remove(), 300);
                }
            };

            const applyAICategoryFilter = () => {
                const selectedOptions = document.querySelectorAll('#ai-category-modal .category-option.selected');
                const aiSelectedCategories = Array.from(selectedOptions).map(opt => opt.dataset.categoryId);

                // Save to localStorage
                writeStoredJSON('ai-selected-categories', aiSelectedCategories);

                // Close modal
                closeAICategoryModal();

                // Reload the explore view (preserve exploreFilter to stay in category view)
                currentView = 'explore';
                renderView();
            };

            // NUOVO: Funzione per aprire il modale di selezione prezzi AI
            const openAIPricingModal = () => {
                const t = translations[currentLanguage];
                const aiSelectedPricing = readStoredJSON('ai-selected-pricing', []);

                // Aggiungi alla cronologia del browser
                history.pushState({ modal: 'ai-pricing-filter', page: currentView }, '', '');

                const pricingOptions = [
                    { id: 'free', label: t.pricingFree || (currentLanguage === 'it' ? 'Gratuito' : 'Free'), icon: kodaIcon('free') },
                    { id: 'freemium', label: t.pricingFreemium || 'Freemium', icon: kodaIcon('freemium') },
                    { id: 'paid', label: t.pricingPaid || (currentLanguage === 'it' ? 'A Pagamento' : 'Paid'), icon: kodaIcon('paid') }
                ];

                const pricingHTML = pricingOptions.map(opt => `
                    <div class="category-option ${aiSelectedPricing.includes(opt.id) ? 'selected' : ''}" data-pricing-id="${opt.id}">
                        <div class="category-checkbox"></div>
                        <div class="category-label">
                            <span>${opt.icon}</span>
                            <span>${opt.label}</span>
                        </div>
                    </div>
                `).join('');

                const modalHTML = `
                    <div class="category-modal visible" id="ai-pricing-modal">
                        <div class="category-modal-content">
                            <div class="category-modal-header">
                                <h3 class="category-modal-title">${currentLanguage === 'it' ? 'Seleziona Prezzo' : 'Select Price'}</h3>
                                <button class="category-modal-close" data-action="close-ai-pricing-modal">×</button>
                            </div>
                            <div class="category-options">
                                ${pricingHTML}
                            </div>
                            <div class="category-modal-actions">
                                <button class="category-cancel-btn" data-action="close-ai-pricing-modal">
                                    ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                </button>
                                <button class="category-apply-btn" data-action="apply-ai-pricing-filter">
                                    ${currentLanguage === 'it' ? 'Applica' : 'Apply'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);

                // Add click handlers for pricing options
                setTimeout(() => {
                    const pricingOptions = document.querySelectorAll('#ai-pricing-modal .category-option');
                    pricingOptions.forEach(option => {
                        option.addEventListener('click', () => {
                            option.classList.toggle('selected');
                        });
                    });
                }, 50);
            };

            const closeAIPricingModal = () => {
                const modal = document.getElementById('ai-pricing-modal');
                if (modal) {
                    modal.classList.remove('visible');
                    setTimeout(() => modal.remove(), 300);
                }
            };

            const applyAIPricingFilter = () => {
                const selectedOptions = document.querySelectorAll('#ai-pricing-modal .category-option.selected');
                const aiSelectedPricing = Array.from(selectedOptions).map(opt => opt.dataset.pricingId);

                // Save to localStorage
                writeStoredJSON('ai-selected-pricing', aiSelectedPricing);

                // Close modal
                closeAIPricingModal();

                // Reload the explore view (preserve exploreFilter to stay in category view)
                currentView = 'explore';
                renderView();
            };

            // NUOVO: Funzione per aprire il modale di selezione categorie
            const openCategoryModal = () => {
                const t = translations[currentLanguage];
                const selectedCategories = readStoredJSON('video-selected-categories', []);

                // Aggiungi alla cronologia del browser
                history.pushState({ modal: 'category-filter', page: currentView }, '', '');

                const categories = [
                    { id: 'tutorial', label: t.categoryTutorial || 'Tutorial', icon: kodaIcon('tutorial') },
                    { id: 'education', label: t.categoryEducation || 'Education', icon: kodaIcon('education') },
                    { id: 'development', label: t.categoryDevelopment || 'Development', icon: kodaIcon('codice') },
                    { id: 'news', label: t.categoryNews || 'News', icon: kodaIcon('news') }
                ];

                const categoriesHTML = categories.map(cat => `
                    <div class="category-option ${selectedCategories.includes(cat.id) ? 'selected' : ''}" data-category-id="${cat.id}">
                        <div class="category-checkbox"></div>
                        <div class="category-label">
                            <span>${cat.icon}</span>
                            <span>${cat.label}</span>
                        </div>
                    </div>
                `).join('');

                const modalHTML = `
                    <div class="category-modal visible" id="category-modal">
                        <div class="category-modal-content">
                            <div class="category-modal-header">
                                <h3 class="category-modal-title">${currentLanguage === 'it' ? 'Seleziona Categorie' : 'Select Categories'}</h3>
                                <button class="category-modal-close" data-action="close-category-modal">×</button>
                            </div>
                            <div class="category-options">
                                ${categoriesHTML}
                            </div>
                            <div class="category-modal-actions">
                                <button class="category-cancel-btn" data-action="close-category-modal">
                                    ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                </button>
                                <button class="category-apply-btn" data-action="apply-category-filter">
                                    ${currentLanguage === 'it' ? 'Applica' : 'Apply'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);

                // Add click handlers for category options
                setTimeout(() => {
                    const categoryOptions = document.querySelectorAll('.category-option');
                    categoryOptions.forEach(option => {
                        option.addEventListener('click', () => {
                            option.classList.toggle('selected');
                        });
                    });
                }, 50);
            };

            const closeCategoryModal = () => {
                const modal = document.getElementById('category-modal');
                if (modal) {
                    modal.classList.remove('visible');
                    setTimeout(() => modal.remove(), 300);
                }
            };

            const applyCategoryFilter = () => {
                const selectedOptions = document.querySelectorAll('.category-option.selected');
                const selectedCategories = Array.from(selectedOptions).map(opt => opt.dataset.categoryId);

                // Save to localStorage
                writeStoredJSON('video-selected-categories', selectedCategories);

                // Set filter mode to categories if any are selected, otherwise to all
                if (selectedCategories.length > 0) {
                    writeStoredValue('video-filter-mode', 'categories');
                } else {
                    writeStoredValue('video-filter-mode', 'all');
                }

                // Close modal
                closeCategoryModal();

                // Reload current tab with new filter
                const activeNavBtn = document.querySelector('.cinema-nav-btn.active');
                if (activeNavBtn) {
                    const currentTab = activeNavBtn.dataset.tab;
                    handleCinemaTabChange(currentTab);
                }
            };

            // MODIFICA 4: Funzioni per gestire le playlist video
            const openAddToPlaylistModal = (videoId) => {
                const playlists = readStoredJSON('video-playlists', []);
                history.pushState({ modal: 'add-to-playlist', page: currentView }, '', '');

                const playlistsHTML = playlists.map(playlist => `
                    <div data-action="add-video-to-playlist" data-playlist-id="${escapeHTML(playlist.id)}" data-video-id="${escapeHTML(videoId)}"
                         style="padding: 16px; border-radius: 8px; margin-bottom: 8px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; border: 1px solid rgba(128,128,128,0.1); transition: background 0.2s;"
                         onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='none'">
                        <div style="flex: 1;">
                            <div style="font-size: 16px; font-weight: 700; color: var(--Koda-text);">${escapeHTML(playlist.name)}</div>
                            <div style="font-size: 13px; color: var(--Koda-text-secondary);">${playlist.videos.length} video</div>
                        </div>
                        <span style="color: var(--Koda-accent); font-weight: 800; font-size: 20px;">+</span>
                    </div>
                `).join('');

                const modalHTML = `
                    <div class="playlist-modal koda-sheet-overlay visible">
                        <div class="koda-sheet">
                            <div class="koda-sheet-header">
                                <h2>${currentLanguage === 'it' ? 'Salva in playlist' : 'Add to playlist'}</h2>
                                <button class="koda-sheet-close" data-action="close-playlist-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">&times;</button>
                            </div>

                            <div class="koda-sheet-body">
                                ${playlists.length > 0 ? playlistsHTML : `<p class="koda-sheet-empty">${currentLanguage === 'it' ? 'Nessuna playlist creata' : 'No playlists yet'}</p>`}
                            </div>

                            <div class="koda-sheet-footer koda-modal-btn-row">
                                <button data-action="close-playlist-modal" class="koda-btn-secondary">
                                    ${currentLanguage === 'it' ? 'Chiudi' : 'Close'}
                                </button>
                                <button data-action="create-playlist-from-modal" data-video-id="${videoId}" class="koda-btn-primary">
                                    ${currentLanguage === 'it' ? 'Nuova Playlist' : 'New Playlist'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);
            };

            const openCreatePlaylistModal = (videoIdToAdd = null) => {
                history.pushState({ modal: 'create-playlist', page: currentView }, '', '');

                const modalHTML = `
                    <div class="playlist-modal modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${currentLanguage === 'it' ? 'Nuova Playlist' : 'New Playlist'}">
                        <div class="koda-sheet">
                            <div class="koda-sheet-header">
                                <h2>${currentLanguage === 'it' ? 'Nuova Playlist' : 'New Playlist'}</h2>
                                <button class="koda-sheet-close" data-action="close-playlist-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                            </div>
                            <div class="koda-center-sheet-body">
                                <input type="text" id="new-playlist-name" class="koda-underline-input" maxlength="80" placeholder="${currentLanguage === 'it' ? 'La mia playlist' : 'My playlist'}"
                                    onkeyup="if(event.key === 'Enter') document.querySelector('[data-action=save-new-playlist]').click()">
                                <div class="koda-modal-btn-row koda-center-actions">
                                    <button data-action="close-playlist-modal" class="koda-btn-secondary">${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}</button>
                                    <button data-action="save-new-playlist" data-video-id="${videoIdToAdd || ''}" class="koda-btn-primary">
                                        ${currentLanguage === 'it' ? 'Crea' : 'Create'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;

                document.body.insertAdjacentHTML('beforeend', modalHTML);
                setTimeout(() => document.getElementById('new-playlist-name').focus(), 100);
            };

            // Variabili per la selezione multipla nelle playlist
            let playlistSelectionMode = false;
            let selectedPlaylistVideos = new Set();
            let activePlaylistId = null;

            const openPlaylistDetailModal = (playlistId) => {
                const playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);

                if (!playlist) return;

                activePlaylistId = playlistId;
                playlistSelectionMode = false;
                selectedPlaylistVideos.clear();

                // Nascondi il catalogo video e mostra la pagina playlist
                const videoCatalog = document.getElementById('video-catalog-modal');
                if (videoCatalog) videoCatalog.style.display = 'none';

                renderPlaylistDetailPage(playlistId);

                // Aggiorna il FAB per mostrare il pulsante "Aggiungi Video"
                updateCinemaFAB();
            };

            const renderPlaylistDetailPage = (playlistId) => {
                const playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);

                if (!playlist) return;

                const playlistVideos = playlist.videos
                    .map(videoId => youtubeVideosData.find(v => v.id === videoId))
                    .filter(Boolean);

                const buildPlaylistVideosHTML = (query = '') => {
                    if (playlistVideos.length === 0) {
                        return `<div id="empty-state">${translations[currentLanguage].emptyPlaylist}</div>`;
                    }
                    const q = query.trim().toLowerCase();
                    const filtered = q
                        ? playlistVideos.filter(v => (v.title || '').toLowerCase().includes(q))
                        : playlistVideos;

                    if (filtered.length === 0) {
                        return `<div id="empty-state">${translations[currentLanguage].noResultsFor} "${escapeHTML(query.trim())}"</div>`;
                    }

                    return filtered.map(video => {
                        const videoIdYT = getYouTubeVideoId(video.youtubeUrl);
                        const thumbnailUrl = videoIdYT ? `https://img.youtube.com/vi/${videoIdYT}/mqdefault.jpg` : '';
                        const videoIdAttr = escapeHTML(video.id);
                        const isSelected = selectedPlaylistVideos.has(video.id);

                        return `
                            <div class="koda-playlist-video-row${isSelected ? ' selected' : ''}" data-action="${playlistSelectionMode ? 'toggle-playlist-video-selection' : 'open-video-detail'}" data-video-id="${videoIdAttr}">
                                <div class="koda-playlist-video-thumb">
                                    <img src="${thumbnailUrl}" alt="${escapeHTML(video.title)}" loading="lazy">
                                </div>
                                <div class="koda-playlist-video-info">
                                    <div class="koda-playlist-video-title">${escapeHTML(video.title)}</div>
                                    ${video.category ? `<div class="koda-playlist-video-meta">${getCategoryBadgeHTML(video.category)}</div>` : ''}
                                </div>
                                ${playlistSelectionMode ? `
                                    <div class="selection-checkbox-list ${isSelected ? 'selected' : ''}" data-action="toggle-playlist-video-selection" data-video-id="${videoIdAttr}">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                                    </div>
                                ` : `
                                    <button class="koda-playlist-play-btn" data-action="open-video-detail" data-video-id="${videoIdAttr}" aria-label="${currentLanguage === 'it' ? 'Guarda' : 'Watch'}">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                                    </button>
                                `}
                            </div>
                        `;
                    }).join('');
                };

                const logoUrl = currentTheme === 'light'
                    ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                    : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                const coverHTML = playlist.coverImage
                    ? `<img src="${safeImageSrc(playlist.coverImage)}" alt="${escapeHTML(playlist.name)}">`
                    : `<img src="${logoUrl}" alt="Koda Logo">`;

                const prevSearchVal = document.getElementById('search-playlist-videos-input')?.value || '';

                const pageHTML = `
                    <div class="playlist-detail-page" style="position: fixed; inset: 0; background: var(--Koda-bg); z-index: 10000; overflow-y: auto;">
                        <div class="koda-playlist-detail-inner">
                            <div class="koda-collection-toolbar">
                                ${!playlistSelectionMode ? `
                                    <button class="pill-btn" data-action="close-playlist-detail" aria-label="${currentLanguage === 'it' ? 'Indietro' : 'Back'}">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
                                        ${currentLanguage === 'it' ? 'Indietro' : 'Back'}
                                    </button>
                                    <button class="pill-btn" data-action="share-playlist" data-playlist-id="${escapeHTML(playlistId)}" title="${currentLanguage === 'it' ? 'Condividi playlist' : 'Share playlist'}" aria-label="${currentLanguage === 'it' ? 'Condividi playlist' : 'Share playlist'}">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11C16.5 7.69 17.21 8 18 8c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>
                                        ${currentLanguage === 'it' ? 'Condividi' : 'Share'}
                                    </button>
                                ` : ''}
                                ${playlist.videos.length > 0 && playlistSelectionMode ? `
                                    <button class="pill-btn" data-action="toggle-playlist-selection-mode">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                                        ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                    </button>
                                    <button class="pill-btn" data-action="remove-selected-from-playlist" ${selectedPlaylistVideos.size === 0 ? 'disabled' : ''}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                                        ${currentLanguage === 'it' ? 'Rimuovi' : 'Remove'}
                                    </button>
                                ` : ''}
                                ${playlist.videos.length > 0 && !playlistSelectionMode ? `
                                    <button class="pill-btn koda-collection-toolbar-right" data-action="toggle-playlist-selection-mode">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                                        ${currentLanguage === 'it' ? 'Seleziona' : 'Select'}
                                    </button>
                                ` : ''}
                            </div>

                            <div class="collection-detail-header">
                                <div class="collection-detail-cover">${coverHTML}</div>
                                <div class="collection-detail-info">
                                    <h1 class="collection-detail-name">${escapeHTML(playlist.name)}</h1>
                                    <div class="collection-detail-count">${playlist.videos.length} ${currentLanguage === 'it' ? 'video' : 'videos'}</div>
                                </div>
                                <button class="collection-menu-btn collection-menu-btn-list" data-action="change-playlist-cover" data-playlist-id="${escapeHTML(playlistId)}" title="${currentLanguage === 'it' ? 'Cambia copertina' : 'Change cover'}" aria-label="${currentLanguage === 'it' ? 'Cambia copertina' : 'Change cover'}">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                                </button>
                            </div>

                            ${playlist.videos.length > 0 ? `
                                <div class="koda-library-search-wrap">
                                    <input type="search" id="search-playlist-videos-input" class="modal-search-input"
                                        placeholder="${currentLanguage === 'it' ? 'Cerca nella playlist...' : 'Search in playlist...'}"
                                        value="${escapeHTML(prevSearchVal)}" autocomplete="off">
                                </div>
                            ` : ''}

                            <div class="list-container" id="playlist-videos-grid">
                                ${buildPlaylistVideosHTML(prevSearchVal)}
                            </div>
                        </div>
                    </div>
                `;

                // Rimuovi pagine playlist esistenti
                document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                document.body.insertAdjacentHTML('beforeend', pageHTML);

                // Event listener per la ricerca live nella playlist
                const searchInput = document.getElementById('search-playlist-videos-input');
                if (searchInput) {
                    searchInput.addEventListener('input', (e) => {
                        const listEl = document.getElementById('playlist-videos-grid');
                        if (listEl) listEl.innerHTML = buildPlaylistVideosHTML(e.target.value);
                    });
                }
            };

            const togglePlaylistSelectionMode = () => {
                playlistSelectionMode = !playlistSelectionMode;
                selectedPlaylistVideos.clear();
                renderPlaylistDetailPage(activePlaylistId);
            };

            const togglePlaylistVideoSelection = (videoId) => {
                if (selectedPlaylistVideos.has(videoId)) {
                    selectedPlaylistVideos.delete(videoId);
                } else {
                    selectedPlaylistVideos.add(videoId);
                }

                // Aggiorna il contatore
                // Aggiorna lo stato del pulsante Rimuovi
                const count = selectedPlaylistVideos.size;
                const removeBtn = document.querySelector('[data-action="remove-selected-from-playlist"]');
                if (removeBtn) {
                    if (count === 0) {
                        removeBtn.setAttribute('disabled', 'true');
                    } else {
                        removeBtn.removeAttribute('disabled');
                    }
                }

                // Aggiorna visivamente la checkbox
                const checkboxes = document.querySelectorAll(`[data-action="toggle-playlist-video-selection"][data-video-id="${videoId}"]`);
                checkboxes.forEach(cb => {
                    cb.classList.toggle('selected', selectedPlaylistVideos.has(videoId));
                });
            };

            const removeSelectedFromPlaylist = async () => {
                if (selectedPlaylistVideos.size === 0 || !activePlaylistId) return;

                const count = selectedPlaylistVideos.size;
                const confirmed = await showConfirmModal({
                    title: currentLanguage === 'it' ? 'Rimuovi dalla playlist' : 'Remove from playlist',
                    message: currentLanguage === 'it'
                        ? `Sei sicuro di voler rimuovere ${count} ${count === 1 ? 'video' : 'video'} da questa playlist?`
                        : `Do you want to remove ${count} ${count === 1 ? 'video' : 'videos'} from this playlist?`,
                    icon: 'trash',
                    confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                    cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                });

                if (!confirmed) return;

                let playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === activePlaylistId);

                if (playlist) {
                    playlist.videos = playlist.videos.filter(id => !selectedPlaylistVideos.has(id));
                    if (!writeStoredJSON('video-playlists', playlists)) return;
                    showToast(currentLanguage === 'it' ? `${count} video rimossi` : `${count} videos removed`);
                    selectedPlaylistVideos.clear();
                    playlistSelectionMode = false;
                    renderPlaylistDetailPage(activePlaylistId);
                    // Aggiorna il FAB per mantenere il pulsante "Aggiungi Video"
                    updateCinemaFAB();
                }
            };

            // NUOVO: Modale per aggiungere video alla playlist corrente
            const openAddVideosToPlaylistModal = (playlistId) => {
                const playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);
                if (!playlist) return;

                const availableVideos = youtubeVideosData.filter(video => !playlist.videos.includes(video.id));

                if (availableVideos.length === 0) {
                    showToast(currentLanguage === 'it' ? 'Tutti i video sono già nella playlist!' : 'All videos are already in the playlist!');
                    return;
                }

                let selectedVideosForAdd = new Set();
                // Ottieni categorie uniche e imposta la prima come attiva
                const categories = [...new Set(availableVideos.map(v => v.category))].filter(Boolean);
                let activeCategory = categories.length > 0 ? categories[0] : null;
                let searchQuery = '';

                const getFilteredVideos = () => {
                    let filtered = availableVideos;

                    // Filtra per categoria
                    if (activeCategory) {
                        filtered = filtered.filter(video => video.category === activeCategory);
                    }

                    // Filtra per ricerca
                    if (searchQuery) {
                        const query = searchQuery.toLowerCase();
                        filtered = filtered.filter(video =>
                            video.title.toLowerCase().includes(query)
                        );
                    }

                    return filtered;
                };

                const renderVideosList = () => {
                    const filteredVideos = getFilteredVideos();
                    const videosContainer = document.getElementById('add-videos-grid');
                    if (!videosContainer) return;

                    if (filteredVideos.length === 0) {
                        videosContainer.innerHTML = `<div id="empty-state" style="grid-column: 1 / -1;">${currentLanguage === 'it' ? 'Nessun video trovato' : 'No videos found'}</div>`;
                        return;
                    }

                    videosContainer.innerHTML = filteredVideos.map(video => {
                        const videoIdYT = getYouTubeVideoId(video.youtubeUrl);
                        const thumbnailUrl = videoIdYT ? `https://img.youtube.com/vi/${videoIdYT}/mqdefault.jpg` : '';
                        const isSelected = selectedVideosForAdd.has(video.id);

                        return `
                            <div class="video-card ${isSelected ? 'selected' : ''}" data-action="toggle-video-for-add" data-video-id="${escapeHTML(video.id)}" style="cursor: pointer; position: relative; transition: all 0.2s; display: flex; flex-direction: column; padding: 0; margin: 0; background: none; gap: 0; ${isSelected ? 'outline: 3px solid var(--Koda-accent); outline-offset: -3px; border-radius: 8px;' : ''}">
                                <div class="selection-checkbox" style="position: absolute; top: 6px; left: 6px; z-index: 10; display: flex; width: 28px; height: 28px; background: ${isSelected ? 'var(--Koda-accent)' : 'rgba(0,0,0,0.7)'}; border: 2px solid ${isSelected ? 'var(--Koda-accent)' : 'rgba(255,255,255,0.9)'}; border-radius: 6px; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">
                                    ${isSelected ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="black" style="width: 18px; height: 18px;"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' : ''}
                                </div>
                                <img src="${thumbnailUrl}" class="video-thumbnail" alt="Thumbnail" style="width: 100%; height: auto; aspect-ratio: 16/9; border-radius: 8px; object-fit: cover;">
                                <div class="video-info" style="padding: 8px 0; flex-grow: 0;">
                                    <h4 style="font-size: 13px; font-weight: 600; margin: 0; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">${escapeHTML(video.title)} ${video.category ? getCategoryBadgeHTML(video.category) : ''}</h4>
                                </div>
                            </div>
                        `;
                    }).join('');
                };

                const updateConfirmButton = () => {
                    const confirmBtn = document.getElementById('confirm-add-videos-btn');
                    if (confirmBtn) {
                        confirmBtn.disabled = selectedVideosForAdd.size === 0;
                        confirmBtn.textContent = selectedVideosForAdd.size > 0
                            ? `${currentLanguage === 'it' ? 'Aggiungi' : 'Add'} (${selectedVideosForAdd.size})`
                            : (currentLanguage === 'it' ? 'Aggiungi' : 'Add');
                    }
                };

                const searchBarHTML = `
                    <style>
                        #search-videos-input:focus {
                            outline: none !important;
                            border: 2px solid var(--Koda-accent) !important;
                        }
                    </style>
                    <div style="padding: 12px 16px; border-bottom: 1px solid rgba(128, 128, 128, 0.2);">
                        <input type="text" id="search-videos-input" placeholder="${currentLanguage === 'it' ? 'Cerca video...' : 'Search videos...'}" style="width: 100%; padding: 12px 16px; border-radius: 8px; border: 2px solid var(--Koda-accent); background: var(--Koda-card); color: var(--Koda-text); font-size: 14px;">
                    </div>
                `;

                const filtersHTML = categories.length > 0 ? `
                    <div class="filter-pills" style="padding: 12px 16px; display: flex; gap: 8px; overflow-x: auto; border-bottom: 1px solid rgba(128, 128, 128, 0.2);">
                        ${categories.map((cat, index) => {
                    const catLabel = cat === 'tutorial' ? translations[currentLanguage].categoryTutorial :
                        cat === 'education' ? translations[currentLanguage].categoryEducation :
                            cat === 'development' ? translations[currentLanguage].categoryDevelopment :
                                cat === 'news' ? translations[currentLanguage].categoryNews : cat;
                    return `<button class="pill-btn ${index === 0 ? 'active' : ''}" data-category-filter="${cat}">${catLabel}</button>`;
                }).join('')}
                    </div>
                ` : '';

                const modalHTML = `
                    <div class="add-to-collection-modal visible" id="add-videos-modal" style="position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; background: var(--Koda-bg) !important; z-index: 10002 !important; display: flex !important; flex-direction: column !important; justify-content: flex-start !important; align-items: stretch !important;">
                        <div class="add-to-collection-content" style="max-width: 100% !important; width: 100% !important; height: 100% !important; border-radius: 0 !important; display: flex !important; flex-direction: column !important; padding: 0 !important; background: var(--Koda-bg) !important; max-height: 100% !important; overflow: hidden !important;">
                            <div class="add-to-collection-header" style="flex-shrink: 0; padding: 20px 16px; border-bottom: 1px solid rgba(128, 128, 128, 0.2); position: relative; margin-bottom: 0 !important;">
                                <button class="add-to-collection-close" data-action="close-add-videos-modal" style="position: absolute; top: 50%; left: 16px; transform: translateY(-50%); background: none; border: none; color: var(--Koda-text); font-size: 28px; cursor: pointer; padding: 0 !important; line-height: 1;">←</button>
                                <h3 class="add-to-collection-title" style="text-align: center; margin: 0; padding: 0 40px;">${currentLanguage === 'it' ? 'Aggiungi video a' : 'Add videos to'} "${escapeHTML(playlist.name)}"</h3>
                            </div>
                            ${searchBarHTML}
                            ${filtersHTML}
                            <div style="flex: 1; overflow-y: auto; padding: 16px;">
                                <div class="video-grid" id="add-videos-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px;"></div>
                            </div>
                            <div style="flex-shrink: 0; padding: 16px; border-top: 1px solid rgba(128, 128, 128, 0.2); background: var(--Koda-bg);">
                                <button id="confirm-add-videos-btn" class="button" style="width: 100%; background: var(--Koda-accent); color: #000; padding: 14px; font-size: 16px; font-weight: 600; border-radius: 24px;" disabled>
                                    ${currentLanguage === 'it' ? 'Aggiungi' : 'Add'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;

                el.modalContainer.insertAdjacentHTML('beforeend', modalHTML);
                renderVideosList();

                // Event listener per la ricerca
                const searchInput = document.getElementById('search-videos-input');
                if (searchInput) {
                    searchInput.addEventListener('input', (e) => {
                        searchQuery = e.target.value;
                        renderVideosList();
                    });
                }

                // Event delegation
                const modal = document.getElementById('add-videos-modal');
                modal.addEventListener('click', (e) => {
                    // Gestione filtri categoria
                    const categoryBtn = e.target.closest('[data-category-filter]');
                    if (categoryBtn) {
                        const category = categoryBtn.dataset.categoryFilter;
                        document.querySelectorAll('[data-category-filter]').forEach(btn => btn.classList.remove('active'));
                        categoryBtn.classList.add('active');
                        activeCategory = category;
                        renderVideosList();
                        return;
                    }

                    // Selezione video
                    const videoCard = e.target.closest('[data-action="toggle-video-for-add"]');
                    if (videoCard) {
                        const videoId = videoCard.dataset.videoId;
                        if (selectedVideosForAdd.has(videoId)) {
                            selectedVideosForAdd.delete(videoId);
                        } else {
                            selectedVideosForAdd.add(videoId);
                        }
                        renderVideosList();
                        updateConfirmButton();
                        return;
                    }

                    if (e.target.closest('[data-action="close-add-videos-modal"]')) {
                        modal.remove();
                        return;
                    }

                    if (e.target.closest('#confirm-add-videos-btn') && selectedVideosForAdd.size > 0) {
                        selectedVideosForAdd.forEach(videoId => {
                            if (!playlist.videos.includes(videoId)) {
                                playlist.videos.push(videoId);
                            }
                        });
                        if (!writeStoredJSON('video-playlists', playlists)) return;
                        showToast(currentLanguage === 'it'
                            ? `${selectedVideosForAdd.size} video aggiunti alla playlist!`
                            : `${selectedVideosForAdd.size} videos added to playlist!`);
                        modal.remove();
                        // Assicurati di mantenere lo stato della playlist attiva
                        activePlaylistId = playlistId;
                        renderPlaylistDetailPage(activePlaylistId);
                        // Aggiorna il FAB per mantenere il pulsante "Aggiungi Video"
                        updateCinemaFAB();
                    }
                });
            };

            const changePlaylistCover = async (playlistId) => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/jpeg,image/png,image/webp';
                input.onchange = async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;

                    try {
                        const imageData = await prepareImageForStorage(file);

                        // Mostra modale di conferma con preview
                        const modalHTML = `
                            <div class="playlist-modal visible" role="dialog" aria-modal="true" aria-label="${currentLanguage === 'it' ? 'Conferma copertina' : 'Confirm cover'}">
                                <div class="playlist-modal-content">
                                    <div class="playlist-modal-header">
                                        <h3 class="playlist-modal-title">${currentLanguage === 'it' ? 'Conferma copertina' : 'Confirm cover'}</h3>
                                        <button class="playlist-modal-close" data-action="close-playlist-modal" aria-label="${currentLanguage === 'it' ? 'Chiudi' : 'Close'}">×</button>
                                    </div>
                                    <div style="text-align: center; margin: 16px 0;">
                                        <img src="${safeImageSrc(imageData)}" alt="Preview" style="max-width: 100%; max-height: 300px; border-radius: 8px;">
                                    </div>
                                    <div style="display: flex; gap: 12px;">
                                        <button class="button" data-action="close-playlist-modal" style="flex: 1; background: var(--Koda-card-bg); color: var(--Koda-text);">
                                            ${currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                                        </button>
                                        <button class="button" data-action="confirm-playlist-cover" data-playlist-id="${escapeHTML(playlistId)}" data-image="${imageData}" style="flex: 1;">
                                            ${currentLanguage === 'it' ? 'Salva' : 'Save'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `;

                        document.body.insertAdjacentHTML('beforeend', modalHTML);
                    } catch (error) {
                        showFileLimitToast(currentLanguage === 'it');
                    }
                };
                input.click();
            };

            const confirmPlaylistCover = (playlistId, imageData) => {
                let playlists = readStoredJSON('video-playlists', []);
                const playlist = playlists.find(p => p.id === playlistId);

                if (playlist) {
                    playlist.coverImage = imageData;
                    if (!writeStoredJSON('video-playlists', playlists)) return;
                    showToast(currentLanguage === 'it' ? 'Copertina aggiornata' : 'Cover updated');
                    document.querySelectorAll('.playlist-modal').forEach(m => m.remove());
                    renderPlaylistDetailPage(playlistId);
                }
            };

            // Gestori eventi per le azioni delle playlist
            document.addEventListener('click', async (e) => {
                const action = e.target.dataset.action;

                if (action === 'close-playlist-modal') {
                    document.querySelectorAll('.playlist-modal').forEach(m => m.remove());
                }

                if (action === 'add-video-to-playlist') {
                    const playlistId = e.target.dataset.playlistId;
                    const videoId = e.target.dataset.videoId;
                    let playlists = readStoredJSON('video-playlists', []);
                    const playlist = playlists.find(p => p.id === playlistId);

                    if (playlist && !playlist.videos.includes(videoId)) {
                        // Mostra conferma prima di aggiungere
                        const confirmed = await showConfirmModal({
                            title: currentLanguage === 'it' ? 'Aggiungi a playlist?' : 'Add to playlist?',
                            message: currentLanguage === 'it' ? `Vuoi aggiungere questo video alla playlist "${playlist.name}"?` : `Do you want to add this video to the playlist "${playlist.name}"?`,
                            icon: 'playlistAdd',
                            confirmText: currentLanguage === 'it' ? 'Aggiungi' : 'Add',
                            cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                        });

                        if (confirmed) {
                            playlist.videos.push(videoId);
                            if (!writeStoredJSON('video-playlists', playlists)) return;
                            showToast(currentLanguage === 'it' ? 'Video aggiunto alla playlist' : 'Video added to playlist');
                            document.querySelectorAll('.playlist-modal').forEach(m => m.remove());
                            document.querySelectorAll('.video-options-menu').forEach(m => m.classList.remove('visible'));
                        }
                    } else if (playlist && playlist.videos.includes(videoId)) {
                        showToast(currentLanguage === 'it' ? 'Video già presente nella playlist' : 'Video already in playlist');
                    }
                }

                if (action === 'create-playlist-from-modal') {
                    const videoId = e.target.dataset.videoId;
                    document.querySelectorAll('.playlist-modal').forEach(m => m.remove());
                    openCreatePlaylistModal(videoId);
                }

                if (action === 'save-new-playlist') {
                    const nameInput = document.getElementById('new-playlist-name');
                    const name = nameInput ? nameInput.value.trim() : '';
                    const videoId = e.target.dataset.videoId;

                    if (!name) {
                        showToast(currentLanguage === 'it' ? 'Inserisci un nome per la playlist' : 'Enter a playlist name');
                        return;
                    }

                    let playlists = readStoredJSON('video-playlists', []);
                    const newPlaylist = {
                        id: 'playlist-' + Date.now(),
                        name: name,
                        videos: videoId ? [videoId] : []
                    };

                    playlists.push(newPlaylist);
                    if (!writeStoredJSON('video-playlists', playlists)) return;
                    showToast(currentLanguage === 'it' ? 'Playlist creata' : 'Playlist created');
                    document.querySelectorAll('.playlist-modal').forEach(m => m.remove());

                    // Aggiorna la vista se siamo nella pagina Cinema
                    if (currentView === 'cinema') {
                        const activeNavBtn = document.querySelector('.cinema-nav-btn.active');
                        if (activeNavBtn && activeNavBtn.dataset.tab === 'playlists') {
                            handleCinemaTabChange('playlists');
                        }
                    }
                }

                // Gestori rimossi - ora gestiti tramite data-action nel nuovo sistema
            });

            // Chiudi menu opzioni quando si clicca fuori
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.video-options-btn') && !e.target.closest('.video-options-menu')) {
                    document.querySelectorAll('.video-options-menu').forEach(m => m.classList.remove('visible'));
                }

                // Gestione click su checkbox playlist
                if (e.target.classList.contains('select-checkbox')) {
                    const playlistItem = e.target.closest('.playlist-item');
                    if (playlistItem && playlistItem.classList.contains('multi-select-mode')) {
                        e.stopPropagation();
                        playlistItem.classList.toggle('selected');

                        // Mostra/nascondi pulsante elimina
                        const selectedCount = document.querySelectorAll('.playlist-item.selected').length;
                        const deleteBtn = document.getElementById('playlist-delete-selected-btn');
                        if (deleteBtn) {
                            deleteBtn.style.display = selectedCount > 0 ? 'inline-block' : 'none';
                        }
                    }
                }

                // Previeni apertura playlist quando si è in modalità selezione o si clicca sui pulsanti
                if (e.target.closest('.playlist-item')?.classList.contains('multi-select-mode') &&
                    !e.target.classList.contains('select-checkbox') &&
                    !e.target.closest('[data-action="edit-playlist"]') &&
                    !e.target.closest('[data-action="delete-single-playlist"]')) {
                    const playlistItem = e.target.closest('.playlist-item');
                    if (playlistItem) {
                        e.stopPropagation();
                        playlistItem.classList.toggle('selected');

                        const selectedCount = document.querySelectorAll('.playlist-item.selected').length;
                        const deleteBtn = document.getElementById('playlist-delete-selected-btn');
                        if (deleteBtn) {
                            deleteBtn.style.display = selectedCount > 0 ? 'inline-block' : 'none';
                        }
                    }
                }

                // Previeni apertura playlist quando si clicca sui pulsanti modifica/elimina
                if (e.target.closest('[data-action="edit-playlist"]') ||
                    e.target.closest('[data-action="delete-single-playlist"]')) {
                    e.stopPropagation();
                }
            });

            // --- INITIALIZATION LOGIC ---

            // NUOVO: Funzione per il modale di registrazione obbligatorio al primo avvio (Stile Koda)
            // --- ONBOARDING INTERATTIVO (COACH MARKS) ---
            const showOnboarding = () => {
                if (document.getElementById('koda-onboarding-overlay')) return;

                // Gli step vengono ricostruiti dinamicamente così da riflettere
                // la lingua scelta nel primo passo del tutorial.
                const getSteps = () => {
                    const isIT = currentLanguage === 'it';
                    return [
                        {
                            lang: true,
                            target: null,
                            icon: 'globe',
                            title: isIT ? 'Scegli la lingua' : 'Choose your language',
                            text: isIT
                                ? 'Seleziona la lingua dell\'app. Potrai cambiarla quando vuoi dalle impostazioni.'
                                : 'Pick the app language. You can change it anytime in settings.'
                        },
                        {
                            target: null,
                            icon: 'wave',
                            title: isIT ? 'Benvenuto su Koda' : 'Welcome to Koda',
                            text: isIT
                                ? 'Scopri, confronta e salva i migliori strumenti AI. Ti mostriamo tutte le sezioni in pochi secondi.'
                                : 'Discover, compare and save the best AI tools. Here is a quick tour of every section.'
                        },
                        {
                            target: '#bottom-nav .nav-btn[data-page="home"]',
                            title: isIT ? 'Home' : 'Home',
                            text: isIT
                                ? 'La schermata iniziale. Tocca la barra al centro quando vuoi rivedere questo tour.'
                                : 'Your starting screen. Tap the bar in the middle whenever you want to see this tour again.'
                        },
                        {
                            target: '#bottom-nav .nav-btn[data-page="top-ai"]',
                            title: isIT ? 'Top AI · Classifiche' : 'Top AI · Rankings',
                            text: isIT
                                ? 'Le classifiche dei migliori strumenti AI, aggiornate e divise per categoria.'
                                : 'Rankings of the best AI tools, updated and split by category.'
                        },
                        {
                            target: '#bottom-nav .nav-btn[data-page="explore"]',
                            title: isIT ? 'Cerca strumenti' : 'Search tools',
                            text: isIT
                                ? 'Esplora il catalogo per categoria e prezzo, oppure cerca direttamente lo strumento che ti serve.'
                                : 'Browse the catalog by category and price, or search directly for the tool you need.'
                        },
                        {
                            target: '#bottom-nav .nav-btn[data-page="favorites"]',
                            title: isIT ? 'La tua libreria' : 'Your library',
                            text: isIT
                                ? 'Salva i tuoi strumenti preferiti e organizzali in collezioni personali.'
                                : 'Save your favorite tools and organize them into personal collections.'
                        },
                        {
                            target: '#bottom-nav .nav-btn[data-page="apps"]',
                            title: isIT ? 'Apps' : 'Apps',
                            text: isIT
                                ? 'Un telefono nel telefono: app pronte da usare, come il convertitore di documenti in Markdown.'
                                : 'A phone inside your phone: ready-to-use apps, like the document-to-Markdown converter.'
                        },
                        {
                            target: '.koda-settings-gear',
                            icon: 'automation',
                            title: isIT ? 'Impostazioni' : 'Settings',
                            text: isIT
                                ? 'Dall\'ingranaggio cambi profilo, lingua, tema, app predefinita, aspetto e barra di navigazione.'
                                : 'From the gear you can change profile, language, theme, default app, appearance and navigation bar.'
                        },
                        {
                            target: '#video-catalog-btn',
                            icon: 'clapperboard',
                            title: isIT ? 'Cinema' : 'Cinema',
                            text: isIT
                                ? 'Guarda video e contenuti formativi sull\'AI. Salva i tuoi preferiti e organizzali in playlist personali.'
                                : 'Watch videos and learning content about AI. Save your favorites and organize them into personal playlists.'
                        },

                    ];
                };

                let current = 0;
                let revealedEl = null; // elemento mostrato temporaneamente solo per un passo del tour

                // Ripristina lo stato di un elemento mostrato solo per un singolo passo
                const restoreRevealed = () => {
                    if (revealedEl) {
                        revealedEl.style.display = '';
                        revealedEl = null;
                    }
                };

                const overlay = document.createElement('div');
                overlay.id = 'koda-onboarding-overlay';
                overlay.innerHTML = `
                    <div class="koda-onboarding-highlight" id="onboarding-highlight"></div>
                    <div class="koda-onboarding-tooltip" id="onboarding-tooltip">
                        <h3 id="onboarding-title"></h3>
                        <p id="onboarding-text"></p>
                        <div class="koda-onboarding-lang" id="onboarding-lang" style="display:none;">
                            <button type="button" class="koda-onboarding-lang-btn" data-lang="it">Italiano</button>
                            <button type="button" class="koda-onboarding-lang-btn" data-lang="en">English</button>
                        </div>
                        <div class="koda-onboarding-footer">
                            <div class="koda-onboarding-dots" id="onboarding-dots"></div>
                            <div class="koda-onboarding-btns">
                                <button class="koda-onboarding-skip" id="onboarding-skip"></button>
                                <button class="koda-onboarding-next" id="onboarding-next"></button>
                            </div>
                        </div>
                    </div>
                `;
                document.body.appendChild(overlay);

                const highlightEl = overlay.querySelector('#onboarding-highlight');
                const tooltipEl = overlay.querySelector('#onboarding-tooltip');
                const titleEl = overlay.querySelector('#onboarding-title');
                const textEl = overlay.querySelector('#onboarding-text');
                const dotsEl = overlay.querySelector('#onboarding-dots');
                const langEl = overlay.querySelector('#onboarding-lang');
                const nextBtn = overlay.querySelector('#onboarding-next');
                const skipBtn = overlay.querySelector('#onboarding-skip');

                dotsEl.innerHTML = getSteps().map(() => '<span></span>').join('');

                const finishOnboarding = () => {
                    restoreRevealed();
                    window.removeEventListener('resize', renderStep);
                    writeStoredValue('koda-onboarding-done', 'true');
                    overlay.style.transition = 'opacity 0.3s ease';
                    overlay.style.opacity = '0';
                    setTimeout(() => overlay.remove(), 300);
                };

                const renderStep = () => {
                    const steps = getSteps();
                    const isIT = currentLanguage === 'it';
                    const step = steps[current];
                    titleEl.innerHTML = step.icon
                        ? `${escapeHTML(step.title)} ${kodaIcon(step.icon, 20)}`
                        : escapeHTML(step.title);
                    textEl.textContent = step.text;
                    skipBtn.textContent = isIT ? 'Salta' : 'Skip';
                    nextBtn.textContent = current === steps.length - 1
                        ? (isIT ? 'Inizia' : 'Get started')
                        : (isIT ? 'Avanti' : 'Next');

                    // Mostra i pulsanti lingua solo nello step dedicato
                    langEl.style.display = step.lang ? 'flex' : 'none';
                    langEl.querySelectorAll('.koda-onboarding-lang-btn').forEach(b => {
                        b.classList.toggle('active', b.dataset.lang === currentLanguage);
                    });

                    dotsEl.querySelectorAll('span').forEach((d, i) => d.classList.toggle('active', i === current));

                    // Ripristina un eventuale elemento mostrato nel passo precedente
                    restoreRevealed();

                    // Alcuni passi (es. "Aggiungi app") puntano a un elemento normalmente
                    // nascosto nella Home: lo mostriamo temporaneamente per poterlo evidenziare.
                    if (step.target && step.reveal) {
                        const revEl = document.querySelector(step.target);
                        if (revEl && (revEl.offsetWidth === 0 || revEl.offsetHeight === 0)) {
                            revEl.style.display = 'flex';
                            revealedEl = revEl;
                        }
                    }

                    const targetEl = step.target ? document.querySelector(step.target) : null;
                    const rect = targetEl ? targetEl.getBoundingClientRect() : null;
                    // Considera valido il target solo se realmente visibile: evita il riquadro
                    // vuoto nell'angolo in alto a sinistra quando l'elemento è nascosto.
                    const targetVisible = rect && rect.width > 0 && rect.height > 0;
                    if (targetEl && targetVisible) {
                        const pad = 8;
                        highlightEl.classList.remove('no-target');
                        highlightEl.style.width = (rect.width + pad * 2) + 'px';
                        highlightEl.style.height = (rect.height + pad * 2) + 'px';
                        highlightEl.style.top = (rect.top - pad) + 'px';
                        highlightEl.style.left = (rect.left - pad) + 'px';

                        tooltipEl.style.left = '50%';
                        tooltipEl.style.transform = 'translateX(-50%)';
                        // Se il target è nella metà alta dello schermo, mostra il tooltip sotto; altrimenti sopra
                        if (rect.top < window.innerHeight / 2) {
                            tooltipEl.style.top = (rect.bottom + 16) + 'px';
                            tooltipEl.style.bottom = 'auto';
                        } else {
                            tooltipEl.style.bottom = (window.innerHeight - rect.top + 16) + 'px';
                            tooltipEl.style.top = 'auto';
                        }
                    } else {
                        highlightEl.classList.add('no-target');
                        tooltipEl.style.left = '50%';
                        tooltipEl.style.bottom = 'auto';
                        tooltipEl.style.top = '50%';
                        tooltipEl.style.transform = 'translate(-50%, -50%)';
                    }
                };

                // Selezione della lingua dal tutorial
                langEl.querySelectorAll('.koda-onboarding-lang-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        if (window.triggerHaptic) window.triggerHaptic('light');
                        const lang = btn.dataset.lang;
                        if (lang !== currentLanguage) {
                            currentLanguage = lang;
                            writeStoredValue('koda-lang', currentLanguage);
                            applyTranslations(currentLanguage);
                            window.dispatchEvent(new Event('languageChanged'));
                            try { renderView(); } catch (e) { /* noop */ }
                        }
                        renderStep();
                    });
                });

                nextBtn.addEventListener('click', () => {
                    if (window.triggerHaptic) window.triggerHaptic('light');
                    if (current < getSteps().length - 1) {
                        current++;
                        renderStep();
                    } else {
                        finishOnboarding();
                    }
                });
                skipBtn.addEventListener('click', finishOnboarding);
                window.addEventListener('resize', renderStep);

                renderStep();
            };

            // Il tour parte solo quando non c'è più nulla davanti all'app: registrazione,
            // messaggio privacy (e l'eventuale informativa aperta da lì) e altre finestre.
            const isBlockingOverlayOpen = () => Boolean(
                document.getElementById('first-launch-modal')
                || document.querySelector('#privacy-reminder-modal.visible, #privacy-modal.visible')
                || document.getElementById('modal-container')?.children.length
                || document.getElementById('local-ai-consent-modal')
            );
            const waitForFreeScreen = () => new Promise(resolve => {
                const check = () => (isBlockingOverlayOpen() ? setTimeout(check, 300) : resolve());
                check();
            });

            // Mostra l'onboarding solo al primo avvio (dopo registrazione e condizioni)
            let onboardingScheduled = false;
            const maybeShowOnboarding = async () => {
                if (onboardingScheduled || readStoredValue('koda-onboarding-done', null, value => value === 'true')) return;
                onboardingScheduled = true;
                try {
                    if (typeof window.kodaWaitForPrivacy === 'function') await window.kodaWaitForPrivacy();
                    await waitForFreeScreen();
                    // Attendi che la vista sia renderizzata e la nav sia visibile
                    await new Promise(resolve => setTimeout(resolve, 400));
                    await waitForFreeScreen();
                    showOnboarding();
                } finally {
                    onboardingScheduled = false;
                }
            };

            const showFirstLaunchRegistration = () => {
                const modalHTML = `
                <div id="first-launch-modal" class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 99999; align-items: center; overflow: hidden; padding: 24px 20px; position: fixed;">
                    <!-- Glow verde decorativo in alto -->
                    <div style="position: absolute; top: 0; left: 0; right: 0; height: 360px; background: radial-gradient(ellipse 80% 60% at 50% 0%, color-mix(in srgb, var(--Koda-accent) 22%, transparent), transparent 72%); pointer-events: none; z-index: 0;"></div>

                    <!-- Toggle lingua compatto in alto a destra -->
                    <div style="position: absolute; top: 18px; right: 18px; display: flex; background: var(--Koda-card); border-radius: 500px; padding: 3px; gap: 2px; z-index: 2; box-shadow: 0 2px 8px rgba(0,0,0,0.25);">
                        <button type="button" class="welcome-lang-btn" data-lang="it" style="border: none; cursor: pointer; padding: 6px 13px; border-radius: 500px; font-size: 12px; font-weight: 800; font-family: var(--font-family); background: ${currentLanguage === 'it' ? 'var(--Koda-accent)' : 'transparent'}; color: ${currentLanguage === 'it' ? '#000' : 'var(--Koda-text-secondary)'}; transition: all 0.2s ease;">IT</button>
                        <button type="button" class="welcome-lang-btn" data-lang="en" style="border: none; cursor: pointer; padding: 6px 13px; border-radius: 500px; font-size: 12px; font-weight: 800; font-family: var(--font-family); background: ${currentLanguage === 'en' ? 'var(--Koda-accent)' : 'transparent'}; color: ${currentLanguage === 'en' ? '#000' : 'var(--Koda-text-secondary)'}; transition: all 0.2s ease;">EN</button>
                    </div>

                    <div style="width: 100%; max-width: 350px; margin: auto; display: flex; flex-direction: column; align-items: center; position: relative; z-index: 1;">

                        <!-- Wordmark -->
                        <span style="font-size: 13px; font-weight: 800; letter-spacing: 5px; color: var(--Koda-accent); text-transform: uppercase; margin-bottom: 14px;">Koda</span>

                        <!-- Titolo -->
                        <h1 style="font-size: clamp(28px, 8vw, 36px); font-weight: 900; letter-spacing: -1px; text-align: center; line-height: 1.15; margin-bottom: 12px; color: var(--Koda-text);">
                            ${currentLanguage === 'it' ? 'Crea il tuo profilo' : 'Create your profile'}
                        </h1>

                        <!-- Tagline -->
                        <p style="font-size: 15px; color: var(--Koda-text-secondary); text-align: center; line-height: 1.5; max-width: 280px; margin-bottom: 34px;">
                            ${currentLanguage === 'it' ? 'Scopri, confronta e salva i migliori strumenti di intelligenza artificiale.' : 'Discover, compare and save the best AI tools.'}
                        </p>

                        <!-- Avatar caricabile -->
                        <div style="margin-bottom: 28px; text-align: center;">
                            <div style="position: relative; width: 96px; height: 96px; cursor: pointer; transition: transform 0.2s ease; margin: 0 auto;" id="welcome-avatar-container" onclick="document.getElementById('welcome-avatar-upload').click()">
                                <img id="welcome-avatar-preview" src="${currentTheme === 'light' ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png' : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png'}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 1px solid #727272;">
                                <input type="file" id="welcome-avatar-upload" accept="image/jpeg,image/png,image/webp" style="display: none;">
                                <div style="position: absolute; right: 0; bottom: 0; width: 30px; height: 30px; background: var(--Koda-accent); border: 2px solid var(--Koda-bg); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#000"><path d="M4 4h3l2-2h6l2 2h3c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zm8 3c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zm0 8c-1.65 0-3-1.35-3-3s1.35-3 3-3 3 1.35 3 3-1.35 3-3 3z"/></svg>
                                </div>
                            </div>
                        </div>

                        <!-- Input nome -->
                        <div style="width: 100%; margin-bottom: 20px;">
                            <input type="text" id="welcome-nickname" maxlength="40" placeholder="${currentLanguage === 'it' ? 'Nome utente' : 'Username'}" style="width: 100%; padding: 15px 16px; font-size: 16px; text-align: center; background-color: transparent; border: 1px solid var(--Koda-text-secondary); border-radius: 500px; color: var(--Koda-text); font-family: var(--font-family); outline: none; transition: border-color 0.2s ease;">
                            <style>
                                #welcome-nickname:focus { border-color: var(--Koda-accent); }
                                #welcome-avatar-container:active { transform: scale(0.96); }
                                .welcome-lang-btn:active { transform: scale(0.94); }
                            </style>
                        </div>

                        <!-- Bottone principale -->
                        <button id="welcome-start-btn" style="width: 100%; padding: 15px; border-radius: 500px; background-color: var(--Koda-accent); color: #000; font-size: 16px; font-weight: 700; border: none; cursor: pointer; transition: transform 0.2s ease, background-color 0.2s ease;" onmouseover="this.style.backgroundColor='#1ed760';" onmouseout="this.style.backgroundColor='var(--Koda-accent)';">
                            ${currentLanguage === 'it' ? 'Avanti' : 'Next'}
                        </button>

                        <!-- Continua come ospite (link discreto) -->
                        <button id="welcome-skip-btn" style="margin-top: 18px; background: none; border: none; color: var(--Koda-text-secondary); font-size: 14px; font-weight: 600; cursor: pointer; text-decoration: underline; font-family: var(--font-family);">
                            ${currentLanguage === 'it' ? 'Continua come ospite' : 'Continue as guest'}
                        </button>
                    </div>
                </div>`;

                document.body.insertAdjacentHTML('beforeend', modalHTML);

                // Gestione selezione lingua: cambia lingua e ricostruisce la schermata
                document.querySelectorAll('#first-launch-modal .welcome-lang-btn').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const lang = btn.dataset.lang;
                        if (lang === currentLanguage) return;
                        if (window.triggerHaptic) window.triggerHaptic('light');
                        // Preserva i dati già inseriti dall'utente
                        const prevNick = document.getElementById('welcome-nickname').value;
                        const prevAvatar = document.getElementById('welcome-avatar-preview').src;
                        currentLanguage = lang;
                        writeStoredValue('koda-lang', currentLanguage);
                        applyTranslations(currentLanguage);
                        window.dispatchEvent(new Event('languageChanged'));
                        // Ricostruisce la schermata nella nuova lingua
                        document.getElementById('first-launch-modal').remove();
                        showFirstLaunchRegistration();
                        // Ripristina i dati inseriti
                        const newNick = document.getElementById('welcome-nickname');
                        if (newNick && prevNick) newNick.value = prevNick;
                        if (prevAvatar && prevAvatar.startsWith('data:image')) {
                            document.getElementById('welcome-avatar-preview').src = prevAvatar;
                        }
                    });
                });

                // Gestione upload foto
                document.getElementById('welcome-avatar-upload').addEventListener('change', async (event) => {
                    const file = event.target.files[0];
                    if (file) {
                        try {
                            document.getElementById('welcome-avatar-preview').src = await prepareImageForStorage(file, 512);
                        } catch (error) {
                            event.target.value = '';
                            showFileLimitToast(currentLanguage === 'it');
                        }
                    }
                });

                // Gestione salvataggio e avvio
                document.getElementById('welcome-start-btn').addEventListener('click', () => {
                    const nickname = document.getElementById('welcome-nickname').value.trim();
                    const avatarSrc = document.getElementById('welcome-avatar-preview').src;

                    if (!nickname) {
                        showToast(currentLanguage === 'it' ? 'Per favore, inserisci un nome!' : 'Please enter a name!');
                        return;
                    }

                    // Salva in local storage
                    writeStoredValue('guest-nickname', nickname);
                    if (avatarSrc.startsWith('data:image')) {
                        writeStoredValue('guest-avatar', avatarSrc);
                    }
                    writeStoredValue('koda-guest-registered', 'true');

                    // Aggiorna l'utente corrente
                    currentUser.nickname = nickname;
                    currentUser.name = nickname;

                    // Chiudi modale e ricarica vista
                    document.getElementById('first-launch-modal').remove();
                    renderView();
                    maybeShowOnboarding();
                });

                // Gestione "Continua come Anonimo"
                document.getElementById('welcome-skip-btn').addEventListener('click', () => {
                    writeStoredValue('guest-nickname', 'Ospite');
                    writeStoredValue('koda-guest-registered', 'true');

                    currentUser.nickname = 'Ospite';
                    currentUser.name = 'Ospite';

                    document.getElementById('first-launch-modal').remove();
                    renderView();
                    maybeShowOnboarding();
                });
            };

            const initializeAppForGuest = () => {
                // Initialize currentUser with default empty state and load data from localStorage
                const guestFavorites = readStoredJSON('guest-favorites', []);
                const guestUserTools = readStoredJSON('guest-userTools', []);
                const localNickname = readStoredValue('guest-nickname', 'Ospite', value => value.length > 0 && value.length <= 40);
                currentUser = { uid: null, role: (kodaAdmin && kodaAdmin.isAdmin()) ? 'admin' : 'guest', name: localNickname, nickname: localNickname, favorites: guestFavorites, isPrivileged: false, userTools: guestUserTools, userFeaturedTools: [], userFeaturedReplacements: {}, aiSuggestions: [] };

                loadConversations();
                el.appContainer.style.display = 'flex';
                el.authOverlay.style.display = 'none';
                el.authOverlay.innerHTML = '';

                if (!window.history.state) {
                    history.replaceState({ page: currentView }, '', `#${currentView}`);
                }

                // Verifica se è il primo avvio
                const isRegistered = readStoredValue('koda-guest-registered', null, value => value === 'true');
                if (!isRegistered) {
                    showFirstLaunchRegistration();
                }

                renderView();

                // Utente già registrato ma che non ha ancora visto l'onboarding
                if (isRegistered) {
                    maybeShowOnboarding();
                }

                // Social leggero: gestisci eventuali deep link (?tool / ?c)
                handleDeepLinks();
            };

            // Apply theme on initial load
            document.body.classList.toggle('light-mode', currentTheme === 'light');

            // NUOVA FUNZIONE PER APRIRE IL MODALE DI CONFERMA
            const openConfirmDeleteAllModal = () => {
                const t = translations[currentLanguage];
                const modalHTML = `
                <div id="confirm-delete-modal" class="modal-overlay visible">
                    <div class="modal-content" style="text-align: left; max-width: 400px;">
                        <h2 style="font-size: 20px; margin-bottom: 16px;">${t.deleteAll}</h2>
                        <p style="color: var(--Koda-text-secondary); line-height: 1.5; margin-bottom: 24px;">${t.confirmDeleteAll}</p>
                        <div style="display: flex; gap: 12px; justify-content: flex-end;">
                            <button class="pill-btn" data-action="close-modal">${t.cancel || 'Annulla'}</button>
                            <button class="button" data-action="confirm-delete-all-chats" style="background-color: #ff4444; color: white;">${t.deleteAll}</button>
                        </div>
                    </div>
                </div>
            `;
                el.modalContainer.innerHTML = modalHTML;
            };

            // NUOVO: Sistema completo di gestione della cronologia del browser
            window.addEventListener('popstate', (event) => {
                if (ignoreNextPopstate) {
                    ignoreNextPopstate = false;
                    return;
                }

                // 1. Gestisci il side menu
                const sideMenu = document.getElementById('side-menu');
                const sideMenuOverlay = document.getElementById('side-menu-overlay');
                if (sideMenu && sideMenu.classList.contains('visible')) {
                    toggleSideMenu(false);
                    return;
                }             

                // 2. Gestisci i modali custom (review-modal, confirm-modal, etc.)
                const customModals = document.querySelectorAll('.review-modal.visible, .confirm-modal.visible, .privacy-modal.visible, .privacy-reminder-modal.visible, .playlist-modal.visible, .category-modal.visible, .add-to-collection-modal.visible, .news-detail-modal.visible');
                if (customModals.length > 0) {
                    customModals.forEach(modal => {
                        modal.classList.remove('visible');
                        setTimeout(() => modal.remove(), 300);
                    });
                    return;
                }

                // 2a. Gestisci la navigazione avanti/indietro dentro la Console Admin
                if (kodaAdmin && kodaAdmin.handlePopState(event.state)) {
                    return;
                }

                // 2b. Gestisci la navigazione avanti/indietro dentro le Impostazioni
                if (event.state && event.state.modal === 'settings') {
                    window.openSettingsModal(event.state.section || '', false);
                    return;
                }
                if (event.state && event.state.modal === 'appearance') {
                    openAppearanceModal(false);
                    return;
                }
                if (event.state && event.state.modal === 'menu-customization') {
                    openMenuCustomizationModal(false);
                    return;
                }
                if (event.state && event.state.modal === 'cinema-policy') {
                    openCinemaPolicyModal(false);
                    return;
                }

                // 3. Gestisci i modali standard (modal-overlay)
                const modalOverlay = document.querySelector('.modal-overlay.visible');
                if (modalOverlay) {
                    el.modalContainer.innerHTML = '';
                    return;
                }

                // 4. Gestisci il dropdown del profilo utente
                const userProfileDropdown = document.querySelector('.user-profile-dropdown.visible');
                if (userProfileDropdown) {
                    closeUserProfileDropdown();
                    return;
                }

                // 5. Gestisci il ritorno dalla modalità cinema
                const cinemaNav = document.querySelector('.cinema-bottom-nav');
                if (cinemaNav && (!event.state || event.state.page !== 'cinema')) {
                    cinemaNav.remove();
                    document.getElementById('cinema-fab-btn')?.remove();
                }

                // 6. Gestisci il ripristino dei filtri
                if (event.state && event.state.exploreFilter) {
                    exploreFilter = event.state.exploreFilter;
                    renderView();
                    return;
                }

                if (event.state && event.state.rankingFilter) {
                    rankingFilter = event.state.rankingFilter;
                    renderView();
                    return;
                }

                if (event.state && event.state.activeFilter) {
                    activeFilter = event.state.activeFilter;
                    renderView();
                    return;
                }

                // 7. Gestisci il ripristino di un modale di dettaglio AI
                if (event.state && event.state.modal === 'detail' && event.state.toolId) {
                    window.openDetailModal(event.state.toolId, false);
                    return;
                }

                // 8. Gestisci il ripristino della pagina video-detail
                if (event.state && event.state.page === 'video-detail' && event.state.videoId) {
                    window.currentVideoId = event.state.videoId;
                    currentView = 'video-detail';
                    renderView();
                    return;
                }


                // 10. Gestisci il cambio di pagina
                if (event.state && event.state.page) {
                    currentView = event.state.page;

                    // Reset activeCollectionId e activePlaylistId quando si cambia vista
                    if (currentView !== 'favorites') {
                        activeCollectionId = null;
                        selectionMode = false;
                        selectedTools.clear();
                    }
                    if (currentView !== 'cinema') {
                        activePlaylistId = null;
                        playlistSelectionMode = false;
                        selectedPlaylistVideos.clear();
                        // Rimuovi la bottom nav del cinema se esiste
                        const cinemaNav = document.querySelector('.cinema-bottom-nav');
                        if (cinemaNav) cinemaNav.remove();
                        document.getElementById('cinema-fab-btn')?.remove();
                        // Chiudi eventuali pagine di dettaglio playlist
                        document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                        // Chiudi eventuali modali aperti
                        document.querySelectorAll('.add-to-collection-modal').forEach(m => m.remove());
                    }

                    // Ripristina i filtri se presenti nello stato
                    if (event.state.exploreFilter !== undefined) {
                        exploreFilter = event.state.exploreFilter;
                    }
                    if (event.state.rankingFilter !== undefined) {
                        rankingFilter = event.state.rankingFilter;
                    }
                    if (event.state.activeFilter !== undefined) {
                        activeFilter = event.state.activeFilter;
                    }

                    renderView();

                    // Se lo stato include un tab del cinema, ripristinalo (senza aggiungere alla cronologia)
                    if (event.state.cinemaTab) {
                        setTimeout(() => {
                            handleCinemaTabChange(event.state.cinemaTab, false);
                        }, 100);
                    }
                } else {
                    // Se non viene trovato alcuno stato (es. caricamento iniziale), vai alla home
                    currentView = 'home';
                    exploreFilter = { type: null, value: null };
                    rankingFilter = 'All';
                    activeFilter = 'All';
                    renderView();
                }
            });

            // --- MAIN EVENT LISTENER ---
            document.body.addEventListener('click', async (e) => {
                const target = e.target;

                // 1. Handle navigation buttons FIRST
                const navBtn = target.closest('.nav-btn');
                if (navBtn && navBtn.dataset.page !== currentView) {
                    window.triggerHaptic('light'); // UI/UX: Haptic on tab change
                    const newView = navBtn.dataset.page;
                    currentView = newView;

                    // NUOVO: Reset dei badge di notifica
                    if (newView === 'explore') {
                        writeStoredValue('lastExploreVisit', Date.now());
                        updateExploreNotificationBadge();
                    }

                    // Reset activeCollectionId e activePlaylistId quando si cambia vista
                    if (newView !== 'favorites') {
                        activeCollectionId = null;
                        selectionMode = false;
                        selectedTools.clear();
                    }
                    if (newView !== 'cinema') {
                        activePlaylistId = null;
                        playlistSelectionMode = false;
                        selectedPlaylistVideos.clear();
                        // Rimuovi la bottom nav del cinema se esiste
                        const cinemaNav = document.querySelector('.cinema-bottom-nav');
                        if (cinemaNav) cinemaNav.remove();
                        document.getElementById('cinema-fab-btn')?.remove();
                        // Chiudi eventuali pagine di dettaglio playlist
                        document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                        // Chiudi eventuali modali aperti
                        document.querySelectorAll('.add-to-collection-modal').forEach(m => m.remove());
                    }

                    // --- INSERT THIS CODE ---
                    const state = { page: newView };
                    const title = ''; // Title is ignored by most browsers
                    const url = `#${newView}`; // Update the URL with a hash
                    history.pushState(state, title, url);
                    // --- END OF INSERTION ---

                    // Reset filters when changing main pages
                    activeFilter = 'All'; exploreFilter = { type: null, value: null }; rankingFilter = 'All'; // Reset all filters
                    renderView();
                    el.mainContent.scrollTop = 0; // Scroll to top on page change
                    e.preventDefault(); // Prevent default link behavior
                    return; // Stop processing
                }




                // 3. Handle elements with data-action (excluding the K button which is handled above)
                const actionTarget = target.closest('[data-action]');
                if (actionTarget && actionTarget.id !== 'privileged-unlock-btn') { // Explicitly exclude K button
                    const action = actionTarget.dataset.action;

                    switch (action) {
                        // AZIONI CATALOGO VIDEO (UTENTE) - Ora naviga alla pagina cinema
                        case 'open-video-catalog':
                            // Azzera il badge quando si apre il Cinema
                            writeStoredValue('lastCinemaVisit', Date.now());
                            updateCinemaNotificationBadge();

                            // Reset dello stato della playlist quando si entra nel cinema
                            activePlaylistId = null;
                            playlistSelectionMode = false;
                            selectedPlaylistVideos.clear();

                            // Chiudi eventuali pagine di dettaglio playlist
                            document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());

                            // Chiudi eventuali modali aperti
                            document.querySelectorAll('.add-to-collection-modal').forEach(m => m.remove());

                            currentView = 'cinema';
                            history.pushState({ page: 'cinema' }, '', '#cinema');
                            renderView();
                            el.mainContent.scrollTop = 0;
                            break;
                        // NUOVO: Esci dal cinema e torna alla home
                        case 'exit-cinema':
                            // Rimuovi la bottom nav del Cinema
                            const cinemaNav = document.querySelector('.cinema-bottom-nav');
                            if (cinemaNav) cinemaNav.remove();
                            document.getElementById('cinema-fab-btn')?.remove();

                            currentView = 'home';
                            history.pushState({ page: 'home' }, '', '#home');
                            renderView();
                            el.mainContent.scrollTop = 0;
                            break;
                        // NUOVO: Torna al cinema dalla pagina video-detail
                        case 'back-to-cinema':
                            // LOGICA MINI PLAYER: Prima di uscire, attiviamo il PiP se stiamo guardando un video
                            if (currentView === 'video-detail' && window.currentVideoId) {
                                const video = youtubeVideosData.find(v => v.id === window.currentVideoId);
                                if (video) {
                                    const videoIdFromUrl = getYouTubeVideoId(video.youtubeUrl);
                                    if (videoIdFromUrl) window.activateMiniPlayer(videoIdFromUrl, window.currentVideoId);
                                }
                            }

                            // Reset dello stato della playlist
                            activePlaylistId = null;
                            playlistSelectionMode = false;
                            selectedPlaylistVideos.clear();
                            document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                            document.querySelectorAll('.add-to-collection-modal').forEach(m => m.remove());

                            currentView = 'cinema';
                            history.pushState({ page: 'cinema' }, '', '#cinema');
                            renderView();
                            el.mainContent.scrollTop = 0;
                            break;
                        // NUOVO: Toggle preferito dalla pagina video-detail
                        case 'toggle-video-favorite':
                            const videoIdToToggle = actionTarget.dataset.videoId;
                            if (videoIdToToggle) {
                                const videoFavorites = readStoredJSON('video-favorites', []);
                                const index = videoFavorites.indexOf(videoIdToToggle);
                                if (index > -1) {
                                    videoFavorites.splice(index, 1);
                                    showToast(currentLanguage === 'it' ? 'Rimosso dai preferiti' : 'Removed from favorites');
                                } else {
                                    videoFavorites.push(videoIdToToggle);
                                    showToast(currentLanguage === 'it' ? 'Aggiunto ai preferiti' : 'Added to favorites');
                                }
                                if (!writeStoredJSON('video-favorites', videoFavorites)) return;
                                // Aggiorna la vista
                                renderView();
                            }
                            break;
                        // FIX: Apertura dinamica delle Policy dalle Impostazioni
                        case 'open-cinema-policy':
                            e.preventDefault();
                            // Non serve il timeout, chiamiamo direttamente la funzione che sovrascrive l'HTML
                            openCinemaPolicyModal();
                            break;
                        // NUOVO: Rivedi il tutorial dalle Impostazioni
                        case 'replay-tutorial':
                            e.preventDefault();
                            el.modalContainer.innerHTML = ''; // chiudi le impostazioni
                            // Torna alla Home per avere tutti i target del tour disponibili
                            if (currentView !== 'home') {
                                currentView = 'home';
                                if (window.history.state?.modal === 'settings') {
                                    history.replaceState({ page: 'home' }, '', '#home');
                                } else {
                                    history.pushState({ page: 'home' }, '', '#home');
                                }
                                renderView();
                            } else if (window.history.state?.modal === 'settings') {
                                ignoreNextPopstate = true;
                                setTimeout(() => { ignoreNextPopstate = false; }, 150);
                                history.back();
                            }
                            removeStoredValue('koda-onboarding-done');
                            setTimeout(() => showOnboarding(), 350);
                            break;
                        case 'open-general-privacy':
                            e.preventDefault();
                            window.showDynamicPrivacyModal();
                            break;
                        // NUOVO: Chiudi Policy
                        case 'close-cinema-policy':
                            const cinemaPolicy = document.getElementById('cinema-policy-modal');
                            if (cinemaPolicy) cinemaPolicy.remove();
                            break;
                        // NUOVO: Toggle selezione multipla playlist
                        case 'toggle-playlist-multi-select':
                            const playlistContainer = document.getElementById('playlist-list-container');
                            const playlistItems = playlistContainer.querySelectorAll('.playlist-item');
                            const isMultiSelectActive = playlistContainer.classList.contains('multi-select-mode');

                            if (isMultiSelectActive) {
                                // Disattiva selezione multipla
                                playlistContainer.classList.remove('multi-select-mode');
                                playlistItems.forEach(item => {
                                    item.classList.remove('multi-select-mode', 'selected');
                                });
                                document.getElementById('playlist-multi-select-btn').textContent = currentLanguage === 'it' ? 'Seleziona' : 'Select';
                                document.getElementById('playlist-delete-selected-btn').style.display = 'none';
                            } else {
                                // Attiva selezione multipla
                                playlistContainer.classList.add('multi-select-mode');
                                playlistItems.forEach(item => {
                                    item.classList.add('multi-select-mode');
                                });
                                document.getElementById('playlist-multi-select-btn').textContent = currentLanguage === 'it' ? 'Annulla' : 'Cancel';
                            }
                            break;
                        // NUOVO: Modifica playlist
                        case 'edit-playlist':
                            event.stopPropagation();
                            const editPlaylistId = actionTarget.dataset.playlistId;
                            openEditPlaylistModal(editPlaylistId);
                            break;
                        // NUOVO: Elimina playlist
                        case 'delete-playlist':
                            event.stopPropagation();
                            const delPlaylistId = actionTarget.dataset.playlistId;

                            const confirmDelete = await showConfirmModal({
                                title: currentLanguage === 'it' ? 'Elimina playlist' : 'Delete playlist',
                                message: currentLanguage === 'it' ? 'Sei sicuro di voler eliminare questa playlist?' : 'Are you sure you want to delete this playlist?',
                                icon: 'trash',
                                confirmText: currentLanguage === 'it' ? 'Elimina' : 'Delete',
                                cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                            });

                            if (confirmDelete) {
                                let playlists = readStoredJSON('video-playlists', []);
                                playlists = playlists.filter(p => p.id !== delPlaylistId);
                                if (!writeStoredJSON('video-playlists', playlists)) return;
                                showToast(currentLanguage === 'it' ? 'Playlist eliminata' : 'Playlist deleted');

                                // Se siamo nella pagina dettaglio, torna al catalogo
                                if (activePlaylistId === delPlaylistId) {
                                    document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                                    const videoCatalog = document.getElementById('video-catalog-modal');
                                    if (videoCatalog) videoCatalog.style.display = 'block';
                                    activePlaylistId = null;
                                    // Aggiorna il FAB per tornare a "Crea playlist"
                                    updateCinemaFAB();
                                }

                                // Aggiorna la vista
                                if (currentView === 'cinema') {
                                    handleCinemaTabChange('playlists');
                                }
                            }
                            break;
                        // NUOVO: Toggle menu opzioni playlist (clamped dentro la viewport)
                        case 'toggle-playlist-options':
                            event.stopPropagation();
                            const playlistIdForMenu = actionTarget.dataset.playlistId;
                            const playlistOptionsMenu = document.getElementById(`playlist-options-${playlistIdForMenu}`);
                            if (playlistOptionsMenu) {
                                const wasVisible = playlistOptionsMenu.classList.contains('visible');
                                document.querySelectorAll('.video-options-menu').forEach(m => m.classList.remove('visible'));
                                if (!wasVisible) {
                                    playlistOptionsMenu.classList.add('visible');
                                    const rect = actionTarget.getBoundingClientRect();
                                    const mw = playlistOptionsMenu.offsetWidth || 210;
                                    const mh = playlistOptionsMenu.offsetHeight || 190;
                                    const pad = 12;
                                    let left = rect.right - mw;
                                    if (left < pad) left = Math.max(pad, rect.left);
                                    if (left + mw > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - mw - pad);
                                    let top = rect.bottom + 6;
                                    if (top + mh > window.innerHeight - pad) top = Math.max(pad, rect.top - mh - 6);
                                    playlistOptionsMenu.style.position = 'fixed';
                                    playlistOptionsMenu.style.left = `${Math.round(left)}px`;
                                    playlistOptionsMenu.style.top = `${Math.round(top)}px`;
                                    playlistOptionsMenu.style.right = 'auto';
                                }
                            }
                            break;
                        // NUOVO: Elimina singola playlist
                        case 'delete-single-playlist':
                            event.stopPropagation();
                            const deletePlaylistId = actionTarget.dataset.playlistId;
                            let deletePlaylists = readStoredJSON('video-playlists', []);
                            const deletePlaylist = deletePlaylists.find(p => p.id === deletePlaylistId);

                            if (deletePlaylist) {
                                const confirmed = await showConfirmModal({
                                    title: currentLanguage === 'it' ? 'Elimina playlist?' : 'Delete playlist?',
                                    message: currentLanguage === 'it' ? `Sei sicuro di voler eliminare la playlist "${deletePlaylist.name}"?` : `Are you sure you want to delete the playlist "${deletePlaylist.name}"?`,
                                    icon: 'trash',
                                    confirmText: currentLanguage === 'it' ? 'Elimina' : 'Delete',
                                    cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                                });

                                if (confirmed) {
                                    deletePlaylists = deletePlaylists.filter(p => p.id !== deletePlaylistId);
                                    if (!writeStoredJSON('video-playlists', deletePlaylists)) return;
                                    showToast(currentLanguage === 'it' ? 'Playlist eliminata' : 'Playlist deleted');
                                    handleCinemaTabChange('playlists');
                                }
                            }
                            break;
                        // NUOVO: Elimina playlist selezionate
                        case 'delete-selected-playlists':
                            const selectedPlaylists = document.querySelectorAll('.playlist-item.selected');
                            if (selectedPlaylists.length === 0) {
                                showToast(currentLanguage === 'it' ? 'Nessuna playlist selezionata' : 'No playlists selected');
                                return;
                            }

                            const confirmed = await showConfirmModal({
                                title: currentLanguage === 'it' ? 'Elimina playlist?' : 'Delete playlists?',
                                message: currentLanguage === 'it' ? `Sei sicuro di voler eliminare ${selectedPlaylists.length} playlist?` : `Are you sure you want to delete ${selectedPlaylists.length} playlists?`,
                                icon: 'trash',
                                confirmText: currentLanguage === 'it' ? 'Elimina' : 'Delete',
                                cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                            });

                            if (confirmed) {
                                let playlists = readStoredJSON('video-playlists', []);
                                selectedPlaylists.forEach(item => {
                                    const playlistId = item.dataset.playlistId;
                                    playlists = playlists.filter(p => p.id !== playlistId);
                                });
                                if (!writeStoredJSON('video-playlists', playlists)) return;
                                showToast(currentLanguage === 'it' ? 'Playlist eliminate' : 'Playlists deleted');
                                handleCinemaTabChange('playlists');
                            }
                            break;
                        case 'open-video-detail':
                            event.stopPropagation();
                            window.triggerHaptic('light'); // UI/UX: Haptic
                            const detailVideoId = actionTarget.dataset.videoId;
                            if (detailVideoId) {
                                window.openVideoDetailModal(detailVideoId);
                            }
                            break;
                        case 'copy-related-prompt':
                            event.stopPropagation();
                            const relatedPrompt = actionTarget.dataset.prompt || '';
                            if (!relatedPrompt) break;
                            try {
                                if (navigator.clipboard?.writeText) {
                                    await navigator.clipboard.writeText(relatedPrompt);
                                } else {
                                    const promptTextarea = document.createElement('textarea');
                                    promptTextarea.value = relatedPrompt;
                                    promptTextarea.style.position = 'fixed';
                                    promptTextarea.style.opacity = '0';
                                    document.body.appendChild(promptTextarea);
                                    promptTextarea.select();
                                    document.execCommand('copy');
                                    promptTextarea.remove();
                                }
                                showToast(currentLanguage === 'it' ? 'Prompt copiato' : 'Prompt copied');
                            } catch (error) {
                                showToast(currentLanguage === 'it' ? 'Impossibile copiare il prompt' : 'Unable to copy prompt');
                            }
                            break;
                        case 'watch-youtube-video':
                            const url = actionTarget.dataset.url;
                            if (url) openExternalUrl(url);
                            break;
                        // MODIFICA 1: Cambio sezione nel catalogo video (vecchio modale - non più usato)
                        case 'switch-video-section':
                            const section = actionTarget.dataset.section;
                            document.querySelectorAll('.video-section').forEach(s => s.classList.remove('active'));
                            document.querySelectorAll('.video-catalog-nav-btn').forEach(b => b.classList.remove('active'));
                            document.getElementById(`video-section-${section}`).classList.add('active');
                            actionTarget.classList.add('active');
                            break;
                        // MODIFICA 3 & 4: Toggle preferito con conferma per rimozione
                        case 'toggle-favorite':
                            event.stopPropagation();
                            window.triggerHaptic('medium'); // UI/UX: Haptic on favorite click
                            const videoId = actionTarget.dataset.videoId;

                            // Se è un video (ha videoId), gestisci come video
                            if (videoId) {
                                let favorites = readStoredJSON('video-favorites', []);

                                if (favorites.includes(videoId)) {
                                    // MODIFICA 4: Mostra modale di conferma per rimozione
                                    const confirmed = await showConfirmModal({
                                        title: currentLanguage === 'it' ? 'Rimuovi dai preferiti?' : 'Remove from favorites?',
                                        message: currentLanguage === 'it' ? 'Sei sicuro di voler rimuovere questo video dai preferiti?' : 'Do you want to remove this video from favorites?',
                                        icon: 'heartOff',
                                        confirmText: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
                                        cancelText: currentLanguage === 'it' ? 'Annulla' : 'Cancel'
                                    });

                                    if (confirmed) {
                                        favorites = favorites.filter(id => id !== videoId);
                                        if (!writeStoredJSON('video-favorites', favorites)) return;
                                        actionTarget.classList.remove('favorited');
                                        showToast(currentLanguage === 'it' ? 'Rimosso dai preferiti' : 'Removed from favorites');

                                        // Aggiorna la vista Cinema se siamo nella pagina Cinema
                                        if (currentView === 'cinema') {
                                            const activeNavBtn = document.querySelector('.cinema-nav-btn.active');
                                            if (activeNavBtn) {
                                                const currentTab = activeNavBtn.dataset.tab;
                                                handleCinemaTabChange(currentTab);
                                            }
                                        }
                                    }
                                } else {
                                    // Aggiungi senza conferma
                                    favorites.push(videoId);
                                    if (!writeStoredJSON('video-favorites', favorites)) return;
                                    actionTarget.classList.add('favorited');
                                    showToast(currentLanguage === 'it' ? 'Aggiunto ai preferiti' : 'Added to favorites');
                                }
                            } else {
                                // Se è un'AI (ha id invece di videoId), gestisci come AI
                                toggleFavorite(actionTarget.dataset.id);
                            }
                            break;
                        // Desktop: apri/chiudi barra laterale verticale
                        case 'toggle-desktop-sidebar':
                            event.stopPropagation();
                            document.body.classList.toggle('koda-sidebar-expanded');
                            break;
                        // MODIFICA 4: Mostra menu opzioni video
                        case 'show-video-options':
                            event.stopPropagation();
                            const optionsVideoId = actionTarget.dataset.videoId;
                            const optionsMenu = document.getElementById(`options-menu-${optionsVideoId}`);
                            // Chiudi tutti gli altri menu
                            document.querySelectorAll('.video-options-menu').forEach(m => m.classList.remove('visible'));
                            optionsMenu.classList.toggle('visible');
                            break;
                        // MODIFICA 4: Aggiungi a playlist
                        case 'add-to-playlist':
                            event.stopPropagation();
                            const addVideoId = actionTarget.dataset.videoId;
                            openAddToPlaylistModal(addVideoId);
                            break;
                        // MODIFICA 4: Crea nuova playlist
                        case 'create-playlist':
                            openCreatePlaylistModal();
                            break;
                        // MODIFICA 4: Apri playlist
                        case 'open-playlist':
                            const playlistId = actionTarget.dataset.playlistId;
                            openPlaylistDetailModal(playlistId);
                            break;
                        // NUOVO: Chiudi dettaglio playlist
                        case 'close-playlist-detail':
                            document.querySelectorAll('.playlist-detail-page').forEach(p => p.remove());
                            const videoCatalog = document.getElementById('video-catalog-modal');
                            if (videoCatalog) videoCatalog.style.display = 'block';
                            activePlaylistId = null;
                            playlistSelectionMode = false;
                            selectedPlaylistVideos.clear();
                            // Aggiorna il FAB per tornare a "Crea playlist"
                            updateCinemaFAB();
                            break;
                        // NUOVO: Chiudi modali playlist (per modifica, aggiungi, crea)
                        case 'close-playlist-modal':
                            document.querySelectorAll('.playlist-modal').forEach(m => m.remove());
                            break;
                        // NUOVO: Chiudi modale categorie
                        case 'close-category-modal':
                            closeCategoryModal();
                            break;
                        // NUOVO: Applica filtro categorie
                        case 'apply-category-filter':
                            applyCategoryFilter();
                            break;
                        // NUOVO: Toggle selezione multipla playlist
                        case 'toggle-playlist-selection-mode':
                            togglePlaylistSelectionMode();
                            break;
                        // NUOVO: Aggiungi video alla playlist corrente
                        case 'add-videos-to-playlist':
                            const targetPlaylistId = actionTarget.dataset.playlistId;
                            openAddVideosToPlaylistModal(targetPlaylistId);
                            break;
                        // NUOVO: Toggle selezione video in playlist
                        case 'toggle-playlist-video-selection':
                            event.stopPropagation();
                            const playlistVideoId = actionTarget.dataset.videoId;
                            if (playlistVideoId) togglePlaylistVideoSelection(playlistVideoId);
                            break;
                        // NUOVO: Rimuovi video selezionati dalla playlist
                        case 'remove-selected-from-playlist':
                            removeSelectedFromPlaylist();
                            break;
                        // NUOVO: Annulla selezione playlist
                        case 'cancel-playlist-selection':
                            playlistSelectionMode = false;
                            selectedPlaylistVideos.clear();
                            renderPlaylistDetailPage(activePlaylistId);
                            break;
                        // NUOVO: Cambia copertina playlist
                        case 'change-playlist-cover':
                            event.stopPropagation();
                            const coverPlaylistId = actionTarget.dataset.playlistId;
                            if (coverPlaylistId) changePlaylistCover(coverPlaylistId);
                            break;
                        // NUOVO: Conferma copertina playlist
                        case 'confirm-playlist-cover':
                            const confirmPlaylistId = actionTarget.dataset.playlistId;
                            const imageData = actionTarget.dataset.image;
                            if (confirmPlaylistId && imageData) confirmPlaylistCover(confirmPlaylistId, imageData);
                            break;
                        // NUOVO: Gestisce il filtro "Tutti"
                        case 'set-filter-mode':
                            const filterMode = actionTarget.dataset.mode;
                            if (['all', 'categories'].includes(filterMode)) {
                                writeStoredValue('video-filter-mode', filterMode);
                                // Ricarica il tab corrente con il nuovo filtro
                                const activeNavBtn = document.querySelector('.cinema-nav-btn.active');
                                if (activeNavBtn) {
                                    const currentTab = activeNavBtn.dataset.tab;
                                    handleCinemaTabChange(currentTab);
                                }
                            }
                            break;
                        // NUOVO: Apre il modale di selezione categorie
                        case 'open-category-modal':
                            openCategoryModal();
                            break;
                        // NUOVO: Naviga a una pagina (usato dalle CTA degli empty state)
                        case 'go-to-page': {
                            const targetPage = actionTarget.dataset.page;
                            const navBtn = document.querySelector(`#bottom-nav .nav-btn[data-page="${targetPage}"]`);
                            if (navBtn) navBtn.click();
                            break;
                        }
                        // NUOVO: Pulisce tutti i filtri AI
                        case 'clear-ai-filters':
                            writeStoredJSON('ai-selected-categories', []);
                            writeStoredJSON('ai-selected-pricing', []);
                            // Ricarica la vista explore
                            currentView = 'explore';
                            exploreFilter = {};
                            renderView();
                            break;
                        // NUOVO: Apre il modale di selezione categorie AI
                        case 'open-ai-category-modal':
                            openAICategoryModal();
                            break;
                        // NUOVO: Chiudi modale categorie AI
                        case 'close-ai-category-modal':
                            closeAICategoryModal();
                            break;
                        // NUOVO: Applica filtro categorie AI
                        case 'apply-ai-category-filter':
                            applyAICategoryFilter();
                            break;
                        // NUOVO: Apre il modale di selezione prezzi AI
                        case 'open-ai-pricing-modal':
                            openAIPricingModal();
                            break;
                        // NUOVO: Chiudi modale prezzi AI
                        case 'close-ai-pricing-modal':
                            closeAIPricingModal();
                            break;
                        // NUOVO: Applica filtro prezzi AI
                        case 'apply-ai-pricing-filter':
                            applyAIPricingFilter();
                            break;
                        // NUOVO: Gestisce il click sull'icona della password
                        case 'toggle-password-visibility':
                            handlePasswordVisibilityToggle(actionTarget);
                            break;
                        // NUOVO: Gestisce i filtri della Libreria
                        case 'set-library-tab':
                            window.triggerHaptic('light'); // UI/UX: Haptic on library tab
                            const tab = actionTarget.dataset.tab;
                            if (tab && tab !== libraryTab) {
                                libraryTab = tab;
                                librarySearchQuery = '';
                                renderView(); // Un re-render completo è il modo più semplice per aggiornare tutto
                            }
                            break;
                        // NUOVO: Gestisce i tab della pagina Cinema
                        case 'set-cinema-tab':
                            const cinemaTab = actionTarget.dataset.tab;
                            handleCinemaTabChange(cinemaTab);
                            break;
                        // NUOVO: Crea nuova collezione
                        case 'create-collection':
                            openCreateCollectionModal();
                            break;
                        // NUOVO: Apri menu contestuale collezione
                        case 'open-collection-menu':
                            event.stopPropagation();
                            const collectionId = actionTarget.dataset.collectionId;
                            openCollectionContextMenu(collectionId, actionTarget);
                            break;
                        // NUOVO: Aggiungi a collezione
                        case 'add-to-collection':
                            const addToolId = actionTarget.dataset.toolId;
                            openAddToCollectionModal(addToolId);
                            break;
                        // NUOVO: Aggiungi AI alla collezione corrente
                        case 'add-tools-to-collection':
                            const targetCollectionId = actionTarget.dataset.collectionId;
                            openAddToolsToCollectionModal(targetCollectionId);
                            break;
                        // RIMOSSO: add-videos-to-playlist
                        // RIMOSSO: toggle-tool-selection-for-add e toggle-video-selection-for-add
                        // RIMOSSO: Tutti i gestori per i modali di aggiunta AI/Video
                        // RIMOSSO: confirm-add-multiple-tools e confirm-add-multiple-videos
                        case 'close-add-to-collection-modal':
                            // Mostra messaggio di conferma solo se ci sono collezioni
                            if (collections.length > 0) {
                                showToast(currentLanguage === 'it' ? 'Modifiche salvate!' : 'Changes saved!');
                            }
                            // NUOVO: Aggiorna il pulsante quando si chiude il modal
                            if (currentToolIdInModal) {
                                updateAddToCollectionButton(currentToolIdInModal);
                            }
                            closeAddToCollectionModal();
                            break;
                        case 'toggle-tool-in-collection':
                            const collId = actionTarget.dataset.collectionId;
                            const tId = actionTarget.dataset.toolId;
                            await toggleToolInCollection(collId, tId);
                            break;
                        case 'create-collection-from-modal':
                            // Chiude il modale "Aggiungi a" prima di aprirne un altro
                            closeAddToCollectionModal();
                            openCreateCollectionModal();
                            break;
                        case 'rename-collection':
                            handleRenameCollection(actionTarget.dataset.collectionId);
                            break;
                        case 'change-collection-cover':
                            handleChangeCollectionCover(actionTarget.dataset.collectionId);
                            break;
                        case 'delete-collection':
                            handleDeleteCollection(actionTarget.dataset.collectionId);
                            break;
                        case 'share-tool':
                            shareTool(actionTarget.dataset.id);
                            break;
                        case 'share-video':
                            shareVideo(actionTarget.dataset.videoId);
                            break;
                        case 'share-news':
                            shareNews(actionTarget.dataset.id);
                            break;
                        case 'share-playlist':
                            sharePlaylist(actionTarget.dataset.playlistId);
                            break;
                        case 'share-collection':
                            if (activeContextMenu) { activeContextMenu.remove(); activeContextMenu = null; }
                            shareCollection(actionTarget.dataset.collectionId);
                            break;
                        case 'save-shared-collection':
                            saveSharedCollection();
                            break;
                        case 'close-shared-collection': {
                            const sharedModal = document.getElementById('shared-collection-modal');
                            if (sharedModal) sharedModal.remove();
                            window.pendingSharedCollection = null;
                            if (window.history.state && window.history.state.modal === 'shared-collection') window.history.back();
                            break;
                        }
                        case 'save-shared-playlist':
                            saveSharedPlaylist();
                            break;
                        case 'close-shared-playlist': {
                            document.getElementById('shared-playlist-modal')?.remove();
                            window.pendingSharedPlaylist = null;
                            if (window.history.state && window.history.state.modal === 'shared-playlist') window.history.back();
                            break;
                        }
                        case 'toggle-side-menu-section':
                            toggleSideMenuSection(actionTarget.dataset.section);
                            break;
                        case 'back-to-collections':
                            activeCollectionId = null;
                            collectionDetailSearchQuery = '';
                            selectionMode = false;
                            selectedTools.clear();
                            renderView();
                            updateBottomNavFAB('collections'); // Aggiorna il FAB per tornare a creare collezione
                            break;
                        // NUOVO: Gestione selezione multipla
                        case 'toggle-selection-mode':
                            toggleSelectionMode();
                            break;
                        case 'toggle-tool-selection':
                            const toolIdToToggle = actionTarget.dataset.toolId || actionTarget.dataset.id;
                            if (exploreMultiSelectMode) {
                                // Modalità selezione multipla per explore
                                const index = exploreSelectedTools.indexOf(toolIdToToggle);
                                if (index > -1) {
                                    exploreSelectedTools.splice(index, 1);
                                } else {
                                    exploreSelectedTools.push(toolIdToToggle);
                                }
                                updateMultiSelectUI();
                            } else if (typeof toggleToolSelection === 'function') {
                                // Modalità selezione per collezioni (esistente)
                                toggleToolSelection(toolIdToToggle);
                            }
                            break;
                        case 'remove-selected-from-collection':
                            removeSelectedFromCollection();
                            break;
                        case 'cancel-selection':
                            selectionMode = false;
                            selectedTools.clear();
                            renderView();
                            break;
                        case 'remove-from-collection':
                            if (activeCollectionId) {
                                const removed = await removeToolFromCollection(activeCollectionId, actionTarget.dataset.id);
                                if (removed) {
                                    renderView();
                                }
                            }
                            break;
                        case 'submit-create-collection':
                            const nameInput = document.getElementById('new-collection-name');
                            if (nameInput) {
                                const collectionName = nameInput.value.trim();
                                if (collectionName) {
                                    if (!createCollection(collectionName)) return;
                                    showToast(translations[currentLanguage].collectionCreated);
                                    closeModal();
                                    renderView();
                                }
                            }
                            break;
                        case 'submit-rename-collection':
                            const collectionIdToRename = actionTarget.dataset.collectionId;
                            const renameInput = document.getElementById('rename-collection-name');
                            if (renameInput && collectionIdToRename) {
                                const newName = renameInput.value.trim();
                                const collection = getCollectionById(collectionIdToRename);
                                if (collection && newName && newName !== collection.name) {
                                    if (!renameCollection(collectionIdToRename, newName)) return;
                                    showToast(translations[currentLanguage].collectionRenamed);
                                    closeModal();
                                    renderView();
                                } else {
                                    closeModal(); // Chiude il modale anche se non ci sono modifiche
                                }
                            }
                            break;
                        // Global Controls
                        case 'set-theme':
                            // Scelta del tema dalle Impostazioni: se è già quello attivo non fa nulla.
                            if (actionTarget.dataset.theme === currentTheme) break;
                            document.querySelectorAll('[data-action="set-theme"]').forEach(button => {
                                button.setAttribute('aria-pressed', String(button.dataset.theme !== currentTheme));
                            });
                            setTimeout(() => { if (document.getElementById('settings-modal')) window.openSettingsModal('theme', false); }, 0);
                            // continua come 'toggle-theme' (i temi sono solo due)
                        case 'toggle-theme':
                            // Cambia il tema
                            currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
                            document.body.classList.toggle('light-mode', currentTheme === 'light');
                            writeStoredValue('koda-theme', currentTheme);
                            document.querySelectorAll('.koda-app-frame').forEach(frame => {
                                try { frame.contentWindow?.postMessage({ type: 'koda-theme' }, location.origin); } catch (e) { /* noop */ }
                            });

                            // Aggiorna l'icona del tema manually senza ri-renderizzare tutto
                            const themeBtn = document.getElementById('theme-toggle-btn');
                            if (themeBtn) {
                                themeBtn.innerHTML = currentTheme === 'dark' ? sunIcon : moonIcon;
                            }

                            // Aggiorna l'immagine del profilo in base al tema
                            const isGuest = !currentUser.uid;
                            if (isGuest) {
                                const avatarImageUrl = currentTheme === 'light'
                                    ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                                    : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';
                                const avatarImages = document.querySelectorAll('.user-avatar img, .user-profile-avatar img');
                                avatarImages.forEach(img => {
                                    img.src = avatarImageUrl;
                                });
                            }

                            // Aggiorna i loghi delle collezioni e playlist
                            const newLogoUrl = currentTheme === 'light'
                                ? 'https://i.postimg.cc/15Fy64s4/LOGO-KODA.png'
                                : 'https://i.postimg.cc/d03sh61v/LOGO-KODA-Copia-1.png';

                            // Aggiorna tutte le immagini con alt="Koda Logo"
                            const logoImages = document.querySelectorAll('img[alt="Koda Logo"]');
                            logoImages.forEach(img => {
                                img.src = newLogoUrl;
                            });

                            break;
                        // --- NUOVO: PERSONALIZZAZIONE VISIVA ---
                        case 'set-accent-color':
                            const newColor = actionTarget.dataset.color;
                            currentAccentColor = newColor;

                            // Salva e applica la variabile CSS root
                            writeStoredValue('koda-accent-color', newColor);
                            window.kodaSendAccentToApp?.(newColor);
                            document.documentElement.style.setProperty('--Koda-accent', newColor);

                            // Aggiorna l'UI del modale (sposta la classe active)
                            document.querySelectorAll('.color-swatch').forEach(sw => sw.classList.remove('active'));
                            actionTarget.classList.add('active');

                            // Feedback tattile se supportato (inserito nella modifica precedente)
                            if (window.triggerHaptic) window.triggerHaptic('light');
                            break;

                        case 'toggle-compact-mode':
                            isCompactMode = !isCompactMode;

                            // Salva e applica la classe al body
                            writeStoredValue('koda-compact-mode', isCompactMode);
                            document.body.classList.toggle('compact-mode', isCompactMode);

                            if (window.triggerHaptic) window.triggerHaptic('light');

                            // Ri-renderizziamo il modale Aspetto per far aggiornare visivamente l'interruttore
                            if (document.getElementById('appearance-modal')) {
                                openAppearanceModal(false);
                            }
                            break;

                        // --- NUOVO: NOTIFICHE ---
                        case 'open-notifications-modal':
                            openNotificationsModal();
                            break;
                        case 'toggle-notif-master':
                            toggleNotifMaster();
                            break;
                        case 'toggle-notif-video':
                            toggleNotifCategory('video');
                            break;
                        case 'toggle-notif-ai':
                            toggleNotifCategory('ai');
                            break;

                        // --- NUOVO: LOGICA VISIBILITA' MENU ---
                        case 'nav-toggle-visible':
                            const targetId = actionTarget.dataset.id;
                            const itemIndex = userNavConfig.findIndex(i => i.id === targetId);
                            if (itemIndex === -1) break;

                            // Controllo di sicurezza: Evita che l'utente nasconda TUTTE le sezioni
                            const visibleCount = userNavConfig.filter(i => i.visible).length;
                            if(userNavConfig[itemIndex].visible && visibleCount <= 1) {
                                showToast(currentLanguage === 'it' ? 'Devi lasciare almeno una sezione visibile.' : 'You must leave at least one section visible.');
                                break;
                            }

                            // Inverti visibilità
                            userNavConfig[itemIndex].visible = !userNavConfig[itemIndex].visible;
                            writeStoredJSON('koda-nav-config', userNavConfig);
                            if (window.triggerHaptic) window.triggerHaptic('light');

                            // Se l'utente nasconde la pagina esatta in cui si trova attualmente, mandalo altrove
                            if (!userNavConfig[itemIndex].visible && currentView === userNavConfig[itemIndex].id) {
                                const firstVisible = userNavConfig.find(i => i.visible);
                                currentView = firstVisible.id;
                                history.pushState({ page: currentView }, '', `#${currentView}`);
                                renderView(); // Re-renderizza tutto
                            } else {
                                if (document.getElementById('menu-customization-modal')) {
                                    openMenuCustomizationModal(false); // Ricarica il modale specifico del menu
                                }
                                updateNavActiveState(); // Ricrea la navbar in basso
                            }
                            break;
                        // ---------------------------------------

                        // --- NUOVO: RIORDINO MENU CON FRECCE (▲/▼) ---
                        case 'nav-move-up':
                        case 'nav-move-down': {
                            const moveId = actionTarget.dataset.id;
                            const fromIndex = userNavConfig.findIndex(i => i.id === moveId);
                            if (fromIndex === -1) break;
                            const toIndex = action === 'nav-move-up' ? fromIndex - 1 : fromIndex + 1;
                            if (toIndex < 0 || toIndex >= userNavConfig.length) break;

                            // Scambia gli elementi
                            [userNavConfig[fromIndex], userNavConfig[toIndex]] = [userNavConfig[toIndex], userNavConfig[fromIndex]];
                            writeStoredJSON('koda-nav-config', userNavConfig);
                            if (window.triggerHaptic) window.triggerHaptic('light');

                            if (document.getElementById('menu-customization-modal')) {
                                openMenuCustomizationModal(false); // Ricarica il modale aggiornato
                            }
                            updateNavActiveState(); // Aggiorna la navbar in basso
                            break;
                        }
                        // ---------------------------------------

                        case 'settings-section': {
                            const targetSection = actionTarget.dataset.section || '';
                            if (!targetSection) {
                                if (window.history.state?.fromSettingsMenu) {
                                    history.back();
                                } else {
                                    if (window.history.state?.modal) {
                                        history.replaceState({ modal: 'settings', section: '', fromSettingsMenu: false, page: currentView }, '', '');
                                    }
                                    window.openSettingsModal('', !window.history.state?.modal);
                                }
                            } else {
                                window.openSettingsModal(targetSection);
                            }
                            break;
                        }
                        case 'set-home-app': {
                            const appId = actionTarget.dataset.app || '';
                            if (appId) writeStoredValue('koda-home-app', appId); else removeStoredValue('koda-home-app');
                            if (currentView === 'home') renderView();
                            window.openSettingsModal('homeApp', false);
                            showToast(appId
                                ? (currentLanguage === 'it' ? 'App impostata nella Home' : 'App set on Home')
                                : (currentLanguage === 'it' ? 'Home ripristinata' : 'Home restored'));
                            break;
                        }
                        case 'set-lang':
                            // Scelta della lingua dalle Impostazioni: se è già quella attiva non fa nulla.
                            if (actionTarget.dataset.lang === currentLanguage) break;
                            // continua come 'toggle-lang' (le lingue sono solo due)
                        case 'toggle-lang':
                            // Cambia la lingua a livello globale
                            currentLanguage = currentLanguage === 'it' ? 'en' : 'it';
                            writeStoredValue('koda-lang', currentLanguage);

                            // Aggiorna il testo del pulsante stesso
                            const langBtn = document.getElementById('lang-toggle-btn');
                            if (langBtn) {
                                langBtn.textContent = currentLanguage.toUpperCase();
                            }

                            // Applica le traduzioni agli elementi HTML non gestiti da React
                            applyTranslations(currentLanguage);

                            // Dispatch event for privacy modal
                            window.dispatchEvent(new Event('languageChanged'));

                            if (currentView === 'cinema') {
                                // NUOVO: Se siamo nel cinema, aggiorna la nav e il contenuto mantenendo il tab attivo
                                const activeTab = document.querySelector('.cinema-nav-btn.active');
                                const currentTab = activeTab ? activeTab.dataset.tab : 'videos';

                                // Aggiorna la bottom nav con le nuove traduzioni
                                createOrUpdateCinemaNav();

                                // Aggiorna il contenuto
                                renderView();

                                // Ripristina il tab attivo dopo il render
                                setTimeout(() => {
                                    handleCinemaTabChange(currentTab, false);
                                }, 100);
                            } else if (currentView === 'video-detail') {
                                // NUOVO: Se siamo nella pagina video-detail, aggiorna il contenuto
                                renderView();
                            } else {
                                // Altrimenti, per tutte le altre pagine, eseguiamo un re-render completo
                                renderView();
                            }
                            // Riapre le Impostazioni nella nuova lingua
                            if (action === 'set-lang' && window.openSettingsModal) window.openSettingsModal('language', false);
                            break;
                        case 'toggle-menu':
                            toggleSideMenu(true);
                            break;
                        case 'open-settings-modal':
                            window.openSettingsModal();
                            break;


                        // Side Menu
                        case 'new-chat': startNewChat(); break;
                        case 'delete-all-chats':
                            openConfirmDeleteAllModal(); // Ora apre il modale personalizzato
                            break;
                        case 'confirm-delete-all-chats': // NUOVA AZIONE
                            conversations = {};
                            removeStoredValue(getStorageKey());
                            removeStoredValue(`activeConversationId_${currentUser.uid || 'guest'}`);
                            startNewChat(true); // Esegue la cancellazione
                            closeModal(); // Chiude il modale di conferma
                            break;
                        case 'select-conversation':
                            const newActiveId = actionTarget.dataset.id;
                            if (newActiveId !== activeConversationId) {
                                activeConversationId = newActiveId;
                                saveActiveConversationId();
                                renderView(); // Re-render with the selected conversation
                            }
                            toggleSideMenu(false); // Close menu
                            break;

                        // Auth Prompts (from Library page)
                        case 'prompt-login': triggerAuthFlow('login-card'); break;
                        case 'prompt-register': triggerAuthFlow('register-card'); break;

                        // Explore/Top AI Filters
                        case 'back-to-explore':
                            exploreFilter = { type: null, value: null };
                            exploreMultiSelectMode = false;
                            exploreSelectedTools = [];
                            renderView();
                            break;
                        case 'set-explore-filter':
                            exploreFilter.type = actionTarget.dataset.filterType;
                            exploreFilter.value = actionTarget.dataset.filterValue;
                            exploreMultiSelectMode = false;
                            exploreSelectedTools = [];
                            // Aggiungi alla cronologia del browser
                            history.pushState({
                                page: currentView,
                                exploreFilter: { ...exploreFilter }
                            }, '', `#explore-${exploreFilter.type}-${exploreFilter.value}`);
                            renderView();
                            break;
                        case 'toggle-multi-select':
                            exploreMultiSelectMode = !exploreMultiSelectMode;
                            exploreSelectedTools = [];
                            updateMultiSelectUI();
                            break;
                        case 'cancel-multi-select':
                            exploreMultiSelectMode = false;
                            exploreSelectedTools = [];
                            updateMultiSelectUI();
                            break;

                        // --- NUOVE POWER USER ACTIONS ---
                        case 'clear-recently-viewed':
                            removeStoredValue(RECENTLY_VIEWED_KEY);
                            showToast(currentLanguage === 'it' ? 'Cronologia cancellata' : 'History cleared');
                            renderView();
                            break;
                        case 'open-spotlight':
                            // Ricerca rimossa: nessuna azione.
                            break;
                        case 'open-koda-app':
                            openKodaApp(actionTarget.dataset.app, actionTarget.querySelector('.koda-launcher-icon') || actionTarget);
                            break;
                        case 'open-home-app-settings':
                            window.openSettingsModal('homeApp');
                            break;
                        case 'close-koda-app':
                            closeKodaApp();
                            break;
                        case 'multi-select-favorites':
                            addSelectedToFavorites();
                            break;
                        case 'multi-select-collection':
                            openCollectionSelectorForMultiSelect();
                            break;
                        case 'set-ranking-filter':
                            rankingFilter = actionTarget.dataset.filter;
                            // Aggiungi alla cronologia del browser
                            history.pushState({
                                page: currentView,
                                rankingFilter: rankingFilter
                            }, '', `#ranking-${rankingFilter}`);
                            renderView(); // Re-render to apply ranking filter
                            break;
                        case 'set-favorite-filter':
                            activeFilter = actionTarget.dataset.filter;
                            // Aggiungi alla cronologia del browser
                            history.pushState({
                                page: currentView,
                                activeFilter: activeFilter
                            }, '', `#library-${activeFilter}`);
                            renderView(); // Re-render to apply favorite filter
                            break;

                        case 'navigate':
                            const page = actionTarget.dataset.page;
                            if (page && page !== currentView) {
                                currentView = page;
                                renderView();
                            }
                            break;
                        // Modals (Detail, Settings, Add App, Replace Featured)
                        case 'close-modal': closeModal(); break;
                        case 'open-detail-modal': // For recommendation box in detail modal
                            window.openDetailModal(actionTarget.dataset.id);
                            break;
                        case 'open-add-app-modal':
                            // Ora qualsiasi utente (loggato o ospite) può aprire il modale.
                            openAddAppModal();
                            break;
                        case 'remove-guest-tool':
                            removeGuestTool(actionTarget.dataset.id);
                            break;

                        case 'profile-avatar-click':
                            toggleUserProfileDropdown();
                            break;
                        case 'close-profile-menu':
                            closeUserProfileDropdown();
                            break;
                        case 'open-settings':
                            closeUserProfileDropdown();
                            window.openSettingsModal();
                            break;
                        case 'open-appearance':
                            closeUserProfileDropdown();
                            openAppearanceModal();
                            break;
                        case 'open-menu-customization':
                            closeUserProfileDropdown();
                            openMenuCustomizationModal();
                            break;
                        case 'open-admin-console':
                            closeUserProfileDropdown();
                            if (kodaAdmin) kodaAdmin.openAdminConsole();
                            break;
                        case 'admin-edit-tool':
                            if (kodaAdmin) kodaAdmin.openEditGlobalToolModal(actionTarget.dataset.id);
                            break;
                        case 'admin-add-tool':
                            if (kodaAdmin) kodaAdmin.openAddGlobalToolModal();
                            break;
                        case 'admin-manage-rankings':
                            if (kodaAdmin) kodaAdmin.openManageRankingsModal();
                            break;
                        case 'admin-manage-videos':
                            if (kodaAdmin) kodaAdmin.openManageVideosModal();
                            break;
                        case 'admin-logout':
                            if (kodaAdmin) kodaAdmin.logoutAdmin();
                            break;

                    }
                    // Prevent default for any element with data-action
                    e.preventDefault();
                    return; // Stop processing after handling a data-action
                }

                // 4. Handle clicks on collection cards
                const collectionCard = target.closest('.collection-card');
                if (collectionCard && !target.closest('.collection-menu-btn')) {
                    const collectionId = collectionCard.dataset.collectionId;
                    openCollectionDetail(collectionId);
                    return;
                }

                // 5. Handle clicks on tool/ranking cards (excluding favorite icon and edit icon which have data-actions)
                const toolCard = target.closest('.tool-card-grid, .tool-card-list, .ranking-item, .tool-item-horizontal, .tool-shelf-item');
                if (toolCard && !target.closest('.favorite-icon') && !target.closest('.remove-favorite-icon-list') && !target.closest('.selection-checkbox-list') && !target.closest('.edit-icon') && !target.closest('.select-checkbox')) {
                    // Se siamo in modalità selezione dentro una collezione, seleziona/deseleziona la riga
                    if (activeCollectionId && selectionMode && toolCard.classList.contains('tool-card-list')) {
                        toggleToolSelection(toolCard.dataset.id);
                    }
                    // Se siamo in modalità multi-select nel catalogo, seleziona/Annulla invece di aprire il modale
                    else if (exploreMultiSelectMode && toolCard.classList.contains('tool-card-list')) {
                        const toolId = toolCard.dataset.id;
                        const index = exploreSelectedTools.indexOf(toolId);
                        if (index > -1) {
                            exploreSelectedTools.splice(index, 1);
                        } else {
                            exploreSelectedTools.push(toolId);
                        }
                        updateMultiSelectUI();
                    } else {
                        window.openDetailModal(toolCard.dataset.id);
                    }
                    return;
                }

                // 5. Handle clicks outside side menu/modals to close them
                if (target.id === 'side-menu-overlay') { toggleSideMenu(false); return; }
                if (target.matches('.modal-overlay')) { closeModal(); return; }

                // 6. Close user profile dropdown when clicking outside
                closeUserProfileDropdown();

                // If none of the above were clicked, let the default behavior happen
            });

            const getExploreFeedHTML = () => {
                const t = translations[currentLanguage];
                const toolsByCategory = {};
                const allTools = getAllToolsForCurrentUser();
                allTools.forEach(tool => {
                    const category = tool.category;
                    if (!toolsByCategory[category]) {
                        toolsByCategory[category] = [];
                    }
                    toolsByCategory[category].push(tool);
                });

                let feedHTML = '';

                // NUOVO: Sezione "Nuovi Arrivi" (Ripristino quando si cancella la ricerca)
                const newTools = allTools.filter(t => isToolNew(t));
                if (newTools.length > 0) {
                    feedHTML += `
                        <div class="feed-section">
                            <div class="feed-section-header">
                                <h2 class="feed-section-title" style="color: var(--Koda-accent); display: flex; align-items: center; gap: 8px;">${kodaIcon('sparkle')} ${t.newArrivals || 'Nuovi Arrivi'}</h2>
                            </div>
                            <div class="horizontal-scroll-container">
                                ${newTools.map(tool => `
                                    <div class="tool-item-horizontal stagger-item" data-id="${tool.id}">
                                        <div class="tool-item-logo-container" style="position: relative;">
                                            <div class="new-badge-overlay">${t.newBadge || 'NEW'}</div>
                                            <img src="${safeImageSrc(tool.logoUrl)}" class="tool-logo" alt="${escapeHTML(tool.name)}" loading="lazy">
                                        </div>
                                        <div class="tool-item-name">${escapeHTML(tool.name)}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }

                categories.forEach(category => {
                    const categoryId = category.id;
                    const categoryName = getTranslatedCategoryName(categoryId);
                    const tools = toolsByCategory[categoryId] || [];

                    if (tools.length > 0) {
                        const seeAllText = (t && t.browseAll) ? t.browseAll : 'Vedi tutti';
                        feedHTML += `
                        <div class="feed-section">
                            <div class="feed-section-header">
                                <h2 class="feed-section-title">${getCategoryEmoji(categoryId)} ${categoryName}</h2>
                                <button class="see-all-btn" data-action="set-explore-filter" data-filter-type="category" data-filter-value="${categoryId}">
                                    ${seeAllText} >
                                </button>
                            </div>
                            <div class="horizontal-scroll-container">
                                ${tools.map(tool => `
                                    <div class="tool-item-horizontal stagger-item" data-id="${tool.id}">
                                        <div class="tool-item-logo-container">
                                            <img src="${safeImageSrc(tool.logoUrl)}" class="tool-logo" alt="${escapeHTML(tool.name)}" loading="lazy">
                                        </div>
                                        <div class="tool-item-name">${escapeHTML(tool.name)}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                    }
                });
                return feedHTML;
            };

            // --- SEARCH INPUT LISTENER ---
            el.mainContent.addEventListener('input', e => {
                if (e.target.id === 'search-input') {
                    const searchTerm = e.target.value.toLowerCase();
                    const contentArea = document.getElementById('content-area');
                    if (!contentArea) return;

                    const allTools = getAllToolsForCurrentUser(); // Search across all tools
                    const t = translations[currentLanguage];

                    if (searchTerm.length > 1) {
                        const toolsToShow = allTools.filter(tool =>
                            tool.name.toLowerCase().includes(searchTerm) ||
                            (typeof tool.description === 'string' ? tool.description.toLowerCase().includes(searchTerm) : (typeof tool.description === 'object' ? (tool.description[currentLanguage] || tool.description['en'] || '').toLowerCase().includes(searchTerm) : false))
                        );

                        // Pass context 'explore' to createListCard for search results
                        contentArea.innerHTML = toolsToShow.length > 0 ? `<div class="list-container">${toolsToShow.map(tool => createListCard(tool, 'explore')).join('')}</div>` : `<div id="empty-state">${t.noResultsFor} "${escapeHTML(searchTerm)}"</div>`;
                    } else {
                        // If search term is cleared, restore the original feed view WITHOUT a full re-render
                        contentArea.innerHTML = getExploreFeedHTML();
                    }
                    applyTranslations(currentLanguage); // Apply translations to search results/empty state
                }
            });

            const initializeGuestApplication = async () => {
                // --- INSERT THIS CODE ---
                // Check the URL hash to set the initial view
                let initialHash = window.location.hash.substring(1); // e.g., 'explore' from '#explore'
                if (initialHash === 'news') initialHash = 'apps'; // vecchi link alla sezione Notizie
                const validPages = ['home', 'top-ai', 'explore', 'favorites', 'cinema', 'apps'];

                if (initialHash && validPages.includes(initialHash) && initialHash !== 'home') {
                    currentView = initialHash;
                } else {
                    currentView = 'home';
                    history.replaceState({ page: 'home' }, '', '#home');
                }
                // --- END OF INSERTION ---
                // Carica solo la prima pagina prima dell'avvio; il resto arriva durante i tempi idle.
                const [toolsPage, rankings, videosPage] = await Promise.all([
                    fetchToolsFromFirestore(),
                    fetchRankingsFromFirestore(),
                    fetchVideosFromFirestore(),
                    reloadCategories()
                ]);
                aiToolsData = toolsPage.items;
                aiRankingsData = rankings;
                youtubeVideosData = videosPage.items;
                window.aiToolsData = aiToolsData;
                updateCatalogPageState('tools', toolsPage, aiToolsData.length);
                updateCatalogPageState('videos', videosPage, youtubeVideosData.length);

                const requestedToolId = new URLSearchParams(window.location.search).get('tool');
                if (requestedToolId && !aiToolsData.some(tool => String(tool.id) === requestedToolId)) {
                    try {
                        const requestedToolSnapshot = await getDoc(doc(db, 'tools', requestedToolId));
                        if (requestedToolSnapshot.exists()) {
                            aiToolsData = appendUniqueCatalogItems(aiToolsData, [{ ...requestedToolSnapshot.data(), id: requestedToolSnapshot.id }]);
                            window.aiToolsData = aiToolsData;
                        }
                    } catch (error) {
                        console.warn('Unable to preload requested tool:', error);
                    }
                }

                // Aggiorna i badge di notifica dopo aver caricato i dati da Firebase
                setTimeout(() => {
                    updateCinemaNotificationBadge();
                    updateExploreNotificationBadge();
                    // NUOVO: Notifiche di sistema + badge sull'icona app per i cataloghi aggiornati
                    initNotifications();
                    // NUOVO: Banner "Novità" in-app (alternativa alle notifiche nel wrapper APK)
                    setTimeout(() => { if (window.showNewContentBanner) window.showNewContentBanner(); }, 1200);
                }, 100);

                // NUOVO: Attiva il pull-to-refresh globale (hard refresh trascinando in basso)
                if (window.setupGlobalPullToRefresh) window.setupGlobalPullToRefresh();

                // Rimuovi la playlist predefinita "Guarda più tardi" se esiste nel localStorage
                const removeDefaultPlaylist = () => {
                    let playlists = readStoredJSON('video-playlists', []);
                    const filteredPlaylists = playlists.filter(p => p.id !== 'default-guarda-piu-tardi');
                    if (filteredPlaylists.length !== playlists.length) {
                        if (!writeStoredJSON('video-playlists', filteredPlaylists)) return;
                    }
                };
                removeDefaultPlaylist();

                // L'app è usata esclusivamente da utenti ospiti (qualsiasi utente
                // autenticato non viene utilizzato), quindi avviamo sempre l'app in modalità ospite.
                initializeAppForGuest();
                remainingCatalogPromise = loadRemainingCatalogData().catch(error => console.error('Progressive catalog loading error:', error));
            };

            // --- ADMIN MODULE (Easter-egg login + Console Admin) ---
            let remainingCatalogPromise = null;
            const ensureAllAdminDataLoaded = async () => {
                if (remainingCatalogPromise) {
                    try { await remainingCatalogPromise; } catch (_) { /* ignore */ }
                }
            };
            const reloadAdminData = async (scope) => {
                if (scope === 'tools') {
                    const snap = await getDocs(query(collection(db, 'tools'), orderBy(documentId())));
                    aiToolsData = snap.docs.map(d => ({ ...d.data(), id: d.id }));
                    window.aiToolsData = aiToolsData;
                    firestorePageState.tools.hasMore = false;
                    firestorePageState.tools.loaded = aiToolsData.length;
                } else if (scope === 'rankings') {
                    aiRankingsData = await fetchRankingsFromFirestore();
                } else if (scope === 'videos') {
                    let snap;
                    try {
                        snap = await getDocs(query(collection(db, 'videos'), orderBy('order', 'asc'), orderBy('createdAt', 'desc')));
                    } catch (_) {
                        snap = await getDocs(query(collection(db, 'videos'), orderBy('createdAt', 'desc')));
                    }
                    youtubeVideosData = snap.docs.map(d => ({ ...d.data(), id: d.id }));
                    firestorePageState.videos.hasMore = false;
                    firestorePageState.videos.loaded = youtubeVideosData.length;
                } else if (scope === 'categories') {
                    await reloadCategories();
                }
                renderView();
            };

            kodaAdmin = createKodaAdmin({
                app,
                db,
                getModalContainer: () => el.modalContainer,
                getTools: () => aiToolsData,
                getRankings: () => aiRankingsData,
                getVideos: () => youtubeVideosData,
                getCategories: () => categories,
                getBuiltInCategories: () => builtInCategories,
                getEffectiveBuiltIns: () => getEffectiveBuiltIns(),
                getLanguage: () => currentLanguage,
                getTranslatedCategoryName,
                getPricingBadgeHTML,
                getYouTubeVideoId,
                escapeHTML,
                safeImageSrc,
                eyeIconSVG,
                eyeSlashIconSVG,
                showToast,
                showConfirmModal,
                closeModal,
                suppressNextPopstate: (ms = 220) => {
                    ignoreNextPopstate = true;
                    setTimeout(() => { ignoreNextPopstate = false; }, ms);
                },
                reloadData: reloadAdminData,
                ensureAllDataLoaded: ensureAllAdminDataLoaded,
                onAdminStateChange: ({ isAdmin }) => {
                    if (currentUser && typeof currentUser === 'object') {
                        currentUser.role = isAdmin ? 'admin' : 'guest';
                    }
                    renderBottomNav();
                    if (currentView === 'cinema' && typeof renderCinemaBottomNav === 'function') {
                        renderCinemaBottomNav(document.querySelector('.cinema-nav-btn.active')?.dataset.tab || 'videos');
                    }
                    if (el.appContainer && el.appContainer.style.display !== 'none') {
                        renderView();
                    }
                }
            });
            window.kodaAdmin = kodaAdmin;

            initializeGuestApplication().catch((error) => {
                console.error('Guest initialization error:', error);
                initializeAppForGuest();
            });
        });
