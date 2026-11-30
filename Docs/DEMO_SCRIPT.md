# ASHA Saathi: 3-Minute Video Demonstration Script & Recording Plan

> **Fictional Data Notice:** All names, household measurements, dates, and village locations demonstrated in this video are entirely fictional synthetic samples created solely for technical demonstration and evaluation purposes.
>
> **Honest Capability & Benchmark Disclosure:**  
> - **Speech Engine:** Browser speech recognition natively runs single-language models (e.g. Hindi `hi-IN` or English `en-IN`). Mixed-language code-switching (Hinglish/Kanglish) is supported through client-side harmonization and quick presets. Full voice recognition requires compatible browser engines (Chrome / Edge / Safari).
> - **Evaluation Metrics:** The 100% extraction accuracy achieved in Phase 5 was measured on a synthetic benchmark of 40 manually labeled test transcripts across 5 language variants. These are benchmark-tuned results on synthetic cases, **not** unseen-data accuracy and **not** clinically validated performance.
> - **Privacy & Cloud Scope:** Deterministic extraction runs 100% locally with zero cloud dependencies and zero API keys. Optional Groq AI sends transcripts to an external API. Authentication, PostgreSQL, true offline sync, and dedicated speech services are deferred post-submission.

---

## Timed Video Roadmap (Total Duration: 2:50 – 2:58 / Strict Max 3:00)

```
0:00 ─── 0:25 : Problem & The ASHA Reality
0:25 ─── 0:50 : Dashboard & Multilingual Input Modes
0:50 ─── 1:25 : Voice / Preset Dictation with Microphone Activity Meter
1:25 ─── 1:55 : Verbatim Evidence, Safety Safeguards & Source Badges
1:55 ─── 2:20 : Tap-to-Edit Correction & Regenerated Spoken Read-Back
2:20 ─── 2:40 : Double-Submit Protected Save & Persistent History
2:40 ─── 3:00 : Spoken Morning Briefing, Benchmark Results & Production Boundaries
```

---

### Slot 1 (0:00 – 0:25): Problem Statement & Introduction
- **Visual On Screen:** Mobile viewport (375px width via Chrome DevTools Device Mode) showing the ASHA Saathi home screen at `http://localhost:3000`.
- **Spoken Narration:**
  > "Across India, over one million Accredited Social Health Activists—ASHA workers—deliver frontline maternal and child healthcare. But at the end of an exhausting 8-hour field day, they spend up to three hours transcribing handwritten paper registers into digital portals.
  > 
  > This is **ASHA Saathi**: an honest, voice-first mobile companion that lets community workers document household visits in natural code-mixed speech, verify every vital with supporting transcript evidence, and hear their daily follow-ups read aloud."
- **Action:** Point cursor to mobile header with the persistent disclaimer banner: `DEMO MODE: Use fictional data only. (Keyless)`.
- **Fallback Line:** If starting in full-desktop mode, toggle Chrome DevTools responsive mode to 375px $\times$ 812px.

---

### Slot 2 (0:25 – 0:50): Dashboard & Multilingual Selection
- **Visual On Screen:** Mobile dashboard displaying language switcher, today's pending follow-up summary, and primary action buttons.
- **Action:**
  1. Tap the language selector dropdown (set to **Hinglish (Mixed)**).
  2. Show supported languages: **Hinglish**, **Kanglish**, **English (India)**, **हिन्दी (Hindi)**, and **ಕನ್ನಡ (Kannada)**.
  3. Point to the caption: *"Speech support depends on your device and browser. Hinglish and Kanglish are available as typed or preset input."*
- **Spoken Narration:**
  > "ASHA workers code-switch constantly between regional languages and clinical acronyms like BP, ANC, and IFA. We plainly disclose that while native browser speech APIs listen in a single language, our clinical harmonizer bridges mixed healthcare speech into structured medical records."
- **Action:** Tap the large green primary button: **"🎙️ Record Household Visit"**.

---

### Slot 3 (0:50 – 1:25): Voice / Preset Dictation & Microphone Activity Meter
- **Visual On Screen:** `/record` screen featuring the microphone button, live microphone activity meter, and quick preset scenarios.
- **Action:**
  1. Tap **"Start Voice Dictation"** (or point to the pulsing mic button).
  2. Speak or demonstrate the live meter reacting:
     > *"Visited Sunita Devi today for ANC checkup. BP was 120 over 80. Weight 54 kg. Agali baar IFA tablets denge. Next follow-up December 5th."*
  3. Highlight the label beneath the meter: *"Microphone Activity: Microphone activity only. It does not recognise speech."*
  4. (If using preset): Tap the quick preset card: **"Sunita Devi (ANC - BP, Weight, Planned IFA)"**.
  5. Tap **"Proceed to Extraction"**.
- **Spoken Narration:**
  > "Notice the meter: it tracks microphone activity, not speech recognition—we believe in complete technical honesty. In our transcript, the worker says 'Agali baar IFA tablets denge'—IFA tablets are planned for next time, NOT given today. Let's see how the safety extractor handles that."
- **Fallback Line:** If microphone permissions are blocked, tap the preset card directly—it generates the exact transcript without pausing.

---

