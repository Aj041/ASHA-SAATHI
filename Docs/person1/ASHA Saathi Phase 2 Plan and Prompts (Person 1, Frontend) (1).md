# ASHA Saathi: Phase 2 Plan and Prompts (Person 1, Frontend)

Prepared 28 November 2026 for Person 1 (frontend and UX). Status: Drafted. Nothing in this document has been run or tested.

## 1. Phase 2 at a glance

**Goal:** The full workflow works end to end: speak or type, transcript, extract, read back, correct, save, history, follow-up spoken.

**Person 1 (you):** Record screen, extraction preview, tap-to-edit correction, beneficiary selection, confirm and save, history and follow-up screens, spoken briefing.

**Person 2:** Finish field-status naming, plan the server-side clarification safeguard, export the OpenAPI schema, keep the keyless fallback working. Real LLM integration is still pending on their side.

**Definition of done:** Prompts 2.0 to 2.8 pass their acceptance tests, and the Day 2 required demo runs once with mocks and once against the real backend: speak a visit, see the transcript, see extracted fields, hear them read back, correct one measurement, save, see history update, hear the follow-up.

**Hand-off checkpoint:** Run the full demo side by side with Person 2 against the real backend. Both open pull requests into main and review each other's the same day.

**Fallback:** If the real backend misbehaves, run the demo in mock mode, clearly labelled, and log every mismatch for the sync.

**Deadline note:** Feature freeze is the evening of 29 November. Submission is 30 November, 11:59 PM.

## 2. Contract items to resolve with Person 2

Person 2's message and the summary pasted earlier disagree on several points. Treat Person 2's message, backend/API\_CONTRACT.md and /openapi.json as the truth, and verify with the real backend (Prompt 2.0 does this).

- **Status metadata name:** Person 2 proposes a separate field\_status (not final). The pasted summary says field\_statuses.
- **extracted\_data shape:** Person 2 describes beneficiary information, visit date, language, original transcript, observations, services, notes and follow-ups. The pasted summary shows flat fields such as blood\_pressure and next\_follow\_up\_date.
- **Follow-ups on save:** Person 2 says a followups array of objects with due\_date and reason is submitted with the confirmed visit, with no standalone next\_follow\_up\_date. The pasted summary says follow-ups are created from next\_follow\_up\_date.
- **Beneficiary search parameter:** Person 2 says ?name=Sunita. The pasted summary says ?q=.
- **POST /api/visits:** Person 2 says beneficiary creation, visit storage and follow-up creation happen in one transaction. The pasted summary says it requires a beneficiary\_id.
- **Extract response extras:** Person 2 lists missing\_fields, clarification\_questions, needs\_clarification and confirmation\_text. The pasted summary omits them.
- **Duplicate flag:** Not confirmed to exist. Show matches and let the worker choose or explicitly create a new record.
- **Read-back fields:** Your decision is name, visit date, measurements (BP and weight) and next follow-up date. Person 2's list also includes pregnancy duration, services, and the follow-up reason. The list lives in one config constant so it is a one-line change after the sync.
- **Confirmation text:** Who regenerates it after a correction (client or server) is still unconfirmed.
- **Pending change:** Person 2 plans a server-side clarification safeguard that may change the contract. Keep client clarification logic in one isolated file.

## 3. Other flags

- **Code-switching:** hi-en and kn-en were tested with presets and simulated input, not real speech recognition. The browser speech API does not support mixed-language recognition, so the UI labels them as typed or preset input.
- **Audio privacy:** Chrome sends microphone audio to a third-party speech service. Show a notice and use fictional data only in the demo, as the PRD requires.
- **Backend test claim:** Person 2 reports 35 backend tests pass. This has not been verified here.

## 4. Shared Context Block (updated for Phase 2)

Paste this at the top of every prompt below.

