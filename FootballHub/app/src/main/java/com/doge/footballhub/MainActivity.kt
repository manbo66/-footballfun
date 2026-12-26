package com.doge.footballhub

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Bundle
import android.os.Build
import android.view.View
import android.view.WindowInsetsController
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream

private const val HOME = "https://appassets.androidplatform.net/assets/www/index.html"
private val sources = setOf("data.zhibo8.cc", "www.dongqiudi.com", "sports.sina.com.cn")

class MainActivity : Activity() {
    private var currentPage: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showPage()
    }

    @Suppress("DEPRECATION")
    private fun applyTheme(page: WebView, dark: Boolean) {
        val color = getColor(if (dark) R.color.screen_dark else R.color.screen_light)
        (page.parent as View).setBackgroundColor(color)
        page.setBackgroundColor(color)
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        if (Build.VERSION.SDK_INT < 35) {
            window.statusBarColor = color
            window.navigationBarColor = color
        }
        if (Build.VERSION.SDK_INT >= 30) {
            val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (dark) 0 else mask, mask)
        } else {
            val mask = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            val flags = window.decorView.systemUiVisibility
            window.decorView.systemUiVisibility = if (dark) flags and mask.inv() else flags or mask
        }
    }

    private fun releasePage(view: WebView) {
        if (currentPage === view) currentPage = null
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }

    @SuppressLint("SetJavaScriptEnabled") // Only the packaged script is permitted by the page CSP.
    private fun showPage() {
        setContentView(R.layout.activity_main)
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(applicationContext))
            .build()
        val page = findViewById<WebView>(R.id.football)
        currentPage = page
        with(page.settings) {
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptEnabled = true
            domStorageEnabled = true
        }
        page.webViewClient = object : WebViewClient() {
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                val container = view.parent as? FrameLayout
                releasePage(view)
                if (!isFinishing && !isDestroyed) {
                    val retry = Button(this@MainActivity).apply {
                        setText(R.string.retry)
                        setOnClickListener { showPage() }
                    }
                    val wrap = ViewGroup.LayoutParams.WRAP_CONTENT
                    container?.addView(retry, FrameLayout.LayoutParams(wrap, wrap, Gravity.CENTER))
                }
                return true
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val uri = request.url
                if (uri.toString() == HOME && request.method == "GET") return assets.shouldInterceptRequest(uri)
                if (!request.isForMainFrame && request.method == "GET" && uri.scheme == "https" &&
                    uri.encodedAuthority == WebViewAssetLoader.DEFAULT_DOMAIN && uri.encodedQuery == null && uri.fragment == null) {
                    return SinaStandings.load(uri.encodedPath.orEmpty())
                }
                if (request.isForMainFrame || uri.scheme != "https" || uri.host == WebViewAssetLoader.DEFAULT_DOMAIN) {
                    return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(byteArrayOf()))
                }
                return null
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (request.isForMainFrame && uri.toString() == HOME) return false
                if (request.isForMainFrame && request.hasGesture() && uri.scheme == "https" &&
                    uri.host in sources && uri.userInfo == null && uri.port == -1) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
                    } catch (_: ActivityNotFoundException) {
                        Toast.makeText(this@MainActivity, R.string.no_browser, Toast.LENGTH_SHORT).show()
                    }
                }
                return true
            }
        }
        val prefs = getSharedPreferences("appearance", MODE_PRIVATE)
        applyTheme(page, prefs.getBoolean("dark", false))
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            val origin = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN
            WebViewCompat.addWebMessageListener(page, "FootballTheme", setOf(origin)) { view, message, _, mainFrame, _ ->
                if (mainFrame && view === currentPage && message.data in setOf("light", "dark")) {
                    val dark = message.data == "dark"
                    applyTheme(view, dark)
                    prefs.edit().putBoolean("dark", dark).apply()
                }
            }
        }
        page.loadUrl(HOME)
    }

    override fun onResume() {
        super.onResume()
        currentPage?.onResume()
    }

    override fun onPause() {
        currentPage?.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        currentPage?.let(::releasePage)
        super.onDestroy()
    }
}
