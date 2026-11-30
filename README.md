# ASHA Saathi (आशा साथी / ಆಶಾ ಸಾಥಿ)

ASHA Saathi is a voice-first documentation and follow-up prototype for Accredited Social Health Activists (ASHAs). A worker dictates, types, or pastes a visit transcript, reviews the extracted draft, selects or creates a beneficiary, and explicitly confirms the visit. The dashboard shows due and overdue follow-ups. The app is for **fictional data only** and has **no production authentication or authorization**.

## Architecture

```mermaid
flowchart LR
    B["React and Vite browser app"] -->|"Original transcript"| A["FastAPI"]
    A --> D["Deterministic extraction"]
    A -.->|"Optional transcript processing"| G["Groq"]
    A -->|"Temporary extraction draft"| S["SQLite"]
    B -->|"Confirmed corrections and draft ID"| A
    A -->|"Atomic beneficiary, visit and follow-up save"| S
    S -->|"History and briefing via API"| B
```

- The browser provides speech recognition, text input, editable review, and spoken read-back. It keeps unsaved edits in session storage.
- FastAPI validates extraction and save requests. The Docker image serves the compiled frontend and API on the same origin.
- SQLite stores server-side drafts, beneficiaries, confirmed visits, and follow-ups. Extraction alone creates only a temporary draft.

## Start with Docker

Install Docker Engine or Docker Desktop with Compose v2. From the repository root, use a shell with `AI_ENABLED` unset or set to `false` for a keyless run. A clean checkout needs no environment file.

```sh
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

Open [the app](http://127.0.0.1:3000) or [interactive API docs](http://127.0.0.1:3000/docs). The health response includes `"status":"healthy"` and `"database":"connected"`. On Windows PowerShell, use `curl.exe` for these curl commands.

| Command | Effect |
| --- | --- |
| `docker compose logs --tail=100 app` | Show recent application logs. |
| `docker compose stop` and `docker compose start` | Pause and restart the existing container. |
| `docker compose down` | Remove the containers and preserve the named volume. |
| `docker compose up -d --wait` | Start again with the same project and volume. |
| `docker compose down -v` | Permanently delete the Compose project's stored SQLite data. Use only for an intentional demo reset. |

Compose uses the `asha_saathi_data` volume mounted at `/data`. The database is `/data/asha_saathi.db`. A different Compose project name gets a separate volume. Outside Docker the default is `backend/data/asha_saathi.db`. To use a different directory, set `DATA_DIR`. A relative `DATA_DIR` resolves from `backend/`.

## Develop locally

Use Python 3.12 and Node.js 22 to match CI and Docker. In a backend terminal:

```sh
cd backend
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

On Windows PowerShell, from `backend/` use `py -3.12 -m venv .venv` to create the environment. If Python 3.12 is already on PATH, `python -m venv .venv` also works. Run the two install/start commands with `./.venv/Scripts/python.exe` in place of `python`.

