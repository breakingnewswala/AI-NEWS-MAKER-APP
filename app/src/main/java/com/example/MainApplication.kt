package com.example

import android.app.Application
import java.io.File

class MainApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        try {
            // Clean up any improperly nested Code Cache inside HTTP Cache
            // that causes Chromium Simple File Enumerator and Simple Index File reconstruction errors
            val badNestedCodeCache = File(cacheDir, "WebView/Default/HTTP Cache/Code Cache")
            if (badNestedCodeCache.exists()) {
                badNestedCodeCache.deleteRecursively()
            }

            // Clean up corrupted or unsigned Chromium WebView variations seed files
            // that trigger [ERROR:variations_seed_loader.cc(37)] Seed missing signature
            val webviewDir = getDir("webview", MODE_PRIVATE)
            listOf(
                File(webviewDir, "variations_seed"),
                File(webviewDir, "variations_seed_new"),
                File(webviewDir, "variations_stamp"),
                File(filesDir, "webview/variations_seed"),
                File(filesDir, "webview/variations_seed_new"),
                File(cacheDir, "WebView/variations_seed"),
                File(cacheDir, "WebView/variations_seed_new")
            ).forEach { seedFile ->
                if (seedFile.exists()) {
                    seedFile.delete()
                }
            }
        } catch (_: Throwable) {}
    }
}

