# Saad AI

Saad AI is an installable, mobile-first assistant interface for Hindi, Urdu and Hinglish.

## Included

- Responsive chat interface with browser speech-to-text and text-to-speech where supported.
- Offline app-shell caching and a small rule-based offline fallback.
- Cloudflare Pages Function at `functions/api/chat.js` for server-side AI requests.
- Cloudflare Workers AI binding; model can be overridden with `SAAD_AI_MODEL`.
- Basic GitHub Actions JavaScript syntax checks.

## Deploy with Cloudflare Pages

1. Import this GitHub repository into Cloudflare Pages.
2. Set the production branch to `main` after the pull request is reviewed and merged.
3. Keep the build command empty and set the output directory to `/` (the repository root).
4. Ensure the Pages project uses the included `wrangler.toml` AI binding. If the dashboard requires it, enable Workers AI for the project.
5. Deploy. The chat endpoint is served at `/api/chat`.

The default model is `@cf/meta/llama-3.1-8b-instruct`. You can set the `SAAD_AI_MODEL` environment variable to another model supported by your Cloudflare account. Provider availability, usage limits and pricing depend on the account and can change.

## Run locally

Serve the project over localhost or HTTPS. For the UI shell:

```bash
python -m http.server 8000
```

The static Python server does not execute the Pages Function, so AI chat will show a server-unavailable message locally. Use the Cloudflare Pages local development tooling to test the function and AI binding.

## Security and privacy

- Provider credentials are not stored in browser JavaScript or committed to this repository.
- The endpoint validates JSON input and limits each message to 4,000 characters.
- Chat messages are sent to the configured AI service when the user submits them.
- Do not add analytics or message logging without a clear user notice and privacy controls.

## Current limitations

- Offline mode is a small rule-based fallback, not an offline language model.
- Speech recognition depends on browser support, language packs and microphone permission.
- Power-button activation requires a native Android app and explicit OS permissions; a normal web app cannot reliably capture it.
- The default AI model and Workers AI binding must be available and enabled in the Cloudflare account.
- The app has not yet been runtime-tested on target Android devices.

## Next milestones

1. Deploy and test the AI endpoint.
2. Add user-controlled conversation history and clear-chat controls.
3. Improve Urdu speech recognition and voice selection.
4. Build an Android wrapper and a permission-based voice activation flow.
5. Expand automated tests and accessibility checks.
