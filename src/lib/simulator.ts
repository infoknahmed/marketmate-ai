// Deterministic growth-simulation engine.
// Pure functions only: no React, no network, no randomness. Every projection
// in the UI is derived from these functions, so moving a slider never calls an API.

export type Sourced = {
  value: number | null;
  source: "input" | "assumed";
  note: string;
};

export type SimChannel = {
  id: string;
  name: string;
  costPerClick: number;
  conversionRatePct: number;
  saturationSpend: number;
  suggestedSpend: number;
  confidence: "low" | "medium" | "high";
  rationale: string;
};

export type SimAssumptions = {
  business: {
    currency: string;
    avgOrderValue: Sourced;
    monthlyBudget: Sourced;
    visitsPerCustomer: Sourced;
    grossMarginPct: Sourced;
  };
  channels: SimChannel[];
  risks: string[];
  summary: string;
};

export type Allocation = Record<string, number>;

const DEFAULT_NOTE = "Default value, edit it";

export const DEFAULT_ASSUMPTIONS: SimAssumptions = {
  business: {
    currency: "₹",
    avgOrderValue: { value: 200, source: "assumed", note: DEFAULT_NOTE },
    monthlyBudget: { value: 5000, source: "assumed", note: DEFAULT_NOTE },
    visitsPerCustomer: { value: 3, source: "assumed", note: DEFAULT_NOTE },
    grossMarginPct: { value: 60, source: "assumed", note: DEFAULT_NOTE },
  },
  channels: [
    {
      id: "social",
      name: "Social media ads",
      costPerClick: 6,
      conversionRatePct: 3,
      saturationSpend: 4000,
      suggestedSpend: 2500,
      confidence: "low",
      rationale: "A broad, flexible channel, but the numbers are only a starting point.",
    },
    {
      id: "messaging",
      name: "Messaging and community groups",
      costPerClick: 3,
      conversionRatePct: 5,
      saturationSpend: 1500,
      suggestedSpend: 1000,
      confidence: "low",
      rationale: "Cheap reach through existing community groups and broadcasts.",
    },
    {
      id: "print",
      name: "Local print and QR codes",
      costPerClick: 8,
      conversionRatePct: 2.5,
      saturationSpend: 2000,
      suggestedSpend: 1500,
      confidence: "low",
      rationale: "Good for nearby foot traffic, but scan rates vary widely.",
    },
  ],
  risks: [
    "Conversion rates are assumptions; track real sales to replace them.",
    "Limited staff or capacity can cap how many extra customers you can serve.",
    "Discounts and offers reduce the margin on each sale.",
  ],
  summary:
    "Default assumptions are shown because the AI model was unavailable. Edit any value below.",
};

/* ------------------------------------------------------------------ */
/* small numeric guards                                                */
/* ------------------------------------------------------------------ */

