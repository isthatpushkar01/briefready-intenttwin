# BriefReady release audit · 29 December 2026

For the later production rollout and retest on 30 December, see [Post-event verification](POST_ROUND3.md).

## Production retest after rules publication

On 29 December 2026 a fresh anonymous Chromium session on the Vercel production URL completed the Glow Salon journey using the named Firestore database. These observations cover app commit `5dbe5b2`. Output counts are from one example and can vary by generation.

| Journey | Observed result |
| --- | --- |
| Demo and analysis | Signed in without a password. Draft and analysis saved to cloud. All 11 requirement titles returned after refresh. |
| Evidence | Six confirmed, two unclear, two missing, one excluded. All nine nonempty quotes and their offsets matched the original. Online payments remained excluded. |
| Acceptance | Six proposed criteria. Edited one demo criterion and marked it approved. The revised title persisted. |
| Tests | Sixteen generated cases, all initially Not Run. No generated case was reported as executed. |
| Dependencies | Twelve saved nodes, five blocked requirements and two missing prerequisites. The map reopened with twelve nodes. |
| Scope | Gemini detected an online deposit conflict. Saved a draft, accepted the FAQ page and rejected the deposit. History retained v1 and v2 after reload. The active list had the FAQ and preserved the payment exclusion. |
| IntentTwin | Two different choices in Judge Simulation produced a simulated conflict. Two real participants were tested separately on emulators. |
| Export | Clipboard and TXT were identical and preserved the exclusion. They omitted the approved FAQ in the original build. This revision includes the active scope in the brief and exports, and warns when a saved map differs from current requirements. |

## Live observations before this release

At https://briefready-intenttwin.vercel.app both GET /api/health and GET /api/voice/health returned HTTP 200. Each unauthenticated POST below returned HTTP 401 with an empty JSON object as the request body.

- /api/projects/test/scope/compare
- /api/projects/test/acceptance/generate
- /api/projects/test/tests/generate
- /api/projects/test/dependencies/generate

These checks confirm routing and authentication enforcement only. A fresh production Chromium visit signed in anonymously and logged a denied profile create. An earlier demo retry reached the analyzer, where saving the salon project failed with FIRESTORE_WRITE_DENIED. The supplied console rules exclude currentVersion and isDemo from the project allowlist and omit Round 3 subcollection permissions. Concurrent create attempts could also violate immutable profile timestamps. No production rules or Vercel changes were made during this audit.

## Local commands

| Check | Result |
| --- | --- |
| bun install --frozen-lockfile | Passed, 508 existing installations checked |
| npm run lint | TypeScript passed |
| npm run build | Vite passed with non-blocking bundle size and directive warnings |
| npm test | 23 passed, 0 failed, including 10 release regression tests |
| npx --no-install eslint firestore.rules | Passed |
| node tests/security/firestore.mjs | Firestore emulator passed 6 allowed and 17 denied cases |

## Browser and Firestore tests

Playwright ran Chromium against a local app with Firebase Auth and Firestore emulators. The test exercises both UI actions and direct calls to application repositories. Fixed test inputs are confined to the emulator. No fake AI endpoint is used.

| Journey | Evidence |
| --- | --- |
| Demo | Interrupted auth showed a persistent retry message. Retrying and delayed double-click entry reached the analyzer. |
| Salon | Empty input was rejected. The sample populated the form. A real submit saved a local emulator draft, then reached the authenticated API and returned 503 GEMINI_CONFIGURATION_ERROR because the local secret was absent. The draft and retry control remained visible. |
| Versions | Two concurrent approvals against the same base produced one winner. The deletion guard refused to erase a versioned project and all four requirements remained. v1 was retained, v2 included the addition and restoration created v3. The losing request can log an expected conflict. |
| Acceptance | The UI edited a previously approved criterion. Repository reads verified reapproval was required and the linked executed test retained its actual result with Needs Review. A fresh read verified the revised test step, Passed status and reapproved criterion. |
| Dependency decisions | Saved graph counts round-tripped. Blank input was rejected. An explicit answer was previewed and confirmed. Reload preserved the answer, original request, brief and graph. |
| IntentTwin | Conflicting choices in Judge Simulation were separate from a real sealed developer response. A second isolated emulator user accepted an invite, could not see that answer before responding, and saw both answers after submitting. |
| Brief | Editing a section persisted after reload. Clipboard and downloaded text contained the edit. |
| Scope | The built-in deterministic comparison ran without a Gemini key. Save Draft, Accept, and Confirm created v4. |

## Reproduce locally

1. Use Node 24, Bun and the README install steps. For isolated testing use a disposable checkout without production secrets. Install the Firebase CLI, Java 21, Python Playwright and Chromium. Run `python -m playwright install chromium` if needed.
2. Run `firebase emulators:start --config firebase.emulators.json --project demo-briefready --only auth,firestore` from the repo root. Verify that the checked-in firestore.rules file loads.
3. In a second terminal run the following command. Open only the loopback address 127.0.0.1. Leave GEMINI_API_KEY unset for this deterministic test.

```bash
VITE_FIREBASE_PROJECT_ID=demo-briefready FIREBASE_PROJECT_ID=demo-briefready \
VITE_FIREBASE_DATABASE_ID='(default)' FIRESTORE_DATABASE_ID='(default)' \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node --import tsx server.ts
```

4. Run `node tests/security/firestore.mjs` and then `python tests/browser/emulator.py`. Set CHROMIUM_PATH if using a local Chromium binary. The audit launched the Auth CLI and Firestore emulator JAR separately on the same ports. The combined CLI launcher is provided for convenience.

## Still required after deployment

Recheck current-scope output and the saved map warning on the new deployment. Test device microphone capture, playback, transcription, Google OAuth, PDF output and an independent two-user collaboration session on production. AI calls and Firestore operations can take time, especially on a slow connection.

## Changed files

- README.md
- docs/DEPLOYMENT.md
- docs/KNOWN_LIMITATIONS.md
- docs/ROUND3_IMPROVEMENTS.md
- docs/TESTING_REPORT.md
- firebase.emulators.json
- firestore.rules
- package.json
- server/round3Routes.ts
- src/components/ReviewDialog.tsx
- src/context/AppContext.tsx
- src/lib/dependencyGraph.ts
- src/lib/firebase.ts
- src/lib/firestoreRepo.ts
- src/lib/releaseChecks.ts
- src/lib/round3Repo.ts
- src/screens/AcceptanceTestingScreen.tsx
- src/screens/DependencyMapScreen.tsx
- src/screens/EditableBriefScreen.tsx
- src/screens/IntentTwinScreen.tsx
- src/screens/LandingScreen.tsx
- src/screens/LoginScreen.tsx
- src/screens/ScopeIntelligenceScreen.tsx
- src/screens/SignUpScreen.tsx
- src/screens/SettingsScreen.tsx
- src/types.ts
- tests/security/firestore.mjs
- tests/browser/emulator.py
- tests/release.test.ts
