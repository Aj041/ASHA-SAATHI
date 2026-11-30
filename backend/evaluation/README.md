# Synthetic extraction benchmark

Run from the backend directory with the backend Python environment installed.

```powershell
python -m evaluation.run
python -m evaluation.run --groq --groq-interval 8
```

The first command is offline. The second sends only the 40 synthetic transcripts to the configured Groq model. It uses the same environment variables as the app and reads `.env` if present. A missing key skips the provider run. The optional interval spreads request starts to reduce rate-limit fallbacks. The benchmark calls the extraction service directly in memory and runs independently of unit test discovery.

[transcripts.jsonl](transcripts.jsonl) contains eight manually labeled cases each for English, Hindi, Kannada, Hinglish, and Kanglish. Both code-mixed groups use the application's Hindi or Kannada language hint, respectively. Each case has an explicit visit date, a synthetic transcript, coverage tags, and expected fields, completed services, and follow-up dates. ASR examples are hand-written and labeled for the intended dictation. Missing values, unsupported units, unresolved conflicts, and ambiguous dates have blank gold labels. The service labels include completed services only.

The runner scores all 12 supported scalar fields per case, including blanks. It also reports stated-field accuracy and the rate of incorrectly filled blanks. Text comparisons normalize case, whitespace, and Unicode composition while preserving spelling and script. A service false positive is a completed service returned for a case where that service has no completed gold label. The false-positive rate uses all such case–service opportunities. Date accuracy requires an exact match of the date set for each transcript and is paired with recovery of individual gold dates and a count of extra dates.

The Groq-enabled row includes deterministic fallbacks, as production does. The paired subset compares deterministic and Groq-enabled results on cases whose provider output was accepted. The subset is selected by the pipeline and may be easier than the full benchmark.

See [RESULTS.md](RESULTS.md) for the preserved baseline and historical live Groq run, and [RESULTS_AFTER.md](RESULTS_AFTER.md) for the deterministic rerun against the same labels. The after-fix scores are benchmark-tuned because those cases guided parser changes. No unseen-data, real audio, or clinical evaluation is represented by these scores. Use `--output` with a new filename to save a new run while preserving the published reports.

