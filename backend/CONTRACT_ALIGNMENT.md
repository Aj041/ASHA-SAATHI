# Frontend/backend contract alignment

Inspection was performed against remote branch `origin/feature/frontend` at commit `84a053dd3d76f855dbb8372769e806986886aa75`. It was fetched into Git's remote tracking ref; no branch was checked out or merged. Frontend source files were inspected read-only.

## Endpoint comparison

| Endpoint | Frontend branch usage and shape | Backend behavior | Compatibility / resolution |
|---|---|---|---|
| `GET /api/health` | No API client function or screen consumer found. | `200` object with `status`, `service`, `database`, `version`; `503` with `detail` if DB unavailable. | No current conflict. Frontend may use this as a connectivity check. |
| `POST /api/visits/extract` | Client sends `{transcript, language}`. Mock contract returns `{is_demo_mode, fields, warnings}` where each field is `{value, status}`. Client returns the real response unchanged. | Accepts `{transcript, language?, visit_date?}`. Returns `extracted_data`, `field_status`, `missing_fields`, `clarification_questions`, `needs_clarification`, `confirmation_text`, `mode`, and computed `is_demo_mode`. | Request is compatible; backend's optional `visit_date` is additive. Response is structurally different. Keep the backend's structured draft and adapt it to the UI's `fields` view model in the frontend. Do not replace `extracted_data` or pretend values/statuses match without an adapter. |
| `POST /api/visits` | Client forwards `visitData`; the mock returns `{status, visit_id, message, visit}`. The current `ConfirmScreen` is static and does not call `saveVisit`, so the real request object is not demonstrated in this branch. | Requires `{visit, confirmed: true, create_beneficiary?}`. Returns HTTP `201` with `{visit, beneficiary_id, followups}`. Rejects non-empty `visit.unresolved_fields`. | Request and response differ from the mock shape. Before connecting the screen, build the documented wrapper and use backend response IDs. Do not add a guessed backend alias for an unobserved request. |
| `GET /api/beneficiaries` | Client sends `?q=...`; mock records use string IDs such as `BEN-101`, `village_or_ward`, descriptive categories, last visit date and phone. The client search calls `.toLowerCase()` on `id` and `village_or_ward`. | Returns an array of records with integer `id`, `name`, nullable `age`, enum `category`, nullable `village`, `created_at`. Search previously accepted `name`; it now also accepts `q` as an alias. | Query alias is implemented. The response shape and ID types still differ. Frontend should normalize the backend record to its display model and avoid calling `.toLowerCase()` on numeric IDs. `name` takes precedence if both query parameters are supplied. |
| `GET /api/beneficiaries/{id}/history` | Path matches, but the current screen is static. Mock history has string IDs, `visit_type`, `confirmed_fields`, and `confirmation_status`. | Path parameter is a positive integer in practice; returns `{beneficiary, visits}`. Visits use `observations`, `services`, boolean `confirmed`, and associated `followups`. Unknown ID returns `404`. | Top-level nesting is compatible; IDs and visit fields are not. Use integer backend IDs and map canonical visit fields for display. |
| `GET /api/followups` | Client sends `?status=pending`; mock IDs are strings and include extra `linked_visit_id` and `priority`. Dashboard labels this list “Today's Follow-ups.” | Returns an array with integer IDs, beneficiary name, reason, ISO `due_date`, and status. Supports `status`, `due_date`, `beneficiary_id`; sorts by due date. | The default `pending` filter works, but includes all pending dates. For a true today list, pass today's `due_date` or use `/api/briefing`. The client's real-mode `filter='all'` sends `status=all`, which backend rejects with `422`; call with an empty filter to omit status. Extra mock fields are not returned by backend. |
| `PATCH /api/followups/{id}` | Client forwards `updateData`; mock merges arbitrary properties. No update caller was found in the current screens. | Accepts `{status: "pending" | "completed" | "cancelled"}` and returns the updated follow-up; unknown ID is `404`, invalid status is `422`. | Align caller to send only the status object and use integer IDs. |
| `GET /api/briefing` | No client function or consumer found. | Returns India date, due-today and overdue counts, relevant pending follow-ups, and `briefing_text`. | No current conflict. It is suitable for the dashboard count and spoken summary after frontend integration. |

All backend dates are ISO `YYYY-MM-DD`; timestamps are ISO-compatible. Backend validation errors follow FastAPI's `{"detail": ...}` format, which the frontend client already handles for string details and serializes when `detail` is structured. Collection endpoints return arrays, history and briefing return objects.

