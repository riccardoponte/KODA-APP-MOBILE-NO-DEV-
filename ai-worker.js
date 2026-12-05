import { env, pipeline, TextStreamer, InterruptableStoppingCriteria } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0/dist/transformers.min.js';

const DEFAULT_MODEL_KEY = 'gemma3-1b';
// Il modello ha la sua cartella nell'archivio del browser (OPFS).
// I nomi devono coincidere con local-ai.js.
const MODEL_CATALOG = Object.freeze({
    // Gemma 3 1B: il modello che scrive meglio in italiano tra quelli che girano nel browser.
    // Richiede WebGPU: sul processore (WASM) la versione q4 non si avvia (manca GatherBlockQuantized)
    // e quella a 8 bit esaurisce la memoria del browser.
    'gemma3-1b': Object.freeze({
        id: 'onnx-community/gemma-3-1b-it-ONNX',
        webgpuDownloadBytes: 763000000,
        wasmDownloadBytes: 1001000000,
        loader: 'pipeline',
        webgpuDtype: 'q4f16',
        webgpuFallbackDtype: 'q4',
        webgpuFallbackBytes: 859000000,
        wasmDtype: 'uint8',
        singleFileDtypes: ['uint8'],
        requiresWebGPU: true,
        cacheDirectory: 'koda-transformers-cache-gemma3-1b-v1',
        maxRequestTokens: 900,
        maxWasmTokens: 900,
        repetitionPenalty: 1.05
    })
});
const DEFAULT_MAX_NEW_TOKENS = 120;
// Cartelle di modelli non più usati: vengono cancellate per liberare spazio.
const RETIRED_OPFS_CACHE_DIRECTORIES = [
    'koda-transformers-cache-v1',
    'koda-transformers-cache-smollm2-v1',
    'koda-transformers-cache-gemma3-270m-v1',
    'koda-transformers-cache-gemma3-270m-v2'
];

class OPFSModelCache {
    constructor(cacheDirectory) {
        this.writeError = null;
        this.directoryPromise = self.navigator?.storage?.getDirectory
            ? self.navigator.storage.getDirectory().then(async root => {
                await Promise.all(RETIRED_OPFS_CACHE_DIRECTORIES.map(name => root.removeEntry(name, { recursive: true }).catch(() => {})));
                return root.getDirectoryHandle(cacheDirectory, { create: true });
            })
            : Promise.resolve(null);
        this.browserCachePromise = typeof caches === 'undefined'
            ? Promise.resolve(null)
            : caches.open('transformers-cache').then(async cache => {
                const requests = await cache.keys();
                await Promise.all(requests
                    .filter(request => (/\/gemma-[34]-/i.test(request.url) && !/gemma-3-1b/i.test(request.url)) || /smollm/i.test(request.url))
                    .map(request => cache.delete(request)));
                return cache;
            }).catch(() => null);
    }

    async getKey(request) {
        const bytes = new TextEncoder().encode(String(request));
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    }

    async readMetadata(directory, key) {
        try {
            const handle = await directory.getFileHandle(`${key}.json`);
            return JSON.parse(await (await handle.getFile()).text());
        } catch (error) {
            return null;
        }
    }

    async match(request) {
        const directory = await this.directoryPromise;
        if (directory) {
            const key = await this.getKey(request);
            const metadata = await this.readMetadata(directory, key);
            if (metadata?.complete) {
                try {
                    const handle = await directory.getFileHandle(`${key}.bin`);
                    const file = await handle.getFile();
                    if (file.size === metadata.size) {
                        return new Response(file, {
                            status: metadata.status || 200,
                            statusText: metadata.statusText || '',
                            headers: metadata.headers || {}
                        });
                    }
                } catch (error) {
                    // Fall through to the legacy browser cache.
                }
            }
        }

        const browserCache = await this.browserCachePromise;
        return browserCache?.match(request);
    }

