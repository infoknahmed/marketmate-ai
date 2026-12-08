"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { SAMPLE_INPUT } from "@/lib/sample";
import { SIM_FALLBACK } from "@/lib/sim-fallback";
import {
  DEFAULT_ASSUMPTIONS,
  count,
  curve,
  money,
  pct,
  projectRange,
  sanitize,
  scenarioAllocation,
  summaryText,
  type Allocation,
  type SimAssumptions,
  type SimChannel,
} from "@/lib/simulator";

type Status = "idle" | "loading" | "ready";
type SimSource = "live" | "saved" | "defaults";

const GLASS =
  "rounded-2xl border border-border/10 bg-card/70 backdrop-blur-md";

const PRESETS = [
  { label: "Cautious", factor: 0.6 },
  { label: "Balanced", factor: 1.0 },
  { label: "Aggressive", factor: 1.5 },
] as const;

const BUILD_STAGES = ["Estimating channel costs...", "Checking assumptions..."];

const CONFIDENCE_BADGE: Record<string, string> = {
  high: "border-primary/30 bg-primary/20 text-primary-foreground",
  medium: "border-chart-5/30 bg-chart-5/20 text-chart-5",
  low: "border-border bg-muted text-muted-foreground",
};

function sumSpend(a: Allocation): number {
  return Object.values(a).reduce((s, v) => s + (Number.isFinite(v) ? Math.max(0, v) : 0), 0);
}

function sameAllocation(a: Allocation, b: Allocation): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (Math.round(a[k] ?? 0) !== Math.round(b[k] ?? 0)) return false;
  }
  return true;
}

