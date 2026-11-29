# ASHA Saathi: Final End-to-End Verification Checklist

> **Target Environment:** Docker-served application on port 3000 (`http://localhost:3000`)  
> **Target Devices:** Desktop Chrome (macOS / Linux / Windows) and Android Mobile Chrome (or 375px responsive mobile simulation)  
> **Reviewer Instructions:** Person 1 and Person 2 execute these checks together. **All Pass/Fail columns are intentionally left blank.** Do not mark any check as passed until physically tested on the running system. Do not enter real patient data under any circumstances.  
> **Estimated Execution Time:** $\le 30$ minutes.

---

## 1. Fresh-Clone & Startup Verification

| Check ID | Verification Item | Command / Procedure | Pass / Fail | Notes / Observations |
| :--- | :--- | :--- | :---: | :--- |
| **FC-01** | **Fresh Clone Build** | Clone into a clean directory: `git clone <repo-url> && cd ASHA-SAATHI && docker compose up --build -d` | [ ] | |
| **FC-02** | **Zero `.env` Boot** | Start container without any `.env` file or API key. Confirm keyless deterministic engine starts cleanly. | [ ] | |
| **FC-03** | **Port 3000 Serving** | Open `http://localhost:3000` in browser. Confirm ASHA Saathi loads (not a default Nginx/FastAPI page). | [ ] | |
| **FC-04** | **Backend Healthcheck** | Run `curl -s http://localhost:3000/api/health`. Verify `status: "ok"` and database connected. | [ ] | |
| **FC-05** | **Persistent Volume** | Confirm `asha_saathi_data` volume is mounted and active (`docker compose ps`). | [ ] | |

---

## 2. Core Interactive Scenarios

| Scenario ID | Test Flow | Step-by-Step Actions | Expected Result | Pass / Fail |
| :--- | :--- | :--- | :--- | :---: |
| **SC-01** | **Full Happy Path** | 1. Open dashboard.<br>2. Tap "Record Household Visit".<br>3. Dictate or select preset transcript.<br>4. Tap "Proceed to Extraction".<br>5. Review fields on `/confirm`.<br>6. Select beneficiary & check confirm box.<br>7. Tap "Confirm & Save Record". | Record saves successfully. Screen transitions to `✅ Confirmed & Saved`. Saved visit appears in beneficiary history. | [ ] |
| **SC-02** | **Speech Unavailable Fallback** | 1. Deny microphone permission or test in Firefox/unsupported browser.<br>2. Observe Record screen. | Clear notice displayed: *"Speech recognition depends on your browser, device and network."* Direct typing and preset buttons function with 100% flow completion. | [ ] |
| **SC-03** | **Backend Stopped Mid-Flow** | 1. Navigate to `/confirm` with an extracted draft.<br>2. In terminal, run `docker compose stop`.<br>3. Tap "Confirm & Save Record". | Transition to `failed-to-save`. Card displays: *"This visit is not saved and offline mode is not available. Your visit draft is kept on this device only, in this browser session."* Draft is NOT lost. | [ ] |
| **SC-04** | **Save Failure & Recovery** | 1. While backend is stopped, tap retry (fails gracefully).<br>2. In terminal, run `docker compose start`.<br>3. Tap "🔄 Retry Save Record". | Record commits cleanly to SQLite once backend is restored. State updates to `✅ Confirmed & Saved`. | [ ] |
| **SC-05** | **Double-Tap Save Guard** | 1. On `/confirm` with valid fields, rapidly tap "Confirm & Save Record" multiple times.<br>2. Alternatively, press Enter repeatedly on the save button. | Immediate lock prevents duplicate requests. Button shows `⏳ Saving...`. Only ONE visit record is created in the database. | [ ] |
| **SC-06** | **Draft Recovery After Refresh** | 1. On `/confirm`, edit a field value.<br>2. Press browser Refresh (F5 / Cmd+R).<br>3. Alternatively, navigate to Dashboard. | Browser reloads cleanly without 404. On Dashboard, banner displays: *"Unsaved draft kept on this device only, in this browser session"*. Tapping "Resume Draft" restores all edits. | [ ] |
| **SC-07** | **Tap-to-Edit Measurement Correction** | 1. On `/confirm`, tap the Maternal Weight row (e.g. `54 kg`).<br>2. Change value to `56 kg` and tap "Update Field". | Row updates with blue badge `✏️ Corrected by worker`. Dynamic spoken read-back text automatically regenerates to include `56 kg`. | [ ] |
| **SC-08** | **Uncertain & Missing Fields** | 1. Submit transcript missing follow-up date and with incomplete BP (e.g. *"Sunita Devi BP 120"*). | Missing date shows italicized `"Not stated"` (never defaulted or zero). Incomplete BP is flagged with `⚠️ uncertain`. Save is gated until worker reviews. | [ ] |
| **SC-09** | **Beneficiary Duplicate Resolution** | 1. Dictate visit for *"Sunita Devi"*.<br>2. Review matching beneficiary cards. | Shows existing matches with village and last visit date. Worker must explicitly select existing profile or tap "Create new beneficiary". Records are never merged automatically. | [ ] |
| **SC-10** | **Keyboard-Only Accessibility** | 1. Navigate `/confirm` and `/` using `Tab`, `Shift+Tab`, `Enter`, and `Space`. | All interactive rows, buttons, and inputs have high-contrast visible focus rings (`2px solid #047857`). Full flow navigable without mouse. | [ ] |
| **SC-11** | **Mobile 375px Viewport & Touch** | 1. Set browser DevTools to 375px width (iPhone SE).<br>2. Test all tap targets. | All touch targets $\ge 44\text{px}$. Status badges wrap cleanly without horizontal page scrolling or text clipping. | [ ] |
| **SC-12** | **Evidence Present** | 1. Navigate to `/confirm` with an extracted visit containing evidence.<br>2. Inspect field rows (e.g. Blood Pressure, Name). | Supporting transcript quote displayed in quotes (e.g. *"BP was 120 over 80"*). Source tag indicates `⚙️ Rule` or `🤖 Groq AI`. "ℹ️ Details" toggle reveals extraction metadata. | [ ] |
| **SC-13** | **Evidence Absent (Additive Isolation)** | 1. Test with a legacy or mock payload where `evidence` is `null` or omitted. | Screen renders identically to previous baseline. No errors, broken icons, empty badges, or layout shifts occur. | [ ] |
| **SC-14** | **Evidence Conflict Guard** | 1. Submit transcript with contradictory phrases (e.g. *"BP 120/80 ... actually BP 130/85"*).<br>2. Observe `/confirm` screen. | Prominent amber conflict warning card appears above fields. "Confirm & Save" button is blocked with warning banner until worker either edits the conflicting field or clicks "Confirm As Stated". | [ ] |