    async put(request, response, progressCallback) {
        try {
            const directory = await this.directoryPromise;
            if (!directory || !response?.body) {
                const browserCache = await this.browserCachePromise;
                if (!browserCache) throw new Error('MODEL_CACHE_UNAVAILABLE');
                await browserCache.put(request, response);
                return;
            }

            const key = await this.getKey(request);
            await directory.removeEntry(`${key}.json`).catch(() => {});
            const dataHandle = await directory.getFileHandle(`${key}.bin`, { create: true });
            const writable = await dataHandle.createWritable({ keepExistingData: false });
            const reader = response.body.getReader();
            const total = Number(response.headers.get('content-length')) || 0;
            let loaded = 0;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                await writable.write(value);
                loaded += value.byteLength;
                if (typeof progressCallback === 'function' && total > 0) {
                    progressCallback({ progress: (loaded / total) * 100, loaded, total });
                }
            }
            await writable.close();

            const metadata = {
                complete: true,
                size: loaded,
                status: response.status,
                statusText: response.statusText,
                headers: Object.fromEntries(response.headers.entries())
            };
            const metadataHandle = await directory.getFileHandle(`${key}.json`, { create: true });
            const metadataWritable = await metadataHandle.createWritable({ keepExistingData: false });
            await metadataWritable.write(JSON.stringify(metadata));
            await metadataWritable.close();
        } catch (error) {
            this.writeError = error instanceof Error ? error : new Error(String(error));
            throw error;
        }
    }

    resetWriteError() {
        this.writeError = null;
    }
}

// La cartella della cache si sceglie quando si sa quale modello caricare (vedi loadRuntime).
let modelCache = null;
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useCustomCache = true;
env.useBrowserCache = false;
env.backends.onnx.wasm.numThreads = 1;

let activeModelKey = null;
// Permette di fermare la scrittura in corso (pulsante "Ferma" nella chat).
let currentStopper = null;
let runtimePromise = null;

const postStatus = (state, detail = {}) => {
    self.postMessage({ type: 'status', state, ...detail });
};

const normalizeProgress = progress => {
    const loaded = Number(progress.loaded);
    const total = Number(progress.total);
    const reportedPercentage = Number(progress.progress);
    const percentage = Number.isFinite(reportedPercentage)
        ? reportedPercentage
        : Number.isFinite(loaded) && Number.isFinite(total) && total > 0
            ? (loaded / total) * 100
            : NaN;
    return {
        file: typeof progress.file === 'string' ? progress.file : '',
        loaded: Number.isFinite(loaded) ? Math.max(0, loaded) : null,
        total: Number.isFinite(total) ? Math.max(0, total) : null,
        progress: Number.isFinite(percentage) ? Math.max(0, Math.min(100, percentage)) : null
    };
};

const getModelDefinition = modelKey => {
    const normalizedKey = typeof modelKey === 'string' ? modelKey : DEFAULT_MODEL_KEY;
    const definition = MODEL_CATALOG[normalizedKey];
    if (!definition) throw new Error('UNKNOWN_LOCAL_MODEL');
    return { key: normalizedKey, ...definition };
};

const selectExecution = async (modelDefinition, preferWasm = false) => {
    let storageBindingLimit = 0;
    // Dentro le app Android (WebView) la scheda grafica gira nello stesso processo
    // dell'app: un errore del driver chiuderebbe l'app. Lì si usa il processore.
    if (self.navigator?.gpu && !preferWasm) {
        try {
            const adapter = await self.navigator.gpu.requestAdapter();
            storageBindingLimit = Number(adapter?.limits?.maxStorageBufferBindingSize || 0);
            if (adapter) {
                // I pesi "f16" richiedono il supporto shader-f16 della scheda grafica:
                // senza, si usa la versione q4 (un po' più grande ma compatibile).
                const supportsF16 = adapter.features?.has?.('shader-f16') === true;
                const dtype = /f16/.test(modelDefinition.webgpuDtype) && !supportsF16
                    ? (modelDefinition.webgpuFallbackDtype || 'q4')
                    : modelDefinition.webgpuDtype;
                return {
                    device: 'webgpu',
                    dtype,
                    backend: 'webgpu',
                    storageBindingLimit,
                    downloadBytes: dtype === modelDefinition.webgpuDtype
                        ? modelDefinition.webgpuDownloadBytes
                        : modelDefinition.webgpuFallbackBytes || modelDefinition.wasmDownloadBytes
                };
            }
        } catch (error) {
            console.warn('WebGPU adapter unavailable, using WASM.', error);
        }
    }
    if (modelDefinition.requiresWebGPU) throw new Error('WEBGPU_REQUIRED');
    return {
        device: 'wasm',
        dtype: modelDefinition.wasmDtype,
        backend: 'wasm',
        storageBindingLimit,
        downloadBytes: modelDefinition.wasmDownloadBytes
    };
};

