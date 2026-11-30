# ASHA Saathi: Hackathon Pitch Deck (6 Slides)

> **Document Purpose:** Presentation script and slide content for the final hackathon pitch.  
> **Formatting:** Exactly 6 core presentation slides plus 1 Title cover slide. Each slide contains an exact Title, concise bullet points, and an explicit one-line Speaker Note.  
> **Honesty & Verification Constraints:** Distinguishes benchmark-tuned synthetic extraction metrics from real-world clinical performance. Zero invented partnerships or diagnostic claims.

---

## Title Slide: Cover

### Title: ASHA Saathi (आशा साथी / ಆಶಾ ಸಾಥಿ)
**Subtitle:** Voice-First Mobile Documentation & Follow-Up Companion for Frontline Community Health Workers

- **The Mission:** Giving India's 1,000,000+ ASHA workers their evenings back by replacing hours of manual register transcription with a 30-second verified voice record.
- **Linguistic Reality:** Code-mixed Hinglish, Kanglish, Kannada, Hindi, and Indian English with clinical acronym standardization (BP, ANC, PNC, IFA, kg).
- **Core Principle:** Worker-in-the-loop oversight. AI never commits records automatically; every vital measurement displays verbatim transcript evidence and requires worker review.
- **Pragmatic Architecture:** Hardened single-port Docker container on port 3000, zero cloud API keys required, local SQLite persistence, and instant keyless startup.

> **Speaker Note:** "Welcome. We are presenting ASHA Saathi—a voice-first mobile companion designed to give India's one million frontline community health workers their evenings back."

---

## Slide 1: Problem & Solution

### Title: The Frontline Burden: Paper Registers vs. Patient Care

- **The Field Burden:** Over 1 million ASHAs walk 5–10 kilometers daily delivering maternal and child healthcare, but spend up to 3 hours every evening manually transcribing field notes into physical ledgers and portals.
- **The Cognitive Drain:** Critical follow-up dates (ANC checkups, high-risk hypertension, child vaccinations) are buried across paper diaries, leading to missed appointments.
- **Our Solution:** A voice-first mobile companion where ASHAs dictate visits in natural code-mixed speech, review structured vitals supported by verbatim transcript evidence, and receive spoken daily briefings.
- **Safety by Design:** Zero automated database commits; missing values show as "Not stated" (never defaulted or zero); planned care is never marked as completed care.

> **Speaker Note:** "ASHA Saathi transforms exhausting evening paperwork into a thirty-second voice verification, ensuring frontline workers spend less time with paperwork and more time with patients."

---

## Slide 2: Target Users & Operational Scale

### Title: Frontline Health Ecosystem & National Scale

- **Primary User:** Accredited Social Health Activists (ASHAs)—female community health volunteers serving ~1,000 rural residents (or ~2,500 urban residents) per worker *(Source: National Health Mission, MoHFW)*.
- **National Scale:** Over 1,000,000 active ASHAs operating across 28 states and 8 Union Territories across India.
- **Spoken Reality:** ASHAs naturally code-switch between regional languages (Hindi, Kannada) and English clinical acronyms (BP, IFA, ANC, PNC).
- **Mobile Hardware Constraints:** Workers use budget Android smartphones with variable connectivity, necessitating lightweight web interfaces and small bundle sizes.
- **Adoption Goal:** Active daily documentation across routine household visits validated through supervised field pilots.

> **Speaker Note:** "Over a million ASHA workers form the backbone of India's healthcare system; our tool is tailored specifically to their spoken dialect and mobile reality."

---

## Slide 3: Product Workflow & Safety Safeguards

### Title: Traceable Voice-to-Record Workflow

1. **Natural Input:** Worker speaks in code-mixed Hinglish/Kanglish, or selects one-touch mobile presets. A dedicated meter monitors microphone activity.
2. **Deterministic & AI Extraction:** Structured into standard clinical fields (Beneficiary, ANC/PNC type, Blood Pressure, Weight, Supplies, Follow-up Date).
3. **Traceable Evidence & Badges:** Every extracted field displays the verbatim supporting transcript quote and extraction engine tag (`⚙️ Deterministic Rules` / `🤖 Groq AI`).
4. **Safety Clarification Blockers:** Contradictory readings (e.g. *"BP 120/80 ... actually 130/85"*) halt saving until the worker reviews or clarifies. Planned and negated care are strictly excluded from completed services.
5. **Worker Audit Trail:** Tapping any field enables instant correction (e.g. `54 kg` $\rightarrow$ `56 kg`), updates the spoken read-back summary, and logs a `✏️ Corrected by worker` badge.

