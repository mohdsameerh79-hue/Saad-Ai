package com.saadai.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.ValueCallback
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private val io = Executors.newSingleThreadExecutor()
    private var pendingLanguage = "hi-IN"
    private var imageFileCallback: ValueCallback<Array<android.net.Uri>>? = null

    private var pageLoaded = false
    private var pendingStartVoice = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) tts?.language = Locale.forLanguageTag("hi-IN")
        }
        pendingStartVoice = intent.getBooleanExtra("start_voice", false)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<android.net.Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    imageFileCallback?.onReceiveValue(null)
                    imageFileCallback = filePathCallback
                    val chooser = fileChooserParams?.createIntent() ?: return false
                    return try {
                        this@MainActivity.startActivityForResult(chooser, 702)
                        true
                    } catch (_: Exception) {
                        imageFileCallback?.onReceiveValue(null)
                        imageFileCallback = null
                        false
                    }
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                    return url == null || !isBundledAssetUrl(url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: android.webkit.WebResourceRequest?
                ): Boolean {
                    val url = request?.url?.toString() ?: return true
                    return !isBundledAssetUrl(url)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    pageLoaded = true
                    dispatchPendingVoiceStart()
                }
            }
            addJavascriptInterface(Bridge(), "SaadNative")
        }
        setContentView(web)
        web.loadUrl("file:///android_asset/web/index.html")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra("start_voice", false)) {
            pendingStartVoice = true
            dispatchPendingVoiceStart()
        }
    }

    private fun isBundledAssetUrl(rawUrl: String): Boolean {
        val uri = android.net.Uri.parse(rawUrl)
        val path = uri.path ?: return false
        return uri.scheme == "file" &&
            uri.authority.isNullOrEmpty() &&
            path.startsWith("/android_asset/web/") &&
            path.split('/').none { it == "." || it == ".." }
    }

    private fun dispatchPendingVoiceStart() {
        if (!pageLoaded || !pendingStartVoice || !::web.isInitialized) return
        pendingStartVoice = false
        web.post {
            web.evaluateJavascript(
                "window.SaadNative && window.SaadNative.startListening('hi-IN')",
                null
            )
        }
    }

    inner class Bridge {
        @JavascriptInterface fun copyText(text: String) {
            val safeText = text.take(30000)
            runOnUiThread {
                val clipboard = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
                clipboard.setPrimaryClip(ClipData.newPlainText("Saad AI", safeText))
            }
        }

        @JavascriptInterface fun startListening(language: String) {
            runOnUiThread {
                pendingLanguage = language
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 701)
                } else listen(language)
            }
        }
        @JavascriptInterface fun speak(text: String, language: String) {
            runOnUiThread {
                tts?.language = Locale.forLanguageTag(language)
                tts?.speak(text.take(4000), TextToSpeech.QUEUE_FLUSH, null, "saad-ai-reply")
            }
        }
        @JavascriptInterface fun sendChat(payload: String, callbackId: String) {
            io.execute {
                val response = try {
                    val base = BuildConfig.API_BASE_URL
                    require(base.startsWith("https://")) { "AI server URL is not configured in this build." }
                    val c = URL("$base/api/chat").openConnection() as HttpURLConnection
                    c.requestMethod = "POST"; c.connectTimeout = 15000; c.readTimeout = 90000
                    c.doOutput = true
                    c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    c.setRequestProperty("Accept", "application/json")
                    c.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                    val stream = if (c.responseCode in 200..299) c.inputStream else c.errorStream
                    val text = stream.bufferedReader().use { it.readText() }; c.disconnect(); text
                } catch (e: Exception) { JSONObject().put("error", e.message ?: "AI connection failed").toString() }
                runOnUiThread {
                    web.evaluateJavascript("window.__saadNativeChatResult && window.__saadNativeChatResult(" +
                        JSONObject.quote(callbackId) + "," + JSONObject.quote(response) + ");", null)
                }
            }
        }
    }

    @Deprecated("Deprecated in Android API; retained for WebView file chooser compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 702) {
            imageFileCallback?.onReceiveValue(
                WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            )
            imageFileCallback = null
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    private fun listen(language: String) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { speechResult(""); return }
        recognizer?.destroy()
        recognizer = SpeechRecognizer.createSpeechRecognizer(this).also { sr ->
            sr.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onError(error: Int) { speechResult("") }
                override fun onResults(results: Bundle?) {
                    speechResult(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty())
                }
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            }
            sr.startListening(intent)
        }
    }

    private fun speechResult(text: String) = runOnUiThread {
        web.evaluateJavascript("window.__saadNativeSpeechResult && window.__saadNativeSpeechResult(" +
            JSONObject.quote(text) + ");", null)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 701) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) listen(pendingLanguage)
            else speechResult("")
        }
    }
    override fun onPause() {
        recognizer?.cancel()
        recognizer?.destroy()
        recognizer = null
        tts?.stop()
        super.onPause()
    }

    override fun onDestroy() {
        imageFileCallback?.onReceiveValue(null)
        imageFileCallback = null
        recognizer?.destroy(); tts?.stop(); tts?.shutdown(); io.shutdownNow(); web.destroy()
        super.onDestroy()
    }
}
