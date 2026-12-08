// Results analytics. Every number here is computed in TypeScript; no model is
// involved. Division by zero returns null so the UI can show a dash.

import {
  channelResult,
  project,
  type SimAssumptions,
} from "@/lib/simulator";

export type ResultRow = {
  id: string;
  date: string; // YYYY-MM-DD
  channel: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
};

export type Totals = {
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  revenue: number;
};

export type MetricKey = "ctr" | "cvr" | "cpo" | "roas" | "clicks" | "orders" | "revenue";

export type ChannelForecast = {
  clicks: number;
  orders: number;
  revenue: number;
};

export type ForecastSet = {
  byChannel: Record<string, ChannelForecast>;
  totals: ChannelForecast;
  /** Result channel name -> matched simulator channel id, or "portfolio". */
  matched: Record<string, string>;
};

export type Diagnosis = {
  key: MetricKey;
  label: string;
  actual: number | null;
  forecast: number | null;
  /** actual vs forecast, in percent. Positive means above forecast. */
  gapPct: number | null;
  status: "ok" | "worse" | "not-enough-data" | "no-forecast";
  message: string;
};

export type Improvement = {
  id: string;
  metric: MetricKey;
  title: string;
  evidence: string;
  hypothesis: string;
  action: string;
  priority: "high" | "medium";
};

export const MIN_IMPRESSIONS = 100;
export const MIN_CLICKS = 30;
export const FORECAST_TOLERANCE_PCT = 20;

export const EMPTY_TOTALS: Totals = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  orders: 0,
  revenue: 0,
};

function finiteNonNegative(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function totalsOf(rows: ResultRow[]): Totals {
  const totals = { ...EMPTY_TOTALS };
  for (const row of Array.isArray(rows) ? rows : []) {
    totals.spend += finiteNonNegative(row?.spend);
    totals.impressions += finiteNonNegative(row?.impressions);
    totals.clicks += finiteNonNegative(row?.clicks);
    totals.orders += finiteNonNegative(row?.orders);
    totals.revenue += finiteNonNegative(row?.revenue);
  }
  return totals;
}

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return numerator / denominator;
}

/** Click-through rate in percent. */
export function ctr(t: Pick<Totals, "clicks" | "impressions">): number | null {
  const ratio = safeDivide(t.clicks, t.impressions);
  return ratio === null ? null : ratio * 100;
}

/** Conversion rate (orders / clicks) in percent. */
export function cvr(t: Pick<Totals, "orders" | "clicks">): number | null {
  const ratio = safeDivide(t.orders, t.clicks);
  return ratio === null ? null : ratio * 100;
}

/** Cost per order. */
export function cpo(t: Pick<Totals, "spend" | "orders">): number | null {
  return safeDivide(t.spend, t.orders);
}

/** Return on ad spend, as a multiple. */
export function roas(t: Pick<Totals, "revenue" | "spend">): number | null {
  return safeDivide(t.revenue, t.spend);
}

/** Average order value. */
export function aov(t: Pick<Totals, "revenue" | "orders">): number | null {
  return safeDivide(t.revenue, t.orders);
}

/** Percent change from an earlier value to a later one. Zero base -> null. */
export function changePct(later: number | null, earlier: number | null): number | null {
  if (
    later === null ||
    earlier === null ||
    !Number.isFinite(later) ||
    !Number.isFinite(earlier) ||
    earlier === 0
  ) {
    return null;
  }
  return ((later - earlier) / earlier) * 100;
}

export function hasImpressionsData(t: Pick<Totals, "impressions">): boolean {
  return t.impressions >= MIN_IMPRESSIONS;
}

export function hasClicksData(t: Pick<Totals, "clicks">): boolean {
  return t.clicks >= MIN_CLICKS;
}

export type ChannelBreakdown = {
  channel: string;
  totals: Totals;
  ctr: number | null;
  cvr: number | null;
  cpo: number | null;
  roas: number | null;
  hasCtr: boolean;
  hasConversionData: boolean;
  forecast: ChannelForecast | null;
};

