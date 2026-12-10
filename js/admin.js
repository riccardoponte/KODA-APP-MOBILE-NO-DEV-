// Koda AI — Modulo Admin nascosto (Easter egg + Console Admin)
import {
    initializeAuth,
    indexedDBLocalPersistence,
    browserLocalPersistence,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "../vendor/firebase/firebase-auth.js";
import {
    doc,
    setDoc,
    getDoc,
    updateDoc,
    addDoc,
    deleteDoc,
    collection,
    writeBatch,
    serverTimestamp
} from "../vendor/firebase/firebase-firestore.js";

export const TOOL_SPECIALIZATION_DEFINITIONS = Object.freeze([
    { type: 'excel', mark: 'XLS', it: 'Excel e fogli di calcolo', en: 'Excel and spreadsheets' },
    { type: 'word', mark: 'DOC', it: 'Word e documenti', en: 'Word and documents' },
    { type: 'pptx', mark: 'PPT', it: 'PowerPoint e presentazioni', en: 'PowerPoint and presentations' },
    { type: 'pdf', mark: 'PDF', it: 'PDF', en: 'PDF' },
    { type: 'images', mark: 'IMG', it: 'Immagini', en: 'Images' },
    { type: 'video', mark: 'VID', it: 'Video', en: 'Video' },
    { type: 'audio', mark: 'AUD', it: 'Audio e voce', en: 'Audio and voice' },
    { type: 'code', mark: '</>', it: 'Codice', en: 'Code' },
    { type: 'data', mark: 'DB', it: 'Dati e database', en: 'Data and databases' },
    { type: 'automation', mark: 'AUTO', it: 'Automazioni', en: 'Automation' }
]);

const VIDEO_CATEGORY_MAP = Object.freeze({
    tutorial: { it: 'Tutorial', en: 'Tutorial' },
    education: { it: 'Istruzione', en: 'Education' },
    development: { it: 'Sviluppo', en: 'Development' },
    news: { it: 'News', en: 'News' }
});

const normalizeToolSpecializations = (value) => {
    if (!Array.isArray(value)) return [];
    return value.map(item => {
        const type = typeof item === 'string' ? item : item?.type;
        if (!TOOL_SPECIALIZATION_DEFINITIONS.some(def => def.type === type)) return null;
        const caps = typeof item === 'object' && item?.capabilities ? item.capabilities : {};
        return {
            type,
            capabilities: {
                create: caps.create === true,
                read: caps.read === true,
                edit: caps.edit === true
            }
        };
    }).filter(Boolean);
};

const normalizeToolKeyFeatureEntries = (value) => {
    const items = Array.isArray(value)
        ? value
        : (typeof value === 'string' ? value.split(/\r?\n|,/) : []);
    const entries = items.map(item => {
        if (typeof item === 'string') {
            const label = item.trim();
            return label ? { it: label, en: label } : null;
        }
        if (!item || typeof item !== 'object') return null;
        const label = item.label ?? item.name ?? item;
        if (typeof label === 'string') {
            const text = label.trim();
            return text ? { it: text, en: text } : null;
        }
        if (!label || typeof label !== 'object') return null;
        const fallback = String(Object.values(label).find(v => typeof v === 'string') || '').trim();
        const it = String(label.it || label.en || fallback).trim();
        const en = String(label.en || label.it || fallback).trim();
        return (it || en) ? { it: it || en, en: en || it } : null;
    }).filter(Boolean);
    const seen = new Set();
    return entries.filter(entry => {
        const key = `${entry.it}\u0000${entry.en}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};

const commitChunkedBatch = async (db, operations) => {
    const CHUNK = 400;
    for (let i = 0; i < operations.length; i += CHUNK) {
        const batch = writeBatch(db);
        const slice = operations.slice(i, i + CHUNK);
        slice.forEach(op => op(batch));
        await batch.commit();
    }
};

const BACK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const GRIP_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
const SHIELD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';

export function createKodaAdmin(ctx) {
    const {
        app,
        db,
        getModalContainer,
        getTools,
        getRankings,
        getVideos,
        getCategories,
        getBuiltInCategories,
        getEffectiveBuiltIns,
        getLanguage,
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
        suppressNextPopstate,
        reloadData,
        ensureAllDataLoaded,
        onAdminStateChange
    } = ctx;

    // Solo accesso con email e password: senza il componente per popup/redirect
    // Firebase non carica la pagina nascosta di Google (apis.google.com, firebaseapp.com).
    const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    const adminState = {
        isAdmin: false,
        uid: null,
        email: null
    };

    const isIt = () => getLanguage() === 'it';
    const isAdmin = () => adminState.isAdmin === true;

    const notifyAdminChange = () => {
        if (typeof onAdminStateChange === 'function') {
            onAdminStateChange({ ...adminState });
        }
    };

    const verifyAdminUser = async (user) => {
        if (!user) return false;
        try {
            const snap = await getDoc(doc(db, 'users', user.uid));
            return snap.exists() && snap.data()?.role === 'admin';
        } catch (err) {
            console.error('[KodaAdmin] Role check failed:', err);
            return false;
        }
    };

    // Ripristina automaticamente la sessione se l'admin era già autenticato
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            const wasAdmin = adminState.isAdmin;
            adminState.isAdmin = false;
            adminState.uid = null;
            adminState.email = null;
            if (wasAdmin) notifyAdminChange();
            return;
        }
        const ok = await verifyAdminUser(user);
        if (ok) {
            adminState.isAdmin = true;
            adminState.uid = user.uid;
            adminState.email = user.email || '';
            notifyAdminChange();
        } else {
            adminState.isAdmin = false;
            adminState.uid = null;
            adminState.email = null;
            try { await signOut(auth); } catch (_) { /* ignore */ }
            notifyAdminChange();
        }
    });

    // --- EASTER EGG: 5 tap/click rapidi sul logo Koda AI in Home (mobile + desktop) ---
    let eggCount = 0;
    let eggTimer = null;
    let eggPointerDown = null;
    let eggDelegatedBound = false;

    const triggerEasterEggTap = () => {
        eggCount += 1;
        clearTimeout(eggTimer);
        if (eggCount >= 5) {
            eggCount = 0;
            if (isAdmin()) {
                openAdminConsole();
            } else {
                openAdminLoginModal();
            }
            return;
        }
        eggTimer = setTimeout(() => {
            eggCount = 0;
        }, 2500);
    };

    const ensureEasterEggDelegated = () => {
        if (eggDelegatedBound) return;
        eggDelegatedBound = true;

        // Usa pointerdown/pointerup delegato su document: funziona in modo affidabile
        // su iOS Safari, Android Chrome, WebView e desktop senza delay o coalescing del click.
        document.addEventListener('pointerdown', (e) => {
            if (!e.target?.closest?.('.koda-home-logo')) {
                eggPointerDown = null;
                return;
            }
            eggPointerDown = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }, { passive: true });

        document.addEventListener('pointerup', (e) => {
            if (!eggPointerDown || e.pointerId !== eggPointerDown.id) return;
            const dx = Math.abs(e.clientX - eggPointerDown.x);
            const dy = Math.abs(e.clientY - eggPointerDown.y);
            eggPointerDown = null;
            if (dx > 24 || dy > 24) return;
            if (!e.target?.closest?.('.koda-home-logo')) return;
            triggerEasterEggTap();
        }, { passive: true });

        document.addEventListener('pointercancel', () => {
            eggPointerDown = null;
        }, { passive: true });
    };

    ensureEasterEggDelegated();

    const registerHomeEasterEgg = () => {
        ensureEasterEggDelegated();
    };

    // --- CRONOLOGIA INTERNA ADMIN (pulsante < e tasto Indietro Android/browser) ---
    let adminStack = [];

    const pushAdminHistory = (screen, param = null, { fromPopState = false, replace = false } = {}) => {
        const entry = { screen, param: param ?? null };
        if (fromPopState) return;
        const top = adminStack[adminStack.length - 1];
        const sameAsTop = top && top.screen === entry.screen && top.param === entry.param;
        if (sameAsTop) {
            history.replaceState({ modal: 'admin', screen: entry.screen, param: entry.param, depth: adminStack.length }, '', '');
            return;
        }
        if (replace && adminStack.length > 0) {
            adminStack[adminStack.length - 1] = entry;
            history.replaceState({ modal: 'admin', screen: entry.screen, param: entry.param, depth: adminStack.length }, '', '');
            return;
        }
        adminStack.push(entry);
        history.pushState({ modal: 'admin', screen: entry.screen, param: entry.param, depth: adminStack.length }, '', '');
    };

    const closeAdminModal = () => {
        const container = getModalContainer();
        if (container) container.innerHTML = '';
        const depth = adminStack.length;
        adminStack = [];
        if (depth > 0 && window.history.state && window.history.state.modal === 'admin') {
            if (typeof suppressNextPopstate === 'function') suppressNextPopstate(250);
            if (depth === 1) window.history.back();
            else window.history.go(-depth);
        }
    };

    const renderAdminScreen = (screen, param = null, opts = {}) => {
        switch (screen) {
            case 'login': return openAdminLoginModal(opts);
            case 'console': return openAdminConsole(opts);
            case 'tool-editor': return openToolEditorModal(param, opts);
            case 'rankings': return openManageRankingsModal(opts);
            case 'ranking-editor': return openEditRankingModal(param, opts);
            case 'pricing': return openManagePricingModal(opts);
            case 'bulk-delete': return openDeleteMultipleToolsModal(opts);
            case 'categories': return openManageCategoriesModal(opts);
            case 'category-editor': return openEditCategoryModal(param, opts);
            case 'alternatives': return openManageAlternativesModal(opts);
            case 'videos': return openManageVideosModal(opts);
            case 'video-editor': return openVideoEditorModal(param, opts);
            default: return openAdminConsole(opts);
        }
    };

    const goAdminBack = () => {
        if (adminStack.length > 1) {
            if (window.history.state && window.history.state.modal === 'admin') {
                window.history.back();
                return;
            }
            adminStack.pop();
            const prev = adminStack[adminStack.length - 1];
            renderAdminScreen(prev.screen, prev.param, { fromPopState: true });
            return;
        }
        closeAdminModal();
    };

    const handlePopState = (state) => {
        if (state && state.modal === 'admin') {
            const targetDepth = Math.max(1, Number(state.depth || 1));
            if (adminStack.length > targetDepth) {
                adminStack = adminStack.slice(0, targetDepth);
            } else if (adminStack.length < targetDepth) {
                adminStack.push({ screen: state.screen, param: state.param ?? null });
            }
            if (adminStack.length > 0) {
                adminStack[adminStack.length - 1] = { screen: state.screen, param: state.param ?? null };
            }
            renderAdminScreen(state.screen, state.param ?? null, { fromPopState: true });
            return true;
        }
        // Se stavamo mostrando un modale admin e siamo tornati indietro allo stato precedente
        const container = getModalContainer();
        if (container && container.querySelector('.koda-admin-sheet')) {
            adminStack = [];
            container.innerHTML = '';
            // Se lo stato precedente era un modale di Koda (es. Impostazioni), lascia che app.js lo riapra
            if (state && state.modal) {
                return false;
            }
            return true;
        }
        adminStack = [];
        return false;
    };

    // Helper: monta un modale Koda dentro #modal-container e gestisce chiusura su backdrop
    const mountSheet = (id, html, { onClose } = {}) => {
        const container = getModalContainer();
        if (!container) return null;
        container.innerHTML = html;
        const overlay = document.getElementById(id);
        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    e.stopPropagation();
                    if (typeof onClose === 'function') onClose();
                    else closeAdminModal();
                }
            });
        }
        return overlay;
    };

    const confirmAdminAction = async ({ title, message, confirmText, cancelText }) => {
        const it = isIt();
        return Boolean(await showConfirmModal({
            title,
            message,
            icon: 'trash',
            confirmText: confirmText || (it ? 'Elimina' : 'Delete'),
            cancelText: cancelText || (it ? 'Annulla' : 'Cancel')
        }));
    };

    const requireAdmin = () => {
        if (isAdmin()) return true;
        showToast(isIt() ? 'Accesso riservato agli amministratori.' : 'Administrator access required.');
        openAdminLoginModal();
        return false;
    };

    // --- LOGIN MODAL NASCOSTO ---
    const openAdminLoginModal = (navOpts = {}) => {
        if (isAdmin()) {
            openAdminConsole(navOpts);
            return;
        }
        pushAdminHistory('login', null, navOpts);
        const it = isIt();
        const overlay = mountSheet('koda-admin-login-modal', `
            <div id="koda-admin-login-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Accesso Admin' : 'Admin Login'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-login-sheet">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <span class="koda-admin-badge">ADMIN</span>
                            <h2>${it ? 'Accesso riservato' : 'Restricted access'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-admin-login-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <form id="koda-admin-login-form" class="koda-sheet-body koda-admin-login-body" autocomplete="on">
                        <div class="koda-admin-login-hero">
                            <div class="koda-admin-login-emblem">${SHIELD_SVG}</div>
                            <div class="koda-admin-login-title">Koda <span>Admin</span></div>
                            <p class="koda-admin-login-sub">${it ? 'Accedi con il tuo account amministratore per gestire catalogo, classifiche e Cinema.' : 'Sign in with your administrator account to manage catalog, rankings, and Cinema.'}</p>
                        </div>
                        <div class="koda-admin-login-card">
                            <div class="koda-admin-field">
                                <label for="koda-admin-email">Email</label>
                                <input type="email" id="koda-admin-email" class="koda-input" required placeholder="admin@email.com" autocomplete="username">
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-admin-password">Password</label>
                                <div class="koda-admin-password-wrap">
                                    <input type="password" id="koda-admin-password" class="koda-input" required placeholder="••••••••" autocomplete="current-password">
                                    <button type="button" class="koda-admin-eye-btn" id="koda-admin-toggle-pw" aria-label="${it ? 'Mostra password' : 'Show password'}">${eyeIconSVG}</button>
                                </div>
                            </div>
                            <div id="koda-admin-login-error" class="koda-admin-error" hidden></div>
                            <div class="koda-modal-btn-row koda-admin-login-actions">
                                <button type="button" class="koda-btn-secondary" id="koda-admin-login-cancel">${it ? 'Annulla' : 'Cancel'}</button>
                                <button type="submit" class="koda-btn-primary" id="koda-admin-login-submit">${it ? 'Accedi' : 'Sign in'}</button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        `);
        if (!overlay) return;

        const emailInput = document.getElementById('koda-admin-email');
        const pwInput = document.getElementById('koda-admin-password');
        const toggleBtn = document.getElementById('koda-admin-toggle-pw');
        const errBox = document.getElementById('koda-admin-login-error');
        const submitBtn = document.getElementById('koda-admin-login-submit');

        document.getElementById('koda-admin-login-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-admin-login-cancel')?.addEventListener('click', closeAdminModal);

        toggleBtn?.addEventListener('click', () => {
            if (pwInput.type === 'password') {
                pwInput.type = 'text';
                toggleBtn.innerHTML = eyeSlashIconSVG;
            } else {
                pwInput.type = 'password';
                toggleBtn.innerHTML = eyeIconSVG;
            }
        });

        setTimeout(() => emailInput?.focus(), 60);

        document.getElementById('koda-admin-login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = emailInput.value.trim();
            const password = pwInput.value;
            if (!email || !password) return;

            errBox.hidden = true;
            submitBtn.disabled = true;
            submitBtn.textContent = it ? 'Accesso...' : 'Signing in...';

            try {
                const cred = await signInWithEmailAndPassword(auth, email, password);
                const ok = await verifyAdminUser(cred.user);
                if (!ok) {
                    await signOut(auth);
                    errBox.textContent = it ? 'Questo account non ha i permessi di amministratore.' : 'This account does not have admin privileges.';
                    errBox.hidden = false;
                    submitBtn.disabled = false;
                    submitBtn.textContent = it ? 'Accedi' : 'Sign in';
                    return;
                }
                adminState.isAdmin = true;
                adminState.uid = cred.user.uid;
                adminState.email = cred.user.email || email;
                notifyAdminChange();
                showToast(it ? 'Modalità Admin attiva' : 'Admin mode enabled');
                openAdminConsole({ replace: true });
            } catch (err) {
                console.error('[KodaAdmin] Login error:', err);
                const code = err?.code || '';
                let msg = it ? 'Credenziali non valide o errore di rete.' : 'Invalid credentials or network error.';
                if (code === 'auth/too-many-requests') {
                    msg = it ? 'Troppi tentativi falliti. Riprova tra qualche minuto.' : 'Too many attempts. Try again later.';
                }
                errBox.textContent = msg;
                errBox.hidden = false;
                submitBtn.disabled = false;
                submitBtn.textContent = it ? 'Accedi' : 'Sign in';
            }
        });
    };

    const logoutAdmin = async () => {
        const it = isIt();
        try {
            await signOut(auth);
        } catch (err) {
            console.error('[KodaAdmin] Logout error:', err);
        }
        adminState.isAdmin = false;
        adminState.uid = null;
        adminState.email = null;
        closeAdminModal();
        notifyAdminChange();
        showToast(it ? 'Modalità Admin disattivata' : 'Admin mode disabled');
    };

    // --- CONSOLE ADMIN UNIFICATA ---
    const openAdminConsole = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        pushAdminHistory('console', null, navOpts);
        const it = isIt();
        await ensureAllDataLoaded();

        const toolsCount = getTools().length;
        const rankingsCount = getRankings().length;
        const categoriesCount = getCategories().length;
        const videosCount = getVideos().length;

        const svg = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

        const tiles = [
            {
                id: 'add-tool',
                icon: svg('<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>'),
                title: it ? 'Aggiungi AI' : 'Add AI Tool',
                sub: it ? `${toolsCount} strumenti nel catalogo` : `${toolsCount} tools in catalog`
            },
            {
                id: 'manage-rankings',
                icon: svg('<path d="M5 19V11h4v8H5zM10 19V5h4v14h-4zM15 19v-6h4v6h-4z"/>'),
                title: it ? 'Classifiche TOP AI' : 'TOP AI Rankings',
                sub: it ? `${rankingsCount} classifiche attive` : `${rankingsCount} active rankings`
            },
            {
                id: 'manage-pricing',
                icon: svg('<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>'),
                title: it ? 'Prezzi in blocco' : 'Bulk Pricing',
                sub: it ? 'Imposta Gratuito, Freemium, Pagamento' : 'Set Free, Freemium, Paid in bulk'
            },
            {
                id: 'manage-categories',
                icon: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
                title: it ? 'Categorie' : 'Categories',
                sub: it ? `${categoriesCount} categorie visibili` : `${categoriesCount} visible categories`
            },
            {
                id: 'manage-alternatives',
                icon: svg('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
                title: it ? 'Alternative AI' : 'AI Alternatives',
                sub: it ? 'Collega le AI consigliate' : 'Link recommended alternatives'
            },
            {
                id: 'manage-videos',
                icon: svg('<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2.5"/>'),
                title: it ? 'Video Cinema' : 'Cinema Videos',
                sub: it ? `${videosCount} video (aggiungi, modifica, ordina)` : `${videosCount} videos (add, edit, reorder)`
            },
            {
                id: 'delete-multiple',
                icon: svg('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
                title: it ? 'Elimina AI multiple' : 'Bulk Delete AI',
                sub: it ? 'Seleziona e rimuovi più AI' : 'Select and delete multiple AIs',
                danger: true
            }
        ];

        const overlay = mountSheet('koda-admin-console-modal', `
            <div id="koda-admin-console-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="Console Admin">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <span class="koda-admin-badge">ADMIN</span>
                            <div style="min-width:0;">
                                <h2>${it ? 'Console Admin' : 'Admin Console'}</h2>
                                <div class="koda-admin-email">${escapeHTML(adminState.email || '')}</div>
                            </div>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-admin-console-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <div class="koda-admin-quick-search">
                            <input type="search" id="koda-admin-quick-edit-search" class="koda-input" placeholder="${it ? 'Cerca un\'AI per modificarla subito...' : 'Search an AI to edit immediately...'}">
                            <div id="koda-admin-quick-edit-results" class="koda-admin-quick-results" hidden></div>
                        </div>
                        <div class="koda-admin-console-grid">
                            ${tiles.map(tile => `
                                <button type="button" class="koda-admin-tile ${tile.danger ? 'is-danger' : ''}" data-admin-tile="${tile.id}">
                                    <span class="koda-admin-tile-icon">${tile.icon}</span>
                                    <span class="koda-admin-tile-text">
                                        <span class="koda-admin-tile-title">${escapeHTML(tile.title)}</span>
                                        <span class="koda-admin-tile-sub">${escapeHTML(tile.sub)}</span>
                                    </span>
                                </button>
                            `).join('')}
                        </div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-admin-logout-btn">${it ? 'Esci da Admin' : 'Exit Admin'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-admin-done-btn">${it ? 'Chiudi' : 'Close'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        document.getElementById('koda-admin-console-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-admin-done-btn')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-admin-logout-btn')?.addEventListener('click', logoutAdmin);

        const quickInput = document.getElementById('koda-admin-quick-edit-search');
        const quickResults = document.getElementById('koda-admin-quick-edit-results');
        quickInput?.addEventListener('input', () => {
            const q = quickInput.value.trim().toLowerCase();
            if (!q) {
                quickResults.hidden = true;
                quickResults.innerHTML = '';
                return;
            }
            const matches = getTools()
                .filter(t => (t.name || '').toLowerCase().includes(q))
                .slice(0, 6);
            if (!matches.length) {
                quickResults.innerHTML = `<div class="koda-admin-empty-sm">${it ? 'Nessuna AI trovata' : 'No AI found'}</div>`;
                quickResults.hidden = false;
                return;
            }
            quickResults.innerHTML = matches.map(tool => `
                <button type="button" class="koda-admin-quick-row" data-quick-edit-id="${escapeHTML(tool.id)}">
                    <img src="${safeImageSrc(tool.logoUrl)}" alt="">
                    <span class="koda-admin-quick-name">${escapeHTML(tool.name)}</span>
                    <span class="koda-admin-quick-cat">${escapeHTML(getTranslatedCategoryName(tool.category))}</span>
                </button>
            `).join('');
            quickResults.hidden = false;
        });

        quickResults?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-quick-edit-id]');
            if (btn) openEditGlobalToolModal(btn.dataset.quickEditId);
        });

        overlay.addEventListener('click', (e) => {
            const tile = e.target.closest('[data-admin-tile]');
            if (!tile) return;
            switch (tile.dataset.adminTile) {
                case 'add-tool': openAddGlobalToolModal(); break;
                case 'manage-rankings': openManageRankingsModal(); break;
                case 'manage-pricing': openManagePricingModal(); break;
                case 'manage-categories': openManageCategoriesModal(); break;
                case 'manage-alternatives': openManageAlternativesModal(); break;
                case 'manage-videos': openManageVideosModal(); break;
                case 'delete-multiple': openDeleteMultipleToolsModal(); break;
            }
        });
    };

    // =========================================================================
    // 1. AGGIUNGI / MODIFICA / ELIMINA AI (tools)
    // =========================================================================
    const renderSpecializationsHTML = (selected = []) => {
        const it = isIt();
        const normalized = normalizeToolSpecializations(selected);
        const byType = new Map(normalized.map(item => [item.type, item.capabilities]));
        return `
            <div class="koda-admin-spec-list">
                ${TOOL_SPECIALIZATION_DEFINITIONS.map(def => {
                    const caps = byType.get(def.type);
                    const checked = Boolean(caps);
                    return `
                        <div class="koda-admin-spec-row ${checked ? 'is-checked' : ''}" data-spec-row="${def.type}">
                            <label class="koda-admin-spec-main">
                                <input type="checkbox" class="koda-admin-spec-enable" data-spec-type="${def.type}" ${checked ? 'checked' : ''}>
                                <span class="koda-admin-spec-mark">${def.mark}</span>
                                <span class="koda-admin-spec-label">${escapeHTML(it ? def.it : def.en)}</span>
                            </label>
                            <div class="koda-admin-spec-caps">
                                <label class="koda-admin-cap-chip">
                                    <input type="checkbox" data-spec-cap="${def.type}:create" ${caps?.create ? 'checked' : ''} ${checked ? '' : 'disabled'}>
                                    <span>${it ? 'Crea' : 'Create'}</span>
                                </label>
                                <label class="koda-admin-cap-chip">
                                    <input type="checkbox" data-spec-cap="${def.type}:read" ${caps?.read ? 'checked' : ''} ${checked ? '' : 'disabled'}>
                                    <span>${it ? 'Legge' : 'Read'}</span>
                                </label>
                                <label class="koda-admin-cap-chip">
                                    <input type="checkbox" data-spec-cap="${def.type}:edit" ${caps?.edit ? 'checked' : ''} ${checked ? '' : 'disabled'}>
                                    <span>${it ? 'Modifica' : 'Edit'}</span>
                                </label>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    };

    const collectSpecializations = (rootEl) => {
        const result = [];
        TOOL_SPECIALIZATION_DEFINITIONS.forEach(def => {
            const enable = rootEl.querySelector(`.koda-admin-spec-enable[data-spec-type="${def.type}"]`);
            if (!enable || !enable.checked) return;
            result.push({
                type: def.type,
                capabilities: {
                    create: Boolean(rootEl.querySelector(`[data-spec-cap="${def.type}:create"]`)?.checked),
                    read: Boolean(rootEl.querySelector(`[data-spec-cap="${def.type}:read"]`)?.checked),
                    edit: Boolean(rootEl.querySelector(`[data-spec-cap="${def.type}:edit"]`)?.checked)
                }
            });
        });
        return result;
    };

    const collectFeatures = () => {
        const readRows = (id) => (document.getElementById(id)?.value || '')
            .split(/\r?\n/)
            .map(v => v.trim());
        const itRows = readRows('koda-tool-features-it');
        const enRows = readRows('koda-tool-features-en');
        return Array.from({ length: Math.max(itRows.length, enRows.length) }, (_, i) => {
            const itVal = itRows[i] || enRows[i] || '';
            const enVal = enRows[i] || itRows[i] || '';
            return (itVal || enVal) ? { label: { it: itVal, en: enVal } } : null;
        }).filter(Boolean);
    };

    const openToolEditorModal = async (toolId = null, navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        const it = isIt();
        const tools = getTools();
        const categories = getCategories();
        const tool = toolId ? tools.find(t => String(t.id) === String(toolId)) : null;
        if (toolId && !tool) {
            showToast(it ? 'AI non trovata.' : 'AI tool not found.');
            return;
        }
        pushAdminHistory('tool-editor', toolId ?? null, navOpts);
        const isEdit = Boolean(tool);
        const descIt = typeof tool?.description === 'object' ? (tool.description.it || '') : (tool?.description || '');
        const descEn = typeof tool?.description === 'object' ? (tool.description.en || '') : '';
        const featureEntries = normalizeToolKeyFeatureEntries(tool?.keyFeatures);
        const currentCategory = tool?.category || (categories[0]?.id || 'Multimodali');
        const countryOptions = ['USA', 'Cina', 'Europe', 'Global'];
        const currentCountry = tool?.country || 'USA';
        if (currentCountry && !countryOptions.includes(currentCountry)) countryOptions.push(currentCountry);

        const sortedToolsForAlt = [...tools]
            .filter(t => !isEdit || t.id !== tool.id)
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        const overlay = mountSheet('koda-admin-tool-modal', `
            <div id="koda-admin-tool-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${isEdit ? (it ? 'Modifica AI' : 'Edit AI') : (it ? 'Aggiungi AI' : 'Add AI')}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-admin-tool-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${isEdit ? `${it ? 'Modifica' : 'Edit'} ${escapeHTML(tool.name)}` : (it ? 'Aggiungi nuova AI' : 'Add new AI')}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-admin-tool-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body koda-admin-form" id="koda-admin-tool-form">
                        <div class="koda-admin-two-col">
                            <div class="koda-admin-field">
                                <label for="koda-tool-name">${it ? 'Nome AI' : 'AI Name'} *</label>
                                <input type="text" id="koda-tool-name" class="koda-input" value="${escapeHTML(tool?.name || '')}" placeholder="es. Claude">
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-tool-category">${it ? 'Categoria' : 'Category'} *</label>
                                <select id="koda-tool-category" class="koda-input">
                                    ${categories.map(c => `<option value="${escapeHTML(c.id)}" ${c.id === currentCategory ? 'selected' : ''}>${escapeHTML(c.name[it ? 'it' : 'en'] || c.id)}</option>`).join('')}
                                    ${!categories.some(c => c.id === currentCategory) ? `<option value="${escapeHTML(currentCategory)}" selected>${escapeHTML(currentCategory)}</option>` : ''}
                                </select>
                            </div>
                        </div>

                        <div class="koda-admin-two-col">
                            <div class="koda-admin-field">
                                <label for="koda-tool-website">${it ? 'Sito Web (URL)' : 'Website URL'} *</label>
                                <input type="url" id="koda-tool-website" class="koda-input" value="${escapeHTML(tool?.website || '')}" placeholder="https://...">
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-tool-logo">${it ? 'Logo (URL)' : 'Logo URL'} *</label>
                                <div class="koda-admin-logo-input-wrap">
                                    <img id="koda-tool-logo-preview" class="koda-admin-logo-preview" src="${tool?.logoUrl ? safeImageSrc(tool.logoUrl) : ''}" alt="" ${tool?.logoUrl ? '' : 'hidden'}>
                                    <input type="url" id="koda-tool-logo" class="koda-input" value="${escapeHTML(tool?.logoUrl || '')}" placeholder="https://...">
                                </div>
                            </div>
                        </div>

                        <div class="koda-admin-two-col">
                            <div class="koda-admin-field">
                                <label for="koda-tool-desc-it">${it ? 'Descrizione (IT)' : 'Description (IT)'} *</label>
                                <textarea id="koda-tool-desc-it" class="koda-input koda-admin-textarea" rows="3" placeholder="${it ? 'Breve descrizione in italiano...' : 'Italian description...'}">${escapeHTML(descIt)}</textarea>
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-tool-desc-en">${it ? 'Descrizione (EN)' : 'Description (EN)'} *</label>
                                <textarea id="koda-tool-desc-en" class="koda-input koda-admin-textarea" rows="3" placeholder="${it ? 'Breve descrizione in inglese...' : 'English description...'}">${escapeHTML(descEn)}</textarea>
                            </div>
                        </div>

                        <div class="koda-admin-three-col">
                            <div class="koda-admin-field">
                                <label for="koda-tool-country">${it ? 'Nazione' : 'Country'}</label>
                                <select id="koda-tool-country" class="koda-input">
                                    ${countryOptions.map(c => `<option value="${escapeHTML(c)}" ${c === currentCountry ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('')}
                                </select>
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-tool-pricing">${it ? 'Prezzo' : 'Pricing'}</label>
                                <select id="koda-tool-pricing" class="koda-input">
                                    <option value="" ${!tool?.pricing ? 'selected' : ''}>${it ? 'Non specificato' : 'Unspecified'}</option>
                                    <option value="free" ${tool?.pricing === 'free' ? 'selected' : ''}>${it ? 'Gratuito' : 'Free'}</option>
                                    <option value="freemium" ${tool?.pricing === 'freemium' ? 'selected' : ''}>Freemium</option>
                                    <option value="paid" ${tool?.pricing === 'paid' ? 'selected' : ''}>${it ? 'A Pagamento' : 'Paid'}</option>
                                </select>
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-tool-rec">${it ? 'Alternativa consigliata' : 'Recommended alternative'}</label>
                                <select id="koda-tool-rec" class="koda-input">
                                    <option value="">${it ? 'Nessuna' : 'None'}</option>
                                    ${sortedToolsForAlt.map(t => `<option value="${escapeHTML(t.id)}" ${tool?.recommendationId === t.id ? 'selected' : ''}>${escapeHTML(t.name)}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <label class="koda-admin-switch-row">
                            <input type="checkbox" id="koda-tool-featured" ${tool?.isFeatured ? 'checked' : ''}>
                            <span>${it ? 'Mostra in "AI in evidenza" (TOP AI)' : 'Show in "Featured AI" (TOP AI)'}</span>
                        </label>

                        <details class="koda-admin-accordion" ${normalizeToolSpecializations(tool?.specializations).length ? 'open' : ''}>
                            <summary>${it ? 'Specializzazioni e capacità' : 'Specializations & capabilities'}</summary>
                            ${renderSpecializationsHTML(tool?.specializations)}
                        </details>

                        <details class="koda-admin-accordion" ${featureEntries.length ? 'open' : ''}>
                            <summary>${it ? 'Key Features (IT / EN)' : 'Key Features (IT / EN)'}</summary>
                            <p class="koda-admin-hint">${it ? 'Una feature per riga, mantenendo allineate le righe tra Italiano e Inglese.' : 'One feature per line, keeping Italian and English rows aligned.'}</p>
                            <div class="koda-admin-two-col">
                                <div class="koda-admin-field">
                                    <label for="koda-tool-features-it">Italiano</label>
                                    <textarea id="koda-tool-features-it" class="koda-input koda-admin-textarea" rows="5" placeholder="Progetti&#10;App desktop">${escapeHTML(featureEntries.map(f => f.it).join('\n'))}</textarea>
                                </div>
                                <div class="koda-admin-field">
                                    <label for="koda-tool-features-en">English</label>
                                    <textarea id="koda-tool-features-en" class="koda-input koda-admin-textarea" rows="5" placeholder="Projects&#10;Desktop app">${escapeHTML(featureEntries.map(f => f.en).join('\n'))}</textarea>
                                </div>
                            </div>
                        </details>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        ${isEdit
                            ? `<button type="button" class="koda-btn-secondary koda-btn-danger-outline" id="koda-tool-delete-btn">${it ? 'Elimina AI' : 'Delete AI'}</button>`
                            : `<button type="button" class="koda-btn-secondary" id="koda-tool-cancel-btn">${it ? 'Annulla' : 'Cancel'}</button>`}
                        <button type="button" class="koda-btn-primary" id="koda-tool-save-btn">${isEdit ? (it ? 'Salva modifiche' : 'Save changes') : (it ? 'Aggiungi AI' : 'Add AI')}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const formRoot = document.getElementById('koda-admin-tool-form');
        const logoInput = document.getElementById('koda-tool-logo');
        const logoPreview = document.getElementById('koda-tool-logo-preview');

        logoInput?.addEventListener('input', () => {
            const val = logoInput.value.trim();
            if (val) {
                logoPreview.src = safeImageSrc(val);
                logoPreview.hidden = false;
            } else {
                logoPreview.hidden = true;
            }
        });

        formRoot?.addEventListener('change', (e) => {
            const enableCb = e.target.closest('.koda-admin-spec-enable');
            if (!enableCb) return;
            const row = enableCb.closest('.koda-admin-spec-row');
            const checked = enableCb.checked;
            row.classList.toggle('is-checked', checked);
            row.querySelectorAll('[data-spec-cap]').forEach(cb => {
                cb.disabled = !checked;
                if (!checked) cb.checked = false;
            });
        });

        document.getElementById('koda-admin-tool-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-admin-tool-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-tool-cancel-btn')?.addEventListener('click', goAdminBack);

        document.getElementById('koda-tool-delete-btn')?.addEventListener('click', async () => {
            const ok = await confirmAdminAction({
                title: it ? 'Elimina AI' : 'Delete AI',
                message: it ? `Vuoi eliminare definitivamente "${tool.name}" dal database?` : `Permanently delete "${tool.name}" from the database?`,
                confirmText: it ? 'Elimina' : 'Delete',
                cancelText: it ? 'Annulla' : 'Cancel'
            });
            if (!ok) return;
            try {
                await deleteDoc(doc(db, 'tools', tool.id));
                await reloadData('tools');
                showToast(it ? 'AI eliminata!' : 'AI deleted!');
                goAdminBack();
            } catch (err) {
                console.error('[KodaAdmin] Delete tool error:', err);
                showToast(`Errore: ${err.message}`);
            }
        });

        document.getElementById('koda-tool-save-btn')?.addEventListener('click', async () => {
            const saveBtn = document.getElementById('koda-tool-save-btn');
            const name = document.getElementById('koda-tool-name').value.trim();
            const descItVal = document.getElementById('koda-tool-desc-it').value.trim();
            const descEnVal = document.getElementById('koda-tool-desc-en').value.trim();
            const website = document.getElementById('koda-tool-website').value.trim();
            const logoUrl = document.getElementById('koda-tool-logo').value.trim();
            const category = document.getElementById('koda-tool-category').value;
            const country = document.getElementById('koda-tool-country').value;
            const pricingRaw = document.getElementById('koda-tool-pricing').value;
            const recommendationId = document.getElementById('koda-tool-rec').value || null;
            const isFeatured = Boolean(document.getElementById('koda-tool-featured').checked);
            const specializations = collectSpecializations(formRoot);
            const keyFeatures = collectFeatures();

            if (!name || !descItVal || !descEnVal || !website || !logoUrl) {
                showToast(it ? 'Compila nome, descrizioni IT/EN, sito web e logo.' : 'Please fill name, IT/EN descriptions, website, and logo.');
                return;
            }

            const payload = {
                name,
                description: { it: descItVal, en: descEnVal },
                website,
                logoUrl,
                category,
                country,
                pricing: pricingRaw || null,
                recommendationId,
                isFeatured,
                specializations,
                keyFeatures
            };

            saveBtn.disabled = true;
            try {
                if (isEdit) {
                    await updateDoc(doc(db, 'tools', tool.id), payload);
                    showToast(it ? 'AI aggiornata con successo!' : 'AI updated successfully!');
                } else {
                    await addDoc(collection(db, 'tools'), { ...payload, createdAt: serverTimestamp() });
                    showToast(it ? 'Nuova AI aggiunta!' : 'New AI added!');
                }
                await reloadData('tools');
                goAdminBack();
            } catch (err) {
                console.error('[KodaAdmin] Save tool error:', err);
                showToast(`Errore: ${err.message}`);
                saveBtn.disabled = false;
            }
        });
    };

    const openAddGlobalToolModal = (navOpts) => openToolEditorModal(null, navOpts);
    const openEditGlobalToolModal = (toolId, navOpts) => openToolEditorModal(toolId, navOpts);

    // =========================================================================
    // 2. GESTISCI CLASSIFICHE TOP AI (rankings)
    // =========================================================================
    const openManageRankingsModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('rankings', null, navOpts);
        const it = isIt();
        const rankings = getRankings();

        const overlay = mountSheet('koda-admin-rankings-modal', `
            <div id="koda-admin-rankings-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Gestisci Classifiche' : 'Manage Rankings'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-rank-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Classifiche TOP AI' : 'TOP AI Rankings'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-rank-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <div class="koda-admin-list" id="koda-admin-rankings-list">
                            ${rankings.length ? rankings.map(r => `
                                <div class="koda-admin-manage-row has-action-pills">
                                    <div class="koda-admin-manage-info">
                                        <div class="koda-admin-manage-title">${escapeHTML(it ? (r.title_it || r.title_en) : (r.title_en || r.title_it))}</div>
                                        <div class="koda-admin-manage-sub">${escapeHTML(getTranslatedCategoryName(r.category))} · ${(r.toolIds || []).length} AI</div>
                                    </div>
                                    <div class="koda-admin-row-actions">
                                        <button type="button" class="koda-admin-chip-btn" data-edit-ranking="${escapeHTML(r.id)}">${it ? 'Modifica' : 'Edit'}</button>
                                        <button type="button" class="koda-admin-chip-btn is-danger" data-delete-ranking="${escapeHTML(r.id)}">${it ? 'Elimina' : 'Delete'}</button>
                                    </div>
                                </div>
                            `).join('') : `<div class="koda-admin-empty">${it ? 'Nessuna classifica presente.' : 'No rankings found.'}</div>`}
                        </div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-rank-console">${it ? 'Console' : 'Console'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-rank-add">${it ? 'Nuova classifica' : 'New ranking'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        document.getElementById('koda-rank-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-rank-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-rank-console')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-rank-add')?.addEventListener('click', () => openEditRankingModal(null));

        overlay.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('[data-edit-ranking]');
            if (editBtn) {
                openEditRankingModal(editBtn.dataset.editRanking);
                return;
            }
            const delBtn = e.target.closest('[data-delete-ranking]');
            if (delBtn) {
                const rid = delBtn.dataset.deleteRanking;
                const rk = rankings.find(r => r.id === rid);
                const ok = await confirmAdminAction({
                    title: it ? 'Elimina classifica' : 'Delete ranking',
                    message: it ? `Eliminare "${rk?.title_it || ''}"?` : `Delete "${rk?.title_en || ''}"?`,
                    confirmText: it ? 'Elimina' : 'Delete',
                    cancelText: it ? 'Annulla' : 'Cancel'
                });
                if (!ok) return;
                try {
                    await deleteDoc(doc(db, 'rankings', rid));
                    await reloadData('rankings');
                    showToast(it ? 'Classifica eliminata!' : 'Ranking deleted!');
                    openManageRankingsModal();
                } catch (err) {
                    console.error('[KodaAdmin] Delete ranking error:', err);
                    showToast(`Errore: ${err.message}`);
                }
            }
        });
    };

    const openEditRankingModal = async (rankingId = null, navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('ranking-editor', rankingId ?? null, navOpts);
        const it = isIt();
        const tools = getTools();
        const categories = getCategories();
        const ranking = rankingId ? getRankings().find(r => r.id === rankingId) : null;
        const isEdit = Boolean(ranking);

        let selectedIds = [...(ranking?.toolIds || [])];
        const currentCategory = ranking?.category || (categories[0]?.id || 'Multimodali');

        const overlay = mountSheet('koda-admin-edit-ranking-modal', `
            <div id="koda-admin-edit-ranking-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${isEdit ? (it ? 'Modifica Classifica' : 'Edit Ranking') : (it ? 'Nuova Classifica' : 'New Ranking')}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-edit-rank-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${isEdit ? (it ? 'Modifica classifica' : 'Edit ranking') : (it ? 'Nuova classifica' : 'New ranking')}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-edit-rank-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body koda-admin-form">
                        <div class="koda-admin-two-col">
                            <div class="koda-admin-field">
                                <label for="koda-rank-title-it">${it ? 'Titolo (IT)' : 'Title (IT)'} *</label>
                                <input type="text" id="koda-rank-title-it" class="koda-input" value="${escapeHTML(ranking?.title_it || '')}" placeholder="es. Migliori AI per Testo">
                            </div>
                            <div class="koda-admin-field">
                                <label for="koda-rank-title-en">${it ? 'Titolo (EN)' : 'Title (EN)'} *</label>
                                <input type="text" id="koda-rank-title-en" class="koda-input" value="${escapeHTML(ranking?.title_en || '')}" placeholder="e.g. Best Text AIs">
                            </div>
                        </div>

                        <div class="koda-admin-field">
                            <label for="koda-rank-category">${it ? 'Categoria filtro' : 'Filter category'} *</label>
                            <select id="koda-rank-category" class="koda-input">
                                ${categories.map(c => `<option value="${escapeHTML(c.id)}" ${c.id === currentCategory ? 'selected' : ''}>${escapeHTML(c.name[it ? 'it' : 'en'] || c.id)}</option>`).join('')}
                                ${!categories.some(c => c.id === currentCategory) ? `<option value="${escapeHTML(currentCategory)}" selected>${escapeHTML(currentCategory)}</option>` : ''}
                            </select>
                        </div>

                        <div class="koda-admin-field">
                            <label>${it ? 'AI in classifica (max 3 — trascina per ordinare)' : 'Ranked AIs (max 3 — drag to reorder)'}</label>
                            <div id="koda-rank-selected-list" class="koda-admin-list"></div>
                        </div>

                        <div class="koda-admin-field">
                            <label for="koda-rank-search">${it ? 'Aggiungi AI alla classifica' : 'Add AI to ranking'}</label>
                            <input type="search" id="koda-rank-search" class="koda-input" placeholder="${it ? 'Cerca un\'AI per nome...' : 'Search AI by name...'}">
                            <div id="koda-rank-search-results" class="koda-admin-quick-results" hidden></div>
                        </div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-edit-rank-cancel">${it ? 'Annulla' : 'Cancel'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-edit-rank-save">${it ? 'Salva classifica' : 'Save ranking'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const selectedEl = document.getElementById('koda-rank-selected-list');
        const searchInput = document.getElementById('koda-rank-search');
        const resultsEl = document.getElementById('koda-rank-search-results');

        let sortableInstance = null;

        const renderSelected = () => {
            if (!selectedIds.length) {
                selectedEl.innerHTML = `<div class="koda-admin-empty-sm">${it ? 'Nessuna AI selezionata. Cercane fino a 3 qui sotto.' : 'No AI selected. Search up to 3 below.'}</div>`;
                return;
            }
            selectedEl.innerHTML = selectedIds.map((id, idx) => {
                const tool = tools.find(t => t.id === id);
                if (!tool) return '';
                return `
                    <div class="koda-admin-manage-row koda-admin-drag-row" data-rank-tool-id="${escapeHTML(tool.id)}">
                        <span class="koda-admin-drag-handle" aria-hidden="true">${GRIP_SVG}</span>
                        <span class="koda-admin-rank-num">${idx + 1}</span>
                        <img src="${safeImageSrc(tool.logoUrl)}" class="koda-admin-row-thumb" alt="">
                        <div class="koda-admin-manage-info">
                            <div class="koda-admin-manage-title">${escapeHTML(tool.name)}</div>
                        </div>
                        <div class="koda-admin-row-actions">
                            <button type="button" class="koda-admin-icon-btn is-danger" data-remove-rank-id="${escapeHTML(tool.id)}" aria-label="${it ? 'Rimuovi' : 'Remove'}">×</button>
                        </div>
                    </div>
                `;
            }).join('');

            // La libreria si scarica solo quando serve: appena pronta, ridisegna con il trascinamento
            if (!window.Sortable) window.kodaLoadSortable?.().then(() => { if (selectedEl.isConnected) renderSelected(); }).catch(() => {});
            if (window.Sortable) {
                if (sortableInstance) sortableInstance.destroy();
                sortableInstance = window.Sortable.create(selectedEl, {
                    animation: 160,
                    filter: 'button',
                    preventOnFilter: false,
                    ghostClass: 'koda-sortable-ghost',
                    chosenClass: 'koda-sortable-chosen',
                    dragClass: 'koda-sortable-drag',
                    onEnd: () => {
                        selectedIds = Array.from(selectedEl.querySelectorAll('[data-rank-tool-id]'))
                            .map(el => el.dataset.rankToolId);
                        renderSelected();
                    }
                });
            }
        };

        renderSelected();

        selectedEl.addEventListener('click', (e) => {
            const rem = e.target.closest('[data-remove-rank-id]');
            if (rem) {
                selectedIds = selectedIds.filter(id => id !== rem.dataset.removeRankId);
                renderSelected();
            }
        });

        searchInput.addEventListener('input', () => {
            const q = searchInput.value.trim().toLowerCase();
            if (!q) {
                resultsEl.hidden = true;
                resultsEl.innerHTML = '';
                return;
            }
            const matches = tools
                .filter(t => !selectedIds.includes(t.id) && (t.name || '').toLowerCase().includes(q))
                .slice(0, 8);
            if (!matches.length) {
                resultsEl.innerHTML = `<div class="koda-admin-empty-sm">${it ? 'Nessuna AI trovata' : 'No AI found'}</div>`;
                resultsEl.hidden = false;
                return;
            }
            resultsEl.innerHTML = matches.map(tool => `
                <button type="button" class="koda-admin-quick-row" data-add-rank-tool="${escapeHTML(tool.id)}">
                    <img src="${safeImageSrc(tool.logoUrl)}" alt="">
                    <span class="koda-admin-quick-name">${escapeHTML(tool.name)}</span>
                    <span class="koda-admin-quick-cat">${escapeHTML(getTranslatedCategoryName(tool.category))}</span>
                </button>
            `).join('');
            resultsEl.hidden = false;
        });

        resultsEl.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-rank-tool]');
            if (!btn) return;
            if (selectedIds.length >= 3) {
                showToast(it ? 'Puoi inserire al massimo 3 AI per classifica.' : 'Maximum 3 AIs per ranking.');
                return;
            }
            selectedIds.push(btn.dataset.addRankTool);
            searchInput.value = '';
            resultsEl.hidden = true;
            resultsEl.innerHTML = '';
            renderSelected();
        });

        document.getElementById('koda-edit-rank-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-edit-rank-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-edit-rank-cancel')?.addEventListener('click', goAdminBack);

        document.getElementById('koda-edit-rank-save')?.addEventListener('click', async () => {
            const saveBtn = document.getElementById('koda-edit-rank-save');
            const title_it = document.getElementById('koda-rank-title-it').value.trim();
            const title_en = document.getElementById('koda-rank-title-en').value.trim();
            const category = document.getElementById('koda-rank-category').value.trim();

            if (!title_it || !title_en || !category || !selectedIds.length) {
                showToast(it ? 'Compila titoli IT/EN, categoria e seleziona almeno 1 AI.' : 'Fill IT/EN titles, category, and select at least 1 AI.');
                return;
            }

            saveBtn.disabled = true;
            const payload = { title_it, title_en, category, toolIds: selectedIds };
            try {
                if (isEdit) {
                    await updateDoc(doc(db, 'rankings', ranking.id), payload);
                    showToast(it ? 'Classifica aggiornata!' : 'Ranking updated!');
                } else {
                    await addDoc(collection(db, 'rankings'), payload);
                    showToast(it ? 'Classifica creata!' : 'Ranking created!');
                }
                await reloadData('rankings');
                goAdminBack();
            } catch (err) {
                console.error('[KodaAdmin] Save ranking error:', err);
                showToast(`Errore: ${err.message}`);
                saveBtn.disabled = false;
            }
        });
    };

    // =========================================================================
    // 3. GESTISCI PREZZI IN BLOCCO (tools.pricing)
    // =========================================================================
    const openManagePricingModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('pricing', null, navOpts);
        const it = isIt();
        const categories = getCategories();
        let activeCat = 'all';
        let queryText = '';
        const selected = new Set();

        const overlay = mountSheet('koda-admin-pricing-modal', `
            <div id="koda-admin-pricing-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Prezzi in blocco' : 'Bulk Pricing'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-price-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Prezzi in blocco' : 'Bulk Pricing'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-price-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <input type="search" id="koda-price-search" class="koda-input" placeholder="${it ? 'Cerca AI...' : 'Search AI...'}">
                        <div class="koda-admin-pills" id="koda-price-cats">
                            <button type="button" class="pill-btn active" data-price-cat="all">${it ? 'Tutte' : 'All'}</button>
                            ${categories.map(c => `<button type="button" class="pill-btn" data-price-cat="${escapeHTML(c.id)}">${escapeHTML(c.name[it ? 'it' : 'en'] || c.id)}</button>`).join('')}
                        </div>
                        <div class="koda-admin-select-bar">
                            <label class="koda-admin-check-label">
                                <input type="checkbox" id="koda-price-select-all">
                                <span>${it ? 'Seleziona tutte le visibili' : 'Select all visible'}</span>
                            </label>
                            <span id="koda-price-count" class="koda-admin-count">0 ${it ? 'selezionate' : 'selected'}</span>
                        </div>
                        <div class="koda-admin-list" id="koda-price-list"></div>
                    </div>
                    <div class="koda-sheet-footer koda-admin-pricing-footer">
                        <button type="button" class="koda-admin-price-btn is-free" data-apply-pricing="free" disabled>${it ? 'Gratuito' : 'Free'}</button>
                        <button type="button" class="koda-admin-price-btn is-freemium" data-apply-pricing="freemium" disabled>Freemium</button>
                        <button type="button" class="koda-admin-price-btn is-paid" data-apply-pricing="paid" disabled>${it ? 'A Pagamento' : 'Paid'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const listEl = document.getElementById('koda-price-list');
        const selectAllCb = document.getElementById('koda-price-select-all');
        const countEl = document.getElementById('koda-price-count');
        const applyBtns = Array.from(overlay.querySelectorAll('[data-apply-pricing]'));

        const getVisibleTools = () => getTools()
            .filter(t => activeCat === 'all' || t.category === activeCat)
            .filter(t => !queryText || (t.name || '').toLowerCase().includes(queryText))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        const syncControls = (visibleTools) => {
            countEl.textContent = `${selected.size} ${it ? 'selezionate' : 'selected'}`;
            applyBtns.forEach(btn => { btn.disabled = selected.size === 0; });
            selectAllCb.checked = visibleTools.length > 0 && visibleTools.every(t => selected.has(t.id));
        };

        const renderList = () => {
            const visible = getVisibleTools();
            if (!visible.length) {
                listEl.innerHTML = `<div class="koda-admin-empty">${it ? 'Nessuna AI in questo filtro.' : 'No AI in this filter.'}</div>`;
                syncControls(visible);
                return;
            }
            listEl.innerHTML = visible.map(tool => `
                <label class="koda-admin-select-row ${selected.has(tool.id) ? 'is-selected' : ''}">
                    <input type="checkbox" class="koda-price-cb" value="${escapeHTML(tool.id)}" ${selected.has(tool.id) ? 'checked' : ''}>
                    <img src="${safeImageSrc(tool.logoUrl)}" class="koda-admin-row-thumb" alt="">
                    <div class="koda-admin-manage-info">
                        <div class="koda-admin-manage-title">${escapeHTML(tool.name)}</div>
                        <div class="koda-admin-manage-sub">${escapeHTML(getTranslatedCategoryName(tool.category))}</div>
                    </div>
                    <div class="koda-admin-row-badge">${getPricingBadgeHTML(tool.pricing) || `<span class="koda-admin-unset">—</span>`}</div>
                </label>
            `).join('');
            syncControls(visible);
        };

        renderList();

        document.getElementById('koda-price-search')?.addEventListener('input', (e) => {
            queryText = e.target.value.trim().toLowerCase();
            renderList();
        });

        document.getElementById('koda-price-cats')?.addEventListener('click', (e) => {
            const pill = e.target.closest('[data-price-cat]');
            if (!pill) return;
            activeCat = pill.dataset.priceCat;
            overlay.querySelectorAll('[data-price-cat]').forEach(p => p.classList.toggle('active', p === pill));
            renderList();
        });

        selectAllCb.addEventListener('change', () => {
            const visible = getVisibleTools();
            visible.forEach(t => {
                if (selectAllCb.checked) selected.add(t.id);
                else selected.delete(t.id);
            });
            renderList();
        });

        listEl.addEventListener('change', (e) => {
            const cb = e.target.closest('.koda-price-cb');
            if (!cb) return;
            if (cb.checked) selected.add(cb.value);
            else selected.delete(cb.value);
            cb.closest('.koda-admin-select-row')?.classList.toggle('is-selected', cb.checked);
            syncControls(getVisibleTools());
        });

        applyBtns.forEach(btn => {
            btn.addEventListener('click', async () => {
                if (selected.size === 0) return;
                const pricingVal = btn.dataset.applyPricing;
                applyBtns.forEach(b => { b.disabled = true; });
                try {
                    const ids = Array.from(selected);
                    await commitChunkedBatch(db, ids.map(id => (batch) => {
                        batch.update(doc(db, 'tools', id), { pricing: pricingVal });
                    }));
                    await reloadData('tools');
                    selected.clear();
                    showToast(it ? `Prezzo aggiornato per ${ids.length} AI!` : `Pricing updated for ${ids.length} AIs!`);
                    renderList();
                } catch (err) {
                    console.error('[KodaAdmin] Bulk pricing error:', err);
                    showToast(`Errore: ${err.message}`);
                    syncControls(getVisibleTools());
                }
            });
        });

        document.getElementById('koda-price-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-price-back')?.addEventListener('click', goAdminBack);
    };

    // =========================================================================
    // 4. ELIMINA AI MULTIPLE (tools)
    // =========================================================================
    const openDeleteMultipleToolsModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('bulk-delete', null, navOpts);
        const it = isIt();
        let queryText = '';
        const selected = new Set();

        const overlay = mountSheet('koda-admin-bulk-del-modal', `
            <div id="koda-admin-bulk-del-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Elimina AI multiple' : 'Bulk Delete AI'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-bdel-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Elimina AI multiple' : 'Bulk Delete AI'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-bdel-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <input type="search" id="koda-bdel-search" class="koda-input" placeholder="${it ? 'Cerca AI da eliminare...' : 'Search AI to delete...'}">
                        <div class="koda-admin-select-bar">
                            <label class="koda-admin-check-label">
                                <input type="checkbox" id="koda-bdel-select-all">
                                <span>${it ? 'Seleziona tutte le visibili' : 'Select all visible'}</span>
                            </label>
                            <span id="koda-bdel-count" class="koda-admin-count">0 ${it ? 'selezionate' : 'selected'}</span>
                        </div>
                        <div class="koda-admin-list" id="koda-bdel-list"></div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-bdel-cancel">${it ? 'Annulla' : 'Cancel'}</button>
                        <button type="button" class="koda-btn-primary koda-btn-danger-fill" id="koda-bdel-confirm" disabled>${it ? 'Elimina selezionate' : 'Delete selected'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const listEl = document.getElementById('koda-bdel-list');
        const selectAllCb = document.getElementById('koda-bdel-select-all');
        const countEl = document.getElementById('koda-bdel-count');
        const confirmBtn = document.getElementById('koda-bdel-confirm');

        const getVisible = () => getTools()
            .filter(t => !queryText || (t.name || '').toLowerCase().includes(queryText))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        const syncControls = (visible) => {
            countEl.textContent = `${selected.size} ${it ? 'selezionate' : 'selected'}`;
            confirmBtn.disabled = selected.size === 0;
            confirmBtn.textContent = selected.size > 0
                ? `${it ? 'Elimina' : 'Delete'} (${selected.size})`
                : (it ? 'Elimina selezionate' : 'Delete selected');
            selectAllCb.checked = visible.length > 0 && visible.every(t => selected.has(t.id));
        };

        const renderList = () => {
            const visible = getVisible();
            if (!visible.length) {
                listEl.innerHTML = `<div class="koda-admin-empty">${it ? 'Nessuna AI trovata.' : 'No AI found.'}</div>`;
                syncControls(visible);
                return;
            }
            listEl.innerHTML = visible.map(tool => `
                <label class="koda-admin-select-row ${selected.has(tool.id) ? 'is-selected is-danger' : ''}">
                    <input type="checkbox" class="koda-bdel-cb" value="${escapeHTML(tool.id)}" ${selected.has(tool.id) ? 'checked' : ''}>
                    <img src="${safeImageSrc(tool.logoUrl)}" class="koda-admin-row-thumb" alt="">
                    <div class="koda-admin-manage-info">
                        <div class="koda-admin-manage-title">${escapeHTML(tool.name)}</div>
                        <div class="koda-admin-manage-sub">${escapeHTML(getTranslatedCategoryName(tool.category))}</div>
                    </div>
                </label>
            `).join('');
            syncControls(visible);
        };

        renderList();

        document.getElementById('koda-bdel-search')?.addEventListener('input', (e) => {
            queryText = e.target.value.trim().toLowerCase();
            renderList();
        });

        selectAllCb.addEventListener('change', () => {
            const visible = getVisible();
            visible.forEach(t => {
                if (selectAllCb.checked) selected.add(t.id);
                else selected.delete(t.id);
            });
            renderList();
        });

        listEl.addEventListener('change', (e) => {
            const cb = e.target.closest('.koda-bdel-cb');
            if (!cb) return;
            if (cb.checked) selected.add(cb.value);
            else selected.delete(cb.value);
            const row = cb.closest('.koda-admin-select-row');
            row?.classList.toggle('is-selected', cb.checked);
            row?.classList.toggle('is-danger', cb.checked);
            syncControls(getVisible());
        });

        confirmBtn.addEventListener('click', async () => {
            if (!selected.size) return;
            const ids = Array.from(selected);
            const ok = await confirmAdminAction({
                title: it ? 'Elimina AI multiple' : 'Bulk Delete AI',
                message: it ? `Vuoi eliminare definitivamente ${ids.length} AI dal database? L'azione non è reversibile.` : `Permanently delete ${ids.length} AIs from the database? This cannot be undone.`,
                confirmText: it ? 'Elimina' : 'Delete',
                cancelText: it ? 'Annulla' : 'Cancel'
            });
            if (!ok) return;
            try {
                await commitChunkedBatch(db, ids.map(id => (batch) => {
                    batch.delete(doc(db, 'tools', id));
                }));
                await reloadData('tools');
                showToast(it ? `${ids.length} AI eliminate!` : `${ids.length} AIs deleted!`);
                openDeleteMultipleToolsModal();
            } catch (err) {
                console.error('[KodaAdmin] Bulk delete error:', err);
                showToast(`Errore: ${err.message}`);
            }
        });

        document.getElementById('koda-bdel-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-bdel-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-bdel-cancel')?.addEventListener('click', goAdminBack);
    };

    // =========================================================================
    // 5. GESTISCI CATEGORIE (categories)
    // =========================================================================
    const openManageCategoriesModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('categories', null, navOpts);
        const it = isIt();
        const categories = getCategories();
        const builtIns = getBuiltInCategories();
        const effectiveBuiltIns = getEffectiveBuiltIns();
        const hiddenBuiltIns = effectiveBuiltIns.filter(c => c.hidden);
        const tools = getTools();

        const overlay = mountSheet('koda-admin-categories-modal', `
            <div id="koda-admin-categories-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Gestisci Categorie' : 'Manage Categories'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-cat-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Gestisci Categorie' : 'Manage Categories'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-cat-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body koda-admin-form">
                        <div class="koda-admin-card-box">
                            <div class="koda-admin-section-label">${it ? 'Nuova categoria personalizzata' : 'New custom category'}</div>
                            <div class="koda-admin-two-col">
                                <div class="koda-admin-field">
                                    <label for="koda-new-cat-it">${it ? 'Nome (IT)' : 'Name (IT)'} *</label>
                                    <input type="text" id="koda-new-cat-it" class="koda-input" placeholder="es. 3D e Design">
                                </div>
                                <div class="koda-admin-field">
                                    <label for="koda-new-cat-en">${it ? 'Nome (EN)' : 'Name (EN)'}</label>
                                    <input type="text" id="koda-new-cat-en" class="koda-input" placeholder="e.g. 3D & Design">
                                </div>
                            </div>
                            <div class="koda-admin-color-add-row">
                                <label class="koda-admin-color-picker">
                                    <span>${it ? 'Colore' : 'Color'}</span>
                                    <input type="color" id="koda-new-cat-color" value="#1db954">
                                </label>
                                <button type="button" class="koda-btn-primary" id="koda-add-cat-btn" style="flex: 1;">${it ? 'Crea categoria' : 'Create category'}</button>
                            </div>
                        </div>

                        <div class="koda-admin-section-label">${it ? 'Categorie attive' : 'Active categories'} (${categories.length})</div>
                        <div class="koda-admin-list">
                            ${categories.map(cat => {
                                const isBuiltIn = builtIns.some(b => b.id === cat.id);
                                const count = tools.filter(t => t.category === cat.id).length;
                                return `
                                    <div class="koda-admin-manage-row has-action-pills">
                                        <div class="koda-admin-row-head">
                                            <span class="koda-admin-color-dot" style="background: ${escapeHTML(cat.color || '#1db954')};"></span>
                                            <div class="koda-admin-manage-info">
                                                <div class="koda-admin-manage-title">${escapeHTML(cat.name.it)} / ${escapeHTML(cat.name.en)}</div>
                                                <div class="koda-admin-manage-sub">${count} AI · ${isBuiltIn ? (it ? 'Predefinita' : 'Built-in') : (it ? 'Personalizzata' : 'Custom')}</div>
                                            </div>
                                        </div>
                                        <div class="koda-admin-row-actions">
                                            <button type="button" class="koda-admin-chip-btn" data-edit-cat="${escapeHTML(cat.id)}">${it ? 'Modifica' : 'Edit'}</button>
                                            <button type="button" class="koda-admin-chip-btn is-danger" data-delete-cat="${escapeHTML(cat.id)}">${isBuiltIn ? (it ? 'Nascondi' : 'Hide') : (it ? 'Elimina' : 'Delete')}</button>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>

                        ${hiddenBuiltIns.length ? `
                            <div class="koda-admin-section-label">${it ? 'Categorie predefinite nascoste' : 'Hidden built-in categories'}</div>
                            <div class="koda-admin-list">
                                ${hiddenBuiltIns.map(cat => `
                                    <div class="koda-admin-manage-row is-muted">
                                        <span class="koda-admin-color-dot" style="background: ${escapeHTML(cat.color || '#666')};"></span>
                                        <div class="koda-admin-manage-info">
                                            <div class="koda-admin-manage-title">${escapeHTML(cat.name.it)} / ${escapeHTML(cat.name.en)}</div>
                                        </div>
                                        <button type="button" class="koda-admin-chip-btn" data-restore-cat="${escapeHTML(cat.id)}">${it ? 'Ripristina' : 'Restore'}</button>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-cat-console">${it ? 'Console' : 'Console'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-cat-done">${it ? 'Chiudi' : 'Close'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        document.getElementById('koda-cat-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-cat-done')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-cat-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-cat-console')?.addEventListener('click', goAdminBack);

        document.getElementById('koda-add-cat-btn')?.addEventListener('click', async () => {
            const nameIt = document.getElementById('koda-new-cat-it').value.trim();
            const nameEn = document.getElementById('koda-new-cat-en').value.trim() || nameIt;
            const color = document.getElementById('koda-new-cat-color').value || '#1db954';
            if (!nameIt) {
                showToast(it ? 'Inserisci il nome italiano della categoria.' : 'Enter the category Italian name.');
                return;
            }
            if (categories.some(c => c.name.it.toLowerCase() === nameIt.toLowerCase())) {
                showToast(it ? 'Esiste già una categoria con questo nome.' : 'A category with this name already exists.');
                return;
            }
            try {
                await addDoc(collection(db, 'categories'), {
                    nameIt, nameEn, color, createdAt: serverTimestamp()
                });
                await reloadData('categories');
                showToast(it ? 'Categoria creata!' : 'Category created!');
                openManageCategoriesModal();
            } catch (err) {
                console.error('[KodaAdmin] Add category error:', err);
                showToast(`Errore: ${err.message}`);
            }
        });

        overlay.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('[data-edit-cat]');
            if (editBtn) {
                openEditCategoryModal(editBtn.dataset.editCat);
                return;
            }
            const restoreBtn = e.target.closest('[data-restore-cat]');
            if (restoreBtn) {
                const cid = restoreBtn.dataset.restoreCat;
                try {
                    await setDoc(doc(db, 'categories', cid), { builtInId: cid, hidden: false }, { merge: true });
                    await reloadData('categories');
                    showToast(it ? 'Categoria ripristinata!' : 'Category restored!');
                    openManageCategoriesModal();
                } catch (err) {
                    console.error('[KodaAdmin] Restore category error:', err);
                    showToast(`Errore: ${err.message}`);
                }
                return;
            }
            const delBtn = e.target.closest('[data-delete-cat]');
            if (delBtn) {
                const cid = delBtn.dataset.deleteCat;
                const isBuiltIn = builtIns.some(b => b.id === cid);
                const usedCount = tools.filter(t => t.category === cid).length;
                let msg = isBuiltIn
                    ? (it ? 'Nascondere questa categoria predefinita? Potrai ripristinarla in seguito.' : 'Hide this built-in category? You can restore it later.')
                    : (it ? 'Eliminare definitivamente questa categoria personalizzata?' : 'Permanently delete this custom category?');
                if (usedCount > 0) {
                    msg += it
                        ? ` (${usedCount} AI usano questa categoria.)`
                        : ` (${usedCount} AIs currently use this category.)`;
                }
                const ok = await confirmAdminAction({
                    title: isBuiltIn ? (it ? 'Nascondi categoria' : 'Hide category') : (it ? 'Elimina categoria' : 'Delete category'),
                    message: msg,
                    confirmText: isBuiltIn ? (it ? 'Nascondi' : 'Hide') : (it ? 'Elimina' : 'Delete'),
                    cancelText: it ? 'Annulla' : 'Cancel'
                });
                if (!ok) return;
                try {
                    if (isBuiltIn) {
                        await setDoc(doc(db, 'categories', cid), { builtInId: cid, hidden: true }, { merge: true });
                    } else {
                        await deleteDoc(doc(db, 'categories', cid));
                    }
                    await reloadData('categories');
                    showToast(isBuiltIn ? (it ? 'Categoria nascosta!' : 'Category hidden!') : (it ? 'Categoria eliminata!' : 'Category deleted!'));
                    openManageCategoriesModal();
                } catch (err) {
                    console.error('[KodaAdmin] Delete/hide category error:', err);
                    showToast(`Errore: ${err.message}`);
                }
            }
        });
    };

    const openEditCategoryModal = (categoryId, navOpts = {}) => {
        if (!requireAdmin()) return;
        const it = isIt();
        const categories = getCategories();
        const builtIns = getBuiltInCategories();
        const cat = categories.find(c => c.id === categoryId);
        if (!cat) return;
        pushAdminHistory('category-editor', categoryId, navOpts);

        const overlay = mountSheet('koda-admin-edit-cat-modal', `
            <div id="koda-admin-edit-cat-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Modifica Categoria' : 'Edit Category'}">
                <div class="koda-sheet koda-admin-sheet">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-ecat-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Modifica categoria' : 'Edit category'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-ecat-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body koda-admin-form">
                        <div class="koda-admin-field">
                            <label for="koda-ecat-it">${it ? 'Nome (IT)' : 'Name (IT)'} *</label>
                            <input type="text" id="koda-ecat-it" class="koda-input" value="${escapeHTML(cat.name.it)}">
                        </div>
                        <div class="koda-admin-field">
                            <label for="koda-ecat-en">${it ? 'Nome (EN)' : 'Name (EN)'}</label>
                            <input type="text" id="koda-ecat-en" class="koda-input" value="${escapeHTML(cat.name.en)}">
                        </div>
                        <label class="koda-admin-color-picker">
                            <span>${it ? 'Colore categoria' : 'Category color'}</span>
                            <input type="color" id="koda-ecat-color" value="${escapeHTML((cat.color || '#1db954').toLowerCase())}">
                        </label>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-ecat-cancel">${it ? 'Annulla' : 'Cancel'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-ecat-save">${it ? 'Salva' : 'Save'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        document.getElementById('koda-ecat-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-ecat-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-ecat-cancel')?.addEventListener('click', goAdminBack);

        document.getElementById('koda-ecat-save')?.addEventListener('click', async () => {
            const nameIt = document.getElementById('koda-ecat-it').value.trim();
            const nameEn = document.getElementById('koda-ecat-en').value.trim() || nameIt;
            const color = document.getElementById('koda-ecat-color').value || '#1db954';
            if (!nameIt) {
                showToast(it ? 'Il nome italiano è obbligatorio.' : 'Italian name is required.');
                return;
            }
            if (categories.some(c => c.id !== categoryId && c.name.it.toLowerCase() === nameIt.toLowerCase())) {
                showToast(it ? 'Esiste già una categoria con questo nome.' : 'A category with this name already exists.');
                return;
            }
            try {
                const isBuiltIn = builtIns.some(b => b.id === categoryId);
                if (isBuiltIn) {
                    await setDoc(doc(db, 'categories', categoryId), {
                        builtInId: categoryId, nameIt, nameEn, color, hidden: false
                    }, { merge: true });
                } else {
                    await updateDoc(doc(db, 'categories', categoryId), { nameIt, nameEn, color });
                }
                await reloadData('categories');
                showToast(it ? 'Categoria aggiornata!' : 'Category updated!');
                goAdminBack();
            } catch (err) {
                console.error('[KodaAdmin] Edit category error:', err);
                showToast(`Errore: ${err.message}`);
            }
        });
    };

    // =========================================================================
    // 6. GESTISCI ALTERNATIVE (tools.recommendationId)
    // =========================================================================
    const openManageAlternativesModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('alternatives', null, navOpts);
        const it = isIt();
        const categories = getCategories();
        let searchQuery = '';
        let catFilter = 'all';

        const overlay = mountSheet('koda-admin-alts-modal', `
            <div id="koda-admin-alts-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Gestisci Alternative' : 'Manage Alternatives'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-alt-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Alternative AI' : 'AI Alternatives'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-alt-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <div class="koda-admin-two-col" style="margin-bottom: 12px;">
                            <input type="search" id="koda-alt-search" class="koda-input" placeholder="${it ? 'Cerca AI...' : 'Search AI...'}">
                            <select id="koda-alt-cat" class="koda-input">
                                <option value="all">${it ? 'Tutte le categorie' : 'All categories'}</option>
                                ${categories.map(c => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name[it ? 'it' : 'en'] || c.id)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="koda-admin-list" id="koda-alt-list"></div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-alt-console">${it ? 'Console' : 'Console'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-alt-done">${it ? 'Chiudi' : 'Close'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const listEl = document.getElementById('koda-alt-list');

        const renderAlts = () => {
            const allTools = getTools();
            const filtered = allTools
                .filter(t => catFilter === 'all' || t.category === catFilter)
                .filter(t => !searchQuery || (t.name || '').toLowerCase().includes(searchQuery))
                .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

            if (!filtered.length) {
                listEl.innerHTML = `<div class="koda-admin-empty">${it ? 'Nessuna AI trovata.' : 'No AI found.'}</div>`;
                return;
            }

            listEl.innerHTML = filtered.map(tool => {
                const recTool = tool.recommendationId ? allTools.find(t => t.id === tool.recommendationId) : null;
                return `
                    <div class="koda-admin-alt-card" data-alt-tool-id="${escapeHTML(tool.id)}">
                        <div class="koda-admin-alt-top">
                            <img src="${safeImageSrc(tool.logoUrl)}" class="koda-admin-row-thumb" alt="">
                            <div class="koda-admin-manage-info">
                                <div class="koda-admin-manage-title">${escapeHTML(tool.name)}</div>
                                <div class="koda-admin-manage-sub">${escapeHTML(getTranslatedCategoryName(tool.category))}</div>
                            </div>
                        </div>
                        <div class="koda-admin-alt-current">
                            ${recTool ? `
                                <span class="koda-admin-alt-pill">
                                    <img src="${safeImageSrc(recTool.logoUrl)}" alt="">
                                    <span>${escapeHTML(recTool.name)}</span>
                                    <button type="button" class="koda-admin-alt-clear" data-clear-alt="${escapeHTML(tool.id)}" aria-label="${it ? 'Rimuovi' : 'Remove'}">×</button>
                                </span>
                            ` : `<span class="koda-admin-unset">${it ? 'Nessuna alternativa assegnata' : 'No alternative assigned'}</span>`}
                        </div>
                        <div class="koda-admin-alt-picker">
                            <input type="search" class="koda-input koda-admin-alt-input" data-alt-search-for="${escapeHTML(tool.id)}" placeholder="${it ? 'Assegna o cambia alternativa...' : 'Assign or change alternative...'}">
                            <div class="koda-admin-quick-results" data-alt-results-for="${escapeHTML(tool.id)}" hidden></div>
                        </div>
                    </div>
                `;
            }).join('');
        };

        renderAlts();

        document.getElementById('koda-alt-search')?.addEventListener('input', (e) => {
            searchQuery = e.target.value.trim().toLowerCase();
            renderAlts();
        });
        document.getElementById('koda-alt-cat')?.addEventListener('change', (e) => {
            catFilter = e.target.value;
            renderAlts();
        });

        listEl.addEventListener('input', (e) => {
            const inp = e.target.closest('[data-alt-search-for]');
            if (!inp) return;
            const sourceId = inp.dataset.altSearchFor;
            const box = listEl.querySelector(`[data-alt-results-for="${CSS.escape(sourceId)}"]`);
            if (!box) return;
            const q = inp.value.trim().toLowerCase();
            if (!q) {
                box.hidden = true;
                box.innerHTML = '';
                return;
            }
            const matches = getTools()
                .filter(t => t.id !== sourceId && (t.name || '').toLowerCase().includes(q))
                .slice(0, 6);
            box.innerHTML = matches.length
                ? matches.map(m => `
                    <button type="button" class="koda-admin-quick-row" data-set-alt-source="${escapeHTML(sourceId)}" data-set-alt-target="${escapeHTML(m.id)}">
                        <img src="${safeImageSrc(m.logoUrl)}" alt="">
                        <span class="koda-admin-quick-name">${escapeHTML(m.name)}</span>
                        <span class="koda-admin-quick-cat">${escapeHTML(getTranslatedCategoryName(m.category))}</span>
                    </button>
                `).join('')
                : `<div class="koda-admin-empty-sm">${it ? 'Nessuna AI trovata' : 'No AI found'}</div>`;
            box.hidden = false;
        });

        listEl.addEventListener('click', async (e) => {
            const clearBtn = e.target.closest('[data-clear-alt]');
            if (clearBtn) {
                const sourceId = clearBtn.dataset.clearAlt;
                try {
                    await updateDoc(doc(db, 'tools', sourceId), { recommendationId: null });
                    await reloadData('tools');
                    showToast(it ? 'Alternativa rimossa' : 'Alternative removed');
                    renderAlts();
                } catch (err) {
                    console.error('[KodaAdmin] Clear alt error:', err);
                    showToast(`Errore: ${err.message}`);
                }
                return;
            }
            const pickBtn = e.target.closest('[data-set-alt-source]');
            if (pickBtn) {
                const sourceId = pickBtn.dataset.setAltSource;
                const targetId = pickBtn.dataset.setAltTarget;
                try {
                    await updateDoc(doc(db, 'tools', sourceId), { recommendationId: targetId });
                    await reloadData('tools');
                    showToast(it ? 'Alternativa salvata!' : 'Alternative saved!');
                    renderAlts();
                } catch (err) {
                    console.error('[KodaAdmin] Set alt error:', err);
                    showToast(`Errore: ${err.message}`);
                }
            }
        });

        document.getElementById('koda-alt-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-alt-done')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-alt-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-alt-console')?.addEventListener('click', goAdminBack);
    };

    // =========================================================================
    // 7. GESTISCI VIDEO CINEMA (videos — aggiungi, modifica, elimina, riordina)
    // =========================================================================
    const openManageVideosModal = async (navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('videos', null, navOpts);
        const it = isIt();
        let orderedVideos = [...getVideos()];
        let searchQuery = '';
        let orderDirty = false;
        let sortableInstance = null;

        const overlay = mountSheet('koda-admin-videos-modal', `
            <div id="koda-admin-videos-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${it ? 'Gestisci Video Cinema' : 'Manage Cinema Videos'}">
                <div class="koda-sheet koda-admin-sheet koda-admin-sheet-lg">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-vid-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${it ? 'Video Cinema' : 'Cinema Videos'}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-vid-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body">
                        <input type="search" id="koda-vid-search" class="koda-input" style="margin-bottom: 10px;" placeholder="${it ? 'Filtra video per titolo...' : 'Filter videos by title...'}">
                        <p class="koda-admin-hint" id="koda-vid-hint">${it ? 'Trascina i video per riordinarli, poi premi "Salva ordine".' : 'Drag videos to reorder, then press "Save order".'}</p>
                        <div class="koda-admin-list" id="koda-vid-list"></div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-vid-save-order" disabled>${it ? 'Salva ordine' : 'Save order'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-vid-add">${it ? 'Aggiungi video' : 'Add video'}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        const listEl = document.getElementById('koda-vid-list');
        const saveOrderBtn = document.getElementById('koda-vid-save-order');

        const renderVideos = () => {
            const isFiltered = Boolean(searchQuery);
            const list = isFiltered
                ? orderedVideos.filter(v => (v.title || '').toLowerCase().includes(searchQuery))
                : orderedVideos;

            if (!list.length) {
                listEl.innerHTML = `<div class="koda-admin-empty">${it ? 'Nessun video trovato.' : 'No videos found.'}</div>`;
                return;
            }

            listEl.innerHTML = list.map((video, idx) => {
                const ytId = getYouTubeVideoId(video.youtubeUrl);
                const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : '';
                const catLabel = VIDEO_CATEGORY_MAP[video.category]?.[it ? 'it' : 'en'] || video.category || '';
                return `
                    <div class="koda-admin-manage-row koda-admin-drag-row koda-admin-video-row has-action-pills" data-video-row-id="${escapeHTML(video.id)}">
                        <div class="koda-admin-row-head">
                            ${!isFiltered ? `<span class="koda-admin-drag-handle" aria-hidden="true">${GRIP_SVG}</span>` : ''}
                            ${thumb ? `<img src="${thumb}" class="koda-admin-video-thumb" alt="">` : ''}
                            <div class="koda-admin-manage-info">
                                <div class="koda-admin-manage-title koda-admin-title-wrap">${escapeHTML(video.title || '')}</div>
                                <div class="koda-admin-manage-sub">${escapeHTML(catLabel)}</div>
                            </div>
                        </div>
                        <div class="koda-admin-row-actions">
                            <button type="button" class="koda-admin-chip-btn" data-vid-edit="${escapeHTML(video.id)}">${it ? 'Modifica' : 'Edit'}</button>
                            <button type="button" class="koda-admin-chip-btn is-danger" data-vid-del="${escapeHTML(video.id)}">${it ? 'Elimina' : 'Delete'}</button>
                        </div>
                    </div>
                `;
            }).join('');

            if (!window.Sortable) window.kodaLoadSortable?.().then(() => { if (listEl.isConnected) renderVideos(); }).catch(() => {});
            if (window.Sortable && !isFiltered) {
                if (sortableInstance) sortableInstance.destroy();
                sortableInstance = window.Sortable.create(listEl, {
                    animation: 160,
                    filter: 'button',
                    preventOnFilter: false,
                    delay: 120,
                    delayOnTouchOnly: true,
                    ghostClass: 'koda-sortable-ghost',
                    chosenClass: 'koda-sortable-chosen',
                    dragClass: 'koda-sortable-drag',
                    onEnd: () => {
                        const newIds = Array.from(listEl.querySelectorAll('[data-video-row-id]')).map(el => el.dataset.videoRowId);
                        const byId = new Map(orderedVideos.map(v => [v.id, v]));
                        orderedVideos = newIds.map(id => byId.get(id)).filter(Boolean);
                        orderDirty = true;
                        saveOrderBtn.disabled = false;
                        renderVideos();
                    }
                });
            }
        };

        renderVideos();

        document.getElementById('koda-vid-search')?.addEventListener('input', (e) => {
            searchQuery = e.target.value.trim().toLowerCase();
            renderVideos();
        });

        listEl.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('[data-vid-edit]');
            if (editBtn) {
                openVideoEditorModal(editBtn.dataset.vidEdit);
                return;
            }
            const delBtn = e.target.closest('[data-vid-del]');
            if (delBtn) {
                const vid = delBtn.dataset.vidDel;
                const video = orderedVideos.find(v => v.id === vid);
                const ok = await confirmAdminAction({
                    title: it ? 'Elimina video' : 'Delete video',
                    message: it ? `Eliminare definitivamente "${video?.title || ''}"?` : `Permanently delete "${video?.title || ''}"?`,
                    confirmText: it ? 'Elimina' : 'Delete',
                    cancelText: it ? 'Annulla' : 'Cancel'
                });
                if (!ok) return;
                try {
                    await deleteDoc(doc(db, 'videos', vid));
                    await reloadData('videos');
                    showToast(it ? 'Video eliminato!' : 'Video deleted!');
                    openManageVideosModal();
                } catch (err) {
                    console.error('[KodaAdmin] Delete video error:', err);
                    showToast(`Errore: ${err.message}`);
                }
            }
        });

        saveOrderBtn.addEventListener('click', async () => {
            if (!orderDirty) return;
            saveOrderBtn.disabled = true;
            try {
                await commitChunkedBatch(db, orderedVideos.map((video, index) => (batch) => {
                    batch.update(doc(db, 'videos', video.id), { order: index + 1 });
                }));
                await reloadData('videos');
                orderDirty = false;
                showToast(it ? 'Ordine video salvato!' : 'Video order saved!');
            } catch (err) {
                console.error('[KodaAdmin] Save video order error:', err);
                showToast(`Errore: ${err.message}`);
                saveOrderBtn.disabled = false;
            }
        });

        document.getElementById('koda-vid-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-vid-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-vid-add')?.addEventListener('click', () => openVideoEditorModal(null));
    };

    const openVideoEditorModal = async (videoId = null, navOpts = {}) => {
        if (!requireAdmin()) return;
        await ensureAllDataLoaded();
        pushAdminHistory('video-editor', videoId ?? null, navOpts);
        const it = isIt();
        const video = videoId ? getVideos().find(v => v.id === videoId) : null;
        const isEdit = Boolean(video);
        const descIt = typeof video?.description === 'object' ? (video.description.it || '') : (video?.description || '');
        const descEn = typeof video?.description === 'object' ? (video.description.en || '') : '';
        const currentCat = video?.category || 'tutorial';

        const overlay = mountSheet('koda-admin-video-editor-modal', `
            <div id="koda-admin-video-editor-modal" class="modal-overlay koda-sheet-overlay visible" role="dialog" aria-modal="true" aria-label="${isEdit ? (it ? 'Modifica Video' : 'Edit Video') : (it ? 'Aggiungi Video' : 'Add Video')}">
                <div class="koda-sheet koda-admin-sheet">
                    <div class="koda-sheet-header">
                        <div class="koda-admin-header-title">
                            <button type="button" class="koda-admin-back-btn" id="koda-ve-back" aria-label="${it ? 'Indietro' : 'Back'}">${BACK_SVG}</button>
                            <h2>${isEdit ? (it ? 'Modifica video' : 'Edit video') : (it ? 'Aggiungi video YouTube' : 'Add YouTube video')}</h2>
                        </div>
                        <button type="button" class="koda-sheet-close" id="koda-ve-close" aria-label="${it ? 'Chiudi' : 'Close'}">×</button>
                    </div>
                    <div class="koda-sheet-body koda-admin-form">
                        <div class="koda-admin-field">
                            <label for="koda-ve-title">${it ? 'Titolo video' : 'Video title'} *</label>
                            <input type="text" id="koda-ve-title" class="koda-input" value="${escapeHTML(video?.title || '')}" placeholder="${it ? 'Titolo del video...' : 'Video title...'}">
                        </div>
                        <div class="koda-admin-field">
                            <label for="koda-ve-url">${it ? 'Link YouTube' : 'YouTube URL'} *</label>
                            <input type="url" id="koda-ve-url" class="koda-input" value="${escapeHTML(video?.youtubeUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
                        </div>
                        <div class="koda-admin-field">
                            <label for="koda-ve-cat">${it ? 'Categoria' : 'Category'}</label>
                            <select id="koda-ve-cat" class="koda-input">
                                <option value="tutorial" ${currentCat === 'tutorial' ? 'selected' : ''}>Tutorial</option>
                                <option value="education" ${currentCat === 'education' ? 'selected' : ''}>${it ? 'Istruzione' : 'Education'}</option>
                                <option value="development" ${currentCat === 'development' ? 'selected' : ''}>${it ? 'Sviluppo' : 'Development'}</option>
                                <option value="news" ${currentCat === 'news' ? 'selected' : ''}>News</option>
                            </select>
                        </div>
                        <div class="koda-admin-field">
                            <label for="koda-ve-desc-it">${it ? 'Descrizione (IT)' : 'Description (IT)'} *</label>
                            <textarea id="koda-ve-desc-it" class="koda-input koda-admin-textarea" rows="3">${escapeHTML(descIt)}</textarea>
                        </div>
                        <div class="koda-admin-field">
                            <label for="koda-ve-desc-en">${it ? 'Descrizione (EN)' : 'Description (EN)'} *</label>
                            <textarea id="koda-ve-desc-en" class="koda-input koda-admin-textarea" rows="3">${escapeHTML(descEn)}</textarea>
                        </div>
                    </div>
                    <div class="koda-sheet-footer koda-modal-btn-row">
                        <button type="button" class="koda-btn-secondary" id="koda-ve-cancel">${it ? 'Annulla' : 'Cancel'}</button>
                        <button type="button" class="koda-btn-primary" id="koda-ve-save">${isEdit ? (it ? 'Salva modifiche' : 'Save changes') : (it ? 'Aggiungi video' : 'Add video')}</button>
                    </div>
                </div>
            </div>
        `);
        if (!overlay) return;

        document.getElementById('koda-ve-close')?.addEventListener('click', closeAdminModal);
        document.getElementById('koda-ve-back')?.addEventListener('click', goAdminBack);
        document.getElementById('koda-ve-cancel')?.addEventListener('click', goAdminBack);

        document.getElementById('koda-ve-save')?.addEventListener('click', async () => {
            const saveBtn = document.getElementById('koda-ve-save');
            const title = document.getElementById('koda-ve-title').value.trim();
            const youtubeUrl = document.getElementById('koda-ve-url').value.trim();
            const category = document.getElementById('koda-ve-cat').value;
            const descItVal = document.getElementById('koda-ve-desc-it').value.trim();
            const descEnVal = document.getElementById('koda-ve-desc-en').value.trim();

            if (!title || !youtubeUrl || !descItVal || !descEnVal) {
                showToast(it ? 'Tutti i campi sono obbligatori.' : 'All fields are required.');
                return;
            }
            if (!youtubeUrl.includes('youtube.com') && !youtubeUrl.includes('youtu.be')) {
                showToast(it ? 'Inserisci un link YouTube valido.' : 'Please enter a valid YouTube URL.');
                return;
            }

            saveBtn.disabled = true;
            const payload = {
                title,
                youtubeUrl,
                category,
                categoryLabel: VIDEO_CATEGORY_MAP[category] || VIDEO_CATEGORY_MAP.tutorial,
                description: { it: descItVal, en: descEnVal }
            };
            try {
                if (isEdit) {
                    await updateDoc(doc(db, 'videos', video.id), payload);
                    showToast(it ? 'Video aggiornato!' : 'Video updated!');
                } else {
                    await addDoc(collection(db, 'videos'), {
                        ...payload,
                        createdAt: serverTimestamp(),
                        order: Date.now()
                    });
                    showToast(it ? 'Video aggiunto!' : 'Video added!');
                }
                await reloadData('videos');
                goAdminBack();
            } catch (err) {
                console.error('[KodaAdmin] Save video error:', err);
                showToast(`Errore: ${err.message}`);
                saveBtn.disabled = false;
            }
        });
    };

    return {
        isAdmin,
        getState: () => ({ ...adminState }),
        registerHomeEasterEgg,
        handlePopState,
        closeAdminModal,
        openAdminLoginModal,
        openAdminConsole,
        logoutAdmin,
        openAddGlobalToolModal,
        openEditGlobalToolModal,
        openManageRankingsModal,
        openEditRankingModal,
        openManagePricingModal,
        openDeleteMultipleToolsModal,
        openManageCategoriesModal,
        openManageAlternativesModal,
        openManageVideosModal,
        openVideoEditorModal
    };
}
