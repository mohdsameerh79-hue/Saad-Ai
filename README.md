# Saad AI

Saad AI is an installable, mobile-first assistant interface for Hindi, Urdu and Hinglish.

## Included

- Responsive chat interface with browser speech-to-text.
- Optional spoken replies with a user-controlled voice toggle and Hindi/Urdu/English voice-language selection.
- Multi-turn chat context: the most recent seven messages are sent for each AI reply.
- Conversation history stored locally in the current browser (last 50 messages), with a clear-chat control.
- Offline app-shell caching and a small rule-based offline fallback.
- Cloudflare Worker chat API with Workers AI model `@cf/openai/gpt-oss-20b`.
- Automated backend tests and Android debug APK builds.

## Run tests

Requires Node.js 22 or newer:

```bash
npm test
node --check app.js
```

## Security and privacy

- Provider credentials are not stored in browser JavaScript or committed to this repository.
- The endpoint limits request bodies and messages, validates JSON input and conversation roles, and does not expose provider error details.
- Chat messages and the latest seven turns of context are sent to the configured AI service when the user submits a message.
- Conversation history is stored only in the browser's local storage on the current device, limited to the last 50 messages, and can be cleared from the UI. It is not synced or backed up by this app.
- Voice replies are off by default and can be enabled by the user.
- Do not add analytics or message logging without a clear user notice and privacy controls.

## Saad AI 1.3

This release hardens Android WebView navigation, stops speech recognition and playback when the app is paused, clarifies that submitted messages are sent to the AI service while chat history remains on-device, and refreshes the PWA shell cache. Android version: 1.3.0 (versionCode 4). Existing branding and remote settings are retained.

### Cloudflare Worker configuration

The Worker uses these bindings and secrets:

- AI binding: `AI`
- KV namespace binding: `SAAD_SETTINGS` (namespace title: `saad-ai-public-settings`)
- Secret: `SAAD_ADMIN_TOKEN` (never commit its value)

The KV namespace ID is configured in `cloudflare/wrangler.toml`. Before using **Save remotely** in the app, add `SAAD_ADMIN_TOKEN` in Cloudflare Dashboard → Workers & Pages → `saad-ai-api` → Settings → Variables and Secrets. Enter that same private value in the app's Admin Settings panel. The public settings GET endpoint does not expose the secret.

### Update behavior

Theme, accent colour, welcome title/message, and assistant display name can be changed without rebuilding the APK after the Worker secret and KV binding are configured. Structural UI changes and native Android features still require a new APK.

### Permanent Android update signing (one-time setup)

The debug APK is useful for testing, but hosted CI runners may use different debug signing keys. Android can reject an update signed by a different key. To enable install-over-existing-app updates, create and keep one private Android release keystore, then add these four **GitHub Actions repository secrets** under Settings → Secrets and variables → Actions:

1. `SAAD_ANDROID_KEYSTORE_BASE64` — base64 text of the `.jks` keystore file.
2. `SAAD_ANDROID_KEYSTORE_PASSWORD` — keystore password.
3. `SAAD_ANDROID_KEY_ALIAS` — key alias.
4. `SAAD_ANDROID_KEY_PASSWORD` — key password.

Create the keystore on a trusted computer with Android Studio's signing wizard or Java `keytool`. Encode the file as base64 (Linux/macOS: `base64 -w 0 saad-ai-release.jks`; on macOS use `base64 saad-ai-release.jks | tr -d '\\n'`). Keep the original keystore and passwords in a secure offline backup. **Never commit the keystore, passwords, or base64 text to the repository, and never lose or replace the key**: every future update must use the same signing identity.

Once all four secrets exist, the Android workflow automatically creates an additional `saad-ai-signed-release-apk` artifact. Until then, the workflow continues to produce the debug APK only. This setup cannot retroactively change the signature on an already-installed debug APK; the first installation of the persistently signed release may still require uninstalling the debug build once.

## Current limitations

- Offline mode is a small rule-based fallback, not an offline language model.
- Speech recognition depends on browser support, selected language packs and microphone permission; Urdu recognition support varies by browser.
- Voice output depends on voices installed on the device; Urdu voice availability varies.
- Power-button activation requires native Android integration and explicit OS permissions; it is not included in this release.
