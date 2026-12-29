# Deployment Guide — Vercel Hobby Plan & Firebase

BriefReady – IntentTwin preserves its verified single-domain Vercel deployment architecture.

## Required Vercel Settings

- **Framework Preset:** Vite (or configured via `vercel.json`)
- **Node.js Version:** `24.x` (`"engines": { "node": "24.x" }` in `package.json`)
- **Install Command:** `bun install` (required to apply `patches/jwks-rsa@4.1.0.patch`)
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Function Config:** `api/index.ts` includes `firebase-applet-config.json` via `vercel.json`.

## Environment Variables (Vercel Project Settings)

Configure in Vercel → Settings → Environment Variables (never commit secrets to Git):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server only | Gemini AI extraction, Round 3 generation, Clara voice |
| `APP_URL` | Server | Deployed origin (`https://briefready-intenttwin.vercel.app`) |
| `FIREBASE_PROJECT_ID` | Server | Firebase project ID (`ignite-crew-486019`) |
| `FIRESTORE_DATABASE_ID` | Server | Named Firestore DB (`ai-studio-2d300dd6-bdc9-442b-98a6-ac8ed1900bb9`) |
| `VITE_FIREBASE_*` | Client build | Web app Firebase config values (see `.env.example`) |
| `ELEVENLABS_API_KEY` | Optional | Not required; Browser TTS + Gemini STT work by default |

## Manual Firebase Console Steps for Round 3

1. **Enable Anonymous Authentication** (for **Try BriefReady** / **Open Demo Workspace**):
   - Open Firebase Console → Project `ignite-crew-486019` → **Authentication** → **Sign-in method** → enable **Anonymous** and save.
2. **Deploy Updated `firestore.rules`**:
   - Round 3 adds owner/member-scoped rules for `scope_comparisons`, `project_versions` (immutable), `acceptance_criteria`, `test_cases`, `dependency_nodes`, `dependency_edges`, and `activity_history` (append-only).
   - Select database `ai-studio-2d300dd6-bdc9-442b-98a6-ac8ed1900bb9` in project `ignite-crew-486019`. Save a copy of the current rules, compare the diff, then publish the reviewed firestore.rules in this database’s Rules tab. Preserve any intervening console-only changes. Do not deploy to (default) or unrelated databases. The rules include test execution history.
   - Deploying Git changes on Vercel does not publish Firebase rules. Verify that the production deployment uses the intended commit, Bun patch and Node 24. Use a fresh build if cached dependencies are stale. Keep Firebase project and database IDs identical across the browser and API.
3. **Do NOT reset the database** — existing projects and user records remain intact and backward-compatible.

## Post-Deploy Verification

1. `GET https://briefready-intenttwin.vercel.app/api/health` → expect HTTP 200 and `"ok": true`.
2. `GET https://briefready-intenttwin.vercel.app/api/voice/health` → expect HTTP 200 with `geminiConfigured: true` and `ttsDefaultProvider: "browser"`.
3. Click **Try BriefReady** on the landing page to verify Anonymous Demo session creation.
4. Analyze the **Appointment Booking** sample (*Glow Salon*) and run Scope Intelligence, Acceptance & Tests, and Dependency Map.

5. Recheck unauthenticated POSTs to /api/projects/test/{scope/compare,acceptance/generate,tests/generate,dependencies/generate}. All four returned 401 during the audit. Use a new browser session and an isolated project to verify actual signed-in requests, persistence and exports. Never send tokens or credentials in screenshots.
