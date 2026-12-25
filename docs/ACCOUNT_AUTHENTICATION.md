# Saad AI Android account authentication

## Implemented in the Android app

Saad AI includes native Firebase Authentication integration in the existing Android app. The account screen provides:

- Continue with Google using Android Credential Manager.
- Email/password sign-in and account creation.
- Password reset email.
- Current account display (name, email and provider).
- Sign-out.
- Guest mode when Firebase is unavailable or the person does not sign in.

The Android bridge returns a limited set of account profile fields to the WebView. Passwords are passed directly to Firebase Authentication and are not stored in local chat history or sent to the Saad AI chat Worker.

The browser/PWA does not implement account sign-in and remains available in guest mode.

## Build configuration

The release build workflow reads the GitHub Actions secret `SAAD_FIREBASE_ANDROID_JSON`, writes it temporarily to `android/app/google-services.json`, validates the Firebase project ID and the Android package `com.saadai.app`, then removes the file after the build. Do not commit Firebase configuration files or service-account secrets.

The Android Gradle build applies the Google Services plugin only when this configuration file is present. If Firebase is not configured in a build, the app catches the missing Firebase initialization and continues to allow guest chat.

## Firebase Console checks still required

A successful APK build only proves that the Android Firebase configuration was supplied and matched the package name. It does not prove that the live Firebase project has every sign-in provider enabled or that OAuth is configured correctly.

Before treating account sign-in as production-ready, verify in Firebase Console:

1. Email/Password provider is enabled under Authentication → Sign-in method.
2. Google provider is enabled.
3. The Android app is registered as `com.saadai.app`.
4. The existing release signing certificate SHA-1 and SHA-256 fingerprints are registered for the Android app.
5. The Google OAuth web client ID is present in the generated Android resources.
6. A real-device test succeeds for Google sign-in, email registration, email sign-in, password reset and sign-out.

Do not regenerate or replace the existing Android release keystore. Changing the signing identity can prevent install-over-existing-app updates.

## Privacy boundary

- Signing in does **not** upload, migrate or sync saved chats.
- Chat history and profile preferences remain stored locally on the device.
- Firebase Authentication manages passwords. The app must not write passwords, refresh tokens or private credentials to browser storage, chat history, logs or the Worker.
- No chat sync or account-specific server storage should be added without explicit opt-in, verified Firebase ID tokens, and user-visible export/delete controls.

## Known limitations

- Authentication is Android-native; browser/PWA visitors use guest mode.
- Authentication has not been verified end-to-end on the owner's physical device in this repository's CI.
- The sign-in providers and OAuth settings must be confirmed in Firebase Console; a green APK build is not a substitute for a real-device authentication test.
- Account sign-in does not provide cross-device chat sync.
