# Saad AI

Saad AI is an installable, mobile-first assistant interface for Hindi, Urdu and Hinglish.

## Included

- Responsive chat interface with browser speech-to-text.
- Optional spoken replies with a user-controlled voice toggle and Hindi/Urdu/English voice-language selection.
- Multi-turn chat context: the most recent seven messages are sent for each AI reply.
- Conversation history stored locally in the current browser (last 50 messages), with a clear-chat control.
- Offline app-shell caching and a small rule-based offline fallback.
- Cloudflare Pages Function at `functions/api/chat.js` for server-side AI requests.
- Cloudflare Workers AI binding; model can be overridden with `SAAD_AI_MODEL`.
- Automated backend tests using Node's built-in test runner.

## Deploy with Cloudflare Pages

1. Import this GitHub repository into Cloudflare Pages.
2. Set the production branch to `main` after the pull request is reviewed and merged.
3. Keep the build command empty and set the output directory to `/` (the repository root).
4. Ensure the Pages project uses the included `wrangler.toml` AI binding and enable Workers AI for the project.
5. Deploy. The chat endpoint is served at `/api/chat`.

The default model is `@cf/zai-org/glm-4.7-flash`, a multilingual dialogue model. Cloudflare lists it among models available on the Workers Free plan. The free allocation is limited (currently 10,000 Neurons per day); usage beyond the free allocation may require a paid plan. Model access, limits and pricing can change. See the [model details](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/) and [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).

You can set the `SAAD_AI_MODEL` environment variable to another model supported by your Cloudflare account.

## Run tests

Requires Node.js 22 or newer:

```bash
npm test
node --check app.js
```

## Run the UI locally

Serve the project over localhost or HTTPS:

```bash
python -m http.server 8000
```

The static Python server does not execute the Pages Function, so AI chat will show a server-unavailable message locally. Use Cloudflare Pages local development tooling to test the function and AI binding.

## Security and privacy

- Provider credentials are not stored in browser JavaScript or committed to this repository.
- The endpoint limits request bodies and messages, validates JSON input and conversation roles, and does not expose provider error details.
- Chat messages and the latest seven turns of context are sent to the configured AI service when the user submits a message.
- Conversation history is stored only in the browser's local storage on the current device, limited to the last 50 messages, and can be cleared from the UI. It is not synced or backed up by this app.
- Voice replies are off by default and can be enabled by the user.
- Do not add analytics or message logging without a clear user notice and privacy controls.

## Current limitations

- Offline mode is a small rule-based fallback, not an offline language model.
- Speech recognition depends on browser support, selected language packs and microphone permission; Urdu recognition support varies by browser.
- Voice output depends on voices installed on the device; Urdu voice availability varies.
- Power-button activation requires a native Android app and explicit OS permissions; a normal web app cannot reliably capture it.
- The Cloudflare Pages project and Workers AI binding must be deployed and enabled before live AI chat works.
- The app has not yet been runtime-tested on target Android devices.

## Next milestones

1. Deploy and test the AI endpoint.
2. Improve Urdu speech recognition and voice selection.
3. Build an Android wrapper and a permission-based voice activation flow.
4. Expand automated tests and accessibility checks.


## Saad AI 1.2 upgrade

This upgrade adds the branded Android launcher icon, remote theme/welcome settings, an in-app settings panel, and a persistent Cloudflare KV store for public UI settings. Android chat history remains on-device.

### Cloudflare Worker configuration

The Worker uses the following bindings:

- AI binding: `AI`
- KV namespace binding: `SAAD_SETTINGS` (namespace title: `saad-ai-public-settings`)
- Secret: `SAAD_ADMIN_TOKEN` (set this as a Worker secret; never commit its value)

The KV namespace ID is configured in `cloudflare/wrangler.toml`. Before using **Save remotely** in the app, add the Worker secret `SAAD_ADMIN_TOKEN` in Cloudflare Dashboard → Workers & Pages → saad-ai-api → Settings → Variables and Secrets. Use a long, unique secret and keep it private. Enter that same value in the app's Admin Settings panel. The public settings GET endpoint does not expose the secret.

### Update behavior

Theme, accent colour, welcome title/message, and assistant display name are fetched from the Worker and can be changed without rebuilding the APK once the Worker bindings and secret are configured. Structural UI changes and native Android features still require a new APK. The PWA service worker refreshes its cached shell when a new web build is deployed.
