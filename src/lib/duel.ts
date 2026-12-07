// Deterministic duel scoring. Pure functions, no React, no network.

export type Rubric = {
  criterion:
    | "Hook"
    | "Clarity"
    | "Call to action"
    | "Emotional pull"
    | "Platform fit"
    | "Brand fit";
  a: number;
  b: number;
  note: string;
};

export const DUEL_WEIGHTS = {
  Hook: 0.25,
  Clarity: 0.15,
  "Call to action": 0.2,
  "Emotional pull": 0.15,
  "Platform fit": 0.1,
  "Brand fit": 0.15,
};

export function weightedTotals(rubric: Rubric[]): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const r of rubric) {
    a += r.a * DUEL_WEIGHTS[r.criterion as keyof typeof DUEL_WEIGHTS];
    b += r.b * DUEL_WEIGHTS[r.criterion as keyof typeof DUEL_WEIGHTS];
  }
  // Round to 2 decimal places
  return { a: Math.round(a * 100) / 100, b: Math.round(b * 100) / 100 };
}

export function winner(a: number, b: number): "A" | "B" | "Tie" {
  const diff = Math.abs(a - b);
  if (diff < 0.3) return "Tie";
  return a > b ? "A" : "B";
}