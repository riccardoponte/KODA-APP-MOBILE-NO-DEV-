package ai.koda.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature

class MainActivity : ComponentActivity() {

    private lateinit var root: FrameLayout
    private lateinit var webView: WebView
    private var splashView: WebView? = null
    private var offlineView: WebView? = null

    private val handler = Handler(Looper.getMainLooper())
    private val createdAt = SystemClock.uptimeMillis()
    private var currentLoadFailed = false

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val filePicker =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            // Più file scelti insieme arrivano in clipData; uno solo in data.
            val data = result.data
            val clip = data?.clipData
            val uris = if (result.resultCode == RESULT_OK && clip != null && clip.itemCount > 0) {
                Array(clip.itemCount) { clip.getItemAt(it).uri }
            } else {
                WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
            }
            fileCallback?.onReceiveValue(uris)
            fileCallback = null
        }

    // Salvataggio file locali (MarkitDown .md, backup JSON di Allen.AI, ecc.)
    private var pendingSaveContent: ByteArray? = null
    private val fileSaver =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val content = pendingSaveContent
            pendingSaveContent = null
            val uri = result.data?.data
            if (result.resultCode != RESULT_OK || uri == null || content == null) return@registerForActivityResult
            val ok = runCatching {
                contentResolver.openOutputStream(uri, "wt")?.use { out ->
                    out.write(content)
                } ?: error("OutputStream null")
            }.isSuccess
            Toast.makeText(this, if (ok) R.string.file_saved else R.string.file_save_error, Toast.LENGTH_SHORT).show()
        }

    // Fotocamera (scanner di QRadar e Allen.AI) e microfono (Scriba.AI): solo pagine interne
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingResources: Array<String> = emptyArray()
    private val mediaPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            val req = pendingPermissionRequest
            pendingPermissionRequest = null
            if (req == null) return@registerForActivityResult
            val allowed = pendingResources.filter { res ->
                val perm = androidPermissionFor(res)
                perm == null || result[perm] == true ||
                    ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED
            }
            if (allowed.isNotEmpty()) req.grant(allowed.toTypedArray()) else req.deny()
            // Negato "per sempre": Android non mostra più la richiesta, si propongono le impostazioni
            result.filterValues { !it }.keys.firstOrNull { !shouldShowRequestPermissionRationale(it) }?.let {
                showPermissionSettings(if (it == Manifest.permission.RECORD_AUDIO) R.string.perm_mic else R.string.perm_camera)
            }
        }

    private fun androidPermissionFor(resource: String): String? = when (resource) {
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
        else -> null
    }

    // Permesso posizione per le pagine interne (es. QRadar: "Usa la mia posizione")
    private var pendingGeo: Pair<String, GeolocationPermissions.Callback>? = null
    private val locationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            val (origin, callback) = pendingGeo ?: return@registerForActivityResult
            pendingGeo = null
            val granted = result.values.any { it }
            callback.invoke(origin, granted, false)
            if (!granted && result.keys.none { shouldShowRequestPermissionRationale(it) }) showPermissionSettings(R.string.perm_location)
        }

    /** Spiega che il permesso è disattivato e porta alle impostazioni dell'app. */
    private fun showPermissionSettings(message: Int) {
        if (isFinishing) return
        android.app.AlertDialog.Builder(this)
            .setTitle(R.string.perm_title)
            .setMessage(message)
            .setPositiveButton(R.string.perm_open) { _, _ -> NativeBridge.openAppSettings(this) }
            .setNegativeButton(R.string.perm_cancel, null)
            .show()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )

        root = FrameLayout(this).apply { setBackgroundColor(AppConfig.BACKGROUND_COLOR) }
        webView = createMainWebView()
        root.addView(webView, matchParent())
        setContentView(root)

        // Il contenuto resta tra la barra di stato e quella di navigazione, e sopra la tastiera.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    offlineView != null -> finish()
                    webView.canGoBack() -> webView.goBack()
                    else -> finish()
                }
            }
        })

        if (savedInstanceState != null && webView.restoreState(savedInstanceState) != null) {
            return // rotazione / ritorno dall'app: niente animazione, la pagina è già lì
        }
        showSplash()
        webView.loadUrl(intent?.data?.takeIf(AppConfig::isInternal)?.toString() ?: AppConfig.START_URL)
    }

    // ---------------------------------------------------------------- WebView principale

    @SuppressLint("SetJavaScriptEnabled")
    private fun createMainWebView(): WebView = WebView(this).apply {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        setBackgroundColor(AppConfig.BACKGROUND_COLOR)
        overScrollMode = View.OVER_SCROLL_NEVER

        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true          // localStorage, usato dal sito
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(true)   // window.open -> onCreateWindow
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            allowFileAccess = false
            allowContentAccess = false
            @Suppress("DEPRECATION")
            setGeolocationEnabled(true)       // navigator.geolocation (solo pagine interne, vedi sotto)
            userAgentString = "$userAgentString KodaApp/${BuildConfig.VERSION_NAME}"
        }
        // Il sito gestisce da sé il tema chiaro/scuro: la WebView non deve "scurire" le pagine.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, false)
        }
        CookieManager.getInstance().setAcceptCookie(true)

        NativeBridge.install(this, this@MainActivity) { filename, mimeType, content ->
            launchSaveFile(filename, mimeType, content)
        }

        webViewClient = MainClient()
        webChromeClient = MainChromeClient()
        setDownloadListener { url, _, _, _, _ ->
            Uri.parse(url).takeIf { it.scheme == "http" || it.scheme == "https" }?.let(::openExternal)
        }
    }

    private inner class MainClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (AppConfig.isInternal(uri)) return false
            openExternal(uri)
            return true
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
            currentLoadFailed = false
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) currentLoadFailed = true
        }

        override fun onPageFinished(view: WebView, url: String?) {
            if (currentLoadFailed) showOffline() else hideOffline()
            hideSplashWhenReady()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // Il motore della pagina si è chiuso (es. poca memoria): riavvia l'app invece di chiuderla.
            root.removeView(view)
            view.destroy()
            recreate()
            return true
        }
    }

    private inner class MainChromeClient : WebChromeClient() {
        // Evita l'icona grigia gigante di Play che Android WebView disegna sui <video> prima del primo frame
        override fun getDefaultVideoPoster(): Bitmap =
            Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)

        override fun onShowFileChooser(
            view: WebView,
            callback: ValueCallback<Array<Uri>>,
            params: FileChooserParams,
        ): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            return try {
                filePicker.launch(Intent.createChooser(buildFileIntent(params), getString(R.string.file_chooser_title)))
                true
            } catch (e: ActivityNotFoundException) {
                fileCallback = null
                false
            }
        }

        /**
         * params.createIntent() usa solo il primo tipo di "accept" e non capisce le estensioni
         * (".pdf"): qui le estensioni diventano tipi MIME e si permette la scelta di più file.
         */
        private fun buildFileIntent(params: FileChooserParams): Intent {
            val mimeTypes = params.acceptTypes
                .flatMap { it.split(',') }
                .map { it.trim().lowercase() }
                .filter { it.isNotEmpty() }
                .mapNotNull { type ->
                    if (type.startsWith(".")) MimeTypeMap.getSingleton().getMimeTypeFromExtension(type.removePrefix("."))
                    else type
                }
                .distinct()
            return Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = if (mimeTypes.size == 1) mimeTypes.first() else "*/*"
                if (mimeTypes.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes.toTypedArray())
                if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
        }

        override fun onPermissionRequest(request: PermissionRequest) {
            val origin = request.origin?.let { uri ->
                val port = if (uri.port != -1) ":${uri.port}" else ""
                "${uri.scheme}://${uri.host}$port"
            }
            val wanted = request.resources.filter {
                it == PermissionRequest.RESOURCE_VIDEO_CAPTURE || it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
            }
            if (origin != AppConfig.SITE_ORIGIN || wanted.isEmpty()) {
                request.deny()
                return
            }
            val missing = wanted.mapNotNull(::androidPermissionFor).filter {
                ContextCompat.checkSelfPermission(this@MainActivity, it) != PackageManager.PERMISSION_GRANTED
            }
            if (missing.isEmpty()) {
                request.grant(wanted.toTypedArray())
            } else {
                pendingPermissionRequest?.deny()
                pendingPermissionRequest = request
                pendingResources = wanted.toTypedArray()
                mediaPermissionLauncher.launch(missing.toTypedArray())
            }
        }

        override fun onPermissionRequestCanceled(request: PermissionRequest) {
            if (pendingPermissionRequest == request) pendingPermissionRequest = null
        }

        /** navigator.geolocation: solo per il sito di Koda, chiedendo il permesso ad Android se serve. */
        override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: GeolocationPermissions.Callback) {
            val o = origin ?: ""
            if (o.trimEnd('/') != AppConfig.SITE_ORIGIN) {
                callback.invoke(o, false, false)
                return
            }
            val perms = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            val granted = perms.any {
                ContextCompat.checkSelfPermission(this@MainActivity, it) == PackageManager.PERMISSION_GRANTED
            }
            if (granted) {
                callback.invoke(o, true, false)
            } else {
                pendingGeo?.let { (po, pc) -> pc.invoke(po, false, false) }
                pendingGeo = o to callback
                locationPermissionLauncher.launch(perms)
            }
        }

        override fun onGeolocationPermissionsHidePrompt() {
            // Non si azzera pendingGeo: se il dialogo di Android è aperto, la risposta deve comunque arrivare
        }

        /** window.open / target="_blank": il sito resta nell'app, il resto va nel browser. */
        override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
            val catcher = WebView(this@MainActivity)
            catcher.webViewClient = object : WebViewClient() {
                private var handled = false
                private fun route(uri: Uri) {
                    if (handled) return
                    handled = true
                    if (AppConfig.isInternal(uri)) webView.loadUrl(uri.toString()) else openExternal(uri)
                    handler.post { catcher.destroy() }
                }

                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                    route(request.url)
                    return true
                }

                override fun onPageStarted(v: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                    if (url != null && url != "about:blank") route(Uri.parse(url))
                }
            }
            (resultMsg.obj as WebView.WebViewTransport).webView = catcher
            resultMsg.sendToTarget()
            return true
        }
    }

    // ---------------------------------------------------------------- Salvataggio file nativo

    private fun launchSaveFile(filename: String, mimeType: String, content: ByteArray) {
        pendingSaveContent = content
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mimeType
            putExtra(Intent.EXTRA_TITLE, filename)
        }
        try {
            fileSaver.launch(intent)
        } catch (e: ActivityNotFoundException) {
            pendingSaveContent = null
            Toast.makeText(this, R.string.file_save_error, Toast.LENGTH_SHORT).show()
        }
    }

    // ---------------------------------------------------------------- Link esterni

    private fun openExternal(uri: Uri) {
        try {
            when (uri.scheme?.lowercase()) {
                "http", "https" -> {
                    val colors = CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(AppConfig.BACKGROUND_COLOR)
                        .build()
                    CustomTabsIntent.Builder()
                        .setDefaultColorSchemeParams(colors)
                        .setShowTitle(true)
                        .build()
                        .launchUrl(this, uri)
                }
                "intent" -> {
                    val intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                        component = null
                        selector = null
                    }
                    try {
                        startActivity(intent)
                    } catch (e: ActivityNotFoundException) {
                        intent.getStringExtra("browser_fallback_url")?.let { openExternal(Uri.parse(it)) }
                            ?: throw e
                    }
                }
                else -> startActivity(Intent(Intent.ACTION_VIEW, uri)) // mailto:, tel:, market:, ...
            }
        } catch (e: Exception) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show()
        }
    }

    // ---------------------------------------------------------------- Animazione di apertura

    private fun showSplash() {
        splashView = WebView(this).apply {
            setBackgroundColor(AppConfig.BACKGROUND_COLOR)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = false // l'animazione è solo CSS
            setOnTouchListener { _, _ -> true } // blocca i tocchi finché è visibile
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
            // Inserisce nell'animazione il colore principale scelto in Koda.
            val html = assets.open("splash.html").bufferedReader().use { it.readText() }
                .replace("--accent: #1DB954;", "--accent: ${NativeBridge.savedAccent(this@MainActivity)};")
            loadDataWithBaseURL("file:///android_asset/", html, "text/html", "utf-8", null)
        }
        root.addView(splashView, matchParent())
        handler.postDelayed({ removeSplash() }, AppConfig.SPLASH_MAX_MS)
    }

    private fun hideSplashWhenReady() {
        if (splashView == null) return
        val wait = AppConfig.SPLASH_MIN_MS - (SystemClock.uptimeMillis() - createdAt)
        handler.postDelayed({ removeSplash() }, wait.coerceAtLeast(0))
    }

    private fun removeSplash() {
        val splash = splashView ?: return
        splashView = null
        splash.animate()
            .alpha(0f).scaleX(1.04f).scaleY(1.04f)
            .setDuration(350)
            .withEndAction {
                root.removeView(splash)
                splash.destroy()
            }
            .start()
    }

    // ---------------------------------------------------------------- Pagina "sei offline"

    private fun showOffline() {
        if (offlineView != null) return
        offlineView = WebView(this).apply {
            setBackgroundColor(AppConfig.BACKGROUND_COLOR)
            settings.javaScriptEnabled = false
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.scheme == "koda" && request.url.host == "retry") retry()
                    return true
                }
            }
            loadUrl("file:///android_asset/offline.html")
        }
        // Sotto l'animazione di apertura, se è ancora visibile.
        root.addView(offlineView, if (splashView != null) root.childCount - 1 else root.childCount, matchParent())
    }

    private fun hideOffline() {
        val view = offlineView ?: return
        offlineView = null
        root.removeView(view)
        view.destroy()
    }

    private fun retry() {
        val url = webView.url
        if (url.isNullOrBlank() || !url.startsWith("https://")) webView.loadUrl(AppConfig.START_URL) else webView.reload()
    }

    // ---------------------------------------------------------------- Ciclo di vita

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.data?.takeIf(AppConfig::isInternal)?.let { webView.loadUrl(it.toString()) }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onPause() {
        webView.onPause()
        CookieManager.getInstance().flush()
        super.onPause()
    }

    override fun onDestroy() {
        LlmBridge.release()
        handler.removeCallbacksAndMessages(null)
        pendingPermissionRequest?.deny()
        pendingPermissionRequest = null
        pendingSaveContent = null
        splashView?.destroy()
        offlineView?.destroy()
        webView.destroy()
        super.onDestroy()
    }

    private fun matchParent() = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
    )
}
