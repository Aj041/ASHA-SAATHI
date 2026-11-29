# ASHA Saathi (आशा साथी / ಆಶಾ ಸಾಥಿ)

> **Voice-First Documentation & Follow-Up Companion for Frontline Community Health Workers**  
> Built for Accredited Social Health Activists (ASHAs) delivering maternal and child healthcare across rural and urban India.

[![Docker Deployment](https://img.shields.io/badge/Docker-Single--Port%203000-0284c7?style=flat-square&logo=docker)](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/docker-compose.yml)
[![Frontend Tests](https://img.shields.io/badge/Frontend%20Tests-65%20Passing-10b981?style=flat-square)](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/frontend)
[![Zero-Cost Mode](https://img.shields.io/badge/Extraction-Keyless%20Deterministic%20Default-f59e0b?style=flat-square)](#3-extraction-modes--worker-in-the-loop-safeguard)
[![License](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)](LICENSE)

---

## 1. Problem & Core Vision

Over **1,000,000 ASHA workers** across India walk 5–10 kilometers daily delivering door-to-door maternal and child healthcare, but spend up to **3 hours every evening** manually transcribing field notes into physical ledgers and portals. Critical follow-up dates (ANC checkups, high-risk blood pressure tracking, immunization schedules) are buried across paper records, leading to delayed visits and administrative fatigue.

**ASHA Saathi** transforms this burden into a **30-second mobile voice verification**:
1. **Spoken Field Dictation:** Dictate in natural code-mixed Hinglish, Kannada, or Indian English, or tap fast preset scenarios.
2. **Instant Structured Extraction:** Medical terminology (BP, ANC, PNC, IFA tablets, weight) is parsed into structured fields in real time.
3. **Worker-in-the-Loop Audit:** Every value is displayed on an editable card. Workers can tap any measurement to correct it with instant read-back regeneration before committing.
4. **Beneficiary Resolution:** Resolves existing beneficiary profiles or registers new ones with zero automatic merges.
5. **Persistent History & Spoken Daily Briefings:** Saved records persist locally in SQLite; upcoming follow-ups are read aloud every morning using native device speech synthesis.

---

## 2. Quick Start: Single-Port Docker Deployment

The primary evaluation deployment runs frontend and backend from a single origin on port **3000** via Docker Compose.

### Prerequisites
- Docker Engine $\ge 24.0$ & Docker Compose v2

### One-Command Startup
From the repository root:
```sh
docker compose up --build -d
```

### Access Application
- **Mobile Web App:** [http://localhost:3000](http://localhost:3000)
- **Backend Health Check:** [http://localhost:3000/api/health](http://localhost:3000/api/health)
- **Interactive OpenAPI Docs:** [http://localhost:3000/docs](http://localhost:3000/docs)

```sh
# Verify container status
docker compose ps

# Check backend health
curl http://localhost:3000/api/health
```

### Zero-Key Default vs. Optional Groq AI Mode
- **Keyless Deterministic Mode (Default):** Runs immediately **without any `.env` file or API key**. Uses deterministic regex and clinical token rules.
- **Optional Groq LLM Acceleration:** To enable Groq-powered extraction, set environment variables in your shell or in a root `.env` file:
  ```sh
  AI_ENABLED=true
  GROQ_API_KEY=your_groq_api_key_here
  GROQ_MODEL=openai/gpt-oss-20b         # default
  AI_TIMEOUT_SECONDS=8                  # default
  ```

### Stopping the Deployment
```sh
# Stop containers while preserving SQLite database volume
docker compose down

# Stop containers and wipe the persistent database volume
docker compose down -v
```

---

## 3. Extraction Modes & Worker-in-the-Loop Safeguard

ASHA Saathi is built on the non-negotiable principle that **AI never commits health records automatically**:

| Feature | Keyless Deterministic Mode (Default) | Groq AI Assisted Mode (Optional) |
| :--- | :--- | :--- |
| **API Key Required** | ❌ None (zero cost, runs completely offline) | ✅ `GROQ_API_KEY` required |
| **UI Badge** | `⚙️ Keyless Deterministic Mode (Fictional Data Only)` | `🤖 Groq AI Assisted (Third-Party LLM • Fictional Data Only)` |
| **Parsing Logic** | Fast regex token harmonization & numeric boundaries | LLM-assisted zero-shot JSON extraction |
| **Missing Fields** | Explicitly displayed as `"Not stated"` | Explicitly displayed as `"Not stated"` |
| **Zero Hallucination** | Never invents or defaults BP, weight, or dates | Never invents or defaults BP, weight, or dates |
| **Verification Gate** | **Mandatory worker review & confirmation checkbox** | **Mandatory worker review & confirmation checkbox** |

---

## 4. Local Development & Testing

If developing outside Docker:

### Frontend (React 18 + Vite + Tailwind CSS)
```sh
# Install dependencies
npm install --prefix frontend

# Start Vite development server (http://localhost:5173)
npm run dev --prefix frontend

# Run automated frontend unit & acceptance tests (65 tests)
npm test --prefix frontend

# Build production bundle to frontend/dist/
npm run build --prefix frontend
```

### Backend (FastAPI + SQLite + Uvicorn)
```sh
# Set up Python virtual environment
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt

# Run backend development server (http://localhost:8000)
uvicorn app.main:app --app-dir backend --reload --port 8000 --no-access-log

# Run backend unit tests
pytest backend/
```

### Continuous integration

GitHub Actions runs on pushes and pull requests. It caches pip and npm downloads using the backend requirements and frontend lockfile, then runs both test suites, the real-API frontend build, the OpenAPI snapshot check, and a keyless Docker smoke test. The smoke container uses temporary SQLite storage and has no outbound network access.

Run `python check_openapi.py` from `backend/` to compare both snapshots against FastAPI. Run `python check_openapi.py --write` after an intentional API schema change to regenerate both files.

### Environment Variables
| Variable | Scope | Description | Default (Dev) | Default (Docker/Prod) |
| :--- | :--- | :--- | :---: | :---: |
| `VITE_API_BASE_URL` | Frontend | API root endpoint | `http://localhost:8000` | `""` (Same-origin relative base) |
| `VITE_USE_MOCKS` | Frontend | Enable mock client standalone mode | `false` | `false` |
| `AI_ENABLED` | Backend | Enable third-party LLM extraction | `false` | `false` |
| `GROQ_API_KEY` | Backend | Groq Cloud API authentication key | `""` | `""` |
| `DATABASE_PATH` | Backend | SQLite file path | `backend/asha_saathi.db` | `/data/asha_saathi.db` |

---

## 5. Technology Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Browser (Mobile 375px+ Viewport)"]
        A["Worker Voice Dictation (Web Speech API)"] --> B["Harmonizer & Preset Cards"]
        B --> C["Tap-to-Edit Review Screen"]
        C --> D["Spoken Confirmation & Daily Briefing (Web Audio / TTS)"]
    end

    subgraph Container ["Single-Port Docker Container (Port 3000)"]
        E["FastAPI Gateway (Port 3000)"]
        F["SPA Static File Server (frontend/dist)"]
        G["Extraction Engine"]
        H["SQLite Database (Volume: asha_saathi_data)"]
        
        E --> F
        E --> G
        E --> H
    end

    subgraph External ["Optional External Inference"]
        I["Groq Cloud LLM (openai/gpt-oss-20b)"]
    end

    C -->|"POST /api/visits/extract"| E
    C -->|"POST /api/visits (Confirmed)"| E
    G -.->|"If AI_ENABLED=true"| I
```

### Key Technical Decisions
1. **Single-Origin Deployment:** In production, FastAPI serves the compiled React SPA from `frontend/dist` and handles `/api/...` routes from port 3000, eliminating cross-origin CORS overhead.
2. **SPA Deep-Link Routing:** FastAPI catches non-API paths and serves `index.html`, allowing full client-side HTML5 browser navigation without 404 errors on page refresh.
3. **Session Draft Safety:** In-flight visit drafts are persisted to `sessionStorage`. If network connectivity drops or the page reloads, drafts remain intact and recoverable.

---

## 6. Browser Speech Engine Compatibility

ASHA Saathi relies on standard W3C browser APIs (**Web Speech API** for recognition and **SpeechSynthesis API** for read-back text-to-speech):

| Platform / Browser | Speech Recognition (Mic Input) | Speech Synthesis (TTS Readout) | Behavior & Fallback |
| :--- | :---: | :---: | :--- |
| **Google Chrome (Android / Desktop)** | ✅ Full Native | ✅ Full Native | Primary target; full Hindi (`hi-IN`), Kannada (`kn-IN`), and Indian English (`en-IN`). |
| **Microsoft Edge** | ✅ Full Native | ✅ Full Native | High-fidelity natural voice output. |
| **Apple Safari (iOS / macOS)** | ✅ Supported | ✅ Supported | Requires explicit per-visit microphone authorization. |
| **Brave Browser** | ⚠️ Fallback Active | ✅ Supported | Brave Shields blocks cloud speech endpoints by default; one-touch preset cards and typed inputs activate automatically. |
| **Mozilla Firefox** | ⚠️ Fallback Active | ✅ Supported | Firefox lacks native Web Speech recognition; preset buttons and keyboard input provide 100% flow coverage. |

> **Note on Microphone Indicator:** The visual sound level meter indicates microphone sound activity only; it does not perform speech recognition or transcription. Speech recognition depends on your browser, device, and network. Workers can always type or paste the transcript directly.

---

## 7. Submission Deliverables & Documentation Index

All supporting project documentation, scripts, and evaluation checklists are located in the [`Docs/`](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs) directory:

| Document | Purpose |
| :--- | :--- |
| [**Docs/DEMO_SCRIPT.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/DEMO_SCRIPT.md) | Exactly 3-minute timed video script with narration, weight correction (`54` $\rightarrow$ `56 kg`), spoken briefing, and fallback steps. |
| [**Docs/DOCKER_CHECK.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/DOCKER_CHECK.md) | 23-step verification checklist for clean clone, zero-key boot, port 3000, and persistence. |
| [**Docs/PITCH_DECK.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/PITCH_DECK.md) | Complete 6-slide presentation copy with selectable text, verified NHM statistics, and speaker notes. |
| [**Docs/PITCH_DECK.html**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/PITCH_DECK.html) | Ready-to-print 16:9 HTML slide generator (open in browser $\rightarrow$ `Cmd+P` $\rightarrow$ Save as PDF). |
| [**Docs/RECORDING_CHECKLIST.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/RECORDING_CHECKLIST.md) | Step-by-step video recording guide, timing ($\le$ 3:00) check, and YouTube visibility settings. |
| [**Docs/REPO_CHECK.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/REPO_CHECK.md) | Repository hygiene audit, 0-secrets verification, and code volume (~6,918 lines of frontend code). |
| [**Docs/SUBMISSION_CHECKLIST.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/SUBMISSION_CHECKLIST.md) | 20-point pre-submission sign-off checklist for Person 1 and Person 2. |
| [**Docs/FINAL_CHECK.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/FINAL_CHECK.md) | Comprehensive 30-minute end-to-end and extraction safety checklist on Docker port 3000. |
| [**Docs/DAY2_CHECK.md**](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/DAY2_CHECK.md) | Integration test scenarios across code-mixed transcripts and edge cases. |

---

## 8. Honest Boundaries & Ethical Guardrails

1. **Synthetic / Fictional Data Only:** All demonstration data, beneficiary records, and test transcripts use completely fictional names and synthetic measurements. Real patient data is strictly prohibited.
2. **Code-Mixed Acoustic Limits:** Native browser speech recognition operates single-language acoustic models (`hi-IN`, `kn-IN`, or `en-IN`). Multilingual code-mixing is supported through client-side term harmonization and quick preset inputs, never claimed as full multilingual speech decoding.
3. **Strict Non-Clinical Boundary:** ASHA Saathi is a clerical record-keeping companion. It **never** provides medical diagnoses, triage risk grading, or drug prescription suggestions.
4. **Zero Government Portal Integration:** This prototype does not connect to Ayushman Bharat Digital Mission (ABDM), RCH, or state registries. Integration is reserved for validated post-pilot roadmaps.
5. **No Hallucinated Claims:** All operational metrics and clerical time savings reflect qualitative user-centered design targets to be validated during supervised Primary Healthcare Center (PHC) field pilots.
6. **Data Handling:** The browser stores draft edits in session storage. The API stores extraction drafts and confirmed visits in SQLite. Clearing a browser draft does not remove the server copy. Groq mode sends the transcript to Groq, and browser speech recognition may use a browser-managed service. Use fictional data throughout.
7. **Local Demo Deployment:** The app has no production authentication or authorization. Anyone who can reach the API can read or modify records. Docker Compose binds to `127.0.0.1:3000` by default. Keep it on loopback and use fictional data only. Draft IDs and CORS do not provide access control. Keep Groq credentials in the backend runtime environment or an ignored local `.env` file. Docker administrators can inspect container environment variables.

---

## 9. Team & Module Division

- **Person 1 (Frontend & UX Lead):** React 18, Vite, Tailwind CSS, Web Speech API integration, responsive 375px mobile UI, client-side draft persistence, unit tests, and pitch deck documentation.
- **Person 2 (Backend & Systems Lead):** Python, FastAPI, SQLite schema, deterministic and Groq LLM extraction engines, Docker multi-stage containerization, and Compose orchestration.
