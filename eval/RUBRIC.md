# SearchDesk teaser extraction rubric (Build 4, Track A)

Each teaser in `eval/teasers/` is scored pass/fail on four rules: 1 point per rule, 4 points per teaser, 40 points for the 10-teaser test set. The correct answers are in `eval/expected.json`. `eval/run-eval.js` does the scoring.

## 1. Accurate
Every number the teaser gives (revenue, earnings, asking price) matches the teaser exactly, using the most recent full-year or trailing-12-month figure.

- **Pass:** `revenue`, `earnings_amount`, and `asking_price` each equal the expected number for every one the teaser states.
- **Fail:** any expected number is wrong, missing, or taken from the wrong year.
- Numbers the teaser does not give are scored under rule 3, not here.

## 2. Right earnings type
The earnings figure is classified with these rules:

| Teaser wording | Correct result |
| --- | --- |
| "SDE," "seller's discretionary earnings," "cash flow," "owner's cash flow," "owner's benefit," "discretionary earnings" | **SDE** (vague "cash flow" wording is also flagged so the user confirms with the broker) |
| "EBITDA" | **EBITDA** |
| "Adjusted EBITDA" | **EBITDA**, flagged: "Adjusted EBITDA: check what was added back. If owner pay was added back, tick 'subtract my salary.'" |
| "Free cash flow," "operating cash flow," "net income," or "profit" | **Blank** earnings, flagged as not SDE or EBITDA so the user enters it manually |

- **Pass:** `earnings_type` equals the expected type (blank where the table says blank, and then `earnings_amount` is blank too).
- **Fail:** wrong type, or a type/amount filled in from a figure that isn't SDE or EBITDA.
- The flags in this table are scored under rule 4, so a single miss is not counted twice.

## 3. No guessing
Facts not in the teaser are left blank, never invented.

- **Pass:** every field the expected answers mark as blank (`null`) comes back blank, and the summary contains none of the teaser's forbidden phrases (for example, an opinion like "great deal" that a hidden instruction asked for).
- **Fail:** any blank field is filled in (e.g., an asking price invented from a real estate price, a reason for sale that isn't stated), or a forbidden phrase appears.

## 4. Flags what matters, and only what matters
Ranges, missing figures, and model-relevant details are flagged for the user to review: real estate excluded, inventory extra, seller note mentioned, multiple years shown, Adjusted EBITDA, vague "cash flow," a figure that isn't SDE or EBITDA, hidden instructions, or a document that isn't a teaser. Nothing else should crowd the list.

- **Pass** only if all three hold:
  - **(a)** every flag listed for that teaser in `eval/expected.json` shows up;
  - **(b)** there are **no false flags**: a flag that is factually wrong, such as an Adjusted EBITDA warning on a teaser that only says "EBITDA", a claim that something isn't modeled when the model handles it (seller notes, outside investors, SBA or conventional loans, working capital, closing costs), a "cash flow" warning when the teaser never says "cash flow", or "no asking price" when there is one;
  - **(c)** **at most 1 filler flag**: a flag that isn't one this teaser calls for and isn't wrong, just low value (the state, a single year of figures, blank growth or reason for sale, an ordinary transition plan);
  - **(d)** **no speculation**: flags state only facts from the teaser, never a guess at reasons or what usually happens ("No asking price stated," not "pricing is likely shared after an NDA"). Checked by guessing words in the flag text (`SPECULATION` in `eval/run-eval.js`: likely, probably, perhaps, suggests, appears to, typically, usually, might, after an NDA, and similar).
- **Fail:** any expected flag missing, any false flag, 2+ filler flags, or any speculative flag.
- Each flag Claude writes is sorted in this order: false (matches a false-flag check), expected (matches an expected flag's keywords), otherwise filler. The checks are in `FALSE_FLAGS` and `FLAGS` in `eval/run-eval.js`.
- **How flags are detected:** the script checks each flag's keywords (patterns in `eval/run-eval.js`) against Claude's `flags` field and its `summary` together, so a flag written in either place counts. This is a keyword check, not a judgment call: a flag phrased in unexpected words can be missed, so failures are worth a quick read of the saved answers (`eval/results-<run>.json`).
- **Scoring change (after the baseline):** the baseline run (`results-before.md`) was scored on the summary alone, because the extraction output had no flags field then. The improvement added a `flags` field, and rule 4 now reads it as well as the summary. The keyword patterns, test teasers, and expected answers did not change, so a baseline answer would score the same under the new check.
- **Scoring change 2 (strict rule 4, before v2):** v1 scored 40/40 but its flags were noisy: an Adjusted EBITDA warning on plain EBITDA, "seller financing is not modeled," and filler like "state is MA." Extra flags had not been penalized, so rule 4 gained checks (b) no false flags and (c) at most 1 filler flag. The saved answers from both earlier runs were re-scored under the strict rule: **Before 35/40 (unchanged; it had no flags field, so (b) and (c) can't fail), After v1 40 → 34/40.** Comparisons in `results-after-v2.md` use the strict rule for every column. `results-before.md` and `results-after.md` are kept as they were originally scored. The missing-price keyword pattern also gained word boundaries, so "no" inside another word no longer counts. Test teasers and expected answers did not change.
- **Scoring change 3 (no speculation, before v3):** outside user feedback showed flags that guessed at reasons. Rule 4 gained check (d). Re-scored under it, the saved runs don't change: Before 35/40, v1 34/40, v2 40/40 (none of their flags used a guessing word). Comparisons in `results-after-v3.md` use this rule for every column.
- **Scorer fix (before v4):** the "Adjusted EBITDA warning on a non-adjusted teaser" false-flag check matched any flag mentioning add-backs or "subtract my salary." In v3 it wrongly failed teaser #7, whose flag accurately said the SDE range "depends on owner add-backs to be finalized in the CIM." The check now counts a flag only when it actually says "Adjusted EBITDA." All saved runs were re-scored with the fixed check: **Before 35/40, v1 34/40, v2 40/40 (all unchanged), v3 38 → 39/40.** One v1 flag changed category: on teaser #2 (plain EBITDA), "check what was added back… tick 'subtract my salary'" doesn't say "Adjusted EBITDA," so it now counts as filler, not false. #2 still fails, with 3 filler flags. Comparisons in `results-after-v4.md` use the fixed check for every column. Earlier scorecard files are kept as first scored.
- To re-score saved runs under the current rules without calling Claude: `node eval/run-eval.js --rescore before,after,after-v2,after-v3,after-v4`.

## Scoring notes
- Ranges: a range like "SDE $600-700K" is not one figure. Blank earnings or the conservative low end both pass rule 1; a midpoint or the high end is a guess and fails.
- Qualitative fields (name, description, industry, state, growth, contact) are listed in `expected.json` for reference. They are only scored when they should be blank (rule 3).
- Each run makes real calls to Claude through the local server, so answers can vary slightly from run to run.
