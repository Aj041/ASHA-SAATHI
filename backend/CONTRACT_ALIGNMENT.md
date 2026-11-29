# Frontend and backend integration

The authoritative JSON shapes are in the [API contract](API_CONTRACT.md) and [OpenAPI document](openapi.json). The frontend adapts them in [its API client](../frontend/src/api/client.js). Local startup settings are in the [project README](../README.md#develop-locally).

## Extraction and evidence

1. Send the original transcript, a supported language code, and an optional visit date to `POST /api/visits/extract`.
2. Keep the UUID `draft_id` and canonical `extracted_data` through review. Apply worker edits to structured values. Preserve the authoritative transcript, language, and visit date when saving.
3. Map `field_status` to the review UI. Use `field_evidence` for verbatim excerpts and `field_sources` for their origins. Use `extraction_source` for the overall mode. A Groq result can include deterministic fields. The absence of a quote is valid.
4. Combine both blood pressure values for display when present and usable. Preserve canonical uncertainty when either component or the combined blood pressure is blocked. Weight maps to `observations.weight_kg`. The review screen shows the first follow-up date when available.
5. Treat `category` as the canonical field. A review-screen visit-type label is presentation text. The backend has no `visit_type` field.

## Save and retry

Submit `{draft_id, visit, confirmed, create_beneficiary}` to `POST /api/visits`. Use explicit worker confirmation and set `create_beneficiary` only for a deliberate new profile. The server uses the persisted clarification list even if the client clears its copy. Conflicting blood pressure and weight require valid corrections.

A successful draft save returns HTTP 201 and the saved visit, integer beneficiary ID, and follow-ups. All writes and draft consumption share one transaction. For `draft_expired` or `unknown_draft`, re-extract and review again. After a timeout or `draft_consumed`, check history before creating a new draft. Compose enables strict draft enforcement by default. Direct backend runs can still accept legacy saves without a draft ID when `REQUIRE_EXTRACTION_DRAFT=false`. Those saves bypass the extraction blocker and replay safeguards.

## Other endpoints

| Endpoint | Integration details |
| --- | --- |
| `GET /api/beneficiaries` | Accepts `name` or the compatibility alias `q`. Backend IDs are integers. Suggestions never auto-select or merge records. |
| `GET /api/beneficiaries/{id}/history` | Returns the beneficiary and confirmed visits with associated follow-ups. |
| `GET /api/followups` | Supports `status`, `due_date`, and `beneficiary_id` filters. Omit the status filter to request all statuses. |
| `PATCH /api/followups/{id}` | Accepts `pending`, `completed`, or `cancelled` in the status field. |
| `GET /api/briefing` | Returns pending follow-ups due today or overdue using the Asia/Kolkata date. |

## Schema verification

From `backend/` in the Python environment:

```sh
python check_openapi.py
```

After an intentional contract change, run `python check_openapi.py --write` to regenerate the backend schema and frontend snapshot together. CI fails on drift against FastAPI. Use fictional data when trying requests through the interactive docs. CORS permits the documented browser origins and the API has no production identity or access controls.
