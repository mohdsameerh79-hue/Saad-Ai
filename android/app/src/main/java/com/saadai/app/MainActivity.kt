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
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.Executor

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

        private fun authCallback(requestId: String, result: JSONObject) {
            if (!requestId.matches(Regex("[A-Za-z0-9_-]{1,100}"))) return
            val payload = result.toString()
            runOnUiThread {
                if (!::web.isInitialized) return@runOnUiThread
                web.evaluateJavascript(
                    "window.__saadAuthResult && window.__saadAuthResult(" +
                        JSONObject.quote(requestId) + "," + JSONObject.quote(payload) + ");",
                    null
                )
            }
        }

        private fun authError(requestId: String, message: String) {
            authCallback(requestId, JSONObject().put("ok", false).put("error", message))
        }

        private fun authSuccess(requestId: String, user: FirebaseUser?) {
            if (user == null) {
                authError(requestId, "Account details nahi mil sake. Dobara sign in karein.")
                return
            }
            user.getIdToken(false)
                .addOnSuccessListener { tokenResult ->
                    val profile = JSONObject()
                        .put("uid", user.uid)
                        .put("displayName", user.displayName ?: "")
                        .put("email", user.email ?: "")
                        .put("photoUrl", user.photoUrl?.toString() ?: "")
                        .put("provider", user.providerData.lastOrNull { it.providerId != "firebase" }?.providerId ?: "password")
                    authCallback(requestId, JSONObject().put("ok", true)
                        .put("idToken", tokenResult.token ?: "")
                        .put("user", profile))
                }
                .addOnFailureListener {
                    authCallback(requestId, JSONObject().put("ok", true)
                        .put("idToken", "")
                        .put("user", profile)
                        .put("message", "Account active hai; secure session token refresh abhi pending hai."))
                }
        }


        private fun authFailureMessage(error: Exception, action: String): String {
            val code = (error as? com.google.firebase.auth.FirebaseAuthException)?.errorCode.orEmpty()
            return when (code) {
                "ERROR_EMAIL_ALREADY_IN_USE", "ERROR_EMAIL_EXISTS" -> "Is email se account pehle se bana hua hai. Sign in karein."
                "ERROR_INVALID_EMAIL" -> "Email address sahi format mein nahi hai."
                "ERROR_WEAK_PASSWORD" -> "Password kamzor hai. Kam se kam 8 characters ka password rakhein."
                "ERROR_OPERATION_NOT_ALLOWED" -> "Firebase mein Email/Password sign-in enable nahi hai."
                "ERROR_NETWORK_REQUEST_FAILED" -> "Internet connection nahi mil raha. Network check karke dobara try karein."
                "ERROR_TOO_MANY_REQUESTS" -> "Bahut zyada attempts hue. Thodi der baad dobara try karein."
                "ERROR_USER_DISABLED" -> "Yeh account disable hai. Support se sampark karein."
                "ERROR_INVALID_CREDENTIAL" -> "Email ya password match nahi kar raha."
                "ERROR_APP_NOT_AUTHORIZED", "ERROR_INVALID_API_KEY" -> "Is app ki Firebase configuration verify nahi hui. App setup check karna hoga."
                else -> "$action nahi ho saka (Firebase code: ${code.ifBlank { "UNKNOWN" }}). Internet aur app configuration check karein."
            }
        }

        private fun authInstance(requestId: String): FirebaseAuth? = try {
            FirebaseAuth.getInstance()
        } catch (_: Exception) {
            authError(requestId, "Firebase abhi configure nahi hai. Guest mode istemal kar sakte hain.")
            null
        }

        @JavascriptInterface fun getCurrentUser(requestId: String) {
            runOnUiThread {
                val auth = authInstance(requestId) ?: return@runOnUiThread
                val user = auth.currentUser
                if (user == null) authCallback(requestId, JSONObject().put("ok", true).put("user", JSONObject.NULL))
                else authSuccess(requestId, user)
            }
        }

        @JavascriptInterface fun signInWithEmail(email: String, password: String, requestId: String) {
            val safeEmail = email.trim().take(254)
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(safeEmail).matches() || password.isEmpty() || password.length > 128) {
                authError(requestId, "Valid email aur password enter karein.")
                return
            }
            val auth = authInstance(requestId) ?: return
            auth.signInWithEmailAndPassword(safeEmail, password)
                .addOnSuccessListener { authSuccess(requestId, it.user) }
                .addOnFailureListener { error -> authError(requestId, authFailureMessage(error, "Sign in")) }
        }

        @JavascriptInterface fun createAccount(email: String, password: String, displayName: String, requestId: String) {
            val safeEmail = email.trim().take(254)
            val safeName = displayName.trim().take(40)
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(safeEmail).matches() || password.length !in 8..128) {
                authError(requestId, "Valid email aur kam se kam 8 characters ka password enter karein.")
                return
            }
            val auth = authInstance(requestId) ?: return
            auth.createUserWithEmailAndPassword(safeEmail, password)
                .addOnSuccessListener { result ->
                    val user = result.user
                    if (user != null && safeName.isNotEmpty()) {
                        val update = com.google.firebase.auth.UserProfileChangeRequest.Builder()
                            .setDisplayName(safeName).build()
                        user.updateProfile(update).addOnCompleteListener { authSuccess(requestId, user) }
                    } else authSuccess(requestId, user)
                }
                .addOnFailureListener { error -> authError(requestId, authFailureMessage(error, "Sign up")) }
        }

        @JavascriptInterface fun sendPasswordReset(email: String, requestId: String) {
            val safeEmail = email.trim().take(254)
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(safeEmail).matches()) {
                authError(requestId, "Valid email address enter karein.")
                return
            }
            val auth = authInstance(requestId) ?: return
            auth.sendPasswordResetEmail(safeEmail)
                .addOnSuccessListener { authCallback(requestId, JSONObject().put("ok", true).put("message", "Agar is email par account hai, password reset link bhej diya gaya hai.")) }
                .addOnFailureListener { authError(requestId, "Password reset email abhi nahi bheja ja saka. Email aur internet check karein.") }
        }

        @JavascriptInterface fun signOut(requestId: String) {
            try {
                FirebaseAuth.getInstance().signOut()
                authCallback(requestId, JSONObject().put("ok", true).put("user", JSONObject.NULL))
            } catch (_: Exception) {
                authError(requestId, "Sign out abhi nahi ho saka.")
            }
        }

        @JavascriptInterface fun signInWithGoogle(requestId: String) {
            val auth = authInstance(requestId) ?: return
            val clientIdResource = resources.getIdentifier("default_web_client_id", "string", packageName)
            if (clientIdResource == 0) {
                authError(requestId, "Google sign-in OAuth client abhi configure nahi hai.")
                return
            }
            try {
                val option = GetGoogleIdOption.Builder()
                    .setServerClientId(getString(clientIdResource))
                    .setFilterByAuthorizedAccounts(false)
                    .setAutoSelectEnabled(false)
                    .build()
                val request = GetCredentialRequest.Builder()
                    .addCredentialOption(option)
                    .build()
                CredentialManager.create(this@MainActivity).getCredentialAsync(
                    this@MainActivity, request, null, Executor { command -> runOnUiThread(command) },
                    object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                        override fun onResult(response: GetCredentialResponse) {
                            try {
                                val credential = response.credential
                                if (credential !is CustomCredential ||
                                    credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                                    authError(requestId, "Google account credential samajh nahi aaya.")
                                    return
                                }
                                val google = GoogleIdTokenCredential.createFrom(credential.data)
                                val firebaseCredential = GoogleAuthProvider.getCredential(google.idToken, null)
                                auth.signInWithCredential(firebaseCredential)
                                    .addOnSuccessListener { authSuccess(requestId, it.user) }
                                    .addOnFailureListener { authError(requestId, "Google sign-in verify nahi ho saka.") }
                            } catch (_: Exception) {
                                authError(requestId, "Google sign-in response valid nahi tha.")
                            }
                        }
                        override fun onError(e: GetCredentialException) {
                            authError(requestId, "Google sign-in cancel hua ya available nahi hai. Dobara koshish karein.")
                        }
                    }
                )
            } catch (_: Exception) {
                authError(requestId, "Google sign-in shuru nahi ho saka. OAuth settings check karein.")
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