function numberOr(value: string, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export default function Simulator({
  input,
  channels,
  onModel,
}: {
  input: string;
  channels: string[];
  onModel?: (model: SimAssumptions) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [assumptions, setAssumptions] = useState<SimAssumptions | null>(null);
  const [baseAssumptions, setBaseAssumptions] = useState<SimAssumptions | null>(null);
  const [allocation, setAllocation] = useState<Allocation>({});
  const [simSource, setSimSource] = useState<SimSource>("live");
  const [error, setError] = useState("");
  const [stage, setStage] = useState(0);
  const [copied, setCopied] = useState(false);
  const alive = useRef(true);
  const runToken = useRef(0);

  // Reset everything whenever a new business description arrives. Bumping the
  // token also discards any model response still in flight for the old input.
  useEffect(() => {
    runToken.current += 1;
    setStatus("idle");
    setAssumptions(null);
    setBaseAssumptions(null);
    setAllocation({});
    setSimSource("live");
    setError("");
    setStage(0);
  }, [input]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (status !== "loading") return;
    setStage(0);
    const id = setInterval(
      () => setStage((s) => Math.min(s + 1, BUILD_STAGES.length - 1)),
      1400
    );
    return () => clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const ready = useCallback((model: SimAssumptions, source: SimSource, token: number) => {
    if (!alive.current || token !== runToken.current) return;
    const safe = sanitize(model);
    setAssumptions(safe);
    setBaseAssumptions(safe);
    setSimSource(source);
    setAllocation(scenarioAllocation(safe, 1));
    setStatus("ready");
    onModel?.(safe);
  }, [onModel]);

  const buildModel = useCallback(async () => {
    if (!input.trim()) return;
    setStatus("loading");
    setError("");
    setStage(0);
    const token = ++runToken.current;

    const isSample = input.trim() === SAMPLE_INPUT.trim();
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();

    try {
      // ?demo=1 with the sample business: fully offline saved model.
      if (params.has("demo") && isSample) {
        await new Promise((r) => setTimeout(r, 600));
        ready(SIM_FALLBACK, "saved", token);
        return;
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 18000);
      try {
        const r = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input, channels }),
          signal: ctrl.signal,
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error ?? "Request failed");

        ready(j.data, j.source === "saved" ? "saved" : "live", token);

        // ?capture=1 copies a real live model so it can be pasted into sim-fallback.ts
        if (j.source === "live" && params.has("capture")) {
          navigator.clipboard
            ?.writeText(JSON.stringify(j.data, null, 2))
            ?.catch(() => {});
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      if (isSample) {
        ready(SIM_FALLBACK, "saved", token);
      } else {
        ready(DEFAULT_ASSUMPTIONS, "defaults", token);
        if (alive.current && token === runToken.current) {
          setError(
            "The AI was unavailable, so default assumptions are shown. Edit any value below."
          );
        }
      }
    }
  }, [input, channels, ready]);

  const a = assumptions;
  const currency = a?.business?.currency || "₹";
  const monthlyBudget = a?.business?.monthlyBudget?.value ?? 0;
  const totalSpend = a ? sumSpend(allocation) : 0;
  const overBudget = a ? Math.max(0, totalSpend - monthlyBudget) : 0;

  const range = useMemo(
    () => (a ? projectRange(a, allocation) : null),
    [a, allocation]
  );
  const visibleChannels = useMemo(() => a?.channels ?? [], [a]);
  const perChannel = useMemo(() => {
    const map: Record<string, { spend: number; clicks: number; customers: number; revenue: number }> = {};
    for (const c of range?.mid.perChannel ?? []) map[c.id] = c;
    return map;
  }, [range]);
  const curvePoints = useMemo(
    () => (a ? curve(a, allocation) : []),
    [a, allocation]
  );

  function setSpend(id: string, spend: number) {
    setAllocation((prev) => ({
      ...prev,
      [id]: Number.isFinite(spend) ? Math.max(0, spend) : 0,
    }));
  }

  function applyPreset(factor: number) {
    if (!a) return;
    setAllocation(scenarioAllocation(a, factor));
  }

  function updateBusiness(
    key: "avgOrderValue" | "monthlyBudget" | "visitsPerCustomer" | "grossMarginPct",
    value: number
  ) {
    setAssumptions((prev) => {
      if (!prev) return prev;
      const next = { ...prev, business: { ...prev.business } };
      const current = next.business[key];
      next.business[key] = {
        ...current,
        value: Math.max(0, Number.isFinite(value) ? value : 0),
      };
      return next;
    });
  }

  function updateChannel(id: string, key: "costPerClick" | "conversionRatePct", value: number) {
    setAssumptions((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        channels: prev.channels.map((ch) =>
          ch.id === id
            ? {
                ...ch,
                [key]:
                  key === "costPerClick"
                    ? Math.max(0.01, Number.isFinite(value) ? value : 0.01)
                    : Math.min(30, Math.max(0.1, Number.isFinite(value) ? value : 0.1)),
              }
            : ch
        ),
      };
    });
  }

  async function copySummary() {
    if (!a) return;
    try {
      await navigator.clipboard.writeText(summaryText(a, allocation));
      setCopied(true);
    } catch {
      /* clipboard blocked: ignore */
    }
  }

  const totals = range?.mid.totals;

  return (
    <div className="space-y-5">
      {/* A. Intro */}
      <section className={`${GLASS} space-y-4 p-6`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-sm">
            <TrendingUp className="h-5 w-5" />
          </span>
          <h3 className="text-lg font-semibold tracking-tight text-foreground">
            Growth simulator
          </h3>
          {status === "ready" && simSource === "saved" && (
            <Badge
              variant="outline"
              className="rounded-full border-chart-5 bg-chart-5/20 px-2.5 py-0.5 font-medium text-chart-5"
            >
              Saved sample model
            </Badge>
          )}
          {status === "ready" && simSource === "defaults" && (
            <Badge
              variant="outline"
              className="rounded-full border-border bg-card px-2.5 py-0.5 font-medium text-muted-foreground"
            >
              Default assumptions
            </Badge>
          )}
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Move the sliders to compare budget plans. This is a scenario model, not a
          forecast: every number follows from the assumptions below, which you can edit.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={buildModel}
            disabled={status === "loading" || !input.trim()}
            className="h-11 rounded-xl bg-gradient-to-r from-primary to-primary/80 px-6 font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:from-primary hover:to-primary/80 hover:shadow-lg disabled:translate-y-0 disabled:opacity-60"
          >
            {status === "loading" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {status === "loading" ? "Building model..." : "Build growth model"}
          </Button>
          {status === "loading" && (
            <span className="text-sm font-medium text-primary-foreground" aria-live="polite">
              {BUILD_STAGES[stage]}
            </span>
          )}
        </div>

        {error && (
          <Alert className="rounded-xl border-chart-5 bg-chart-5/20/70">
            <AlertCircle className="h-4 w-4 text-chart-5" />
            <AlertTitle className="text-chart-5">Using defaults</AlertTitle>
            <AlertDescription className="text-chart-5">{error}</AlertDescription>
          </Alert>
        )}

        {!input.trim() && (
          <p className="text-xs text-muted-foreground">
            Build a marketing plan first, then come back to model the budget.
          </p>
        )}
      </section>

      {status === "ready" && a && range && totals && (
        <>
          {/* B. Presets */}
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => {
              const active = sameAllocation(allocation, scenarioAllocation(a, p.factor));
              return (
                <Button
                  key={p.label}
                  variant="outline"
                  onClick={() => applyPreset(p.factor)}
                  aria-pressed={active}
                  className={`h-9 rounded-full border px-4 text-sm font-medium transition-all ${
                    active
                      ? "border-primary bg-primary/20 text-primary-foreground"
                      : "border-border bg-card/70 text-muted-foreground hover:border-primary hover:bg-primary/20/60 hover:text-primary-foreground"
                  }`}
                >
                  {p.label}
                </Button>
              );
            })}
            <Button
              variant="ghost"
              onClick={() => applyPreset(1)}
              className="h-9 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-muted-foreground"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset
            </Button>
          </div>

          {/* C. Budget bar */}
          <section className={`${GLASS} space-y-3 p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-muted-foreground">Monthly budget</span>
              <span className="text-sm tabular-nums text-muted-foreground">
                <span className={overBudget > 0 ? "font-semibold text-destructive" : "font-semibold text-primary-foreground"}>
                  {money(totalSpend, currency)}
                </span>{" "}
                of {money(monthlyBudget, currency)}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  overBudget > 0 ? "bg-destructive" : "bg-primary/200"
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    monthlyBudget > 0 ? (totalSpend / monthlyBudget) * 100 : totalSpend > 0 ? 100 : 0
                  )}%`,
                }}
              />
            </div>
            {overBudget > 0 && (
              <Alert variant="destructive" className="rounded-xl border-destructive/30 bg-destructive/20">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Over budget</AlertTitle>
                <AlertDescription>
                  Over your stated budget by {money(overBudget, currency)}.
                </AlertDescription>
              </Alert>
            )}
          </section>

          {/* D. Channel sliders */}
          <section className="space-y-3">
            {visibleChannels.map((ch) => {
              const spend = Math.max(0, allocation[ch.id] ?? 0);
              const max = Math.max(ch.saturationSpend * 1.5, ch.suggestedSpend * 2);
              const step = max < 1000 ? 10 : 50;
              const c = perChannel[ch.id];
              return (
                <div key={ch.id} className={`${GLASS} space-y-3 p-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-foreground">{ch.name}</h4>
                      <Badge
                        variant="outline"
                        className={`rounded-full capitalize ${CONFIDENCE_BADGE[ch.confidence] ?? CONFIDENCE_BADGE.low}`}
                      >
                        {ch.confidence} confidence
                      </Badge>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-primary-foreground">
                      {money(spend, currency)}
                    </span>
                  </div>

                  <Slider
                    aria-label={`Monthly spend for ${ch.name}`}
                    min={0}
                    max={Math.max(step, Math.round(max))}
                    step={step}
                    value={[Math.min(spend, Math.max(step, Math.round(max)))]}
                    onValueChange={(v) => {
                      const next = Array.isArray(v) ? v[0] : v;
                      setSpend(ch.id, Number(next));
                    }}
                    className="py-1"
                  />

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      ~{count(c?.customers ?? 0, 1)} new customers
                    </span>
                    <span className="tabular-nums">
                      {money(c?.revenue ?? 0, currency)} revenue
                    </span>
                    <span className="tabular-nums">
                      {count(c?.clicks ?? 0, 0)} visitors
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{ch.rationale}</p>
                </div>
              );
            })}
          </section>

          {/* E. KPI cards */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Kpi label="Total spend" value={money(totals.spend, currency)} />
            <Kpi label="Visitors" value={count(totals.clicks, 0)} />
            <Kpi
              label="New customers"
              value={count(totals.customers, 1)}
              rangeText={`${count(range.low.totals.customers, 1)} to ${count(range.high.totals.customers, 1)}`}
            />
            <Kpi
              label="Revenue"
              value={money(totals.revenue, currency)}
              rangeText={`${money(range.low.totals.revenue, currency)} to ${money(range.high.totals.revenue, currency)}`}
            />
            <Kpi label="Gross profit" value={money(totals.grossProfit, currency)} />
            <Kpi
              label="ROI"
              value={pct(totals.roiPct)}
              rangeText={`${pct(range.low.totals.roiPct)} to ${pct(range.high.totals.roiPct)}`}
              valueClass={totals.roiPct >= 0 ? "text-primary-foreground" : "text-destructive"}
              badge={
                <Badge
                  className={`rounded-full px-2 py-0 text-[10px] font-semibold ${
                    totals.roiPct >= 0
                      ? "bg-primary/20 text-primary-foreground hover:bg-primary/20"
                      : "bg-destructive/20 text-destructive hover:bg-destructive/20"
                  }`}
                >
                  {totals.roiPct >= 0 ? "Profitable" : "Negative"}
                </Badge>
              }
            />
          </section>

          {/* F. Return curve */}
          <section className={`${GLASS} space-y-3 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 font-semibold text-foreground">
                <BarChart3 className="h-4 w-4 text-primary-foreground" />
                Return curve
              </h4>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-5 rounded-full bg-primary/200" aria-hidden />
                  Revenue
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-0.5 w-5 rounded-full border-t-2 border-dashed border-chart-5"
                    aria-hidden
                  />
                  Spend
                </span>
              </div>
            </div>
            <ReturnCurve
              points={curvePoints}
              currentSpend={totals.spend}
              currency={currency}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Each point scales every channel budget together, from zero to 1.5× the
              current plan. Extra spend returns less as channels saturate.
            </p>
          </section>

          {/* G. Assumptions */}
          <section className={`${GLASS} space-y-5 p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-lg font-semibold tracking-tight text-foreground">
                Assumptions
              </h4>
              <Button
                variant="outline"
                onClick={() => {
                  if (baseAssumptions) setAssumptions(baseAssumptions);
                }}
                disabled={!baseAssumptions}
                className="h-8 rounded-full border-border bg-card/80 px-3 text-xs font-medium text-muted-foreground hover:border-primary hover:bg-primary/20 hover:text-primary-foreground"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Reset assumptions
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <AssumptionField
                id="sim-aov"
                label={`Average order value (${currency})`}
                value={a.business.avgOrderValue.value ?? 0}
                min={0}
                step={10}
                onChange={(v) => updateBusiness("avgOrderValue", v)}
                source={a.business.avgOrderValue.source}
                note={a.business.avgOrderValue.note}
              />
              <AssumptionField
                id="sim-visits"
                label="Visits per customer"
                value={a.business.visitsPerCustomer.value ?? 0}
                min={0}
                step={1}
                onChange={(v) => updateBusiness("visitsPerCustomer", v)}
                source={a.business.visitsPerCustomer.source}
                note={a.business.visitsPerCustomer.note}
              />
              <AssumptionField
                id="sim-margin"
                label="Gross margin (%)"
                value={a.business.grossMarginPct.value ?? 0}
                min={0}
                max={100}
                step={1}
                onChange={(v) => updateBusiness("grossMarginPct", Math.min(100, v))}
                source={a.business.grossMarginPct.source}
                note={a.business.grossMarginPct.note}
              />
            </div>

            <div className="space-y-4 border-t border-border pt-4">
              <p className="text-sm font-semibold text-muted-foreground">Channel assumptions</p>
              {visibleChannels.map((ch) => (
                <div key={ch.id} className="grid gap-4 sm:grid-cols-2">
                  <AssumptionField
                    id={`sim-cpc-${ch.id}`}
                    label={`${ch.name}: cost per visitor (${currency})`}
                    value={ch.costPerClick}
                    min={0.01}
                    step={0.5}
                    onChange={(v) => updateChannel(ch.id, "costPerClick", v)}
                    note="Assumed"
                  />
                  <AssumptionField
                    id={`sim-cr-${ch.id}`}
                    label={`${ch.name}: conversion rate (%)`}
                    value={ch.conversionRatePct}
                    min={0.1}
                    max={30}
                    step={0.1}
                    onChange={(v) => updateChannel(ch.id, "conversionRatePct", v)}
                    note="Assumed"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* H. Risks and summary */}
          <section className={`${GLASS} space-y-4 p-6`}>
            <h4 className="text-lg font-semibold tracking-tight text-foreground">
              What could go wrong
            </h4>
            <ul className="space-y-2">
              {a.risks.map((r) => (
                <li key={r} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-chart-5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {a.summary && (
              <p className="rounded-xl border border-primary/30 bg-primary/20/60 p-3 text-sm leading-relaxed text-muted-foreground">
                {a.summary}
              </p>
            )}
          </section>

          {/* I. Copy + explainer */}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={copySummary}
              className={`h-10 rounded-full px-4 font-medium transition-all ${
                copied
                  ? "border-primary bg-primary/20 text-primary-foreground"
                  : "border-border bg-card/80 text-muted-foreground hover:border-primary hover:bg-primary/20 hover:text-primary-foreground"
              }`}
            >
              {copied ? (
                <Check className="mr-2 h-4 w-4" strokeWidth={3} />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              {copied ? "Copied!" : "Copy plan summary"}
            </Button>
          </div>

          <details className={`${GLASS} group p-5`}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted-foreground marker:hidden">
              <Info className="h-4 w-4 text-primary-foreground" />
              How this works
              <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">
                Show
              </span>
              <span className="ml-auto hidden text-xs font-normal text-muted-foreground group-open:inline">
                Hide
              </span>
            </summary>
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <p>
                Gemini returns structured assumptions once, when you build the model:
                channel costs, conversion rates and how spend saturates.
              </p>
              <p>
                A deterministic TypeScript model then recalculates every projection as
                you edit. No API calls happen when sliders move.
              </p>
              <p>
                Every number is tagged as coming from your description or as an
                assumption, so you can see exactly what is measured and what is not.
              </p>
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  rangeText,
  valueClass = "text-foreground",
  badge,
}: {
  label: string;
  value: string;
  rangeText?: string;
  valueClass?: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className={`${GLASS} space-y-1 p-4`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {badge}
      </div>
      <div className={`text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${valueClass}`}>
        {value}
      </div>
      {rangeText && (
        <div className="text-[11px] text-muted-foreground tabular-nums">{rangeText}</div>
      )}
    </div>
  );
}

function AssumptionField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
  source,
  note,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  source?: "input" | "assumed";
  note?: string;
}) {
  const safeValue = Number.isFinite(value) ? value : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={id} className="text-sm font-medium text-muted-foreground">
          {label}
        </Label>
        {source && (
          <Badge
            variant="outline"
            className={`rounded-full px-2 py-0 text-[10px] font-medium ${
              source === "input"
                ? "border-primary/30 bg-primary/20 text-primary-foreground"
                : "border-border bg-secondary text-muted-foreground"
            }`}
          >
            {source === "input" ? "From your description" : "Assumed"}
          </Badge>
        )}
      </div>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        value={safeValue}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(numberOr(e.target.value, safeValue))}
        className="h-9 rounded-lg border-border bg-card/90 tabular-nums focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
      />
      {note && <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  );
}

function ReturnCurve({
  points,
  currentSpend,
  currency,
}: {
  points: { spend: number; revenue: number; netProfit: number }[];
  currentSpend: number;
  currency: string;
}) {
  const W = 600;
  const H = 260;
  const padL = 52;
  const padR = 14;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxX = Math.max(0, ...points.map((p) => (Number.isFinite(p.spend) ? p.spend : 0)));
  const maxY = Math.max(
    1,
    ...points.map((p) =>
      Math.max(
        Number.isFinite(p.revenue) ? p.revenue : 0,
        Number.isFinite(p.spend) ? p.spend : 0
      )
    )
  );

  const x = (spend: number) => padL + (maxX > 0 ? (Math.max(0, spend) / maxX) * plotW : 0);
  const y = (v: number) => padT + plotH - (Math.max(0, v) / maxY) * plotH;

  const line = (key: "revenue" | "spend") =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.spend).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join(" ");

  const revenuePath = points.length ? line("revenue") : "";
  const spendPath = points.length ? line("spend") : "";
  const markerX = x(currentSpend);
  const markerPoint = points.length
    ? points.reduce((best, p) =>
        Math.abs(p.spend - currentSpend) < Math.abs(best.spend - currentSpend) ? p : best
      )
    : null;

  const ticks = [0, 0.33, 0.66, 1].map((t) => ({
    v: maxY * t,
    y: padT + plotH - t * plotH,
  }));
  const xTicks = [0, 0.5, 1].map((t) => ({
    v: maxX * t,
    x: padL + t * plotW,
  }));

  const compact = (v: number) =>
    new Intl.NumberFormat("en-IN", {
      notation: v >= 100000 ? "compact" : "standard",
      maximumFractionDigits: 0,
    }).format(Number.isFinite(v) ? v : 0);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`Return curve: revenue and spend as monthly spend grows to ${money(maxX, currency)}`}
      className="h-auto w-full"
    >
      <title>Revenue and spend against total monthly spend</title>
      {ticks.map((t) => (
        <g key={`y-${t.v}`}>
          <line
            x1={padL}
            y1={t.y}
            x2={W - padR}
            y2={t.y}
            stroke="var(--border)"
            strokeWidth="1"
          />
          <text
            x={padL - 8}
            y={t.y + 3}
            textAnchor="end"
            fontSize="10"
            fill="var(--muted-foreground)"
          >
            {currency}
            {compact(t.v)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text
          key={`x-${t.v}`}
          x={t.x}
          y={H - 10}
          textAnchor={t.x === padL ? "start" : t.x === W - padR ? "end" : "middle"}
          fontSize="10"
          fill="var(--muted-foreground)"
        >
          {currency}
          {compact(t.v)}
        </text>
      ))}

      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--border)" strokeWidth="1" />
      <line
        x1={padL}
        y1={padT + plotH}
        x2={W - padR}
        y2={padT + plotH}
        stroke="var(--border)"
        strokeWidth="1"
      />

      {maxX > 0 && (
        <>
          <path d={revenuePath} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" />
          <path
            d={spendPath}
            fill="none"
            stroke="var(--chart-5)"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
          <line
            x1={markerX}
            y1={padT}
            x2={markerX}
            y2={padT + plotH}
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {markerPoint && (
            <circle
              cx={markerX}
              cy={y(markerPoint.revenue)}
              r="4"
              fill="var(--primary)"
              stroke="var(--primary-foreground)"
              strokeWidth="2"
            />
          )}
        </>
      )}
      {maxX <= 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">
          Move a slider to see the curve
        </text>
      )}
    </svg>
  );
}
