# ASHA Saathi API contract

Base URL: `http://localhost:8000`  
Interactive Swagger UI: `http://localhost:8000/docs`

All JSON uses `snake_case`. Dates use `YYYY-MM-DD`; timestamps are ISO 8601. Error responses use FastAPI's shape, for example `{"detail":"Beneficiary not found"}`. Request validation errors return HTTP 422 with a `detail` array containing `loc`, `msg`, and `type`. Unexpected API failures return a generic HTTP 500. API bodies over 256 KiB return HTTP 413 with `{"detail":"Request body too large"}`, including for streamed uploads.

Use fictional data only. This prototype has no production authentication or authorization. Anyone who can reach the API can access records. Docker Compose binds to loopback by default. Extraction creates a temporary SQLite draft, confirmed visits retain transcripts, and Groq mode sends transcripts to the configured third-party provider.

## Shared values and workflow

- Languages: `en-IN`, `hi-IN`, `kn-IN` (default `en-IN`).
- Beneficiary categories: `pregnant`, `newborn`, `child`, `postpartum`, `other` (default `other`).
- The backend has no `visit_type` field. Extraction returns the existing nullable `category` field; it is not required by the extraction schema. Terms such as ANC or PNC do not by themselves establish a category, and no visit-type/schema migration is implied.
- Follow-up statuses: `pending`, `completed`, `cancelled` (default `pending`).
- Saved beneficiary names and transcripts must contain non-whitespace text. Extraction may return a null beneficiary name until the worker identifies the person. Ages must be non-negative integers.
- Unknown observations must be `null` or omitted; the frontend must not infer missing values. `observations` accepts keys such as `systolic_bp`, `diastolic_bp`, `temperature_celsius`, `weight_kg`, `pregnancy_month`, and `pregnancy_weeks`, plus other observation keys.
- The intended flow is to collect a transcript, display extracted/corrected fields for the worker to review, and only save after explicit confirmation. Deterministic extraction is available at `POST /api/visits/extract`; it never writes to the database.
- Select an existing beneficiary by `beneficiary_id`. To create a new beneficiary, omit the ID and explicitly set `create_beneficiary: true`; the API always creates a separate record and never merges on name alone.

## Endpoints

### `GET /api/health` — implemented

No parameters.

Success `200`:

```json
{"status":"healthy","service":"ASHA Saathi Backend","database":"connected","version":"0.1.0"}
```

Database unavailable: `503` `{"detail":"Database is unavailable"}`.

### `GET /api/beneficiaries` — implemented

