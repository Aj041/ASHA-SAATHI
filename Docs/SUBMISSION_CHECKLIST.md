# ASHA Saathi: Final Submission Checklist

> **Submission Deadline:** 30 November 2026, 11:59 PM IST  
> **Target Submission Buffer:** 4 hours prior (Complete by 8:00 PM IST)  
> **Reviewer Instructions:** Both team members (Person 1 and Person 2) must walk through every item together. Leave checkboxes blank until physically verified. Do not mark any item as passed in advance.

---

## 1. Public GitHub Repository

| Check ID | Requirement | Verification Method | Status | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **S-01** | **Public Visibility** | Open repository URL in a private/incognito window without logging into GitHub. | [ ] | |
| **S-02** | **Zero Secrets / Hygiene** | Run `git log --all -S "gsk_"` and `git log --all -S "AIza"`. Zero secrets found. | [ ] | |
| **S-03** | **Clean `.env.example`** | Confirm root and folder `.env.example` files contain only harmless placeholders. | [ ] | |
| **S-04** | **Original Lines of Code** | Run `find frontend/src -type f \( -name "*.js" -o -name "*.jsx" \) -exec wc -l {} +`. Must be $\ge 300$ original LOC. | [ ] | |
| **S-05** | **Main README Completeness** | Root `README.md` includes project description, architecture, Docker instructions, and honest boundaries. | [ ] | |
| **S-06** | **Teammate Boundary Check** | Verify git commits reflect clear team division between frontend (Person 1) and backend/Docker (Person 2). | [ ] | |

---

## 2. Docker Startup from Fresh Clone

| Check ID | Requirement | Verification Method | Status | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **S-07** | **Fresh Clone Build** | In a temporary directory, run `git clone <url> && cd ASHA-SAATHI && docker compose up --build -d`. | [ ] | |
| **S-08** | **Zero `.env` Boot** | App starts completely without `.env` or external API keys using keyless deterministic mode. | [ ] | |
| **S-09** | **Mapped Port 3000** | Visiting `http://localhost:3000` loads ASHA Saathi mobile dashboard (NOT default server or 404 page). | [ ] | |
| **S-10** | **Demo Mode Banner** | Persistent demo banner displays prominently at top of all screens. | [ ] | |
| **S-11** | **Volume Persistence** | `docker compose down` followed by `docker compose up -d` preserves saved visits in SQLite. | [ ] | |
| **S-12** | **SPA Refresh on Deep Links** | Refreshing on `/record`, `/confirm`, or `/beneficiary/1` returns the app, not 404. | [ ] | |

---

## 3. Video Demonstration (YouTube)

| Check ID | Requirement | Verification Method | Status | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **S-13** | **Duration Limit** | Video length is $\le$ 3 minutes 00 seconds (03:00). | [ ] | |
| **S-14** | **Accessibility** | YouTube link is set to **Public** or **Unlisted** and loads in an incognito window. | [ ] | |
| **S-15** | **Core Flow Demonstrated** | Video clearly shows spoken briefing, dictation/preset, extraction, tap-to-edit correction, and history. | [ ] | |
| **S-16** | **Fictional Data Disclaimer** | Video visibly presents or states the fictional data disclaimer. | [ ] | |

---

## 4. Pitch Deck PDF (Six Slides)

| Check ID | Requirement | Verification Method | Status | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **S-17** | **Slide Count** | Pitch deck PDF contains exactly six slides. | [ ] | |
| **S-18** | **Selectable Text Content** | Slides contain real text (selectable and indexable), not flat image exports. | [ ] | |
| **S-19** | **Required Topics Covered** | Covers Problem/Solution, Users/Scale, Workflow, Tech Stack, Resilience/Costs, and Pilot Launch. | [ ] | |
| **S-20** | **Honest Boundary Statements** | Non-clinical boundary, language limits, and pilot validation clearly stated. | [ ] | |

---

## 5. Final Sign-off

- **Person 1 (Frontend & UX):** _______________________  **Date:** _______________
- **Person 2 (Backend & Docker):** _______________________  **Date:** _______________
- **Final Submission Timestamp:** _______________________
