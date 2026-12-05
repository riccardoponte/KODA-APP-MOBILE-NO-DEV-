package ai.koda.app

import android.net.Uri

/**
 * Impostazioni principali dell'app. Per la maggior parte delle modifiche basta cambiare qui.
 */
object AppConfig {
    /** Pagina aperta all'avvio. */
    const val START_URL = "https://riccardoponte.github.io/KODA-APP-MOBILE-NO-DEV-/#home"

    /** Origine del sito: solo questa riceve il "ponte" nativo (condividi / copia). */
    const val SITE_ORIGIN = "https://riccardoponte.github.io"

    /** Host che si aprono DENTRO l'app. Tutto il resto va nel browser (scheda personalizzata). */
    private val INTERNAL_HOSTS = setOf(
        "riccardoponte.github.io",
        "login.microsoftonline.com",
    )

    /** Durata minima dell'animazione di apertura, così si vede per intero (millisecondi). */
    const val SPLASH_MIN_MS = 2000L

    /** Se il sito non finisce di caricare, l'animazione sparisce comunque dopo questo tempo. */
    const val SPLASH_MAX_MS = 10000L

    /** Colore di sfondo (uguale a --Koda-bg del sito). */
    const val BACKGROUND_COLOR = 0xFF121212.toInt()

    fun isInternal(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase()
        if (scheme != "https") return false
        return uri.host?.lowercase() in INTERNAL_HOSTS
    }
}
