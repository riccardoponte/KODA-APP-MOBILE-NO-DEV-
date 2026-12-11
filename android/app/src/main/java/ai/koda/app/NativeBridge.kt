package ai.koda.app

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.webkit.WebView
import android.widget.Toast
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/**
 * Funzioni native che il sito (e le sue mini-app same-origin) possono chiamare:
 * condividi, copia negli appunti, salvataggio file e salvataggio colore accento.
 *
 * Il sito (index.html, shareViaMedian / copyViaMedian) cerca già `window.median.share.sharePage`
 * e `window.median.clipboard.set`: questo file ricrea quei due comandi, così il sito
 * funziona senza modifiche. Aggiunge anche navigator.share (che la WebView di Android non ha)
 * e window.KodaApp.saveFile per salvare file generati in locale (es. .md di MarkitDown o .json di Allen.AI).
 *
 * I comandi sono disponibili solo per le pagine di AppConfig.SITE_ORIGIN.
 */
object NativeBridge {
    private const val OBJECT_NAME = "KodaNative"

    private val SHIM_JS = """
        (function () {
          if (window.__kodaBridge) return;
          window.__kodaBridge = true;
          var post = function (msg) { window.$OBJECT_NAME.postMessage(JSON.stringify(msg)); };
          // Risposte dell'app (es. Gemma.AI): arrivano solo alla pagina che ha mandato il comando
          var listeners = [];
          window.$OBJECT_NAME.addEventListener('message', function (ev) {
            var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
            listeners.forEach(function (fn) { try { fn(d); } catch (e) {} });
          });
          window.KodaApp = {
            platform: 'android',
            version: '${BuildConfig.VERSION_NAME}',
            // Apre le impostazioni Android di Koda (permessi negati in modo permanente)
            openSettings: function () { post({ type: 'openSettings' }); },
            // Modelli linguistici sul telefono (LiteRT-LM)
            llm: {
              available: true,
              call: function (op, o) { o = o || {}; o.type = 'llm'; o.op = op; post(o); },
              on: function (fn) { listeners.push(fn); }
            },
            saveFile: function (o) {
              o = o || {};
              post({
                type: 'saveFile',
                filename: String(o.filename || 'koda-file.txt'),
                mimeType: String(o.mimeType || 'text/plain'),
                content: String(o.content || ''),
                encoding: o.encoding === 'base64' ? 'base64' : 'utf8'
              });
              return Promise.resolve();
            },
            // Condivide un file (es. PDF) con le app del telefono: contenuto in base64.
            shareFile: function (o) {
              o = o || {};
              post({
                type: 'shareFile',
                filename: String(o.filename || 'koda-file'),
                mimeType: String(o.mimeType || 'application/octet-stream'),
                content: String(o.content || '')
              });
              return Promise.resolve();
            }
          };
          // Compatibilità con il codice scritto per Median
          window.median = window.median || {};
          window.median.share = {
            sharePage: function (o) { o = o || {}; post({ type: 'share', url: o.url || '', text: o.text || '' }); return Promise.resolve(); }
          };
          window.median.clipboard = {
            set: function (o) { o = o || {}; post({ type: 'copy', text: String(o.data || '') }); return Promise.resolve(); }
          };
          if (!navigator.share) {
            navigator.share = function (d) {
              d = d || {};
              post({ type: 'share', url: d.url || '', text: d.text || '', title: d.title || '' });
              return Promise.resolve();
            };
            // Condividiamo testo/link tramite ACTION_SEND: segnaliamo false per file binari
            // così le mini-app (es. MarkitDown) usano il fallback testuale nativo.
            navigator.canShare = function (d) {
              return !(d && d.files && d.files.length);
            };
          }
        })();
    """.trimIndent()

