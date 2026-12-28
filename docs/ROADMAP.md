# Product Roadmap — BriefReady – IntentTwin

## Completed (Rounds 1–3)
- Evidence-backed requirement extraction (typed, voice recording, audio upload) with deterministic quote/offset/negation/contradiction validation.
- Blind IntentTwin stakeholder review with sealed Firestore rules + clearly labelled Guided Judge Simulation mode.
- Clara voice assistant (Gemini STT/conversation + Browser TTS fallback).
- Round 3 **Scope Intelligence & Version History** (`additional` vs `replacement`, partial approval, immutable snapshots).
- Round 3 **Acceptance Criteria & Test Cases** (Given–When–Then, `Not Run` default, exact zero-safe metrics, CSV/print export).
- Round 3 **Dependency Map & Blockers** (`@xyflow/react`, cycle detection, direct/indirect/possible blocker separation, accessible list view).
- Frictionless Judge Demo Workspace via Firebase Anonymous Auth + Upgrade with Google.

## Planned Next
- Scheduled cleanup job (TTL policy / Cloud Function) to expire inactive anonymous demo workspaces automatically.
- Direct inline linking from **Project Details** to jump straight into a specific requirement's acceptance criteria, test cases, and dependency node.
- Multi-reviewer sign-off history on immutable `project_versions` snapshots.
- Exportable unified PDF/Markdown kickoff bundle combining Brief + Version Diff + Acceptance Criteria + Test Cases + Blocker Summary.
- Automated Playwright end-to-end tests running against a Firebase Emulator Suite in CI.
