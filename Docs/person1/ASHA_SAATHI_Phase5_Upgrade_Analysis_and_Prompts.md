# ASHA Saathi: Phase 5 (Pre-submission Upgrades): Analysis and Prompts

Prepared for Person 1 (frontend and UX). This continues from `ASHA_SAATHI_Person1_Prompt_Pack.md` (Phases 0 to 4, reported as executed).

**Status: Drafted. Nothing in this file has been run or tested.** Placeholders written as `{{LIKE_THIS}}` must be filled with real values from you or Person 2, never invented.

## 1. What was proposed and what was decided

The upgrade roadmap covered ten areas: traceable extraction, an evaluation set, authentication and access control, data protection, robust saves, offline mode, honest speech behaviour, backend architecture, end-to-end tests, and operations and documentation.

**Person 2's decision before submission**
- Prioritise extraction traceability, conservative service extraction, multilingual evaluation, save reliability and documentation.
- Person 2 handles backend evidence, the evaluation set and regression tests.
- Frontend priorities: show supporting transcript evidence beside extracted fields (once the backend contract is final), honest speech recognition and offline limitations, clear saving, saved and failed states, and final end-to-end testing.
- **Deferred until after submission:** authentication, offline synchronisation, PostgreSQL, dedicated speech services (and, by my recommendation, CI, idempotency keys and Playwright tests unless everything else is finished).

## 2. Analysis

**The cut is right.** Deferring those items avoids destabilising a working prototype, and the PRD already lists most of them as out of scope. Use them as the honest "future scope" slide in the deck, with one explicit line: the prototype is not ready for real patient data without a security, privacy and field-use review.

**Evidence display is the one risky item.** Of the four frontend priorities, it is the only new feature, and it depends on a backend contract change made after the feature freeze (evening of 29 November). Do it only under these conditions:

- Person 2 has a finalised `evidence` shape in `/openapi.json`, and the Docker fresh-start test already passes on current `main`.
- It is **additive and optional**: if a field has no evidence, the screen looks exactly as it does today. This removes most of the regression risk.
- It lives on its own branch and is merged only after you rerun your Day 2 and Docker checklists.
- Set a cut-off time now ({{EVIDENCE_CUTOFF}}). If it is not merged and checked by then, drop it and list it as roadmap in the deck.

It is also the most judge-visible item, because traceability builds trust, so it is worth attempting within those limits.

**Design points for the evidence interface**
- Show the supporting phrase beside each value with a status such as "Extracted, please verify". Do not show a confidence score; a model's confidence number does not prove a value is correct.
- Label whether a value came from a deterministic rule or from the Groq model. Groq is a third-party service, so tie this to the consent notice.
- Show conflicting phrases when the backend returns them.
- After a worker correction, show the status as "corrected" and keep the original evidence labelled as the original extraction.
- Evidence is transcript text and therefore health-related data. Display it, but never log it and keep it out of error messages.

**The other three priorities mostly exist already**
- *Saving, saved and failed states:* Prompts 2.5 and 3.3 already cover them, so this is an audit. There is one real gap: a double tap on "Confirm and save" can create duplicate visits. Add a frontend guard now; a server idempotency key is a contract change, so defer it.
- *Honest speech limits:* this is a wording pass. Label the audio level meter as microphone activity, not recognition. In the README list only the browser and device combinations you have actually tested.
- *Final end-to-end testing:* run it manually from a fresh Docker build. Adding Playwright now means a new dependency and flakiness risk with little time to fix it. Add one or two smoke tests only if everything else is done.

**Evaluation set.** The idea is good, but review by domain experts is not possible before submission. Describe the set honestly as team-prepared, fictional, and not clinically validated. The dangerous case the roadmap names (a planned service recorded as given) needs explicit transcripts; Prompt 5.4 includes some. Person 2 owns the evaluation. Your expected values must come from reading the transcripts yourself, not from the extractor's own output.

**Skip before submission:** CI workflow, PostgreSQL, idempotency keys, authentication, offline mode.

## 3. Shared Context Block additions

Add these lines under LOCKED DECISIONS in the existing Shared Context Block:

```text
- Evidence display is additive and optional: if the backend returns no evidence for a field, the screen looks exactly as before. No confidence scores. Evidence text is displayed only, never logged and never included in error messages.
- The audio level meter shows microphone activity only. It is not speech recognition and must be labelled that way.
- Authentication, offline sync, PostgreSQL and dedicated speech services are out of scope until after submission. Never imply the app supports them or is ready for real patient data.
```

## 4. Order of work

1. Prompt 5.3 (wording, cheap and safe).
2. Prompt 5.2 (save states and double-submit guard).
3. Prompt 5.4 on the current build (final end-to-end check).
4. Prompt 5.1 (evidence display) only if time remains before your cut-off.
5. Rerun Prompt 5.4 after merging anything.

## 5. Prompts

### Prompt 5.1: evidence display (additive, on its own branch)

