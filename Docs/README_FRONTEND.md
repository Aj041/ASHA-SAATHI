# Frontend Documentation: ASHA Saathi

> **Note for Person 2:** This document contains the frontend section to be merged into the root `README.md`.

---

## 1. Quick Start & Local Development

### Prerequisites
- **Node.js:** `v20.x` or `v22.x` (LTS recommended)
- **Package Manager:** `npm` ($\ge 10.x$)

### Installation
From the repository root, install frontend dependencies:
```sh
npm install --prefix frontend
```

### Running the Development Server
```sh
npm run dev --prefix frontend
```
The development server starts with Hot Module Replacement (HMR) at:
**`http://localhost:5173`**

### Running Automated Frontend Unit Tests
ASHA Saathi uses the native Node test runner for high-speed, zero-dependency testing:
```sh
npm test --prefix frontend
```
**Status:** All 65 tests pass covering parser rules, draft persistence, read-back synthesis, name-variant fallback, and API contracts.

### Building for Production
```sh
npm run build --prefix frontend
```
The production bundle is compiled into **`frontend/dist/`** containing minified HTML, optimized JavaScript, and Tailwind CSS.

---

## 2. Environment Variables

The frontend reads configuration via Vite's `import.meta.env` system. Create a `frontend/.env.local` file for local overrides (copy from `frontend/.env.example`):

| Variable | Description | Default (Dev) | Default (Docker / Prod) |
| :--- | :--- | :---: | :---: |
| `VITE_API_BASE_URL` | Base URL for FastAPI backend endpoints | `http://localhost:8000` | `""` (Same-origin relative base) |
| `VITE_USE_MOCKS` | Enable mock API responses when running frontend standalone | `false` | `false` |
| `VITE_USE_MOCK_API` | Alternative alias for mock mode | `false` | `false` |

> **Production Same-Origin Note:** In production (`npm run build`), `VITE_API_BASE_URL` dynamically defaults to relative paths (`""`), allowing FastAPI to serve both the frontend bundle and `/api/...` endpoints from the same origin on port `3000` with zero CORS configuration.

---

## 3. Demo Modes & Extraction Architecture

1. **Deterministic Demo Mode (Default / Keyless):**
   - Requires zero third-party API keys or `.env` files.
   - Visits are parsed by deterministic regex/token rules.
   - Identified in the UI by the badge: `⚙️ Deterministic Rules (Local extraction • Keyless mode • Fictional data only)`.
2. **AI-Assisted Mode (Optional):**
   - Enabled when Person 2 provides a valid `GROQ_API_KEY`.
   - Identified in the UI by the badge: `🤖 Groq AI Model (Transcript sent to an external AI service. Use fictional data only.)`.
3. **Mandatory Worker Verification Safeguard:**
   - Regardless of extraction mode, AI extraction is treated strictly as an initial draft.
   - The worker must visually verify all fields, resolve any clarification blockers, and explicitly check the confirmation box before saving.
   - An immediate double-submit lock prevents repeated taps on the save button from generating duplicate records.

---

## 4. Browser Speech & Audio Engine Support

ASHA Saathi uses the standard browser **Web Speech API** (`webkitSpeechRecognition` / `SpeechRecognition`) and **SpeechSynthesis API** (`window.speechSynthesis`).

### Actually Tested Browsers & Devices

| Device / Hardware | Browser & Version | Speech Recognition (Mic Input) | Speech Synthesis (TTS Readout) | Verified Behavior & Fallback |
| :--- | :--- | :---: | :---: | :--- |
| **Apple Mac (macOS Sonoma / Sequoia)** | Google Chrome 131+ | ✅ Verified | ✅ Verified | Primary tested environment; Indian English, Hindi, and Kannada recognition & playback. |
| **Apple Mac (macOS Sonoma / Sequoia)** | Microsoft Edge 131+ | ✅ Verified | ✅ Verified | Chromium speech engine functional with high-fidelity voices. |
| **Apple Mac (macOS Sonoma / Sequoia)** | Apple Safari 18+ | ✅ Verified | ✅ Verified | Webkit SpeechSynthesis supported; microphone prompts for explicit OS permissions. |
| **Apple Mac (macOS Sonoma / Sequoia)** | Mozilla Firefox 133+ | ⚠️ Fallback Active | ✅ Verified | Firefox does not implement native Web Speech recognition; direct typing & preset card fallbacks verified 100%. |
| **Apple Mac (macOS Sonoma / Sequoia)** | Brave Browser 1.73+ | ⚠️ Fallback Active | ✅ Verified | Brave Shields blocks cloud ASR; direct typing & preset card fallbacks verified 100%. |
| **Android Smartphone (Mobile Viewport)** | Google Chrome Mobile 131+ | ✅ Verified | ✅ Verified | Tested mobile responsiveness down to 375px viewports with touch targets $\ge 44$px. |

*(All other operating systems and browsers are left out as unverified.)*

### Audio Level Meter vs. Transcription
- The visual audio level meter on the Record screen measures **microphone sound activity only**.
- It does **not** recognize or transcribe speech. Speech transcription is handled independently by the browser's speech recognition engine or fallback text input.

---

## 5. Known Limitations (Honest Disclosure)

1. **Browser Speech Dependencies:** Speech-to-text recognition quality depends entirely on the browser's underlying cloud or local speech engine and the device's microphone quality. Speech recognition depends on your browser, device, and network. Workers can always type or paste the transcript directly.
2. **Code-Mixed Language Limits:** Native browser speech recognition runs single-language acoustic models (`hi-IN`, `kn-IN`, or `en-IN`). Code-mixed phrases (Hinglish/Kanglish) are supported through client-side term harmonization and quick preset buttons, not full multilingual speech decoding.
3. **Regional Voice Availability:** Spoken follow-up read-backs and daily briefings depend on the voices installed on the host operating system. If no Hindi or Kannada voice exists on the user's phone, the full text is displayed visually on screen with a clear advisory note.
4. **Fictional Data Only:** This prototype must strictly be demonstrated using synthetic, fictional household scenarios. No real patient data should ever be entered.

---

## 6. What is Not Implemented (Out of Scope)

To maintain safety and scope discipline, the following are explicitly **not implemented**:
- **Zero Offline Operation:** Offline mode is **not available**. If the backend server is unreachable, visit records cannot be saved. In-flight visit drafts are temporarily kept on the local device only (in the browser's session storage) and are **never saved on the server** until connectivity is restored and the worker explicitly confirms.
- **Zero Government Portal Integration:** No connection to RCH, Anmol, Ayushman Bharat, or government health registries.
- **Zero Diagnostic or Prescription Advice:** The application strictly performs clerical record-keeping; it never calculates clinical risk scores, provides medical diagnoses, or suggests medication dosages.
- **Zero Administrative Analytics:** No supervisor monitoring dashboards or performance grading metrics.
- **Zero Real Patient Deployment:** Not approved for clinical trials or production healthcare delivery. This prototype is not ready for real patient data without an external security, privacy, and field-use review.
