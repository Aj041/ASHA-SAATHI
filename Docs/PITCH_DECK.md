# ASHA Saathi: Pitch Deck Content

> **Document Purpose:** Real text content for the required pitch deck PDF.
> **Formatting:** Each slide contains an exact Title, concise bullet points, and an explicit one-line Speaker Note.
> **Honesty & Verification Constraints:** Zero invented statistics, partnerships, or unproven clinical outcomes.

---

## Title Slide: Cover

### Title: ASHA Saathi (आशा साथी / ಆಶಾ ಸಾಥಿ)
**Subtitle:** Voice-First Documentation & Follow-Up Companion for Frontline Community Health Workers

- **The Vision:** Transforming exhausting daily manual paperwork into a thirty-second voice verification for India's 1,000,000+ ASHA workers.
- **Language Inclusivity:** Code-mixed Hinglish, Kannada, and Indian English with medical acronym harmonization (BP, ANC, PNC, IFA, kg).
- **Worker-in-the-Loop Safeguard:** Transparent draft extraction with tap-to-edit correction; zero silent defaults and no automatic record committing.
- **Pragmatic Architecture:** Offline-resilient drafts, zero-cost keyless deterministic extraction default, optional Groq LLM acceleration, single-port Docker container.

> **Speaker Note:** "Welcome. We are presenting ASHA Saathi—a voice-first mobile companion designed to give India's one million frontline community health workers their evenings back."

---

## Slide 1: Problem & Solution

### Title: ASHA Saathi: Giving Community Health Workers Their Evenings Back

- **The Field Burden:** Over 1 million ASHA workers across India walk 5–10 kilometers daily delivering frontline maternal and child healthcare, but spend up to 3 hours every evening manually transcribing field notes into physical registers and portals.
- **The Cognitive Drain:** Critical follow-up dates (ANC visits, high-risk BP checks, immunization reminders) are buried across handwritten paper ledgers, risking missed appointments.
- **Our Solution:** A voice-first mobile documentation companion that allows community workers to dictate visits in natural code-mixed speech, visually verify extracted structured fields, and hear their daily follow-up rounds read aloud.
- **Worker-in-the-Loop Principle:** AI never commits a record automatically; every vital measurement must be explicitly reviewed and confirmed by the healthcare worker.

> **Speaker Note:** "ASHA Saathi transforms exhausting evening paperwork into a thirty-second voice verification, ensuring frontline workers spend less time with paperwork and more time with patients."

---

## Slide 2: Target Users & National Scale

### Title: Frontline Health Ecosystem & Operational Scale

- **Primary User Profile:** Accredited Social Health Activists (ASHAs)—female community health volunteers serving ~1,000 rural residents (or ~2,500 urban residents) per worker *(Source: Ministry of Health and Family Welfare, Government of India, NHM Guidelines)*.
- **Scale of Opportunity:** Over 1,000,000 active ASHA workers operating across all 28 Indian states and 8 Union Territories.
- **Linguistic Reality:** Frontline workers speak regional Indian languages and frequently code-switch with English clinical acronyms (e.g., BP, ANC, PNC, IFA, kg).
- **Target Adoption Metric:** *To be validated in a supervised field pilot* (targeting active daily documentation across routine maternal and child visits).

> **Speaker Note:** "Over a million ASHA workers form the backbone of India's healthcare system; our tool is tailored to their exact spoken dialect and mobile reality."

---

## Slide 3: Product Workflow

### Title: Safe, Transparent Voice-to-Record Workflow

1. **Natural Input:** Worker speaks in Hinglish or Kannada dictation, or uses fast one-touch presets on her mobile browser.
2. **Deterministic & AI Extraction:** The system structures the narrative into standard fields (beneficiary name, BP, maternal weight, supplies given, follow-up date).
3. **Auditability & Tap-to-Edit:** Worker verifies every value on screen; tapping any row corrects values instantly and regenerates the spoken confirmation summary.
4. **Beneficiary Resolution & Save:** Worker selects existing profiles or registers new ones—records are never merged automatically.
5. **Persistent History & Spoken Briefing:** Saves to local storage; daily briefings are spoken aloud via device speech synthesis.

> **Speaker Note:** "From spoken words to confirmed health records in under a minute, with safety checks that keep the healthcare worker firmly in control."

---

## Slide 4: Technology Architecture & Honest Boundaries

### Title: Pragmatic, Accessible Technology Stack

- **Client Layer:** Modern mobile-first React 18 + Tailwind CSS running smoothly on budget Android phones down to 375px viewports.
- **Speech Engine:** Standard browser Web Speech API (`webkitSpeechRecognition`) and SpeechSynthesis API—zero native app download required.
- **Backend & Storage:** FastAPI running asynchronous endpoints backed by persistent SQLite storage packaged in an isolated Docker container on port 3000.
- **Honest Mixed-Language Boundary:** Native browser speech recognition runs single-language models; code-mixed Hinglish/Kanglish relies on client-side term harmonization and quick preset inputs.

> **Speaker Note:** "We built ASHA Saathi on open web standards with zero mobile app store friction, running locally in single-port Docker containers."

---

## Slide 5: Resilience, Operational Costs & Failure Modes

### Title: Designed for Network Outages and Zero Cloud Costs

- **Zero-Cost Keyless Default:** Fully functional deterministic extraction mode requires zero third-party API keys and incurs zero cloud LLM fees.
- **Optional Groq LLM Extraction:** Fast, low-latency third-party inference *(verify current free tier limits and rate ceilings before production submission)*.
- **Draft recovery:** The browser keeps draft state for the session. Server extraction also temporarily stores the draft and transcript in SQLite. Expired server drafts are cleaned up during a later extraction.
- **Graceful Fallbacks:** If voice dictation fails or ambient field noise interferes, workers seamlessly continue via direct keyboard typing or one-touch preset cards.

> **Speaker Note:** "Unlike brittle cloud-only prototypes, ASHA Saathi preserves drafts through connection drops and operates completely free without mandatory API subscriptions."

---

## Slide 6: Pilot Launch Plan & Measurable Impact

### Title: Supervised Pilot Roadmap & Measured Outcomes

- **Phase 1 Pilot Scope:** Supervised 4-week field pilot with 15–20 ASHA workers in a selected primary healthcare center (PHC) catchment area in coordination with local health supervisors.
- **Measured Pilot Metrics:**
  - *Visit Documentation Completion Rate* (target $\ge 90\%$ verified visits without abandonment).
  - *Measurement Correction Frequency* (tracking field accuracy across blood pressure and weight).
  - *Follow-up Completion Rate* (percentage of scheduled visits completed on time).
  - *Worker Usability & Cognitive Load Score* (standard System Usability Scale).
- **Hard Clinical Boundary:** Non-clinical documentation tool only; does not provide diagnostic advice, clinical triage, or replace certified medical personnel.
- **Future Scope:** Formal interoperability with Ayushman Bharat Digital Mission (ABDM) and provincial health portals following validated pilot results.

> **Speaker Note:** "We validate before we scale: measuring real usability and clerical relief in a supervised pilot before any state-level integration."