export function forecastByChannel(
  rows: ResultRow[],
  sim: SimAssumptions | null
): ForecastSet | null {
  if (!sim || !Array.isArray(sim.channels) || sim.channels.length === 0) return null;

  // Portfolio benchmark: the simulator's own totals at its suggested spend.
  const benchmarkAllocation: Record<string, number> = {};
  let benchmarkSpend = 0;
  for (const ch of sim.channels) {
    const spend = finiteNonNegative(ch.suggestedSpend);
    benchmarkAllocation[ch.id] = spend;
    benchmarkSpend += spend;
  }
  if (benchmarkSpend <= 0) {
    for (const ch of sim.channels) benchmarkAllocation[ch.id] = 1000;
    benchmarkSpend = sim.channels.length * 1000;
  }
  const benchmark = project(sim, benchmarkAllocation).totals;
  const clicksPerUnit = safeDivide(benchmark.clicks, benchmarkSpend) ?? 0;
  const ordersPerUnit = safeDivide(benchmark.customers, benchmarkSpend) ?? 0;
  const revenuePerUnit = safeDivide(benchmark.revenue, benchmarkSpend) ?? 0;

  const spendByChannel: Record<string, number> = {};
  for (const row of rows) {
    const name = row.channel || "Unassigned";
    spendByChannel[name] = (spendByChannel[name] ?? 0) + finiteNonNegative(row.spend);
  }

  const byChannel: Record<string, ChannelForecast> = {};
  const matched: Record<string, string> = {};
  let clicks = 0;
  let orders = 0;
  let revenue = 0;

  for (const [name, spend] of Object.entries(spendByChannel)) {
    const simChannel = matchChannel(name, sim.channels);
    const forecast = simChannel
      ? channelResult(simChannel, spend, sim)
      : {
          clicks: spend * clicksPerUnit,
          customers: spend * ordersPerUnit,
          revenue: spend * revenuePerUnit,
        };
    const value: ChannelForecast = {
      clicks: forecast.clicks,
      orders: "customers" in forecast ? forecast.customers : 0,
      revenue: forecast.revenue,
    };
    byChannel[name] = value;
    matched[name] = simChannel?.id ?? "portfolio";
    clicks += value.clicks;
    orders += value.orders;
    revenue += value.revenue;
  }

  return { byChannel, totals: { clicks, orders, revenue }, matched };
}

function normalize(value: string): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((t) => t.length >= 3);
}

function matchChannel(
  name: string,
  channels: SimAssumptions["channels"]
): SimAssumptions["channels"][number] | null {
  const target = normalize(name);
  if (!target) return null;
  const exact = channels.find(
    (c) => normalize(c.name) === target || normalize(c.id) === target
  );
  if (exact) return exact;
  const partial = channels.find((c) => {
    const n = normalize(c.name);
    return n.includes(target) || target.includes(n);
  });
  if (partial) return partial;
  const targetTokens = tokens(name);
  return (
    channels.find((c) => {
      const channelTokens = tokens(c.name);
      return targetTokens.some((t) => channelTokens.includes(t));
    }) ?? null
  );
}

export function channelBreakdown(
  rows: ResultRow[],
  forecast: ForecastSet | null = null
): ChannelBreakdown[] {
  const map = new Map<string, ResultRow[]>();
  for (const row of rows) {
    const name = row.channel || "Unassigned";
    const list = map.get(name) ?? [];
    list.push(row);
    map.set(name, list);
  }
  const out: ChannelBreakdown[] = [];
  for (const [channel, list] of map) {
    const totals = totalsOf(list);
    out.push({
      channel,
      totals,
      ctr: ctr(totals),
      cvr: cvr(totals),
      cpo: cpo(totals),
      roas: roas(totals),
      hasCtr: hasImpressionsData(totals),
      hasConversionData: hasClicksData(totals),
      forecast: forecast?.byChannel[channel] ?? null,
    });
  }
  out.sort((a, b) => b.totals.spend - a.totals.spend || b.totals.revenue - a.totals.revenue);
  return out;
}

export type TrendPoint = Totals & { date: string };