```text
[Paste Shared Context Block]

TASK: Show the supporting transcript phrase beside each extracted field in the review screen.

INPUTS
- Backend evidence shape from /openapi.json: {{EVIDENCE_SHAPE}} (supporting phrase, normalized value, source rule or Groq, review status, conflicting phrases)
- Cut-off: if this is not working and checked by {{EVIDENCE_CUTOFF}}, I will drop it.

REQUIREMENTS
- Work on branch {{EVIDENCE_BRANCH}}.
- For each field with evidence: show the phrase as quoted text beside the value, the status ("Extracted, please verify", uncertain, missing, corrected), and a small label for rule or model. Tapping the value or an info icon expands the evidence.
- If a field has no evidence (or the backend returns none at all), render exactly what the screen shows today. contract.js and the mocks get the optional shape.
- Show conflicting phrases when present, and make a conflict block the confirm step until reviewed.
- After a worker correction: status "corrected", and the original evidence labelled "original extraction".
- Never show a confidence score. Never log evidence text or put it in error messages.
- Mock mode includes one field with evidence, one with a conflict, and one with none.

ACCEPTANCE TEST
- Mock and real mode: a field with evidence shows its phrase; a field without it looks unchanged; the whole flow still saves. I rerun DAY2_CHECK.md and DOCKER_CHECK.md before merging.

DO NOT
- Change any other screen, add packages, or merge to main.
```

### Prompt 5.2: save-state audit and double-submit guard

```text
[Paste Shared Context Block]

TASK: Audit every save path and make the save states unmistakable.

REQUIREMENTS
- Verify and list the states: not saved (draft), saving, saved (only after the server confirms), failed-to-save. Each has distinct text and a status badge. Nothing says "saved" before a successful response.
- Disable the confirm button while a save is in flight and ignore repeated taps, so one tap cannot create two visits. Also guard the Enter key and the follow-up complete button.
- If a save times out, tell the worker the outcome is unknown and offer to check history before retrying, so a retry does not duplicate silently.
- Explain that browser draft state is session-local and server extraction temporarily stores the draft and transcript in SQLite.
- Report what you changed and what you could not verify.

ACCEPTANCE TEST
- Throttle or stop the backend and double-tap confirm: only one request is sent, and the state is accurate in every case. I report results.

DO NOT
- Add idempotency keys or change the contract.
```

### Prompt 5.3: honest limits wording pass

```text
[Paste Shared Context Block]

TASK: Make speech, offline and AI wording match what the app really does.

REQUIREMENTS
- Label the audio level meter "Microphone activity" with a note that it does not recognise speech.
- Speech: "Speech recognition depends on your browser, device and network. You can always type the transcript." hi-en and kn-en remain "typed or preset input".
- Offline: say offline saving is unavailable. If the save outcome is unknown, ask the worker to check history before retrying. Explain that pending server drafts have their own expiry and cleanup.
- AI mode label: show whether extraction used rules (demo) or the Groq model, and, for Groq, "Transcript sent to an external AI service. Use fictional data only."
- Search the UI and docs for any claim of offline support, multilingual speech support, verified accuracy, authentication, or readiness for real patients. Remove or soften it and list what you changed.
- In docs/README_FRONTEND.md, add a table of browsers and devices I have actually tested: {{TESTED_BROWSERS_AND_DEVICES}}. Leave out anything untested.

ACCEPTANCE TEST
- I read every screen's text and find no overclaims.

DO NOT
- Add features or new languages.
```

### Prompt 5.4: final end-to-end check

```text
[Paste Shared Context Block]

TASK: Write docs/FINAL_CHECK.md for the final test on the Docker-served app, with pass/fail left blank.

REQUIREMENTS
- Run from a fresh clone and docker compose up --build, on desktop Chrome and my Android phone.
- Cases: full happy path; speech unavailable; backend stopped mid-flow; save failure; double-tap save; draft recovery after refresh; correction of a measurement; uncertain and missing fields; duplicate name; evidence present, evidence absent, and evidence conflict (if 5.1 is merged).
- Extraction safety transcripts (fictional) where I decide the expected result by reading, before looking at the output: a planned service ("next time IFA tablets denge" should NOT record IFA as given), a negated service ("tablets nahi li"), conflicting values ("BP 120/80 ... actually 130/85"), and a missing follow-up date.
- Keep a dev set and a held-out set; report them separately with real counts. I mark results; do not mark anything as passed.
- Include keyboard-only and touch checks for the confirm flow.

ACCEPTANCE TEST
- Both of us can run it in under 30 minutes.

DO NOT
- Claim any case passed, or use real patient data.
```

## 6. Check-in with Person 2

```text
CHECK-IN: roadmap items
SEND: Evidence UI on its branch (if built), the FINAL_CHECK.md results, and the extraction safety table with failures marked
ASK: Final evidence shape in openapi.json and whether it is stable; whether planned-vs-given service cases are in your regression tests; the AI mode and consent wording; the root README stating clearly that this is not ready for real patient data
TOGETHER: Rerun the Docker fresh-start test after merging evidence; decide by the cut-off whether it ships
DONE WHEN: main passes the fresh-clone Docker test with or without evidence, and the deferred items are written into the README and deck as future scope
```

## 7. Cut order and never-cut list (this phase)

**Cut order (drop first):** Prompt 5.1 (evidence display), then any extra smoke tests, then wording polish beyond overclaims.

**Never cut:** the double-submit guard and accurate save states, the honest limits wording, the fresh-clone Docker test, and the "not ready for real patient data" statement in the README and deck.

## 8. Honest limits

- Nothing here has been run. Person 2's backend test claims and any item your coding assistant marked as done have not been verified.
- Every `{{PLACEHOLDER}}` needs a real value, especially the evidence shape from Person 2.
- Test results (Docker, phone, speech, saving) are yours to report after you run them.
- The evaluation set is team-prepared and fictional, not reviewed by domain experts and not clinically validated.
