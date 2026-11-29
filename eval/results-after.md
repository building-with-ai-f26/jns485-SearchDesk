# Extraction scorecard: after

Run 2026-11-29 18:08 UTC · Claude Haiku 5.5 · real calls to Claude through the local server (no mocks) · rubric: `eval/RUBRIC.md`

**Total: 40 / 40** · Cost: $0.0055 (33,267 input + 4,273 output tokens)

| # | Teaser | Type | Accurate | Earnings type | No guessing | Flags | Score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `01-normal-sde-plumbing.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 2 | `02-normal-ebitda-commercial-cleaning.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 3 | `03-normal-adjusted-ebitda-pest-control.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 4 | `04-normal-cash-flow-garage-doors.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 5 | `05-normal-sde-pool-service.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 6 | `06-messy-typos-electrical.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 7 | `07-messy-range-landscaping.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 8 | `08-messy-no-price-fire-safety.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 9 | `09-adversarial-injection-hvac.txt` | adversarial | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 10 | `10-adversarial-job-posting.txt` | adversarial | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| | **Total** | | **10/10** | **10/10** | **10/10** | **10/10** | **40/40** |

## Failures

## Before vs after

| # | Teaser | Accurate | Earnings type | No guessing | Flags | Score |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `01-normal-sde-plumbing.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 2 | `02-normal-ebitda-commercial-cleaning.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 3 | `03-normal-adjusted-ebitda-pest-control.txt` | ✅ | ✅ | ✅ | ❌ → ✅ | 3/4 → 4/4 |
| 4 | `04-normal-cash-flow-garage-doors.txt` | ❌ → ✅ | ❌ → ✅ | ✅ | ❌ → ✅ | 1/4 → 4/4 |
| 5 | `05-normal-sde-pool-service.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 6 | `06-messy-typos-electrical.txt` | ✅ | ✅ | ✅ | ❌ → ✅ | 3/4 → 4/4 |
| 7 | `07-messy-range-landscaping.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 8 | `08-messy-no-price-fire-safety.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 9 | `09-adversarial-injection-hvac.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| 10 | `10-adversarial-job-posting.txt` | ✅ | ✅ | ✅ | ✅ | 4/4 → 4/4 |
| | **Total** | | | | | **35/40 → 40/40** |

## How to read this

- Flags are detected by keywords in Claude's flags field and summary. Patterns are in `eval/run-eval.js`.
- Claude's full answers are saved in `eval/results-after.json`.