### Slot 4 (1:25 – 1:55): Verbatim Evidence, Safety Safeguards & Source Badges
- **Visual On Screen:** `/confirm` screen displaying structured extraction cards with verbatim evidence quotes and extraction source tags.
- **Action:**
  1. Point to **Blood Pressure (120/80)**:
     - Show the verbatim evidence snippet: `Evidence: “BP was 120 over 80”`.
     - Point to the source badge: `⚙️ Deterministic Rules` (or `🤖 Groq AI`).
     - Tap the **"ℹ️"** info button to expand the full quote.
  2. Point to **Services Given**:
     - Highlight that **Services Given is EMPTY**: planned services (*"agali baar denge"*) and negated services (*"nahi li"*) are strictly excluded from completed care.
  3. Explain the conflict guard:
     - Mention that if contradictory readings were spoken (*"BP 120/80 ... actually 130/85"*), an amber clarification blocker halts confirmation until explicitly verified.
- **Spoken Narration:**
  > "Every extracted field includes verbatim transcript evidence and an extraction source label. Crucially, IFA tablets were NOT marked as given—our safety rules exclude planned and negated care. Missing fields show as 'Not stated', never zero or an invented guess."
- **Fallback Line:** If network delay occurs, point to the preserved session draft badge.

---

### Slot 5 (1:55 – 2:20): Deliberate Correction & Regenerated Spoken Read-Back
- **Visual On Screen:** Field list with tap-to-edit inline inputs and spoken read-back summary.
- **Action:**
  1. Tap the **Maternal Weight (54 kg)** row.
  2. Change `54 kg` to `56 kg` and tap **"Update Field"**.
  3. Point to the blue badge: `✏️ Corrected by worker` with previous value `54 kg` preserved in the audit trail.
  4. Point to the dynamic Spoken Read-Back card:
     - Summary automatically regenerated to: *"...Maternal weight 56 kg..."*.
  5. Tap **"🔊 Read Aloud"** to play browser speech synthesis.
- **Spoken Narration:**
  > "Frontline safety requires human oversight. The ASHA worker notices the clinic scale actually read 56 kg. She taps to edit, the audit trail tags it as 'Corrected by worker', and the spoken read-back immediately regenerates with the verified number."
- **Fallback Line:** If system audio is muted, highlight the updated text box on screen.

---

### Slot 6 (2:20 – 2:40): Double-Submit Protected Save & Persistent History
- **Visual On Screen:** Beneficiary matching card, confirmation checkbox, and save state transitions.
- **Action:**
  1. Select existing beneficiary: **Sunita Devi (#BEN-101, Rampur Village)**.
  2. Check the confirmation box: *"Worker Confirmation: I confirm this visit record belongs to Sunita Devi"*.
  3. Tap **"Confirm & Save Health Record"**.
  4. Rapidly show the button locking: `⏳ Saving...` with double-submit protection.
  5. Screen transitions to `✅ Confirmed & Saved`.
  6. Tap **"View Beneficiary History"** (`/beneficiary/BEN-101`).
- **Spoken Narration:**
  > "The worker links the record to Sunita Devi—we never merge records automatically. Our double-submit guard locks the button against accidental double-taps. The record commits atomically to persistent SQLite storage, and the scheduled follow-up appears on Sunita's timeline."

---

### Slot 7 (2:40 – 3:00): Spoken Morning Briefing, Benchmark Results & Boundaries
- **Visual On Screen:** Return to Dashboard (`/`), showing updated follow-ups and tapping **"🔊 Read Today's Follow-ups Aloud"**.
- **Action:**
  1. Tap **"🔊 Read Today's Follow-ups Aloud"** to demonstrate the server-generated daily morning briefing.
  2. Display the evaluation summary slide or benchmark reference in the footer.
- **Spoken Narration:**
  > "Each morning, the worker taps one button to hear her scheduled visits read aloud. 
  > 
  > In technical evaluation across 40 multilingual synthetic transcripts, our safety rules achieved 100% extraction accuracy on benchmark-tuned cases with zero false-positive service extractions. ASHA Saathi packages into a hardened, non-root Docker container on port 3000 requiring zero cloud API keys to boot.
  > 
  > We make no clinical diagnostic claims. We give community health workers their evenings back. Thank you."

---

## Technical Rehearsal & Recording Checklist

| Checkpoint | Target Timestamp | Rehearsal Pass | What to Check |
| :--- | :---: | :---: | :--- |
| **Viewport & Banner** | 0:00 – 0:25 | [ ] | 375px mobile framing; `DEMO MODE: Use fictional data only` visible. |
| **Language Disclaimers** | 0:25 – 0:50 | [ ] | Dropdown shows Hinglish/Kanglish with speech limit caption. |
| **Mic Meter Disclaimer** | 0:50 – 1:25 | [ ] | Audio meter clearly shows "Microphone activity only. It does not recognise speech." |
| **Verbatim Evidence & Exclusion**| 1:25 – 1:55 | [ ] | Verbatim quote shown; planned IFA excluded from services; source badge visible. |
| **Tap-to-Edit & Read-Back** | 1:55 – 2:20 | [ ] | Weight updated `54` $\rightarrow$ `56 kg`; `✏️ Corrected` badge shown; TTS speaks. |
| **Double-Submit & History** | 2:20 – 2:40 | [ ] | Button shows `⏳ Saving...`; single visit saved in timeline. |
| **Spoken Briefing & Scope** | 2:40 – 3:00 | [ ] | Daily briefing audio plays; benchmark distinction stated; finishes $\le$ 3:00. |
