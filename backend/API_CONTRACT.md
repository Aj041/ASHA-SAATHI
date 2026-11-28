# ASHA Saathi API contract

Base URL: `http://localhost:8000`  
Interactive Swagger UI: `http://localhost:8000/docs`

All JSON uses `snake_case`. Dates use `YYYY-MM-DD`; timestamps are ISO 8601. Error responses use FastAPI's shape, for example `{"detail":"Beneficiary not found"}`. Request validation errors return HTTP 422 with a `detail` array. The API currently has no authentication or authorization; do not expose it to untrusted networks or use real patient records.

## Shared values and workflow

- Languages: `en-IN`, `hi-IN`, `kn-IN` (default `en-IN`).
- Beneficiary categories: `pregnant`, `newborn`, `child`, `postpartum`, `other` (default `other`).
- Follow-up statuses: `pending`, `completed`, `cancelled` (default `pending`).
- Names and transcripts must contain non-whitespace text. Ages must be non-negative integers.
- Unknown observations must be `null` or omitted; the frontend must not infer missing values. `observations` accepts keys such as `systolic_bp`, `diastolic_bp`, `temperature_celsius`, `weight_kg`, `pregnancy_month`, and `pregnancy_weeks`, plus other observation keys.
- The intended flow is to collect a transcript, display extracted/corrected fields for the worker to review, and only save after explicit confirmation. Extraction is pending and responds with HTTP 501. The frontend may use the mock response below for UI development, but must label it as mock data and must not send it as real extraction output.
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

Optional query parameter `name` performs a partial SQLite `LIKE` search (SQLite's built-in case folding applies to ASCII). Empty results are `[]`.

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

For an existing beneficiary, include `beneficiary_id` in `visit` and omit `create_beneficiary` or leave it false. `beneficiary_name` remains required as part of the draft. Optional `age`, `category`, `village`, and `notes` may be null or omitted; observations, services, and followups default to empty collections. Each follow-up needs `due_date` and non-empty `reason`.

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

### `POST /api/visits/extract` — contract defined, implementation pending

Request: `{"transcript":"Synthetic spoken note","language":"hi-IN","visit_date":"2026-11-28"}`. `language` defaults to `en-IN`; `visit_date` is optional. Transcript is required and non-empty.

Planned response shape:

```json
{
  "extracted_data":{"beneficiary_id":null,"beneficiary_name":"","age":null,"category":null,"village":null,"visit_date":"2026-11-28","language":"hi-IN","transcript":"Synthetic spoken note","observations":{"systolic_bp":null,"diastolic_bp":null,"temperature_celsius":null,"weight_kg":null,"pregnancy_month":null,"pregnancy_weeks":null},"services":[],"notes":null,"followups":[]},
  "missing_fields":["beneficiary_name"],"clarification_questions":["Whose visit should this be recorded for?"],
  "needs_clarification":true,"confirmation_text":"Please review and correct the draft before saving.","mode":"demo"
}
```

**Mock data only:** the response above is an illustrative frontend fixture, not generated by this API. The endpoint currently returns `501` `{"detail":"Visit extraction is not implemented yet"}`. No extraction engine or AI output is currently provided.
