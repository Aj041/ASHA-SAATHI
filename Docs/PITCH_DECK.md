# ASHA Saathi | Hackathon pitch

Six slides. Use fictional data in the demo.

## 1. Problem and solution

**Turn visit notes into a record the worker can verify.**

Household visits generate measurements, service notes and follow-up dates. Transferring those details into a structured record takes another pass through the notes.

ASHA Saathi lets a worker dictate or type a visit, review extracted fields and confirm a record with a follow-up date.

*Speaker note:* Show one fictional visit. The product supports documentation and follow-up tracking.

## 2. Target users and intended impact

**Built for ASHAs documenting household visits.**

- **Less re-entry.** Use a spoken or typed note as the starting point for structured fields.
- **Easier review.** Check the source wording and correct values before saving.
- **Clearer follow-ups.** See pending dates in history and due or overdue tasks in the daily briefing.

*Speaker note:* These are intended benefits. Time saved and worker usability are pilot measures, not observed outcomes.

## 3. Product workflow and innovation

**Review the evidence before saving.**

1. **Capture** a visit by voice or text.
2. **Extract** a draft and show verbatim excerpts and their sources when available.
3. **Review** missing and uncertain fields, correct values, and check the read-back.
4. **Confirm** the beneficiary and save the visit and follow-up.

**Fictional example:** “BP 118/78, BP 124/82.” The draft withholds the blood pressure and blocks saving until the worker enters a valid correction.

*Speaker note:* A quote supports review. The worker still decides what to confirm.

## 4. Extraction benchmark and safety

**The same 40 synthetic cases scored higher after tuning.**

Eight cases each in English, Hindi, Kannada, Hinglish and Kanglish.

| Deterministic metric | Baseline | After fixes |
| --- | ---: | ---: |
| Exact fields, including blanks | 97.1% (466/480) | 100% (480/480) |
| Correct stated fields | 85.6% (83/97) | 100% (97/97) |
| Exact follow-up date sets | 95% (38/40) | 100% (40/40) |
| Service false positives | 1/264 | 0/264 |

**Evaluation boundary:** The same cases informed the fixes. Performance on unseen transcripts and real audio remains unmeasured. Clinical validation is pending.

**Safety:** Server-held clarification blockers require correction and an explicit confirmed save.

*Speaker note:* In the historical optional Groq run, the pipeline accepted 7 of 40 responses and fell back to deterministic extraction for 33. See the [baseline](../backend/evaluation/RESULTS.md) and [after-fix report](../backend/evaluation/RESULTS_AFTER.md).

## 5. Technical architecture and reproducibility

**Run the full demo locally without a key.**

**React and Vite → FastAPI → SQLite.** The browser handles capture and review. FastAPI extracts and validates drafts. SQLite stores pending drafts with transcripts and confirmed records.

Deterministic extraction is the default. Optional Groq sends the transcript to the provider. Use fictional data only.

```sh
docker compose up --build -d --wait
```

Open `http://127.0.0.1:3000`. Verified **90 backend tests** and **70 frontend tests**. CI checks both suites, the production build, OpenAPI snapshots and a keyless Docker smoke test.

*Speaker note:* The demo runs from a fresh clone with Docker Compose. See the [setup guide](../README.md) and [CI workflow](../.github/workflows/ci.yml).

## 6. Future scope and pilot roadmap

**Validate the workflow before field use.**

1. **Measure on unseen cases.** Freeze new labels before testing. Include real speech only under an approved evaluation protocol.
2. **Run a supervised simulation.** Use fictional scenarios to measure time to a confirmed save, correction burden and follow-up task completion.
3. **Set the field-pilot gates.** Require privacy and security review, identity and role-based access, and a defined consent and retention process before using real records.

**Deferred:** Offline sync, production access controls and health-registry integration.

*Speaker note:* The next milestone is a supervised workflow evaluation with clear measures and an explicit go/no-go decision.