const loadRuntime = async (requestedModelKey, preferWasm = false) => {
    const modelDefinition = getModelDefinition(requestedModelKey);
    if (activeModelKey && activeModelKey !== modelDefinition.key) {
        throw new Error('MODEL_SWITCH_REQUIRES_WORKER_RESTART');
    }

    if (!runtimePromise) {
        activeModelKey = modelDefinition.key;
        if (!modelCache) {
            modelCache = new OPFSModelCache(modelDefinition.cacheDirectory);
            env.customCache = modelCache;
        }
        modelCache.resetWriteError();
        runtimePromise = selectExecution(modelDefinition, preferWasm).then(async execution => {
            const modelDetail = { modelKey: modelDefinition.key, model: modelDefinition.id };
            postStatus('loading', { progress: 0, ...modelDetail, ...execution });
            const loadedBytesByFile = new Map();
            let lastProgressValue = -1;
            let lastProgressAt = 0;
            const progressCallback = progress => {
                if (progress?.status === 'progress' || progress?.status === 'progress_total') {
                    const normalized = normalizeProgress(progress);
                    if (normalized.file && Number.isFinite(normalized.loaded)) {
                        const previousLoaded = loadedBytesByFile.get(normalized.file) || 0;
                        loadedBytesByFile.set(normalized.file, Math.max(previousLoaded, normalized.loaded));
                    }
                    const aggregateLoaded = [...loadedBytesByFile.values()].reduce((sum, loaded) => sum + loaded, 0);
                    const aggregateProgress = aggregateLoaded > 0 && execution.downloadBytes > 0
                        ? Math.min(99, (aggregateLoaded / execution.downloadBytes) * 100)
                        : Number.isFinite(normalized.progress)
                            ? Math.min(99, normalized.progress)
                            : null;
                    const progressValue = Number.isFinite(aggregateProgress) ? Math.floor(aggregateProgress) : -1;
                    const now = Date.now();
                    if (progressValue > lastProgressValue || now - lastProgressAt >= 300) {
                        lastProgressValue = Math.max(lastProgressValue, progressValue);
                        lastProgressAt = now;
                        postStatus('loading', {
                            file: normalized.file,
                            progress: Math.max(0, lastProgressValue),
                            ...modelDetail,
                            ...execution
                        });
                    }
                }
            };

            const generator = await pipeline('text-generation', modelDefinition.id, {
                device: execution.device,
                dtype: execution.dtype,
                // Alcune versioni (es. Gemma 1B a 8 bit) sono un file unico, senza file di dati separato.
                ...(modelDefinition.singleFileDtypes?.includes(execution.dtype) ? { use_external_data_format: false } : {}),
                progress_callback: progressCallback
            });
            return { generator, modelDefinition, execution };
        }).catch(error => {
            activeModelKey = null;
            runtimePromise = null;
            throw error;
        });
    }

    return runtimePromise;
};

const getGeneratedText = output => {
    const generated = output?.[0]?.generated_text;
    if (Array.isArray(generated)) {
        const lastMessage = generated.at(-1);
        return typeof lastMessage?.content === 'string' ? lastMessage.content.trim() : '';
    }
    return typeof generated === 'string' ? generated.trim() : '';
};

const normalizeTokenLimit = (value, maximum) => Number.isFinite(value)
    ? Math.max(32, Math.min(maximum, Math.round(value)))
    : Math.min(DEFAULT_MAX_NEW_TOKENS, maximum);

