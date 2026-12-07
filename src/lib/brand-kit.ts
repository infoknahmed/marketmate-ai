// Deterministic brand-kit helpers. Pure functions, no React, no network.

export type Swatch = { hex: string; role: "primary" | "accent" | "surface" | "ink" | "highlight" };

export type Palette = { name: string; swatches: Swatch[] };

export type FontPairing = { name: string; display: string; body: string };

export const PALETTES: Palette[] = [
  {
    name: "Cafe Warmth",
    swatches: [
      { hex: "#34D399", role: "primary" },
      { hex: "#E9B949", role: "accent" },
      { hex: "#FAF7F0", role: "surface" },
      { hex: "#0B2A21", role: "ink" },
      { hex: "#F59E0B", role: "highlight" },
    ],
  },
  {
    name: "Fitness Energy",
    swatches: [
      { hex: "#059669", role: "primary" },
      { hex: "#F97316", role: "accent" },
      { hex: "#F0FDF4", role: "surface" },
      { hex: "#111827", role: "ink" },
      { hex: "#22C55E", role: "highlight" },
    ],
  },
  {
    name: "Beauty Soft",
    swatches: [
      { hex: "#EC4899", role: "primary" },
      { hex: "#F472B6", role: "accent" },
      { hex: "#FDF2F8", role: "surface" },
      { hex: "#1F2937", role: "ink" },
      { hex: "#FDE68A", role: "highlight" },
    ],
  },
  {
    name: "Retail Bold",
    swatches: [
      { hex: "#2563EB", role: "primary" },
      { hex: "#FACC15", role: "accent" },
      { hex: "#F8FAFC", role: "surface" },
      { hex: "#0F172A", role: "ink" },
      { hex: "#38BDF8", role: "highlight" },
    ],
  },
  {
    name: "Services Trust",
    swatches: [
      { hex: "#0EA5E9", role: "primary" },
      { hex: "#10B981", role: "accent" },
      { hex: "#F0F9FF", role: "surface" },
      { hex: "#0C4A6E", role: "ink" },
      { hex: "#34D399", role: "highlight" },
    ],
  },
  {
    name: "Default Market",
    swatches: [
      { hex: "#10B981", role: "primary" },
      { hex: "#E9B949", role: "accent" },
      { hex: "#F9FAFB", role: "surface" },
      { hex: "#111827", role: "ink" },
      { hex: "#F59E0B", role: "highlight" },
    ],
  },
];

export const FONT_PAIRINGS: FontPairing[] = [
  { name: "Sora + Figtree", display: "Sora", body: "Figtree" },
  { name: "Playfair + Inter", display: "Playfair Display", body: "Inter" },
  { name: "Poppins + Open Sans", display: "Poppins", body: "Open Sans" },
  { name: "Montserrat + Lato", display: "Montserrat", body: "Lato" },
];

export function hashString(name: string): number {
  let h = 0;
  const s = String(name ?? "");
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export function pickPalette(category: string, name: string): Palette {
  const c = (category || "").toLowerCase();
  let pool = PALETTES;
  let keyword = "default";
  if (/food|cafe|coffee|restaurant|bakery/.test(c)) keyword = "food";
  else if (/fitness|gym|sport|health/.test(c)) keyword = "fitness";
  else if (/beauty|salon|spa|cosmetic/.test(c)) keyword = "beauty";
  else if (/retail|shop|store|boutique/.test(c)) keyword = "retail";
  else if (/service|consult|agency|repair/.test(c)) keyword = "services";

  const groups: Record<string, string[]> = {
    food: ["Cafe Warmth"],
    fitness: ["Fitness Energy"],
    beauty: ["Beauty Soft"],
    retail: ["Retail Bold"],
    services: ["Services Trust"],
    default: ["Default Market"],
  };
  const preferred = groups[keyword] ?? ["Default Market"];
  const candidates = PALETTES.filter((p) => preferred.includes(p.name));
  const base = candidates.length ? candidates : PALETTES;
  const idx = hashString(name) % base.length;
  return base[idx];
}

export function monogram(name: string): string {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = hex.replace("#", "").trim();
  let full = h;
  if (h.length === 3) full = h.split("").map((c) => c + c).join("");
  if (full.length !== 6) return null;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function channelLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrast(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 1;
  const la = channelLuminance(a);
  const lb = channelLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function wcagLevel(ratio: number): "AAA" | "AA" | "AA large" | "Fail" {
  const r = Number.isFinite(ratio) ? ratio : 0;
  if (r >= 7) return "AAA";
  if (r >= 4.5) return "AA";
  if (r >= 3) return "AA large";
  return "Fail";
}