> **Speaker Note:** "From spoken words to confirmed records in under a minute, with verbatim transcript evidence and clarification blockers that keep the healthcare worker firmly in control."

---

## Slide 4: Multilingual Benchmark Evaluation

### Title: Rigorous Multilingual Evaluation & Honest Boundaries

- **Evaluation Benchmark:** 40 manually labeled synthetic test transcripts—8 each in English, Hindi, Kannada, Hinglish, and Kanglish—testing complex edge cases (planned care, negation, spoken corrections, date rollovers).
- **Benchmark-Tuned Extraction Results:**
  - *Overall Field Accuracy:* 97.1% $\rightarrow$ **100%** (post-fix deterministic engine).
  - *Stated-Field Accuracy:* 85.6% $\rightarrow$ **100%**.
  - *Follow-up Date Accuracy:* 95.0% $\rightarrow$ **100%**.
  - *Service False Positives:* **0 / 264** (0% false positives; planned services like *"agali baar IFA denge"* never marked as given).
- **Optional Groq LLM Inference:** Tested on the benchmark suite; 7/40 responses accepted while remaining fell back to deterministic rules due to rate limits or schema validation.
- **Critical Honest Limitation:** These results are **benchmark-tuned on synthetic cases**, not evaluated on unseen field data, and **not clinically validated**. Passing unit tests does not establish clinical safety.

> **Speaker Note:** "We tested 40 multilingual scenarios across five language variants, eliminating service false positives while remaining completely transparent that benchmark metrics are not clinical proof."

---

## Slide 5: Hardened Architecture, Privacy & Resilience

### Title: Zero-Cost Keyless Default & Hardened Container Architecture

- **Zero Cloud Costs:** Local deterministic rule engine boots instantly with zero third-party API keys and zero recurring cloud inference expenses.
- **Container Hardening:** Runs as a non-root user in a single Docker container on port 3000 with a read-only root filesystem, dropped Linux capabilities, and 256 KiB request-size limits.
- **Privacy & Secret Protection:** Transcripts and credentials are removed from logs and validation error messages; dotfile access is blocked; Git history audited clean of secrets.
- **Transaction & Draft Resilience:** Draft markers prevent duplicate records on concurrent submits or double-taps; database transactions roll back cleanly on errors. The browser preserves session draft state locally, while temporary SQLite drafts with transcripts are cleaned up during later extraction.
- **Honest Post-Submission Scope:** Authentication, PostgreSQL, true offline sync, and dedicated speech services are explicitly deferred post-hackathon.

> **Speaker Note:** "Unlike fragile cloud-dependent prototypes, ASHA Saathi runs keyless in a hardened Docker container, preserves drafts through network drops, and costs nothing to operate."

---

## Slide 6: Supervised Pilot Roadmap & Measurable Impact

### Title: Supervised Field Pilot Roadmap & Measurable Impact

- **Phase 1 Pilot Deployment:** 4-week supervised field pilot with 15–20 ASHA workers in a primary healthcare center (PHC) catchment area in collaboration with local medical officers.
- **Measurable Pilot KPIs:**
  - *Clerical Time Savings:* Target 60–75% reduction in evening documentation time.
  - *Visit Completion Rate:* Target $\ge 90\%$ verified visits without workflow abandonment.
  - *Worker Verification & Correction Rate:* Measuring field accuracy of blood pressure and weight adjustments.
  - *Follow-up Adherence:* Percentage of scheduled ANC/immunization visits completed on time.
  - *Worker Usability Score:* Standard System Usability Scale (SUS target $\ge 80$).
- **Strict Clinical Boundary:** Non-clinical documentation companion only; does not provide diagnostic advice, triage decisions, or replace trained medical staff.
- **Future ABDM Roadmap:** Post-pilot integration with Ayushman Bharat Digital Mission (ABDM) and national reproductive child health (RCH) portals.

> **Speaker Note:** "We validate before we scale: measuring real clerical relief and worker usability in a supervised clinical pilot before any state-level integration. Thank you."
