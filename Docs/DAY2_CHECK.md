# ASHA Saathi — Day 2 Integration & Regression Runbook (DAY2_CHECK.md)

**Document Purpose:** Manual verification guide and acceptance checklist for Phase 2 (Frontend & Integration).  
**Tester:** Community Health Worker / Product Reviewer  
**Date:** 2026-11-28  
**Scope:** Voice input, code-switched transcript harmonization, server-side extraction, tap-to-edit corrections, beneficiary matching, confirmation/save, visit history, daily spoken briefing, follow-up resolution, and resilience against offline/failure states.

---

## 1. Environment & Setup

Before executing the test cases, verify whether you are testing in **Mock Mode** (standalone frontend) or **Real Mode** (connected to Person 2's FastAPI backend).

### A. Mock Mode Setup (Standalone Frontend)
```bash
# In repository root
npm run dev --prefix frontend
```
- Open browser at `http://localhost:5173`.
- Verify the **DEMO MODE** badge is present in the top navigation bar.

### B. Real Backend Mode Setup (Joint Integration)
```bash
# Terminal 1: Backend (Person 2)
# Ensure Uvicorn server is running on http://localhost:8000
# Health check: curl http://localhost:8000/api/health

# Terminal 2: Frontend
VITE_USE_MOCK_API=false VITE_API_BASE_URL=http://localhost:8000 npm run dev --prefix frontend
```

---

## 2. Fictional Test Transcripts (Copy-Paste Presets)

Use these standardized fictional transcripts for testing. **Do not use real patient or health worker information.**

### Transcript 1: Hinglish ANC 3rd Visit (Sunita Devi)
> *"Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. Weight 54 kg. IFA ki 30 tablets di aur next follow-up 5th December ko schedule kiya."*
- **Beneficiary:** Sunita Devi (Existing, ID: 4)
- **Visit Type:** ANC 3rd Visit
- **BP:** 120/80 mmHg (Stated)
- **Weight:** 54.0 kg (Stated)
- **Services:** IFA tablets (30)
- **Next Follow-up:** 2026-12-05 (ANC Follow-up)

### Transcript 2: Kanglish ANC Visit (Sunita Devi)
> *"Sunita Devi avara manege ANC visit madidevu. BP check madi 120/80 normal ide. Weight 54 kg ide. IFA tablets kottu next visit December 5th ge fix madidevu."*
- **Beneficiary:** Sunita Devi
- **Expected Fields:** Matched to Sunita Devi, ANC Visit, BP 120/80, 54 kg, 2026-12-05.

### Transcript 3: Devanagari Hindi Script ANC (सुनीता देवी)
> *"सुनीता देवी का एएनसी तीसरी जांच की। बीपी 120/80 था। वजन 54 किलो। आईएफए गोलियां दीं और अगली तारीख 5 दिसंबर तय की।"*
- **Expected Fields:** Same clinical fields recognized across Devanagari terms.

### Transcript 4: Hinglish PNC Newborn Visit (Pooja Kumari)
> *"Pooja Kumari ke ghar PNC visit kiya. Baby ka weight 2.8 kg hai, cord care normal hai, mother ko breastfeeding advice diya."*
- **Beneficiary:** Pooja Kumari (Existing, ID: 2)
- **Visit Type:** PNC Visit
- **Infant Weight:** 2.8 kg
- **Services:** Cord care, breastfeeding counseling

### Transcript 5: Zero-Hallucination & Missing Fields Test
> *"Anita Rao ka visit kiya. BP 130/85 tha. Counseling di."*
- **Weight:** Not stated (MUST be marked "Not stated", never 0 kg)
- **Next Follow-up:** Not stated (MUST be skipped in read-back, never fabricated)

### Transcript 6: New Beneficiary Registration
> *"Geeta Sharma ka pehla ANC checkup kiya. BP 115/75. Weight 50 kg. Next visit 12th December."*
- **Beneficiary:** Geeta Sharma (No matching record)
- **Action:** Worker creates new beneficiary profile.

---

## 3. Core Workflow Acceptance Checklist

*Note: The Pass/Fail column is intentionally left blank for the reviewer to fill out during testing.*

| Step # | Flow / Feature | Action / Test Instructions | Expected Results & Acceptance Criteria | Pass / Fail | Notes |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **01** | **Language & Audio Mode** | On Dashboard (`/`), toggle language between Hindi (`हिन्दी`), Kannada (`ಕನ್ನಡ`), and Hinglish (`hi-en`). | Selected language updates immediately. For mixed modes (`hi-en`, `kn-en`), an honest badge appears: *"📝 Typed or preset input"*. For pure voice modes, microphone access is enabled. | | |
| **02** | **Start Recording Visit** | Click the primary CTA **"🎙️ Record Household Visit"** on Dashboard. | Navigates to `/record`. Microphone button is prominently displayed with audio level visualizer. Privacy disclaimer *"Use fictional data only"* is visible. | | |
| **03** | **Speak or Type Input** | **Option A (Voice):** Tap microphone, speak Transcript 1, observe waveform and live transcription.<br>**Option B (Text/Preset):** Tap preset *"Hinglish: ANC Checkup"* or paste Transcript 1 into the textarea. | Text appears in the editable textarea. When mic is active, an animated pulse ring and explicit **"⏹️ Stop Control"** and **"Cancel"** buttons are visible. Continue button remains disabled while transcript is blank. | | |
| **04** | **Harmonization & Raw Text** | In `/record`, review the textarea. Tap **"⚡ Harmonize Terms"** (optional). Tap **"Proceed to Extraction →"**. | Raw transcript is preserved verbatim for the backend. UI display standardizes terms without altering the raw text. Tapping Proceed transitions to the extraction state. | | |
| **05** | **Server Extraction & Draft ID** | Observe the loading state and extraction results on `/confirm`. | System calls `POST /api/visits/extract`. Backend returns `draft_id` (retained across the session). Extracted fields (Beneficiary, Visit Type, BP, Weight, Services, Follow-up Date) are shown. | | |
| **06** | **Field Status & Badging** | Inspect field status tags on the extraction preview. | - Confirmed/Stated fields have clear badges.<br>- Missing fields show **"Not stated"** (never displayed as `0` or empty).<br>- Uncertain fields display an amber **"Review needed"** badge. | | |
| **07** | **Dynamic Read-Back Text** | Review the **Spoken Read-Back** text card at the top of the review screen. | Read-back text is constructed strictly from `READBACK_FIELDS` (name, date, measurements, next visit). Missing fields are omitted rather than read as "zero". Tapping **"🔊 Read Aloud"** speaks the text. | | |
| **08** | **Inline Tap-to-Edit Correction** | Tap the pencil icon next to **Maternal Weight** (or BP). Change weight from `54 kg` to `56 kg`. Tap **Save Edit**. | - Edited field is marked with badge **"✏️ Corrected by worker"**.<br>- Original value is tracked.<br>- Spoken read-back text dynamically updates to reflect the new measurement (`56 kg`). | | |
| **09** | **Edit Cancellation** | Tap pencil on Blood Pressure, change the text, then tap **Cancel Edit**. | Field reverts to its previous value without saving the draft change. Read-back text remains unchanged. | | |
| **10** | **Beneficiary Search & Match** | Tap **"Find Beneficiary Match"** or observe automatic match for *"Sunita Devi"*. | Calls `GET /api/beneficiaries?name=Sunita+Devi`. Match card appears displaying beneficiary name, village/ward, and last visit date (`2026-11-20`). | | |
| **11** | **Explicit Selection Warning** | Examine the beneficiary selection dialog. | An amber advisory banner warns that matching records were found. The system **never auto-selects or auto-merges**. Worker must explicitly click **"Use Existing Beneficiary"** or **"Create New Beneficiary"**. | | |
| **12** | **Spoken Name Confirmation** | Select *"Sunita Devi"*. Tap the spoken verification button. | Text-to-speech speaks the beneficiary's name and village. Worker must check the confirmation box: *"I have verified this is the correct beneficiary record."* | | |
| **13** | **Explicit Confirm & Save** | Tap the final **"Confirm and Save Visit"** button. | Payload includes `draft_id`, `confirmed: true`, `create_beneficiary: false`, verbatim transcript, and corrected fields. Transitions to saving spinner, then to a success card. Never saves automatically or on cancel. | | |
| **14** | **Beneficiary History (AC-06)** | From the success card, click **"View Beneficiary History"** (`/beneficiary/4`). | Calls `GET /api/beneficiaries/4/history`. Beneficiary profile is shown. Visits are listed in **chronological descending order** (newest visit first) with confirmed fields, transcript, and follow-up. | | |
| **15** | **Dashboard Follow-Up Update** | Click **"Back to Dashboard"** (`/`). Observe the Today's Follow-ups list. | Dashboard fetches latest follow-ups. The newly scheduled follow-up for Sunita Devi (`2026-12-05`) appears under pending follow-ups with reason and due date. | | |
| **16** | **Spoken Daily Briefing** | On Dashboard, click **"🔊 Read Follow-ups Aloud"**. | System calls `GET /api/briefing`. Authoritative server briefing text is spoken in selected language (Hindi/Kannada/English) and displayed visibly in a **Daily Briefing** card. | | |
| **17** | **Audio Stop Control** | While the briefing is being spoken, tap **"⏹️ Stop Speaking"**. | Speech immediately halts. Stop button reverts to normal state. Daily Briefing card remains visible with a **Replay** and **Close (✕)** option. | | |
| **18** | **Complete Follow-up Action** | In Today's Follow-ups list, locate a pending task and click **"✓ Complete"**. | Button shows loading indicator while calling `PATCH /api/followups/{id}`. Badge switches to **"Completed ✅"** *only after* server confirmation (strict zero-optimistic updates). | | |
| **19** | **Data Persistence on Reload** | Refresh the browser page (`Cmd+R` / `F5`). | All completed follow-ups and newly added visits persist across page reloads and screen navigation (AC-06 verified). | | |

---

## 4. Edge Cases & Resilience Checklist

| Test ID | Edge Case Scenario | Test Action & Conditions | Expected System Behavior | Pass / Fail | Notes |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **E-01** | **Unsupported Speech / Brave Block** | Open app in Brave Browser or deny microphone permission in Chrome settings. | Audio area displays warning banner: *"Speech service unavailable in this browser / permission denied"*. Worker is prompted to use direct typing or preset buttons. Full workflow functions normally via typing. | | |
| **E-02** | **Backend Offline / Network Down** | Stop the backend server (or simulate offline network in DevTools). Tap **"Proceed to Extraction"**. | System displays red error alert: *"Service unavailable / Unable to connect to backend"*. Offers **"Retry 🔄"** button. Raw transcript is not lost. | | |
| **E-03** | **Draft Preservation on Save Failure** | Attempt to save visit while backend is stopped. | Displays **"Failed to save visit"** notification. The draft is preserved in `sessionStorage`. Tapping Retry after restarting backend successfully completes the save without retyping. | | |
| **E-04** | **Uncertain Field Review Blocker** | In extraction preview, verify a field marked `uncertain` (e.g., ambiguous BP or service). | The **"Confirm and Save"** button is disabled until the worker reviews or edits the uncertain field. Manually tapping and saving the field clears the uncertain flag in UI state. | | |
| **E-05** | **Zero-Hallucination on Missing Data** | Input Transcript 5 (omits maternal weight and next visit date). | - Maternal Weight displays as **"Not stated"** with gray badge.<br>- Read-back text skips weight entirely (never says *"weight zero"* or *"0 kg"*).<br>- No follow-up is fabricated. | | |
| **E-06** | **Duplicate / Multiple Beneficiaries** | In beneficiary search, search for a common first name (e.g., *"Devi"* or *"Kumari"*). | Multiple matching cards are displayed with distinct IDs, ages, and villages. Worker is prevented from proceeding until a specific record is checked or "Create New" is selected. | | |
| **E-07** | **New Beneficiary Creation Flow** | Input Transcript 6 (*"Geeta Sharma"*). In beneficiary step, click **"Create new beneficiary"**. | Matches card allows entering village/ward. Confirming save sends `create_beneficiary: true`. A new beneficiary profile is created and linked to the visit. | | |
| **E-08** | **Cancel Draft Action** | On `/record` or `/confirm`, tap **"Cancel Draft"** or header home link. | System prompts for cancellation confirmation. Upon confirming, session draft is discarded, no API call is made, and worker returns safely to Dashboard. | | |
| **E-09** | **Briefing Failure Silence Rule** | With backend stopped, tap **"Read Follow-ups Aloud"** on Dashboard. | System displays briefing error banner with **Retry** button. **Nothing is spoken** (speech engine remains silent). System does NOT fabricate fallback text. | | |

---

## 5. Reviewer Summary & Sign-off

| Evaluation Area | Target Standard | Reviewer Verdict | Comments / Findings |
| :--- | :--- | :---: | :--- |
| **Speech & Audio UX** | Clear mic states, waveform visualizer, stop control, and privacy notice. | [ ] PASS  [ ] FAIL | |
| **Multilingual Support** | Accurate language labels for Hindi, Kannada, Hinglish, and Kanglish. | [ ] PASS  [ ] FAIL | |
| **Zero Hallucination** | Missing fields labeled "Not stated"; no zero values or false facts. | [ ] PASS  [ ] FAIL | |
| **Worker Control** | Explicit beneficiary match, tap-to-edit, dynamic read-back, confirmation. | [ ] PASS  [ ] FAIL | |
| **Persistence (AC-06)** | Saved visits and completed follow-ups persist across navigation/reload. | [ ] PASS  [ ] FAIL | |
| **Fault Tolerance** | Graceful handling of denied mic, offline backend, and draft recovery. | [ ] PASS  [ ] FAIL | |

**Overall Verification Status:**  
`[ ] READY FOR JOINT PERSON 2 INTEGRATION`  
`[ ] DEFECTS IDENTIFIED (See Notes)`

**Reviewer Name:** ___________________________  
**Signature / Date:** ________________________  
