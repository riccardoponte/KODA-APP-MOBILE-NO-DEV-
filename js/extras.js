const readPagePreference = (key, fallback, isValid = () => true) =>
        window.kodaStorage?.read(key, fallback, isValid) ?? fallback;
    const writePagePreference = (key, value) => window.kodaStorage?.write(key, value) ?? false;

    // Privacy Modal Functions Global
    (function () {
        const privacyModal = document.getElementById('privacy-modal');
        const privacyReminderModal = document.getElementById('privacy-reminder-modal');
        const privacyModalClose = document.getElementById('privacy-modal-close');
        const dontShowAgainCheckbox = document.getElementById('dont-show-again-checkbox');
        const privacyReadBtn = document.getElementById('privacy-read-btn');
        const privacyContinueBtn = document.getElementById('privacy-continue-btn');

        window.showDynamicPrivacyModal = function () {
            const currentLang = readPagePreference('koda-lang', 'it', value => value === 'it' || value === 'en');
            const t = window.translations ? window.translations[currentLang] : null;
            if (!t) return;
            const modalContainer = document.getElementById('modal-container');
            const bodyContent = `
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
    <p style="margin-bottom: 16px;">L'app utilizza servizi di terze parti esclusivamente per fornire i contenuti pubblici:<br><strong>Firebase (Google)</strong> per il catalogo di strumenti, classifiche e video; <strong>YouTube</strong> per la riproduzione dei video in Cinema; <strong>jsDelivr e Hugging Face</strong> per scaricare al primo uso i lettori PDF e il modello OCR locale PaddleOCR v5 di Doc2MD (senza mai inviare i tuoi file).</p>
    <h3 style="margin-top: 24px; margin-bottom: 8px;">Diritti dell'interessato</h3>
    <p style="margin-bottom: 8px;">Ai sensi del regolamento europeo 679/2016 (GDPR), l'utente ha diritto di:</p>
    <p style="margin-bottom: 16px; line-height: 1.8;">• Chiedere al titolare del trattamento l'accesso ai dati personali, la rettifica, la cancellazione o la limitazione del trattamento.<br>• Opporsi al trattamento.<br>• Proporre reclamo a un'autorità di controllo.</p>
    <h3 style="margin-top: 24px; margin-bottom: 8px;">Modifiche a questa privacy policy</h3>
    <p style="margin-bottom: 16px;">Il titolare del trattamento si riserva il diritto di apportare modifiche alla presente privacy policy in qualunque momento, dandone pubblicità agli utenti su questa pagina.</p>
`;
            modalContainer.innerHTML = `
    <div class="modal-overlay visible" style="background: var(--Koda-bg); z-index: 10007; align-items: center; justify-content: center;">
        <div style="width: 100%; max-width: 600px; height: 100vh; overflow-y: auto; text-align: left; padding: 24px; position: relative;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; position: sticky; top: 0; background: var(--Koda-bg); padding: 10px 0; z-index: 2;">
                <h2 style="font-size: 28px; font-weight: 900; margin: 0;">Privacy Policy</h2>
                <button onclick="document.getElementById('modal-container').innerHTML = ''" style="background: none; border: none; color: var(--Koda-text); font-size: 32px; cursor: pointer;">&times;</button>
            </div>
            <div style="font-size: 15px; line-height: 1.6; color: var(--Koda-text-secondary);">
                ${bodyContent}
            </div>
            <button onclick="document.getElementById('modal-container').innerHTML = ''" class="button" style="width: 100%; margin-top: 40px; margin-bottom: 40px;">Ho Capito</button>
        </div>
    </div>
`;
        };

        function updatePrivacyModalContent() {
        const currentLang = readPagePreference('koda-lang', 'it', value => value === 'it' || value === 'en');
        const t = window.translations ? window.translations[currentLang] : null;
        if (!t) return;

        const staticPrivacyTitle = document.getElementById('privacy-modal-title-text');
        if (staticPrivacyTitle) staticPrivacyTitle.textContent = t.privacyPolicyTitle;

        const bodyContent = `
                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacySubtitle}</h3>
                <p style="margin-bottom: 16px;"><strong>${t.privacyLastUpdate}</strong></p>
                <p style="margin-bottom: 16px;">${t.privacyIntro}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyDataControllerTitle}</h3>
                <p style="margin-bottom: 16px;"><strong>${t.privacyDataController}</strong><br>
                ${t.privacyContactEmail}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyDataTypesTitle}</h3>
                <p style="margin-bottom: 8px;">${t.privacyDataTypesIntro}</p>
                <p style="margin-bottom: 16px;">${t.privacyDataTypesNote}</p>
                <p style="margin-bottom: 8px;"><strong>${t.privacyNavigationData}</strong> ${t.privacyNavigationDataDesc}</p>
                <p style="margin-bottom: 16px;"><strong>${t.privacyUserData}</strong> ${t.privacyUserDataDesc}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyLocalStorageTitle}</h3>
                <p style="margin-bottom: 16px;">${t.privacyLocalStorageIntro}</p>
                <p style="margin-bottom: 8px;"><strong>${t.privacyLocalStorageWhatTitle}</strong></p>
                <p style="margin-bottom: 16px; line-height: 1.8;">${t.privacyLocalStoragePreferences}<br>
                ${t.privacyLocalStorageHistory}<br>
                ${t.privacyLocalStorageCollections}<br>
                ${t.privacyLocalStorageState}</p>
                <p style="margin-bottom: 8px;"><strong>${t.privacyLocalStorageImportantTitle}</strong></p>
                <p style="margin-bottom: 16px; line-height: 1.8;">${t.privacyLocalStoragePoint1}<br>
                ${t.privacyLocalStoragePoint2}<br>
                ${t.privacyLocalStoragePoint3}<br>
                ${t.privacyLocalStoragePoint4}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyPurposeTitle}</h3>
                <p style="margin-bottom: 8px;">${t.privacyPurposeDesc}</p>
                <p style="margin-bottom: 16px;">${t.privacyPurposeNote}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyThirdPartiesTitle}</h3>
                <p style="margin-bottom: 8px;">${t.privacyThirdPartiesIntro}</p>
                <p style="margin-bottom: 16px;"><strong>${t.privacyThirdPartiesGoogle}</strong><br>
                ${t.privacyThirdPartiesGoogleDesc}<br>
                ${t.privacyThirdPartiesLocation}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyRightsTitle}</h3>
                <p style="margin-bottom: 8px;">${t.privacyRightsIntro}</p>
                <p style="margin-bottom: 16px; line-height: 1.8;">${t.privacyRightsList.replace(/\n/g, '<br>')}</p>
                <p style="margin-bottom: 16px;">${t.privacyRightsNote}</p>

                <h3 style="margin-top: 24px; margin-bottom: 8px;">${t.privacyChangesTitle}</h3>
                <p style="margin-bottom: 16px;">${t.privacyChangesDesc}</p>
            `;
        const staticPrivacyBody = document.getElementById('privacy-modal-body-content');
        if (staticPrivacyBody) staticPrivacyBody.innerHTML = bodyContent;

        document.getElementById('privacy-reminder-title-text').textContent = t.privacyReminderTitle;
        document.getElementById('privacy-reminder-message-text').textContent = t.privacyReminderMessage;
        document.getElementById('privacy-reminder-checkbox-label').textContent = t.privacyReminderDontShow;
        privacyReadBtn.textContent = t.privacyReminderReadBtn;
        privacyContinueBtn.textContent = t.privacyReminderContinueBtn;
        ['welcomePoint1', 'welcomePoint2', 'welcomePoint3'].forEach((k, n) => { const el = document.getElementById(`kw-point-${n + 1}`); if (el && t[k]) el.textContent = t[k]; });
    }

        function hidePrivacyModal() {
        privacyModal.classList.remove('visible');
    }

    function showPrivacyReminder() {
        updatePrivacyModalContent();
        privacyReminderModal.classList.add('visible');
    }

    function hidePrivacyReminder() {
        privacyReminderModal.classList.remove('visible');
    }

    // Il tour iniziale deve partire solo dopo che l'utente ha gestito il messaggio
    // sulla privacy: qui si espone una promessa che si risolve in quel momento.
    let privacyReminderHandled = readPagePreference('privacyReminderSeen', null, value => value === 'true') === 'true';
    const privacyWaiters = [];
    function markPrivacyReminderHandled() {
        privacyReminderHandled = true;
        privacyWaiters.splice(0).forEach(resolve => resolve());
    }
    window.kodaWaitForPrivacy = () => privacyReminderHandled
        ? Promise.resolve()
        : new Promise(resolve => privacyWaiters.push(resolve));

    function checkPrivacyReminder() {
        const hasSeenReminder = readPagePreference('privacyReminderSeen', null, value => value === 'true');
        if (!hasSeenReminder) {
            setTimeout(() => {
                const lang = readPagePreference('koda-lang', 'it', value => value === 'it' || value === 'en');
                if (window.translations?.[lang]?.privacyReminderTitle) showPrivacyReminder();
                else markPrivacyReminderHandled();
            }, 1000);
        }
    }

    // Vecchi event listener <a> rimossi, ora gestito dal data-action nel main js

    privacyModalClose?.addEventListener('click', hidePrivacyModal);
    privacyModal?.addEventListener('click', function (e) {
        if (e.target === privacyModal) hidePrivacyModal();
    });

    privacyReadBtn.addEventListener('click', function () {
        hidePrivacyReminder();
        markPrivacyReminderHandled();
        window.showDynamicPrivacyModal();
        if (dontShowAgainCheckbox.checked) {
            writePagePreference('privacyReminderSeen', 'true');
        }
    });

    privacyContinueBtn.addEventListener('click', function () {
        if (dontShowAgainCheckbox.checked) {
            writePagePreference('privacyReminderSeen', 'true');
        }
        hidePrivacyReminder();
        markPrivacyReminderHandled();
    });

    window.addEventListener('load', checkPrivacyReminder);
    window.addEventListener('languageChanged', updatePrivacyModalContent);
    }) ();

    // Dice Roll Functionality
    (function () {
        let selectedTool = null;

        // Get dice overlay and elements
        const diceOverlay = document.getElementById('dice-overlay');
        const diceContainer = document.querySelector('.dice-container');
        const diceResultModal = document.querySelector('.dice-result-modal');
        const diceResultTitle = document.getElementById('dice-result-title');
        const diceResultLogo = document.getElementById('dice-result-logo');
        const diceResultName = document.getElementById('dice-result-name');
        const diceResultDesc = document.getElementById('dice-result-desc');
        const diceCloseText = document.getElementById('dice-close-text');
        const diceViewText = document.getElementById('dice-view-text');

        if (!diceOverlay || !diceContainer || !diceResultModal) return;

        // Function to get random AI tool
        function getRandomTool() {
            const tools = window.getAllToolsForCurrentUser ? window.getAllToolsForCurrentUser() : window.getLocalizedToolsData(window.currentLanguage || 'it');
            if (!tools || tools.length === 0) return null;
            const randomIndex = Math.floor(Math.random() * tools.length);
            return tools[randomIndex];
        }

        // Function to show dice overlay and start animation (Fixed)
        function rollDice() {
            selectedTool = getRandomTool();
            if (!selectedTool) return;

            // Reset degli stili del modale risultato (per evitare conflitti con la rotazione)
            diceResultModal.classList.remove('visible');
            diceResultModal.style.display = 'none';

            // Mostra overlay e contenitore dado
            diceOverlay.classList.add('visible');
            diceContainer.style.display = 'block';

            // Forza il restart dell'animazione CSS
            const dice = document.querySelector('.dice');
            dice.style.animation = 'none';
            dice.offsetHeight; // Trigger reflow per resettare animazione
            dice.style.animation = 'rollDice 2s cubic-bezier(0.45, 0.05, 0.55, 0.95) forwards';

            // Mostra il risultato dopo 2 secondi
            setTimeout(() => {
                showResult();
            }, 2000);
        }

        // Function to show result (Koda Discovery Style)
        function showResult() {
            const lang = window.currentLanguage || readPagePreference('koda-lang', 'it', value => value === 'it' || value === 'en');
            diceContainer.style.display = 'none';

            // Applichiamo lo stile full screen direttamente al modale
            Object.assign(diceResultModal.style, {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'fixed',
                inset: '0',
                width: '100vw',
                height: '100vh',
                background: 'var(--Koda-bg)',
                padding: '40px 24px',
                zIndex: '10008',
                border: 'none',
                borderRadius: '0',
                maxWidth: '100vw'
            });

            diceResultModal.classList.add('visible');
            history.pushState({ modal: 'dice-result' }, '', window.location.href);

            diceResultModal.innerHTML = `
                <div style="width: 100%; max-width: 400px; display: flex; flex-direction: column; align-items: center; text-align: center;">
                    <h1 style="font-size: clamp(32px, 10vw, 48px); font-weight: 900; letter-spacing: -1.5px; line-height: 1.1; margin-bottom: 40px; color: var(--Koda-accent);">
                        ${lang === 'it' ? 'Ottima<br>scoperta!' : 'Great<br>discovery!'}
                    </h1>

                    <div style="width: 100%; aspect-ratio: 1/1; max-width: 280px; margin-bottom: 32px; position: relative;">
                        <img src="${selectedTool.logoUrl || ''}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.4);">
                    </div>

                    <h2 style="font-size: 28px; font-weight: 800; margin-bottom: 8px; color: var(--Koda-text);">${escapeHTML(selectedTool.name)}</h2>
                    <p style="color: #a7a7a7; font-size: 15px; margin-bottom: 40px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
                        ${selectedTool.description || ''}
                    </p>

                    <div class="koda-modal-btn-row" style="width: 100%; display: flex; flex-direction: row; gap: 10px;">
                        <button id="dice-close-btn-new" style="flex: 1 1 0; min-width: 0; padding: 13px 12px; border-radius: 500px; background-color: transparent; border: 1px solid #727272; color: var(--Koda-text); font-size: 15px; font-weight: 700; cursor: pointer; transition: border-color 0.2s ease;">
                            ${lang === 'it' ? 'Chiudi' : 'Close'}
                        </button>
                        <button id="dice-view-btn-new" style="flex: 1 1 0; min-width: 0; padding: 13px 12px; border-radius: 500px; background-color: var(--Koda-accent); color: #000; font-size: 15px; font-weight: 700; border: none; cursor: pointer; transition: transform 0.2s ease;">
                            ${lang === 'it' ? 'Visita Sito Web' : 'Visit Website'}
                        </button>
                    </div>
                </div>
            `;

            // Re-bind degli eventi perché abbiamo riscritto l'inner solo per questo stato
            document.getElementById('dice-close-btn-new').onclick = closeDiceOverlay;
            document.getElementById('dice-view-btn-new').onclick = () => {
                const websiteUrl = selectedTool.website || selectedTool.url || selectedTool.link;
                if (websiteUrl) openExternalUrl(websiteUrl);
                closeDiceOverlay();
            }; // <-- MANCAVA QUESTA
        } // <-- MANCAVA QUESTA

        // Function to close dice overlay
        function closeDiceOverlay() {
            diceOverlay.classList.remove('visible');
            diceResultModal.classList.remove('visible');
            selectedTool = null;

            // Remove the history entry if it exists
            if (window.history.state && window.history.state.modal === 'dice-result') {
                history.back();
            }
        }

        // Event listener for dice button click
        document.addEventListener('click', function (e) {
            const target = e.target.closest('[data-action="roll-dice"]');
            if (target) {
                e.preventDefault();
                rollDice();
            }
        });

        // Close on overlay click (outside modal)
        diceOverlay.addEventListener('click', function (e) {
            if (e.target === diceOverlay) {
                closeDiceOverlay();
            }
        });
    })();

// Altezza reale della viewport: fallback per i browser senza supporto a 'dvh'.
// Evita che la barra di navigazione inferiore del browser (es. Chrome mobile)
// copra/tagli la parte inferiore dell'app. I browser moderni usano '100dvh' via CSS.
(function () {
    const setAppHeight = () => {
        document.documentElement.style.setProperty('--app-height', window.innerHeight + 'px');
    };
    setAppHeight();
    window.addEventListener('resize', setAppHeight);
    window.addEventListener('orientationchange', setAppHeight);
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', setAppHeight);
    }
})();

// Service Worker Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .catch(error => {
                console.error('Registrazione del Service Worker fallita:', error);
            });
    });
}
