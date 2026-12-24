# Saad AI account authentication — implementation foundation

## Product decision

Authentication will be added to the existing Saad AI app. It must not replace the chat UI, app identity, logo, API endpoint, local chat history, Android wrapper, or release-signing identity.

The first account release will provide:
- Google sign-in on Android using Credential Manager and Firebase Authentication.
- Email/password sign-up, sign-in, password reset, and sign-out.
- A small profile view (display name, email, provider, profile photo when available).
- A guest mode so the current chat remains usable without an account.
- Clear loading, error, and signed-in states in Hindi/Urdu/Hinglish.

## Existing architecture verified

- Android application ID / namespace: `com.saadai.app`.
- Android wrapper: Kotlin Activity + WebView; JS bridge is `SaadNative`.
- Web UI is bundled in `android/app/src/main/assets/web/` and also exists at repository root. Both copies must stay synchronized when the UI changes.
- Cloudflare Worker chat endpoint: `https://saad-ai-api.saad-ai-assistant-2026.workers.dev/api/chat`.
- Chat history is currently local to the device. Do not silently upload or migrate it when adding accounts.
- Release signing uses the existing four GitHub Actions signing secrets. Never replace or regenerate that signing key.

## Authentication design

### Android

Use Firebase Authentication with the Android Firebase SDK. Google authentication should use Android Credential Manager (not an embedded Google OAuth web popup). The native layer should return only a Firebase ID token and safe profile fields to the WebView; it must never expose refresh tokens or passwords to JavaScript.

Email/password operations should be handled by Firebase Authentication. Passwords must never be written to local storage, logs, analytics, or the Saad AI Worker.

### WebView bridge

Add narrowly scoped methods to `SaadNative`:
- `signInWithGoogle(requestId)`
- `signInWithEmail(email, password, requestId)`
- `createAccount(email, password, displayName, requestId)`
- `sendPasswordReset(email, requestId)`
- `signOut(requestId)`
- `getCurrentUser(requestId)`

Callbacks must use JSON serialization and request IDs. Validate all inputs, avoid HTML injection, and return generic user-safe errors. The bridge must not expose arbitrary native methods.

### Web UI

Add an Account panel without removing guest chat:
- Continue with Google
- Email sign-in / create account
- Forgot password
- Profile and sign out
- Guest mode

Keep the existing Saad AI logo, chat, voice controls, theme settings, and local history. Do not claim that an account syncs chat history until a separate, explicit, consent-based sync feature is implemented.

### Backend authorization

Before any account-specific server feature is added, verify Firebase ID tokens server-side using a supported Firebase Admin verification path. Never trust a user ID supplied by the client. Do not add chat storage by default. If cloud sync is ever proposed, obtain clear opt-in and provide export/delete controls first.

## External setup required before a real sign-in build

A Firebase project is not currently configured in this repository. The following owner-controlled setup is required:

1. Create or select a Firebase project.
2. Register Android app ID `com.saadai.app`.
3. Enable Email/Password and Google providers in Firebase Authentication.
4. Add the existing release keystore's SHA-1 and SHA-256 fingerprints to the Firebase Android app settings. Also add the debug certificate fingerprints if debug sign-in is needed.
5. Configure the Google OAuth consent screen and Android/Web OAuth clients as Firebase requires.
6. Add the Firebase Android configuration to GitHub Actions as a protected repository secret (base64-encoded `google-services.json` or equivalent CI-injected configuration). Do not commit it.
7. Add the Firebase Web app configuration and authorized domains if the browser/PWA will support account sign-in.

Firebase web API keys are project identifiers, not passwords, but configuration must still be restricted appropriately. Service-account private keys, OAuth client secrets, admin tokens, passwords, and keystore material must never be placed in client code or committed.

## Acceptance checklist

- Guest chat works exactly as before when Firebase is not configured.
- Google sign-in succeeds on a real Android device and survives app restarts.
- Email sign-up, sign-in, reset, and sign-out work.
- Invalid credentials and network errors are handled without crashing.
- Profile values are rendered as text, not injected HTML.
- No password, refresh token, or private credential appears in logs or browser storage.
- Existing app ID, logo, API endpoint, local chat history, and release signing identity remain unchanged.
- Root web assets and Android bundled web assets are identical.
- Node tests, Android debug build, signed release build, and artifact upload all pass.

## Current status

Planning and repository inspection are complete. Actual provider integration is intentionally gated on Firebase project configuration and OAuth fingerprints; adding a decorative, non-working login screen is not considered completion.
