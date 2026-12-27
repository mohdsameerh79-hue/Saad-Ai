# Saad AI

Saad AI is a mobile-first assistant for Hindi, Urdu, Hinglish and English. It includes a browser-based chat experience and an Android app built around a WebView.

**Current Android app:** 1.4.4 (versionCode 11) — private test build pending; 1.4.3 remains the previous installed baseline., package `com.saadai.app`.

**Founder & creator:** Sameer. Saad AI runs on its configured Cloudflare Workers AI backend; it is not a ChatGPT client or a ChatGPT-owned product.

## Available features

- **AI chat:** Uses the configured Cloudflare Workers AI text model (currently `@cf/openai/gpt-oss-20b`) with up to 12 recent conversation messages as context.
- **Multiple conversations:** Create, reopen, rename and delete chats. Conversation text is stored locally on the device.
- **User profile:** Optional name, language, intended use and response style are stored locally and used to tailor replies.
- **Image questions:** Attach JPG, PNG or WebP images. The app compresses images before sending them to the configured vision model (`@cf/moondream/moondream3.1-9B-A2B`).
- **PDF questions:** Attach a PDF (up to 3 MB in the interface). The Worker uses the AI binding's `toMarkdown` capability to extract a bounded amount of text for the question.
- **Voice:** Android includes native speech integration and a bundled small Hindi Vosk recognition model. Spoken replies use Android text-to-speech. Urdu speech recognition and voices depend on the device's installed support.
- **Quick voice launch:** Android provides a Quick Settings tile that opens Saad AI and starts listening. It is not a global power-button shortcut.
- **Rich replies:** Safe Markdown rendering for headings, lists, tables, quotes, links and code, with copy controls.
- **Compact mobile layout:** Conversation-first home screen, overflow menu for profile/account/settings/history, and an expandable composer tool tray.
- **Account access on Android:** Firebase Authentication includes Google sign-in, separate email sign-in/sign-up screens, password confirmation, email verification, password reset, current-user display and sign-out. Guest chat remains available. The Firebase Email/Password provider and Google OAuth settings must be enabled for the corresponding methods.
- **App updates:** Android checks for new versions automatically and from Settings. It verifies package identity, versionCode, versionName, APK size, SHA-256 and the stable signing certificate before Android installs the update over the existing app. Do not uninstall the app to update it.
- **Installable app shell:** PWA caching and Android WebView wrapper with file-picker support.
- **Remote appearance settings:** Cloudflare KV-backed theme, accent, welcome text and assistant display name, protected by the Worker admin secret.

## Important limits

- **Online AI:** Text chat, image analysis and PDF analysis require an internet connection and the configured Cloudflare AI service.
- **Offline mode:** The app shell can load offline and Android can perform Hindi speech recognition with the bundled Vosk model. There is no bundled offline LLM; the offline text fallback is limited and rule-based.
- **No cloud chat sync:** Accounts do not upload or sync local chat history. Chats and profile data remain on the device.
- **No built-in web search or external tool execution:** The current assistant backend calls the configured AI models; it does not yet have general web-search, calendar, email or third-party tool integrations.
- **No global power-button activation:** Android restricts global power-button interception. Use the Quick Settings voice tile instead.
- **Image/PDF limitations:** These features depend on network access and Cloudflare model/binding support. Scanned PDFs, complex layouts and image-only pages may not extract reliably.
- **Model identity:** Saad AI uses the model configured in its backend. It is not GPT-6 and should not be represented as having identical capabilities to ChatGPT.

## Development checks

Requires Node.js 22 or newer:

```bash
npm test
node --check app.js
```

CI runs the Node test suite and validates the Android assets. APK workflows are gated behind a manual workflow dispatch and a separate confirmation input that defaults to false. They do not run APK builds automatically on pull requests or pushes, and they do not publish a public GitHub Release.

## Architecture

- Root files (`index.html`, `app.js`, `styles.css`, `sw.js`) power the PWA.
- `functions/api/chat.js` contains the Cloudflare Pages chat handler.
- `cloudflare/worker.js` serves the Worker API and embedded web assets.
- `android/` contains the Android application and native bridge.
- `tests/` contains API, asset-sync and regression tests.

When shared UI files change, keep the root PWA files, Android bundled web assets and Worker embedded assets synchronized.

## Cloudflare configuration

The Worker uses:

- Workers AI binding: `AI`
- KV namespace binding: `SAAD_SETTINGS`
- Secret: `SAAD_ADMIN_TOKEN` (never commit its value)

PDF support additionally requires the AI binding to expose `toMarkdown`. If unavailable, the API returns an error instead of pretending the PDF was read.

To use remote appearance settings, add `SAAD_ADMIN_TOKEN` in Cloudflare Dashboard → Workers & Pages → `saad-ai-api` → Settings → Variables and Secrets, then enter the same private value in the app's Admin Settings panel.

## Firebase configuration

The manually approved signed Android workflow reads the protected GitHub Actions secret `SAAD_FIREBASE_ANDROID_JSON` and injects its JSON contents during the build. It validates that the Firebase project ID and Android package `com.saadai.app` match. The file is removed after the build and must not be committed.

In Firebase Console, enable Email/Password and Google providers and register the app's release signing certificate fingerprints. Email sign-up creates the Firebase account and sends a verification email; Firebase project email templates and delivery settings must be configured. The browser/PWA remains guest-only; native Firebase sign-in and registration are implemented for Android.

## Android signing and update policy

The Android application ID and signing identity must remain stable for in-place updates. The release workflow requires the existing four GitHub Actions secrets:

1. `SAAD_ANDROID_KEYSTORE_BASE64`
2. `SAAD_ANDROID_KEYSTORE_PASSWORD`
3. `SAAD_ANDROID_KEY_ALIAS`
4. `SAAD_ANDROID_KEY_PASSWORD`

Never regenerate, replace, commit or share the release keystore or its passwords. CI verifies the APK signature against the expected release certificate before uploading the test artifact.

The current build workflow uploads a private `saad-ai-test-build` artifact only. It does not create a public release. Once the owner has tested and explicitly approved a build, publishing its APK and `update.json` as an official GitHub Release is a separate owner-controlled step; the in-app updater reads official Releases, not private Actions artifacts.

## Privacy and security

- Chat text, recent context and selected profile preferences are sent to the configured AI service when a message is submitted.
- Images and PDFs are sent for the current request; attachment contents are not added to saved conversation history.
- Saved chat text and profile preferences are stored locally on the current device and are not cloud-synced.
- Passwords are handled by Firebase Authentication and must never be written to local storage, logs, analytics or the Saad AI Worker.
- Do not add analytics, remote message logging or attachment retention without clear notice and appropriate privacy controls.
