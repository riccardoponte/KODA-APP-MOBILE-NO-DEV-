🌐 **Lingua / Language:** [🇮🇹 Italiano](#italiano) · [🇬🇧 English](#english)

---

<a id="italiano"></a>

# Koda AI

Koda AI è una progressive web app (PWA) statica per scoprire e confrontare strumenti di intelligenza artificiale e riscrivere prompt. Il modello linguistico viene eseguito direttamente nel browser. L'applicazione non richiede una chiave API per l'IA né un server applicativo.

## Funzionalità

- Ricerca nel catalogo basata su Firestore con ranking deterministico per specializzazione e funzionalità dichiarate di creazione/lettura/modifica (`create`/`read`/`edit`).
- Confronti strutturati degli strumenti basati su loghi con matrici di funzionalità responsive.
- Dettagli degli strumenti con collegamenti incrociati a video correlati, notizie, confronti esplicabili e prompt pronti da copiare. Gli articoli di notizie mostrano gli strumenti citati con azioni di apertura e salvataggio.
- Notizie redatte manualmente in italiano e in inglese con esattamente tre hashtag per elemento.
- Caricamento progressivo da Firestore per strumenti, video e notizie, con pagine basate su cursore completate durante i periodi di inattività (idle time) del browser.
- Generazione locale di testo tramite WebGPU e un Web Worker dedicato.
- Router deterministico bilingue per conoscenza generale, calcoli, percentuali, conversioni di unità, data/ora locale, metriche del testo, riassunti, template, limiti di sicurezza (safety boundaries) e task di scrittura strutturata.
- Un catalogo guidato e impaginato di 22 concetti di IA, tra cui Progetti, assistenti personalizzati, Connettori, Plugin, Skill, uso di strumenti (tool use), memoria, Deep Research, grounding e fondamenti dei modelli. Ciascun concetto include una spiegazione deterministica bilingue, un diagramma animato responsive e supporto per la riduzione del movimento (reduced-motion).
- Modalità inline Prompt Optimizer che riscrive un prompt senza abbandonare la conversazione corrente.
- Cronologia locale delle conversazioni, preferenze e caching PWA.
- Interfaccia in italiano e inglese.

## Esecuzione locale

L'applicazione utilizza moduli JavaScript, un service worker e WebGPU. Servi la cartella tramite HTTP anziché aprire direttamente `index.html`.

```powershell
python -m http.server 8080
```

Apri `http://localhost:8080/` in un browser aggiornato. SmolLM2 utilizza WebGPU quando disponibile e ricorre a WASM come fallback. Anche il recupero del catalogo, i template di prompt e i confronti rimangono disponibili tramite fallback deterministici.

Non è richiesta alcuna installazione di pacchetti né alcuna fase di compilazione (build).

## Test

La suite di regressione locale per l'IA utilizza il test runner integrato di Node e un Worker simulato. Non scarica né esegue SmolLM2.

```powershell
node --test tests/local-ai.test.mjs
```

La suite copre il routing in italiano e inglese, i metadati di presentazione dei concetti di IA, le funzionalità del catalogo e i confronti, il Prompt Optimizer, le trasformazioni, la convalida delle conversazioni aperte, le richieste di file bloccate e l'output del modello respinto.

## Architettura

| File | Responsabilità |
| --- | --- |
| `index.html` | UI dell'applicazione, chat React, catalogo Firestore, persistenza locale, UI privacy |
| `local-ai.js` | Routing deterministico, RAG del catalogo, confronto strumenti, riscrittura prompt, prompt del modello, logica di convalida e fallback |
| `ai-worker.js` | Caricamento di SmolLM2, caching e inferenza al di fuori del thread della UI |
| `sw.js` | Shell della PWA e runtime caching |

Le specifiche dettagliate del modello si trovano in [AI-MODEL.md](AI-MODEL.md).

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

## Richieste di file

Le richieste dirette di generazione di un file restituiscono una risposta deterministica di indisponibilità e non invocano il modello locale. Le richieste di scoperta nel catalogo come "consiglia uno strumento per creare file Excel" rimangono supportate e vengono confrontate con le capacità dichiarate degli strumenti.

## Privacy

La chat normale, il recupero del catalogo, la riscrittura dei prompt e l'inferenza del modello vengono eseguiti nel browser. La cronologia delle conversazioni viene memorizzata nel local storage del browser.

Le richieste di rete sono ancora necessarie per la shell dell'applicazione, il catalogo Firestore, il runtime e un download esplicitamente approvato di SmolLM2. I prompt della chat non vengono inviati con tali richieste. Koda non include alcuna chiave API privata per l'IA nel sito statico.

## Distribuzione

Il workflow in `.github/workflows/deploy.yml` pubblica la root del repository su GitHub Pages. Tutti i percorsi dell'applicazione sono relativi, quindi è supportata la distribuzione sotto un sottopercorso del repository.

Dopo aver modificato un modulo applicativo memorizzato nella cache, incrementa `CACHE_VERSION` in `sw.js` affinché le PWA installate ricevano la nuova shell.

## Limitazioni note

- SmolLM2 135M è l'unico modello locale e può essere eseguito tramite WebGPU o WASM.
- Il testo generato può essere incompleto, incoerente o fattualmente errato. Le informazioni importanti devono essere verificate in modo indipendente.
- La generazione basata sul modello richiede l'approvazione esplicita di un download di circa 118 MB. Fino all'approvazione, Koda restituisce la bozza deterministica verificata senza avviare il download nel Worker.
- SmolLM2 è principalmente in lingua inglese e ha una qualità limitata per l'italiano e la conoscenza generale. La convalida di argomento, lingua e ripetizioni può sostituire l'output respinto con un fallback deterministico.
- Traduzione aperta, riscrittura e conversazione libera possono restituire una bozza verificata qualora l'output del modello alteri nomi o numeri protetti, inventi un URL, divulghi testo del prompt, si ripeta o cambi lingua.
- L'aggiornamento del catalogo e il caricamento del modello non in cache richiedono una connessione di rete. Le risorse dell'app precedentemente memorizzate nella cache possono funzionare offline.

---

<a id="english"></a>

# Koda AI

Koda AI is a static progressive web app for discovering and comparing AI tools and rewriting prompts. The language model runs in the browser. The app does not require an AI API key or an application server.

## Features

- Firestore-backed catalog search with deterministic ranking by specialization and declared create/read/edit capabilities.
- Structured, logo-based tool comparisons with responsive capability matrices.
- Cross-linked tool details with related videos, news, explainable comparisons, and ready-to-copy prompts. News articles expose cited tools with open and save actions.
- Manually authored Italian and English news with exactly three hashtags per item.
- Progressive Firestore loading for tools, videos, and news, with cursor-based pages completed during browser idle time.
- Local text generation through WebGPU and a dedicated Web Worker.
- A bilingual deterministic router for common knowledge, calculations, percentages, unit conversions, local date/time, text metrics, summaries, templates, safety boundaries, and structured writing tasks.
- A guided, paged catalog of 22 AI concepts, including Projects, custom assistants, Connectors, Plugins, Skills, tool use, memory, Deep Research, grounding, and model fundamentals. Every concept has a deterministic bilingual explanation, a responsive animated diagram, and reduced-motion support.
- An inline Prompt Optimizer mode that rewrites a prompt without leaving the current conversation.
- Local conversation history, preferences, and PWA caching.
- Italian and English interface.

## Run Locally

The app uses JavaScript modules, a service worker, and WebGPU. Serve the directory over HTTP instead of opening `index.html` directly.

```powershell
python -m http.server 8080
```

Open `http://localhost:8080/` in a current browser. SmolLM2 uses WebGPU when available and falls back to WASM. Catalog retrieval, prompt templates, and comparisons also remain available through deterministic fallbacks.

There is no package installation or build step.

## Test

The local AI regression suite uses Node's built-in test runner and a simulated Worker. It does not download or execute SmolLM2.

```powershell
node --test tests/local-ai.test.mjs
```

The suite covers Italian and English routing, AI concept presentation metadata, catalog capabilities and comparisons, Prompt Optimizer, transformations, open conversation validation, blocked file requests, and rejected model output.

## Architecture

| File | Responsibility |
| --- | --- |
| `index.html` | Application UI, React chat, Firestore catalog, local persistence, privacy UI |
| `local-ai.js` | Deterministic routing, catalog RAG, tool comparison, prompt rewriting, model prompts, validation, and fallback logic |
| `ai-worker.js` | SmolLM2 loading, caching, and inference outside the UI thread |
| `sw.js` | PWA shell and runtime caching |

The detailed model specification is in [AI-MODEL.md](AI-MODEL.md).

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

## File Requests

Direct requests to generate a file return a deterministic unavailable response and do not invoke the local model. Catalog-discovery requests such as "recommend a tool to create Excel files" remain supported and are matched against declared tool capabilities.

## Privacy

Normal chat, catalog retrieval, prompt rewriting, and model inference run in the browser. Conversation history is stored in browser local storage.

Network requests are still required for the application shell, Firestore catalog, runtime, and an explicitly approved SmolLM2 download. Chat prompts are not sent with those requests. Koda does not include a private AI key in the static site.

## Deployment

The workflow in `.github/workflows/deploy.yml` publishes the repository root to GitHub Pages. All application paths are relative, so deployment under a repository subpath is supported.

After changing a cached application module, increment `CACHE_VERSION` in `sw.js` so installed PWAs receive the new shell.

## Known Limits

- SmolLM2 135M is the sole local model and can run through WebGPU or WASM.
- Generated text can be incomplete, inconsistent, or factually wrong. Important information must be checked independently.
- Model-backed generation requires explicit approval of an approximately 118 MB download. Until approval, Koda returns the verified deterministic draft without starting a Worker download.
- SmolLM2 is primarily English and has limited Italian and general-knowledge quality. Topic, language, and repetition validation can replace rejected output with a deterministic fallback.
- Open-ended translation, rewriting, and conversation may return a verified draft when model output changes protected names or numbers, invents a URL, leaks prompt text, repeats itself, or switches language.
- Catalog refresh and uncached model loading require a network connection. Previously cached app resources can work offline.
