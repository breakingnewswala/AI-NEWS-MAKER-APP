package com.example

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import com.example.ui.screens.BreakingNewsStudioWebView
import com.example.ui.theme.MyApplicationTheme
import com.example.util.configureAppCheck

class MainActivity : ComponentActivity() {
    private fun extractDeepLinkParams(deepLinkIntent: Intent?): Pair<String, String> {
        val data: Uri? = deepLinkIntent?.data
        if (data == null) return "home" to ""
        val orderId = data.getQueryParameter("cf_order_id") ?: data.getQueryParameter("order_id")
        val path = (data.path ?: "").lowercase()
        val tab = when {
            path.contains("profile") || path.contains("plans") -> "profile"
            path.contains("studio") -> "studio"
            path.contains("videos") -> "videos"
            path.contains("newsroom") -> "newsroom"
            path.contains("terms") -> "terms"
            path.contains("privacy") -> "privacy"
            path.contains("refund") -> "refunds"
            path.contains("support") -> "support"
            path.contains("delete-account") -> "delete-account"
            else -> "home"
        }
        val query = if (!orderId.isNullOrBlank()) "cf_order_id=${Uri.encode(orderId)}" else ""
        return tab to query
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureAppCheck(this, intent)
        try {
            com.example.data.AuthManager.init(this)
        } catch (t: Throwable) {
            android.util.Log.e("MainActivity", "Auth init failed", t)
        }
        val (initialTab, initialQuery) = extractDeepLinkParams(intent)
        enableEdgeToEdge()
        setContent {
            MyApplicationTheme {
                BreakingNewsStudioWebView(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF0F172A))
                        .statusBarsPadding()
                        .navigationBarsPadding(),
                    initialTab = initialTab,
                    initialQuery = initialQuery,
                    onWebViewCreated = { activeWebView = it }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val (tab, query) = extractDeepLinkParams(intent)
        if (query.isNotBlank()) {
            val targetUrl = "https://appassets.androidplatform.net/assets/news_studio/index.html?tab=$tab&$query#$tab"
            activeWebView?.loadUrl(targetUrl)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 1010) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED
            val status = if (granted) "granted" else "denied"
            activeWebView?.evaluateJavascript(
                "if (window.onNotificationPermissionResult) { window.onNotificationPermissionResult('$status'); }",
                null
            )
        }
    }

    companion object {
        var activeWebView: android.webkit.WebView? = null
    }
}