    /** Restituisce true se il ponte è stato installato. */
    fun install(
        webView: WebView,
        context: Context,
        onSaveFile: (filename: String, mimeType: String, content: ByteArray) -> Unit = { _, _, _ -> },
    ): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        ) return false

        val origins = setOf(AppConfig.SITE_ORIGIN)
        WebViewCompat.addWebMessageListener(webView, OBJECT_NAME, origins) {
                _: WebView, message: WebMessageCompat, sourceOrigin: Uri, _: Boolean, reply: JavaScriptReplyProxy ->
            // Consente sia il frame principale sia gli iframe same-origin (mini-app in apps/).
            if (sourceOrigin.toString() == AppConfig.SITE_ORIGIN) {
                handle(context, message.data, reply, onSaveFile)
            }
        }
        WebViewCompat.addDocumentStartJavaScript(webView, SHIM_JS, origins)
        return true
    }

    private fun handle(
        context: Context,
        raw: String?,
        reply: JavaScriptReplyProxy,
        onSaveFile: (filename: String, mimeType: String, content: ByteArray) -> Unit,
    ) {
        val msg = runCatching { JSONObject(raw ?: return) }.getOrNull() ?: return
        when (msg.optString("type")) {
            "llm" -> LlmBridge.handle(context, msg, reply)
            "openSettings" -> openAppSettings(context)
            "share" -> share(context, msg.optString("text"), msg.optString("url"), msg.optString("title"))
            "copy" -> copy(context, msg.optString("text"))
            "accent" -> saveAccent(context, msg.optString("color"))
            "shareFile" -> {
                val bytes = runCatching {
                    android.util.Base64.decode(msg.optString("content"), android.util.Base64.DEFAULT)
                }.getOrNull() ?: return
                shareFile(context, safeFileName(msg.optString("filename"), "koda-file"),
                    msg.optString("mimeType").trim().ifBlank { "application/octet-stream" }, bytes)
            }
            "saveFile" -> {
                val safeName = safeFileName(msg.optString("filename"), "koda-file.txt")
                val mime = msg.optString("mimeType").trim().ifBlank { "text/plain" }
                // I file binari (es. PDF di CraftPDF) arrivano in base64.
                val raw = msg.optString("content")
                val bytes = if (msg.optString("encoding") == "base64") {
                    runCatching { android.util.Base64.decode(raw, android.util.Base64.DEFAULT) }.getOrNull() ?: return
                } else raw.toByteArray(Charsets.UTF_8)
                onSaveFile(safeName, mime, bytes)
            }
        }
    }

    // ---- Colore principale (per la K dell'animazione di apertura)
    private const val PREFS = "koda"
    private const val KEY_ACCENT = "accent"
    private val COLOR_RE = Regex("^#[0-9a-fA-F]{6}$")

    private fun saveAccent(context: Context, color: String) {
        if (!COLOR_RE.matches(color)) return
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ACCENT, color).apply()
    }

    /** Colore principale salvato dall'ultima apertura del sito (verde Koda se non c'è). */
    fun savedAccent(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ACCENT, null)
            ?.takeIf { COLOR_RE.matches(it) } ?: "#1DB954"

    private fun share(context: Context, text: String, url: String, title: String) {
        val body = listOf(text, url).filter { it.isNotBlank() }.joinToString("\n")
        if (body.isBlank()) return
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, body)
            if (title.isNotBlank()) putExtra(Intent.EXTRA_SUBJECT, title)
        }
        context.startActivity(Intent.createChooser(send, context.getString(R.string.share_chooser_title)))
    }

    private fun safeFileName(name: String, fallback: String): String =
        name.replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), "_").trim().take(120).ifBlank { fallback }

    /** Scrive il file nella cache e lo condivide tramite FileProvider. */
    private fun shareFile(context: Context, filename: String, mimeType: String, bytes: ByteArray) {
        val dir = java.io.File(context.cacheDir, "shared").apply { mkdirs() }
        // Tiene pulita la cartella: solo i file condivisi di recente
        dir.listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 60 * 60 * 1000 }?.forEach { it.delete() }
        val file = java.io.File(dir, filename)
        runCatching { file.writeBytes(bytes) }.onFailure { return }
        val uri = androidx.core.content.FileProvider.getUriForFile(context, context.packageName + ".files", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newRawUri(filename, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(send, context.getString(R.string.share_chooser_title)))
    }

    /** Impostazioni Android di Koda: da lì si riattivano posizione e microfono negati per sempre. */
    fun openAppSettings(context: Context) {
        val intent = Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(intent) }
    }

    private fun copy(context: Context, text: String) {
        val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText("Koda", text))
        // Da Android 13 il sistema mostra già una conferma.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            Toast.makeText(context, R.string.copied, Toast.LENGTH_SHORT).show()
        }
    }
}
