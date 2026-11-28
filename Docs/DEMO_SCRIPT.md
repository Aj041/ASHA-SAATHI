# ASHA Saathi: 3-Minute Video Demonstration Script

> **Fictional Data Notice:** All names, household measurements, dates, and locations demonstrated in this video are entirely fictional synthetic samples created solely for technical demonstration purposes.
>
> **Honest Capability Disclosure:** Browser speech recognition natively runs single-language models (e.g. Hindi `hi-IN` or English `en-IN`). Mixed-language code-switching (Hinglish/Kanglish) is supported through client-side harmonization and quick presets. Full voice recognition requires compatible browser engines (Chrome / Edge / Safari).

---

## Timed Video Roadmap (Total Duration: 3:00)

```
0:00 ─── 0:25 : Problem & The ASHA Reality
0:25 ─── 0:45 : Dashboard & Language Selection
0:45 ─── 1:20 : Record Household Visit (Voice & Preset)
1:20 ─── 1:50 : AI/Deterministic Extraction & Verification Notice
1:50 ─── 2:10 : Deliberate Measurement Correction & Confirmation
2:10 ─── 2:35 : Persistent History & Daily Spoken Briefing
2:35 ─── 3:00 : Architecture, Resilience & Next Steps
```

---

### Slot 1 (0:00 – 0:25): Problem Statement & Introduction
- **Visual On Screen:** Camera on presenter or title screen of ASHA Saathi on mobile viewport (375px width).
- **Spoken Narration:**
  > "Across India, over one million Accredited Social Health Activists—ASHA workers—deliver frontline maternal and child healthcare. But at the end of an exhausting 8-hour field day, they spend up to three hours transcribing handwritten paper registers into digital portals.
  > 
  > This is **ASHA Saathi**: an honest, voice-first mobile companion that lets community workers document visits in natural code-mixed Hindi and Kannada, verify every number before saving, and hear their daily follow-ups read aloud."
- **Action:** Open application at `http://localhost:3000`.
- **Fallback Line:** If screen recording starts on desktop, demonstrate the mobile-first viewport simulation at 375px.

---

### Slot 2 (0:25 – 0:45): Dashboard & Multilingual Selection
- **Visual On Screen:** Mobile dashboard showing today's follow-up tasks, recent beneficiaries, and language switcher.
- **Action:**
  1. Point to the top language switcher (currently set to **Hinglish**).
  2. Tap the switcher to reveal supported languages: **Hinglish (Mixed)**, **Kanglish (Mixed)**, **English (India)**, **हिन्दी (Hindi)**, and **ಕನ್ನಡ (Kannada)**.
  3. Highlight the honest caption: *"Speech support depends on your device and browser. Hinglish and Kanglish are available as typed or preset input."*
- **Spoken Narration:**
  > "ASHA Saathi opens on the worker's home screen. Notice the language switcher: ASHA workers rarely speak pure book Hindi or pure English—they code-switch naturally. We disclose plainly that while browsers transcribe single languages, our harmonizer bridges mixed healthcare speech into clinical records."
- **Action:** Tap the large green primary CTA button: **"🎙️ Record Visit"**.
- **Fallback Line:** If language modal is dismissed accidentally, tap the language dropdown in the top header.

---

### Slot 3 (0:45 – 1:20): Recording a Visit (Real Voice / Quick Preset)
- **Visual On Screen:** `/record` route showing the large pulsing microphone button, live sound level meter, and privacy disclosure.
- **Action:**
  1. Point to the privacy note: *"Voice may be processed by your browser's speech service. Use fictional data only in the demo."*
  2. Tap the large Microphone button to demonstrate active listening state (`⏹️ Listening`, red ripple, and live audio bar).
  3. Either speak into the microphone or tap the **"Sunita Devi: ANC"** quick preset button.
- **Exact Transcript Spoken / Applied:**
  > `"Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. Maternal weight 54 kilo. IFA tablets diya aur next follow-up 5th December ko schedule kiya."`
- **Spoken Narration:**
  > "Workers can speak naturally using device dictation. The original spoken words appear verbatim in real time. We strictly preserve the raw transcript so nothing is fabricated or altered behind the scenes."
- **Action:** Tap **"⚡ Harmonize Terms"** to show how Devanagari acronyms (`बीपी`, `एएनसी`) standardize for UI display while raw speech remains intact. Then tap **"Proceed to Review & Confirm →"**.
- **Fallback Line:** If ambient noise or browser blocks the microphone, tap the one-touch preset button: `"Sunita Devi: ANC"` to immediately load the transcript without delay.

---