Optional query parameter `name` performs a partial SQLite `LIKE` search (SQLite's built-in case folding applies to ASCII). If there are no substring matches, queries of at least four characters may return up to five same-script fuzzy name matches with a `difflib` similarity score of at least `0.78`. `q` is accepted as a backward-compatible alias for the frontend branch. If both are present, `name` takes precedence. Empty results are `[]`. Search suggestions never select, merge, or link beneficiary records. Cross-script name matching (including transliteration between Latin and Indic scripts) is a known limitation and is not implemented.

Success `200`:

```json
[{"id":1,"name":"Anita Rao","age":26,"category":"pregnant","village":"Sample Village","created_at":"2026-11-28T10:00:00"}]
```

Fields: `id` integer, `name` string, `age` nullable integer, `category` enum, `village` nullable string, `created_at` timestamp.

### `POST /api/visits` — implemented

Requires a confirmed draft. `visit` is structured visit data; `confirmed` must be `true`; `create_beneficiary` is optional and defaults to `false`, and must be `true` when `beneficiary_id` is absent.

Request:

```json
{
  "confirmed": true,
  "create_beneficiary": true,
  "visit": {
    "beneficiary_name":"Anita Rao","age":26,"category":"pregnant","village":"Sample Village",
    "visit_date":"2026-11-28","language":"en-IN","transcript":"Synthetic visit note",
    "observations":{"systolic_bp":null,"weight_kg":null},"services":["counselling"],
    "notes":null,"followups":[{"due_date":"2026-12-05","reason":"Scheduled follow-up"}]
  }
}
```

For an existing beneficiary, include `beneficiary_id` in `visit` and omit `create_beneficiary` or leave it false. `beneficiary_name` may be null for an existing ID, but is required when creating a new beneficiary. Optional `age`, `category`, `village`, and `notes` may be null or omitted; observations, services, and followups default to empty collections. Each follow-up needs `due_date` and non-empty `reason`.

Success `201`:

```json
{
  "visit":{"id":7,"beneficiary_id":1,"visit_date":"2026-11-28","transcript":"Synthetic visit note","language":"en-IN","observations":{"systolic_bp":null,"weight_kg":null},"services":["counselling"],"notes":null,"confirmed":true,"created_at":"2026-11-28T10:00:00"},
  "beneficiary_id":1,
  "followups":[{"id":3,"visit_id":7,"beneficiary_id":1,"beneficiary_name":"Anita Rao","due_date":"2026-12-05","reason":"Scheduled follow-up","status":"pending"}]
}
```

Errors: `400` when confirmation is false or new-beneficiary creation is not explicitly selected; `404` when `beneficiary_id` does not exist; `422` for invalid fields. All inserts occur in one transaction.

### `GET /api/beneficiaries/{id}/history` — implemented

Returns beneficiary and confirmed visits newest first. Visit objects include `id`, `beneficiary_id`, `visit_date`, `transcript`, `language`, decoded `observations`, decoded `services`, `notes`, `confirmed`, `created_at`, and associated `followups` (`id`, `visit_id`, `due_date`, `reason`, `status`, `created_at`).

Success `200`:

```json
{"beneficiary":{"id":1,"name":"Anita Rao","age":26,"category":"pregnant","village":"Sample Village","created_at":"2026-11-28T10:00:00"},"visits":[]}
```

Unknown beneficiary: `404` `{"detail":"Beneficiary not found"}`.

### `GET /api/followups` — implemented

Optional filters: `status` (supported status), `due_date` (`YYYY-MM-DD`), `beneficiary_id` (positive integer). Filters combine with AND. Results include beneficiary names and sort by due date ascending.

Success `200`:

```json
[{"id":3,"visit_id":7,"beneficiary_id":1,"beneficiary_name":"Anita Rao","due_date":"2026-12-05","reason":"Scheduled follow-up","status":"pending"}]
```

No matches: `[]`. Invalid filters: `422`.

### `PATCH /api/followups/{id}` — implemented

Request: `{"status":"completed"}`. Status is required and must be `pending`, `completed`, or `cancelled`.

Success `200`: the updated follow-up object in the same shape as `GET /api/followups`.

Errors: `404` `{"detail":"Follow-up not found"}`; `422` for invalid status/body.

### `GET /api/briefing` — implemented

No parameters. Uses today's date in `Asia/Kolkata` and returns only pending follow-ups due today or overdue in the relevant records.

Success `200`:

```json
{"current_date":"2026-11-28","due_today_count":1,"overdue_count":0,"followups":[{"id":3,"visit_id":7,"beneficiary_id":1,"beneficiary_name":"Anita Rao","due_date":"2026-11-28","reason":"Scheduled follow-up","status":"pending"}],"briefing_text":"You have 1 pending follow-up(s) due today and 0 overdue."}
```

The text is a scheduling summary for text-to-speech, not medical advice.

### `POST /api/visits/extract` - deterministic demo and optional Groq AI modes

Request: `{"transcript":"Anita, age 25, pregnant, BP 118/78, weight 54 kg, follow-up tomorrow.","language":"en-IN","visit_date":"2026-11-28"}`. `language` defaults to `en-IN`; `visit_date` is optional. Transcript is required and non-empty.

Success `200`:

```json
{
  "draft_id":"a2e6b0ba-55f5-4b5f-85ad-d97ee6a1b46d",
  "extracted_data":{"beneficiary_id":null,"beneficiary_name":"Anita","age":25,"category":"pregnant","village":null,"visit_date":"2026-11-28","language":"en-IN","transcript":"Anita, age 25, pregnant, BP 118/78, weight 54 kg, follow-up tomorrow.","observations":{"systolic_bp":118,"diastolic_bp":78,"weight_kg":54.0},"services":[],"notes":null,"followups":[{"due_date":"2026-11-29","reason":"Follow-up"}],"unresolved_fields":[]},
  "field_status":{"beneficiary_name":"stated","beneficiary_id":"missing","age":"stated","category":"stated","village":"missing","observations.systolic_bp":"stated","observations.diastolic_bp":"stated","observations.weight_kg":"stated","observations.temperature_celsius":"missing","observations.pregnancy_month":"missing","observations.pregnancy_weeks":"missing","observations.vaccination_status":"missing","services":"missing","followups":"stated","services.iron_tablets":"missing","services.folic_acid_tablets":"missing","services.vaccination":"missing","services.weight_measured":"missing","services.blood_pressure_measured":"missing","services.counselling":"missing","services.home_visit":"missing"},
  "missing_fields":[],"clarification_questions":[],
  "needs_clarification":false,"confirmation_text":"Beneficiary: Anita. Category: pregnant. Age: 25. Blood pressure: 118/78. Weight: 54.0 kg. Next follow-up: 2026-11-29. Please review and confirm; this has not been saved.","mode":"demo","is_demo_mode":true
}
```

The deterministic extractor remains the baseline. When `AI_ENABLED=true` and a Groq key is configured, the backend requests structured JSON from Groq, validates it with Pydantic, and accepts only values backed by exact transcript excerpts and field-specific evidence checks. A validated provider result returns `mode: "ai"` and computed `is_demo_mode: false`; missing configuration, provider failures, malformed output, or unsupported evidence return the deterministic result with `mode: "demo"` and `is_demo_mode: true`. A missing beneficiary name is returned as `null` and appears in `missing_fields`. Ambiguous or conflicting values are omitted from `observations`, listed in `missing_fields`, copied into `extracted_data.unresolved_fields`, and accompanied by `clarification_questions`. Optional details that are not mentioned can remain null or empty without a question.

Follow-up parsing supports explicit relative phrases such as `eradu vara nantara` (two weeks later) and `agle mahine 5 tareekh` (the fifth of next month) when associated with a next-visit/follow-up cue. Relative dates are anchored to the supplied `visit_date`, or the current Asia/Kolkata date when it is omitted. Invalid calendar dates and incomplete or out-of-range measurements are left unset and request clarification; the extractor does not provide clinical advice. This phrase support is intentionally limited and is not general multilingual date understanding.

`field_status` is an additive path-to-status map. `stated` means deterministic rules or AI evidence validation found explicit transcript support; it does not mean worker-confirmed or clinically verified. `uncertain` means a value needs review due to ambiguity or conflict. `missing` means no supported value was extracted. These statuses describe transcript-extracted fields, not `language`, `transcript`, or `visit_date`; the visit date is supplied by the request or defaults to the current India date. For draft-based saves, the server uses its persisted blocker list; the client's `unresolved_fields` does not clear those blockers.

Supported English baseline includes explicit age, name, category, village and beneficiary ID phrases; pregnancy months/weeks; numeric or common spoken blood pressure; weight with kg; temperature with Celsius; explicitly completed or negated services; and relative follow-up intervals plus ISO and day/month/year dates. Relative dates use `visit_date`, or the current `Asia/Kolkata` date when omitted. Ambiguous slash dates trigger clarification.

The extraction response also includes optional provenance metadata. The response-level field `extraction_source` is either `deterministic` or `groq`, consistent with `mode`. The `field_evidence` map uses `field_status` paths and contains verbatim transcript excerpts for retained values when an excerpt can be tied to the field. The `field_sources` map identifies the extractor that supplied each evidenced value, including deterministic fields retained in a Groq response. An absent entry means supporting evidence was unavailable or the field was withheld. These maps carry no confidence scores.


Hindi and Kannada support is phrase-based and limited to included dictionaries for common category, age, pregnancy, blood-pressure, weight/temperature labels, service and follow-up phrases. Native digits and selected common number words are recognized. Code-mixed English/Hindi and English/Kannada pregnancy durations work when an explicit month or week term and pregnancy descriptor are present; a separate follow-up clause does not replace that duration. Comma-delimited Indic names are read using Unicode letter and combining-mark categories and NFC normalization, preserving the original script. This is not unrestricted speech understanding: unsupported expressions stay unextracted and may prompt a beneficiary or field clarification. Confirmation text is localized for supported summary fields; some specific clarifications may still use English.

The frontend should retain `draft_id` and the original transcript, let the worker correct `extracted_data`, keep unknown values null, and resolve every listed clarification before saving. Submit the same draft ID with the corrected draft to `POST /api/visits` and `confirmed: true`; include `create_beneficiary: true` only when the worker explicitly chooses a new beneficiary. Extraction stores only a temporary draft; it never creates beneficiaries, confirmed visits, or follow-ups.

### Confirmation integrity limitation

`confirmed` remains a client assertion and cannot prove that a worker reviewed the values. During frontend migration, saves without `draft_id` remain an unprotected legacy path. Set `REQUIRE_EXTRACTION_DRAFT=true` to reject those requests. Draft IDs protect against blocker removal and replay but do not provide authentication or worker identity.

## Browser CORS

The backend allows `http://localhost:5173` and `http://127.0.0.1:5173` by default, with GET/POST/PATCH and Accept/Content-Type headers. `CORS_ORIGINS` can specify additional comma-separated development origins. Credentials are not enabled. CORS does not authenticate API users; keep this unauthenticated prototype on a trusted local network and use synthetic records only.
# Extraction drafts and confirmed saves

## Optional Groq extraction

The Groq provider uses the official Python SDK and JSON Object Mode (`response_format: {"type":"json_object"}`), then validates the JSON with the local Pydantic candidate schema and evidence checks. Its default model is `openai/gpt-oss-20b`. No new frontend request or response fields are required; the existing extraction response uses `mode` and `is_demo_mode` to report the active result. Draft IDs and server-side save validation are unchanged.

Set `AI_ENABLED=true`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-20b`, and `AI_TIMEOUT_SECONDS=8` in `backend/.env` (copy `backend/.env.example`). Install the official SDK through the pinned `requirements.txt`. AI is disabled by default. With AI disabled or the key missing, startup and extraction remain keyless and deterministic. Timeouts (bounded to 0.5–60 seconds), rate limits, SDK/network failures, invalid JSON/schema, and evidence failures fall back to deterministic extraction. No transcript is written to logs by this integration. When enabled, transcripts are sent to Groq for processing; use synthetic data for development and demos.

PowerShell setup from `backend`:

```powershell
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Edit .env: set AI_ENABLED=true and add your GROQ_API_KEY.
```

`mode: "ai"` means a Groq response passed Pydantic validation and included at least one verified claim; it remains `ai` when validated values happen to match deterministic extraction. `is_demo_mode` is computed from `mode`. Core values without exact quoted evidence, required field labels/units, or valid field constraints cause deterministic fallback. Unsupported optional service claims are discarded individually; they cannot invalidate supported AI fields or be persisted. Explicit value disagreements become uncertain clarification blockers. This is conservative extraction validation, not clinical verification.

Fallback diagnostics log only a reason code (for example `ai_disabled`, `missing_api_key`, `sdk_missing`, `timeout`, `rate_limit`, `invalid_json`, `invalid_schema`, `unsupported_evidence`, or `merged_output_validation_failed`). They never include the key, transcript, exception text, or generated field values.

`POST /api/visits/extract` now persists a temporary extraction draft and adds `draft_id` (UUID string) to the existing response. It does not create a beneficiary, visit, or follow-up. Drafts expire after 30 minutes by default; set `EXTRACTION_DRAFT_TTL_SECONDS` to an integer from 60 to 86400. Timestamps are UTC and timezone-aware. Expired rows are cleaned up during later extraction requests. Successful saves clear the draft transcript and extraction payload while retaining a small replay marker for seven days.

Example extraction response (existing fields omitted here only for brevity):

```json
{"draft_id":"0a2c9148-0aa5-4fb3-9c2c-7978d5406e26","extracted_data":{"beneficiary_name":"Anita","transcript":"Anita, BP 120/80","unresolved_fields":[]},"field_status":{"beneficiary_name":"stated"},"missing_fields":[],"clarification_questions":[],"needs_clarification":false,"confirmation_text":"...","mode":"demo","is_demo_mode":true}
```

For extraction-based saving, send the same `draft_id` with the corrected `visit`, `confirmed: true`, and `create_beneficiary` when applicable. Preserve `visit.transcript` exactly as returned; edits belong in structured fields. The server derives blockers from stored extraction data, ignoring client edits to `unresolved_fields`; each blocker must have a valid value. Pydantic validates the complete visit, including dates and follow-up values. Workers may correct previously extracted values as well as uncertain ones. The server does not infer diagnoses or recommendations.

```json
{"draft_id":"0a2c9148-0aa5-4fb3-9c2c-7978d5406e26","visit":{"beneficiary_name":"Anita Rao","beneficiary_id":null,"age":26,"category":"pregnant","village":null,"visit_date":"2026-11-28","language":"en-IN","transcript":"Anita, BP 120/80","observations":{"systolic_bp":122,"diastolic_bp":82},"services":[],"notes":null,"followups":[],"unresolved_fields":[]},"confirmed":true,"create_beneficiary":true}
```

Draft save errors use `{"detail":{"code":"...","message":"..."}}`: `unknown_draft` (404; re-extract), `draft_expired` (410; re-extract and review), `draft_consumed` (409; fetch saved state/history instead of retrying), `transcript_mismatch` (422; restore original transcript), `unresolved_clarification` (422; correct the listed fields), `invalid_correction` (422; restore authoritative language/date), `invalid_beneficiary` (400 when creation confirmation is missing, 404 for an unknown selected beneficiary), and `unconfirmed_save` (400; review and confirm). Invalid structured models return FastAPI 422 validation details. Failed validation or database work rolls back the draft claim and all visit records. Repeated successful submissions get 409 and cannot create duplicate visits.

`draft_id` remains optional temporarily for backward compatibility. Requests without it use the legacy direct-save path and are not protected by server-tracked extraction blockers or replay protection. This is an explicit integrity bypass. After Person 1 integrates draft state, make `draft_id` required for extraction saves; retain a separate, clearly identified manual-entry review flow if needed. `confirmed` represents client assertion and does not prove worker identity or human review.

Set `REQUIRE_EXTRACTION_DRAFT=true` to reject saves without a draft ID (`draft_required`, 400). The default is `false` for the frontend transition period; only server environment configuration controls this behavior. Draft related codes currently use `draft_expired` and `draft_consumed` for compatibility with this contract (some client SDKs may call these `expired_draft` and `consumed_draft`). A server detected invalid structured correction returns `invalid_correction`; malformed Pydantic fields retain FastAPI's standard 422 response.

Frontend handoff: retain `draft_id`, original `transcript`, and the structured `extracted_data` in screen state from extraction through correction and save. Send the same ID and transcript on save; corrected values replace structured fields. On expiry, re-extract and repeat review. On consumed response, do not submit again.