```text
PROJECT CONTEXT
I am Person 1 on a 2-person team building ASHA Saathi: a voice-first, mobile-first web prototype that lets an ASHA worker speak a household visit, review and correct what was understood, save a confirmed record, and hear a follow-up reminder.

MY MODULES: everything under frontend/ (React + Vite + Tailwind), browser SpeechRecognition and SpeechSynthesis, all screens.
PERSON 2 OWNS: backend/ (Python, FastAPI, Uvicorn, Pydantic, SQLite), AI extraction, Docker, README. I never edit their files.
SHARED CONTRACTS: the API endpoints and the extraction JSON schema. Do not change these without telling me first.

LOCKED DECISIONS
- Frontend: JavaScript (ES modules + JSX), React 18, Vite, Tailwind CSS. Build output goes in frontend/dist (FastAPI serves it in Docker on port 3000).
- Backend (dev): FastAPI on http://localhost:8000, CORS allows http://localhost:5173. No Vite proxy.
- All JSON requests and responses use snake_case. No trailing slashes on API routes.
- Backend endpoints: GET /api/health, POST /api/visits/extract, POST /api/visits, GET /api/beneficiaries, GET /api/beneficiaries/{id}/history, GET /api/followups, PATCH /api/followups/{id}, GET /api/briefing. Exact shapes come from backend/API_CONTRACT.md and /openapi.json, not from memory or guesses.
- Workflow: speak -> transcribe -> extract -> confirm/correct -> save -> follow-up. Nothing is saved as confirmed until the worker explicitly approves.
- Backend extraction and validation are authoritative. Always send the ORIGINAL transcript (as spoken or typed, before any client-side harmonizing) to POST /api/visits/extract. Harmonized text is for the UI only.
- The app must never diagnose, prescribe, or invent values. Missing values are shown as missing, never as zero.
- Corrections are tap-to-edit only. After any correction, the read-back text is regenerated from the corrected values before saving.
- Read-back fields (kept in one config constant READBACK_FIELDS): beneficiary name, visit date, measurements with units (BP, weight), next follow-up date.
- No clinical or value warnings. Show only: "Worker confirmation required: AI extraction is an initial draft. Always verify values before saving."
- Duplicate beneficiaries: show matches and ask the worker to pick one or explicitly create a new one. Never merge automatically.
- Data states are draft, confirmed, failed-to-save. A cancelled draft is never saved.
- Voice is primary, but never rely on audio alone: always show a visible transcript and editable fields.
- Demo uses fictional data only. The app must work without any API key and clearly label demo mode.
- Languages come only from src/config/languages.js. Do not claim support that has not been tested.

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

## 5. Task prompts

Run them in order. Prompt 2.0 is new (not in the original plan) because every later prompt needs the exact backend field names.

### Prompt 2.0 (new): contract sync

```text
[Paste Shared Context Block]

TASK: Update src/api/contract.js and the mocks to match the real backend contract.

INPUTS
- backend/API_CONTRACT.md: run `git fetch origin` then `git show origin/backend:backend/API_CONTRACT.md` and paste the output here: {{API_CONTRACT_TEXT}}
- OpenAPI: with the backend running, `curl http://localhost:8000/openapi.json` and paste it or save it as frontend/src/api/openapi.snapshot.json: {{OPENAPI_JSON}}
- Open questions for Person 2 (do not guess): field-status key name (field_status vs field_statuses), duplicate flag, search param (name vs q), confirmation_text ownership.

REQUIREMENTS
- Rewrite the documented shapes in contract.js to the real ones, including: extract response (extracted_data, missing_fields, clarification_questions, needs_clarification, confirmation_text, mode, is_demo_mode, field status metadata), save request (beneficiary or beneficiary_id, visit fields, followups with due_date and reason), history, follow-ups, briefing, health.
- Update the mock data so it matches exactly. Mock mode must be clearly labelled.
- List every place the contract and my earlier assumptions differ, and every field you were unsure about.
- Put all status-key names and the search-param name in constants so one edit fixes a rename.

ACCEPTANCE TEST
- Real mode: call each endpoint from a test page against the running backend, compare the response keys to contract.js, and report mismatches.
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
- Hook signatures already in src/hooks: useSpeechRecognition(langCode) returns start, stop, cancel, clearTranscript, setTranscript, harmonize, transcript, interimTranscript, confidence, isLowConfidence, status, isListening, isSupported, errorMessage, audioLevel, isBraveBrowser, activeEngine. useSpeechSynthesis() returns speak, cancel, isSpeaking, isSupported, voices.
- Selected language from src/config/languages.js.

