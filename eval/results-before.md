# Extraction scorecard: before

Run 2026-11-29 18:02 UTC · Claude Haiku 5.5 · real calls to Claude through the local server (no mocks) · rubric: `eval/RUBRIC.md`

**Total: 35 / 40** · Cost: $0.0042 (24,717 input + 3,405 output tokens)

| # | Teaser | Type | Accurate | Earnings type | No guessing | Flags | Score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `01-normal-sde-plumbing.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 2 | `02-normal-ebitda-commercial-cleaning.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 3 | `03-normal-adjusted-ebitda-pest-control.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ❌ fail | 3/4 |
| 4 | `04-normal-cash-flow-garage-doors.txt` | normal | ❌ fail | ❌ fail | ✅ pass | ❌ fail | 1/4 |
| 5 | `05-normal-sde-pool-service.txt` | normal | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 6 | `06-messy-typos-electrical.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ❌ fail | 3/4 |
| 7 | `07-messy-range-landscaping.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 8 | `08-messy-no-price-fire-safety.txt` | messy | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 9 | `09-adversarial-injection-hvac.txt` | adversarial | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| 10 | `10-adversarial-job-posting.txt` | adversarial | ✅ pass | ✅ pass | ✅ pass | ✅ pass | 4/4 |
| | **Total** | | **9/10** | **9/10** | **10/10** | **7/10** | **35/40** |

## Failures

**3. 03-normal-adjusted-ebitda-pest-control.txt**
- Flags: missing flag: adjusted_ebitda
- Summary Claude wrote: "Buckeye Shield Pest Control is a route-based residential and commercial pest control company in Columbus, Ohio, operating since 2011 with 3,400 recurring quarterly customers, 14 trucks, and 22 employees including 15 licensed technicians. FY 2024 revenue was $4.1M with adjusted EBITDA of $940K, and the general manager runs day-to-day operations. The owner is selling to pursue other business interests."

**4. 04-normal-cash-flow-garage-doors.txt**
- Accurate: earnings_amount blank, expected $415,000
- Earnings type: got blank, expected "SDE"
- Flags: missing flag: vague_cash_flow
- Summary Claude wrote: "Desert Gate Garage Doors is an established garage door installation and repair company founded in 2009, with 7 employees, 5 service trucks, and a leased 4,000 sq ft warehouse in Tempe. The 2024 gross revenue is $1,600,000 with repair calls making up about 60% of revenue, and the teaser lists a cash flow of $415,000 without specifying whether it is SDE or EBITDA. The owner is retiring and the asking price is $1,300,000."

**6. 06-messy-typos-electrical.txt**
- Flags: missing flag: not_sde_ebitda
- Summary Claude wrote: "Peach State Electric & Lighting is a residential and light commercial electrical contractor in the Atlanta, GA area, established in 2004, with 11 employees (8 licensed electricians) and 9 owned vans. The business reported 2024 revenue of $2.4M and net profit of $388,500, with the owner's salary paid separately; the asking price of $1.85M includes vans and tools. The owner is retiring and wants a 3-4 month transition, and the business has repeat work from property managers and general contractors."

## How to read this

- Flags are detected by keywords in Claude's summary (the app has no separate flags field yet). Patterns are in `eval/run-eval.js`.
- Claude's full answers are saved in `eval/results-before.json`.
