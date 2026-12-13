# SearchDesk: Sponsor Memo

**To:** Sponsor, Building with AI · **From:** Jordan Steinroeder · **Date:** December 14, 2026
**Decision: Continue**

## Why continue

I'm going to be SearchDesk's first real user. In February I start an ETA experiential class that requires me to run a live search and finish with a report on a real business I have submitted an LOI to. The slowest part of a search is deciding whether a deal is worth pursuing: pulling numbers out of a teaser or CIM, building a model, and testing whether a lender will finance it at the asking price. SearchDesk already does that in a few minutes. It reads the document, fills the input cells of a tested Excel template (verified against sample deals), and returns the max price at a 1.40x DSCR in four scenarios, which I can download and keep adjusting. The AI never does the math.

I also have early outside interest. Two searchers in NYU's ETA club have agreed to try it. One said that, at minimum, it would be very helpful for building the cash flow projections a bank asks for when you look for financing. My model already produces those projections, so the next build is about presenting them the way a lender expects.

## What I realistically need

"More AI" isn't the bottleneck. The AI has two narrow jobs: reading documents into structured inputs and drafting short summary text. Everything else is ordinary building I can do myself.

1. **Lender-ready output (Jan):** the model already projects 5 years of free cash flow and DSCR in four scenarios. Package that into what a bank expects to see: projections, DSCR by year, sources & uses, the debt schedule and a one-paragraph business summary. That's formatting work, not new modeling.
2. **CIM reading (Feb–Mar):** extend teaser extraction to full CIMs (40–60 pages), split into sections so each call stays under Haiku's 100K-token pricing threshold. I'll check the results by hand against 3–5 real CIMs from my own search before I rely on them.
3. **Accounts (only when outside users arrive):** a Supabase login with Row Level Security, so the club searchers' deals stay private.

## Costs

**Fixed (next 3 months):** Claude Pro at $20/mo = **$60**. Supabase and Render stay on free tiers ($0). The API key keeps its $5/month cap.

**Variable:** priced on Claude Haiku 5.5, which scored 40/40 on my 10-teaser eval (normal, messy and adversarial fictional teasers; real broker teasers are next). It costs $0.10 / $0.50 per million input/output tokens for prompts under 100K tokens.

| Task | Approx. tokens (in / out) | Cost |
|---|---|---|
| Teaser read + review flags | measured | ~$0.0006 |
| CIM read (kept under 100K) | ~80K / 3K | ~$0.01 |
| Lender package summary | ~20K / 3K | ~$0.004 |
| **One searcher, typical month** (50 teasers, 10 CIMs, 2 packages) | | **< $1** |

If a CIM prompt goes over 100K tokens, the rates rise 5x (to ~$0.08 per CIM). That's why the plan splits CIMs into sections. I'll only move to a bigger model for CIMs if hand-checked results show Haiku missing figures. I won't switch to save money.

## Domain expertise

- **My ETA professor or an experienced searcher:** to check whether the max-price, DSCR and returns views are the ones searchers actually use to make go/no-go calls, or whether something is missing.
- **An SBA lender:** to validate the lender package against what a bank needs to see. Northwest Bank's input already set my 1.40x DSCR default.

## Stakeholder meetings

No help needed. My ETA class and the contacts I already have cover these conversations.

## How I'll know it's working (by end of spring)

I'll have used SearchDesk to screen the deals behind my class LOI. At least two outside searchers will have run real deals through it. And a lender will have looked at the package and said it's usable.
