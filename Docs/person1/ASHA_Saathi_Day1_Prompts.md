# ASHA Saathi — Day 1 Prompts

## Shared Context Block

```text
PROJECT CONTEXT
I am Person 1 on a 2-person team building ASHA Saathi: a voice-first, mobile-first web prototype that lets an ASHA worker speak a household visit, review and correct what was understood, save a confirmed record, and hear a follow-up reminder.

MY MODULES: everything under frontend/ (React + Vite + Tailwind), browser SpeechRecognition and SpeechSynthesis, all screens.
PERSON 2 OWNS: backend/ (Python, FastAPI, Uvicorn, Pydantic, SQLite), AI extraction, Docker, README. I never edit their files.
SHARED CONTRACTS: the 6 API endpoints and the extraction JSON schema. Do not change these without telling me first.

LOCKED DECISIONS
- Frontend: React + Vite + Tailwind CSS. Build output goes in frontend/dist (FastAPI serves it in Docker on port 3000).
- Backend (dev): FastAPI on http://localhost:8000, CORS allows http://localhost:5173. No Vite proxy.
- All JSON requests and responses use snake_case. No trailing slashes on API routes.
- Backend (Person 2, Python/FastAPI) endpoints: GET /api/health, POST /api/visits/extract, POST /api/visits, GET /api/beneficiaries, GET /api/beneficiaries/{id}/history, GET /api/followups, PATCH /api/followups/{id}, GET /api/briefing. Exact shapes come from backend/API_CONTRACT.md and /openapi.json, not from memory or guesses.
- Backend extraction and validation are authoritative. Always send the ORIGINAL transcript (as spoken/typed, before any client-side harmonizing) to POST /api/visits/extract. Harmonized text is for the UI only.
- Missing values are shown as missing. Never show or read a missing value as zero.
- Corrections are tap-to-edit only. After any correction, the read-back text is regenerated from the corrected values before saving.
- Read-back fields (kept in one config constant): beneficiary name, visit date, measurements with units (BP, weight), next follow-up date.
- No clinical or value warnings. Show only: "Worker confirmation required: AI extraction is an initial draft. Always verify values before saving."
- Duplicate beneficiaries: show matches and ask the worker to pick one or explicitly create a new one. Never merge automatically.
- Data states are draft, confirmed, failed-to-save. A cancelled draft is never saved.
- JavaScript (ES modules + JSX), React 18, Vite, Tailwind. Languages come only from src/config/languages.js.

CONSTRAINTS
- Free tier and open source only. No paid services without my approval.
- Minimal dependencies. Ask before adding any package.
- Keys only in environment files, never committed or logged.
- Must handle speech recognition being unsupported, failing, or offline gracefully (typed transcript fallback, clear message, no fake success).
- Large touch targets, high contrast, labelled icons, mobile-first.
- Do not invent API fields, test results or benchmarks. If unknown, say so and leave a TODO.

OUTPUT FORMAT
Complete files with short comments. After the code, tell me exactly how to run it and how to check it works.
```

## Phase 0: Setup

### Prompt 0.1: frontend project setup

```text
[Paste Shared Context Block]

TASK: Create the frontend project in frontend/ with React, Vite and Tailwind CSS.

INPUTS
- Empty frontend/ folder on branch {{frontend}} of a shared repo.
- Package manager: {{npm_or_other}}

REQUIREMENTS
- Vite + React project (JavaScript unless I say {{TypeScript}}), Tailwind configured and working with a visible test class.
- .gitignore at repo root excluding node_modules, dist, .env, caches (check one exists; do not overwrite Person 2's).
- frontend/.env.example with VITE_API_BASE_URL=http://localhost:8000 and VITE_USE_MOCKS=true (placeholders only).
- Add a viewport meta tag for mobile.
- Build must output to frontend/dist.
- A folder layout: src/api, src/components, src/screens, src/hooks, src/config.

ACCEPTANCE TEST
- npm run dev opens on http://localhost:5173 and shows a Tailwind-styled "ASHA Saathi" heading.
- npm run build creates frontend/dist/index.html.

DO NOT
- Add packages beyond react, react-dom, vite, tailwind and the router if needed. Ask first.
- Touch backend/ or Docker files.
```

### Prompt 0.2: API client and mock layer

```text
[Paste Shared Context Block]

TASK: Build src/api/client.js with one function per endpoint, plus a mock mode controlled by VITE_USE_MOCKS.

INPUTS
- Endpoints and rules from the context block.
- Response shapes: {{CONTRACT_FROM_PERSON_2}}. If not received yet, use the PROPOSED shapes below and mark them clearly in the code as PROPOSED. Fictional data only.

PROPOSED extract response (to confirm tonight):
{ "is_demo_mode": true,
  "fields": {
    "beneficiary_name": {"value": "Sunita Devi", "status": "stated"},
    "visit_type": {"value": "ANC", "status": "stated"},
    "visit_date": {"value": null, "status": "missing"},
    "next_follow_up_date": {"value": "2026-12-05", "status": "stated"}
  },
  "warnings": [] }
Status is one of: stated, uncertain, missing. Other fields (age, measurements, services_given) to be added from Person 2's schema.

REQUIREMENTS
- Every function returns data or throws a typed error with a message the UI can show.
- Mock mode returns fictional sample data for all 6 endpoints, including one beneficiary with 2 past visits and 2 pending follow-ups.
- Real mode calls VITE_API_BASE_URL with fetch, JSON in snake_case, no trailing slashes.
- Network failure must produce a clear "service unavailable" error, never fake data in real mode.
- A single place (src/api/contract.js) documents the shapes with comments, so the contract change is one edit.

ACCEPTANCE TEST
- With VITE_USE_MOCKS=true, call each function from a temporary test page or console and see the sample data.
- With VITE_USE_MOCKS=false and the backend stopped, the UI shows the service-unavailable error.

DO NOT
- Hard-code the backend URL in screens.
- Invent fields beyond the contract or the PROPOSED block.
```