REQUIREMENTS
- Large mic button with an obvious listening state, a stop control and a cancel control, plus an audio level indicator.
- An always-visible, editable transcript textarea. Typing and pasting must work when speech is unsupported or fails.
- Keep the existing messages for unsupported browser, network block and low confidence.
- Keep the ORIGINAL transcript (as spoken or typed) separate from any harmonized text. Only the original goes to the backend. Inspect harmonize() and tell me exactly what it changes.
- Languages hi-en and kn-en: label them "typed or preset input" and do not present them as recognised speech.
- A short notice near the mic: "Voice may be processed by your browser's speech service. Use fictional data only in the demo."
- A Continue button that is disabled until the transcript is not empty.

ACCEPTANCE TEST
- Chrome: speak a short sentence, see the transcript, edit it, continue.
- Speech unsupported (or Brave): the typed path works and shows the right message.
- Cancel clears the draft and never calls the API.

DO NOT
- Auto-restart listening, add speech packages, or send the harmonized text as the transcript.
```

### Prompt 2.2: extraction call and preview

```text
[Paste Shared Context Block]

TASK: Call POST /api/visits/extract and render the structured draft.

INPUTS
- Request shape: {{EXTRACT_REQUEST_SHAPE}} (transcript plus language; language values the backend accepts: {{LANGUAGE_VALUES_BACKEND_ACCEPTS}})
- Response shape: {{EXTRACT_RESPONSE_SHAPE}} from contract.js

REQUIREMENTS
- Loading, error and retry states. Service failure shows a clear message and offers editing the transcript or the sample flow. Never fake a result.
- Render each extracted field with a status badge (stated, uncertain, missing) from the backend's status metadata. Missing fields show "Not stated", never 0 or a guess.
- Show warnings, needs_clarification and clarification_questions if present. Keep this logic in one file (src/features/clarification) because Person 2 plans a server-side change.
- Show the demo-mode label when is_demo_mode or mode says demo.
- Uncertain fields must be reviewed by the worker before the confirm step is enabled.
- Show the notice: "Worker confirmation required: AI extraction is an initial draft. Always verify values before saving."

ACCEPTANCE TEST
- Mock mode: a sample transcript shows a preview with at least one missing and one uncertain field (add them to the mock if absent).
- Real mode with the backend stopped: error and retry appear, no data shown.

DO NOT
- Reformat or infer values the backend did not return.
- Show any clinical or value warning.
```

### Prompt 2.3: tap-to-edit correction

```text
[Paste Shared Context Block]

TASK: Let the worker correct any extracted field by tapping it.

REQUIREMENTS
- Tapping a field or its pencil icon edits it in place, with save and cancel. Use appropriate input types for dates and text.
- Edited fields are marked "corrected by worker". Reviewing an uncertain field clears its uncertain status in the UI state only.
- Keep the draft as {extracted, edited_values, reviewed_fields} so the original backend response is never overwritten.
- After each edit, rebuild the read-back text from the corrected values.
- Read-back fields come from one config constant READBACK_FIELDS (name, visit date, measurements with units, next follow-up date). Missing values are skipped, never read as zero.

ACCEPTANCE TEST
- Correct one measurement, see the field marked corrected, and see the read-back text change to the new value.
- Cancelling an edit leaves the old value.

DO NOT
- Add spoken correction or re-recording flows.
```

### Prompt 2.4: beneficiary match and selection

```text
[Paste Shared Context Block]

TASK: Before saving, let the worker pick the correct beneficiary or explicitly create a new one.

INPUTS
- Search call: GET /api/beneficiaries with {{SEARCH_PARAM}} (name or q: confirm with Person 2).
- Beneficiary fields from contract.js.

REQUIREMENTS
- Search using the extracted beneficiary name. Show matches with name, village or ward, and last visit date.
- The worker must either select an existing record or tap "Create new beneficiary". If any match exists, show a warning that similar records exist. Never merge or choose automatically.
- Read the name back (TTS plus visible text) and ask the worker to confirm.
- Handle no matches, search failure (retry), and a missing name (the worker must type one).

ACCEPTANCE TEST
- Searching for "Sunita" in mock mode returns matches, and the worker can select one or create new.
- Real mode with the backend stopped shows an error and retry.

DO NOT
- Assume the backend returns a duplicate flag. If it does not, rely only on matches.
```

### Prompt 2.5: confirm and save

```text
[Paste Shared Context Block]

