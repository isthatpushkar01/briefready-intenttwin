# BriefReady – IntentTwin

**Turn unclear client requests into evidence-backed, versioned, testable project briefs.**

Built by **Team Fusion** for **CodeWarriors India 2026 (Round 3 Final Product)**.

- **Live Production URL:** https://briefready-intenttwin.vercel.app/
- **Repository:** https://github.com/isthatpushkar01/briefready-intenttwin

> **Release history • 30 December 2026.** The [Round 3 baseline](https://github.com/isthatpushkar01/briefready-intenttwin/tree/3dab0651890d051eb9666e89477de36acacea9cd) predates the [post-event updates and verification](docs/POST_ROUND3.md).

---

## Team Fusion

| Member | Role |
| --- | --- |
| Pushkar Vishwakarma | Product Lead |
| Muskan | Frontend Developer |
| Nishu | Backend Developer |
| Nidhi Gupta | AI & NLP Engineer |

---

## What BriefReady Does

Clients often send vague requests (*"modern website, appointment booking, launch quickly, no online payments right now"*). BriefReady converts those requests into a structured, verifiable workflow anchored to the client's exact words:

1. **Evidence-Backed Requirement Analyzer** — Extracts confirmed, unclear, missing, and excluded requirements with verbatim substring quotes, character offsets, deterministic negation handling, deduplication, and contradiction checks. Supports typed text, microphone recording, and audio file upload.
2. **IntentTwin Dual-Perspective Alignment** — Optional blind stakeholder review where clients and developers answer independently behind sealed Firestore rules before conflicts are revealed. Includes a clearly labelled **Guided Judge Simulation** preview for single-user walkthroughs.
3. **Clara Voice Assistant** — Gemini-powered voice transcription, conversation, and narration with Browser Speech Synthesis fallback (ElevenLabs optional).
4. **Round 3 — Scope Intelligence & Version History** — Compare follow-up client messages against approved briefs in *Additional* or *Replacement* mode, flag contradictions (e.g., online deposit reversing excluded payments), partially approve changes, and commit immutable version snapshots with transactional conflict protection.
5. **Round 3 — Acceptance Criteria & Test Cases** — Generate Given–When–Then criteria from confirmed requirements only, create traceable test cases starting at `Not Run`, compute exact coverage/execution/pass-rate formulas (displaying `Not yet available` on zero denominators), and export CSV/print reports.
6. **Round 3 — Requirement Dependency Map & Blockers** — Interactive `@xyflow/react` graph with draggable nodes, zoom/minimap, auto-layout, manual edge creation, unconfirmed AI suggestions (dashed purple), DFS cycle detection, direct/indirect/possible blocker separation, and an accessible mobile list view.

---

## Instant Judge Walkthrough

1. Open the app and click **Try BriefReady** (or **Open Demo Workspace**).
   - Uses Firebase Anonymous Authentication so each judge receives an **isolated temporary workspace** backed by real owner-scoped Firestore rules and real Gemini AI endpoints.
   - Use **Start New Demo** in the top banner to reset, or **Upgrade with Google** to link the demo workspace to a permanent Google account.
   - *Note:* Live anonymous demo sessions require **Anonymous Sign-In** to be enabled in Firebase Console (`Authentication → Sign-in method → Anonymous`).
2. In **New Project**, select the **Appointment Booking** sample (*Glow Salon Booking Website*) and click **Analyze Request**.
3. Inspect verbatim quotes, character offsets, exclusions (`online payments`), and open decisions in **Analysis & Evidence**.
4. Open **IntentTwin** and toggle **Judge Simulation** to preview client vs. developer conflict detection locally (clearly labelled as simulated).
5. Open **Scope Intelligence**, compare a follow-up request such as *"Keep the existing gallery and add a booking deposit using online payment"*, and inspect the detected conflict.
6. Open **Acceptance & Tests**, generate Given–When–Then criteria and test cases (starting at `Not Run`), update statuses, and verify live metrics.
7. Open **Dependency Map**, click **Generate Map**, inspect direct/indirect blockers and cycles, and switch between Canvas and List views.

---

## Local Development Setup

### Prerequisites
- Node.js **24.x** (matching `package.json` `engines.node`)
- [Bun](https://bun.sh/) (required to apply `patches/jwks-rsa@4.1.0.patch` via `bun install`)

### Install & Run

Clone [the repository](https://github.com/isthatpushkar01/briefready-intenttwin) and enter its root directory. Use a fresh checkout for the commands below. Keep an existing private .env intact. For your own Firebase project, supply matching client and server project/database IDs in .env.example’s documented variables, enable Anonymous Authentication and publish firestore.rules to the same database. The bundled web defaults point to the team project. Use the emulator instructions in [the test report](docs/TESTING_REPORT.md) for isolated testing. Never put GEMINI_API_KEY in a VITE_ variable.

```bash
git clone https://github.com/isthatpushkar01/briefready-intenttwin.git
cd briefready-intenttwin
bun install --frozen-lockfile
cp .env.example .env
# Populate Firebase web values and server-side GEMINI_API_KEY
npm run dev
# Open http://localhost:3000
```

### Verification Commands
```bash
# Firestore security rules lint
npx --no-install eslint firestore.rules

# Type check (TypeScript)
npm run lint

# Production build (Vite -> dist/)
npm run build

# Unit & QA regression tests (Node built-in test runner)
npm test
```

> **QA Status:** See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for the latest release audit results (including live Vercel deployment status and manual browser checks). Check anonymous entry, draft persistence, and generation in a private session after each release. The app deployment and named Firestore database rules require separate verification.

---

## Key Architecture & Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Features Overview](docs/FEATURES.md)
- [Round 3 Improvements](docs/ROUND3_IMPROVEMENTS.md)
- [Testing Report](docs/TESTING_REPORT.md)
- [Deployment Guide (Vercel)](docs/DEPLOYMENT.md)
- [API Reference](docs/API_REFERENCE.md)
- [Roadmap](docs/ROADMAP.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)

---

## AI Disclosure & Third-Party Credits

- **Gemini API (`@google/genai`)** powers server-side requirement extraction, scope semantic diffing, acceptance criteria & test case generation, optional dependency edge suggestions, and Clara voice transcription/conversation. All AI outputs pass through deterministic validation (`server/evidenceValidator.ts`, `src/lib/scopeEngine.ts`, `src/lib/dependencyGraph.ts`) and require human review before approval.
- **No fabricated AI metrics or mock results:** Missing requirements never receive fabricated quotes, generated tests start as `Not Run`, unconfirmed AI dependency edges are visually separated in dashed purple, and zero-denominator metrics display `"Not yet available"`.
- **Key libraries:** React 19, Vite, Tailwind CSS, Framer Motion, `@xyflow/react`, Recharts, Lucide Icons, Firebase (Auth + Firestore + Admin SDK), Express.
