# Integration scenarios

Use the [local setup guide](../README.md#develop-locally) for real backend mode and the [manual verification checklist](FINAL_CHECK.md) for the current review flow. Mock mode is useful for UI work. Verify persistence and draft safeguards against the real backend.

| Scenario | Input or action | Expected behavior |
| --- | --- | --- |
| Partial reading | `Fictional Anita, BP 120` | The BP is withheld and clarification is required. |
| Conflicting measurements | `Fictional Anita, BP 118/78, BP 124/82, weight 54 kg, weight 55 kg` | Both measurement fields require valid corrections before a draft-based save. |
| Hinglish negation | `Kiran, vaccination given nahi thi.` | Vaccination stays out of completed services. The API records an explicit `not_given` status when supported. |
| Relative date | `Fictional Anita, follow-up tomorrow.` with `visit_date` set to `2026-11-30` | The follow-up date is `2026-12-01`. |
| Missing optional fields | `Fictional Anita, BP 120/80` | Weight and follow-up date remain absent. |
| History and follow-ups | Save a fictional visit with a follow-up, open its history, and query or update the follow-up through the documented API. | Use the actual returned IDs. The pending follow-up appears in briefing when due or overdue and leaves it once completed. |

The [benchmark fixtures](../backend/evaluation/transcripts.jsonl) supply additional reproducible examples. They are a development benchmark.