## Frontend files inspected and checkpoint accuracy

Inspected `frontend/src/api/client.js`, `frontend/src/api/contract.js`, `frontend/src/screens/DashboardScreen.jsx`, `RecordScreen.jsx`, `ConfirmScreen.jsx`, `BeneficiaryScreen.jsx`, `frontend/src/App.jsx`, `frontend/.env.example`, `frontend/vite.config.js`, `frontend/src/config/languages.js`, and `Docs/person1/KNOWN_ISSUES_LANGUAGE_AND_NAMES.md` from the remote frontend branch.

The checked-in branch snapshot does **not** match every checkpoint claim in the request: `RecordScreen` shows a read-only sample transcript, `ConfirmScreen` shows fixed sample fields and links onward instead of extracting/saving, and `BeneficiaryScreen` is static. The actual `src/utils/codeSwitchParser.js` and the reported frontend test files were not present in the branch tree, and `package.json` has no test script. Therefore, language harmonization behavior and the reported 41 tests could not be independently inspected or verified. The issue document describes intended normalization and test coverage, not source present at this commit.

The frontend language identifiers (`en-IN`, `hi-IN`, `kn-IN`) match the backend. The backend preserves the source transcript and performs its own conservative extraction. Avoid applying an unreviewed frontend normalization a second time: Devanagari/Kannada marks, `का/के/की`, Kannada `ಅವರ`, `ANC`/`IFA`, BP separators, native digits and measurement units can alter name boundaries or numbers if rewritten blindly. Frontend harmonization should be display/input assistance only; send the original transcript and let the backend remain authoritative. The checked-in client does not currently call a harmonization utility.

## Extraction status metadata and demo mode

The backend now adds `field_status` without changing `extracted_data`. It maps canonical paths (for example `beneficiary_name`, `observations.systolic_bp`, and `services.vaccination`) to `stated`, `uncertain`, or `missing`. `stated` means a deterministic rule found explicit transcript support; it does not mean worker-confirmed or clinically verified. Conflicts and unsupported units are `uncertain`; absent optional values are `missing`. Service status `missing` means no supported completed service value; an explicit negation is represented separately in `observations.vaccination_status`.

The frontend's proposed `fields: {field: {value, status}}` object is not the same shape. Keep it as a frontend view model and adapt without replacing `extracted_data`. Suggested initial mapping:

- `beneficiary_name` from `extracted_data.beneficiary_name` and `field_status.beneficiary_name`.
- `visit_type` from `extracted_data.category`; translate backend enum values for display only.
- `blood_pressure` as a display string only when both systolic and diastolic values are present; status is uncertain if either BP path is uncertain, stated only if both are stated, otherwise missing.
- `maternal_weight` from `observations.weight_kg` and its status.
- `services_given` from the canonical `services` array; render it as a localized list rather than persisting it as free-form text.
- `next_follow_up_date` from the first `followups` item, if present.
- `visit_date` is request/system-context supplied rather than extracted transcript metadata; display it for worker review rather than labeling it as transcript-stated.

`is_demo_mode` is a computed field derived from `mode` (`demo` => true, `ai` => false), so they cannot drift. Future provider selection should set the existing `mode`; it should not hardcode the boolean separately. The current frontend mock's top-level `fields`/`warnings` contract remains mock-only and is not the backend real response.

## Confirmation integrity proposal

The current save guard trusts client-supplied `unresolved_fields` and `confirmed`. A client can omit/clear blockers and send `confirmed: true`; neither field proves a person reviewed the values. This is documented as a limitation and is not production-grade verification.

Minimal next-milestone safeguard, pending frontend agreement: extraction returns a random short-lived `draft_id`; the server stores the original transcript, extracted draft, unresolved paths, expiry and a one-time nonce. Save submits that `draft_id` plus the corrected structured draft. The server compares the correction to the stored draft, validates each server-tracked blocker was explicitly addressed, revalidates the full request, and consumes the nonce in the same transaction as persistence. Expired, replayed or mismatched drafts are rejected. A worker authentication/identity layer would still be required to establish who confirmed it. This milestone does not add that flow because it changes the frontend save contract.

## CORS and local integration

The backend defaults to the two explicit development origins `http://localhost:5173` and `http://127.0.0.1:5173`, allows only GET/POST/PATCH and Accept/Content-Type headers, and does not allow credentials. `CORS_ORIGINS` may add explicit comma-separated origins for a local network demo. CORS is a browser policy, not authentication. `localhost` resolves from the computer running the browser.

