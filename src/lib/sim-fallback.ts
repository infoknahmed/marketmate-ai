import type { SimAssumptions } from "@/lib/simulator";

// Saved growth model for SAMPLE_INPUT. Used when the AI is unavailable (or in
// ?demo mode) so the simulator tab still works fully offline.
export const SIM_FALLBACK: SimAssumptions = {
  business: {
    currency: "₹",
    avgOrderValue: {
      value: 220,
      source: "input",
      note: "The average bill is ₹220",
    },
    monthlyBudget: {
      value: 5000,
      source: "input",
      note: "Our marketing budget is ₹5,000 per month",
    },
    visitsPerCustomer: {
      value: 3,
      source: "assumed",
      note: "Typical repeat visits per new cafe customer over a few months",
    },
    grossMarginPct: {
      value: 60,
      source: "assumed",
      note: "Typical gross margin on cafe food and drinks",
    },
  },
  channels: [
    {
      id: "instagram",
      name: "Instagram local ads",
      costPerClick: 6,
      conversionRatePct: 3,
      saturationSpend: 4000,
      suggestedSpend: 2500,
      confidence: "medium",
      rationale:
        "Students and young professionals are active on Instagram, and the cafe already has 1,800 followers.",
    },
    {
      id: "whatsapp",
      name: "WhatsApp college groups",
      costPerClick: 3,
      conversionRatePct: 5,
      saturationSpend: 1500,
      suggestedSpend: 1000,
      confidence: "medium",
      rationale:
        "Low-cost reach to the student audience through group shares and broadcasts.",
    },
    {
      id: "print",
      name: "Campus posters and QR codes",
      costPerClick: 8,
      conversionRatePct: 2.5,
      saturationSpend: 2000,
      suggestedSpend: 1500,
      confidence: "low",
      rationale:
        "Two colleges are nearby, but scan rates from posters vary widely.",
    },
  ],
  risks: [
    "Conversion rates are assumptions; track real offer redemptions to replace them.",
    "A single owner limits how many extra afternoon customers can be served.",
    "Combo discounts reduce margin on each sale.",
  ],
  summary:
    "A balanced split puts most of the budget into Instagram and WhatsApp, where the student audience is easiest to reach.",
};
