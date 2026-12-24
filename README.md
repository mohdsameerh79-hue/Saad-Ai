# Saad AI

Saad AI is an installable, mobile-first assistant interface designed for Hindi, Urdu and Hinglish conversations.

## Current foundation

- Responsive chat interface.
- Browser speech-to-text where supported.
- Browser text-to-speech.
- Offline app-shell caching through a service worker.
- Basic offline fallback replies.
- Secure API integration point at `POST /api/chat`.

## Run locally

Serve this folder over HTTPS or localhost (service workers and microphone features require a secure context in supported browsers). For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Connect an AI model safely

Implement a server-side `POST /api/chat` endpoint that accepts:

```json
{ "message": "User message", "language": "auto" }
```

and returns:

```json
{ "reply": "Assistant response" }
```

Keep provider API keys on the server in environment variables. Never place secrets in browser JavaScript or commit them to Git.

## Important limitations

- The current offline mode is a small rule-based fallback, not a local language model.
- Speech recognition availability depends on the browser, device, language pack and microphone permission.
- The API endpoint is a placeholder until a backend and AI provider are configured.
- A mobile power-button shortcut cannot be reliably implemented by an ordinary web app; this needs an Android-native integration and explicit OS permissions.

## Next milestones

1. Add a secure backend and configurable AI provider.
2. Add conversation history with user-controlled local storage.
3. Improve Urdu language and voice selection.
4. Build an Android app wrapper/native voice activation flow.
5. Add tests, privacy controls and deployment automation.
