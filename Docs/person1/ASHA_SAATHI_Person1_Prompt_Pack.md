# ASHA Saathi: Person 1 Prompt Pack (Phases 0 to 4)

Prepared 28 November 2026 for Person 1 (frontend and UX). Coding assistant: Antigravity CLI. Stack: JavaScript (ES modules + JSX), React 18, Vite, Tailwind; backend by Person 2 (Python, FastAPI, SQLite).

**Status: Drafted. Nothing in this file has been run or tested.** Placeholders written as `{{LIKE_THIS}}` must be filled with real values from you or Person 2. They are never to be invented.

## How to use this file

1. Paste the **Shared Context Block** (section 3) at the top of every prompt.
2. Run prompts in order within a phase. Skip any you have already completed (Phases 0 and 1 are Day 1 work).
3. After each phase, send the **check-in** to Person 2 and run the acceptance tests yourself. Report real results back to Claude; do not assume a test passed.
4. Prompts marked **(new)** were not in the original action plan. The note says why.

## 1. Schedule mapping

| Day | Phases | Goal |
|---|---|---|
| 28 Nov (Day 1) | 0, 1 | Both sides run locally and talk to each other |
| 29 Nov (Day 2) | 2, 3 | Full workflow end to end, integrated and resilient. **Feature freeze in the evening.** |
| 30 Nov (Day 3) | 4 | Docker test, README, demo, deck, submission by **11:59 PM** |

Phase 5 (stretch) is only allowed if Phase 4 is complete. Candidates: supervisor analytics, extra languages. Each needs a justification of value and cost before starting.

## 2. Open items to settle with Person 2

These stay open until Person 2 confirms them. Prompt 2.0 checks the real backend rather than guessing.

