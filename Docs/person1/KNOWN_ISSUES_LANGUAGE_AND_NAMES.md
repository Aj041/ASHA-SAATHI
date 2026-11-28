# ASHA Saathi — Known Issues: Multilingual Code-Switching & Name Extraction

**Document Status:** Backlog / Deferred for Refinement  
**Owner:** Person 1 (Frontend & UX) & Person 2 (AI Extraction)  
**Date Logged:** 28 November 2026  
**Context:** Field reality of ASHA workers in India vs. Browser & Speech AI Limitations

---

## 1. Problem Statement

In real-world household visits across India, ASHA workers rarely speak in monolingual "textbook" Hindi, Kannada, or English. Instead, they naturally code-switch mid-sentence between regional languages and English medical terminology:

> **Example (Hinglish):**  
> *"Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. IFA ki 30 tablets di aur next follow-up 5th December ko schedule kiya."*

> **Example (Kanglish):**  
> *"Sunita Devi avara manege ANC visit madidevu. BP check madi 120/80 normal ide. IFA tablets kottu next visit December 5th ge fix madidevu."*

While humans understand this effortlessly, current web browser speech APIs and naive string extraction encounter specific technical bottlenecks documented below.

---

## 2. Speech Recognition (ASR) Bottlenecks

### 2.1 Browser Web Speech API Monolingual Constraint
* **Single Language Tag per Session:** The W3C `SpeechRecognition` specification forces a single BCP-47 tag (e.g. `recognition.lang = 'hi-IN'` or `'en-IN'`). It does not allow dynamic multilingual streaming in a single session.
* **Intra-Sentential Dropping:** 
  - When set to `hi-IN`, English verbs or loanwords are either dropped, phonetically forced into Devanagari (e.g., *"BP"* becomes *"बीपी"*, *"tablets"* becomes *"टैबलेट्स"*), or mistranscribed into unrelated Hindi vocabulary.
  - When set to `en-IN`, English medical terms are captured, but regional verbs and grammar (*"ka checkup kiya"*, *"diya tha"*, *"madidevu"*) are severely corrupted or filtered out as noise.
* **Regional Accent & Dialect Variance:** Dialects of Hindi (e.g., Bhojpuri, Maithili, Awadhi, Bundelkhandi) and regional accents in Kannada are not cleanly separated from standard models.

### 2.2 Cross-Browser & Platform Inconsistency
* **Google Chrome (Desktop / Android):** Uses Google Cloud speech servers (`speech.googleapis.com`). Requires uninterrupted network connectivity.
* **Brave Browser:** Strips and disables Google's cloud speech recognition backend by default for privacy reasons, throwing `event.error = 'network'`.
* **Mozilla Firefox:** Does not implement the Web Speech API by default.
* **Apple Safari (macOS / iOS):** Uses Apple's local Siri dictation engine, which handles Latin characters well but has different Indic dictionary support compared to Google.

---

## 3. Beneficiary Name Extraction Challenges

### 3.1 Grammatical Suffixes and Postpositions
In Indian languages, nouns are followed by case markers and postpositions:
* **Hindi:** `ka` (का), `ke` (के), `ki` (की), `ko` (को), `se` (से), `ke ghar` (के घर), `ji` (जी).
* **Kannada:** `avara` (ಅವರ), `ge` (ಗೆ), `avara manege` (ಅವರ ಮನೆಗೆ), `hathira` (ಹತ್ತಿರ).

**Risk:** Without careful grammatical boundary checks, the parser or AI extractor may over-capture the name:
- Raw speech: *"Pooja Kumari ke ghar visit kiya"*
- Faulty extraction: `beneficiary_name: "Pooja Kumari ke ghar"`
- Correct extraction: `beneficiary_name: "Pooja Kumari"`

### 3.2 Transliteration & Spelling Ambiguity
The same beneficiary name can be spelled differently across transcripts and registers:
- *Sunita Devi* vs *Suneeta Devi*
- *Pooja Kumari* vs *Puja Kumari*
- *Aarti* vs *Arti*
- *Devi* vs *Dbee* / *Dvi*

### 3.3 Name vs Common Noun Collisions
Names like *Asha* (hope/health worker), *Shanti* (peace), *Pooja* (worship), and *Rekha* (line) are also common nouns and may trigger false positives if context is ignored.

---

## 4. Clinical Entity Extraction Variances

### 4.1 Spoken Blood Pressure Formats
Workers speak blood pressure numbers in multiple colloquial styles:
- *"120/80"* (standard slash)
- *"120 by 80"* (English colloquial)
- *"130 over 85"* (medical colloquial)
- *"120 बटा 80"* (Hindi spoken fraction)
- *"120 80"* (spoken without separator)
- *"BP was 130"* (single reading, missing diastolic)

### 4.2 Spoken Weights and Units
- *"54 kg"*, *"54 kilo"*, *"54 किग्रा"*, *"54.5 kilos"*, *"ತೂಕ 54"*
- Distinguishing between maternal weight (typically $35\text{ kg} - 120\text{ kg}$) vs. infant birth weight ($1.5\text{ kg} - 5.0\text{ kg}$).

### 4.3 Follow-up Date Expressions
- Standard calendar dates: *"5th December"*, *"December 5"*, *"5 दिसंबर"*, *"5 ಡಿಸೆಂಬರ್"*.
- Relative spoken dates: *"next month 5th"*, *"agle mahine 5 tareekh"*, *"eradu vara nantara"* (after 2 weeks) $\rightarrow$ requires reference-date anchoring.

---

## 5. Mitigations Currently Implemented (Frontend)

1. **Universal Audio Engine**:
   - Implemented standard HTML5 `getUserMedia` and real-time audio volume visualizer (`useSpeechRecognition.js`) that works universally in **Brave, Chrome, Safari, and Firefox**.
2. **Clinical Entity & Script Harmonizer**:
   - `src/utils/codeSwitchParser.js` converts Devanagari/Kannada phonetic medical terms (*बीपी, एएनसी, आईएफए, किग्रा*) into clean Latin medical acronyms (`BP`, `ANC`, `IFA`, `kg`).
3. **41-Test Unit Test Suite**:
   - Automated tests (`src/utils/codeSwitchParser.test.js`) verifying name isolation, BP bounds validation ($70 \le \text{sys} \le 220$), weight normalization, and date parsing.
4. **Authentic Field Presets**:
   - One-tap quick presets on `/record` and `/voice-test` with authentic Hinglish and Kanglish dictations for testing and judging.
5. **Human-in-the-Loop Editable Fallback**:
   - Editable transcript box and typed fallback (as mandated by PRD non-negotiable rules).

---

## 6. Long-Term Architectural Solutions (Day 2 / Backend Roadmap)

When Person 2 implements backend AI extraction:
1. **Multilingual Backend ASR (e.g., Sarvam AI / Whisper Fine-Tuned)**:
   - Stream audio blobs from the frontend directly to a backend service running an Indic code-switching model trained on rural Indian speech.
2. **Fuzzy Beneficiary Record Matching**:
   - When a name is extracted from speech (e.g. *"Sunita Devi"*), query existing records in the SQLite database (`GET /api/beneficiaries?q=Sunita`) and prompt the worker:  
     *“Did you mean Sunita Devi (Ward 4, ID: BEN-101) or is this a new beneficiary?”*
3. **LLM Few-Shot Prompting for Code-Switching**:
   - Instruct the extraction LLM on the backend with 3–5 representative Hinglish and Kanglish sample pairs so it normalizes colloquial terms accurately without hallucinating.
