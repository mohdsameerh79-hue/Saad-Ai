# Saad AI project continuity rules

Saad AI is a long-lived project. Improvements must extend the existing app rather than replace it.

## Non-negotiable safeguards

1. Never delete or recreate the repository as a shortcut.
2. Preserve the application ID `com.saadai.app`, package namespace, app name, logo, and established release-signing identity.
3. Prefer additive, backward-compatible changes. If a structural change is necessary, provide a migration and rollback path.
4. Do not remove existing chat, voice, theme, local-history, Worker API, or Quick Settings voice-tile behavior without an explicit owner decision.
5. Keep root web assets and Android bundled assets synchronized.
6. Work on a feature branch, run the relevant checks, inspect the generated artifacts, and only then merge.
7. Never commit signing keys, passwords, service-account credentials, admin tokens, or other private credentials.
8. Do not claim a feature works until its real integration and tests pass on the intended platform.
9. Keep guest mode available when optional account services are not configured.
10. Record meaningful changes and known limitations in the README or focused documentation.

## Release checklist

- Existing tests pass.
- Web JavaScript syntax checks pass.
- Android debug and release builds pass.
- The signed release artifact is uploaded.
- Signing identity is unchanged.
- App ID and logo are unchanged.
- Root and Android bundled web assets match.
- New features have clear failure states and do not break existing guest chat.
