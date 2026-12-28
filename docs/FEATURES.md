# Features — BriefReady – IntentTwin

## Core Modules

### 1. Requirement Analyzer & Evidence View
- Accepts typed text, live microphone recording, or uploaded audio recordings.
- Includes 6 illustrative sample requests including the **Glow Salon Booking Website** sample.
- Post-processes Gemini extraction through `server/evidenceValidator.ts`:
  - Matches verbatim supporting quotes and computes `sourceStart` / `sourceEnd` character offsets.
  - Forces `missing` requirements to have an empty quote (zero fabricated evidence).
  - Reclassifies negated `confirmed` items (e.g., *"We do not need online payments at this stage"*) to `excluded`.
  - Downgrades unsupported confirmations and vague/future-possibility claims to `unclear` with `needsReview: true`.
  - Removes duplicate entries and flags cross-requirement topic contradictions.

### 2. IntentTwin Blind Stakeholder Alignment
- Owner creates scenarios and shares expiring, revocable invite links (`client` / `developer`).
- Firestore security rules keep answers sealed until both roles submit independently.
- **Guided Judge Simulation** mode allows a single evaluator to preview client vs. developer conflict detection strictly in local browser state (badged `"Simulated Judge Demo — not independent stakeholder submissions"`).

### 3. Clara Voice Assistant
- Gemini-backed STT transcription, conversational guidance, and brief summary narration.
- Browser Web Speech API provides default zero-cost TTS; ElevenLabs remains optional.

### 4. Scope Intelligence & Version History (Round 3)
- Compare follow-up client requests against the approved brief in **Additional** mode (never removes unmentioned items) or **Replacement** mode (flags omitted active requirements).
- Deterministic + Gemini semantic diff highlights additions, modifications, removals, unchanged items, and contradictions (e.g., payment deposit reversing an explicit exclusion).
- Qualitative impact assessment (`Low` / `Medium` / `High` / `Requires assessment`).
- Partial approval (`accepted` / `rejected` / `clarification_requested`) committed inside a Firestore transaction to create an immutable `project_versions` snapshot and flag linked acceptance criteria & test cases as `needsReview: true`.
- Restore any previous version as a **new** version snapshot without deleting history.

### 5. Acceptance Criteria & Test Cases (Round 3)
- Generates Given–When–Then criteria strictly from `confirmed` requirements.
- Generates traceable test cases that always initialize at `Not Run`.
- Exact metrics formulas (returning `"Not yet available"` when denominator is 0):
  - **Requirement Coverage** = `confirmed reqs with ≥1 approved criterion / total confirmed reqs × 100`
  - **Test Execution Progress** = `(Passed + Failed) / total test cases × 100`
  - **Test Pass Rate** = `Passed / (Passed + Failed) × 100`
- Full manual CRUD, requirement traceability filters, CSV download, and print-friendly report output.

### 6. Dependency Map & Blockers (Round 3)
- Interactive `@xyflow/react` canvas with drag, zoom, minimap, auto-layout, and manual edge connection.
- Unconfirmed AI-suggested edges are rendered in dashed purple and excluded from confirmed blocker counts (`possibleBlockers` reported separately).
- DFS cycle detection prevents infinite traversal loops and highlights circular dependencies.
- BFS calculates direct blockers, indirect blockers, and downstream impacted items (`affectedBy`).
- Accessible mobile/list view toggle for keyboard and small-screen users.

### 7. Organized Workspace & Frictionless Judge Access
- Navigation grouped into **WORKSPACE**, **REQUIREMENTS**, **PROJECT VALIDATION**, **OUTPUT**, and **ACCOUNT**.
- Active project switcher dropdown in the sidebar and quick jump entries in `Ctrl/Cmd + K` Command Palette.
- **Try BriefReady** / **Open Demo Workspace** launches an isolated Firebase Anonymous session with **Start New Demo** and **Upgrade with Google** banner controls.
