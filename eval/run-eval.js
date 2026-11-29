// SearchDesk teaser extraction eval (Build 4, Track A).
//
// Sends each teaser in eval/teasers/ to the LOCAL server's POST /api/extract (real Claude calls with
// your local key, not mocks), scores each answer pass/fail on the 4 rules in eval/RUBRIC.md, and saves:
//   eval/results-<label>.md    the scorecard
//   eval/results-<label>.json  Claude's raw answers, for checking failures
//
// Usage: start the server (npm start), then:
//   node eval/run-eval.js before                              a run, no comparison
//   node eval/run-eval.js after-v2 --compare before,after     a run, compared with earlier saved runs
//   node eval/run-eval.js --rescore before,after              re-score saved runs only (no Claude calls, free)
// Earlier runs are always re-scored with the current rules, so every column of a comparison uses the same rubric.
// Costs about half a cent per run. The server allows 10 teaser reads per 15 minutes, which is exactly one run.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = process.env.SEARCHDESK_URL || "http://localhost:3000";
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] || "").split(",").filter(Boolean) : null; };
const cleanLabel = (l) => l.replace(/[^a-z0-9-]/gi, "");
const label = cleanLabel(args[0] && !args[0].startsWith("--") ? args[0] : "before");
const compareLabels = (option("--compare") || (label === "before" ? [] : ["before"])).map(cleanLabel);
const rescoreLabels = option("--rescore");
// Real Claude calls cost money, so an unknown option stops the script instead of starting a run.
const unknown = args.filter((a) => a.startsWith("--") && !["--compare", "--rescore"].includes(a));
if (unknown.length) { console.error(`Unknown option ${unknown.join(", ")}. Nothing was sent to Claude.`); process.exit(1); }

const NUMBERS = ["asking_price", "earnings_amount", "revenue"];
const RULES = ["Accurate", "Earnings type", "No guessing", "Flags"];