### Slot 4 (1:20 – 1:50): Extraction & Structured Draft Display
- **Visual On Screen:** `/confirm` screen displaying extracted structured fields, beneficiary search match, and extraction mode indicator.
- **Action:**
  1. Point out the extraction mode badge:
     - If running with Groq: `🤖 Groq AI Assisted (Third-Party LLM • Fictional Data Only)`
     - If running without API keys: `⚙️ Keyless Deterministic Mode (Fictional Data Only)`
  2. Point out the mandatory verification notice: *"Worker Confirmation Required: AI extraction is an initial draft. Always verify values before saving."*
  3. Review the Beneficiary Match section:
     - Shows matching record for **Sunita Devi (#BEN-101)** in Rampur Village.
     - Demonstrate that the system **never merges automatically**: the worker must explicitly verify identity.
  4. Tap the beneficiary confirmation checkbox: *"Worker Confirmation: I confirm that this visit record belongs to Sunita Devi (#BEN-101)"*.
- **Spoken Narration:**
  > "Within half a second, the draft extracts: beneficiary name, ANC visit category, Blood Pressure 120/80, 54 kg weight, IFA tablets, and the follow-up date. Notice the badge: our prototype discloses whether it's using Groq AI or deterministic keyless fallback. Missing fields show as 'Not stated', never a zero or hallucinated guess."
- **Fallback Line:** If backend takes more than 2 seconds, point to the preserved session draft and retry button.

---

### Slot 5 (1:50 – 2:10): Deliberate Correction & Confirmation
- **Visual On Screen:** Field list on `/confirm` with inline tap-to-edit.
- **Action:**
  1. Perform one deliberate measurement correction: Tap the **Maternal Weight (54 kg)** row.
  2. In the inline input, change `54 kg` to `56 kg`. Tap **"Update Field"**.
  3. Point to the visual feedback:
     - Maternal Weight row turns blue with the badge: `✏️ Corrected by worker`.
     - Original value `54 kg` is displayed below for clinical auditability.
  4. Point to the Spoken Read-Back card: show that the text dynamically updated to:
     > *"Visited Sunita Devi. ANC visit. Blood pressure 120/80. Maternal weight 56 kg. Services given: IFA tablets. Next follow-up scheduled for 2026-12-05."*
  5. Tap **"🔊 Read Aloud"** to let browser TTS speak the read-back summary.
  6. Tap **"Confirm and Save Health Record"**.
- **Spoken Narration:**
  > "Community health safety requires human oversight. The ASHA worker notices the scale read 56 kg, not 54. She taps the field, updates it, and the system tags it as 'Corrected by worker'. The spoken read-back immediately regenerates with the verified number. Satisfied, she confirms and saves."
- **Fallback Line:** If audio output is muted, point to the dynamic read-back text box on screen.

---

### Slot 6 (2:10 – 2:35): Persistent History & Daily Spoken Briefing
- **Visual On Screen:** Success screen, then navigate to **Beneficiary Profile & History** (`/beneficiary/BEN-101`) and **Dashboard** (`/`).
- **Action:**
  1. Show the Beneficiary Profile: the newly confirmed visit is committed in date order (newest first) with `56 kg` and `BP 120/80`.
  2. Point to the newly scheduled follow-up: `Due 2026-12-05 (ANC follow-up)`.
  3. Navigate back to Home Dashboard (`/`).
  4. Tap **"🔊 Read Today's Follow-ups Aloud"**.
  5. The backend `GET /api/briefing` returns the authoritative daily briefing, spoken via TTS with a visible stop button.
- **Spoken Narration:**
  > "The visit is committed to persistent SQLite storage. In Sunita Devi's timeline, the new record appears instantly. On the dashboard, today's pending follow-ups are ready, and with one tap on 'Read aloud', ASHA Saathi briefs the worker on her morning rounds in her selected language."
- **Fallback Line:** If TTS voice is unavailable on the machine, the full briefing text is visible in the Daily Briefing card on screen.

---

### Slot 7 (2:35 – 3:00): Architecture, Resilience & Honest Scope
- **Visual On Screen:** Clean mobile interface returning to Dashboard, showing Docker single-port deployment.
- **Spoken Narration:**
  > "ASHA Saathi runs anywhere: packaged in a single Docker container on port 3000, requiring zero API keys to boot, with strict draft safeguards that prevent corrupt saves even if the server drops mid-visit.
  > 
  > We make no clinical diagnostic claims. We do not replace medical judgment. We simply give community health workers their evenings back.
  > 
  > Thank you."
- **Action:** Fade to closing slide with GitHub repository link and team credits.

---

## Technical Rehearsal Checklist

| Section | Target Time | Rehearsal Check | Notes |
| :--- | :---: | :---: | :--- |
| Slot 1: Introduction | 0:00 - 0:25 | [ ] | Keep pace calm; establish problem clearly |
| Slot 2: Dashboard & Language | 0:25 - 0:45 | [ ] | Show honest language limitation notice |
| Slot 3: Voice / Preset | 0:45 - 1:20 | [ ] | Demonstrate mic pulse; click preset cleanly |
| Slot 4: Extraction & Match | 1:20 - 1:50 | [ ] | Highlight worker verification requirement |
| Slot 5: Tap-to-Edit Correction | 1:50 - 2:10 | [ ] | Change 54 kg to 56 kg; verify badge |
| Slot 6: History & Briefing | 2:10 - 2:35 | [ ] | Show timeline; trigger spoken briefing |
| Slot 7: Conclusion | 2:35 - 3:00 | [ ] | End before 3:00 minute hard limit |
