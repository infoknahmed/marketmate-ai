This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Architecture

MarketMate AI uses a two-stage pipeline.

**Stage 1 — marketing dashboard.** `POST /api/analyze` sends the business
description to Gemini and returns one structured dashboard JSON: profile,
audiences, captions, campaigns, offers, analytics and improvements. The request
has a 22s deadline, validates the response shape, and falls back to a saved
sample result for the sample business only.

**Stage 2 — growth simulator.** When the owner builds a growth model,
`POST /api/simulate` sends the description plus the suggested channels to Gemini
and receives `SimAssumptions`: the business's average order value, budget,
repeat visits, margin, and 3–4 channels with cost per visitor, conversion rate
and a saturation point.

**Deterministic engine.** Every projection is computed in the browser by
`src/lib/simulator.ts`, a pure TypeScript engine with no React and no network
calls. `project()`, `projectRange()`, `scenarioAllocation()` and `curve()` turn the
assumptions plus a spend allocation into clicks, customers, revenue, gross and
net profit and ROI. Moving a slider only re-runs this math, so the simulator
stays instant and works offline. Untrusted model output passes through
`sanitize()`, which clamps every number and fills gaps.

**Source-tagged assumptions.** Every business assumption carries
`{ value, source, note }`, where `source` is either `"input"` (the number
appears in the owner's description, with a quote) or `"assumed"` (a
conservative estimate). The UI shows that tag next to each editable field, so
measurements and estimates are never mixed up.

**Fallback layers.** Each stage degrades in three steps:

1. `live` — Gemini answered with a valid model.
2. `saved` — a saved sample model (`src/lib/sim-fallback.ts`) is used for the
   sample business when the AI is unavailable, or in `?demo=1` mode with no
   network call at all.
3. `defaults` — for any other business, `DEFAULT_ASSUMPTIONS` are shown with a
   visible notice that they are generic starting values.

`?capture=1` copies a live model to the clipboard so it can be pasted into the
saved fallback.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
