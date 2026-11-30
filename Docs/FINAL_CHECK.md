# Manual verification checklist

Use the [Docker runbook](DOCKER_CHECK.md) to start a keyless local instance. Use fictional data throughout. Check the target desktop and mobile viewport on the actual demo browser. Record pass or fail based on what you observe.

| Check | Procedure and expected result | Result |
| --- | --- | --- |
| Local startup | Open the dashboard and the health endpoint. Health returns HTTP 200, `healthy`, and `connected`. The fictional-data-only disclosure is visible. | |
| Full flow | Type or paste a fictional transcript, review the draft, select or create a beneficiary, and explicitly confirm the save. Check history using the returned beneficiary ID. | |
| Speech fallback | Deny microphone permission or use a device without speech recognition. Verify typed and pasted inputs remain available. | |
| Evidence present | Extract `Fictional Anita, BP 120/80, weight 54 kg`. The BP and weight rows show original excerpts and deterministic source labels. | |
| Evidence absent | Omit weight and follow-up details. Verify missing optional fields have no quotes or source labels. | |
| Conflict blocking | Extract `Fictional Anita, BP 118/78, BP 124/82, weight 54 kg, weight 55 kg`. Both measurements remain uncertain. Attempt to save after correcting only BP, then supply an explicit valid weight correction and check that the save can proceed. | |
| Expiry and interrupted save | Use a fictional draft to exercise retry. After a timeout, check history before opening a new draft. A consumed draft rejects a repeated save. Re-extract an expired draft and review it again. | |
| Draft recovery and disclosure | Edit a field and reload in the same browser session. Verify the stored edits can be resumed. Check that the disclosure describes both browser session state and temporary SQLite drafts with transcripts, and that the clear action is scoped to the browser. | |
| Persistence | Stop and recreate the container using the same Compose project. Confirm history still contains the saved visit. | |
| Layout and keyboard | Use keyboard navigation and a narrow mobile viewport. Check focus, field editing, evidence details, and the save controls. | |

## Extraction accuracy

The [benchmark](../backend/evaluation/README.md) provides fixed synthetic labels and reproducible metrics for engineering verification. The after-fix results use the same transcripts that guided improvements. An unseen-data evaluation should use a separate frozen set with labels fixed before running the extractor. Its results should be reported separately from the existing benchmark.
