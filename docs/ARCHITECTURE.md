# Architecture — BriefReady – IntentTwin

## Overview

BriefReady – IntentTwin is a full-stack TypeScript web application deployed as a single-domain Vercel project:

- **Frontend:** React + Vite SPA (`src/`) styled with Tailwind CSS, Framer Motion, Recharts, and `@xyflow/react`.
- **Backend API:** Express app (`server/app.ts`) mounted into:
  - Local / Cloud Run Node server (`server.ts`) with Vite middleware in dev and static `dist/` serving in production.
  - Vercel Serverless Function (`api/index.ts`) via `vercel.json` routing `/api/*` requests away from SPA fallback.
- **Authentication & Database:** Firebase Authentication (Email/Password, Google Sign-In, Anonymous Demo Auth) and Cloud Firestore (`ignite-crew-486019`, named database `ai-studio-2d300dd6-bdc9-442b-98a6-ac8ed1900bb9`).
- **AI & Voice Pipeline:** Server-side Gemini API (`@google/genai`) using `GEMINI_API_KEY` from runtime environment variables. Browser Web Speech API provides zero-cost TTS fallback; ElevenLabs is optional and unconfigured by default.

## Runtime Data Flow

```text
Browser (React SPA)
  ├─ Firebase Client SDK ──► Firebase Auth (Google / Email / Anonymous)
  │                      ──► Cloud Firestore (owner/member-scoped security rules)
  │
  └─ authenticatedFetch (Bearer ID token)
         └─► Express API (/api/*)
               ├─ verifyAuthMiddleware (firebase-admin + patched jwks-rsa)
               ├─ Rate limiter + input bounds + untrusted-data delimiters
               ├─ server/app.ts (/api/health, /api/analyze, ...)
               ├─ server/voiceRoutes.ts (/api/voice/*)
               └─ server/round3Routes.ts (/api/projects/:projectId/*)
                     ├─ server/evidenceValidator.ts (deterministic validation)
                     ├─ src/lib/scopeEngine.ts (deterministic diff & formulas)
                     └─ src/lib/dependencyGraph.ts (BFS/DFS blocker & cycle engine)
```

## Firestore Schema (Logical Collections)

Under `projects/{projectId}` (all secured by owner/member checks in `firestore.rules`):

- `requirements/{reqId}` — Extracted & validated requirements with optional `sourceStart`, `sourceEnd`, `origin`, `domainCategory`.
- `clarifications/{clarificationId}` — Open questions tied to ambiguous/missing requirements.
- `scenarios/{scenarioId}` — IntentTwin blind stakeholder scenarios (sealed responses until both submit).
- `scope_comparisons/{comparisonId}` — Draft and approved Round 3 scope comparisons.
- `project_versions/{versionId}` — **Immutable** version snapshots (`allow update: if false`).
- `acceptance_criteria/{criterionId}` — Given–When–Then acceptance criteria linked by `reqId`.
- `test_cases/{testId}` — Traceable test cases linked by `reqId` and optional `criterionId`.
- `dependency_nodes/{nodeId}` & `dependency_edges/{edgeId}` — Persisted graph layout & edges.
- `activity_history/{eventId}` — **Append-only** audit log (`allow update: if false`).

## Dependency Compatibility Patch

`firebase-admin@14.7.0` pulls `jwks-rsa@4.1.0` which synchronously `require()`s ESM-only `jose@6.3.1`, causing `ERR_REQUIRE_ESM` on Vercel Node serverless runtimes. A persistent Bun patch (`patches/jwks-rsa@4.1.0.patch`) replaces those calls with lazy dynamic `import('jose')` and is enforced by:

- `"patchedDependencies"` in `package.json`
- `"installCommand": "bun install"` in `vercel.json`
- `"engines": { "node": "24.x" }` in `package.json`

## Security Boundaries

- All `/api/analyze`, `/api/voice/*` (except `/api/voice/health`), and Round 3 endpoints require a verified Firebase ID token.
- No secrets or API keys are exposed to client bundles.
- All user-supplied text sent to Gemini is bounded in length and wrapped as untrusted data.
- Demo judge sessions use real Firebase Anonymous UIDs so Firestore isolation remains strictly enforced per user.
