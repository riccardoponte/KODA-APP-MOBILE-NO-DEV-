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
 * Funzioni native che il sito può chiamare: condividi e copia negli appunti.
 *
 * Il sito (index.html, shareViaMedian / copyViaMedian) cerca già `window.median.share.sharePage`
 * e `window.median.clipboard.set`: questo file ricrea quei due comandi, così il sito
 * funziona senza modifiche. Aggiunge anche navigator.share, che la WebView di Android non ha.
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
          window.KodaApp = { platform: 'android', version: '${BuildConfig.VERSION_NAME}' };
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
            navigator.canShare = function () { return true; };
          }
        })();
    """.trimIndent()

    /** Restituisce true se il ponte è stato installato. */
    fun install(webView: WebView, context: Context): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        ) return false

        val origins = setOf(AppConfig.SITE_ORIGIN)
        WebViewCompat.addWebMessageListener(webView, OBJECT_NAME, origins) {
                _: WebView, message: WebMessageCompat, _: Uri, isMainFrame: Boolean, _: JavaScriptReplyProxy ->
            if (isMainFrame) handle(context, message.data)
        }
        WebViewCompat.addDocumentStartJavaScript(webView, SHIM_JS, origins)
        return true
    }

    private fun handle(context: Context, raw: String?) {
        val msg = runCatching { JSONObject(raw ?: return) }.getOrNull() ?: return
        when (msg.optString("type")) {
            "share" -> share(context, msg.optString("text"), msg.optString("url"), msg.optString("title"))
            "copy" -> copy(context, msg.optString("text"))
            "accent" -> saveAccent(context, msg.optString("color"))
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

    private fun copy(context: Context, text: String) {
        val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText("Koda", text))
        // Da Android 13 il sistema mostra già una conferma.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            Toast.makeText(context, R.string.copied, Toast.LENGTH_SHORT).show()
        }
    }
}
