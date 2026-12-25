# Saad AI — A–Z Master Roadmap

**Purpose:** One source of truth for all remaining Saad AI work. Work is organized into three phases. Do not start unrelated feature work outside this roadmap. Preserve the existing repository, app identity, user data, and Android signing identity.

**Last status update:** 2026-12-25 16:39 IST  
**Current app baseline:** Android 1.4.1, versionCode 8, application ID `com.saadai.app`.  
**Latest completed change:** PR #43 merged after Node tests and Android debug/signed build checks passed.  
**Release policy:** Private test builds only. No public GitHub Release or public rollout without the owner's explicit approval.

Status meanings:
- `DONE`: implementation and stated automated checks are complete.
- `IN PROGRESS`: part of the implementation exists, but the acceptance checks below are not complete.
- `NOT STARTED`: not implemented yet.
- `BLOCKED`: requires an owner-controlled account, credential, device test, or approval.

---

## Phase 1 — Finish and verify the core app

**Goal:** Make the existing app dependable for daily use before adding a large set of advanced features. Phase 1 is complete only when A–I have passed their acceptance checks, including real-device checks where specified.

| ID | Workstream | Current status | Completion / acceptance criteria |
|---|---|---|---|
| A | App identity and project continuity | DONE | Keep the existing repository, branding, package `com.saadai.app`, stable release certificate, app data, and project history. All changes remain incremental. |
| B | Core AI chat and backend | IN PROGRESS | Keep the configured Cloudflare Workers AI chat endpoint working; verify normal Hindi/Urdu/English prompts, context, empty responses, timeouts, network failures, and safe error handling. The Worker health smoke check currently passes. |
| C | Conversations and local history | IN PROGRESS | Verify create, reopen, rename, delete, switching between chats, persistence after app restart, and attachment display behavior. Confirm nothing is silently uploaded. |
| D | Mobile UI and app experience | IN PROGRESS | Review the existing chat, account, settings, profile, composer, theme, keyboard behavior, scrolling, small screens, and Android back navigation. Fix layout and interaction defects without replacing the app design. |
| E | Language and response behavior | IN PROGRESS | Verify Hindi, Urdu, Hinglish, and English text responses; language preference; mixed-language input; readable right-to-left Urdu display; and user-selected response style. |
| F | Image and PDF understanding | IN PROGRESS | Test supported image types, compressed upload limits, PDF text extraction, scanned/image-only PDFs, large files, malformed files, and clear failure messages. Keep attachment data out of saved chat history unless the user explicitly chooses otherwise. |
| G | Voice and speech | IN PROGRESS | Verify microphone permission, Hindi offline Vosk recognition, online speech recognition where supported, spoken replies, stop/restart behavior, and screen-off/background limitations. Urdu recognition and voices depend on Android/device support. |
| H | Account authentication | IN PROGRESS | Test Google sign-in, email sign-up/sign-in, password reset, sign-out, session restore, guest use, invalid credentials, and network failure on a real Android device. Confirm Firebase provider and OAuth setup. Authentication must not expose passwords or refresh tokens to web storage. |
| I | App installation and in-app updates | IN PROGRESS | Verify same-package, same-certificate updates over the installed app without uninstalling; validate manifest, version, SHA-256, package and certificate checks; test Android installer handoff and failure recovery. Private Actions artifacts are for testing; the in-app updater reads official Releases. Do not publish an official Release until the owner approves. |

**Phase 1 gate:** A–I are accepted, automated tests pass, root/Android/Worker web assets match, and the owner has a safe private build to install over the existing app. A green CI build alone does not count as real-device verification.

---

## Phase 2 — Advanced AI and connected features

**Goal:** Add the features that make Saad AI more capable after its core behavior is dependable. Prefer free or already-configured services; do not activate paid providers or paid plans without explicit approval.

