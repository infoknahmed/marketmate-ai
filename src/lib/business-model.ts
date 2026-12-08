// Pricing and revenue model for the proposed product. All arithmetic is local.
// Defaults are editable assumptions, not traction or benchmarks.

export type Plan = {
  key: "free" | "pro" | "agency";
  name: string;
  price: number;
  period: string;
  summary: string;
};

export const PRICING: Plan[] = [
  {
    key: "free",
    name: "Free",
    price: 0,
    period: "forever",
    summary: "Describe your business, get a plan, and try the simulator.",
  },
  {
    key: "pro",
    name: "Pro",
    price: 499,
    period: "per month",
    summary: "Campaign Lab, results import, diagnostics and version history.",
  },
  {
    key: "agency",
    name: "Agency",
    price: 1999,
    period: "per month",
    summary: "Multiple businesses, local-language kits and client-ready reports.",
  },
];

export type PricingAssumptions = {
  proUsers: number;
  agencyUsers: number;
  monthlyCost: number;
};

export const DEFAULT_PRICING_ASSUMPTIONS: PricingAssumptions = {
  proUsers: 20,
  agencyUsers: 3,
  monthlyCost: 8000,
};

export type RevenueModel = {
  proUsers: number;
  agencyUsers: number;
  payingUsers: number;
  proRevenue: number;
  agencyRevenue: number;
  mrr: number;
  arr: number;
  monthlyCost: number;
  monthlyProfit: number;
  arpu: number | null;
  marginPct: number | null;
};

function count(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function money(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function revenueModel(a: PricingAssumptions): RevenueModel {
  const pro = count(a.proUsers);
  const agency = count(a.agencyUsers);
  const monthlyCost = money(a.monthlyCost);
  const proRevenue = pro * 499;
  const agencyRevenue = agency * 1999;
  const mrr = proRevenue + agencyRevenue;
  const payingUsers = pro + agency;
  return {
    proUsers: pro,
    agencyUsers: agency,
    payingUsers,
    proRevenue,
    agencyRevenue,
    mrr,
    arr: mrr * 12,
    monthlyCost,
    monthlyProfit: mrr - monthlyCost,
    arpu: payingUsers > 0 ? mrr / payingUsers : null,
    marginPct: mrr > 0 ? ((mrr - monthlyCost) / mrr) * 100 : null,
  };
}

export type ComparisonRow = {
  category: string;
  theyDo: string;
  whereTheyAreStronger: string;
  marketMate: string;
};

/** General, fair differences only. No invented benchmarks or logos. */
export const COMPARISON: ComparisonRow[] = [
  {
    category: "Agencies",
    theyDo: "Strategy, creative production and hands-on campaign management.",
    whereTheyAreStronger: "Full-service execution, complex brand work and a team accountable for delivery.",
    marketMate: "A structured plan and measurement loop in minutes, at a software price.",
  },
  {
    category: "General chatbots",
    theyDo: "Open-ended conversation and drafting across many topics.",
    whereTheyAreStronger: "Research, coding, long documents and anything outside marketing.",
    marketMate: "Marketing-specific structure, deterministic maths and a results-to-fix loop.",
  },
  {
    category: "Design tools",
    theyDo: "Visual editing, templates and asset production.",
    whereTheyAreStronger: "Precise visual control, brand systems and export-ready artwork.",
    marketMate: "Decides what to say and what to measure before you open a design tool.",
  },
  {
    category: "Social schedulers",
    theyDo: "Publishing, queues, inboxes and multi-account calendars.",
    whereTheyAreStronger: "Reliable scheduling at scale and team approval workflows.",
    marketMate: "Turns results into a diagnosis and a new campaign version, not just a queue.",
  },
];
