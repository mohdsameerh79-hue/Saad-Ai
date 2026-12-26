plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
val firebaseConfigPresent = file("google-services.json").isFile
if (firebaseConfigPresent) pluginManager.apply("com.google.gms.google-services")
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
        versionCode = 10
        versionName = "1.4.3"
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
    androidResources {
        noCompress += listOf("fst", "mdl", "mat", "int", "conf", "txt", "uuid", "arpa")
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("com.alphacephei:vosk-android:0.3.75")
    implementation(platform("com.google.firebase:firebase-bom:35.3.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
}
