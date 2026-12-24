# Saad AI Android app

Native Android wrapper with bundled chat UI, local chat history, Android SpeechRecognizer voice input and Android TextToSpeech voice replies.

## Requirements
- Android Studio / Android SDK 35
- JDK 17
- Gradle 8.9

## Configure live AI
The app sends chat requests over native HTTPS networking, so WebView file-origin CORS restrictions do not apply. The current API endpoint is preconfigured as `https://saad-ai-api.saad-ai-assistant-2026.workers.dev`. You can override it for a custom deployment with `-PsaadApiBaseUrl=https://your-domain` (do not append `/api/chat`):

```bash
gradle -p android :app:assembleDebug
```

The base URL is public endpoint configuration, not a secret. Never put Cloudflare API tokens or model credentials in the app. With no base URL, the UI and offline fallback work, but online AI is not configured.

## Build
Open the `android` directory in Android Studio, or run the Gradle command above. This repo does not contain a release signing key; create and protect your own key for release builds.

## Voice and privacy
Microphone permission is requested only when the user taps the mic. Speech recognition and text-to-speech use Android system services; Urdu voice availability depends on installed language services. Chat history is local to this app; the current prompt and last seven turns are sent to the configured AI endpoint.

## Power button
Android does not allow ordinary apps to capture the physical power button globally. This app does not claim that feature. A Quick Settings tile or explicit in-app voice shortcut can be explored instead.