function finite(n: unknown, fallback = 0): number {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? v : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function nonNegative(n: unknown): number {
  return Math.max(0, finite(n));
}

function aov(a: SimAssumptions): number {
  return nonNegative(a.business.avgOrderValue?.value);
}

function visits(a: SimAssumptions): number {
  return nonNegative(a.business.visitsPerCustomer?.value);
}

function marginPct(a: SimAssumptions): number {
  return clamp(finite(a.business.grossMarginPct?.value), 0, 100);
}

/* ------------------------------------------------------------------ */
/* projection                                                          */
/* ------------------------------------------------------------------ */

export type ChannelResult = {
  id: string;
  spend: number;
  clicks: number;
  customers: number;
  revenue: number;
};

export type Projection = {
  perChannel: ChannelResult[];
  totals: {
    spend: number;
    clicks: number;
    customers: number;
    revenue: number;
    grossProfit: number;
    netProfit: number;
    roiPct: number;
  };
};

export function channelResult(
  ch: SimChannel,
  spend: number,
  a: SimAssumptions,
  convMult = 1
): Omit<ChannelResult, "id" | "spend"> {
  const s = nonNegative(spend);
  const cpc = Math.max(finite(ch?.costPerClick), 0.01);
  const saturation = Math.max(finite(ch?.saturationSpend), 1);
  const cr = clamp(finite(ch?.conversionRatePct), 0, 100);
  const mult = Number.isFinite(convMult) ? Math.max(0, convMult) : 0;

  const clicks = s / cpc / (1 + s / saturation);
  const customers = clicks * (cr / 100) * mult;
  const revenue = customers * aov(a) * visits(a);

  return { clicks, customers, revenue };
}

export function project(
  a: SimAssumptions,
  allocation: Allocation,
  convMult = 1
): Projection {
  const channels = Array.isArray(a?.channels) ? a.channels : [];
  const perChannel: ChannelResult[] = channels.map((ch) => {
    const spend = nonNegative(allocation?.[ch.id]);
    const r = channelResult(ch, spend, a, convMult);
    return { id: ch.id, spend, ...r };
  });

  const totals = {
    spend: 0,
    clicks: 0,
    customers: 0,
    revenue: 0,
    grossProfit: 0,
    netProfit: 0,
    roiPct: 0,
  };
  for (const c of perChannel) {
    totals.spend += c.spend;
    totals.clicks += c.clicks;
    totals.customers += c.customers;
    totals.revenue += c.revenue;
  }
  totals.grossProfit = totals.revenue * (marginPct(a) / 100);
  totals.netProfit = totals.grossProfit - totals.spend;
  totals.roiPct = totals.spend > 0 ? (totals.netProfit / totals.spend) * 100 : 0;

  return { perChannel, totals };
}

export function projectRange(a: SimAssumptions, allocation: Allocation) {
  return {
    low: project(a, allocation, 0.7),
    mid: project(a, allocation, 1),
    high: project(a, allocation, 1.3),
  };
}

export function scenarioAllocation(a: SimAssumptions, factor: number): Allocation {
  const f = Number.isFinite(factor) ? Math.max(0, factor) : 0;
  const out: Allocation = {};
  for (const ch of Array.isArray(a?.channels) ? a.channels : []) {
    out[ch.id] = Math.round((nonNegative(ch.suggestedSpend) * f) / 10) * 10;
  }
  return out;
}

export function curve(
  a: SimAssumptions,
  allocation: Allocation,
  points = 13
): { spend: number; revenue: number; netProfit: number }[] {
  const n = Number.isFinite(points) ? Math.max(2, Math.round(points)) : 13;
  const out: { spend: number; revenue: number; netProfit: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const factor = (i / (n - 1)) * 1.5;
    const scaled: Allocation = {};
    for (const ch of Array.isArray(a?.channels) ? a.channels : []) {
      scaled[ch.id] = nonNegative(allocation?.[ch.id]) * factor;
    }
    const totals = project(a, scaled).totals;
    out.push({
      spend: totals.spend,
      revenue: totals.revenue,
      netProfit: totals.netProfit,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* sanitising untrusted model output                                   */
/* ------------------------------------------------------------------ */

function readSourced(
  raw: unknown,
  fallbackValue: number,
  note: string
): Sourced {
  if (typeof raw === "number") {
    const v = Number.isFinite(raw) ? raw : fallbackValue;
    return { value: v, source: "assumed", note };
  }
  if (!raw || typeof raw !== "object") {
    return { value: fallbackValue, source: "assumed", note: DEFAULT_NOTE };
  }
  const o = raw as Record<string, unknown>;
  const value =
    typeof o.value === "number" && Number.isFinite(o.value) ? o.value : null;
  const source = o.source === "input" ? "input" : "assumed";
  const noteText = typeof o.note === "string" && o.note.trim() ? o.note : DEFAULT_NOTE;
  return { value: value ?? fallbackValue, source, note: noteText };
}

function slugify(s: string, i: number): string {
  const slug = s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `channel-${i + 1}`;
}

function sanitizeChannel(raw: unknown, index: number): SimChannel | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (!name) return null;

  const confidence =
    o.confidence === "high" || o.confidence === "medium" || o.confidence === "low"
      ? o.confidence
      : "low";

  return {
    id:
      typeof o.id === "string" && o.id.trim()
        ? slugify(o.id, index)
        : slugify(name, index),
    name,
    costPerClick: Math.max(finite(o.costPerClick, 1), 0.01),
    conversionRatePct: clamp(finite(o.conversionRatePct, 3), 0.1, 30),
    saturationSpend: Math.max(finite(o.saturationSpend, 1000), 100),
    suggestedSpend: nonNegative(o.suggestedSpend),
    confidence,
    rationale:
      typeof o.rationale === "string" && o.rationale.trim()
        ? o.rationale
        : "An estimate, not a measured result.",
  };
}

export function sanitize(raw: unknown): SimAssumptions {
  const root = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const business =
    root.business && typeof root.business === "object"
      ? (root.business as Record<string, unknown>)
      : {};

  const rawChannels = Array.isArray(root.channels) ? root.channels : [];
  const parsed: SimChannel[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < rawChannels.length && parsed.length < 5; i += 1) {
    const ch = sanitizeChannel(rawChannels[i], i);
    if (!ch) continue;
    let id = ch.id;
    let n = 2;
    while (seen.has(id)) {
      id = `${ch.id}-${n}`;
      n += 1;
    }
    seen.add(id);
    parsed.push({ ...ch, id });
  }
  const channels = parsed.length
    ? parsed.slice(0, 5)
    : DEFAULT_ASSUMPTIONS.channels.map((c) => ({ ...c }));

  const currency =
    typeof business.currency === "string" && business.currency.trim()
      ? business.currency.trim().slice(0, 6)
      : "₹";

  const rawAov = business.avgOrderValue;
  const aovObj =
    rawAov && typeof rawAov === "object" && !Array.isArray(rawAov)
      ? (rawAov as Record<string, unknown>)
      : null;
  const aovNull =
    !aovObj ||
    aovObj.value === null ||
    aovObj.value === undefined ||
    (typeof aovObj.value === "number" && !Number.isFinite(aovObj.value));
  const avgOrderValue = aovNull
    ? {
        value: 200,
        source: "assumed" as const,
        note: aovObj && typeof aovObj.note === "string" && aovObj.note.trim() ? aovObj.note : DEFAULT_NOTE,
      }
    : readSourced(rawAov, 200, DEFAULT_NOTE);

  const sumSuggested = channels.reduce((s, c) => s + nonNegative(c.suggestedSpend), 0);
  const rawBudget = readSourced(business.monthlyBudget, 0, DEFAULT_NOTE);
  const monthlyBudget: Sourced = {
    ...rawBudget,
    value:
      rawBudget.value === null || rawBudget.value <= 0
        ? sumSuggested > 0
          ? sumSuggested
          : 5000
        : rawBudget.value,
  };

  const rawVisits = readSourced(business.visitsPerCustomer, 3, DEFAULT_NOTE);
  const visitsPerCustomer: Sourced = {
    ...rawVisits,
    value:
      rawVisits.value === null || rawVisits.value <= 0 ? 3 : rawVisits.value,
  };

  const rawMargin = readSourced(business.grossMarginPct, 60, DEFAULT_NOTE);
  const grossMarginPct: Sourced = {
    ...rawMargin,
    value: clamp(rawMargin.value ?? 60, 0, 100),
  };

  const risks = Array.isArray(root.risks)
    ? root.risks.filter((r): r is string => typeof r === "string" && !!r.trim())
    : [];

  const summary =
    typeof root.summary === "string" && root.summary.trim()
      ? root.summary
      : DEFAULT_ASSUMPTIONS.summary;

  return {
    business: {
      currency,
      avgOrderValue,
      monthlyBudget,
      visitsPerCustomer,
      grossMarginPct,
    },
    channels,
    risks: risks.length ? risks : DEFAULT_ASSUMPTIONS.risks,
    summary,
  };
}

/* ------------------------------------------------------------------ */
/* formatting helpers (shared with the UI)                             */
/* ------------------------------------------------------------------ */

export function money(value: number, currency: string): string {
  const v = Number.isFinite(value) ? value : 0;
  const cur = currency || "₹";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currencyCode(cur),
      maximumFractionDigits: 0,
    }).format(v);
  } catch {
    return `${cur}${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v)}`;
  }
}

function currencyCode(symbol: string): string {
  const map: Record<string, string> = {
    "₹": "INR",
    $: "USD",
    "€": "EUR",
    "£": "GBP",
    "¥": "JPY",
    "₦": "NGN",
    "R$": "BRL",
  };
  return map[symbol] ?? "INR";
}

export function count(value: number, digits = 0): string {
  const v = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(v);
}

export function pct(value: number, digits = 0): string {
  const v = Number.isFinite(value) ? value : 0;
  return `${v > 0 ? "+" : ""}${count(v, digits)}%`;
}

/* ------------------------------------------------------------------ */
/* copyable plan summary                                               */
/* ------------------------------------------------------------------ */

export function summaryText(a: SimAssumptions, allocation: Allocation): string {
  const range = projectRange(a, allocation);
  const cur = a?.business?.currency || "₹";
  const lines: string[] = [];
  lines.push("Growth plan summary");
  lines.push("");
  lines.push(`Monthly budget: ${money(range.mid.totals.spend, cur)}`);
  lines.push("");
  lines.push("Channels:");
  for (const c of range.mid.perChannel) {
    const ch = a.channels.find((x) => x.id === c.id);
    lines.push(
      `- ${ch?.name ?? c.id}: ${money(c.spend, cur)} -> ~${count(c.customers, 1)} new customers, ${money(c.revenue, cur)} revenue`
    );
  }
  lines.push("");
  lines.push(
    `Projected new customers: ${count(range.low.totals.customers, 1)} to ${count(range.high.totals.customers, 1)}`
  );
  lines.push(
    `Projected revenue: ${money(range.low.totals.revenue, cur)} to ${money(range.high.totals.revenue, cur)}`
  );
  lines.push(
    `Projected net profit: ${money(range.low.totals.netProfit, cur)} to ${money(range.high.totals.netProfit, cur)}`
  );
  lines.push(
    `Projected ROI: ${pct(range.low.totals.roiPct)} to ${pct(range.high.totals.roiPct)}`
  );
  lines.push("");
  lines.push("Scenario model, not a forecast.");
  return lines.join("\n");
}
