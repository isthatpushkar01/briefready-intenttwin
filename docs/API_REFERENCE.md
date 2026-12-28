# API Reference — BriefReady – IntentTwin

All endpoints are served under `/api` on the same origin as the frontend. Protected routes require an `Authorization: Bearer <Firebase ID Token>` header and return `401 AUTH_REQUIRED` if unauthenticated.

## Health & Diagnostics (Public)

### `GET /api/health`
Returns runtime health flags without exposing secret values.
- `ok`: boolean
- `firebaseProjectId`, `firestoreDatabaseId`
- `geminiConfigured`, `authConfigured`, `appUrlConfigured`
- `defaultVoicePipeline`: `"gemini-browser-voice"`
- `elevenLabsConfigured`: boolean (optional)
- `runtime`: `"vercel"` or `"node"`

### `GET /api/voice/health`
Returns voice pipeline capability flags (`sttProvider`, `ttsDefaultProvider`, Gemini STT/conversation/summary availability).

---

## Core Requirement Analysis (Auth Required)

### `POST /api/analyze`
Extracts requirements, clarifications, and scenarios from a client request message. Runs deterministic post-processing via `server/evidenceValidator.ts`.
- **Body:** `{ title?, projectType?, message }` (`message` max 5,000 chars)
- **Returns:** `{ requirements, clarifications, scenarios, meta: { validationStats, ... } }`

---

## Round 3 Project Validation Routes (Auth Required, Rate-Limited)

### `POST /api/projects/:projectId/scope/compare`
Compares a follow-up client request against existing approved requirements using deterministic diffing plus optional Gemini semantic enrichment.
- **Body:** `{ mode: "additional" | "replacement", newRequestText: string, existingRequirements: RequirementItem[] }`
- **Returns:** `{ summary, changes: ScopeChangeItem[], mode, semanticUsed }`

### `POST /api/projects/:projectId/scope/approve`
Normalizes selected partial approvals (`accepted` / `rejected` / `clarification_requested`) and returns proposed next requirements and change summary for atomic Firestore commit.
- **Body:** `{ changes: ScopeChangeItem[], existingRequirements: RequirementItem[] }`
- **Returns:** `{ nextRequirements, acceptedChanges, rejectedChanges, clarificationChanges, changeSummary }`

### `POST /api/projects/:projectId/acceptance/generate`
Generates Given–When–Then acceptance criteria strictly for `confirmed` requirements.
- **Body:** `{ requirements: RequirementItem[] }`
- **Returns:** `{ criteria: AcceptanceCriterionRecord[] }`

### `POST /api/projects/:projectId/tests/generate`
Generates traceable test cases linked to requirements and criteria. Every generated test case is forced to `status: "Not Run"`.
- **Body:** `{ requirements: RequirementItem[], criteria: AcceptanceCriterionRecord[] }`
- **Returns:** `{ testCases: TestCaseRecord[] }`

### `POST /api/projects/:projectId/dependencies/generate`
Builds a deterministic dependency graph (`nodes`, `edges`) and optionally attaches unconfirmed AI-suggested edges (`origin: "ai-suggested"`, `confirmed: false`).
- **Body:** `{ projectName: string, requirements: RequirementItem[], clarifications?: ClarificationQuestion[] }`
- **Returns:** `{ nodes, edges, analysis, aiSuggestionsCount }`

### `POST /api/projects/:projectId/dependencies/analyze`
Runs pure deterministic graph analysis (`analyzeDependencyGraph`) returning direct blockers, indirect blockers, possible unconfirmed blockers, downstream impacted nodes, and cycles.
- **Body:** `{ nodes: DependencyNodeRecord[], edges: DependencyEdgeRecord[] }`
- **Returns:** `{ analysis: DependencyAnalysisResult }`

---

## Voice Routes (`/api/voice/*`)
- Preserved existing endpoints for Gemini transcription, conversation, and brief narration (ElevenLabs remains optional).
