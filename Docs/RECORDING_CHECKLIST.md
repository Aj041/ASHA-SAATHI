# ASHA Saathi: Video Demo Recording & Upload Checklist

> **Target Duration:** Strict limit $\le$ 3 minutes (03:00).
> **Script Reference:** Follow [DEMO_SCRIPT.md](file:///Users/sukruthasrigadde/stuff/ASHA-SAATHI/Docs/DEMO_SCRIPT.md) step-by-step.
> **Privacy Rule:** Synthetic, fictional household data only.

---

## 1. Pre-Recording Preparation

| Step | Item | Status | Notes |
| :---: | :--- | :---: | :--- |
| **1** | **Docker Environment** | [ ] | Follow the [Docker runbook](DOCKER_CHECK.md). Use a separate Compose project if you need an empty demo database. |
| **2** | **App URL** | [ ] | Open `http://localhost:3000` in browser. |
| **3** | **Demo Banner** | [ ] | Confirm persistent amber banner displays: `DEMO MODE: Keyless deterministic extraction active`. |
| **4** | **Browser Permissions** | [ ] | Ensure microphone permission is pre-granted to `http://localhost:3000` so no popups interrupt. |
| **5** | **Audio / TTS Output** | [ ] | Verify computer speaker volume is turned up to capture the read-aloud spoken briefing and read-back. |
| **6** | **Do Not Disturb** | [ ] | Turn on macOS / Windows "Do Not Disturb" to suppress desktop notifications and calendar alerts. |
| **7** | **Language Setting** | [ ] | Pre-select **Hinglish (Mixed)** or **English (India)** on the dashboard. |
| **8** | **Window Sizing** | [ ] | Set viewport to clean mobile width (375px or 390px) using Chrome DevTools Device Mode for optimal video framing. |

---

## 2. During Recording (The 3-Minute Take)

- **Target Duration:** 2 minutes 45 seconds to 2 minutes 55 seconds (never exceeding 3:00:00).
- **Pacing:** Calm, articulate, non-rushed.
- **Microphone Fallback Protocol:**
  > If speech recognition encounters ambient noise, an unexpected timeout, or network glitch on camera:
  > **Do not stop recording!** Immediately say:
  > *"Because browser speech models vary across devices, workers can tap a quick preset or type directly."*
  > Tap the `"Sunita Devi: ANC"` preset button and smoothly proceed to the confirmation screen.
- **Mandatory Flow Checkpoints:**
  1. Spoken daily briefing via `GET /api/briefing`.
  2. Dictating / applying visit transcript.
  3. Structured draft extraction with mode indicator visible.
  4. One deliberate tap-to-edit correction (change weight `54 kg` $\rightarrow$ `56 kg`).
  5. Spoken read-back regenerated and verified.
  6. Explicit worker checkbox confirmation and save.
  7. Verification in beneficiary history timeline.

---

## 3. Post-Recording & YouTube Upload

| Step | Item | Status | Notes |
| :---: | :--- | :---: | :--- |
| **1** | **Video Timing Check** | [ ] | Inspect recorded video file duration; confirm length is $\le$ 3:00. |
| **2** | **Upload to YouTube** | [ ] | Upload video file to YouTube. |
| **3** | **Visibility Setting** | [ ] | Set visibility to **Public** or **Unlisted** (NEVER Private). |
| **4** | **Title & Description** | [ ] | Title: `ASHA Saathi - Voice Documentation Companion Demo`. Include disclaimer: *"Synthetic fictional demo data only."* |
| **5** | **Logged-Out Test** | [ ] | Open video URL in a Private / Incognito browser window while logged out of Google to verify accessibility. |
| **6** | **Copy URL** | [ ] | Paste finalized link into submission form and `Docs/SUBMISSION_CHECKLIST.md`. |
