# ASHA Saathi: Fresh-Start Docker Verification Runbook

> **Purpose:** This verification checklist confirms that the containerized application builds, initializes without credentials, serves both frontend and API on port 3000, preserves data across restarts, and handles SPA client routing.
>
> **Reviewer Instruction:** Follow each step in order on a clean machine or fresh clone. Leave all checkboxes and test result cells blank for manual evaluation during runtime verification. Do not pre-fill any passes.

---

## 1. Prerequisites Check

| Check ID | Verification Step | Expected Result | Pass / Fail | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **D-01** | Docker engine status | `docker --version` returns $\ge 24.0$; `docker compose version` returns $\ge 2.20$. | [ ] | |
| **D-02** | Clean clone | Repository cloned into fresh directory: `git clone <repo-url> fresh-test && cd fresh-test`. | [ ] | |
| **D-03** | Port availability | Port 3000 is unoccupied: `lsof -i :3000` returns no active processes. | [ ] | |
| **D-04** | Zero `.env` dependency | Confirm no `.env` or `.env.local` file exists in repo root: `ls -a .env*` returns nothing. | [ ] | |

---

## 2. Build & Startup Verification

| Check ID | Action | Expected Result | Pass / Fail | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **D-05** | Build and start container | Run `docker compose up --build -d` from repo root. | Build completes without exit errors; exits with status 0. | [ ] | |
| **D-06** | Service health status | Run `docker compose ps`. | Service `app` shows status `Up` and `healthy`. | [ ] | |
| **D-07** | Backend health endpoint | Run `curl -i http://localhost:3000/api/health`. | HTTP 200 OK; JSON returns `{"status":"healthy","database":"connected"}`. | [ ] | |
| **D-08** | Web app loading | Open `http://localhost:3000` in browser. | ASHA Saathi mobile dashboard renders (NOT default Nginx/FastAPI JSON). | [ ] | |
| **D-09** | Keyless demo badge | Inspect top of page at `http://localhost:3000`. | Amber persistent banner displays: `DEMO MODE: Keyless deterministic extraction active`. | [ ] | |

---

## 3. End-to-End Workflow Verification

| Check ID | Action | Expected Result | Pass / Fail | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **D-10** | Spoken daily briefing | Click **"🔊 Read Today's Follow-ups Aloud"** on Dashboard. | Calls `GET /api/briefing`; briefing card displays and audio speaks. | [ ] | |
| **D-11** | Open Record screen | Click **"🎙️ Record Visit"** to navigate to `/record`. | Microphone capture area, sound meter, and transcript box appear. | [ ] | |
| **D-12** | Load test transcript | Click preset button **"Sunita Devi: ANC"**. | Transcript populates with Sunita Devi visit text. | [ ] | |
| **D-13** | Extract structured draft | Click **"Proceed to Review & Confirm →"**. | Navigates to `/confirm`; calls `POST /api/visits/extract`; fields populated. | [ ] | |
| **D-14** | Beneficiary match | Review **Beneficiary Match & Selection** card. | Sunita Devi (#BEN-101) identified; radio button selected; confirmation checkbox checked. | [ ] | |
| **D-15** | Tap-to-edit correction | Tap **Maternal Weight (54 kg)**, change to `56 kg`, tap **"Update Field"**. | Value updates to `56 kg`; tagged `✏️ Corrected by worker`; read-back updates. | [ ] | |
| **D-16** | Confirm and save | Tap **"Confirm and Save Health Record"**. | Calls `POST /api/visits`; returns HTTP 200/201; green success screen displays. | [ ] | |
| **D-17** | Timeline verification | Click **"👤 View Beneficiary Profile & History"**. | Navigates to `/beneficiary/BEN-101`; new visit appears with 56 kg and BP 120/80. | [ ] | |

---

## 4. SQLite Volume Persistence Check

| Check ID | Action | Expected Result | Pass / Fail | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **D-18** | Stop container | Run `docker compose down` (WITHOUT `-v` flag). | Containers stop gracefully; `asha_saathi_data` volume is preserved. | [ ] | |
| **D-19** | Restart container | Run `docker compose up -d`. | Container restarts in $< 5$ seconds without rebuilding. | [ ] | |
| **D-20** | Data retention check | Open `http://localhost:3000/beneficiary/BEN-101`. | Previously saved visit record is STILL present in history timeline. | [ ] | |

---

## 5. Single-Port SPA Routing & Deep Links

| Check ID | Action | Expected Result | Pass / Fail | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **D-21** | Refresh on `/record` | Navigate to `http://localhost:3000/record` and press browser reload (F5 / Cmd+R). | Page reloads Record screen cleanly; does NOT return 404 or backend JSON. | [ ] | |
| **D-22** | Refresh on `/confirm` | Navigate to `http://localhost:3000/confirm` and press browser reload. | Page reloads Confirm screen cleanly; does NOT return 404. | [ ] | |
| **D-23** | Deep link to beneficiary | In a new private tab, open `http://localhost:3000/beneficiary/BEN-101`. | Beneficiary profile loads directly from URL without prior session state. | [ ] | |

---

## 6. Failure Diagnostics & Artifact Capture

If any step fails, capture the following artifacts before contacting Person 2:

1. **Container Logs:**
   ```sh
   docker compose logs app > /tmp/docker_app_logs.txt
   tail -n 100 /tmp/docker_app_logs.txt
   ```
2. **Browser Console Output:**
   - Open Developer Tools (`F12` $\rightarrow$ Console tab).
   - Screenshot or copy all red error lines and unhandled rejection traces.
3. **Failing Network Request:**
   - In Developer Tools $\rightarrow$ Network tab, filter by `Fetch/XHR`.
   - Click the failing request (`/api/...`).
   - Copy the Request Headers, Request Payload, Response Headers, and Response JSON.
