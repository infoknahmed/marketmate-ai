# MarketMate AI

A closed-loop marketing workspace for small businesses: **Profile → Plan → Content → Results → Improve**. One description in; a plan, captions, campaigns, measured results and one evidence-backed fix out.

Every number is computed in TypeScript. Gemini only writes copy and explanations. API keys stay server-side.

## Try it without a key

```bash
npm install
npm run dev
```

Open <http://localhost:3000/?demo=1>. Demo mode seeds the sample café workspace and makes **no Gemini calls**. Every route works offline and the workspace persists in `localStorage` across navigation.

Open any workspace route directly with `?demo=1` (`/profile?demo=1`, `/analytics?demo=1`, …) to seed the sample workspace if this browser has none yet.

## Routes

### The seven product requirements

| # | Requirement | Route | What is there |
|---|---|---|---|
| 1 | Profile | `/profile` | Name, category, city, products with price and unit cost, audience, budget, goal, tone. Prefills from the existing free-text plan. One typed storage module. Can generate a plan through the existing `/api/analyze` contract. |
| 2 | Content | `/content` | Editable captions in English, Hindi and Kannada, copy buttons, WhatsApp draft links. Prepared samples, Devanagari/Kannada font fallback. |
| 3 | Campaigns | `/campaigns` | Save a suggested campaign, edit it, set Draft / Active / Completed, append-only version history. |
| 4 | Customer groups | `/audiences` | Segment cards with needs, channels, a message and an offer, plus evidence from the brief. No invented segment sizes. |
| 5 | Offers | `/offers` | Margin-safe discount calculator: `required extra sales = d ÷ (m − d)`, with “Cannot break even” when `d ≥ m`. |
| 6 | Analytics | `/analytics` | Manual entry and CSV import, KPI tiles, trend, funnel, channel comparison, forecast vs actual, change over time. |
| 7 | Improvements | `/analytics` + `/campaigns` | Evidence, a hypothesis and one action per flagged metric. “Apply fix” creates a new campaign version without overwriting the old one. |

### Business requirements

| Requirement | Route | What is there |
|---|---|---|
| Target customers, benefits, expansion plan | `/business` | Audience summary from the profile, six product benefits, a Now / Next / Later expansion plan. |
| Revenue calculator | `/business` | Free ₹0, Pro ₹499/month, Agency ₹1,999/month, paying users per tier and monthly cost, all editable. MRR, ARR, profit, ARPU and margin, with dashes instead of division by zero. |
| Fair comparison | `/business` | Agencies, general chatbots, design tools and social schedulers: what they do, where they are stronger, and the MarketMate focus. No benchmarks or logos. |
| Landing page | `/` | Neon dark hero “PLAN. POST. MEASURE. FIX.”, the existing input, demo, sample preview cards, four-step loop, feature grid, forecast-vs-actual sample and proposed pricing. |

### Reachable tools

| Tool | Route |
|---|---|
| Content calendar with `.ics` download | `/tools` → Calendar |
| Caption duel (editable weighted rubric) | `/tools` → Duel |
| Competitor ad analysis with saved sample | `/tools` → Competitor |
| Brand kit: palette, monogram, WCAG contrast, font pairings | `/tools` → Brand kit |
| Export Markdown / JSON / captions CSV | `/tools` → Export |

## Architecture

**Stage 1 — marketing dashboard.** `POST /api/analyze` sends the business description to Gemini and returns one structured dashboard: profile, audiences, captions, campaigns, offers, analytics and improvements. The request has a deadline, shape validation and a saved fallback for the sample business.

**Stage 2 — growth simulator.** `POST /api/simulate` receives the description plus suggested channels and returns `SimAssumptions`: average order value, budget, repeat visits, margin and channels with cost per visitor, conversion rate and saturation.

**Deterministic engines.** `src/lib/simulator.ts` computes every projection. `src/lib/analytics.ts` adds CTR, conversion rate, cost per order, ROAS, AOV, period change, forecast-vs-actual and the 20% diagnosis rule. `src/lib/offers.ts` holds the margin maths. Nothing in these files calls the network.

**Closed loop.** `src/lib/workspace.ts` is the single typed persistence module (`localStorage` today). It stores the dashboard, profile, simulator assumptions, result rows, campaign versions and language kit. A database can replace its read/write functions without changing the UI. All routes read and write through it, so `?demo=1` survives navigation.

**Validation.** `src/lib/csv-import.ts` rejects bad rows with line-numbered messages. Stored data is normalised on read. Inputs are length-limited and numbers are clamped.

## Tests

```bash
npm test
```

This runs:

- `scripts/test-simulator.ts` — the existing deterministic engine, including zero and invalid inputs.
- `scripts/test-features.ts` — calendar, duel, brand kit, share, export.
- `scripts/test-closed-loop.ts` — new rates, zero denominators, the 20% rule, “Not enough data”, margin maths, campaign versions, CSV rejection, revenue model, profile prefill and language kit.
- `scripts/verify-safety-net.mjs` — demo/capture short-circuits and protected API contracts.

Then:

```bash
npx tsc --noEmit
npm run build
```

## Environment

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-side key for live generation. Not needed for `?demo=1`. |
| `GEMINI_MODEL` | Optional model override; the existing model setting is unchanged. |

## Honest limits

- Data lives in this browser. There is no account system or server database yet.
- Non-demo generation needs `GEMINI_API_KEY`; the sample workspace never calls Gemini.
- WhatsApp links open a draft. Nothing is posted or sent automatically.
- The comparison table states general category differences, not vendor benchmarks.
- No fake users, testimonials, logos, traction or performance claims. Demo figures are labelled “Sample data”.