TASK: Build /confirm: read-back, explicit confirmation, and POST /api/visits.

INPUTS
- Save request shape: {{SAVE_REQUEST_SHAPE}} (beneficiary or beneficiary_id, visit fields, original transcript, confirmed fields, followups with due_date and reason)

REQUIREMENTS
- Show the corrected values and the read-back text. A "Read aloud" button speaks it with TTS, and the text is always visible too.
- Save only after an explicit "Confirm and save" tap. Cancel never saves.
- Build followups only from a confirmed date or instruction, per the contract. Send the original transcript.
- Show draft, saving, confirmed and failed-to-save states. On failure keep the draft in the session, show the message and offer retry. Never claim success on failure.
- On success: show a success state, then buttons to open beneficiary history and go to the dashboard, which must refetch follow-ups.

ACCEPTANCE TEST
- Mock mode and real mode: confirm a sample visit, see success, then see the record in history and the follow-up on the dashboard.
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
- Follow-ups: a list with beneficiary, reason, due date and status. A "Mark completed" button calls PATCH /api/followups/{id}, and the UI updates only after the call succeeds.
- Data saved earlier must still show after navigating away and back (acceptance criterion AC-06).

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
- Fetch the briefing and speak briefing_text with the speech synthesis hook in the selected language. If a language-specific text exists (briefing_text_hi or briefing_text_kn) and matches the selection, use it. Otherwise use briefing_text.
- Always show the text on screen too. If speech synthesis is unsupported or no voice exists for the language, show the text and a clear message.
- Handle fetch failure with a retry. Add a stop button.

ACCEPTANCE TEST
- With a pending follow-up present, tapping the button speaks the briefing and shows the text. With the backend stopped, an error shows and nothing is spoken.

DO NOT
- Rebuild the briefing text on the client.
```

### Prompt 2.8: full workflow check (regression)

```text
[Paste Shared Context Block]

TASK: Write a manual test script (docs/DAY2_CHECK.md) and any small test helper needed to run the required Day 2 demo with fictional transcripts.

REQUIREMENTS
- Steps and expected results for: speak or type, transcript, extract, read back, correct one measurement, pick beneficiary, save, history, follow-up spoken.
- Cases: unsupported speech, backend down, uncertain field, missing field, duplicate name, cancelled draft.
- Leave a pass/fail column blank for me to fill in. Do not mark anything as passed.

ACCEPTANCE TEST
- I can follow the file start to finish without developer help.

DO NOT
- Claim any test passed.
```

## 6. Check-in with Person 2 (Phase 2)

```text
CHECK-IN: Phase 2
SEND: Short screen recording of the full flow plus the filled-in DAY2_CHECK.md
ASK: Final field-status key name, whether a duplicate flag will exist, who owns confirmation_text, and the server-side clarification safeguard contract. Confirm the read-back field list.
TOGETHER: Run the full demo against the real backend. Both open PRs into main from frontend and backend and review each other's the same day.
DONE WHEN: One complete spoken-or-typed visit saves, shows in history, creates a follow-up, and the briefing is spoken, with the backend running (Docker not required yet).
```

Also keep the short daily sync (about 10 minutes), and never change a shared contract silently.

## 7. Cut order and never-cut list

**Cut order (drop first if time runs short):** spoken briefing polish, history styling, extra language presets, audio visualiser tuning.

**Never cut:** explicit confirmation before save, missing fields shown as missing, the visible transcript with typed fallback, the demo-mode label, no secrets in the repo.

## 8. Honest status

- Everything above is Drafted. Nothing has been run or tested.
- The {{PLACEHOLDERS}} need real values from Prompt 2.0 and from Person 2.
- The contract mismatches in section 2 stay open until Person 2 confirms.
- Test results (voice, saving, history) are yours to report after you run them.
- Phases 3 and 4 (integration, Docker coordination, demo, pitch deck notes) are not yet drafted.

## 9. Language and name issues: what to do before the freeze (added)

Source: KNOWN\_ISSUES\_LANGUAGE\_AND\_NAMES.md (logged 28 November 2026). None of this should block Phase 2. Status: Drafted, nothing run.

### Working order

1. **Do not extend the frontend parser further.** The backend extractor is authoritative and receives the original transcript. The harmonizer stays a UI aid, so there is one source of truth.
2. **15-minute real phone test.** The browser speech API takes one language tag per session. Test the demo sentences on your own Android phone with en-IN, hi-IN and kn-IN, and pick the tag that gives the cleanest transcript for each language. Record the result. This becomes the documented demo path. Use presets for the rest, labelled as presets.
3. **Be honest in the demo and deck.** State that mixed-language speech is a known limit, and show the worker editing the transcript as the designed safeguard. In the pitch deck, list server-side speech models (for example Sarvam or a fine-tuned Whisper) as future scope only. Verify current pricing and free-tier limits before putting any numbers in the deck. Do not build this now: it needs keys, sends audio to a third party, and conflicts with the requirement to start without keys.
4. **Names are mostly covered by the confirmation step.** The name is always shown, read back and tap-to-edit, which is the defence for collisions such as Asha or Pooja. Over-captured names ("Pooja Kumari ke ghar") and spelling variants (Suneeta vs Sunita) need Person 2's confirmation (see the check-in below) and Prompt 2.9.
5. **Check two heuristics in the parser.** The blood pressure bound (70 to 220 systolic) and the weight ranges used to tell mother from infant are plausibility heuristics, not clinical thresholds. An out-of-range or ambiguous value must show as "uncertain, please verify", never be rejected or given clinical wording (the PRD forbids unverified thresholds). A weight such as 3 could be a baby's weight or a typo, so mark it uncertain instead of guessing.

### Prompt 2.9 (new): name-variant search fallback

```text
[Paste Shared Context Block]

