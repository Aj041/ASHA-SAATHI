# Three-minute demo outline

Use fictional data and follow the [Docker runbook](DOCKER_CHECK.md). For an offline-provider demonstration, leave Groq disabled. Rehearse with the actual browser and keep the typed transcript ready.

| Time | Show | Explain |
| --- | --- | --- |
| 0:00–0:25 | Dashboard and fictional-data notice | ASHA Saathi helps organize visit notes and follow-up dates for worker review. |
| 0:25–0:55 | Record screen | Dictate or paste `Fictional Anita, pregnant, BP 120/80, weight 54 kg, follow-up tomorrow.` The sound meter shows microphone activity. Speech recognition depends on the browser and device. |
| 0:55–1:25 | Review screen | Point out the extraction source, original evidence excerpts, and missing-field labels. The extract request creates a temporary draft. |
| 1:25–1:55 | Edit weight to `56 kg` and read back | Show the corrected value. Select a real backend record from the fictional database or explicitly create a new fictional beneficiary. |
| 1:55–2:25 | Confirm and save, then open history | Use the ID returned by the save. Show the confirmed measurements and scheduled follow-up. |
| 2:25–3:00 | Dashboard and limitations | Briefing covers pending dates due today or overdue. A follow-up scheduled for tomorrow appears in history and is outside today's briefing. Explain that the optional Groq mode sends transcripts to a third party and that this demo has no production access controls. |

If you present accuracy, use the [benchmark results](../backend/evaluation/README.md) and say that the after-fix results were measured on the same synthetic cases that informed the fixes.