## Phase 1: Foundation

### Prompt 1.1: app shell, routing and demo-mode banner

```text
[Paste Shared Context Block]

TASK: Build the app shell with routing, a persistent "Demo mode" banner, and a hard-coded demo worker profile (no login).

REQUIREMENTS
- Routes: / (dashboard), /record, /confirm, /beneficiary/:id (placeholders for later screens).
- Banner shows demo mode when responses say is_demo_mode or VITE_USE_MOCKS=true. Text must say clearly that data is sample/fictional.
- Bottom or top navigation with large labelled buttons, mobile-first.

ACCEPTANCE TEST
- Navigate every route on a 375px-wide viewport without horizontal scroll; banner visible.

DO NOT
- Add auth, global state libraries, or extra packages without asking.
```

### Prompt 1.2: language selector

```text
[Paste Shared Context Block]

TASK: Add a language selector backed by src/config/languages.js.

INPUTS
- Languages to include: {{LANGUAGES_TESTED_ON_MY_PHONE}} (start with English only if untested). Each entry: label, speech recognition code (e.g. en-IN), speech synthesis code.

REQUIREMENTS
- The config is the single source of languages. Do not list any I haven't confirmed.
- Choice persists for the session; the selected language is passed to speech hooks.
- Show an honest note: "Speech support depends on your device and browser."

ACCEPTANCE TEST
- Switch language; the value is visible in the UI and available to the recording screen.

DO NOT
- Claim support for dialects or mixed-language speech.
```

### Prompt 1.3: dashboard

```text
[Paste Shared Context Block]

TASK: Build the dashboard from the PRD (FR-01): prominent "Record visit" button, today's follow-ups, recent beneficiaries.

INPUTS
- API client from Prompt 0.2 (getFollowups, getBeneficiaries).

REQUIREMENTS
- Loading, empty and error states for each list, with a retry button.
- Follow-ups show beneficiary, reason, due date, status. Do not invent fields.
- A "Read follow-ups aloud" button placeholder (wired in Phase 2).
- Tapping a beneficiary opens /beneficiary/:id.

ACCEPTANCE TEST
- With mocks: sample follow-ups and beneficiaries render. With mocks off and backend down: error state and retry show, no fake data.

DO NOT
- Filter or format data in ways the contract does not define.
```

### Prompt 1.4: speech hooks

```text
[Paste Shared Context Block]

TASK: Create src/hooks/useSpeechRecognition.js and src/hooks/useSpeechSynthesis.js.

REQUIREMENTS
- Recognition: feature-detect the browser API, take a language code, expose start, stop, cancel, status (idle/listening/error/unsupported), transcript, error message.
- If unsupported or failing, expose a clear state so the UI can offer typed transcript entry. Never auto-restart listening without user action.
- Empty or low-confidence result: expose it so the UI can ask the worker to repeat.
- Synthesis: speak(text, langCode), cancel, isSpeaking, and a supported flag; fall back silently to "unsupported" without crashing.
- Add a temporary test page /voice-test with a mic button, transcript box (editable) and a speak button.

ACCEPTANCE TEST
- On my Android phone and desktop Chrome: record a short sentence and see the transcript; press speak and hear it. Note which browsers fail and what the UI shows. I will report results; do not assume they pass.

DO NOT
- Add speech libraries or paid speech services.
- Show recording status ambiguously: the listening state must be obvious.
```


## Check-in: Phase 0

```text
SEND: the PROPOSED mock shapes (src/api/contract.js) and my frontend/.env.example
ASK: Confirm or replace the extraction schema and the 6 endpoint shapes. Confirm statuses (stated / uncertain / missing) and whether the server marks demo mode in responses.
TOGETHER: Both of us run locally: my npm run dev, their uvicorn on 8000. Hit one real endpoint from my page.
DONE WHEN: Contract agreed in writing; frontend can call a real backend route without a CORS error.
```

## Check-in: Phase 1 (Day 1 checkpoint)

```text
SEND: Screenshots or a short screen recording of dashboard, language selector and /voice-test
ASK: Share /openapi.json (or the final response shapes). Confirm what the extract endpoint returns for missing fields and demo mode.
TOGETHER: Run frontend and backend side by side; confirm the dashboard loads real follow-ups from the backend, and push to GitHub branches.
DONE WHEN: Frontend calls the real backend, SQLite is connected on their side, both branches are pushed.
```
