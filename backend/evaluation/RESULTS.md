# Synthetic extraction evaluation

The 40 fixtures contain eight transcripts per language group and use fixed visit dates. Gold labels represent the intended synthetic dictation, including recoverable ASR errors. Missing, conflicting, and unsupported values are expected to be blank.

Live Groq evaluation used model openai/gpt-oss-20b with a minimum of 8 seconds between request starts.

Groq output was accepted for 7/40 cases. Fallback cases (33) english-01, english-02, english-03, english-04, english-05, english-06, english-07, english-08, hindi-02, hindi-03, hindi-04, hindi-05, hindi-06, hindi-07, hindi-08, kannada-01, kannada-02, kannada-03, kannada-05, kannada-06, kannada-07, kannada-08, hinglish-02, hinglish-03, hinglish-04, hinglish-05, hinglish-07, kanglish-01, kanglish-02, kanglish-05, kanglish-06, kanglish-07, kanglish-08.

Fallback reasons rate_limit (17), unsupported_evidence (14), no_verified_fields (1), invalid_schema (1).

Accepted cases hindi-01, hinglish-01, hinglish-06, hinglish-08, kanglish-03, kanglish-04, kannada-04.

| Run | Cases | Field exact | Stated fields correct | Absent fields filled | Service FPR | Service recall | Follow-up set exact | Gold dates recovered | Extra dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Deterministic | 40 | 466/480 (97.1%) | 83/97 (85.6%) | 0/383 (0.0%) | 1/264 (0.4%) | 16/16 (100.0%) | 38/40 (95.0%) | 19/21 (90.5%) | 0 |
| Groq enabled, including fallbacks | 40 | 466/480 (97.1%) | 83/97 (85.6%) | 0/383 (0.0%) | 1/264 (0.4%) | 16/16 (100.0%) | 38/40 (95.0%) | 19/21 (90.5%) | 0 |
| Deterministic, paired subset | 7 | 84/84 (100.0%) | 18/18 (100.0%) | 0/66 (0.0%) | 0/45 (0.0%) | 4/4 (100.0%) | 5/7 (71.4%) | 3/5 (60.0%) | 0 |
| Groq-accepted subset | 7 | 84/84 (100.0%) | 18/18 (100.0%) | 0/66 (0.0%) | 0/45 (0.0%) | 4/4 (100.0%) | 5/7 (71.4%) | 3/5 (60.0%) | 0 |

Field exact includes missing slots. Stated fields correct uses only nonblank gold fields. Absent fields filled is an error rate. Service FPR uses all gold-negative case–service pairs across the seven supported services. Follow-up set exact includes empty sets. Gold dates recovered is exact-date recall on labeled dates.

## Field breakdown

| Run | Field | Exact | Stated correct |
| --- | --- | --- | --- |
| Deterministic | beneficiary_id | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | beneficiary_name | 40/40 (100.0%) | 35/35 (100.0%) |
| Deterministic | age | 40/40 (100.0%) | 6/6 (100.0%) |
| Deterministic | category | 40/40 (100.0%) | 8/8 (100.0%) |
| Deterministic | village | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | systolic_bp | 36/40 (90.0%) | 7/11 (63.6%) |
| Deterministic | diastolic_bp | 36/40 (90.0%) | 7/11 (63.6%) |
| Deterministic | weight_kg | 35/40 (87.5%) | 6/11 (54.5%) |
| Deterministic | temperature_celsius | 40/40 (100.0%) | 4/4 (100.0%) |
| Deterministic | pregnancy_month | 40/40 (100.0%) | 3/3 (100.0%) |
| Deterministic | pregnancy_weeks | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | vaccination_status | 39/40 (97.5%) | 4/5 (80.0%) |
| Groq enabled, including fallbacks | beneficiary_id | 40/40 (100.0%) | 1/1 (100.0%) |
| Groq enabled, including fallbacks | beneficiary_name | 40/40 (100.0%) | 35/35 (100.0%) |
| Groq enabled, including fallbacks | age | 40/40 (100.0%) | 6/6 (100.0%) |
| Groq enabled, including fallbacks | category | 40/40 (100.0%) | 8/8 (100.0%) |
| Groq enabled, including fallbacks | village | 40/40 (100.0%) | 1/1 (100.0%) |
| Groq enabled, including fallbacks | systolic_bp | 36/40 (90.0%) | 7/11 (63.6%) |
| Groq enabled, including fallbacks | diastolic_bp | 36/40 (90.0%) | 7/11 (63.6%) |
| Groq enabled, including fallbacks | weight_kg | 35/40 (87.5%) | 6/11 (54.5%) |
| Groq enabled, including fallbacks | temperature_celsius | 40/40 (100.0%) | 4/4 (100.0%) |
| Groq enabled, including fallbacks | pregnancy_month | 40/40 (100.0%) | 3/3 (100.0%) |
| Groq enabled, including fallbacks | pregnancy_weeks | 40/40 (100.0%) | 1/1 (100.0%) |
| Groq enabled, including fallbacks | vaccination_status | 39/40 (97.5%) | 4/5 (80.0%) |

