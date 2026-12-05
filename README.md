🌐 **Lingua / Language:** [🇮🇹 Italiano](#italiano) · [🇬🇧 English](#english)

---

<a id="italiano"></a>

# Koda AI

Koda AI è una progressive web app (PWA) statica per scoprire, confrontare e salvare strumenti di intelligenza artificiale, guardare video formativi e usare piccole app direttamente nel browser. Non richiede chiavi API né un server applicativo.

## Funzionalità

- **Home**: barra superiore, sfondo animato con la scritta Koda AI e una barra che avvia il tutorial (oppure l'app scelta in Impostazioni > App nella Home).
- **Classifiche**, **Catalogo** e **Libreria**: catalogo Firestore con caricamento progressivo, confronti, preferiti e collezioni personali.
- **Cinema**: video formativi sull'AI con preferiti e playlist.
- **Apps**: un "telefono nel telefono" con app pronte da aprire. La prima è **MarkitDown** (`apps/markdown.html`), che converte in Markdown PDF (anche scansionati, con OCR), Word, PowerPoint, Excel, EPUB, HTML, CSV, testo e immagini. La conversione avviene nel browser; PDF.js e Tesseract.js vengono scaricati solo al primo uso. La seconda è **Allenamento** (`apps/allenamento/`): schede di allenamento, timer di recupero, storico con grafici e diario alimentare con scanner di codici a barre. Ogni app ha la sua animazione di apertura, una barra in alto e una barra di navigazione come Koda.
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
| `index.html` | Interfaccia, catalogo Firestore, persistenza locale, impostazioni, tutorial, sezione Apps |
| `apps/markdown.html` | App MarkitDown (conversione documenti → Markdown) |
| `apps/markitdown-icon.svg` | Icona di MarkitDown |
| `apps/allenamento/` | App Allenamento: schede, esecuzione con timer, storico e diario alimentare |
| `apps/allenamento-icon.svg` | Icona di Allenamento |
| `sw.js` | Shell della PWA e cache runtime |
| `android/` | App Android (WebView) pubblicata su Google Play: vedi `android/LEGGIMI.md` |

Per aggiungere un'app alla sezione Apps: crea una pagina in `apps/` e aggiungila all'elenco `KODA_MINI_APPS` in `index.html`.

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

Preferenze, libreria e cronologia restano nel local storage del browser. I documenti convertiti con MarkitDown non vengono caricati su alcun server. Le richieste di rete servono per la shell dell'app, il catalogo Firestore, i video e le librerie di MarkitDown.

Il modello AI locale (Gemma 3 1B) è stato rimosso: all'avvio l'app cancella i modelli eventualmente scaricati in precedenza per liberare spazio.

## Distribuzione

Il workflow `.github/workflows/static.yml` pubblica il sito su GitHub Pages (escludendo `android/`, `tests/`, i file `.md`, `.apk`, `.aab` e `.jks`). Dopo aver modificato un file in cache, incrementa `CACHE_VERSION` in `sw.js`.

---

<a id="english"></a>

# Koda AI

Koda AI is a static progressive web app (PWA) to discover, compare and save artificial intelligence tools, watch learning videos and use small apps directly in the browser. It needs no API keys and no application server.

## Features

- **Home**: top bar, animated background with the Koda AI title and a bar that starts the tutorial (or the app chosen in Settings > Home app).
- **Rankings**, **Catalogue** and **Library**: Firestore catalog with progressive loading, comparisons, favorites and personal collections.
- **Cinema**: AI learning videos with favorites and playlists.
- **Apps**: a "phone inside the phone" with ready-to-open apps. The first is **MarkitDown** (`apps/markdown.html`), which converts PDF (scanned too, with OCR), Word, PowerPoint, Excel, EPUB, HTML, CSV, text and images to Markdown. Conversion happens in the browser; PDF.js and Tesseract.js are downloaded on first use only. The second is **Workout** (`apps/allenamento/`): training plans, rest timer, history with charts and a food diary with barcode scanner. Each app has its own opening animation, a top bar and a navigation bar like Koda.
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
| `index.html` | UI, Firestore catalog, local persistence, settings, tutorial, Apps section |
| `apps/markdown.html` | MarkitDown app (document → Markdown conversion) |
| `apps/markitdown-icon.svg` | MarkitDown icon |
| `apps/allenamento/` | Workout app: plans, timed sessions, history and food diary |
| `apps/allenamento-icon.svg` | Workout icon |
| `sw.js` | PWA shell and runtime caching |
| `android/` | Android app (WebView) published on Google Play: see `android/LEGGIMI.md` |

To add an app to the Apps section: create a page in `apps/` and add it to the `KODA_MINI_APPS` list in `index.html`.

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

Preferences, library and history stay in browser local storage. Documents converted with MarkitDown are never uploaded to any server. Network requests are needed for the app shell, the Firestore catalog, videos and the MarkitDown libraries.

The local AI model (Gemma 3 1B) was removed: on startup the app deletes any previously downloaded models to free space.

## Deployment

The `.github/workflows/static.yml` workflow publishes the site to GitHub Pages (excluding `android/`, `tests/`, `.md`, `.apk`, `.aab` and `.jks` files). After changing a cached file, increment `CACHE_VERSION` in `sw.js`.
