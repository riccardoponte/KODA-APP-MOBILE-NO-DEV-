package ai.koda.app

import android.app.ActivityManager
import android.app.DownloadManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.util.Base64
import android.util.Log
import androidx.webkit.JavaScriptReplyProxy
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.ai.edge.litertlm.SamplerConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.Executors

/**
 * Gemma.AI: modelli linguistici sul telefono con LiteRT-LM (lo stesso motore di Google AI Edge Gallery).
 *
 * La mini-app (pagina web in iframe) manda comandi "llm.*" tramite il ponte KodaNative; le risposte
 * (stato dei download, parole della risposta, errori) tornano alla stessa pagina con replyProxy.
 * I modelli si scaricano con il DownloadManager di Android nella memoria privata dell'app.
 */
object LlmBridge {
    private const val TAG = "KodaLlm"
    private const val PREFS = "koda-llm"

    data class ModelDef(
        val id: String, val name: String, val repo: String, val file: String, val commit: String,
        val bytes: Long, val minRamGb: Int, val image: Boolean, val audio: Boolean,
        val topK: Int, val topP: Double, val temperature: Double, val maxTokens: Int,
    ) {
        val url get() = "https://huggingface.co/$repo/resolve/$commit/$file"
    }

    // Stessi modelli (e impostazioni) della lista di Google AI Edge Gallery; nessuno richiede login.
    val MODELS = listOf(
        ModelDef("gemma-4-e2b", "Gemma 4 E2B", "litert-community/gemma-4-E2B-it-litert-lm", "gemma-4-E2B-it.litertlm",
            "6e5c4f1e395deb959c494953478fa5cec4b8008f", 2588147712L, 8, true, true, 64, 0.95, 1.0, 4000),
        ModelDef("gemma-4-e4b", "Gemma 4 E4B", "litert-community/gemma-4-E4B-it-litert-lm", "gemma-4-E4B-it.litertlm",
            "28299f30ee4d43294517a4ac93abd6163412f07f", 3659530240L, 12, true, true, 64, 0.95, 1.0, 4000),
        ModelDef("qwen2.5-1.5b", "Qwen2.5 1.5B", "litert-community/Qwen2.5-1.5B-Instruct", "Qwen2.5-1.5B-Instruct_multi-prefill-seq_q8_ekv4096.litertlm",
            "19edb84c69a0212f29a6ef17ba0d6f278b6a1614", 1597931520L, 6, false, false, 20, 0.8, 0.7, 4096),
    )

    private val main = Handler(Looper.getMainLooper())
    private val exec = Executors.newSingleThreadExecutor()
    @Volatile private var proxy: JavaScriptReplyProxy? = null
    private var appContext: Context? = null

    private var engine: Engine? = null
    private var engineModel: String? = null
    private var engineBackend: String? = null
    private var conversation: Conversation? = null
    @Volatile private var generating = false

    // ---------------------------------------------------------------- messaggi verso la pagina

    private fun emit(ev: String, data: JSONObject = JSONObject()) {
        data.put("kind", "llm").put("ev", ev)
        val text = data.toString()
        main.post { runCatching { proxy?.postMessage(text) } }
    }

    private fun modelsDir(ctx: Context): File = File(ctx.getExternalFilesDir(null) ?: ctx.filesDir, "llm").apply { mkdirs() }
    private fun modelFile(ctx: Context, m: ModelDef) = File(modelsDir(ctx), m.file)
    private fun partFile(ctx: Context, m: ModelDef) = File(modelsDir(ctx), m.file + ".part")
    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ---------------------------------------------------------------- comandi dalla pagina

    fun handle(context: Context, msg: JSONObject, reply: JavaScriptReplyProxy) {
        proxy = reply
        appContext = context.applicationContext
        val ctx = context.applicationContext
        val model = MODELS.firstOrNull { it.id == msg.optString("id") }
        when (msg.optString("op")) {
            "status" -> emitStatus(ctx)
            "download" -> model?.let { download(ctx, it) }
            "cancel" -> model?.let { cancel(ctx, it) }
            "delete" -> model?.let { delete(ctx, it) }
            "load" -> model?.let { load(ctx, it, msg.optString("backend", "gpu")) }
            "reset" -> reset(msg)
            "send" -> send(msg)
            "stop" -> stop()
            "unload" -> exec.execute { unloadNow(); emitStatus(ctx) }
        }
    }