In a separate frontend terminal, create `frontend/.env.local` with the following settings for real backend requests:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCKS=false
VITE_USE_MOCK_API=false
```

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the Vite app](http://127.0.0.1:5173). The backend allows the two local development origins on port 5173 by default. Without a flag set to `false`, the frontend uses in-memory mocks. The Docker image sets both flags to `false` and uses a same-origin API URL. See [frontend development notes](Docs/README_FRONTEND.md) for production build settings.

## Extraction, evidence, and saves

Deterministic extraction is the default backend mode. It uses supported phrases and explicit numeric formats in English, Hindi, Kannada, and selected code-mixed input. An unclear measurement can be withheld and flagged for clarification. Supported relative follow-up dates use the supplied visit date or the current date in `Asia/Kolkata` when it is omitted.

- `field_status` reports `stated`, `uncertain`, or `missing` by canonical field path.
- `field_evidence` contains verbatim supporting transcript excerpts when available. `field_sources` identifies the extractor for each evidenced value.
- `extraction_source` identifies the overall result as `deterministic` or `groq`. A Groq result can retain fields supplied by the deterministic extractor. The UI shows source labels with their evidence. The response carries no confidence scores.
- A confirmed save uses the original transcript, draft ID, and corrected fields. Server-tracked clarification blockers survive changes to the client's blocker list. The server rejects expired drafts and repeat submissions of a consumed draft. Beneficiary, visit, follow-up, and draft-consumption writes share one transaction.

Drafts expire after 30 minutes by default. The backend reads `EXTRACTION_DRAFT_TTL_SECONDS` directly from its environment and accepts values from 60 to 86,400. Compose defaults to `REQUIRE_EXTRACTION_DRAFT=true`. Direct backend runs default to `false` for legacy compatibility. Saves without a draft ID in legacy mode bypass server-tracked extraction blockers and replay protection. See the [API contract](backend/API_CONTRACT.md).

### Optional Groq

For Docker, put these settings in an ignored root `.env` or export them in the shell that invokes Compose. For direct backend development, use the shell environment or an ignored `backend/.env` based on [the example](backend/.env.example). Shell values take precedence over the local file.

```dotenv
AI_ENABLED=true
GROQ_API_KEY=<your key>
GROQ_MODEL=openai/gpt-oss-20b
AI_TIMEOUT_SECONDS=8
```

Restart the development backend or run `docker compose up -d --force-recreate app` after changing runtime settings. Groq receives the transcript, so use fictional data only. Missing keys, provider failures, and unsupported evidence trigger deterministic fallback. Keep the key in the backend runtime and out of Vite settings, Git, and build arguments.

## Tests and benchmark

The local verification run passed **90 backend tests and 70 frontend tests**. From the indicated directories:

| Directory | Command |
| --- | --- |
| `backend/`, in its Python environment | `python -m unittest discover -s tests` |
| `backend/` | `python check_openapi.py` |
| `backend/`, after an intentional schema change | `python check_openapi.py --write` |
| `backend/`, deterministic benchmark | `python -m evaluation.run` |
| `frontend/` | `npm test` |
| `frontend/`, with real-API Vite settings | `npm run build` |

[GitHub Actions](.github/workflows/ci.yml) runs both suites, the production build, the OpenAPI checks, and a keyless Docker smoke test on pushes and pull requests. CI caches pip and npm downloads. The smoke container uses disposable SQLite storage and cannot reach external providers.

The synthetic benchmark contains 40 manually labeled transcripts, eight each in English, Hindi, Kannada, Hinglish, and Kanglish.

| Deterministic metric | Baseline | After fixes |
| --- | ---: | ---: |
| Exact field slots, including blanks | 466/480 (97.1%) | 480/480 (100%) |
| Correct stated fields | 83/97 (85.6%) | 97/97 (100%) |
| Service false-positive rate | 1/264 (0.4%) | 0/264 (0%) |
| Exact follow-up date sets | 38/40 (95%) | 40/40 (100%) |

**The after-fix scores are benchmark-tuned.** The team used failures from those same 40 transcripts to improve the extractor and then reran the same cases. Performance on unseen data, live speech, and clinical workflows remains unmeasured. In the historical Groq-enabled run, only 7 of 40 provider responses were accepted and 33 fell back. Its aggregate scores matched that run's deterministic baseline. The [benchmark guide and reports](backend/evaluation/README.md) explain the scoring and fallbacks.

## Security and limitations

- Anyone who can reach the API can access or modify records. Keep the demo on loopback. Compose binds to `127.0.0.1` by default. `ASHA_BIND_HOST` is an explicit deployment override. CORS and draft IDs serve browser and save-integrity purposes respectively.
- The Docker app runs as a non-root user with a read-only root filesystem, dropped capabilities, and privilege escalation disabled. The backend limits API bodies to 256 KiB, omits raw request values from validation errors, and suppresses sensitive Groq debug logging. Docker disables access logs. Docker administrators can inspect container environment variables.
- Browser draft state is session-local. Server extraction also stores the pending draft and original transcript in SQLite. Clearing the browser draft does not delete the server copy. Expiry blocks saving, and a later extraction removes the expired row. A successful save clears the temporary payload and leaves a replay marker eligible for cleanup after seven days. The confirmed visit retains its transcript in SQLite.
- Speech recognition and voice availability depend on the browser, device, language setting, and network. The browser may use its own speech service. The sound meter shows microphone activity. Typing and pasting remain available.
- Phrase coverage, date parsing, and same-script name suggestions are limited. Some server clarification fields have no corresponding inline editor. If blocked, correct the source description and re-extract. Review all values before confirming.
- The prototype supports clerical recording and follow-up tracking. Offline synchronization, production identity and role-based access, operational audit trails, retention and backup workflows, health-registry integration, and independent clinical and security validation are deferred.

## Troubleshooting

| Symptom | Check or recovery |
| --- | --- |
| Docker will not start | Check `docker compose ps` and `docker compose logs --tail=100 app`. Verify the engine is running and port 3000 is available. |
| Local UI shows mock data or cannot reach the server | Check both Vite mock flags and the API URL, then restart Vite. First open `/api/health` on port 8000. |
| Groq is enabled but the result is deterministic | Check backend runtime settings and sanitized fallback reason codes. Restart or recreate the service after changing settings. |
| Save returns `draft_expired` or `unknown_draft` | Re-extract and review using a fresh draft. If a previous save timed out, check history before starting again. |
| Save returns `draft_consumed` | Refresh beneficiary history to verify the completed save. |
| Save reports `unresolved_clarification` | Correct the listed fields. For a blood pressure conflict, enter a complete reading. |
| Extraction returns HTTP 413 | Shorten the transcript or request body and submit again. |

See the [Docker runbook](Docs/DOCKER_CHECK.md), [manual verification checklist](Docs/FINAL_CHECK.md), and [frontend/API integration notes](backend/CONTRACT_ALIGNMENT.md). The pitch, recording, submission, and prompt documents under `Docs/` are project artifacts. Use the runbooks above for current operational instructions.
