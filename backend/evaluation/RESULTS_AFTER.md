# Synthetic extraction evaluation

The 40 fixtures contain eight transcripts per language group and use fixed visit dates. Gold labels represent the intended synthetic dictation, including recoverable ASR errors. Missing, conflicting, and unsupported values are expected to be blank.

Groq was not requested.

| Run | Cases | Field exact | Stated fields correct | Absent fields filled | Service FPR | Service recall | Follow-up set exact | Gold dates recovered | Extra dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Deterministic | 40 | 480/480 (100.0%) | 97/97 (100.0%) | 0/383 (0.0%) | 0/264 (0.0%) | 16/16 (100.0%) | 40/40 (100.0%) | 21/21 (100.0%) | 0 |

Field exact includes missing slots. Stated fields correct uses only nonblank gold fields. Absent fields filled is an error rate. Service FPR uses all gold-negative case–service pairs across the seven supported services. Follow-up set exact includes empty sets. Gold dates recovered is exact-date recall on labeled dates.

## Field breakdown

| Run | Field | Exact | Stated correct |
| --- | --- | --- | --- |
| Deterministic | beneficiary_id | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | beneficiary_name | 40/40 (100.0%) | 35/35 (100.0%) |
| Deterministic | age | 40/40 (100.0%) | 6/6 (100.0%) |
| Deterministic | category | 40/40 (100.0%) | 8/8 (100.0%) |
| Deterministic | village | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | systolic_bp | 40/40 (100.0%) | 11/11 (100.0%) |
| Deterministic | diastolic_bp | 40/40 (100.0%) | 11/11 (100.0%) |
| Deterministic | weight_kg | 40/40 (100.0%) | 11/11 (100.0%) |
| Deterministic | temperature_celsius | 40/40 (100.0%) | 4/4 (100.0%) |
| Deterministic | pregnancy_month | 40/40 (100.0%) | 3/3 (100.0%) |
| Deterministic | pregnancy_weeks | 40/40 (100.0%) | 1/1 (100.0%) |
| Deterministic | vaccination_status | 40/40 (100.0%) | 5/5 (100.0%) |

## Language breakdown

| Run | Cases | Field exact | Stated fields correct | Absent fields filled | Service FPR | Service recall | Follow-up set exact | Gold dates recovered | Extra dates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Deterministic / English | 8 | 96/96 (100.0%) | 22/22 (100.0%) | 0/74 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Hindi | 8 | 96/96 (100.0%) | 19/19 (100.0%) | 0/77 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Kannada | 8 | 96/96 (100.0%) | 18/18 (100.0%) | 0/78 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |
| Deterministic / Hinglish | 8 | 96/96 (100.0%) | 18/18 (100.0%) | 0/78 (0.0%) | 0/52 (0.0%) | 4/4 (100.0%) | 8/8 (100.0%) | 5/5 (100.0%) | 0 |
| Deterministic / Kanglish | 8 | 96/96 (100.0%) | 20/20 (100.0%) | 0/76 (0.0%) | 0/53 (0.0%) | 3/3 (100.0%) | 8/8 (100.0%) | 4/4 (100.0%) | 0 |

## Case failures

Values are shown as expected → actual. Case IDs refer to the fixture file.

No scored failures.
