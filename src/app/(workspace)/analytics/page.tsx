"use client";

import Link from "next/link";
import { useState } from "react";
import {
  MIN_CLICKS,
  MIN_IMPRESSIONS,
  aov,
  channelBreakdown,
  comparePeriods,
  cpo,
  ctr,
  cvr,
  dailyTrend,
  diagnose,
  forecastByChannel,
  formatDelta,
  formatMetric,
  funnel as buildFunnel,
  hasClicksData,
  hasImpressionsData,
  roas,
  ruleImprovements,
  totalsOf,
  type Improvement,
  type ResultRow,
} from "@/lib/analytics";
import { parseResultsCsv, RESULTS_HEADER, type CsvParseResult } from "@/lib/csv-import";
import { SAMPLE_RESULTS, SAMPLE_RESULTS_CSV } from "@/lib/demo";
import { SIM_FALLBACK } from "@/lib/sim-fallback";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  applyFix,
  createCampaign,
  draftFromSuggestion,
  emptyDraft,
} from "@/lib/campaigns";
import { useWorkspace, writeWorkspace } from "@/lib/workspace";
import Simulator from "@/components/Simulator";
import { DeltaChip, FunnelChart, TrendChart } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
  Stat,
} from "@/components/workspace/ui";

const inputClass =
  "h-10 rounded-xl border-border bg-background/60 text-foreground placeholder:text-muted-foreground/70";

type ManualForm = {
  date: string;
  channel: string;
  spend: string;
  impressions: string;
  clicks: string;
  orders: string;
  revenue: string;
};

const EMPTY_FORM: ManualForm = {
  date: "",
  channel: "",
  spend: "",
  impressions: "",
  clicks: "",
  orders: "",
  revenue: "",
};

function manualRow(form: ManualForm): { row: ResultRow | null; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
    return { row: null, error: "Date must be YYYY-MM-DD." };
  }
  if (!form.channel.trim()) return { row: null, error: "Channel is required." };
  const numbers: Record<string, number> = {};
  for (const key of ["spend", "impressions", "clicks", "orders", "revenue"] as const) {
    const raw = form[key].trim();
    if (!raw) return { row: null, error: `${key} is required.` };
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      return { row: null, error: `${key} must be a non-negative number.` };
    }
    numbers[key] = n;
  }
  for (const key of ["impressions", "clicks", "orders"] as const) {
    if (!Number.isInteger(numbers[key])) {
      return { row: null, error: `${key} must be a whole number.` };
    }
  }
  if (numbers.clicks > numbers.impressions) {
    return { row: null, error: "Clicks cannot exceed impressions." };
  }
  if (numbers.orders > numbers.clicks) {
    return { row: null, error: "Orders cannot exceed clicks." };
  }
  return {
    row: {
      id: `manual-${Date.now()}-${form.channel.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20)}`,
      date: form.date,
      channel: form.channel.trim().slice(0, 60),
      spend: numbers.spend,
      impressions: numbers.impressions,
      clicks: numbers.clicks,
      orders: numbers.orders,
      revenue: numbers.revenue,
    },
    error: "",
  };
}

