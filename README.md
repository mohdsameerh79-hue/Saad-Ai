# Saad AI

Saad AI is a mobile-first, installable assistant for Hindi, Urdu, Hinglish and English. It includes a browser-based chat experience and an Android WebView app.

## Features

- **AI chat:** Cloudflare Workers AI text model `@cf/openai/gpt-oss-20b`, with up to seven recent conversation messages sent as context.
- **Multiple conversations:** Create, reopen, rename and delete saved chats. Conversation data is stored locally on the device.
- **User profile:** Optional name, preferred language, intended use and response style. Profile preferences are stored locally and included with chat requests to personalize responses.
- **Image questions:** Attach JPG, PNG or WebP images. The browser compresses images before sending them to the image-capable Workers AI model `@cf/moondream/moondream3.1-9B-A2B`.
- **PDF questions:** Attach a PDF (up to 3 MB in the interface). The Worker uses the AI binding's `toMarkdown` conversion capability to extract document text, then sends a bounded text excerpt with the question to the text model.
- **Voice:** Browser speech recognition and optional spoken replies, with language selection. Android provides native voice integration where available.
- **Rich assistant replies:** Safe Markdown formatting for headings, lists, tables, quotes, links and code blocks, with response and code-copy controls.
- **Mobile-friendly composer:** Enter sends; Shift+Enter inserts a new line; the composer expands as text is entered.
- **Installable app shell:** PWA caching, plus an Android WebView wrapper with file-picker support.
- **Offline behavior:** The app shell can load offline and provides a small rule-based fallback. AI chat, image analysis and PDF analysis require an internet connection.

## Run tests

Requires Node.js 22 or newer:

```bash
npm test
node --check app.js
```

## Architecture

- Root files (`index.html`, `app.js`, `styles.css`, `sw.js`) power the PWA.
- `functions/api/chat.js` provides the Cloudflare Pages chat endpoint.
- `cloudflare/worker.js` provides the Cloudflare Worker endpoint and embedded app assets.
- `android/` contains the Android WebView application.
- `tests/` contains automated backend, asset-sync and regression tests.

When changing shared UI files, keep the root PWA files, Android web assets and Worker embedded assets synchronized. Run the automated checks before merging.

## Cloudflare configuration

The Worker uses:

- Workers AI binding: `AI`
- KV namespace binding: `SAAD_SETTINGS`
- Secret: `SAAD_ADMIN_TOKEN` (never commit its value)

PDF support additionally requires the configured AI binding to expose `toMarkdown`. If the binding does not support PDF conversion, the API returns a clear unavailable-service response rather than pretending the file was read.

The KV namespace ID is configured in `cloudflare/wrangler.toml`. To use **Save remotely**, add `SAAD_ADMIN_TOKEN` in Cloudflare Dashboard → Workers & Pages → `saad-ai-api` → Settings → Variables and Secrets, then enter the same private value in the app's Admin Settings panel. The public settings endpoint does not return the secret.

Theme, accent colour and assistant display name can be updated remotely when the Worker secret and KV binding are configured. Structural UI changes and native Android changes still require a new app build.

## Security and privacy

- Provider credentials are not stored in browser JavaScript or committed to this repository.
- API endpoints validate JSON input, message roles, attachment formats and request sizes, and avoid exposing provider error details.
- Chat text, recent context and profile preferences are sent to the configured AI service when a message is submitted.
- Images and PDFs are processed for the current request; attachment contents are not added to saved conversation history. The service must receive the attachment to analyze it.
- Saved conversation text and profile preferences are stored in local browser/app storage on the current device. They are not synced by this app. Users can delete conversations or clear the current chat from the interface.
- Do not add analytics, remote message logging or attachment retention without clear user notice and appropriate privacy controls.
- Voice replies are off by default and can be enabled by the user.

## Android build and update signing

The Android workflow builds a debug APK for CI validation. Debug builds from different hosted runners may have different signing keys, so Android may reject an install-over-existing-app update if the signing identity changes.

For persistent release signing, create and securely back up one private Android release keystore, then add these four **GitHub Actions repository secrets**:

1. `SAAD_ANDROID_KEYSTORE_BASE64` — base64 text of the `.jks` keystore.
2. `SAAD_ANDROID_KEYSTORE_PASSWORD` — keystore password.
3. `SAAD_ANDROID_KEY_ALIAS` — key alias.
4. `SAAD_ANDROID_KEY_PASSWORD` — key password.

Create the keystore on a trusted computer with Android Studio's signing wizard or Java `keytool`. Encode it as base64 (Linux: `base64 -w 0 saad-ai-release.jks`; macOS: `base64 saad-ai-release.jks | tr -d '\\n'`). Keep the original keystore and passwords in a secure offline backup. **Never commit the keystore or credentials, and never lose or replace the key:** every future signed update must use the same signing identity.

The workflow can produce a signed release artifact when all four secrets are configured. Before upload, CI verifies the APK signature with `apksigner`, confirms its certificate matches the configured keystore, and checks the application ID and release version metadata. A persistently signed build cannot retroactively match the signature of an already-installed debug build; the first signed installation may require a one-time replacement of the debug build.

## Current limitations

- Offline mode is not an offline language model.
- Speech recognition depends on browser support, language packs and microphone permission; Urdu recognition availability varies.
- Spoken output depends on voices installed on the device; Urdu voice availability varies.
- Image and PDF understanding require a network connection and the corresponding Workers AI model/binding capability.
- PDF text extraction is bounded before it is passed to the language model; complex layouts, scanned documents and image-only pages may not be interpreted reliably.
- Global power-button activation is not included. Android restricts this behavior and it requires supported native integration and OS-level permissions.
- Google/email sign-in is not implemented; it requires a properly configured identity provider and Android/web OAuth setup.

## Development workflow

Use a feature branch and pull request for changes. Merge only after automated checks pass. Preserve the existing project and its branding; do not replace the app with a separate project.
