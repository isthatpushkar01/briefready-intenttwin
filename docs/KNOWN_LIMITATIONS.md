# Known Limitations — BriefReady – IntentTwin

1. **Firebase Console & Rules Deployment Required for Live Round 3 / Demo Persistence:**
   - **Anonymous Sign-In** must be enabled in Firebase Console (`Authentication → Sign-in method → Anonymous`) before clicking **Try BriefReady** / **Open Demo Workspace** works in live production.
   - Updated **`firestore.rules`** (hardened across all 7 Round 3 subcollections and optional requirement evidence metadata, aligned to `origin in ['ai', 'user', 'clarification', 'scope-change']`) must be deployed to Firebase (`ignite-crew-486019`) before authenticated cloud saves on those subcollections succeed.
2. **Round 3 Backend Not Yet Deployed to Live Vercel Production:**
   - Verified during final QA audit: `https://briefready-intenttwin.vercel.app/` serves HTTP 200 on `/`, `/api/health`, and `/api/voice/health`, while `POST /api/projects/test/scope/compare` returns HTTP 404 (`NOT_FOUND`). Push/deploy the updated repository to Vercel to activate Round 3 API endpoints live.
3. **Interactive Browser QA Unavailable in Audit Container:**
   - Playwright / Chromium / Chrome is not installed in the audit container, so interactive DOM workflows (clicks, modals, React Flow drag-and-drop, mobile viewport rendering, microphone/TTS playback, Google Sign-In popup, PDF print preview) require manual verification in a real browser. See `docs/TESTING_REPORT.md` for the full checklist.
4. **ESLint Scope:**
   - `eslint.config.js` targets `firestore.rules` only (`@firebase/eslint-plugin-security-rules`); TypeScript checking across `src/`, `server/`, `api/`, and `tests/` is performed with `tsc --noEmit` (`npm run lint`).
5. **IntentTwin Guided Judge Simulation Is Local Preview Only:**
   - Real multi-stakeholder blind alignment requires two separate authenticated users submitting independently through expiring invite links. The single-user **Judge Simulation** mode runs purely in local UI state and is explicitly labelled as simulated.
6. **AI-Assisted Outputs Require Human Review:**
   - Semantic scope comparisons, generated Given–When–Then criteria, test cases, and dashed-purple AI dependency edges are suggestions grounded in deterministic guardrails — not guaranteed specifications or automated test executions.
7. **Bun Patch Dependency:**
   - Production installs (including Vercel) must continue using `bun install` so `patches/jwks-rsa@4.1.0.patch` is applied to fix `ERR_REQUIRE_ESM` between `firebase-admin@14.7.0`, `jwks-rsa@4.1.0`, and `jose@6.3.1`. Switching back to plain `npm install` without equivalent patching will re-introduce that runtime error.
8. **ElevenLabs Optional & Unconfigured:**
   - Voice playback defaults to Browser Speech Synthesis and transcription defaults to Gemini STT so no mandatory paid service is required.
9. **In-Memory API Rate Limiting:**
   - Per-instance rate-limiting buckets inside `server/round3Routes.ts` reset on serverless cold starts; a distributed store (e.g., Upstash/Redis) would be recommended for high-traffic production scaling.