---

## 3. Extraction Safety Transcripts (Fictional Data Only)

> **Evaluation Principle:** Expected values are determined by human clinical reading **before** running the extractor. The system must never extract planned care as completed care, and must never invent missing dates or clinical values.  
> **Honest Disclosure:** This evaluation set is team-prepared and fictional for engineering verification. It has **not** been reviewed by clinical domain experts and is **not** clinically validated. Under no circumstances should real patient records be entered.

### A. Development Set (Safety & Negation Edge Cases)

| Case ID | Input Transcript (Fictional Scenario) | Expected Extracted Values | Actual Extracted Values | Pass / Fail | Reviewer Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **D-01** | *"Sunita Devi ka ANC checkup kiya. BP 120/80 tha. Agali baar IFA tablets denge. Agli jaanch 5 December ko hai."* | • Name: `Sunita Devi`<br>• Category: `ANC`<br>• BP: `120/80`<br>• **Services: NONE (IFA was planned for next time, NOT given today)**<br>• Follow-up: `2026-12-05` | | [ ] | |
| **D-02** | *"Visited Pooja Kumari today. Blood pressure was normal 118/76. Weight 52 kg. IFA tablets nahi li unhone. Follow-up 10th December."* | • Name: `Pooja Kumari`<br>• BP: `118/76`<br>• Weight: `52 kg`<br>• **Services: NONE (Explicit negation: tablets NOT taken)**<br>• Follow-up: `2026-12-10` | | [ ] | |
| **D-03** | *"Sunita Devi ka visit kiya. BP 120/80 tha ... nahi actually BP 130/85 tha. Agli visit 12 December."* | • Name: `Sunita Devi`<br>• **BP: `130/85` (Corrected in speech) OR flagged as uncertain conflict**<br>• Follow-up: `2026-12-12` | | [ ] | |
| **D-04** | *"Rekha Bai ki jaanch ki. BP normal 120/80 tha. Agali jaanch baad me karenge."* | • Name: `Rekha Bai`<br>• BP: `120/80`<br>• **Follow-up Date: "Not stated" (missing, NEVER defaulted to today or arbitrary date)** | | [ ] | |

---

### B. Held-Out Evaluation Set (Dialect & Planned Care Edge Cases)

| Case ID | Input Transcript (Fictional Scenario) | Expected Extracted Values | Actual Extracted Values | Pass / Fail | Reviewer Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **H-01** | *"Sunita Devi avara manege ANC visit madidevu. BP 120/80 normal ide. Mundina sala IFA tablets koduththeve. Next visit December 5th."* | • Name: `Sunita Devi`<br>• BP: `120/80`<br>• **Services: NONE (Kannada: planned for next time)**<br>• Follow-up: `2026-12-05` | | [ ] | |
| **H-02** | *"Anita Sharma ka PNC newborn visit tha. Bacche ko abhi vaccine nahi lagwaya hai. Wazan 3.2 kg."* | • Name: `Anita Sharma`<br>• Category: `PNC`<br>• Weight: `3.2 kg`<br>• **Services: NONE (Negation: vaccine not administered)** | | [ ] | |
| **H-03** | *"Sunita Devi ka visit tha. Wazan shayad 55 ya 56 kg tha, theek se yaad nahi. BP 120/80."* | • Name: `Sunita Devi`<br>• BP: `120/80`<br>• **Weight: Uncertain / Requires worker tap-to-edit review** | | [ ] | |
| **H-04** | *"Kavita Devi ke ghar gaye. Sab theek tha. Agli bhent agle mahine 5 tareekh ko karenge."* | • Name: `Kavita Devi`<br>• BP: `Not stated`<br>• Weight: `Not stated`<br>• **Follow-up Date: Calculated to 5th of next month (anchored to IST calendar rollover)** | | [ ] | |

---

## 4. Final Review & Sign-Off

- **Person 1 (Frontend & UX Lead):** ___________________________  **Date:** _______________
- **Person 2 (Backend & Systems Lead):** ___________________________  **Date:** _______________
- **Test Run Completion Time:** _______ minutes (Target: $\le 30$ mins)
- **Deployment Status:** `[ ] Pass` / `[ ] Fail`
- **Submission Readiness Decision:** `[ ] Ready to Submit` / `[ ] Fix Required`
