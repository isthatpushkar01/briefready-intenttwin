# Round 3 Improvements Summary

This document summarizes what was added or upgraded for **CodeWarriors India 2026 Round 3** while preserving all existing Round 1–2 functionality, design identity, Uiverse animations, themes, Firestore records, and Vercel deployment configuration.

## 1. Frictionless Judge Access & Isolated Demo Workspace
- Added `enterDemoWorkspace()`, `startNewDemoSession()`, and `upgradeDemoWithGoogle()` in `src/context/AppContext.tsx` using Firebase Anonymous Authentication (`signInAnonymously` / `linkWithPopup`).
- Added primary **Try BriefReady** and secondary **Open Demo Workspace** CTAs on `LandingScreen.tsx`, plus quick demo links on `LoginScreen.tsx` and `SignUpScreen.tsx`.
- Added persistent **Demo Judge Session** banner in `WorkspaceLayout.tsx` with **Start New Demo** and **Upgrade with Google** controls.
- Gracefully reports if Anonymous Sign-In is disabled in Firebase Console.

## 2. Upgraded Core Requirement Analyzer
- Added `server/evidenceValidator.ts` invoked on every `/api/analyze` call to enforce verbatim quote matching with `sourceStart`/`sourceEnd` offsets, strip quotes on `missing` items, reclassify negated `confirmed` items to `excluded`, downgrade vague/future claims, remove duplicates, and flag contradictions.
- Updated `Appointment Booking` sample in `src/data/seed.ts` to the exact **Glow Salon Booking Website** test prompt.

## 3. Scope Intelligence & Persistent Version History
- Added `src/lib/scopeEngine.ts`, `POST /api/projects/:projectId/scope/compare`, `POST /api/projects/:projectId/scope/approve`, and `src/screens/ScopeIntelligenceScreen.tsx`.
- Added Firestore rules and transactional helpers (`src/lib/round3Repo.ts`) for `scope_comparisons` and immutable `project_versions`.
- Approving a scope change creates a new version snapshot and marks linked `acceptance_criteria` and `test_cases` as `needsReview: true`.

## 4. Acceptance Criteria & Test Cases
- Added `POST /api/projects/:projectId/acceptance/generate`, `POST /api/projects/:projectId/tests/generate`, and `src/screens/AcceptanceTestingScreen.tsx`.
- Enforces `status: 'Not Run'` on newly generated tests and displays `"Not yet available"` whenever a metric denominator is zero.
- Supports manual CRUD, status updates, requirement traceability, CSV export, and print reports.

## 5. Dependency Map & Blocker Detection
- Added `@xyflow/react` v13, `src/lib/dependencyGraph.ts`, `POST /api/projects/:projectId/dependencies/generate`, `POST /api/projects/:projectId/dependencies/analyze`, and `src/screens/DependencyMapScreen.tsx`.
- Uses `@xyflow/react` v13 `OnNodesChange` / `changes.applyTo()` API for smooth dragging.
- Separates confirmed blockers (`directBlockers` / `indirectBlockers`) from unconfirmed AI-suggested edges (`possibleBlockers`), detects cycles safely via DFS, and provides a mobile/accessible list view.

## 6. Navigation, IntentTwin, Dashboard & Tests
- Reorganized `WorkspaceLayout.tsx` sidebar into `WORKSPACE`, `REQUIREMENTS`, `PROJECT VALIDATION`, `OUTPUT`, and `ACCOUNT` with an active project switcher.
- Added Round 3 routes to `App.tsx` and `CommandPalette.tsx`.
- Added clearly labelled **Guided Judge Simulation** mode to `IntentTwinScreen.tsx` without bypassing sealed Firestore rules.
- Updated `DashboardScreen.tsx` to display **Confirmation Rate** with explicit formula description (`Confirmed / (Confirmed + Unclear + Missing)`) and quick links to all three Round 3 modules.
- Added unit tests in `tests/round3.test.ts` covering all deterministic Round 3 engines.

## Release corrections

- Demo entry waits for profile creation. Requests share initialization and show retryable errors in place.
- Version approval commits active rows, a snapshot, linked reviews and any saved comparison in one transaction. A first approval captures the baseline. Restoring creates a new version.
- Edit Criterion resets approval. Linked executions are archived under test_cases/{id}/history and flagged for review. Edit Test Case preserves the recorded result.
- Resolve Decision collects a specific answer and requires preview and confirmation. The clarification, requirement, current brief and graph save together. The original client message remains separate.
- Judge simulation hides real response buttons. Sealed responses use the shared submission flags. An invitee joins via an atomic membership update without reading the private project first.

These are code changes. See TESTING_REPORT.md for evidence and release gates. The team identified Scope Change Intelligence, Acceptance Criteria Generator and Dependency Mapping as the Round 2 commitments. See [the evidence matrix](POST_ROUND3.md) for implementation details and verification boundaries.