| ID | Workstream | Current status | Completion / acceptance criteria |
|---|---|---|---|
| J | Web search | NOT STARTED | Add server-mediated web search with safe query handling, source URLs, dates, and clear indication when information is current or uncertain. Choose a sustainable free approach before implementation; do not pretend the model itself browsed. |
| K | Source references and research answers | NOT STARTED | Show useful source titles, links, publication dates, and citations for web-derived claims. Handle stale, conflicting, and unavailable sources transparently. |
| L | Built-in tools and actions | NOT STARTED | Add carefully scoped tools such as calculations, unit conversions, document operations, and other approved utilities. Validate arguments server-side; require user confirmation before consequential actions. |
| M | Multi-device chat synchronization | NOT STARTED | Design opt-in cloud sync using verified authentication. Include conflict handling, sync status, encryption/transport protections, and controls to export and delete cloud data. Never upload existing local history without clear consent. |
| N | User-controlled memory | NOT STARTED | Add optional, inspectable saved preferences/facts with edit, disable, and delete controls. Keep this separate from ordinary chat history and never save sensitive details by default. |
| O | True offline AI model | NOT STARTED | Evaluate a genuinely on-device language model, device storage/RAM/CPU requirements, Hindi/Urdu quality, model licensing, package size, and battery impact. Clearly distinguish offline AI from the existing offline speech model and rule-based fallback. |
| P | Better personalization | NOT STARTED | Improve optional profiles, response length/style, language defaults, accessibility preferences, and per-chat settings. Provide reset controls and avoid sensitive assumptions. |
| Q | Quick activation and assistant entry points | IN PROGRESS | Verify the existing Android Quick Settings voice tile and improve safe shortcuts/widgets where supported. Do not promise global power-button interception; Android system restrictions may prevent it. |
| R | Advanced reliability and service resilience | NOT STARTED | Add robust request cancellation, controlled retries, rate/size limits, abuse protection, service-status messages, graceful model fallback, and recovery from interrupted requests without duplicating messages. |

**Phase 2 gate:** Each feature has a clear privacy boundary, no surprise paid dependency, automated tests, user-visible failure states, and updated documentation. Cloud sync and memory stay opt-in.

---

## Phase 3 — Security, quality, and owner-approved release

**Goal:** Harden the complete product, test it on real devices, and prepare a release package. Public distribution remains the owner's decision.

| ID | Workstream | Current status | Completion / acceptance criteria |
|---|---|---|---|
| S | Security and privacy audit | IN PROGRESS | Review native bridge exposure, authentication token handling, server-side token verification, input validation, upload limits, secrets, rate limits, logs, data retention, and consent. Fix findings and document residual risks. |
| T | Automated and manual testing | IN PROGRESS | Keep Node regression tests and Android build checks green. Add tests for new features, asset parity, API behavior, updater integrity, and failure paths. Run a documented real-device checklist; CI is not a substitute for phone testing. |
| U | Usability and accessibility | NOT STARTED | Verify TalkBack labels, focus order, contrast, font scaling, touch targets, keyboard navigation, RTL layout, and readable errors on supported screen sizes. |
| V | Voice quality and Urdu support | NOT STARTED | Test real device voices and speech recognition in Hindi and Urdu. Offer clear language choices and explain when the installed device lacks a voice or recognition pack. |
| W | Worker operations and performance | IN PROGRESS | Monitor Worker health, request latency, model errors, quotas, attachment processing, and cost exposure without storing private conversation content. Add safe operational alerts and documented recovery steps. |
| X | User data portability and controls | NOT STARTED | Provide local chat export/import, clear-history controls, account disconnect, and deletion flows. Extend to cloud copies only after M is implemented. |
| Y | Upgrade compatibility and recovery | IN PROGRESS | Maintain version discipline, stable signing, manifest verification, rollback/recovery guidance, and tests for install-over-existing-app. Never ask users to uninstall as a routine update step. |
| Z | Final acceptance, packaging, and release decision | NOT STARTED | Complete the master checklist, verify the private signed APK and checksum, provide concise release notes and known limitations, and hand the build to the owner for testing. Publish publicly only after explicit owner approval. |

**Phase 3 gate:** Security findings are addressed or explicitly documented; all automated checks pass; real-device verification is recorded; the owner receives a private signed test build and approves any public release separately.

---

## Progress update format

Every project status update must record:

1. **Timestamp (IST)** and the current phase.
2. Items completed since the previous update.
3. Items currently in progress.
4. Blockers that genuinely require the owner.
5. The next item in this roadmap.

Only mark an item DONE when its acceptance criteria are evidenced by code inspection, passing checks, or the required real-device test. Do not invent completion percentages or deadlines. Update this file whenever verified progress is made.

## Current next actions

1. Finish Phase 1 item B–I verification in dependency order, prioritizing chat, local history, file handling, voice, account authentication, and updater safety.
2. Identify any owner-only Firebase or real-device checks and collect them together rather than interrupting repeatedly.
3. Do not begin Phase 2 feature development until the Phase 1 gate is satisfied, unless a Phase 1 defect requires a fix.