- Status metadata key name (`field_status` vs `field_statuses`), and the exact shape of `extracted_data` (nested vs flat).
- Follow-ups on save: a `followups` array of `{due_date, reason}` (Person 2's message) vs a standalone `next_follow_up_date`.
- Beneficiary search parameter (`name` vs `q`), and whether `POST /api/visits` creates the beneficiary or needs a `beneficiary_id`.
- Whether a duplicate-warning flag will exist (assume not; show matches only).
- Who regenerates `confirmation_text` after a correction (client or server).
- The planned server-side clarification safeguard, which may change the contract.
- Extraction triage items: relative dates (such as "agle mahine 5 tareekh"), missing visit type handling, Devanagari names not matching Latin records, and which mode (deterministic or LLM) produced the check results.
- Whether FastAPI returns `index.html` for unknown non-API paths (decides browser routing vs hash routing).
- Read-back field list: your decision is name, visit date, measurements, next follow-up date; Person 2 also lists pregnancy duration, services and follow-up reason.

## 3. Shared Context Block

```text
PROJECT CONTEXT
I am Person 1 on a 2-person team building ASHA Saathi: a voice-first, mobile-first web prototype that lets an ASHA worker speak a household visit, review and correct what was understood, save a confirmed record, and hear a follow-up reminder.

MY MODULES: everything under frontend/ (React + Vite + Tailwind), browser SpeechRecognition and SpeechSynthesis, all screens.
PERSON 2 OWNS: backend/ (Python, FastAPI, Uvicorn, Pydantic, SQLite), AI extraction, Docker, main README. I never edit their files.
SHARED CONTRACTS: the API endpoints and the extraction JSON schema. Do not change these without telling me first.

LOCKED DECISIONS
- Frontend: JavaScript (ES modules + JSX), React 18, Vite, Tailwind CSS. Build output goes in frontend/dist (FastAPI serves it in Docker on port 3000).
- Backend (dev): FastAPI on http://localhost:8000, CORS allows http://localhost:5173. No Vite proxy. In production the API is on the same origin (relative URLs).
- All JSON requests and responses use snake_case. No trailing slashes on API routes.
- Backend endpoints: GET /api/health, POST /api/visits/extract, POST /api/visits, GET /api/beneficiaries, GET /api/beneficiaries/{id}/history, GET /api/followups, PATCH /api/followups/{id}, GET /api/briefing. Exact shapes come from backend/API_CONTRACT.md and /openapi.json, not from memory or guesses.
- Workflow: speak -> transcribe -> extract -> confirm/correct -> save -> follow-up. Nothing is saved as confirmed until the worker explicitly approves.
- Backend extraction and validation are authoritative. Always send the ORIGINAL transcript (as spoken or typed, before any client-side harmonizing) to POST /api/visits/extract. Harmonized text is for the UI only. Do not add more parsing logic on the frontend.
- The app must never diagnose, prescribe, or invent values. Missing values are shown as missing ("Not stated"), never as zero and never silently defaulted (this includes visit type).
- Corrections are tap-to-edit only. After any correction, the read-back text is regenerated from the corrected values before saving.
- Read-back fields (kept in one config constant READBACK_FIELDS): beneficiary name, visit date, measurements with units (BP, weight), next follow-up date.
- No clinical or value warnings. Show only: "Worker confirmation required: AI extraction is an initial draft. Always verify values before saving."
- Duplicate beneficiaries: show matches and ask the worker to pick one or explicitly create a new one. Never merge automatically.
- Data states are draft, confirmed, failed-to-save. A cancelled or deleted draft is never saved.
- Voice is primary, but never rely on audio alone: always show a visible transcript and editable fields.
- Mixed-language speech is a known limit. hi-en and kn-en are labelled "typed or preset input". Never claim recognition of mixed speech or support for all Indian languages or dialects.
- Demo uses fictional data only. The app must work without any API key and clearly label demo mode.
- Languages come only from src/config/languages.js.
- Feature freeze is the evening of 29 November. After that: bug fixes only.
- Evidence display is additive and optional: if the backend returns no evidence for a field, the screen looks exactly as before. No confidence scores. Evidence text is displayed only, never logged and never included in error messages.
- The audio level meter shows microphone activity only. It is not speech recognition and must be labelled that way.
- Authentication, offline sync, PostgreSQL and dedicated speech services are out of scope until after submission. Never imply the app supports them or is ready for real patient data.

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

---

## 4. Phase 0: Setup (together with Person 2)

**Goal:** Frontend project runs, the API client and mocks exist, repo is clean.
**Definition of done:** `npm run dev` shows a styled page; `npm run build` produces `frontend/dist/index.html`; mock mode returns sample data for every endpoint.
**Hand-off checkpoint:** Both sides run locally and one real endpoint is called from your page without a CORS error.
**Fallback:** Stay on mocks until the backend is reachable.

### Prompt 0.1: frontend project setup

```text
[Paste Shared Context Block]

TASK: Create the frontend project in frontend/ with React, Vite and Tailwind CSS.

INPUTS
- Empty frontend/ folder on branch frontend of the shared repo.
- Package manager: {{npm_or_other}}

REQUIREMENTS
- Vite + React project (JavaScript), Tailwind configured and working with a visible test class.
- .gitignore at repo root excluding node_modules, dist, .env, caches (if one exists already, extend it; do not overwrite Person 2's).
- frontend/.env.example with VITE_API_BASE_URL=http://localhost:8000 and VITE_USE_MOCKS=true (placeholders only).
- Mobile viewport meta tag. Build output goes to frontend/dist.
- Folder layout: src/api, src/components, src/screens, src/hooks, src/config.

ACCEPTANCE TEST
- npm run dev opens on http://localhost:5173 and shows a Tailwind-styled "ASHA Saathi" heading.
- npm run build creates frontend/dist/index.html.

DO NOT
- Add packages beyond react, react-dom, vite, tailwind and a router. Ask first.
- Touch backend/ or Docker files.
```

### Prompt 0.2 (new): API client and mock layer
Needed because every screen should call one client, so switching from mocks to the real backend is one setting.

```text
[Paste Shared Context Block]

TASK: Build src/api/client.js with one function per endpoint, plus a mock mode controlled by VITE_USE_MOCKS.

INPUTS
- Endpoints and rules from the context block.
- Response shapes: {{CONTRACT_FROM_PERSON_2}}. If not received yet, use shapes marked PROPOSED in the code, and replace them in Prompt 2.0. Fictional data only.

REQUIREMENTS
- Every function returns data or throws a typed error with a message the UI can show.
- Mock mode returns fictional sample data for all endpoints, including one beneficiary with 2 past visits and 2 pending follow-ups.
- Real mode calls the base URL with fetch, JSON in snake_case, no trailing slashes. In production builds the base URL is relative (empty string).
- A network failure produces a clear "service unavailable" error, never fake data in real mode.
- src/api/contract.js documents the shapes in one place, so a contract change is one edit.

ACCEPTANCE TEST
- Mock mode: each function returns sample data from a temporary test page.
- Real mode with the backend stopped: the UI shows the service-unavailable error.

DO NOT
- Hard-code the backend URL in screens.
- Invent fields beyond the contract or the PROPOSED markers.
```

### Check-in: Phase 0

```text
CHECK-IN: Phase 0
SEND: src/api/contract.js and frontend/.env.example
ASK: Confirm or replace the extraction schema and endpoint shapes. Confirm status naming and whether responses mark demo mode.
TOGETHER: Both run locally (my npm run dev, their uvicorn on 8000). Call one real endpoint from my page.
DONE WHEN: The contract is agreed in writing and the frontend calls a real backend route without a CORS error.
```

---

## 5. Phase 1: Foundation

**Goal:** Navigation, dashboard, language choice and reusable voice hooks work on mocks.
**Definition of done:** Prompts 1.1 to 1.4 pass; the Day 1 checkpoint (frontend calls the backend) is met.
**Hand-off checkpoint:** Dashboard loads real follow-ups from the backend; both branches pushed.
**Fallback:** Stay on mocks and show it in the demo-mode banner.

### Prompt 1.1: app shell, routing and demo banner

```text
[Paste Shared Context Block]

TASK: Build the app shell with routing, a persistent demo-mode banner, and a hard-coded demo worker profile (no login).

REQUIREMENTS
- Routes: / (dashboard), /record, /confirm, /beneficiary/:id (placeholders for later screens).
- The banner shows demo mode when responses say is_demo_mode or VITE_USE_MOCKS=true, and says the data is sample/fictional.
- Large, labelled navigation, mobile-first.

ACCEPTANCE TEST
- Every route works at 375px width without horizontal scroll, with the banner visible.

DO NOT
- Add auth, global state libraries, or extra packages without asking.
```

### Prompt 1.2: language selector

```text
[Paste Shared Context Block]

TASK: Add a language selector backed by src/config/languages.js.

INPUTS
- Languages to include: {{LANGUAGES_TESTED_ON_MY_PHONE}}. Each entry: label, speech recognition code, speech synthesis code, and whether it is native speech or a typed/preset option.

REQUIREMENTS
- The config is the single source of languages. List only what I have confirmed.
- The choice persists for the session and is passed to the speech hooks.
- Show the note: "Speech support depends on your device and browser."
- hi-en and kn-en are labelled "typed or preset input".

ACCEPTANCE TEST
- Switching language updates the UI value and the value the record screen receives.

DO NOT
- Claim support for dialects or mixed-language recognition.
```

### Prompt 1.3: dashboard

```text
[Paste Shared Context Block]

TASK: Build the dashboard (FR-01): prominent "Record visit" button, today's follow-ups, recent beneficiaries.

INPUTS
- API client from Prompt 0.2.

REQUIREMENTS
- Loading, empty and error states for each list, with retry.
- Follow-ups show beneficiary, reason, due date and status. Do not invent fields.
- A "Read follow-ups aloud" button placeholder (wired in Prompt 2.7).
- Tapping a beneficiary opens /beneficiary/:id.

ACCEPTANCE TEST
- Mock mode: lists render. Real mode with the backend stopped: error and retry show, no fake data.

DO NOT
- Reformat data in ways the contract does not define.
```

### Prompt 1.4 (new): speech hooks
Needed because Phase 2 relies on them for transcript and read-back.

```text
[Paste Shared Context Block]

TASK: Create src/hooks/useSpeechRecognition.js and src/hooks/useSpeechSynthesis.js.

REQUIREMENTS
- Recognition: feature-detect the browser API; take a language code; expose start, stop, cancel, status (idle/listening/error/unsupported), transcript, error message. Never auto-restart listening without a user action.
- If unsupported or failing, expose a clear state so the UI can offer typed transcript entry. Expose empty or low-confidence results so the UI can ask the worker to repeat.
- Synthesis: speak(text, langCode), cancel, isSpeaking, supported flag; fail quietly to "unsupported" without crashing.
- Add a temporary /voice-test page with a mic button, an editable transcript box and a speak button.

ACCEPTANCE TEST
- On my Android phone and desktop Chrome: record a sentence and see the transcript; press speak and hear it. I report which browsers fail and what the UI shows.

DO NOT
- Add speech libraries or paid speech services.
- Make the listening state ambiguous.
```

### Check-in: Phase 1 (Day 1 checkpoint)

```text
CHECK-IN: Phase 1
SEND: Screenshots or a short screen recording of dashboard, language selector and /voice-test
ASK: /openapi.json or final response shapes. Confirm what extract returns for missing fields and demo mode.
TOGETHER: Run frontend and backend side by side; confirm the dashboard loads real follow-ups; push both branches.
DONE WHEN: Frontend calls the real backend, SQLite is connected on their side, both branches are pushed.
```

---

## 6. Phase 2: Core

**Goal:** The full workflow works end to end: speak or type, transcript, extract, read back, correct, save, history, follow-up spoken.
**Person 2's tasks:** finish field-status naming, plan the server-side clarification safeguard, export the OpenAPI schema, keep the keyless fallback working.
**Definition of done:** Prompts 2.0 to 2.10 pass; the required Day 2 demo runs once on mocks and once against the real backend.
**Hand-off checkpoint:** Run the full demo side by side with Person 2; both open pull requests into main and review each other's the same day.
**Fallback:** If the real backend misbehaves, run the demo in mock mode, clearly labelled, and log mismatches for the sync.

### Prompt 2.0 (new): contract sync
Every later prompt depends on exact backend field names.

```text
[Paste Shared Context Block]

TASK: Update src/api/contract.js and the mocks to match the real backend contract.

INPUTS
- backend/API_CONTRACT.md: run `git fetch origin` then `git show origin/backend:backend/API_CONTRACT.md` and paste the output: {{API_CONTRACT_TEXT}}
- OpenAPI: with the backend running, `curl http://localhost:8000/openapi.json` and paste it or save it as frontend/src/api/openapi.snapshot.json: {{OPENAPI_JSON}}
- Open questions for Person 2 (do not guess): status key name, duplicate flag, search param, confirmation_text ownership.

REQUIREMENTS
- Rewrite the documented shapes to the real ones: extract response (extracted_data, missing_fields, clarification_questions, needs_clarification, confirmation_text, mode, is_demo_mode, field status metadata), save request, history, follow-ups, briefing, health.
- Update the mock data to match exactly. Mock mode stays clearly labelled.
- List every place the contract and my earlier assumptions differ, and every field you were unsure about.
- Put status-key names and the search-param name in constants so a rename is one edit.

ACCEPTANCE TEST
- Real mode: call each endpoint from a test page and compare the response keys to contract.js; report mismatches.
- Mock mode and real mode return the same keys.

DO NOT
- Invent fields that are not in the contract or the OpenAPI file. Mark unknowns TODO.
- Edit anything under backend/.
```

### Prompt 2.1: record screen

```text
[Paste Shared Context Block]

TASK: Build the /record screen using the existing useSpeechRecognition and useSpeechSynthesis hooks.

INPUTS
- Hook outputs: start, stop, cancel, clearTranscript, setTranscript, harmonize, transcript, interimTranscript, confidence, isLowConfidence, status, isListening, isSupported, errorMessage, audioLevel, isBraveBrowser, activeEngine; and speak, cancel, isSpeaking, isSupported, voices.
- Selected language from src/config/languages.js.

REQUIREMENTS
- Large mic button with an obvious listening state, stop and cancel controls, and an audio level indicator.
- An always-visible, editable transcript textarea. Typing and pasting work when speech is unsupported or fails.
- Keep the existing messages for unsupported browser, network block and low confidence.
- Keep the ORIGINAL transcript (as spoken or typed) separate from any harmonized text. Only the original goes to the backend. Inspect harmonize() and tell me exactly what it changes.
- hi-en and kn-en: label as "typed or preset input"; never present as recognised speech.
- Notice near the mic: "Voice may be processed by your browser's speech service. Use fictional data only in the demo."
- Continue is disabled until the transcript is not empty.

ACCEPTANCE TEST
- Chrome: speak a short sentence, see the transcript, edit it, continue.
- Speech unsupported (or Brave): the typed path works with the right message.
- Cancel clears the draft and never calls the API.

DO NOT
- Auto-restart listening, add speech packages, or send the harmonized text as the transcript.
```

### Prompt 2.2: extraction call and preview

```text
[Paste Shared Context Block]

TASK: Call POST /api/visits/extract and render the structured draft.

INPUTS
- Request shape: {{EXTRACT_REQUEST_SHAPE}} (language values the backend accepts: {{LANGUAGE_VALUES_BACKEND_ACCEPTS}})
- Response shape: {{EXTRACT_RESPONSE_SHAPE}} from contract.js

REQUIREMENTS
- Loading, error and retry states. Service failure shows a clear message and offers editing the transcript or the sample flow. Never fake a result.
- Render each field with a status badge (stated, uncertain, missing) from the backend's status metadata. Missing fields show "Not stated", never 0, a guess or a default (visit type included).
- Show warnings, needs_clarification and clarification_questions. Keep this logic in one place (src/features/clarification) because Person 2 plans a server-side change.
- Show the demo-mode label when is_demo_mode or mode says demo.
- Uncertain fields must be reviewed before the confirm step is enabled.
- Show: "Worker confirmation required: AI extraction is an initial draft. Always verify values before saving."

ACCEPTANCE TEST
- Mock mode: a sample transcript shows a preview with at least one missing and one uncertain field.
- Real mode with the backend stopped: error and retry appear, no data shown.
- A real ambiguous example ("BP was 130") shows the clarification and blocks confirm until corrected.

DO NOT
- Reformat or infer values the backend did not return.
- Show any clinical or value warning.
```

### Prompt 2.3: tap-to-edit correction

```text
[Paste Shared Context Block]

TASK: Let the worker correct any extracted field by tapping it.

REQUIREMENTS
- Tapping a field or its pencil icon edits it in place, with save and cancel, using suitable input types for dates and text.
- Edited fields are marked "corrected by worker". Reviewing an uncertain field clears its uncertain status in UI state only.
- Keep the draft as {extracted, edited_values, reviewed_fields} so the original backend response is never overwritten.
- After each edit, rebuild the read-back text from the corrected values.
- Read-back fields come from one config constant READBACK_FIELDS. Missing values are skipped, never read as zero.

ACCEPTANCE TEST
- Correct one measurement: the field is marked corrected and the read-back text shows the new value.
- Cancelling an edit leaves the old value.

DO NOT
- Add spoken correction or re-recording flows.
```

### Prompt 2.4: beneficiary match and selection

```text
[Paste Shared Context Block]

TASK: Before saving, let the worker pick the correct beneficiary or explicitly create a new one.

INPUTS
- Search call: GET /api/beneficiaries with {{SEARCH_PARAM}}.
- Beneficiary fields from contract.js.

REQUIREMENTS
- Search using the extracted name. Show matches with name, village or ward, and last visit date.
- The worker must select an existing record or tap "Create new beneficiary". If any match exists, show a warning that similar records exist. Never merge or choose automatically.
- Read the name back (TTS plus visible text) and ask the worker to confirm.
- Handle no matches, search failure (retry) and a missing name (the worker must type one).

ACCEPTANCE TEST
- "Sunita" in mock mode returns matches and the worker can select one or create new.
- Real mode with the backend stopped shows an error and retry.

DO NOT
- Assume the backend returns a duplicate flag.
```

### Prompt 2.5: confirm and save

```text
[Paste Shared Context Block]

TASK: Build /confirm: read-back, explicit confirmation, and POST /api/visits.

INPUTS
- Save request shape: {{SAVE_REQUEST_SHAPE}} (beneficiary or beneficiary_id, visit fields, original transcript, confirmed fields, followups with due_date and reason)

REQUIREMENTS
- Show the corrected values and the read-back text. "Read aloud" speaks it with TTS; the text is always visible too.
- Save only after an explicit "Confirm and save" tap. Cancel never saves.
- Build followups only from a confirmed date or instruction, per the contract. Send the original transcript.
- Show draft, saving, confirmed and failed-to-save states. On failure keep the draft in the session, show the message and offer retry. Never claim success on failure.
- On success: success state, then buttons to open beneficiary history and go to the dashboard, which refetches follow-ups.

ACCEPTANCE TEST
- Mock and real mode: confirm a sample visit, see success, then see it in history and the follow-up on the dashboard.
- Stop the backend and try to save: failed-to-save appears and the draft survives a retry.

DO NOT
- Save automatically, or add fields the contract does not list.
```

### Prompt 2.6: history and follow-up screens

```text
[Paste Shared Context Block]

TASK: Build /beneficiary/:id history and a follow-up list with a complete action.

REQUIREMENTS
- History: GET /api/beneficiaries/{id}/history, visits in date order, each with date, type, confirmed fields and confirmation status. Loading, empty and error states.
- Follow-ups: beneficiary, reason, due date, status. "Mark completed" calls PATCH /api/followups/{id}; the UI updates only after the call succeeds.
- Saved data still shows after navigating away and back (AC-06).

ACCEPTANCE TEST
- Save a visit, navigate away, return: it is in history. Complete a follow-up: the status changes and persists after reload (real mode).

DO NOT
- Show optimistic success before the backend confirms.
```

### Prompt 2.7: spoken briefing

```text
[Paste Shared Context Block]

TASK: Wire the dashboard "Read follow-ups aloud" button to GET /api/briefing.

REQUIREMENTS
- Fetch the briefing and speak briefing_text with the synthesis hook in the selected language. If briefing_text_hi or briefing_text_kn exists and matches the selection, use it; otherwise use briefing_text.
- Always show the text on screen too. If synthesis is unsupported or no voice exists for the language, show the text and a clear message.
- Handle fetch failure with a retry. Add a stop button.

ACCEPTANCE TEST
- With a pending follow-up, the button speaks the briefing and shows the text. With the backend stopped, an error shows and nothing is spoken.

DO NOT
- Rebuild the briefing text on the client.
```

### Prompt 2.8: full workflow check (regression)

```text
[Paste Shared Context Block]

TASK: Write a manual test script (docs/DAY2_CHECK.md) for the required Day 2 demo with fictional transcripts.

REQUIREMENTS
- Steps and expected results for: speak or type, transcript, extract, read back, correct one measurement, pick beneficiary, save, history, follow-up spoken.
- Cases: unsupported speech, backend down, uncertain field, missing field, duplicate name, cancelled draft.
- Leave a pass/fail column blank for me to fill in. Mark nothing as passed.

ACCEPTANCE TEST
- I can follow the file start to finish without developer help.

DO NOT
- Claim any test passed.
```

### Prompt 2.9 (new): name-variant search fallback
Needed because spoken names vary in spelling and carry grammatical suffixes.

```text
[Paste Shared Context Block]

TASK: Make the beneficiary search more forgiving without changing the backend.

REQUIREMENTS
- Search with the full extracted name first. If there are no matches, retry with the first name only, then show whatever matches come back.
- Never auto-select or merge. The worker still picks an existing record or explicitly creates a new one.
- Strip trailing postpositions (ka, ke, ki, ko, ji, avara, manege, ge) only in the search query, not in the stored value. Keep the list in a config constant.
- Show a note when the search used a shorter name: "Showing similar names".

ACCEPTANCE TEST
- Mock mode: "Suneeta Devi" returns Sunita Devi through the first-name fallback; "Pooja Kumari ke ghar" searches as "Pooja Kumari".

DO NOT
- Add fuzzy-matching packages or change the backend contract.
```

### Prompt 2.10 (new): code-mixed transcript check against the real backend
Needed to find extraction failures before the freeze. Keep roughly 25 percent of the transcripts as a held-out set that you do not tune against; report development and held-out results separately.

```text
[Paste Shared Context Block]

TASK: Write scripts/check_extraction.js that sends test transcripts to POST /api/visits/extract and prints the result.

INPUTS
- The Hinglish and Kanglish examples from KNOWN_ISSUES_LANGUAGE_AND_NAMES.md, plus: {{EXTRA_TRANSCRIPTS}} (BP "120 by 80", "130 over 85", "BP was 130"; weight "54 kilo"; names with "ke ghar" and "avara manege"; a relative date; a Devanagari example).
- Mark each transcript as dev or held-out: {{DEV_HELDOUT_SPLIT}}

REQUIREMENTS
- For each transcript print: input, beneficiary name, BP, weight, follow-up date, field statuses, warnings, and mode (demo or LLM).
- Leave a column for me to mark correct or wrong. Do not judge correctness yourself.
- Fictional data only. Make sure transcripts contain no invisible characters copied from a terminal.

ACCEPTANCE TEST
- I run it against the real backend and read the table in two minutes.

DO NOT
- Fix extraction problems on the frontend. Output a list of failures for triage.
```

### Check-in: Phase 2 (Day 2 checkpoint)

```text
CHECK-IN: Phase 2
SEND: Short screen recording of the full flow, the filled-in DAY2_CHECK.md, and the extraction check table with failures marked
ASK: Final status key name, whether a duplicate flag will exist, who owns confirmation_text, the server-side clarification contract, and the read-back field list. Confirm the extraction triage items (relative dates, visit type, cross-script names, mode).
TOGETHER: Run the full demo against the real backend; open PRs into main from frontend and backend and review each other's the same day.
DONE WHEN: One complete visit saves, shows in history, creates a follow-up, and the briefing is spoken, with the backend running.
```

---

## 7. Phase 3: Integration (29 Nov evening, then feature freeze)

**Goal:** The whole app runs against the real backend, from the Docker-served build, with honest states for everything that can fail.
**Person 2's tasks:** serve `frontend/dist` through FastAPI (including an `index.html` fallback or confirmation that hash routing is needed), seed fictional demo data, apply the agreed extraction fixes, confirm startup works with no `.env` or keys.
**Definition of done:** Prompts 3.1 to 3.6 pass; the required demo runs against the real backend served on port 3000. After that, only bug fixes.
**Hand-off checkpoint:** Run `docker compose up --build` together and complete the full flow.
**Fallback:** If the Docker-served build misbehaves, demo from the dev servers and fix Docker on Day 3. Do not add features to compensate.

### Prompt 3.1: integration run against the real backend

```text
[Paste Shared Context Block]

TASK: Run the whole app with VITE_USE_MOCKS=false and find every place where the real responses break a screen.

INPUTS
- Backend running on http://localhost:8000 with demo data: {{SEED_DATA_DESCRIPTION}}
- docs/DAY2_CHECK.md from Prompt 2.8.

REQUIREMENTS
- Walk each screen and each DAY2_CHECK.md case, reading the code paths against the real response shapes. List every mismatch (missing field, null, wrong type, unexpected status string) and fix those in frontend code only.
- Search for leftover mock imports, hard-coded sample data, and any place a failed request could show fake data. Remove them or gate them behind the mock flag.
- Print a short report: what you changed, what you could not verify without running the app, and what needs Person 2.

ACCEPTANCE TEST
- I complete one full visit and see it in history and in the follow-up list. I report back what failed; do not assume it passed.

DO NOT
- Change the API contract, edit backend/, or add features.
```

### Prompt 3.2: routing and production build

```text
[Paste Shared Context Block]

TASK: Make the production build work when FastAPI serves frontend/dist on port 3000.

INPUTS
- Router in use: {{BROWSER_ROUTER_OR_HASH_ROUTER}}
- Person 2's answer on an index.html fallback for unknown non-API paths: {{SPA_FALLBACK_YES_OR_NO}}

REQUIREMENTS
- Deep links and refresh on /record, /confirm and /beneficiary/:id must not 404. If Person 2 does not add a fallback, switch to hash routing; otherwise keep browser routing.
- Check Vite's base setting and asset paths so the built app loads from the root of the same origin.
- In production, API calls use the relative base path and nothing refers to localhost:8000 in the build.
- Nothing depends on an environment variable that is missing in Docker. The app starts with no .env.
- Document the exact commands to build and check frontend/dist.

ACCEPTANCE TEST
- npm run build succeeds. Served through FastAPI on port 3000: the dashboard loads, a refresh on /record works, and an API call succeeds from the same origin.

DO NOT
- Edit backend or Docker files. Tell me what Person 2 must change.
```

### Prompt 3.3: resilience and draft handling

```text
[Paste Shared Context Block]

TASK: Make failures safe and obvious across every API call.

REQUIREMENTS
- One shared error component: plain-language message, retry button, and the option to continue with a typed transcript where relevant. No fake success anywhere.
- Preserve the current draft (transcript, extracted data, edits) in the session (sessionStorage, wrapped in try/catch) so a refresh or failed save does not lose it. Offer "Resume draft" on return.
- Visible Cancel and Delete draft controls on the record and confirm screens (PRD requirement). Deleting clears the stored draft. A cancelled or deleted draft is never saved.
- Server unreachable: explain that offline saving is unavailable and ask the worker to check history if the save outcome is unknown. Browser draft state and temporary server drafts have separate lifecycles.
- A data status badge (draft, confirmed, failed-to-save) on every draft and saved record.

ACCEPTANCE TEST
- Stop the backend mid-flow: the banner shows, the draft survives a reload, and retry works after the backend restarts.
- Delete draft removes it from the session.

DO NOT
- Build offline sync or a service worker.
```

### Prompt 3.4: mobile and accessibility pass

```text
[Paste Shared Context Block]

TASK: Fix layout and usability problems at 375px width and for keyboard and screen reader users.

REQUIREMENTS
- Check every route at 375px: no horizontal scroll, readable text, touch targets at least 44px, labelled buttons (icon plus text), high contrast.
- Mic, stop, cancel, confirm and read-aloud controls reachable with one thumb.
- Critical confirmation never relies on audio alone: the read-back text is visible and the fields are editable.
- Visible focus states, form labels, aria-labels on icon buttons, and aria-live announcements for listening, saving and error states.
- List what you changed and anything you could not verify without a real device.

ACCEPTANCE TEST
- I open every route on my phone and note problems. Do not claim it passed.

DO NOT
- Redesign screens or add libraries.
```

### Prompt 3.5: honesty and notices pass

```text
[Paste Shared Context Block]

TASK: Make sure the UI never overclaims and always tells the truth about its state.

REQUIREMENTS
- Demo-mode banner on every screen when mock mode or is_demo_mode is on. A visible "Fictional data only" label on the record screen.
- Microphone notice: "Voice may be processed by your browser's speech service. Use fictional data only in the demo." The listening state is obvious.
- Visit type missing: show "Not stated", never a default. Check measurements and dates for the same issue.
- If the extraction mode is a third-party LLM (ask Person 2), show a label saying so.
- Search the codebase for wording that claims diagnosis, treatment advice, verified accuracy, government integration, offline support, or support for all Indian languages or dialects. Remove or soften it and list what you changed.
- Language note: "Speech support depends on your device and browser." hi-en and kn-en labelled typed or preset input.

ACCEPTANCE TEST
- I search the UI text and find no claim the PRD forbids.

DO NOT
- Add clinical thresholds or referral wording.
```

### Prompt 3.6: demo script and presets

```text
[Paste Shared Context Block]

TASK: Write docs/DEMO_SCRIPT.md for the 3-minute demo and make sure the presets support it.

INPUTS
- Timeline: 0:00-0:25 problem; 0:25-0:45 dashboard and language; 0:45-1:20 record a visit; 1:20-1:50 transcript and extraction; 1:50-2:10 correct a value and save; 2:10-2:35 history and follow-up; 2:35-3:00 impact, dependencies, future scope.
- Transcripts that worked in my extraction check: {{WORKING_TRANSCRIPTS}}

REQUIREMENTS
- For each slot: what to click or say, the exact transcript, what should appear, and a fallback line (for example switching to a typed preset).
- One deliberate correction (a measurement) and one follow-up read aloud.
- State plainly where voice is real and where a preset is used, and include one honest sentence about the mixed-language limit.
- Fictional names and data only.

ACCEPTANCE TEST
- I rehearse once with a timer and mark where it runs over three minutes.

DO NOT
- Claim anything works that I have not rehearsed.
```

### Check-in: Phase 3

```text
CHECK-IN: Phase 3
SEND: The integration report from 3.1, the router decision, and DEMO_SCRIPT.md
ASK: Does FastAPI return index.html for unknown non-API paths? Is demo data seeded in Docker? Are the extraction fixes merged? Does startup work with no .env?
TOGETHER: Run docker compose up --build, open port 3000, complete the full flow, and stop the backend mid-flow once to check the error states.
DONE WHEN: The full demo works from the Docker-served app on port 3000, and both branches are merged into main through reviewed pull requests.
```

---

## 8. Phase 4: Hardening and submission (30 Nov, deadline 11:59 PM)

**Goal:** Verify from a fresh start, finish the repo, record the demo, finish the deck, submit.
**Person 1's tasks:** UI bug fixes, mobile test, frontend README section, demo recording with Person 2, deck content.
**Person 2's tasks:** Dockerfile and docker-compose.yml, startup test without `.env`, SQLite persistence, secrets check, public repo check.
**Definition of done:** All mandatory deliverables checked and submitted before the deadline: public GitHub repo, YouTube demo (3 minutes or less), and a six-slide pitch deck PDF with real text content.
**Hand-off checkpoint:** Joint fresh-start Docker test, then joint submission checklist.
**Fallback / cut order:** Drop the optional live link first, then any polish. Never drop the working demo, Docker startup, the public repo, the video or the deck.

### Prompt 4.1 (new): fresh-start Docker verification script
Needed because the PRD requires that `docker compose up --build` shows ASHA Saathi on the mapped port, not a default page.

```text
[Paste Shared Context Block]

TASK: Write docs/DOCKER_CHECK.md, a checklist I run on a fresh clone to verify the Docker startup.

REQUIREMENTS
- Steps: clone the public repo into a new folder; confirm there is no .env; run docker compose up --build; open http://localhost:3000; confirm the ASHA Saathi dashboard (not a default server page) and the demo-mode label; complete the full flow; run docker compose down then up again and confirm a saved visit is still there (SQLite volume persistence); check a refresh on /record.
- Include what to capture when something fails (the terminal output, the browser console, the failing request) so I can send it to Person 2.
- Leave the pass/fail column blank. Mark nothing as passed.

ACCEPTANCE TEST
- Someone else can follow it without help.

DO NOT
- Edit Docker or backend files.
```

### Prompt 4.2 (new): repo hygiene and secrets check

```text
[Paste Shared Context Block]

TASK: Check the frontend side of the repository for secrets and submission problems, and write the findings to docs/REPO_CHECK.md.

REQUIREMENTS
- Search the working tree and git history for API keys, tokens and .env files. Give the exact commands you used so I can run them myself.
- Confirm .gitignore excludes .env, node_modules, dist and caches, and that frontend/.env.example contains placeholders only.
- Confirm no real beneficiary data is in the repo, sample files or screenshots (fictional data only).
- If anything secret was ever committed, say: rotate the key first, then clean the history. Do not rewrite history yourself.
- Count my original frontend lines of code with a command I can run (the requirement is approximately 300 or more original lines across the repo) and report the number you get, labelled as approximate.

ACCEPTANCE TEST
- I run the commands and see the same results.

DO NOT
- Delete files or rewrite git history without asking.
```

### Prompt 4.3 (new): frontend README section
Person 2 owns the main README; this gives them a section to merge.

```text
[Paste Shared Context Block]

TASK: Write docs/README_FRONTEND.md for Person 2 to merge into the main README.

REQUIREMENTS
- Document only code that exists: setup (npm install, npm run dev), environment variables (VITE_API_BASE_URL, VITE_USE_MOCKS) and defaults, how to build, how demo mode works, and which browsers support speech.
- A "Known limits" list: browser speech depends on device and network; mixed-language speech is not recognised, typed or preset input is used; Kannada and Hindi recognition depend on the device's speech model; fictional data only.
- A "Not implemented" list: government-system integration, offline operation, diagnosis or treatment advice, supervisor analytics, real patient deployment, anything else I have not built.
- No claims of verified time savings, accuracy figures or health outcomes.

ACCEPTANCE TEST
- A new teammate can run the frontend from this file alone.

DO NOT
- Describe features that are not in the code.
```

### Prompt 4.4: final extraction run and failure triage

```text
[Paste Shared Context Block]

TASK: Run the extraction check on the held-out transcripts and triage every failure by root cause.

INPUTS
- Held-out transcripts that were not used while tuning: {{HELD_OUT_TRANSCRIPTS}}
- The failing results (pasted table): {{FAILING_RESULTS}}

REQUIREMENTS
- Report the development-set result and the held-out result separately, with real counts from the table I paste. Do not estimate or invent numbers.
- For each failure, classify the root cause as speech recognition, frontend harmonizer, or backend extractor, and propose the smallest general fix (not a special case for one transcript) and which other transcripts to re-run.
- Anything that would be a backend fix goes into a short message for Person 2.

ACCEPTANCE TEST
- Every failure has a root cause and an owner.

DO NOT
- Special-case a single test transcript or change the contract.
```

### Prompt 4.5 (new): pitch deck content (six slides)
Needed because the PDF must contain real text, not only images.

```text
[Paste Shared Context Block]

TASK: Draft the text content for the six-slide pitch deck, one block per slide.

INPUTS
- Slides: 1 problem and solution; 2 users and scale; 3 product workflow; 4 technology dependencies; 5 costs and resilience; 6 launch plan and impact.
- Verified facts and sources I will supply for the user numbers: {{VERIFIED_STATS_WITH_SOURCES}}
- The actual dependencies: browser speech recognition and synthesis (the browser's speech service may be a third party), the extraction approach and provider: {{EXTRACTION_PROVIDER}}, FastAPI, SQLite, Docker.

REQUIREMENTS
- For each slide: a title, 3 to 5 short bullets, and a one-line speaker note. All text, so the PDF has real text content.
- Slide 2: use only the numbers and sources I give; where I give none, write "to be validated in a pilot" instead of a figure.
- Slide 5: what happens if the speech service or LLM becomes costly or unavailable (typed transcript fallback, keyless deterministic mode, provider swap). Mark any pricing or free-tier limit as "verify before submission".
- Slide 6: a supervised pilot with a local health worker or NGO contact, measurable outcomes listed as pilot metrics from the PRD, and no claim of time savings or health outcomes before testing.
- State the mixed-language limit honestly on slide 4 or 5.

ACCEPTANCE TEST
- I check every claim against the PRD and my own sources.

DO NOT
- Invent statistics, user counts, partnerships, costs or integrations.
```

### Prompt 4.6 (new): demo recording checklist

```text
[Paste Shared Context Block]

TASK: Write docs/RECORDING_CHECKLIST.md for recording and uploading the demo.

REQUIREMENTS
- Before recording: fresh start of the Docker app, fictional data, demo-mode banner visible, notifications off, microphone permission already granted, language set, preset transcripts ready as a fallback.
- During: follow DEMO_SCRIPT.md; one take for the main flow; keep it to 3 minutes or less.
- After: upload to YouTube as public or unlisted, confirm it plays while logged out, confirm the length is 3:00 or less, copy the link.
- A line for what to do if live speech fails on camera (switch to a typed preset and say so).

ACCEPTANCE TEST
- I can record and upload from this file alone.

DO NOT
- Suggest anything that shows real patient data.
```

### Prompt 4.7 (new): final submission checklist

```text
[Paste Shared Context Block]

TASK: Write docs/SUBMISSION_CHECKLIST.md with a pass/fail column left blank.

REQUIREMENTS
- Public GitHub repository: opens while logged out; Dockerfile(s) and docker-compose.yml present; docker compose up --build tested from a fresh clone; the mapped port shows ASHA Saathi, not a default page; starts without .env or API keys; .env.example has placeholders only; no secrets; README has setup, Docker startup and demo-mode instructions; approximately 300 or more lines of original code (count it, do not assume).
- YouTube demo: public or unlisted, 3 minutes or less, link works while logged out.
- Pitch deck PDF: six slides, text content included (not only images), covers problem and solution, users and scale, dependencies and fallback, launch plan.
- All links verified in a private window.
- Submitted before 30 November 2026, 11:59 PM, with a time buffer I set: {{MY_SUBMISSION_BUFFER}}.

ACCEPTANCE TEST
- Both of us fill it in together before submitting.

DO NOT
- Mark any line done that we have not checked.
```

### Check-in: Phase 4

```text
CHECK-IN: Phase 4
SEND: DOCKER_CHECK.md results, REPO_CHECK.md findings, README_FRONTEND.md, the deck text, and the recording checklist
ASK: Docker startup result from a fresh clone, SQLite persistence result, confirmation there are no committed secrets, the main README updated for FastAPI, and the main README merged with my frontend section.
TOGETHER: Fresh-clone Docker test, record the demo, assemble the PDF, then fill in SUBMISSION_CHECKLIST.md line by line.
DONE WHEN: Every mandatory item is verified in a private window and submitted before the deadline.
```

---

## 9. Reusable prompts (use any time)

### Contract-change prompt
Use when either of you needs to change a shared interface. Both of you must agree first.

```text
[Paste Shared Context Block]

TASK: Apply this agreed contract change on the frontend: {{CHANGE_DESCRIPTION}}

INPUTS
- Agreed with Person 2 on: {{DATE_AND_WHAT_WAS_AGREED}}
- Updated backend/API_CONTRACT.md or openapi.json: {{PASTE}}

REQUIREMENTS
- Update src/api/contract.js, the mocks and every screen that uses the changed fields.
- List every file you changed and every place you were unsure.

ACCEPTANCE TEST
- Mock mode and real mode return the same keys; the affected flow still works.

DO NOT
- Make any other change or touch backend/.
```

### Review prompt (for reviewing Person 2's pull requests)

```text
[Paste Shared Context Block]

TASK: Review this pull request from Person 2 against the contract and the project rules.

INPUTS
- Diff or changed files: {{PASTE_DIFF}}

REQUIREMENTS
- Check: contract unchanged or flagged, snake_case and no trailing slashes, missing values never invented, no secrets, app starts without keys, error responses usable by the frontend, Docker and README claims match the code.
- Report findings as blockers, suggestions, and questions. Do not rewrite their code.

ACCEPTANCE TEST
- I can paste your findings into the pull request as comments.

DO NOT
- Approve anything you have not seen, or claim tests pass without output.
```

### Failure triage prompt (one failing test)

```text
[Paste Shared Context Block]

TASK: Triage this single failure.

INPUTS
- Transcript or steps: {{INPUT}}
- Expected: {{EXPECTED}}   Actual: {{ACTUAL}}
- Console or network output: {{OUTPUT}}

REQUIREMENTS
- Classify the root cause: speech recognition, frontend harmonizer, backend extractor, contract mismatch, or UI bug.
- Propose the smallest general fix and say which other tests to re-run. If it belongs to Person 2, write a short message with the exact input and wrong field.

DO NOT
- Special-case this one input.
```

---

## 10. Cut order and never-cut list

**Cut order (drop first if time runs short):** live link, supervisor analytics, extra language presets, audio visualiser tuning, history styling, Resume-draft convenience, accessibility extras beyond contrast and labels, spoken briefing polish.

**Never cut:** explicit confirmation before save, missing values shown as missing, the visible transcript with typed fallback, error states with no fake data, the demo-mode label, no secrets in the repo, the Docker fresh-start test, the public repo, the video and the deck.

## 11. Daily working agreements

- A 10-minute sync each day, and a sync tonight to confirm the contract and the extraction triage items.
- Review each other's pull requests the same day. Work only on your own branch (`frontend`), merge into `main` through pull requests at checkpoints. Folder ownership prevents most conflicts.
- Never change a shared contract silently. If the contract changes, use the contract-change prompt and tell Person 2 which documents are now out of date (the PRD and action plan still mention Node and Express; the deck's technology slide must say FastAPI).

## 12. Honest limits of this pack

- Nothing here has been run. Person 2's report of 35 passing backend tests, and every item your coding assistant marked as done, has not been verified.
- Every `{{PLACEHOLDER}}` needs a real value from you or Person 2.
- Test results (voice on real phones, Docker, saving, history) are yours to report after you run them.
- Mixed-language speech recognition is not solved; the plan is to document the limit, use typed or preset input for it, and describe it honestly in the demo and deck.
- Any cost, pricing or free-tier figure for a speech or LLM provider must be verified before it goes into the deck.