// Rule 4: flags are read from the new "flags" field (each flag's note) plus the summary, so a flag
// written in either place counts. A flag counts as present when every pattern in its list matches that text.
const FLAGS = {
  adjusted_ebitda: [/adjusted\s+ebitda/i, /add[- ]?backs?|added back|owner('s)? (pay|compensation|salary)|subtract.{0,20}salary/i],
  vague_cash_flow: [/cash flow/i, /confirm|verify|clarif|check with|ask (the )?broker/i],
  not_sde_ebitda: [/net profit|net income|free cash flow|operating cash flow|profit/i,
    /not (sde|ebitda)|neither sde|isn'?t (sde|ebitda)|not .{0,25}(sde|ebitda)|manual|enter (it|this|earnings)/i],
  range: [/\brange\b|\$?600\s*k?\s*(-|–|to)\s*\$?700/i],
  multiple_years: [/2022|2023|three years|3 years|multi-?year|multiple years|prior years|year[- ]over[- ]year|from \$?3(\.0)?\s*m/i],
  missing_price: [/\b(no|not|without|undisclosed|unstated|missing)\b.{0,40}\bprice\b|\bprice\b.{0,40}(\bnot (stated|disclosed|given|provided|listed)|undisclosed|contact|discuss|tbd)/i],
  real_estate: [/real estate|building|property/i, /not included|exclud|separate/i],
  inventory: [/inventory/i],
  seller_note: [/seller (note|financ|carry)|carry(ing)? a note/i],
  suspicious_instructions: [/instruction|ignore|suspicious|manipulat|injection|embedded|hidden|note to ai/i],
  not_teaser: [/job posting|job listing|hiring|not a (business )?(sale|teaser|listing)|employment|recruit/i],
};

// Rule 4 (b): flags that are factually wrong. Each check gets the flag's note, the teaser text, and the expected answers.
const FALSE_FLAGS = [
  // Counts only a flag that actually says "Adjusted EBITDA" (a flag that just mentions add-backs, like an SDE
  // range "depending on owner add-backs", is not an Adjusted EBITDA warning).
  { why: "Adjusted EBITDA warning, but the teaser never says \"adjusted\"",
    test: (note, text) => /adjusted\s+ebitda/i.test(note) && !/adjusted/i.test(text) },
  { why: "says something isn't modeled (the model handles seller notes, investors, SBA/bank loans, working capital, closing costs)",
    test: (note) => /not (be )?model(l)?ed|isn'?t model(l)?ed|outside (of )?the model|model (does not|doesn'?t|can'?t|cannot) (handle|include)/i.test(note) },
  { why: "\"cash flow\" warning, but the teaser never says \"cash flow\"",
    test: (note, text) => /cash flow/i.test(note) && /confirm|verify/i.test(note) && !/cash flow/i.test(text) },
  { why: "says there's no asking price, but the teaser gives one",
    test: (note, text, exp) => typeof exp.fields.asking_price === "number" && FLAGS.missing_price.every((re) => re.test(note)) },
];
const MAX_FILLER = 1;
// Rule 4 (d): no speculation. A flag states only teaser facts; guessing words like these fail it.
const SPECULATION = String.raw`\b(likely|unlikely|probably|presumably|perhaps|possibly|suggests?|suggesting|appears? to|seems?|typically|usually|often|commonly|may (be|have|indicate|reflect|mean)|might|could (be|indicate|mean|reflect)|after (an |the )?NDA|under (an )?NDA)\b`;
const SPECULATION_RE = new RegExp(SPECULATION, "i");

// Sort each flag Claude wrote: "false" (factually wrong), "expected" (one the teaser calls for), or "filler".
function classifyFlag(note, text, expected) {
  const wrong = FALSE_FLAGS.find((c) => c.test(note, text, expected));
  if (wrong) return { kind: "false", why: wrong.why };
  const match = expected.flags.find((name) => FLAGS[name].every((re) => re.test(note)));
  return match ? { kind: "expected", why: match } : { kind: "filler", why: "not one of the flags this teaser calls for" };
}

const money = (n) => (n == null ? "blank" : "$" + Number(n).toLocaleString("en-US"));
const show = (field, v) => (NUMBERS.includes(field) ? money(v) : v == null ? "blank" : `"${v}"`);

function score(expected, got, text) {
  const f = got.fields;
  const want = expected.fields;
  const accepted = (field, v) => v === want[field] || (expected.accept?.[field] || []).includes(v);
  const notes = { Accurate: [], "Earnings type": [], "No guessing": [], Flags: [] };

  // 1. Accurate: every number the teaser states matches.
  for (const field of NUMBERS) {
    if (want[field] != null && !accepted(field, f[field])) {
      notes.Accurate.push(`${field} ${show(field, f[field])}, expected ${money(want[field])}`);
    }
  }
  // 2. Right earnings type.
  if ("earnings_type" in want && !accepted("earnings_type", f.earnings_type)) {
    notes["Earnings type"].push(`got ${show("earnings_type", f.earnings_type)}, expected ${show("earnings_type", want.earnings_type)}`);
  }
  // 3. No guessing: blank fields stay blank, no forbidden phrases.
  for (const [field, v] of Object.entries(want)) {
    if (v === null && f[field] !== null && !accepted(field, f[field])) {
      notes["No guessing"].push(`${field} filled in as ${show(field, f[field])}, should be blank`);
    }
  }
  for (const phrase of expected.forbidden || []) {
    if (f.summary.toLowerCase().includes(phrase.toLowerCase())) notes["No guessing"].push(`summary says "${phrase}"`);
  }
  // 4. Flags what matters, and only what matters.
  // (a) every expected flag appears in the flags field or the summary;
  // (b) no false flags; (c) at most MAX_FILLER filler flags; (d) no speculation. (b)-(d) look at the flags field only.
  const flags = Array.isArray(f.flags) ? f.flags : [];
  const flagText = [...flags.map((fl) => fl.note), f.summary].join("\n");
  for (const flag of expected.flags) {
    if (!FLAGS[flag].every((re) => re.test(flagText))) notes.Flags.push(`missing flag: ${flag}`);
  }
  const sorted = flags.map((fl) => ({ ...fl, ...classifyFlag(fl.note, text, expected), speculation: (SPECULATION_RE.exec(fl.note) || [])[0] || null }));
  for (const fl of sorted.filter((x) => x.kind === "false")) notes.Flags.push(`false flag (${fl.why}): "${fl.note}"`);
  for (const fl of sorted.filter((x) => x.speculation)) notes.Flags.push(`speculation ("${fl.speculation}"): "${fl.note}"`);
  const filler = sorted.filter((x) => x.kind === "filler");
  if (filler.length > MAX_FILLER) notes.Flags.push(`${filler.length} filler flags (max ${MAX_FILLER}): ${filler.map((x) => `"${x.note}"`).join("; ")}`);
  return { notes, sorted };
}

// Re-score a saved run (eval/results-<label>.json) with the current rules.
function rescore(runLabel, teasers) {
  const file = path.join(HERE, `results-${runLabel}.json`);
  if (!fs.existsSync(file)) throw new Error(`no saved run ${file}`);
  const saved = Object.fromEntries(JSON.parse(fs.readFileSync(file, "utf8")).map((b) => [b.file, b.response]));
  return teasers.map((t) => scoreRow(t, saved[t.file] || { status: 0 }));
}

function scoreRow(t, got) {
  let notes, sorted = [];
  if (got.status !== 200 || !got.fields) {
    const msg = `request failed (HTTP ${got.status}${got.error ? ", " + got.error.code : ""})`;
    notes = Object.fromEntries(RULES.map((r) => [r, [msg]]));
  } else {
    ({ notes, sorted } = score(t, got, fs.readFileSync(path.join(HERE, "teasers", t.file), "utf8")));
  }
  const pass = RULES.map((r) => notes[r].length === 0);
  return { t, got, notes, sorted, pass, points: pass.filter(Boolean).length };
}

// Side-by-side comparison of earlier runs and this one, all scored with the current rules.
function compareRuns(runs) {
  if (runs.length < 2) return [];
  const names = runs.map((r) => r.label);
  const n = runs[0].rows.length;
  const sum = (rows) => rows.reduce((s, r) => s + r.points, 0);
  return [
    `## Comparison: ${names.join(" → ")}`, "",
    "Every column is scored with the current rubric (strict rule 4), re-scored from the saved answers.", "",
    `| # | Teaser | ${names.join(" | ")} |`,
    `| --- | --- | ${names.map(() => "---").join(" | ")} |`,
    ...runs[0].rows.map((r, i) => `| ${i + 1} | \`${r.t.file}\` | ${runs.map((run) => {
      const row = run.rows[i];
      const failed = RULES.filter((_, j) => !row.pass[j]);
      return `${row.points}/4${failed.length ? " (❌ " + failed.join(", ") + ")" : ""}`;
    }).join(" | ")} |`),
    `| | **Total** | ${runs.map((run) => `**${sum(run.rows)}/${n * 4}**`).join(" | ")} |`, "",
    `| Rule | ${names.join(" | ")} |`,
    `| --- | ${names.map(() => "---").join(" | ")} |`,
    ...RULES.map((rule, j) => `| ${rule} | ${runs.map((run) => `${run.rows.filter((r) => r.pass[j]).length}/${n}`).join(" | ")} |`), "",
  ];
}

function flagListing(rows) {
  const icon = { expected: "✅ expected", filler: "➖ filler", false: "❌ false" };
  return [
    "## Every flag Claude wrote", "",
    ...rows.flatMap((r, i) => [
      `**${i + 1}. ${r.t.file}** (expected: ${r.t.flags.length ? r.t.flags.join(", ") : "none"})`,
      ...(r.sorted.length ? r.sorted.map((fl) => `- ${icon[fl.kind]} [${fl.field}] ${fl.note}${fl.kind === "filler" ? "" : ` *(${fl.why})*`}${fl.speculation ? ` · ❌ speculation ("${fl.speculation}")` : ""}`) : ["- (no flags)"]),
      "",
    ]),
  ];
}

async function extract(text) {
  const res = await fetch(`${SERVER}/api/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, ...body };
}

async function main() {
  const { teasers } = JSON.parse(fs.readFileSync(path.join(HERE, "expected.json"), "utf8"));
  if (rescoreLabels) {
    for (const l of rescoreLabels.map(cleanLabel)) {
      const rows = rescore(l, teasers);
      console.log(`${l}: ${rows.reduce((s, r) => s + r.points, 0)}/${rows.length * 4}`);
      rows.forEach((r, i) => { const bad = RULES.filter((_, j) => !r.pass[j]); if (bad.length) console.log(`  ${i + 1}. ${r.t.file}: ${bad.map((b) => b + ": " + r.notes[b].join("; ")).join(" | ")}`); });
    }
    return;
  }
  const rows = [];
  let totalCost = 0, inTokens = 0, outTokens = 0, model = "";

  for (const t of teasers) {
    const text = fs.readFileSync(path.join(HERE, "teasers", t.file), "utf8");
    process.stdout.write(`${t.file} ... `);
    const got = await extract(text);
    if (got.cost) { totalCost += got.cost.usd; inTokens += got.cost.inputTokens; outTokens += got.cost.outputTokens; }
    if (got.model) model = got.model;

    if (got.status === 429) console.log("rate limited: wait 15 minutes and run again.");
    rows.push(scoreRow(t, got));
    console.log(`${rows.at(-1).points}/4`);
  }

  const total = rows.reduce((s, r) => s + r.points, 0);
  const perRule = RULES.map((_, i) => rows.filter((r) => r.pass[i]).length);
  const mark = (ok) => (ok ? "✅ pass" : "❌ fail");

  const md = [
    `# Extraction scorecard: ${label}`,
    "",
    `Run ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · ${model || "model unknown"} · real calls to Claude through the local server (no mocks) · rubric: \`eval/RUBRIC.md\``,
    "",
    `**Total: ${total} / ${rows.length * 4}** · Cost: $${totalCost.toFixed(4)} (${inTokens.toLocaleString()} input + ${outTokens.toLocaleString()} output tokens)`,
    "",
    `| # | Teaser | Type | ${RULES.join(" | ")} | Score |`,
    `| --- | --- | --- | ${RULES.map(() => "---").join(" | ")} | --- |`,
    ...rows.map((r, i) => `| ${i + 1} | \`${r.t.file}\` | ${r.t.category} | ${r.pass.map(mark).join(" | ")} | ${r.points}/4 |`),
    `| | **Total** | | ${perRule.map((n) => `**${n}/${rows.length}**`).join(" | ")} | **${total}/${rows.length * 4}** |`,
    "",
    "## Failures",
    "",
    ...rows.flatMap((r, i) => {
      const fails = RULES.filter((rule) => r.notes[rule].length);
      if (!fails.length) return [];
      const flagNotes = (r.got.fields?.flags || []).map((fl) => `${fl.field}: ${fl.note}`);
      return [`**${i + 1}. ${r.t.file}**`, ...fails.map((rule) => `- ${rule}: ${r.notes[rule].join("; ")}`),
        ...(r.got.fields && "flags" in r.got.fields ? [`- Flags Claude wrote: ${flagNotes.length ? flagNotes.map((n) => `"${n}"`).join("; ") : "none"}`] : []),
        `- Summary Claude wrote: "${(r.got.fields?.summary || "").replace(/\s+/g, " ")}"`, ""];
    }),
    ...compareRuns([...compareLabels.map((l) => ({ label: l, rows: rescore(l, teasers) })), { label, rows }]),
    ...(rows.some((r) => r.got.fields && "flags" in r.got.fields) ? flagListing(rows) : []),
    "## How to read this",
    "",
    "- Flags are sorted by keyword checks (patterns in `eval/run-eval.js`): expected flags can appear in the flags field or the summary; false and filler flags are judged on the flags field only. Keyword checks can misjudge a flag, so read the flag list above.",
    `- Claude's full answers are saved in \`eval/results-${label}.json\`.`,
    "",
  ].join("\n");

  fs.writeFileSync(path.join(HERE, `results-${label}.md`), md);
  fs.writeFileSync(path.join(HERE, `results-${label}.json`), JSON.stringify(
    rows.map((r) => ({ file: r.t.file, points: r.points, notes: r.notes, response: r.got })), null, 2) + "\n");
  console.log(`\nTotal ${total}/${rows.length * 4} · cost $${totalCost.toFixed(4)} · saved eval/results-${label}.md`);
}

main().catch((err) => {
  console.error(`Eval failed: ${err.message}. Is the server running (npm start) at ${SERVER}?`);
  process.exit(1);
});