export default function AnalyticsPage() {
  const workspace = useWorkspace();
  const [form, setForm] = useState<ManualForm>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [csvText, setCsvText] = useState("");
  const [csvResult, setCsvResult] = useState<CsvParseResult | null>(null);
  const [applied, setApplied] = useState("");

  const rows = workspace.results;
  const isSample = workspace.dashboard !== null && workspace.input.trim() === SAMPLE_INPUT.trim();
  const currency = workspace.sim?.business.currency ?? "₹";
  const sim = workspace.sim;
  const totals = totalsOf(rows);
  const forecast = forecastByChannel(rows, sim);
  const dx = diagnose(totals, forecast?.totals ?? null);
  const improvements = ruleImprovements(dx, rows);
  const breakdown = channelBreakdown(rows, forecast);
  const trend = dailyTrend(rows);
  const funnel = buildFunnel(totals);
  const cmp = comparePeriods(rows);

  const channelNames = Array.from(
    new Set([
      ...rows.map((r) => r.channel),
      ...(workspace.dashboard?.campaigns.flatMap((c) => c.channels) ?? []),
    ])
  ).slice(0, 12);

  const targetCampaign =
    workspace.campaigns.find((c) => c.status === "active") ?? workspace.campaigns[0] ?? null;

  function addManual(event: React.FormEvent) {
    event.preventDefault();
    const { row, error } = manualRow(form);
    if (!row) {
      setFormError(error);
      return;
    }
    writeWorkspace((current) => ({ ...current, results: [...current.results, row] }));
    setForm({ ...EMPTY_FORM, date: form.date, channel: form.channel });
    setFormError("");
  }

  function checkCsv(text = csvText) {
    setCsvText(text);
    setCsvResult(parseResultsCsv(text));
  }

  function importCsv() {
    const result = csvResult ?? parseResultsCsv(csvText);
    setCsvResult(result);
    if (result.rows.length === 0) return;
    const stamp = Date.now();
    const imported = result.rows.map((row, index) => ({
      ...row,
      id: `import-${stamp}-${index}`,
    }));
    writeWorkspace((current) => ({ ...current, results: [...current.results, ...imported] }));
    setCsvText("");
  }

  function deleteRow(id: string) {
    writeWorkspace((current) => ({
      ...current,
      results: current.results.filter((row) => row.id !== id),
    }));
  }

  function clearResults() {
    if (!window.confirm("Remove all results from this browser?")) return;
    writeWorkspace((current) => ({ ...current, results: [] }));
  }

  function loadSampleResults() {
    writeWorkspace((current) => ({
      ...current,
      results: SAMPLE_RESULTS,
      sim: current.sim ?? SIM_FALLBACK,
    }));
  }

  function applyImprovement(improvement: Improvement) {
    const now = new Date().toISOString();
    const fix = {
      title: improvement.title,
      action: improvement.action,
      evidence: improvement.evidence,
    };
    if (targetCampaign) {
      const updated = applyFix(targetCampaign, fix, now);
      writeWorkspace((current) => ({
        ...current,
        campaigns: current.campaigns.map((c) => (c.id === targetCampaign.id ? updated : c)),
      }));
    } else {
      const suggestion = workspace.dashboard?.campaigns[0];
      const base = suggestion
        ? createCampaign(draftFromSuggestion(suggestion), now)
        : createCampaign(emptyDraft("Improvement plan"), now);
      const updated = applyFix(base, fix, now);
      writeWorkspace((current) => ({ ...current, campaigns: [...current.campaigns, updated] }));
    }
    setApplied(improvement.id);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Results"
        title="Measure what actually happened"
        description="Enter results by hand or import a CSV. Every rate, cost and return is computed here, forecast against the simulator, and turned into one fix you can apply."
        actions={
          <>
            <Link
              href="/campaigns"
              className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Campaign Lab
            </Link>
            {rows.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={clearResults}
                className="h-10 rounded-full px-5 text-sm"
              >
                Clear results
              </Button>
            ) : null}
          </>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No results yet"
          description="Add a row manually, import a CSV with date, channel, spend, impressions, clicks, orders and revenue, or load the sample data to see the full diagnosis loop."
        >
          <Button type="button" onClick={loadSampleResults} className="h-10 rounded-full px-5 text-sm font-bold">
            Load sample data
          </Button>
          <a
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(RESULTS_HEADER + "\n")}`}
            download="results-template.csv"
            className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium hover:border-primary hover:text-primary"
          >
            Download CSV template
          </a>
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {rows.some((r) => r.id.startsWith("sample-")) ? <SampleBadge /> : null}
            <p className="text-xs text-muted-foreground">
              {rows.length} rows · thresholds: {MIN_IMPRESSIONS} impressions for CTR, {MIN_CLICKS} clicks for conversion metrics.
            </p>
          </div>

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Stat label="Spend" value={formatMetric("spend", totals.spend, currency)} />
            <Stat label="Revenue" value={formatMetric("revenue", totals.revenue, currency)} />
            <Stat label="Orders" value={formatMetric("orders", totals.orders)} />
            <Stat label="Impressions" value={formatMetric("clicks", totals.impressions)} />
            <Stat label="Clicks" value={formatMetric("clicks", totals.clicks)} />
            <Stat
              label="CTR"
              value={
                hasImpressionsData(totals) ? (
                  formatMetric("ctr", ctr(totals))
                ) : (
                  <span className="text-sm font-semibold">Not enough data</span>
                )
              }
              hint="Clicks ÷ impressions"
            />
            <Stat
              label="Conversion rate"
              value={
                hasClicksData(totals) ? (
                  formatMetric("cvr", cvr(totals))
                ) : (
                  <span className="text-sm font-semibold">Not enough data</span>
                )
              }
              hint="Orders ÷ clicks"
            />
            <Stat
              label="Cost per order"
              value={
                hasClicksData(totals) ? (
                  formatMetric("cpo", cpo(totals), currency)
                ) : (
                  <span className="text-sm font-semibold">Not enough data</span>
                )
              }
              hint="Spend ÷ orders"
            />
            <Stat
              label="ROAS"
              value={
                hasClicksData(totals) ? (
                  formatMetric("roas", roas(totals))
                ) : (
                  <span className="text-sm font-semibold">Not enough data</span>
                )
              }
              hint="Revenue ÷ spend"
            />
            <Stat label="Average order" value={formatMetric("aov", aov(totals), currency)} />
          </section>

          {cmp ? (
            <Panel className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Change over time
              </h2>
              <p className="text-xs text-muted-foreground">
                Later half of the recorded dates compared with the earlier half.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <DeltaChip label="Revenue" value={cmp.changes.revenue} />
                <DeltaChip label="Orders" value={cmp.changes.orders} />
                <DeltaChip label="Spend" value={cmp.changes.spend} />
                <DeltaChip label="CTR" value={cmp.changes.ctr} />
                <DeltaChip label="ROAS" value={cmp.changes.roas} />
              </div>
            </Panel>
          ) : null}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Revenue and spend trend
              </h2>
              <TrendChart points={trend} currency={currency} />
            </Panel>
            <Panel className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Funnel
              </h2>
              <FunnelChart funnel={funnel} />
            </Panel>
          </div>

          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Results
              </h2>
              {workspace.results.some((r) => r.id.startsWith("sample-")) ? (
                <SampleBadge />
              ) : null}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Date</th>
                    <th className="py-2 pr-3 font-semibold">Channel</th>
                    <th className="py-2 pr-3 text-right font-semibold">Spend</th>
                    <th className="py-2 pr-3 text-right font-semibold">Impressions</th>
                    <th className="py-2 pr-3 text-right font-semibold">Clicks</th>
                    <th className="py-2 pr-3 text-right font-semibold">Orders</th>
                    <th className="py-2 pr-3 text-right font-semibold">Revenue</th>
                    <th className="py-2 text-right font-semibold">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-border/50">
                      <td className="py-2 pr-3 tabular-nums text-muted-foreground">{row.date}</td>
                      <td className="py-2 pr-3 text-foreground">{row.channel}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("spend", row.spend, currency)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("clicks", row.impressions)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("clicks", row.clicks)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("orders", row.orders)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("revenue", row.revenue, currency)}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteRow(row.id)}
                          className="rounded-full border border-border px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:border-destructive hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Remove ${row.channel} on ${row.date}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="text-sm font-semibold text-foreground">
                    <td className="py-2 pr-3" colSpan={2}>
                      Total
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("spend", totals.spend, currency)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("clicks", totals.impressions)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("clicks", totals.clicks)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("orders", totals.orders)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("revenue", totals.revenue, currency)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </Panel>

          <Panel className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Channel comparison
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Channel</th>
                    <th className="py-2 pr-3 text-right font-semibold">Spend</th>
                    <th className="py-2 pr-3 text-right font-semibold">CTR</th>
                    <th className="py-2 pr-3 text-right font-semibold">CVR</th>
                    <th className="py-2 pr-3 text-right font-semibold">Cost / order</th>
                    <th className="py-2 pr-3 text-right font-semibold">ROAS</th>
                    <th className="py-2 pr-3 text-right font-semibold">Orders</th>
                    <th className="py-2 text-right font-semibold">Forecast orders</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((channel) => (
                    <tr key={channel.channel} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium text-foreground">{channel.channel}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("spend", channel.totals.spend, currency)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {channel.hasCtr ? formatMetric("ctr", channel.ctr) : "Not enough data"}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {channel.hasConversionData ? formatMetric("cvr", channel.cvr) : "Not enough data"}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {channel.hasConversionData ? formatMetric("cpo", channel.cpo, currency) : "Not enough data"}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {channel.hasConversionData ? formatMetric("roas", channel.roas) : "Not enough data"}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMetric("orders", channel.totals.orders)}</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatMetric("orders", channel.forecast?.orders ?? null)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!forecast ? (
              <Notice tone="info">
                Forecast orders need the growth model. Build it in the simulator at the bottom of
                this page and the forecast column fills in.
              </Notice>
            ) : null}
          </Panel>

          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Forecast vs actual
              </h2>
              {!forecast ? <Notice tone="info">No simulator assumptions saved yet.</Notice> : null}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Metric</th>
                    <th className="py-2 pr-3 text-right font-semibold">Actual</th>
                    <th className="py-2 pr-3 text-right font-semibold">Forecast</th>
                    <th className="py-2 pr-3 text-right font-semibold">Gap</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dx.map((d) => (
                    <tr key={d.key} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium text-foreground">{d.label}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formatMetric(d.key, d.actual, currency)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formatMetric(d.key, d.forecast, currency)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatDelta(d.gapPct, 0)}</td>
                      <td className="py-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            d.status === "worse"
                              ? "bg-destructive/15 text-destructive"
                              : d.status === "ok"
                                ? "bg-primary/15 text-primary"
                                : "bg-secondary text-muted-foreground"
                          }`}
                          title={d.message}
                        >
                          {d.status === "worse"
                            ? "Worse than forecast"
                            : d.status === "ok"
                              ? "Within 20%"
                              : d.status === "not-enough-data"
                                ? "Not enough data"
                                : "No forecast"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              A metric is flagged when it is more than 20% worse than the simulator forecast.
              Click-through rate has no forecast because the simulator does not model impressions.
            </p>
          </Panel>

          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Improvements
              </h2>
              {targetCampaign ? (
                <p className="text-xs text-muted-foreground">
                  Apply fix targets: {targetCampaign.versions[targetCampaign.versions.length - 1]?.name}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Apply fix creates a new campaign.</p>
              )}
            </div>
            {improvements.length === 0 ? (
              <Notice tone={forecast ? "success" : "info"}>
                {forecast
                  ? "No metric is more than 20% worse than forecast. Keep collecting results before changing the campaign."
                  : "Add the simulator model to compare results with a forecast."}
              </Notice>
            ) : (
              <ul className="grid gap-3 lg:grid-cols-3">
                {improvements.map((improvement) => (
                  <li
                    key={improvement.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-foreground">{improvement.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${
                          improvement.priority === "high"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {improvement.priority}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Evidence
                      </p>
                      <p className="text-sm leading-relaxed text-foreground">{improvement.evidence}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Likely cause (hypothesis)
                      </p>
                      <p className="text-sm leading-relaxed text-muted-foreground">{improvement.hypothesis}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        One action
                      </p>
                      <p className="text-sm leading-relaxed text-foreground">{improvement.action}</p>
                    </div>
                    <div className="mt-auto space-y-2">
                      <Button
                        type="button"
                        onClick={() => applyImprovement(improvement)}
                        className="h-9 w-full rounded-full px-4 text-sm font-bold"
                      >
                        Apply fix
                      </Button>
                      {applied === improvement.id ? (
                        <p className="text-xs text-primary">
                          New version created.{" "}
                          <Link href="/campaigns" className="underline">
                            Open Campaign Lab
                          </Link>
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Add a result
          </h2>
          <form onSubmit={addManual} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Date" htmlFor="result-date">
                <Input
                  id="result-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Channel" htmlFor="result-channel">
                <Input
                  id="result-channel"
                  value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}
                  maxLength={60}
                  placeholder="Instagram"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(
                [
                  ["spend", "Spend"],
                  ["impressions", "Impressions"],
                  ["clicks", "Clicks"],
                  ["orders", "Orders"],
                  ["revenue", "Revenue"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label} htmlFor={`result-${key}`}>
                  <Input
                    id={`result-${key}`}
                    type="number"
                    min={0}
                    step={key === "spend" || key === "revenue" ? "0.01" : "1"}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <Button type="submit" className="h-10 rounded-full px-5 text-sm font-bold">
              Add row
            </Button>
          </form>
        </Panel>

        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Import CSV
            </h2>
            <button
              type="button"
              onClick={() => checkCsv(SAMPLE_RESULTS_CSV)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              Use sample CSV
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Header: {RESULTS_HEADER}. Bad rows are rejected with a line number and reason;
            valid rows can still be imported.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose a CSV file"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              checkCsv(text.slice(0, 1_000_000));
            }}
            className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
          />
          <Textarea
            aria-label="CSV text"
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setCsvResult(null);
            }}
            rows={6}
            placeholder={`${RESULTS_HEADER}\n2026-11-17,Instagram,700,8000,110,6,1500`}
            className="rounded-xl border-border bg-background/60 font-mono text-xs"
          />
          {csvResult ? (
            <div className="space-y-2">
              <Notice tone={csvResult.errors.length ? "warn" : "success"}>
                {csvResult.rows.length} valid row{csvResult.rows.length === 1 ? "" : "s"}
                {csvResult.errors.length
                  ? `, ${csvResult.errors.length} problem${csvResult.errors.length === 1 ? "" : "s"}`
                  : ""}
                .
              </Notice>
              {csvResult.errors.length > 0 ? (
                <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-destructive">
                  {csvResult.errors.map((error, index) => (
                    <li key={`${error.line}-${index}`}>
                      Line {error.line || "header"}: {error.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => checkCsv()}
              className="h-9 rounded-full px-4 text-sm"
            >
              Check rows
            </Button>
            <Button
              type="button"
              onClick={importCsv}
              disabled={!csvResult || csvResult.rows.length === 0}
              className="h-9 rounded-full px-4 text-sm font-bold"
            >
              Import valid rows
            </Button>
          </div>
        </Panel>
      </div>

      {workspace.input.trim() ? (
        <details className="rounded-3xl border border-border/70 bg-card p-5">
          <summary className="cursor-pointer list-none text-sm font-semibold text-foreground marker:hidden">
            Growth simulator (saves assumptions for the forecast)
          </summary>
          <div className="mt-4">
            <Simulator
              input={workspace.input}
              channels={channelNames}
              onModel={(model) => writeWorkspace((current) => ({ ...current, sim: model }))}
            />
          </div>
        </details>
      ) : (
        <Notice tone="info">
          Build a plan from the landing page to unlock the growth simulator and its forecast.
        </Notice>
      )}
    </div>
  );
}
