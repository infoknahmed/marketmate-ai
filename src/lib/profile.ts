// Business profile: the typed, editable summary of the owner's business.
// Pure data helpers only, so any storage backend can replace localStorage later.

import type { Dashboard } from "@/lib/types";

export type Product = {
  name: string;
  price: number;
  unitCost: number;
};

export type BusinessProfile = {
  businessName: string;
  category: string;
  city: string;
  products: Product[];
  audience: string;
  budget: number;
  goal: string;
  tone: string;
  description: string;
};

export const EMPTY_PROFILE: BusinessProfile = {
  businessName: "",
  category: "",
  city: "",
  products: [],
  audience: "",
  budget: 0,
  goal: "",
  tone: "",
  description: "",
};

export function limitText(value: unknown, max = 400): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function toNonNegative(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Reads the first rupee/dollar amount out of free text, e.g. "₹5,000 per month". */
export function parseMoney(text: string): number {
  const match = String(text ?? "").match(/(?:₹|rs\.?|inr|\$|€|£)\s*([\d,]+(?:\.\d+)?)/i);
  if (!match) return 0;
  const n = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function productsFromDashboard(dashboard: Dashboard | null): Product[] {
  if (!dashboard) return [];
  const products: Product[] = [];
  const seen = new Set<string>();
  for (const offer of Array.isArray(dashboard.offers) ? dashboard.offers : []) {
    const title = limitText(offer?.title, 80);
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    products.push({ name: title, price: 0, unitCost: 0 });
    if (products.length >= 3) break;
  }
  return products;
}

/**
 * Prefills the structured profile from the existing free-text flow.
 * Only facts already present in the dashboard or description are copied.
 * Prices and unit costs are left at zero because the description does not
 * state them; the owner fills those in.
 */
export function profileFromDashboard(
  dashboard: Dashboard | null,
  input: string
): BusinessProfile {
  if (!dashboard) {
    return { ...EMPTY_PROFILE, description: limitText(input, 8000) };
  }

  const budgetRow = (dashboard.analytics?.dataFromInput ?? []).find((row) =>
    /budget/i.test(row.label)
  );
  const budget = budgetRow ? parseMoney(budgetRow.value) : parseMoney(input);

  const goalMatch = String(input).match(/goal:\s*([^\n.]+)/i);
  const audiences = Array.isArray(dashboard.audiences) ? dashboard.audiences : [];
  const audience = audiences
    .map((a) => limitText(a?.name, 60))
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");

  return {
    businessName: limitText(dashboard.profile?.businessName, 120),
    category: limitText(dashboard.profile?.category, 120),
    city: limitText(dashboard.profile?.location, 120),
    products: productsFromDashboard(dashboard),
    audience: limitText(audience || audiences[0]?.description, 400),
    budget,
    goal: limitText(goalMatch?.[1] ?? "", 300),
    tone: limitText(dashboard.profile?.brandVoice, 300),
    description: limitText(input, 8000),
  };
}

export function profileIsEmpty(profile: BusinessProfile): boolean {
  return (
    !profile.businessName.trim() &&
    !profile.category.trim() &&
    !profile.goal.trim() &&
    !profile.description.trim()
  );
}

/** Turns the profile into a plain brief that the existing /api/analyze contract accepts. */
export function profileToBrief(profile: BusinessProfile): string {
  const lines: string[] = [];
  const name = profile.businessName.trim();
  lines.push(name ? `${name} is a ${profile.category.trim() || "small"} business.` : profile.description.slice(0, 4000));

  if (profile.city.trim()) lines.push(`Located in ${profile.city.trim()}.`);
  const products = profile.products.filter((p) => p.name.trim());
  if (products.length) {
    lines.push(
      `Products and prices: ${products
        .map((p) => `${p.name.trim()}${p.price > 0 ? ` at ${p.price}` : ""}`)
        .join(", ")}.`
    );
  }
  if (profile.audience.trim()) lines.push(`Target audience: ${profile.audience.trim()}.`);
  if (profile.budget > 0) lines.push(`Marketing budget: ${profile.budget} per month.`);
  if (profile.goal.trim()) lines.push(`Goal: ${profile.goal.trim()}.`);
  if (profile.tone.trim()) lines.push(`Brand tone: ${profile.tone.trim()}.`);

  return lines.join("\n").slice(0, 8000);
}
