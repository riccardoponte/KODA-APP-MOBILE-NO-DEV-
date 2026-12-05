# Local AI Model

## Models

| Model | Model ID | Execution | Quantization | Approximate download |
| --- | --- | --- | --- | --- |
| Gemma 3 1B | `onnx-community/gemma-3-1b-it-ONNX` | WebGPU only | `q4f16` (`q4` without shader-f16) | 763 MB |

Koda uses Transformers.js 4.2.0 and the text-generation pipeline in a dedicated Web Worker. Gemma 3 1B is the only local model: Settings show its download state, size, license and removal control. It is stored in the OPFS directory `koda-transformers-cache-gemma3-1b-v1`. On devices without WebGPU no download is offered and Koda uses only its deterministic, verified answers.

Gemma 3 1B is distributed under the [Gemma Terms of Use](https://ai.google.dev/gemma/terms). SmolLM2 135M was removed (weak Italian); its OPFS directory is deleted on startup.

### Model choice (December 2026)

Models compared on the same Italian tasks (Prompt Optimizer, IT↔EN translation, email, short explanation):

| Model | Result |
| --- | --- |
| Gemma 3 270M | Rejected: loses the topic, invents content, cannot translate a simple sentence. |
| Qwen3 1.7B (1.4 GB) | Rejected: terse sections, grammar errors, occasional Chinese words. |
| **Gemma 3 1B (763 MB)** | **Chosen**: correct, natural Italian; good translations; detailed 7-point prompts. |

Gemma 3 1B needs WebGPU. On the CPU (WASM) the `q4` file does not load (`GatherBlockQuantized` is missing) and the 8-bit file loads but runs out of browser memory (`std::bad_alloc`). Inside Android WebView apps a GPU driver failure closes the whole app; the crash guard pauses the model after such a crash. Running Gemma natively in the Android app (MediaPipe/LiteRT) is the planned fix.

### Home chat (Koda Studio engine)

The Home keeps its original look. The input bar has two toggles:

- **Prompt Optimizer** — system prompt with the user's 7-parameter rules (RUOLO, PUBBLICO, TIPO DI CONTENUTO, OBIETTIVO, TONO, VINCOLI, RIFERIMENTI). The Santa Claus letter example and the request are sent in **one** user message: when the example was a previous chat turn, Gemma performed the task instead of writing the prompt. Output is cut after the paragraph of point 7, cleaned, and accepted only with at least 6 headings; otherwise the deterministic 7-point draft is shown.
- **Traduci** — target language selector (IT, EN, ES, FR, DE, PT); prefaces, notes and added quotes are removed.
- Neither toggle active — free chat with the last 6 messages as history; written texts are returned without introductions or closing notes.

Text is streamed while the model writes (`partial` worker messages) and the send button becomes **Stop** (`interrupt`). Without the model, chat and translation explain how to download it and the consent dialog opens; the optimizer returns the deterministic draft.

The older guided/catalog engine (`sendLocalMessageStream`) is still in `local-ai.js` and covered by tests, but the Home uses `sendStudioMessageStream`.

## Runtime Flow

```mermaid
flowchart LR
    U[User message] --> R{Local router}
    R --> S[Guided state machine]
    R --> D[Deterministic handlers]
    R --> C[Firestore catalog RAG]
    R --> P[Prompt Optimizer]
    R --> T[Translation or rewrite]
    R --> G[Open conversation]
    S --> O
    D --> O[Rendered response]
    C --> O
    P --> O
    T --> W[Web Worker]
    G --> W
    W --> V[Local validation]
    V -->|Accepted| O
    V -->|Invalid or unavailable| B[Verified fallback]
    B --> O
```

`local-ai.js` creates a verified draft before model inference. Model output replaces that draft only when mode-specific validation succeeds.

## Response Hardening

Common, bounded requests bypass Gemma 3 1B. Deterministic handlers cover conversation controls, safety and high-stakes boundaries, live-data limitations, arithmetic and percentages, local date/time, text counts, common unit conversions, selected stable definitions and comparisons, extractive summaries, outlines, checklists, agendas, plans, email and social templates, and common Italian/English translations.

Open-ended conversation is limited to AI, models, prompts, and the verified catalog. It has a separate system prompt requiring a direct first sentence, stable knowledge, concise structure, explicit uncertainty, and no invented live data, sources, URLs, or actions. Validation checks topic overlap, language, informative content, prompt leakage, repeated segments, degenerate token repetition, and unapproved URLs. Unrelated conversation is redirected to the guided menu without model inference.

Arbitrary translation and rewriting use a transformation-only prompt. Accepted output must preserve source numbers, URLs, email addresses, placeholders, acronyms, and proper-name tokens. Translation also enforces the target language and rejects unchanged or excessively expanded text.

## AI Concept Explanations

The reviewed bilingual glossary covers 22 concepts: Projects, custom assistants, Gems, Connectors, Plugins, Skills, tool use/function calling, MCP, AI agents, Computer Use, memory, Artifacts/Canvas, Deep Research, RAG, embeddings, fine-tuning, multimodal AI, reasoning models, context windows, tokens, guardrails, and grounding/hallucinations. These requests do not invoke Gemma 3 1B. The router returns a stable `ai-concept-<id>` response type and related-concept quick replies.

The React chat maps every response type to a concept-specific diagram assembled from device, hub, loop, pipeline, convergence, vector-cluster, and context-window visual structures. The diagrams use CSS animation, retain a textual accessible label, adapt to the rendered message width, and stop moving when `prefers-reduced-motion` is enabled. The full written explanation remains visible below each diagram.

## Guided Interaction

Greetings and short or incomplete messages open a deterministic menu with three paths: find an AI tool, compare two AI tools, or explore AI concepts. Each path is an explicit JavaScript state machine and exposes optional quick-reply buttons. The concept selector pages all 22 reviewed entries six at a time and accepts its buttons, typed labels, or page-relative numbers. Comparison suggestions are read from the full live catalog, ordered with featured records first and then alphabetically, and paged four at a time through `Show more`/`Mostra altri`. Suggestions that represent catalog tools include their live catalog logo, with initials as a loading or error fallback. Users can still type a complete freeform question about AI or the catalog from the main menu.

An active path owns the next message. Invalid or unrelated replies repeat the current question and valid choices instead of falling through to open conversation. `back`/`indietro`, `menu`, and `cancel`/`annulla` provide deterministic navigation. Complete supported requests can still bypass the menu.

Guided recommendations use only declared Firestore specializations and create/read/edit capabilities. All compatible records are available in pages of four through `Show more`/`Mostra altri`; each card preloads its catalog logo and keeps initials visible while loading or after an image error. Guided comparisons use verified catalog records. No guided step invokes Gemma 3 1B.

## Retrieval and Grounding

### Catalog RAG

Catalog entries come from Firestore and are ranked locally. Name matches, category and description terms, aliases, alternatives, requested pricing, structured specializations, and declared capabilities contribute to the score. Controlled family aliases resolve common shorthand such as `GPT` to `ChatGPT` and `Gemini` to `Google Gemini`; full catalog names take precedence on overlaps, so `Zero GPT` remains distinct. Guided tool selection also accepts a very close spelling error only when one catalog name is the unique match, and displays the interpreted name before continuing. The router detects both the requested area (`excel`, `word`, `pptx`, `pdf`, `images`, `video`, `audio`, `code`, `data`, or `automation`) and the requested operation (`create`, `read`, or `edit`).

When structured candidates exist, only tools with a compatible declared capability are recommended. If the specialization exists but the operation is not confirmed for any tool, the deterministic response states that no compatible capability is recorded. Legacy records without structured metadata retain the previous text-based ranking fallback when no structured candidate is available.

Tool comparisons are deterministic and use only Firestore fields. They include logos in the UI, descriptions, categories, pricing, websites, specialization badges, and a create/read/edit matrix. Missing values are labeled as not specified; the recommendation distinguishes declared coverage from output quality. At most five verified records are placed in a model prompt. Unknown tool names and unverified bullet entries are rejected.

### Prompt Optimizer

Prompt Optimizer is an inline mode in the existing conversation. Toggling it does not clear messages or open a separate chat. With Gemma 3 1B the model rewrites the deterministic seven-section draft; the result is cleaned and validated, otherwise the draft is shown.

### File Requests

Explicit requests to generate files return a deterministic unavailable response. They do not invoke Gemma 3 1B and do not attach downloadable content. Requests to find catalog tools capable of creating or editing a format remain supported.

## Loading, Caching, and Timeouts

- No model download starts automatically when the application opens.
- A request that could use generation keeps the verified deterministic result when Gemma 3 1B is absent and opens an explicit consent dialog. The dialog identifies the 118 MB download, current model storage, expected backend, and removal path.
- Download starts only after confirmation. Once downloaded, subsequent eligible requests can invoke Gemma 3 1B.
- Transformers.js downloads model assets from Hugging Face and its runtime from jsDelivr.
- Transformers.js uses a custom OPFS cache that streams weights to local browser storage. Existing Cache API entries remain readable as a compatibility fallback. The service worker caches application modules, not model weights.
- The Gemma cache uses a dedicated directory. The Settings removal command terminates the worker and deletes the OPFS directory, compatibility Cache Storage entry, and local download marker.
- Gemma 3 1B runs only on WebGPU; without it no download is offered.
- Normal model requests use a 120-second inactivity timeout. WASM requests use 240 seconds.
- The worker aggregates downloaded bytes across concurrent files and emits monotonic progress at a limited rate.

If WebGPU is unavailable or the worker fails, Koda switches to the verified deterministic result. A failed worker is not repeatedly recreated during the same page session.

## Regression Tests

Run the local suite from the application directory:

```powershell
node --test tests/local-ai.test.mjs
```

The suite uses a simulated Worker and controlled outputs, so it tests model acceptance and rejection without loading model weights. It also covers explicit download consent, AI concept response types, multi-turn guided recommendations, comparisons, blocked file requests, quick-reply metadata, and focus recovery. Intent and strategy metadata distinguish deterministic, accepted-model, and verified-fallback paths.

## Limitations

Gemma 3 1B is optimized for size and speed. It primarily understands English and has limited factual recall, reasoning, context handling, and Italian quality. Raw output may be irrelevant, repetitive, incomplete, or switch language.

Koda mitigates these limits with short prompts, reduced history, deterministic drafts, verified catalog records, language and topic validation, repetition checks, and mode-specific fallbacks. Invalid model output is discarded. These controls reduce risk but do not make generated content authoritative. Users should verify important factual, financial, medical, legal, or security-related output.