🌐 **Lingua / Language:** [🇮🇹 Italiano](#italiano) · [🇬🇧 English](#english)

---

<a id="italiano"></a>

# Koda AI

Koda AI è una progressive web app (PWA) statica per scoprire, confrontare e salvare strumenti di intelligenza artificiale, guardare video formativi e usare piccole app direttamente sul telefono. Non richiede chiavi API né un server applicativo: le mini-app elaborano file, foto, audio e testo sul dispositivo, anche offline.

## Funzionalità

- **Home**: barra superiore, sfondo animato con la scritta Koda AI e una barra che avvia il tutorial (oppure l'app scelta in Impostazioni > App nella Home).
- **Classifiche**, **Catalogo** e **Libreria**: catalogo Firestore con caricamento progressivo, confronti, preferiti e collezioni personali.
- **Cinema**: video formativi sull'AI con preferiti e playlist.
- **Apps**: un "telefono nel telefono" con sette mini-app. Ognuna ha la sua animazione di apertura, segue tema, colore e lingua di Koda e funziona anche offline.
  - **Doc2MD** (`apps/markdown.html`): converte in Markdown PDF (anche scansionati, con OCR PaddleOCR v5), Word, PowerPoint, Excel, EPUB, HTML, CSV, testo e immagini.
  - **CraftPDF** (`apps/craftpdf.html`): unisce PDF e foto, riordina le pagine, aggiunge firma e filigrana, con storico dei PDF creati.
  - **FrameLab** (`apps/framelab.html`): ridimensiona e converte immagini (con ingrandimento AI Real-ESRGAN), le trasforma in SVG, crea icone e favicon, codifica in Base64 ed estrae i fotogrammi dai video (ZIP o PDF).
  - **QRadar** (`apps/qradar.html`): legge QR e codici a barre dalla fotocamera o da una foto (con ricerca dei prodotti su Open Food Facts) e crea QR code personalizzati.
  - **Scriba.AI** (`apps/scriba.html`): registra o carica audio e video e li trascrive con il modello di Gemma.AI già scaricato in quell'app, oppure con Whisper small addestrato sull'italiano (la scelta è nelle impostazioni); testo modificabile con i tempi, esportazione TXT e sottotitoli SRT.
  - **Gemma.AI** (`apps/gemma.html`): chat con modelli linguistici che girano sul telefono (Gemma 4 E2B/E4B, Qwen2.5 1.5B) tramite LiteRT-LM nell'app Android; legge foto, audio fino a 30 secondi, PDF, CSV e testi. Ha cronologia, chat in incognito e impostazioni proprie.
  - **Allen.AI** (`apps/allenamento/`): schede di allenamento, timer di recupero, storico con grafici e diario alimentare con scanner di codici a barre.
- **Impostazioni** (ingranaggio in alto a destra): profilo, lingua, tema, aspetto, barra di navigazione, tutorial e privacy, ognuna nella sua schermata.
- Interfaccia in italiano e inglese, tema chiaro e scuro, PWA installabile e funzionamento offline delle parti già visitate.

## Esecuzione locale

Servi la cartella tramite HTTP (il service worker non funziona aprendo direttamente `index.html`):

```powershell
python -m http.server 8080
```

Apri `http://localhost:8080/`. Non serve alcuna installazione né compilazione.

## Architettura

| File | Responsabilità |
| --- | --- |
| `index.html` | Struttura della pagina e caricamento dei moduli |
| `js/app.js` | Interfaccia, catalogo Firestore, persistenza locale, impostazioni, tutorial, sezione Apps (`KODA_MINI_APPS`) |
| `js/admin.js` · `js/translations.js` · `js/extras.js` | Area admin, testi IT/EN, privacy e funzioni accessorie |
| `css/` | Stili e design system |
| `apps/*.html` | Le mini-app (una pagina ciascuna, con la propria icona `*-icon.svg`) |
| `apps/framelab-worker.js` · `apps/framelab-upscale-worker.js` | Vettoriale SVG e ingrandimento AI di FrameLab, fuori dal thread principale |
| `apps/scriba-worker.js` · `apps/scriba-models.js` | Trascrizione di Scriba.AI e cache dedicata del modello (salvato a fette da 32 MB) |
| `apps/allenamento/` | App Allen.AI |
| `vendor/` | Librerie, font e modelli in copia locale, con le licenze: vedi `vendor/LEGGIMI.md` |
| `sw.js` | Shell della PWA, cache runtime e cache delle librerie |
| `android/` | App Android (WebView, Kotlin) pubblicata su Google Play, con il motore LiteRT-LM per Gemma.AI: vedi `android/LEGGIMI.md` |

Per aggiungere un'app alla sezione Apps: crea una pagina in `apps/`, aggiungila all'elenco `KODA_MINI_APPS` in `js/app.js` e ai file in cache di `sw.js`.

## Contratti Dati Firestore

I record degli strumenti possono dichiarare formati e operazioni supportati. Le chiavi di specializzazione stabili sono `excel`, `word`, `pptx`, `pdf`, `images`, `video`, `audio`, `code`, `data` e `automation`.

```json
{
	"specializations": [
		{
			"type": "pptx",
			"capabilities": {
				"create": true,
				"read": true,
				"edit": false
			}
		}
	]
}
```

Le richieste al catalogo per strumenti che creano file Excel o modificano presentazioni PPTX vengono confrontate con questi campi. Se esistono strumenti per la specializzazione richiesta ma nessuno conferma l'operazione richiesta, Koda segnala tale discrepanza invece di presentare una funzionalità non verificata. I record degli strumenti meno recenti senza `specializations` rimangono leggibili e possono comunque essere individuati tramite corrispondenza di nome, categoria e descrizione.

I record delle notizie memorizzano testo in italiano e inglese inserito manualmente più tre hashtag distinti:

```json
{
	"title": { "it": "Titolo italiano", "en": "English title" },
	"content": { "it": "Contenuto italiano", "en": "English content" },
	"hashtags": ["AI", "News", "Tecnologia"]
}
```

I record di notizie legacy i cui campi `title` e `content` sono stringhe continuano a essere supportati.

## Privacy

Preferenze, libreria, cronologia e chat restano sul dispositivo. File, foto, audio e documenti elaborati dalle mini-app non vengono mai caricati su un server. Librerie, font e modelli piccoli sono ospitati insieme all'app (`vendor/`), senza CDN esterni.

Le uniche richieste di rete servono per la shell dell'app, il catalogo Firestore e i video. I modelli più grandi si scaricano una sola volta da Hugging Face, la fonte ufficiale, e restano sul telefono: il modello di Scriba.AI (Whisper small italiano di Litus AI, Apache-2.0) e i modelli di Gemma.AI (Gemma 4 di Google e Qwen2.5 di Alibaba, Apache-2.0). Da Hugging Face passa solo il modello, mai i dati dell'utente.

## Distribuzione

Il workflow `.github/workflows/static.yml` pubblica il sito su GitHub Pages (escludendo `android/`, `tests/`, i file `.md`, `.apk`, `.aab` e `.jks`) e minifica JS e CSS, tranne `vendor/`. Dopo aver modificato un file in cache, incrementa `CACHE_VERSION` in `sw.js`; dopo aver sostituito un file in `vendor/`, incrementa `LIB_CACHE`.

L'app Android si compila con `.\gradlew.bat bundleRelease` nella cartella `android/`: istruzioni e versioni in `android/LEGGIMI.md`.

---

<a id="english"></a>

# Koda AI

Koda AI is a static progressive web app (PWA) to discover, compare and save artificial intelligence tools, watch learning videos and use small apps directly on the phone. It needs no API keys and no application server: the mini-apps process files, photos, audio and text on the device, even offline.

## Features

- **Home**: top bar, animated background with the Koda AI title and a bar that starts the tutorial (or the app chosen in Settings > Home app).
- **Rankings**, **Catalogue** and **Library**: Firestore catalog with progressive loading, comparisons, favorites and personal collections.
- **Cinema**: AI learning videos with favorites and playlists.
- **Apps**: a "phone inside the phone" with seven mini-apps. Each has its own opening animation, follows Koda's theme, color and language and also works offline.
  - **Doc2MD** (`apps/markdown.html`): converts PDF (scanned too, with PaddleOCR v5), Word, PowerPoint, Excel, EPUB, HTML, CSV, text and images to Markdown.
  - **CraftPDF** (`apps/craftpdf.html`): merges PDFs and photos, reorders pages, adds signature and watermark, with a history of created PDFs.
  - **FrameLab** (`apps/framelab.html`): resizes and converts images (with Real-ESRGAN AI upscaling), turns them into SVG, creates icons and favicons, encodes Base64 and extracts frames from videos (ZIP or PDF).
  - **QRadar** (`apps/qradar.html`): reads QR codes and barcodes from the camera or a photo (with product lookup on Open Food Facts) and creates custom QR codes.
  - **Scriba.AI** (`apps/scriba.html`): records or uploads audio and video and transcribes them with the model already downloaded in Gemma.AI, or with Whisper small fine-tuned on Italian (you choose in the settings); editable text with timestamps, TXT and SRT subtitle export.
  - **Gemma.AI** (`apps/gemma.html`): chat with language models running on the phone (Gemma 4 E2B/E4B, Qwen2.5 1.5B) through LiteRT-LM in the Android app; reads photos, audio up to 30 seconds, PDF, CSV and text. It has history, incognito chats and its own settings.
  - **Allen.AI** (`apps/allenamento/`): training plans, rest timer, history with charts and a food diary with barcode scanner.
- **Settings** (gear at the top right): profile, language, theme, appearance, navigation bar, tutorial and privacy, each on its own screen.
- Italian and English interface, light and dark theme, installable PWA and offline use of already visited parts.

## Run Locally

Serve the folder over HTTP (the service worker does not work when opening `index.html` directly):

```powershell
python -m http.server 8080
```

Open `http://localhost:8080/`. No install or build step is needed.

## Architecture

| File | Responsibility |
| --- | --- |
| `index.html` | Page structure and module loading |
| `js/app.js` | UI, Firestore catalog, local persistence, settings, tutorial, Apps section (`KODA_MINI_APPS`) |
| `js/admin.js` · `js/translations.js` · `js/extras.js` | Admin area, IT/EN texts, privacy and extras |
| `css/` | Styles and design system |
| `apps/*.html` | The mini-apps (one page each, with its own `*-icon.svg`) |
| `apps/framelab-worker.js` · `apps/framelab-upscale-worker.js` | FrameLab SVG tracing and AI upscaling, off the main thread |
| `apps/scriba-worker.js` · `apps/scriba-models.js` | Scriba.AI transcription and dedicated model cache (stored in 32 MB slices) |
| `apps/allenamento/` | Allen.AI app |
| `vendor/` | Local copies of libraries, fonts and models, with licenses: see `vendor/LEGGIMI.md` |
| `sw.js` | PWA shell, runtime caching and library cache |
| `android/` | Android app (WebView, Kotlin) published on Google Play, with the LiteRT-LM engine for Gemma.AI: see `android/LEGGIMI.md` |

To add an app to the Apps section: create a page in `apps/`, add it to the `KODA_MINI_APPS` list in `js/app.js` and to the cached files in `sw.js`.

## Firestore Data Contracts

Tool records can declare supported formats and operations. Stable specialization keys are `excel`, `word`, `pptx`, `pdf`, `images`, `video`, `audio`, `code`, `data`, and `automation`.

```json
{
	"specializations": [
		{
			"type": "pptx",
			"capabilities": {
				"create": true,
				"read": true,
				"edit": false
			}
		}
	]
}
```

Catalog requests for tools that create Excel files or edit PPTX presentations are matched against these fields. If tools exist for the requested specialization but none confirms the requested operation, Koda reports that gap instead of presenting an unverified capability. Older tool records without `specializations` remain readable and can still be found through name, category, and description matching.

News records store manually entered Italian and English text plus three distinct hashtags:

```json
{
	"title": { "it": "Titolo italiano", "en": "English title" },
	"content": { "it": "Contenuto italiano", "en": "English content" },
	"hashtags": ["AI", "News", "Tecnologia"]
}
```

Legacy news records whose `title` and `content` are strings remain supported.

## Privacy

Preferences, library, history and chats stay on the device. Files, photos, audio and documents processed by the mini-apps are never uploaded to any server. Libraries, fonts and small models are hosted with the app (`vendor/`), with no external CDN.

The only network requests are for the app shell, the Firestore catalog and videos. Larger models are downloaded once from Hugging Face, the official source, and stay on the phone: the Scriba.AI model (Litus AI's Italian Whisper small, Apache-2.0) and the Gemma.AI models (Google's Gemma 4 and Alibaba's Qwen2.5, Apache-2.0). Only the model comes from Hugging Face, never the user's data.

## Deployment

The `.github/workflows/static.yml` workflow publishes the site to GitHub Pages (excluding `android/`, `tests/`, `.md`, `.apk`, `.aab` and `.jks` files) and minifies JS and CSS, except `vendor/`. After changing a cached file, increment `CACHE_VERSION` in `sw.js`; after replacing a file in `vendor/`, increment `LIB_CACHE`.

The Android app is built with `.\gradlew.bat bundleRelease` in the `android/` folder: instructions and versions in `android/LEGGIMI.md`.