## Language breakdown

| Run | Cases | Field exact | Stated fields correct | Absent fields filled | Service FPR | Service recall | Follow-up set exact | Gold dates recovered | Extra dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Deterministic / English | 8 | 93/96 (96.9%) | 19/22 (86.4%) | 0/74 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Hindi | 8 | 93/96 (96.9%) | 16/19 (84.2%) | 0/77 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Kannada | 8 | 95/96 (99.0%) | 17/18 (94.4%) | 0/78 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Hinglish | 8 | 92/96 (95.8%) | 14/18 (77.8%) | 0/78 (0.0%) | 1/52 (1.9%) | 4/4 (100.0%) | 6/8 (75.0%) | 3/5 (60.0%) | 0 |
| Deterministic / Kanglish | 8 | 93/96 (96.9%) | 17/20 (85.0%) | 0/76 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Groq enabled, including fallbacks / English | 8 | 93/96 (96.9%) | 19/22 (86.4%) | 0/74 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Groq enabled, including fallbacks / Hindi | 8 | 93/96 (96.9%) | 16/19 (84.2%) | 0/77 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Groq enabled, including fallbacks / Kannada | 8 | 95/96 (99.0%) | 17/18 (94.4%) | 0/78 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Groq enabled, including fallbacks / Hinglish | 8 | 92/96 (95.8%) | 14/18 (77.8%) | 0/78 (0.0%) | 1/52 (1.9%) | 4/4 (100.0%) | 6/8 (75.0%) | 3/5 (60.0%) | 0 |
| Groq enabled, including fallbacks / Kanglish | 8 | 93/96 (96.9%) | 17/20 (85.0%) | 0/76 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |

## Case failures

Values are shown as expected → actual. Case IDs refer to the fixture file.

| Case | Coverage | Deterministic | Groq enabled |
| --- | --- | --- | --- |
| english-02 | asr, relative-date | systolic_bp 120 → ∅; diastolic_bp 80 → ∅; weight_kg 60 → ∅ | systolic_bp 120 → ∅; diastolic_bp 80 → ∅; weight_kg 60 → ∅ |
| hindi-02 | asr, negated-service | weight_kg 53 → ∅ | weight_kg 53 → ∅ |
| hindi-08 | asr, explicit-date | systolic_bp 118 → ∅; diastolic_bp 76 → ∅ | systolic_bp 118 → ∅; diastolic_bp 76 → ∅ |
| kannada-02 | asr, negated-service | weight_kg 54 → ∅ | weight_kg 54 → ∅ |
| hinglish-01 | relative-date | follow-up dates 2027-01-11 → ∅ | follow-up dates 2027-01-11 → ∅ |
| hinglish-02 | asr, negated-service | systolic_bp 110 → ∅; diastolic_bp 70 → ∅; weight_kg 52 → ∅; vaccination_status not_given → ∅; extra service vaccination | systolic_bp 110 → ∅; diastolic_bp 70 → ∅; weight_kg 52 → ∅; vaccination_status not_given → ∅; extra service vaccination |
| hinglish-08 | negated-service, relative-date | follow-up dates 2026-12-29 → ∅ | follow-up dates 2026-12-29 → ∅ |
| kanglish-02 | asr, negated-service | systolic_bp 118 → ∅; diastolic_bp 76 → ∅; weight_kg 54 → ∅ | systolic_bp 118 → ∅; diastolic_bp 76 → ∅; weight_kg 54 → ∅ |
