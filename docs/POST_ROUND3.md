# Post-event verification • 30 December 2026

This review separates the public baseline at **3dab065** from changes on the post-event branch. The branch does not establish what the organizers received. The competition window ended on 29 December at 11:59 pm IST.

## Round 2 commitments and evidence

The team supplied these three names for comparison. The [production test record](TESTING_REPORT.md) covers the original demo run at 5dbe5b2. A second run at 3dab065 checked updated scope and exports.

| Commitment | Implementation in the baseline | What a reviewer can verify |
| --- | --- | --- |
| Scope Change Intelligence | Gemini semantic comparison, a deterministic diff and versioned Firestore transactions | Compare the booking example with “Add an FAQ page and collect an online deposit.” Accept the FAQ, reject the deposit and approve. Refresh and check versions, the new FAQ and the payment exclusion. |
| Acceptance Criteria Generator | Gemini structured JSON, TypeScript and editable Given–When–Then records | Generate criteria from confirmed requirements. Review one and generate test cases. A proposed case starts at Not Run. |
| Dependency Mapping | React Flow, graph traversal, cycle detection and optional Gemini edge suggestions | Generate the map. Inspect a blocker, compare the list and canvas, then reopen. Possible links are separate from confirmed blockers. |

A fresh anonymous session can start with **Try BriefReady → Appointment booking → Analyze Request**. No shared password is required. Use synthetic data in a demo workspace.

## Production observations

The second session retained the approved FAQ and excluded payments after reload. Clipboard and TXT matched. Both decisions were visible in printed PDF text. Two live navigation defects were reproduced. The public IntentTwin link changed the route to login. Selecting a brief outline entry changed the route to the landing page. Commit 25b44a3 addressed both issues and was subsequently deployed.

## Branch changes and local checks

- Landing links now scroll to previews without entering protected routes. The sign-in screen shows the password-free demo before account sign-in. The editor outline moves keyboard focus without replacing the route.
- Auth screens and workspace-only controls load on demand. On the same local build toolchain, entry JavaScript decreased from 1,222.49 to 1,170.17 kB, or 367.21 to 355.98 kB gzipped. The main chunk remains large. These are file sizes, not page speed measurements.
- Generated rows use a single Firestore transaction per response with stable IDs, a scope version check and a read for each candidate. This uses additional reads to avoid partial saves or overwriting existing results. Equivalent wording can still produce distinct proposals. Unknown test references no longer default to the first requirement.
- TypeScript, Vite build, Firestore rules lint and 26 unit tests passed. The isolated emulator suite observed 6 expected allows and 17 expected denials. Browser coverage included 390 px and desktop preview links, interrupted demo auth, double click, concurrent approval, restore, invite isolation, review resets, graph persistence, keyboard navigation and exports. A synthetic invalid batch and a stale version both left the dataset unchanged. Concurrent proposals produced 30 distinct test cases, all Not Run. A separate 40-criterion batch succeeded.
- See [test instructions](TESTING_REPORT.md). Emulator fixtures did not invoke live Gemini. Production retest results follow below.

## Production rollout and retest on 30 December

The public site served the post-event build at 25b44a3. These tests used synthetic project data, real deployed services and Chromium. Output counts vary by generation.

| Check | Evidence |
| --- | --- |
| Entry | The public IntentTwin link scrolled to its preview at 1366 and 390 px. The login page offered password-free access. Try BriefReady opened an isolated workspace. |
| Analyzer and acceptance | Analysis returned 12 items. Six generated criteria and 12 test cases survived refresh. The progress panel reported zero executed, zero passed and zero failed. |
| Brief | The outline focused the last of eight sections without leaving the editor. Downloaded TXT and clipboard text matched. |
| Voice | Both WAV upload and browser recording returned HTTP 200 from the deployed transcription API. The source was a synthetic spoken salon request routed through a virtual microphone. Both transcripts preserved time selection and the payment exclusion. |
| IntentTwin | The owner submitted a developer choice. A second authenticated anonymous browser session accepted the client link, saw the developer status as sealed, then submitted a different choice. Both sessions displayed a conflict. The owner also saw it after refresh. |
| Dependencies and scope | The generated map showed 13 nodes. The list displayed blockers. Semantic comparison classified an FAQ as an addition and a deposit as a conflict with excluded payments. The reviewer accepted the FAQ and rejected the deposit. Version 2 included the FAQ, clipboard and TXT matched, and the earlier map displayed a stale-data warning. |

One invite appeared twice in the owner's list while creation overlapped the initial fetch. Both buttons copied the same link. Refresh showed one accepted row. The follow-up fix waits for invitation loading, ignores outdated requests, keeps one row per token and offers manual copy or retry on failure. No database migration is needed.

Remaining checks include Google sign-in, independent human usability testing and real phones with hardware microphone input. No physical-device or general AI accuracy claim is made.
