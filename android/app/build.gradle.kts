plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
val apiBase = providers.gradleProperty("saadApiBaseUrl").orElse("https://saad-ai-api.saad-ai-assistant-2026.workers.dev").get().trimEnd('/')
val releaseStorePath = providers.environmentVariable("SAAD_ANDROID_KEYSTORE_PATH").orNull
val releaseStorePassword = providers.environmentVariable("SAAD_ANDROID_KEYSTORE_PASSWORD").orNull
val releaseKeyAlias = providers.environmentVariable("SAAD_ANDROID_KEY_ALIAS").orNull
val releaseKeyPassword = providers.environmentVariable("SAAD_ANDROID_KEY_PASSWORD").orNull
val hasReleaseSigning = listOf(releaseStorePath, releaseStorePassword, releaseKeyAlias, releaseKeyPassword).all { !it.isNullOrBlank() }

android {
    namespace = "com.saadai.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.saadai.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 4
        versionName = "1.3.0"
        buildConfigField("String", "API_BASE_URL", "\"$apiBase\"")
    }
    if (hasReleaseSigning) {
        signingConfigs {
            create("release") {
                storeFile = file(releaseStorePath!!)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }
    buildTypes {
        getByName("release") {
            if (hasReleaseSigning) signingConfig = signingConfigs.getByName("release")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
