"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { STAGES, usePlan } from "@/hooks/use-plan";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  dailyTrend,
  diagnose,
  forecastByChannel,
  formatDelta,
  formatMetric,
  roas,
  totalsOf,
} from "@/lib/analytics";
import { SAMPLE_RESULTS } from "@/lib/demo";
import { SIM_FALLBACK } from "@/lib/sim-fallback";
import { profileFromDashboard, profileIsEmpty } from "@/lib/profile";
import { PRICING } from "@/lib/business-model";
import {
  getWorkspace,
  seedDemoWorkspace,
  useWorkspace,
  writeWorkspace,
} from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { TrendChart } from "@/components/charts";
import { Panel, SampleBadge } from "@/components/workspace/ui";

const NAV = [
  { href: "/profile", label: "Profile" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/analytics", label: "Analytics" },
  { href: "/business", label: "Business" },
];

const LOOP = [
  {
    step: "01",
    title: "Plan",
    body: "Name the business, category, audience, budget, goal and tone. The profile is the single source for everything else.",
    href: "/profile",
  },
  {
    step: "02",
    title: "Post",
    body: "Turn the plan into captions and a campaign, with editable copy in English, Hindi and Kannada.",
    href: "/content",
  },
  {
    step: "03",
    title: "Measure",
    body: "Enter results or import a CSV. CTR, conversion, cost per order and ROAS are computed locally.",
    href: "/analytics",
  },
  {
    step: "04",
    title: "Fix",
    body: "Anything more than 20% worse than forecast gets an evidence-backed fix, applied as a new version.",
    href: "/analytics",
  },
];

const FEATURES = [
  {
    title: "Campaign Lab",
    body: "Draft, Active and Completed states with an append-only version history.",
    href: "/campaigns",
    tag: "Version history",
  },
  {
    title: "Results analytics",
    body: "KPI tiles, trend, funnel, channel comparison and forecast vs actual.",
    href: "/analytics",
    tag: "CSV import",
  },
  {
    title: "Margin-safe offers",
    body: "The extra unit sales a discount needs before the margin is gone.",
    href: "/offers",
    tag: "Break-even",
  },
  {
    title: "Audience cards",
    body: "Needs, channels, message and offer per segment, with evidence from the brief.",
    href: "/audiences",
    tag: "No invented sizes",
  },
  {
    title: "Local-language kit",
    body: "Editable captions in three languages, with copy and a WhatsApp draft link.",
    href: "/content",
    tag: "EN · HI · KN",
  },
  {
    title: "Business model",
    body: "An editable revenue calculator and a fair category comparison.",
    href: "/business",
    tag: "Pro ₹499",
  },
];

export default function LandingPage() {
  const plan = usePlan();
  const { input, setInput, data, loading, stage, error, run } = plan;
  const workspace = useWorkspace();
  const router = useRouter();
  const seededInput = useRef(false);
  const [demoLoaded, setDemoLoaded] = useState(false);

  const sampleActual = totalsOf(SAMPLE_RESULTS);
  const sampleForecast = forecastByChannel(SAMPLE_RESULTS, SIM_FALLBACK);
  const sampleDx = diagnose(sampleActual, sampleForecast?.totals ?? null);
  const revenueDx = sampleDx.find((item) => item.key === "revenue");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("demo")) {
      seedDemoWorkspace();
      setDemoLoaded(true);
    }
    if (!seededInput.current) {
      seededInput.current = true;
      const current = getWorkspace();
      if (current.input && !input) setInput(current.input);
    }
    // Intentionally runs once on mount; the saved input is only seeded, never overwritten.
  }, []);

  useEffect(() => {
    if (!data) return;
    writeWorkspace((current) => ({
      ...current,
      dashboard: data,
      input: input || current.input,
      profile: profileIsEmpty(current.profile)
        ? profileFromDashboard(data, input)
        : current.profile,
    }));
  }, [data, input]);

  const activePlan = data ?? workspace.dashboard;

  function startDemo() {
    const current = getWorkspace();
    if (
      current.dashboard &&
      !window.confirm("Load the sample workspace? This replaces the saved plan in this browser.")
    ) {
      return;
    }
    seedDemoWorkspace();
    router.push("/profile");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="font-display text-lg uppercase tracking-wide">
            MarketMate<span className="text-primary">.</span>AI
          </Link>
          <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/profile"
            className="ml-auto inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:ml-0"
          >
            Open workspace
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="atmosphere relative overflow-hidden">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-24 lg:pt-16">
            <div className="relative z-10 space-y-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                Closed-loop marketing
              </p>
              <h1 className="font-display uppercase leading-[0.8] tracking-tight text-foreground text-[clamp(3.4rem,11vw,8.5rem)]">
                Plan.
                <br />
                Post.
                <br />
                <span className="text-primary">Measure.</span>
                <br />
                Fix.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                One description in. A measurable marketing loop out. Every number is computed in
                TypeScript; the AI only explains and writes.
              </p>

              <form
                className="space-y-3 rounded-3xl border border-border bg-card/80 p-4 shadow-[0_0_60px_rgba(204,255,0,0.06)] backdrop-blur sm:p-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!loading) void run(input);
                }}
              >
                <label
                  htmlFor="business-input"
                  className="block text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Describe your business
                </label>
                <textarea
                  id="business-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value.slice(0, 8000))}
                  rows={4}
                  placeholder="What you sell, where you are, who buys, your budget and your goal…"
                  className="w-full resize-y rounded-2xl border border-border bg-background/60 px-3 py-3 text-sm leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="submit"
                    disabled={loading || !input.trim()}
                    className="h-11 rounded-full px-6 text-sm font-bold"
                  >
                    {loading ? "Working…" : "Generate my plan"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setInput(SAMPLE_INPUT);
                    }}
                    className="h-11 rounded-full px-5 text-sm"
                  >
                    Use sample business
                  </Button>
                  <button
                    type="button"
                    onClick={startDemo}
                    className="inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Try the demo
                  </button>
                </div>
                {loading ? (
                  <div aria-live="polite" className="space-y-2">
                    <p className="text-xs text-muted-foreground">{STAGES[stage] || "Working…"}</p>
                    <div className="h-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full bg-primary transition-all duration-500"
                        style={{ width: `${((stage + 1) / STAGES.length) * 100}%` }}
                      />
                    </div>
                  </div>
                ) : null}
                {error ? (
                  <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  No account needed. Your plan is saved in this browser. Demo data is labelled and
                  never leaves the device.
                </p>
              </form>

              {demoLoaded && workspace.dashboard ? (
                <p className="text-xs font-semibold text-primary">
                  Sample workspace loaded. Open the workspace to walk the whole loop.
                </p>
              ) : null}
            </div>

            {/* Floating sample previews */}
            <div className="relative z-10 mx-auto grid w-full max-w-md gap-3 lg:max-w-none">
              <div className="floating-card rotate-[-2deg] rounded-3xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Sample campaign
                  </p>
                  <SampleBadge />
                </div>
                <p className="mt-2 font-display text-xl uppercase tracking-tight">
                  Afternoon Rescue
                </p>
                <p className="text-xs text-muted-foreground">Active · v2 · 14 days</p>
                <div className="mt-3 flex items-end gap-3">
                  <span className="font-display text-3xl text-primary">+50%</span>
                  <span className="pb-1 text-xs text-muted-foreground">
                    extra units needed at 20% off
                  </span>
                </div>
              </div>

              <div className="floating-card translate-x-2 rotate-[1.5deg] rounded-3xl border border-border bg-card p-4 sm:translate-x-8">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Sample results
                  </p>
                  <SampleBadge />
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Spend</p>
                    <p className="text-sm font-bold tabular-nums">
                      {formatMetric("spend", sampleActual.spend)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Revenue</p>
                    <p className="text-sm font-bold tabular-nums">
                      {formatMetric("revenue", sampleActual.revenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">ROAS</p>
                    <p className="text-sm font-bold tabular-nums text-primary">
                      {formatMetric("roas", roas(sampleActual))}
                    </p>
                  </div>
                </div>
              </div>

              <div className="floating-card -rotate-[1deg] rounded-3xl border border-primary/40 bg-primary/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                    Sample diagnosis
                  </p>
                  <SampleBadge />
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Revenue is {revenueDx ? Math.abs(revenueDx.gapPct ?? 0).toFixed(0) : "—"}% worse
                  than forecast.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Evidence: {formatMetric("revenue", sampleActual.revenue)} against{" "}
                  {formatMetric("revenue", revenueDx?.forecast ?? null)} forecast. Likely cause is a
                  hypothesis; the action is one change.
                </p>
              </div>
            </div>
          </div>

          {activePlan ? (
            <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
              <Panel id="plan-result" className="border-primary/30 bg-primary/5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                      Plan ready
                    </p>
                    <h2 className="font-display text-2xl uppercase tracking-tight">
                      {activePlan.profile.businessName}
                    </h2>
                    <p className="max-w-xl text-sm text-muted-foreground">
                      {activePlan.profile.tagline}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {activePlan.audiences.length} audiences · {activePlan.captions.length} captions ·{" "}
                      {activePlan.campaigns.length} campaigns · health {activePlan.analytics.healthScore}/100
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/profile"
                      className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground"
                    >
                      Open profile
                    </Link>
                    <Link
                      href="/analytics"
                      className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium hover:border-primary hover:text-primary"
                    >
                      Measure results
                    </Link>
                  </div>
                </div>
              </Panel>
            </div>
          ) : null}
        </section>

        {/* Four-step loop */}
        <section id="loop" className="border-t border-border/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                  The loop
                </p>
                <h2 className="mt-2 font-display text-4xl uppercase leading-none tracking-tight sm:text-5xl">
                  Plan. Post. Measure. Fix.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                The last step feeds the next plan. Nothing is overwritten, so you can compare the
                old version with the new one.
              </p>
            </div>
            <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {LOOP.map((item) => (
                <li key={item.step}>
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col gap-3 rounded-3xl border border-border bg-card p-5 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-display text-3xl text-primary">{item.step}</span>
                    <h3 className="font-display text-2xl uppercase tracking-tight">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                    <span className="mt-auto text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                      Open →
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              In the workspace
            </p>
            <h2 className="mt-2 max-w-3xl font-display text-4xl uppercase leading-none tracking-tight sm:text-5xl">
              Seven routes, one loop
            </h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <Link
                  key={feature.title}
                  href={feature.href}
                  className="group flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-fit rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {feature.tag}
                  </span>
                  <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                  <span className="mt-auto text-sm font-semibold text-primary">
                    Open {feature.title} →
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Forecast vs actual preview */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                Forecast vs actual
              </p>
              <SampleBadge />
            </div>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="max-w-2xl font-display text-4xl uppercase leading-none tracking-tight sm:text-5xl">
                The gap is the work
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                The same TypeScript functions that power the analytics page, run on labelled sample
                results. The simulator assumptions supply the forecast.
              </p>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
              <Panel>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Sample trend
                  </h3>
                  <SampleBadge />
                </div>
                <div className="mt-4">
                  <TrendChart points={dailyTrend(SAMPLE_RESULTS)} />
                </div>
              </Panel>
              <Panel className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Revenue gap
                  </h3>
                  <SampleBadge />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-border bg-background/40 p-3">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Actual</p>
                    <p className="text-lg font-bold tabular-nums">
                      {formatMetric("revenue", sampleActual.revenue)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-background/40 p-3">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Forecast</p>
                    <p className="text-lg font-bold tabular-nums">
                      {formatMetric("revenue", sampleForecast?.totals.revenue ?? null)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Gap</p>
                    <p className="text-lg font-bold tabular-nums text-destructive">
                      {formatDelta(revenueDx?.gapPct ?? null, 0)}
                    </p>
                  </div>
                </div>
                <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                  <li>
                    <span className="font-semibold text-foreground">Rule:</span> flag a metric more
                    than 20% worse than forecast.
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">Guard:</span> under 100
                    impressions or 30 clicks, the metric says “Not enough data”.
                  </li>
                  <li>
                    <span className="font-semibold text-foreground">Output:</span> evidence, a
                    hypothesis and one action that creates a new campaign version.
                  </li>
                </ul>
              </Panel>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              Proposed pricing
            </p>
            <h2 className="mt-2 font-display text-4xl uppercase leading-none tracking-tight sm:text-5xl">
              Start free. Upgrade when you measure.
            </h2>
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {PRICING.map((tier) => (
                <div
                  key={tier.key}
                  className={`flex flex-col gap-3 rounded-3xl border p-6 ${
                    tier.key === "pro"
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl uppercase tracking-tight">{tier.name}</h3>
                    {tier.key === "pro" ? (
                      <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary-foreground">
                        Most useful
                      </span>
                    ) : null}
                  </div>
                  <p className="text-3xl font-bold tabular-nums">
                    {tier.price === 0 ? "₹0" : `₹${tier.price.toLocaleString("en-IN")}`}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {tier.period}
                    </span>
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{tier.summary}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Proposed pricing in Indian rupees. There are no historical revenue, usage or growth
              claims on this page.
            </p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t border-border/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="overflow-hidden rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
                Start with the sample
              </p>
              <h2 className="mt-3 font-display text-5xl uppercase leading-[0.85] tracking-tight sm:text-7xl">
                Plan. Post.
                <br />
                Measure. <span className="text-primary">Fix.</span>
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Try the full loop on the sample café, offline. Then replace it with your own
                description and keep the same structure.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startDemo}
                  className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Try the demo
                </button>
                <Link
                  href="/profile"
                  className="inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-semibold hover:border-primary hover:text-primary"
                >
                  Open the workspace
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>MarketMate AI · a working prototype with deterministic numbers.</p>
          <p>Demo figures are labelled sample data. No testimonials, logos or traction claims.</p>
        </div>
      </footer>
    </div>
  );
}

