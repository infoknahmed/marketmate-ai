// Margin-safe discount calculator. Pure functions, no React, no network.
//
// m = gross margin (fraction of price)
// d = discount (fraction of price)
// Extra unit sales needed to keep the same gross profit: d / (m - d).
// If d >= m the discounted unit has no margin left, so the target is impossible.

export type MarginResult = {
  ok: boolean;
  price: number;
  unitCost: number;
  grossMargin: number | null;
  discount: number | null;
  discountAmount: number | null;
  profitPerDiscountedUnit: number | null;
  /** Fraction of the current volume, e.g. 0.5 means +50% units. */
  requiredExtraSales: number | null;
  breakEven: boolean;
  message: string;
};

const INVALID: Omit<MarginResult, "message"> = {
  ok: false,
  price: 0,
  unitCost: 0,
  grossMargin: null,
  discount: null,
  discountAmount: null,
  profitPerDiscountedUnit: null,
  requiredExtraSales: null,
  breakEven: false,
};

function finite(n: unknown): number | null {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? v : null;
}

export function marginCheck(price: number, unitCost: number, discountPct: number): MarginResult {
  const p = finite(price);
  const c = finite(unitCost);
  const dPct = finite(discountPct);

  if (p === null || c === null || dPct === null || p <= 0) {
    return { ...INVALID, message: "Enter a price above zero, a unit cost and a discount." };
  }
  if (c < 0) {
    return { ...INVALID, price: p, message: "Unit cost cannot be negative." };
  }
  if (c >= p) {
    return {
      ...INVALID,
      price: p,
      unitCost: c,
      message: "Unit cost must be below the price to have any margin.",
    };
  }
  if (dPct < 0 || dPct >= 100) {
    return {
      ...INVALID,
      price: p,
      unitCost: c,
      message: "Discount must be between 0% and 99%.",
    };
  }

  const m = (p - c) / p;
  const d = dPct / 100;
  const breakEven = d >= m;
  const requiredExtraSales = breakEven ? null : d / (m - d);

  return {
    ok: true,
    price: p,
    unitCost: c,
    grossMargin: m,
    discount: d,
    discountAmount: p * d,
    profitPerDiscountedUnit: p * (m - d),
    requiredExtraSales,
    breakEven,
    message: breakEven
      ? "Cannot break even: the discount is equal to or larger than the gross margin."
      : requiredExtraSales === null
        ? "Cannot break even."
        : `You need ${(requiredExtraSales * 100).toFixed(0)}% more units to keep the same gross profit.`,
  };
}

export function marginPct(price: number, unitCost: number): number | null {
  const result = marginCheck(price, unitCost, 0);
  return result.grossMargin === null ? null : result.grossMargin * 100;
}
