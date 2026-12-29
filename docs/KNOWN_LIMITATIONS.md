# Known Limitations — BriefReady – IntentTwin

1. **Production verification.** After publication of the named database rules, the anonymous Glow Salon demo saved successfully. See the [test report](TESTING_REPORT.md) for the specific flows covered.
2. **Scope changes.** Brief prose remains editable. When a version changes, the brief lists the current scope separately so that manual notes remain intact. A saved dependency map requires regeneration when requirements change. Export any customized map before regenerating.
3. **Boundaries.** Local Chromium tests use Firebase emulators and isolated fixtures. The [production retest](POST_ROUND3.md) used generated speech, a virtual microphone, headless PDF printing and two isolated anonymous sessions. Physical microphones, physical phones and Google OAuth remain unverified. Transactions reject excessive scope or graph writes rather than saving subsets. Current limits include 120 requirements, 60 changes, 30 brief sections and 450 planned graph operations. Atomic edits affecting more than 15 previously executed tests can be refused to respect rules access limits. Firestore document size and transaction limits still apply. Membership queries for linked documents occur before transaction reads, so concurrent new records from other devices may require a fresh review.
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

10. **Deletion safeguards.** Projects with protected version or test history cannot be deleted in the client. Other project deletions use one batch with a 450-write limit. Account deletion is blocked while the user owns projects. Avoid concurrent edits during deletion.
