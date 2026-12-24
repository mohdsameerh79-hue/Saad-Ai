plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
val apiBase = providers.gradleProperty("saadApiBaseUrl").orElse("https://saad-ai-api.saad-ai-assistant-2026.workers.dev").get().trimEnd('/')
android {
    namespace = "com.saadai.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.saadai.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 3
        versionName = "1.2.0"
        buildConfigField("String", "API_BASE_URL", "\"$apiBase\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
