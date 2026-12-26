package com.saadai.app

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.pm.PackageManager
import android.content.pm.PackageInstaller
import android.os.Bundle
import android.net.Uri
import android.provider.Settings
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest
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
import org.vosk.Model
import org.vosk.Recognizer as VoskRecognizer
import org.vosk.android.RecognitionListener as VoskRecognitionListener
import org.vosk.android.SpeechService as VoskSpeechService
import org.vosk.android.StorageService
import android.widget.Toast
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
    private data class PendingAppUpdate(val url: String, val sha256: String, val signingCertSha256: String, val expectedSizeBytes: Long, val expectedVersionCode: Long, val expectedVersionName: String, val requestId: String)
    private var pendingAppUpdate: PendingAppUpdate? = null
    private val updatePermissionRequestCode = 704
    private var hindiModel: Model? = null
    private var hindiModelLoading = false
    private var pendingHindiListen = false
    private var hindiSpeechService: VoskSpeechService? = null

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


    private fun updateCallback(requestId: String, result: JSONObject) {
        if (!requestId.matches(Regex("[A-Za-z0-9_-]{1,100}"))) return
        val payload = result.toString()
        runOnUiThread {
            if (!::web.isInitialized) return@runOnUiThread
            web.evaluateJavascript(
                "window.__saadUpdateEvent && window.__saadUpdateEvent(" + JSONObject.quote(payload) + ");" +
                    "window.__saadUpdateResult && window.__saadUpdateResult(" +
                    JSONObject.quote(requestId) + "," + JSONObject.quote(payload) + ");",
                null
            )
        }
    }

    private fun fetchUpdateJson(url: String): JSONObject {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.instanceFollowRedirects = true
        connection.connectTimeout = 15000
        connection.readTimeout = 20000
        connection.setRequestProperty("Accept", "application/vnd.github+json")
        connection.setRequestProperty("User-Agent", "SaadAI-Android-Updater")
        try {
            val code = connection.responseCode
            if (code !in 200..299) throw IllegalStateException("Update server response: HTTP $code")
            return connection.inputStream.bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
        } finally {
            connection.disconnect()
        }
    }

    private fun installedPackageInfo(): android.content.pm.PackageInfo {
        val flags = if (android.os.Build.VERSION.SDK_INT >= 28) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            @Suppress("DEPRECATION")
            PackageManager.GET_SIGNATURES
        }
        return if (android.os.Build.VERSION.SDK_INT >= 33) {
            packageManager.getPackageInfo(
                packageName,
                PackageManager.PackageInfoFlags.of(flags.toLong())
            )
        } else {
            @Suppress("DEPRECATION")
            packageManager.getPackageInfo(packageName, flags)
        }
    }

    private fun archivePackageInfo(apkFile: File): android.content.pm.PackageInfo? {
        val flags = if (android.os.Build.VERSION.SDK_INT >= 28) {
            PackageManager.GET_SIGNING_CERTIFICATES
        } else {
            @Suppress("DEPRECATION")
            PackageManager.GET_SIGNATURES
        }
        return if (android.os.Build.VERSION.SDK_INT >= 33) {
            packageManager.getPackageArchiveInfo(
                apkFile.absolutePath,
                PackageManager.PackageInfoFlags.of(flags.toLong())
            )
        } else {
            @Suppress("DEPRECATION")
            packageManager.getPackageArchiveInfo(apkFile.absolutePath, flags)
        }
    }

    private fun signingCertificateSha256(info: android.content.pm.PackageInfo): String {
        val signatures = if (android.os.Build.VERSION.SDK_INT >= 28) {
            info.signingInfo?.apkContentsSigners
        } else {
            @Suppress("DEPRECATION")
            info.signatures
        }
        val signer = signatures?.singleOrNull()
            ?: throw IllegalStateException("App signing certificate verify nahi ho saka. Official signed Saad AI build install karein.")
        return MessageDigest.getInstance("SHA-256").digest(signer.toByteArray())
            .joinToString("") { "%02x".format(it) }
    }

    private fun downloadAndInstallUpdate(update: PendingAppUpdate) {
        io.execute {
            var sessionId = -1
            try {
                val apkUri = Uri.parse(update.url)
                require(apkUri.scheme == "https" && apkUri.host == "github.com" &&
                    apkUri.path.orEmpty().startsWith("/mohdsameerh79-hue/Saad-Ai/releases/download/")) {
                    "Update link official Saad AI GitHub release ka nahi hai."
                }
                require(update.sha256.matches(Regex("(?i)[a-f0-9]{64}"))) { "Update checksum invalid hai." }

                val connection = URL(update.url).openConnection() as HttpURLConnection
                connection.instanceFollowRedirects = true
                connection.connectTimeout = 20000
                connection.readTimeout = 60000
                connection.setRequestProperty("User-Agent", "SaadAI-Android-Updater")
                try {
                    val code = connection.responseCode
                    require(code in 200..299) { "APK download fail hua (HTTP $code)." }
                    val finalHost = connection.url.host.lowercase(Locale.US)
                    require(finalHost in setOf("github.com", "release-assets.githubusercontent.com",
                        "objects.githubusercontent.com", "github-releases.githubusercontent.com")) {
                        "APK download unexpected server se aaya."
                    }
                    val maxApkBytes = 200L * 1024L * 1024L
                    require(update.expectedSizeBytes in (50L * 1024L * 1024L)..maxApkBytes) {
                        "Update manifest mein APK size valid nahi hai."
                    }
                    val declaredSize = connection.contentLengthLong
                    require(declaredSize == -1L || declaredSize == update.expectedSizeBytes) {
                        "APK ka advertised size aur release manifest match nahi karte."
                    }
                    val apkFile = File(cacheDir, "saad-ai-update.apk")
                    val digest = MessageDigest.getInstance("SHA-256")
                    var total = 0L
                    connection.inputStream.use { input ->
                        FileOutputStream(apkFile).use { output ->
                            val buffer = ByteArray(64 * 1024)
                            while (true) {
                                val read = input.read(buffer)
                                if (read < 0) break
                                total += read
                                require(total <= maxApkBytes) { "APK file size limit se badi hai." }
                                digest.update(buffer, 0, read)
                                output.write(buffer, 0, read)
                            }
                        }
                    }
                    require(total == update.expectedSizeBytes &&
                        (declaredSize == -1L || total == declaredSize)) {
                        "APK download incomplete hai ya expected size se match nahi hua."
                    }
                    val actualSha = digest.digest().joinToString("") { "%02x".format(it) }
                    require(actualSha.equals(update.sha256, ignoreCase = true)) { "APK checksum match nahi hua; install roka gaya." }

                    val archive = archivePackageInfo(apkFile)
                        ?: throw IllegalStateException("Downloaded APK valid nahi hai.")
                    require(archive.packageName == packageName) { "Yeh Saad AI ka official update package nahi hai." }
                    val installedSigner = signingCertificateSha256(installedPackageInfo())
                    require(installedSigner.equals(update.signingCertSha256, ignoreCase = true)) {
                        "Phone par installed Saad AI ki signing key release key se alag hai. Data safe rakhne ke liye app uninstall na karein; pehle official release-signed version verify karna zaroori hai."
                    }
                    val downloadedSigner = signingCertificateSha256(archive)
                    require(downloadedSigner.equals(update.signingCertSha256, ignoreCase = true)) {
                        "Downloaded APK ka signing certificate official Saad AI release se match nahi karta."
                    }
                    val archiveVersion = if (android.os.Build.VERSION.SDK_INT >= 28) {
                        archive.longVersionCode
                    } else {
                        @Suppress("DEPRECATION")
                        archive.versionCode.toLong()
                    }
                    require(archiveVersion > BuildConfig.VERSION_CODE.toLong()) { "Yeh version current app se naya nahi hai." }
                    require(archiveVersion == update.expectedVersionCode && archive.versionName == update.expectedVersionName) {
                        "Downloaded APK ka version release manifest se match nahi karta."
                    }

                    val installer = packageManager.packageInstaller
                    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                    params.setAppPackageName(packageName)
                    params.setSize(apkFile.length())
                    sessionId = installer.createSession(params)
                    installer.openSession(sessionId).use { session ->
                        FileInputStream(apkFile).use { input ->
                            session.openWrite("base.apk", 0, apkFile.length()).use { output ->
                                input.copyTo(output)
                                session.fsync(output)
                            }
                        }
                        val callbackIntent = Intent(this, SaadInstallReceiver::class.java)
                            .setAction(SaadInstallReceiver.ACTION_INSTALL_STATUS)
                        val pending = PendingIntent.getBroadcast(
                            this, sessionId, callbackIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                        )
                        session.commit(pending.intentSender)
                    }
                    updateCallback(update.requestId, JSONObject()
                        .put("ok", true)
                        .put("message", "APK verify ho gaya. Android ka install confirmation khulne wala hai."))
                } finally {
                    connection.disconnect()
                }
            } catch (error: Exception) {
                if (sessionId >= 0) {
                    try { packageManager.packageInstaller.abandonSession(sessionId) } catch (_: Exception) {}
                }
                updateCallback(update.requestId, JSONObject()
                    .put("ok", false)
                    .put("error", error.message ?: "Update install nahi ho saka."))
            }
        }
    }

    inner class Bridge {
        @JavascriptInterface fun getAppVersion(): String = BuildConfig.VERSION_NAME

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

        private fun authSuccess(requestId: String, user: FirebaseUser?, message: String? = null) {
            if (user == null) {
                authError(requestId, "Account details nahi mil sake. Dobara sign in karein.")
                return
            }
            val profile = JSONObject()
                .put("uid", user.uid)
                .put("displayName", user.displayName ?: "")
                .put("email", user.email ?: "")
                .put("photoUrl", user.photoUrl?.toString() ?: "")
                .put("provider", user.providerData.lastOrNull { it.providerId != "firebase" }?.providerId ?: "password")
                .put("emailVerified", user.isEmailVerified)
            user.getIdToken(false)
                .addOnSuccessListener { tokenResult ->
                    authCallback(requestId, JSONObject().put("ok", true)
                        .put("idToken", tokenResult.token ?: "")
                        .put("user", profile)
                        .put("message", message ?: ""))
                }
                .addOnFailureListener {
                    authCallback(requestId, JSONObject().put("ok", true)
                        .put("idToken", "")
                        .put("user", profile)
                        .put("message", message ?: "Account active hai; secure session token refresh abhi pending hai."))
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

        private fun finishAccountCreation(requestId: String, user: FirebaseUser) {
            user.sendEmailVerification().addOnCompleteListener { verification ->
                val message = if (verification.isSuccessful) {
                    "Account create ho gaya. Apne email inbox ya spam folder mein verification link check karein."
                } else {
                    "Account create ho gaya, lekin verification email nahi bheja ja saka. Account screen se baad mein dobara try karein."
                }
                authSuccess(requestId, user, message)
            }
        }

        @JavascriptInterface fun createAccount(email: String, password: String, displayName: String, requestId: String) {
            val safeEmail = email.trim().take(254)
            val safeName = displayName.trim().take(40)
            if (!android.util.Patterns.EMAIL_ADDRESS.matcher(safeEmail).matches() ||
                safeName.isBlank() || password.length !in 8..128) {
                authError(requestId, "Apna naam, valid email aur 8 se 128 characters ka password enter karein.")
                return
            }
            val auth = authInstance(requestId) ?: return
            auth.createUserWithEmailAndPassword(safeEmail, password)
                .addOnSuccessListener { result ->
                    val user = result.user
                    if (user != null) {
                        val update = com.google.firebase.auth.UserProfileChangeRequest.Builder()
                            .setDisplayName(safeName).build()
                        user.updateProfile(update).addOnCompleteListener { finishAccountCreation(requestId, user) }
                    } else authError(requestId, "Account create ho gaya, lekin account details nahi mil sake.")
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


        @JavascriptInterface fun checkForUpdates(requestId: String) {
            io.execute {
                try {
                    val release = fetchUpdateJson("https://api.github.com/repos/mohdsameerh79-hue/Saad-Ai/releases/latest")
                    val assets = release.optJSONArray("assets") ?: throw IllegalStateException("Release assets nahi mile.")
                    var apkUrl = ""
                    var metadataUrl = ""
                    for (index in 0 until assets.length()) {
                        val asset = assets.optJSONObject(index) ?: continue
                        when (asset.optString("name")) {
                            "update.json" -> metadataUrl = asset.optString("browser_download_url")
                            else -> if (asset.optString("name").endsWith(".apk", ignoreCase = true)) {
                                apkUrl = asset.optString("browser_download_url")
                            }
                        }
                    }
                    require(metadataUrl.isNotBlank() && apkUrl.isNotBlank()) {
                        "Official signed APK release abhi publish nahi hui."
                    }
                    require(apkUrl.startsWith("https://github.com/mohdsameerh79-hue/Saad-Ai/releases/download/")) {
                        "Release APK link verify nahi hua."
                    }
                    val metadata = fetchUpdateJson(metadataUrl)
                    require(metadata.optString("packageName") == packageName) { "Update package Saad AI se match nahi karta." }
                    val versionCode = metadata.optInt("versionCode", -1)
                    val versionName = metadata.optString("versionName")
                    val sha256 = metadata.optString("apkSha256")
                    val signingCertSha256 = metadata.optString("signingCertSha256")
                    val apkSizeBytes = metadata.optLong("apkSizeBytes", -1L)
                    require(versionCode > 0 && versionName.isNotBlank() &&
                        sha256.matches(Regex("(?i)[a-f0-9]{64}")) &&
                        signingCertSha256.matches(Regex("(?i)[a-f0-9]{64}")) &&
                        apkSizeBytes in (50L * 1024L * 1024L)..(200L * 1024L * 1024L)) {
                        "Update metadata incomplete hai ya APK size/signing details invalid hain."
                    }
                    val installedSigner = signingCertificateSha256(installedPackageInfo())
                    require(installedSigner.equals(signingCertSha256, ignoreCase = true)) {
                        "Installed app ki signing key official update se match nahi karti. Uninstall karne se pehle app source/signature verify karein."
                    }
                    val available = versionCode > BuildConfig.VERSION_CODE
                    updateCallback(requestId, JSONObject()
                        .put("ok", true)
                        .put("available", available)
                        .put("currentVersion", BuildConfig.VERSION_NAME)
                        .put("versionName", versionName)
                        .put("versionCode", versionCode)
                        .put("apkUrl", apkUrl)
                        .put("sha256", sha256)
                        .put("signingCertSha256", signingCertSha256)
                        .put("apkSizeBytes", apkSizeBytes)
                        .put("notes", metadata.optString("notes"))
                        .put("message", if (available) "Naya update mil gaya." else "Saad AI latest version par hai."))
                } catch (error: Exception) {
                    val message = if (error.message.orEmpty().contains("HTTP 404")) {
                        "Abhi koi official update release nahi hui."
                    } else error.message ?: "Update check nahi ho saka."
                    updateCallback(requestId, JSONObject().put("ok", false).put("error", message))
                }
            }
        }

        @JavascriptInterface fun installUpdate(
            apkUrl: String,
            sha256: String,
            signingCertSha256: String,
            expectedSizeBytes: String,
            expectedVersionCode: String,
            expectedVersionName: String,
            requestId: String
        ) {
            val parsedSize = expectedSizeBytes.toLongOrNull()
            val parsedVersionCode = expectedVersionCode.toLongOrNull()
            if (parsedSize == null || parsedSize !in (50L * 1024L * 1024L)..(200L * 1024L * 1024L) ||
                parsedVersionCode == null || parsedVersionCode <= BuildConfig.VERSION_CODE.toLong() ||
                expectedVersionName.isBlank() || expectedVersionName.length > 30) {
                updateCallback(requestId, JSONObject().put("ok", false)
                    .put("error", "APK size verify nahi ho saka. Dobara update check karein."))
                return
            }
            val pending = PendingAppUpdate(apkUrl, sha256, signingCertSha256, parsedSize, parsedVersionCode, expectedVersionName, requestId)
            runOnUiThread {
                if (!packageManager.canRequestPackageInstalls()) {
                    pendingAppUpdate = pending
                    try {
                        startActivityForResult(
                            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")),
                            updatePermissionRequestCode
                        )
                        updateCallback(requestId, JSONObject()
                            .put("ok", true)
                            .put("permissionRequired", true)
                            .put("message", "Settings mein Saad AI ke liye install permission allow karein. Wapas aate hi update download hoga."))
                    } catch (error: Exception) {
                        pendingAppUpdate = null
                        updateCallback(requestId, JSONObject()
                            .put("ok", false)
                            .put("error", error.message ?: "Install permission settings nahi khul sake."))
                    }
                } else {
                    downloadAndInstallUpdate(pending)
                }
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
        if (requestCode == updatePermissionRequestCode) {
            val pending = pendingAppUpdate
            pendingAppUpdate = null
            if (pending != null) {
                if (packageManager.canRequestPackageInstalls()) {
                    updateCallback(pending.requestId, JSONObject()
                        .put("ok", true)
                        .put("stage", "downloading")
                        .put("message", "Install permission mil gayi. Update download ho raha hai."))
                    downloadAndInstallUpdate(pending)
                } else updateCallback(pending.requestId, JSONObject()
                    .put("ok", false)
                    .put("error", "Install permission allow nahi hui. Update abhi install nahi hua."))
            }
            return
        }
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
        if (language.lowercase(Locale.ROOT).startsWith("hi")) {
            listenHindiOffline()
        } else {
            listenWithPlatformRecognizer(language)
        }
    }

    private fun listenHindiOffline() {
        val loadedModel = hindiModel
        if (loadedModel != null) {
            startHindiOfflineRecognition(loadedModel)
            return
        }
        pendingHindiListen = true
        if (hindiModelLoading) {
            Toast.makeText(this, "Hindi offline voice taiyyar ho raha hai. Ek pal ruk kar boliye.", Toast.LENGTH_LONG).show()
            return
        }
        hindiModelLoading = true
        Toast.makeText(this, "Hindi offline voice pehli baar load ho rahi hai.", Toast.LENGTH_LONG).show()
        StorageService.unpack(
            this,
            "vosk-model-small-hi-0.22",
            "saad-ai-models",
            { model ->
                hindiModelLoading = false
                if (isFinishing || isDestroyed) {
                    pendingHindiListen = false
                    model.close()
                    return@unpack
                }
                hindiModel = model
                val shouldListen = pendingHindiListen
                pendingHindiListen = false
                if (shouldListen) startHindiOfflineRecognition(model)
            },
            { error ->
                hindiModelLoading = false
                val shouldFallback = pendingHindiListen && !isFinishing && !isDestroyed
                pendingHindiListen = false
                if (!isFinishing && !isDestroyed) {
                    Toast.makeText(this, "Offline Hindi voice load nahi hui. System voice try kar raha hoon.", Toast.LENGTH_LONG).show()
                }
                if (shouldFallback) listenWithPlatformRecognizer("hi-IN")
            }
        )
    }

    private fun startHindiOfflineRecognition(model: Model) {
        try {
            recognizer?.cancel()
            recognizer?.destroy()
            recognizer = null
            val service = VoskSpeechService(VoskRecognizer(model, 16000.0f), 16000.0f)
            hindiSpeechService = service
            var completed = false
            var latestText = ""

            fun complete(text: String) {
                if (completed) return
                completed = true
                val active = hindiSpeechService
                hindiSpeechService = null
                if (active != null) {
                    try { active.stop() } catch (_: Exception) { }
                    try { active.shutdown() } catch (_: Exception) { }
                }
                speechResult(text.trim())
            }

            val listener = object : VoskRecognitionListener {
                override fun onPartialResult(hypothesis: String) {
                    latestText = try { JSONObject(hypothesis).optString("partial").trim() } catch (_: Exception) { latestText }
                }
                override fun onResult(hypothesis: String) {
                    val text = try { JSONObject(hypothesis).optString("text").trim() } catch (_: Exception) { "" }
                    if (text.isNotBlank()) complete(text)
                }
                override fun onFinalResult(hypothesis: String) {
                    val text = try { JSONObject(hypothesis).optString("text").trim() } catch (_: Exception) { "" }
                    complete(text.ifBlank { latestText })
                }
                override fun onError(exception: Exception) {
                    complete(latestText)
                    Toast.makeText(this@MainActivity, "Offline voice recognition mein dikkat aayi.", Toast.LENGTH_SHORT).show()
                }
                override fun onTimeout() {
                    complete(latestText)
                }
            }
            if (!service.startListening(listener, 30000)) {
                hindiSpeechService = null
                service.shutdown()
                speechResult("")
                return
            }
            Toast.makeText(this, "Offline Hindi voice on hai. Ab boliye.", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            hindiSpeechService = null
            Toast.makeText(this, "Offline Hindi voice start nahi ho saki. System voice try karein.", Toast.LENGTH_LONG).show()
            listenWithPlatformRecognizer("hi-IN")
        }
    }

    private fun listenWithPlatformRecognizer(language: String) {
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
        pendingHindiListen = false
        recognizer?.cancel()
        recognizer?.destroy()
        recognizer = null
        val activeHindiService = hindiSpeechService
        hindiSpeechService = null
        if (activeHindiService != null) {
            try { activeHindiService.cancel() } catch (_: Exception) { }
            try { activeHindiService.shutdown() } catch (_: Exception) { }
        }
        tts?.stop()
        super.onPause()
    }

    override fun onDestroy() {
        imageFileCallback?.onReceiveValue(null)
        imageFileCallback = null
        hindiModel?.close()
        hindiModel = null
        recognizer?.destroy(); tts?.stop(); tts?.shutdown(); io.shutdownNow(); web.destroy()
        super.onDestroy()
    }
}