### Same computer

Terminal 1:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal 2, from the repository root:

```powershell
cd frontend
Copy-Item .env.example .env.local
# Set VITE_USE_MOCKS=false in .env.local; keep VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev -- --host 127.0.0.1
```

Open `http://localhost:5173`; inspect `http://localhost:8000/docs` and `http://localhost:8000/openapi.json`.

### Two laptops on the same Wi-Fi

Use only synthetic records. On the backend laptop, get its private Wi-Fi IPv4 address with `ipconfig`, then run:

```powershell
cd backend
$env:CORS_ORIGINS = "http://<frontend-laptop-ip>:5173"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

On the frontend laptop, set `VITE_API_BASE_URL=http://<backend-laptop-ip>:8000` and `VITE_USE_MOCKS=false` in `frontend/.env.local`, then run `npm run dev -- --host 0.0.0.0`. Open `http://<frontend-laptop-ip>:5173`. Allow the two development ports through the laptops' private-network firewalls only as needed. Do not forward ports on a router or expose this unauthenticated prototype to the public internet.

## OpenAPI and integration checklist

The checked-in `backend/openapi.json` was regenerated from the running FastAPI application's `app.openapi()` output. To regenerate after future schema changes, run from `backend`:

```powershell
.\.venv\Scripts\python.exe -c "import json; from pathlib import Path; from app.main import app; Path('openapi.json').write_text(json.dumps(app.openapi(), indent=2, ensure_ascii=False), encoding='utf-8')"
```

Person 1 can use `http://localhost:8000/docs` for interactive requests or import `backend/openapi.json` into an OpenAPI viewer. The app's `/openapi.json` is also generated by FastAPI.

Integration checklist:

1. Start backend and frontend in real mode; confirm `/api/health` reports database connected.
2. Confirm extraction sends original transcript plus selected language, consumes `extracted_data`, displays `field_status`, `mode`, and `is_demo_mode`, and retains `draft_id` for saving. Extraction may call Groq when enabled but only persists its short-lived draft, never a beneficiary/visit/follow-up.
3. Review all `uncertain` and `missing_fields` blockers; correct the canonical draft and clear corrected `unresolved_fields` before confirmation.
4. Save using `{visit, confirmed: true, create_beneficiary}`; verify HTTP 201 and use the returned integer IDs.
5. Exercise beneficiary search with `q` and `name`, history, follow-up status/date filters, status PATCH, and briefing.
6. Verify local CORS origins and JSON preflight; test both localhost origins.
7. Use synthetic data only and do not expose the unauthenticated service publicly.
# Extraction draft integration update

The backend returns an additive UUID `draft_id` from `POST /api/visits/extract` and persists the authoritative extraction, transcript, language, date, blocker paths, mode, and UTC expiry in `extraction_drafts`. It never creates confirmed records during extraction. The frontend must retain the ID and original transcript with the draft state and include both when saving. Submit corrected structured values and `confirmed: true`; server blocker tracking is independent of `unresolved_fields` supplied by the client. The endpoint accepts the optional field during this compatibility phase. `REQUIRE_EXTRACTION_DRAFT=true` enables server-side strict mode; default `false` preserves legacy request compatibility.

Optional extraction uses the official Groq Python SDK and Pydantic-validated JSON plus transcript-evidence checks. Configure `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-20b`), `AI_ENABLED` (default `false`) and `AI_TIMEOUT_SECONDS` (default `8`) in `backend/.env`, starting from `.env.example`. Groq failures or unverifiable output use the deterministic extractor and report `mode="demo"`; accepted AI output reports `mode="ai"`. The existing frontend response shape remains unchanged. When enabled, transcript text is sent to Groq; use synthetic transcripts for demo data.

Draft-based requests reject unknown, expired, consumed, or transcript-mismatched IDs and unresolved blockers with machine-readable `detail.code`. The draft is consumed in the same database transaction as beneficiary, visit, and follow-up writes. Replays receive 409. On expiry, repeat extraction and review; on consumed, display the already-saved result or refresh history. Legacy saves without `draft_id` remain operational by default but bypass this safeguard; enforcing draft IDs is pending frontend integration. Direct manual entry should receive an explicit review flow before legacy support is removed. Error codes are `unknown_draft`, `draft_expired`, `draft_consumed`, `transcript_mismatch`, `unresolved_clarification`, `invalid_correction`, `invalid_beneficiary`, `unconfirmed_save`, and (in strict mode) `draft_required`.