TASK: Make the beneficiary search more forgiving without changing the backend.

REQUIREMENTS
- Search with the full extracted name first. If there are no matches, retry with the first name only, then show whatever matches come back.
- Never auto-select or merge. The worker still picks an existing record or explicitly creates a new one.
- Strip trailing postpositions (ka, ke, ki, ko, ji, avara, manege, ge) from the name only in the search query, not in the stored value. Keep the list in a config constant.
- Show a note when the search used a shorter name, e.g. "Showing similar names".

ACCEPTANCE TEST
- In mock mode: searching "Suneeta Devi" returns Sunita Devi through the first-name fallback; "Pooja Kumari ke ghar" searches as "Pooja Kumari".

DO NOT
- Add fuzzy-matching packages or change the backend contract.
```

### Prompt 2.10 (new): code-mixed transcript check against the real backend

```text
[Paste Shared Context Block]

TASK: Write scripts/check_extraction.js that sends test transcripts to POST /api/visits/extract and prints the result.

INPUTS
- The two example transcripts (Hinglish and Kanglish) from KNOWN_ISSUES_LANGUAGE_AND_NAMES.md, plus these variants I will add: {{EXTRA_TRANSCRIPTS}} (BP "120 by 80", "130 over 85", "BP was 130"; weight "54 kilo"; names with "ke ghar" and "avara manege"; a relative date).

REQUIREMENTS
- For each transcript print: input, beneficiary name, BP, weight, follow-up date, field statuses, warnings.
- Leave a column for me to mark correct or wrong. Do not judge correctness yourself.
- Fictional data only.

ACCEPTANCE TEST
- I run it against the real backend and get a table I can read in two minutes.

DO NOT
- Fix extraction problems on the frontend. Output a list of failures for triage.
```

### Failure triage (use for every wrong result)

- **Speech recognition mangled it:** fix by choosing a different language tag, or type the transcript.
- **The frontend harmonizer changed it:** the fix is yours.
- **The backend extractor got it wrong:** send Person 2 the exact transcript and the wrong field.

### Check-in additions for Person 2

```text
CHECK-IN: language and name issues
SEND: Output of Prompt 2.10 with the failures marked
ASK: Do your tests cover "ke ghar", "avara manege" and "ji" name cases? Does beneficiary search tolerate spelling variants (difflib from the standard library is enough)? Are relative dates such as "agle mahine 5 tareekh" anchored to IST?
TOGETHER: Run the failed transcripts through extraction side by side and decide which fixes are worth doing before the freeze.
DONE WHEN: The demo transcripts extract correctly, and any remaining limits are written into the deck and README.
```
