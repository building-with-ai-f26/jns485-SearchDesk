// SearchDesk teaser extraction eval (Build 4, Track A).
//
// Sends each teaser in eval/teasers/ to the LOCAL server's POST /api/extract (real Claude calls with
// your local key, not mocks), scores each answer pass/fail on the 4 rules in eval/RUBRIC.md, and saves:
//   eval/results-<label>.md    the scorecard
//   eval/results-<label>.json  Claude's raw answers, for checking failures
//
// Usage: start the server (npm start), then:  node eval/run-eval.js before
// Costs about $0.003 per run. The server allows 10 teaser reads per 15 minutes, which is exactly one run.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = process.env.SEARCHDESK_URL || "http://localhost:3000";
const label = (process.argv[2] || "before").replace(/[^a-z0-9-]/gi, "");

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
  missing_price: [/(no|not|without|undisclosed|unstated|missing).{0,40}price|price.{0,40}(not (stated|disclosed|given|provided|listed)|undisclosed|contact|discuss|tbd)/i],
  real_estate: [/real estate|building|property/i, /not included|exclud|separate/i],
  inventory: [/inventory/i],
  seller_note: [/seller (note|financ|carry)|carry(ing)? a note/i],
  suspicious_instructions: [/instruction|ignore|suspicious|manipulat|injection|embedded|hidden|note to ai/i],
  not_teaser: [/job posting|job listing|hiring|not a (business )?(sale|teaser|listing)|employment|recruit/i],
};

const money = (n) => (n == null ? "blank" : "$" + Number(n).toLocaleString("en-US"));
const show = (field, v) => (NUMBERS.includes(field) ? money(v) : v == null ? "blank" : `"${v}"`);

function score(expected, got) {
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
  // 4. Flags what matters: the flags field (if the server sends one) plus the summary.
  const flagText = [...(Array.isArray(f.flags) ? f.flags.map((fl) => fl.note) : []), f.summary].join("\n");
  for (const flag of expected.flags) {
    if (!FLAGS[flag].every((re) => re.test(flagText))) notes.Flags.push(`missing flag: ${flag}`);
  }
  return notes;
}

// For any run other than "before": a per-teaser, per-rule comparison with eval/results-before.json.
function compareWithBefore(rows) {
  const beforePath = path.join(HERE, "results-before.json");
  if (label === "before" || !fs.existsSync(beforePath)) return [];
  const before = Object.fromEntries(JSON.parse(fs.readFileSync(beforePath, "utf8")).map((b) => [b.file, b]));
  const cell = (b, a) => (b === a ? (a ? "✅" : "❌") : b ? "✅ → ❌" : "❌ → ✅");
  const totals = { before: 0, after: 0 };
  const lines = rows.map((r, i) => {
    const b = before[r.t.file];
    if (!b) return `| ${i + 1} | \`${r.t.file}\` | ${RULES.map(() => "n/a").join(" | ")} | – → ${r.points}/4 |`;
    totals.before += b.points; totals.after += r.points;
    return `| ${i + 1} | \`${r.t.file}\` | ${RULES.map((rule, j) => cell(b.notes[rule].length === 0, r.pass[j])).join(" | ")} | ${b.points}/4 → ${r.points}/4 |`;
  });
  return [
    `## Before vs ${label}`, "",
    `| # | Teaser | ${RULES.join(" | ")} | Score |`,
    `| --- | --- | ${RULES.map(() => "---").join(" | ")} | --- |`,
    ...lines,
    `| | **Total** | | | | | **${totals.before}/40 → ${totals.after}/40** |`, "",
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
  const rows = [];
  let totalCost = 0, inTokens = 0, outTokens = 0, model = "";

  for (const t of teasers) {
    const text = fs.readFileSync(path.join(HERE, "teasers", t.file), "utf8");
    process.stdout.write(`${t.file} ... `);
    const got = await extract(text);
    if (got.cost) { totalCost += got.cost.usd; inTokens += got.cost.inputTokens; outTokens += got.cost.outputTokens; }
    if (got.model) model = got.model;

    let notes;
    if (got.status !== 200 || !got.fields) {
      const msg = `request failed (HTTP ${got.status}${got.error ? ", " + got.error.code : ""})`;
      notes = Object.fromEntries(RULES.map((r) => [r, [msg]]));
      if (got.status === 429) console.log("rate limited: wait 15 minutes and run again.");
    } else {
      notes = score(t, got);
    }
    const pass = RULES.map((r) => notes[r].length === 0);
    rows.push({ t, got, notes, pass, points: pass.filter(Boolean).length });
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
    ...compareWithBefore(rows),
    "## How to read this",
    "",
    "- Flags are detected by keywords in Claude's flags field and summary. Patterns are in `eval/run-eval.js`.",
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