const generate = async (requestId, input, requestedTokens, requestedModelKey, options = {}) => {
    try {
        const runtime = await loadRuntime(requestedModelKey, options.preferWasm === true);
        const { execution, modelDefinition } = runtime;
        const maximum = execution.backend === 'wasm' ? modelDefinition.maxWasmTokens : modelDefinition.maxRequestTokens;
        const tokenLimit = normalizeTokenLimit(requestedTokens, maximum);
        const modelDetail = { modelKey: modelDefinition.key, model: modelDefinition.id };
        postStatus('generating', { progress: null, generatedWords: 0, ...modelDetail, ...execution });

        // Il testo arriva alla pagina mentre viene scritto ("partial").
        // stopAtBlankLine ferma la scrittura alla prima riga vuota dopo del testo:
        // serve quando si chiede un solo paragrafo.
        const stopper = new InterruptableStoppingCriteria();
        currentStopper = stopper;
        let streamedText = '';
        let lastPartialAt = 0;
        const streamer = runtime.generator.tokenizer ? new TextStreamer(runtime.generator.tokenizer, {
            skip_prompt: true,
            skip_special_tokens: true,
            callback_function: chunk => {
                streamedText += chunk;
                if (options.stopAtBlankLine && /\S[^\n]*\n\s*\n/.test(streamedText)) stopper.interrupt();
                const now = Date.now();
                if (now - lastPartialAt < 120) return;
                lastPartialAt = now;
                const generatedWords = streamedText.trim() ? streamedText.trim().split(/\s+/).length : 0;
                postStatus('generating', { progress: null, generatedWords, ...modelDetail, ...execution });
                self.postMessage({ type: 'partial', requestId, text: streamedText });
            }
        }) : undefined;

        const output = await runtime.generator(input, {
            max_new_tokens: tokenLimit,
            do_sample: false,
            repetition_penalty: modelDefinition.repetitionPenalty,
            return_full_text: false,
            stopping_criteria: stopper,
            // Opzioni del modello per il formato della chat (es. Qwen3: niente "ragionamento" nascosto).
            ...(Array.isArray(input) && modelDefinition.chatTemplateKwargs
                ? { tokenizer_encode_kwargs: modelDefinition.chatTemplateKwargs }
                : {}),
            ...(streamer ? { streamer } : {})
        });
        const text = (typeof input === 'string'
            ? String(output?.[0]?.generated_text || '').trim()
            : getGeneratedText(output)) || streamedText.trim();
        // Fermato dall'utente prima di scrivere qualcosa: risposta vuota, non un errore.
        if (!text && !stopper.interrupted) throw new Error('EMPTY_MODEL_RESPONSE');
        postStatus('ready', { progress: null, ...modelDetail, ...execution });
        self.postMessage({ type: 'result', requestId, text });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        self.postMessage({ type: 'error', requestId, message });
    }
};

self.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type === 'preload') {
        void loadRuntime(data.modelKey, data.preferWasm === true).then(runtime => {
            if (modelCache?.writeError) throw new Error('MODEL_CACHE_WRITE_FAILED');
            const modelDetail = { modelKey: runtime.modelDefinition.key, model: runtime.modelDefinition.id };
            postStatus('ready', { ...modelDetail, ...runtime.execution });
        }).catch(error => {
            const message = error instanceof Error ? error.message : String(error);
            self.postMessage({ type: 'preload-error', modelKey: data.modelKey, message });
        });
    } else if (data.type === 'interrupt') {
        currentStopper?.interrupt();
    } else if (data.type === 'generate' && typeof data.requestId === 'string' && (Array.isArray(data.messages) || typeof data.prompt === 'string')) {
        const input = typeof data.prompt === 'string' ? data.prompt : data.messages;
        void generate(data.requestId, input, data.maxNewTokens, data.modelKey, {
            preferWasm: data.preferWasm === true,
            stopAtBlankLine: data.stopAtBlankLine === true
        });
    }
});