    // ---------------------------------------------------------------- stato e download

    private fun ramGb(ctx: Context): Double {
        val am = ctx.getSystemService(ActivityManager::class.java) ?: return 0.0
        val mi = ActivityManager.MemoryInfo(); am.getMemoryInfo(mi)
        return mi.totalMem / 1_073_741_824.0
    }

    private fun emitStatus(ctx: Context) {
        val dm = ctx.getSystemService(DownloadManager::class.java)
        val arr = JSONArray()
        var anyRunning = false
        for (m in MODELS) {
            val o = JSONObject().put("id", m.id).put("name", m.name).put("bytes", m.bytes).put("minRamGb", m.minRamGb)
                .put("image", m.image).put("audio", m.audio)
            val f = modelFile(ctx, m)
            val dlId = prefs(ctx).getLong("dl_" + m.id, -1L)
            when {
                f.exists() && f.length() > 0 -> o.put("state", "ready")
                dlId >= 0 && dm != null -> {
                    val q = dm.query(DownloadManager.Query().setFilterById(dlId))
                    var state = "none"
                    q?.use { c ->
                        if (c.moveToFirst()) {
                            val st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                            val done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                            when (st) {
                                DownloadManager.STATUS_SUCCESSFUL -> {
                                    val part = partFile(ctx, m)
                                    if (part.exists() && part.renameTo(f)) state = "ready"
                                    prefs(ctx).edit().remove("dl_" + m.id).apply()
                                }
                                DownloadManager.STATUS_FAILED -> {
                                    o.put("error", c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)))
                                    prefs(ctx).edit().remove("dl_" + m.id).apply()
                                    partFile(ctx, m).delete()
                                }
                                else -> {
                                    state = if (st == DownloadManager.STATUS_PAUSED) "paused" else "downloading"
                                    o.put("done", done); anyRunning = true
                                }
                            }
                        } else prefs(ctx).edit().remove("dl_" + m.id).apply()
                    }
                    o.put("state", state)
                }
                else -> o.put("state", "none")
            }
            arr.put(o)
        }
        val free = runCatching { StatFs(modelsDir(ctx).absolutePath).availableBytes }.getOrDefault(0L)
        // Il motore esiste solo per i telefoni a 64 bit
        val supported = android.os.Build.SUPPORTED_64_BIT_ABIS.isNotEmpty()
        emit("status", JSONObject().put("models", arr).put("ramGb", ramGb(ctx)).put("freeBytes", free).put("supported", supported)
            .put("loaded", engineModel ?: JSONObject.NULL).put("backend", engineBackend ?: JSONObject.NULL)
            .put("generating", generating))
        if (anyRunning) { main.removeCallbacks(poll); main.postDelayed(poll, 1000) }
    }

    private val poll = Runnable { appContext?.let { emitStatus(it) } }

    private fun download(ctx: Context, m: ModelDef) {
        if (modelFile(ctx, m).exists()) { emitStatus(ctx); return }
        val free = runCatching { StatFs(modelsDir(ctx).absolutePath).availableBytes }.getOrDefault(Long.MAX_VALUE)
        if (free < m.bytes + 300L * 1024 * 1024) {
            emit("error", JSONObject().put("code", "space").put("id", m.id).put("needBytes", m.bytes).put("freeBytes", free))
            return
        }
        val dm = ctx.getSystemService(DownloadManager::class.java) ?: return
        partFile(ctx, m).delete()
        val req = DownloadManager.Request(Uri.parse(m.url))
            .setTitle("Gemma.AI · ${m.name}")
            .setDescription(ctx.getString(R.string.llm_download_desc))
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationUri(Uri.fromFile(partFile(ctx, m)))
            .setAllowedOverRoaming(false)
        val id = dm.enqueue(req)
        prefs(ctx).edit().putLong("dl_" + m.id, id).apply()
        emitStatus(ctx)
    }

    private fun cancel(ctx: Context, m: ModelDef) {
        val id = prefs(ctx).getLong("dl_" + m.id, -1L)
        if (id >= 0) ctx.getSystemService(DownloadManager::class.java)?.remove(id)
        prefs(ctx).edit().remove("dl_" + m.id).apply()
        partFile(ctx, m).delete()
        emitStatus(ctx)
    }

    private fun delete(ctx: Context, m: ModelDef) {
        exec.execute {
            if (engineModel == m.id) unloadNow()
            modelFile(ctx, m).delete(); partFile(ctx, m).delete()
            emitStatus(ctx)
        }
    }

    // ---------------------------------------------------------------- motore

    private fun unloadNow() {
        runCatching { conversation?.close() }; conversation = null
        runCatching { engine?.close() }; engine = null
        engineModel = null; engineBackend = null; generating = false
    }

    private fun load(ctx: Context, m: ModelDef, preferred: String) {
        exec.execute {
            if (engineModel == m.id && engine != null) { emit("loaded", JSONObject().put("id", m.id).put("backend", engineBackend)); return@execute }
            unloadNow()
            val path = modelFile(ctx, m).absolutePath
            if (!File(path).exists()) { emit("error", JSONObject().put("code", "missing").put("id", m.id)); return@execute }
            emit("loading", JSONObject().put("id", m.id))
            val order = if (preferred == "cpu") listOf("cpu") else listOf("gpu", "cpu")
            var lastError: String? = null
            for (b in order) {
                val e = try {
                    Engine(EngineConfig(
                        modelPath = path,
                        backend = if (b == "gpu") Backend.GPU() else Backend.CPU(),
                        visionBackend = if (m.image) Backend.GPU() else null,
                        audioBackend = if (m.audio) Backend.CPU() else null,
                        maxNumTokens = m.maxTokens,
                        cacheDir = ctx.cacheDir.absolutePath,
                    )).also { it.initialize() }
                } catch (t: Throwable) {
                    Log.w(TAG, "Avvio con $b non riuscito", t); lastError = t.message; null
                }
                if (e != null) { engine = e; engineModel = m.id; engineBackend = b; break }
            }
            if (engine == null) { emit("error", JSONObject().put("code", "load").put("id", m.id).put("message", lastError ?: "")); return@execute }
            emit("loaded", JSONObject().put("id", m.id).put("backend", engineBackend))
        }
    }

    /** Nuova conversazione: istruzioni di sistema, cronologia (solo testo) e parametri di campionamento. */
    private fun reset(msg: JSONObject) {
        exec.execute {
            val e = engine ?: run { emit("error", JSONObject().put("code", "notloaded")); return@execute }
            val m = MODELS.firstOrNull { it.id == engineModel }
            runCatching { conversation?.close() }; conversation = null
            val history = mutableListOf<Message>()
            msg.optJSONArray("history")?.let { h ->
                for (i in 0 until h.length()) {
                    val o = h.optJSONObject(i) ?: continue
                    val text = o.optString("text"); if (text.isBlank()) continue
                    history += if (o.optString("role") == "model") Message.model(text) else Message.user(text)
                }
            }
            val sys = msg.optString("system").trim()
            try {
                conversation = e.createConversation(ConversationConfig(
                    systemInstruction = if (sys.isNotEmpty()) Contents.of(sys) else null,
                    initialMessages = history,
                    samplerConfig = SamplerConfig(
                        msg.optInt("topK", m?.topK ?: 64),
                        msg.optDouble("topP", m?.topP ?: 0.95),
                        msg.optDouble("temperature", m?.temperature ?: 1.0),
                        0,
                    ),
                ))
                emit("ready")
            } catch (t: Throwable) {
                Log.w(TAG, "Conversazione non creata", t)
                emit("error", JSONObject().put("code", "reset").put("message", t.message ?: ""))
            }
        }
    }

    private fun send(msg: JSONObject) {
        // Numero del turno: torna con ogni evento, così la pagina scarta quelli di un turno già interrotto
        val gen = msg.optInt("gen", 0)
        exec.execute {
            val conv = conversation ?: run { emit("error", JSONObject().put("code", "noconversation")); return@execute }
            val contents = mutableListOf<Content>()
            msg.optJSONArray("images")?.let { arr ->
                for (i in 0 until arr.length()) decodeImage(arr.optString(i))?.let { contents += Content.ImageBytes(encodeTga(it)) }
            }
            var audioBytes = 0
            msg.optString("audio").takeIf { it.isNotBlank() }?.let {
                runCatching { Base64.decode(it, Base64.DEFAULT) }
                    .onFailure { t -> Log.w(TAG, "Audio non decodificato", t) }
                    .getOrNull()?.let { wav -> audioBytes = wav.size; contents += Content.AudioBytes(wav) }
            }
            val imageCount = contents.count { it is Content.ImageBytes }
            val text = msg.optString("text")
            if (text.isNotBlank()) contents += Content.Text(text)
            if (contents.isEmpty()) return@execute
            // Conferma alla pagina cosa riceve il modello (utile se un allegato si perde per strada)
            Log.i(TAG, "Invio: $imageCount immagini, audio $audioBytes byte, testo ${text.length} caratteri")
            emit("sent", JSONObject().put("images", imageCount).put("audioBytes", audioBytes).put("gen", gen))
            generating = true
            try {
                conv.sendMessageAsync(Contents.of(contents), object : MessageCallback {
                    override fun onMessage(message: Message) { emit("token", JSONObject().put("text", message.toString()).put("gen", gen)) }
                    override fun onDone() { generating = false; emit("done", JSONObject().put("gen", gen)) }
                    override fun onError(throwable: Throwable) {
                        generating = false
                        if (throwable is java.util.concurrent.CancellationException) emit("done", JSONObject().put("stopped", true).put("gen", gen))
                        else emit("error", JSONObject().put("code", "generate").put("message", throwable.message ?: "").put("gen", gen))
                    }
                })
            } catch (t: Throwable) {
                generating = false
                emit("error", JSONObject().put("code", "generate").put("message", t.message ?: "").put("gen", gen))
            }
        }
    }

    private fun stop() {
        // Fuori dalla coda: deve poter interrompere la generazione in corso.
        // Dopo l'interruzione la conversazione non è più affidabile, quindi la pagina ne crea una nuova
        // (reset) al messaggio successivo: qui basta fermare il motore.
        generating = false
        runCatching { conversation?.cancelProcess() }
    }

    fun release() { exec.execute { unloadNow() } }

    // ---------------------------------------------------------------- immagini

    /** Decodifica (base64, anche "data:image/...;base64,") e riduce il lato lungo a 1024 px. */
    private fun decodeImage(b64: String): Bitmap? {
        val raw = runCatching { Base64.decode(b64.substringAfter("base64,"), Base64.DEFAULT) }.getOrNull() ?: return null
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(raw, 0, raw.size, bounds)
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1024) sample *= 2
        val bmp = BitmapFactory.decodeByteArray(raw, 0, raw.size, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return null
        val scale = 1024f / maxOf(bmp.width, bmp.height)
        return if (scale < 1f) Bitmap.createScaledBitmap(bmp, (bmp.width * scale).toInt().coerceAtLeast(1), (bmp.height * scale).toInt().coerceAtLeast(1), true) else bmp
    }

    /** Come Google AI Edge Gallery: immagine in TGA 32 bit (BGRA, dall'alto in basso). */
    private fun encodeTga(bitmap: Bitmap): ByteArray {
        val w = bitmap.width; val h = bitmap.height
        val pixels = IntArray(w * h)
        val src = if (bitmap.config == Bitmap.Config.ARGB_8888) bitmap else bitmap.copy(Bitmap.Config.ARGB_8888, false)
        src.getPixels(pixels, 0, w, 0, 0, w, h)
        val data = ByteArray(20 + w * h * 4)
        data[0] = 2; data[2] = 2
        data[12] = (w and 0xFF).toByte(); data[13] = ((w shr 8) and 0xFF).toByte()
        data[14] = (h and 0xFF).toByte(); data[15] = ((h shr 8) and 0xFF).toByte()
        data[16] = 32; data[17] = 0x28
        val buf = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN)
        buf.position(20); buf.asIntBuffer().put(pixels)
        return data
    }
}