export function dailyTrend(rows: ResultRow[]): TrendPoint[] {
  const map = new Map<string, Totals>();
  for (const row of rows) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? row.date : "Undated";
    const t = map.get(date) ?? { ...EMPTY_TOTALS };
    t.spend += finiteNonNegative(row.spend);
    t.impressions += finiteNonNegative(row.impressions);
    t.clicks += finiteNonNegative(row.clicks);
    t.orders += finiteNonNegative(row.orders);
    t.revenue += finiteNonNegative(row.revenue);
    map.set(date, t);
  }
  return [...map.entries()]
    .map(([date, totals]) => ({ date, ...totals }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export type PeriodComparison = {
  earlier: Totals;
  later: Totals;
  changes: {
    revenue: number | null;
    orders: number | null;
    spend: number | null;
    ctr: number | null;
    roas: number | null;
  };
};

/** Splits the rows at the middle date and compares the two halves. */
export function comparePeriods(rows: ResultRow[]): PeriodComparison | null {
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  if (dates.length < 2) return null;
  const split = dates[Math.ceil(dates.length / 2) - 1];
  const earlierRows = rows.filter((r) => r.date <= split);
  const laterRows = rows.filter((r) => r.date > split);
  if (earlierRows.length === 0 || laterRows.length === 0) return null;
  const earlier = totalsOf(earlierRows);
  const later = totalsOf(laterRows);
  return {
    earlier,
    later,
    changes: {
      revenue: changePct(later.revenue, earlier.revenue),
      orders: changePct(later.orders, earlier.orders),
      spend: changePct(later.spend, earlier.spend),
      ctr: changePct(ctr(later), ctr(earlier)),
      roas: changePct(roas(later), roas(earlier)),
    },
  };
}

export type Funnel = {
  impressions: number;
  clicks: number;
  orders: number;
  impressionToClick: number | null;
  clickToOrder: number | null;
};

export function funnel(t: Totals): Funnel {
  return {
    impressions: t.impressions,
    clicks: t.clicks,
    orders: t.orders,
    impressionToClick: ctr(t),
    clickToOrder: cvr(t),
  };
}

function metricValue(
  key: MetricKey,
  totals: Totals,
  forecast: ChannelForecast | null
): { actual: number | null; forecast: number | null } {
  switch (key) {
    case "ctr":
      return { actual: ctr(totals), forecast: null };
    case "cvr":
      return {
        actual: cvr(totals),
        forecast:
          forecast && forecast.clicks > 0
            ? (forecast.orders / forecast.clicks) * 100
            : null,
      };
    case "cpo":
      return {
        actual: cpo(totals),
        forecast: forecast && forecast.orders > 0 ? totals.spend / forecast.orders : null,
      };
    case "roas":
      return {
        actual: roas(totals),
        forecast:
          forecast && totals.spend > 0 ? forecast.revenue / totals.spend : null,
      };
    case "clicks":
      return { actual: totals.clicks, forecast: forecast?.clicks ?? null };
    case "orders":
      return { actual: totals.orders, forecast: forecast?.orders ?? null };
    case "revenue":
      return { actual: totals.revenue, forecast: forecast?.revenue ?? null };
    default:
      return { actual: null, forecast: null };
  }
}

const METRIC_LABEL: Record<MetricKey, string> = {
  ctr: "Click-through rate",
  cvr: "Conversion rate",
  cpo: "Cost per order",
  roas: "ROAS",
  clicks: "Clicks",
  orders: "Orders",
  revenue: "Revenue",
};

function insufficientReason(
  key: MetricKey,
  totals: Totals
): { insufficient: boolean; message: string } {
  if (key === "ctr" && !hasImpressionsData(totals)) {
    return {
      insufficient: true,
      message: `Not enough data: ${Math.round(totals.impressions)} impressions, under ${MIN_IMPRESSIONS}.`,
    };
  }
  if (
    (key === "cvr" || key === "cpo" || key === "roas") &&
    !hasClicksData(totals)
  ) {
    return {
      insufficient: true,
      message: `Not enough data: ${Math.round(totals.clicks)} clicks, under ${MIN_CLICKS}.`,
    };
  }
  if (key === "cpo" && totals.orders === 0) {
    return { insufficient: true, message: "Not enough data: no paid orders yet." };
  }
  if (key === "roas" && totals.spend <= 0) {
    return { insufficient: true, message: "Not enough data: no spend recorded." };
  }
  return { insufficient: false, message: "" };
}

export function diagnose(
  actual: Totals,
  forecast: ChannelForecast | null
): Diagnosis[] {
  const keys: MetricKey[] = ["ctr", "cvr", "cpo", "roas", "clicks", "orders", "revenue"];
  return keys.map((key) => {
    const { actual: actualValue, forecast: forecastValue } = metricValue(key, actual, forecast);
    const reason = insufficientReason(key, actual);
    const gapPct =
      actualValue !== null && forecastValue !== null
        ? changePct(actualValue, forecastValue)
        : null;

    let status: Diagnosis["status"];
    let message: string;

    if (reason.insufficient) {
      status = "not-enough-data";
      message = reason.message;
    } else if (actualValue === null || forecastValue === null || gapPct === null) {
      status = "no-forecast";
      message =
        key === "ctr"
          ? "The simulator does not forecast impressions, so click-through rate has no forecast."
          : "No forecast available. Build the growth model to compare.";
    } else {
      const worse =
        key === "cpo"
          ? actualValue > forecastValue * (1 + FORECAST_TOLERANCE_PCT / 100)
          : actualValue < forecastValue * (1 - FORECAST_TOLERANCE_PCT / 100);
      status = worse ? "worse" : "ok";
      message = worse
        ? `${METRIC_LABEL[key]} is ${Math.abs(gapPct).toFixed(0)}% worse than forecast.`
        : `${METRIC_LABEL[key]} is within ${FORECAST_TOLERANCE_PCT}% of forecast.`;
    }

    return {
      key,
      label: METRIC_LABEL[key],
      actual: actualValue,
      forecast: forecastValue,
      gapPct,
      status,
      message,
    };
  });
}

export function metricName(key: MetricKey): string {
  return METRIC_LABEL[key];
}

const IMPROVEMENT_RULES: Record<
  MetricKey,
  { title: string; hypothesis: string; action: string }
> = {
  ctr: {
    title: "Improve the hook and creative",
    hypothesis: "The creative or opening line may not be stopping the right people.",
    action: "Test one new hook and one new image in the next version, then compare clicks.",
  },
  cvr: {
    title: "Fix the click-to-order step",
    hypothesis: "The offer or checkout step may be losing people who already clicked.",
    action: "Rewrite the offer headline and call to action in the next campaign version.",
  },
  cpo: {
    title: "Cut the cost per order",
    hypothesis: "Spend may be concentrated in placements that rarely convert.",
    action: "Move a fifth of the budget from the highest cost-per-order channel to the lowest.",
  },
  roas: {
    title: "Raise return on spend",
    hypothesis: "Revenue per rupee may be diluted by low-value orders or discounts.",
    action: "Pause the weakest channel for one week and add a higher-margin bundle.",
  },
  clicks: {
    title: "Recover lost clicks",
    hypothesis: "Audience targeting or placement may be reaching fewer interested people.",
    action: "Narrow the audience to the segment that ordered last time and refresh the creative.",
  },
  orders: {
    title: "Recover lost orders",
    hypothesis: "The offer or landing step may not be converting interested clicks.",
    action: "Simplify the offer to one clear action and repeat the call to action twice.",
  },
  revenue: {
    title: "Lift revenue per campaign",
    hypothesis: "Order value or repeat purchases may be lower than the model assumes.",
    action: "Add a bundle or a second-visit incentive to the next campaign version.",
  },
};

/** Turns flagged metrics into a short, evidence-backed improvement list. */
export function ruleImprovements(dx: Diagnosis[], rows: ResultRow[]): Improvement[] {
  const flagged = dx.filter(
    (d) => d.status === "worse" && d.actual !== null && d.forecast !== null
  );
  if (flagged.length === 0) return [];

  const channels = channelBreakdown(rows).filter(
    (c) => c.hasConversionData && c.totals.orders > 0
  );
  const worst = [...channels].sort((a, b) => {
    const aRoas = a.roas ?? 0;
    const bRoas = b.roas ?? 0;
    return aRoas - bRoas;
  })[0];

  return flagged.slice(0, 3).map((d) => {
    const rule = IMPROVEMENT_RULES[d.key];
    const channelNote = worst
      ? ` Weakest channel: ${worst.channel} at ${formatMetric("roas", worst.roas)} ROAS.`
      : "";
    const evidence = `${formatMetric(d.key, d.actual)} against a forecast of ${formatMetric(
      d.key,
      d.forecast
    )} (${d.gapPct !== null && d.gapPct > 0 ? "+" : ""}${(d.gapPct ?? 0).toFixed(
      0
    )}%).${channelNote}`;
    return {
      id: `fix-${d.key}`,
      metric: d.key,
      title: rule.title,
      evidence,
      hypothesis: rule.hypothesis,
      action: rule.action,
      priority: d.gapPct !== null && Math.abs(d.gapPct) >= 50 ? "high" : "medium",
    };
  });
}

export function formatMoney(value: number | null, currency = "₹"): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  return `${currency}${rounded.toLocaleString("en-IN")}`;
}

export function formatMetric(
  key: MetricKey | "spend" | "aov",
  value: number | null,
  currency = "₹"
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (key === "ctr" || key === "cvr") return `${value.toFixed(1)}%`;
  if (key === "roas") return `${value.toFixed(2)}×`;
  if (key === "cpo" || key === "revenue" || key === "spend" || key === "aov") {
    return formatMoney(value, currency);
  }
  return Math.round(value).toLocaleString("en-IN");
}

export function formatDelta(value: number | null, digits = 0): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}
