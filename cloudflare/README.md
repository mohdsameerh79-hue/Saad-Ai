# Saad AI Worker deployment

The live assistant is served by a Cloudflare Worker. Its entrypoint embeds the versioned web UI and exposes the same-origin `POST /api/chat` endpoint backed by Workers AI.

## Deploy or update

Requirements: Node.js 20+ and a Cloudflare API token with Workers Scripts Write permission.

```bash
npx wrangler deploy --config cloudflare/wrangler.toml
```

Wrangler prompts for authentication if needed. Do not commit API tokens.

Live URL: https://saad-ai-api.saad-ai-assistant-2026.workers.dev

Health check: https://saad-ai-api.saad-ai-assistant-2026.workers.dev/health

AI model: `@cf/zai-org/glm-4.7-flash`. The Workers AI binding is named `AI`. Free allocations are limited and may change.

The UI assets are embedded from the main branch at deployment time. When updating the web UI, refresh the `ASSETS` object in `worker.js` before redeploying.
