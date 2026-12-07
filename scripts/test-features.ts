// Deterministic feature tests. Run with: npx tsx scripts/test-features.ts

import { pickPalette, monogram, contrast, wcagLevel } from "@/lib/brand-kit";
import { parseBestTime, parseStepWhen, buildCalendar, toIcs } from "@/lib/calendar";
import { weightedTotals, winner } from "@/lib/duel";
import { checkCaption } from "@/lib/caption-checks";
import { encodePlan, decodePlan } from "@/lib/share";
import { toCsv, toJson } from "@/lib/export";

let failures = 0;
function check(name: string, fn: () => void) {
  try { fn(); console.log("PASS  " + name); }
  catch (e) { failures++; console.error("FAIL  " + name, (e as Error).message); }
}
function assert(cond: unknown, msg: string) { if (!cond) throw new Error(msg); }

// --- Calendar ---
check("calendar: parseBestTime Weekdays 1:00 PM", () => {
  const { days, time } = parseBestTime("Weekdays, 1:00 PM");
  assert(days !== null && days.length === 5, "weekdays");
  assert(time === "13:00", "time");
});
check("calendar: parseBestTime Saturday 11:00 AM", () => {
  const { days, time } = parseBestTime("Saturday, 11:00 AM");
  assert(days !== null && days.includes(5), "saturday");
  assert(time === "11:00", "time");
});
check("calendar: parseBestTime Sunday 7:00 PM", () => {
  const { days, time } = parseBestTime("Sunday, 7:00 PM");
  assert(days !== null && days.includes(6), "sunday");
  assert(time === "19:00", "time");
});
check("calendar: parseBestTime Thursday 6:00 PM", () => {
  const { days, time } = parseBestTime("Thursday, 6:00 PM");
  assert(days !== null && days.includes(3), "thursday");
  assert(time === "18:00", "time");
});
check("calendar: parseBestTime garbage", () => {
  const { days, time } = parseBestTime("garbage");
  assert(days === null, "days null");
  assert(time === null, "time null");
});
check("calendar: parseStepWhen Day 1", () => {
  const r = parseStepWhen("Day 1");
  assert(r !== null && r.from === 1 && r.to === 1, "day1");
});
check("calendar: parseStepWhen Days 2-3", () => {
  const r = parseStepWhen("Days 2-3");
  assert(r !== null && r.from === 2 && r.to === 3, "days2-3");
});
check("calendar: parseStepWhen Day 14", () => {
  const r = parseStepWhen("Day 14");
  assert(r !== null && r.from === 14 && r.to === 14, "day14");
});
check("calendar: buildCalendar valid ISO no dup ids", () => {
  const items = buildCalendar({ captions: [], campaigns: [], offers: [] }, new Date(2024, 0, 6));
  assert(Array.isArray(items), "array");
  const ids = items.map((x) => x.id);
  assert(new Set(ids).size === ids.length, "no dup");
  for (const item of items) assert(/^\d{4}-\d{2}-\d{2}$/.test(item.date), "iso");
});
check("calendar: buildCalendar deterministic", () => {
  const a = buildCalendar({ captions: [], campaigns: [], offers: [] }, new Date(2024, 0, 6));
  const b = buildCalendar({ captions: [], campaigns: [], offers: [] }, new Date(2024, 0, 6));
  assert(JSON.stringify(a) === JSON.stringify(b), "deterministic");
});
check("calendar: toIcs CRLF", () => {
  const ics = toIcs([{ id: "t", date: "2024-01-08", time: "10:00", channel: "IG", title: "T", detail: "D", kind: "post", source: "s" }], "Cal");
  assert(ics.includes("\r\n"), "crlf");
});
check("calendar: toIcs BEGIN/END match", () => {
  const ics = toIcs([{ id: "t", date: "2024-01-08", time: "10:00", channel: "G", title: "T", detail: "D", kind: "post", source: "s" }], "Cal");
  assert((ics.match(/^BEGIN:/gm) || []).length === (ics.match(/^END:/gm) || []).length, "match");
});
check("calendar: toIcs no long lines", () => {
  const ics = toIcs([{ id: "t", date: "2024-01-08", time: "10:00", channel: "G", title: "A".repeat(100), detail: "D", kind: "post", source: "s" }], "Cal");
  for (const line of ics.split("\r\n")) assert(line.length <= 75, "long line");
});

// --- Duel ---
check("duel: weightedTotals range", () => {
  const rubric = [
    { criterion: "Hook", a: 8, b: 7, note: "n" },
    { criterion: "Clarity", a: 7, b: 8, note: "n" },
    { criterion: "Call to action", a: 6, b: 6, note: "n" },
    { criterion: "Emotional pull", a: 5, b: 9, note: "n" },
    { criterion: "Platform fit", a: 6, b: 6, note: "n" },
    { criterion: "Brand fit", a: 7, b: 7, note: "n" },
  ] as any;
  const t = weightedTotals(rubric);
  assert(t.a >= 0 && t.a <= 10, "a range");
  assert(t.b >= 0 && t.b <= 10, "b range");
});
check("duel: winner Tie", () => {
  assert(winner(7.5, 7.8) === "Tie", "tie");
  assert(winner(8, 7) === "A", "a win");
  assert(winner(7, 8) === "B", "b win");
});
check("duel: checkCaption no throw", () => {
  assert(Array.isArray(checkCaption("", "Instagram")), "empty");
  checkCaption("x".repeat(10000), "X");
  checkCaption("hi", "WhatsApp");
});

// --- Share ---
check("share: garbage returns obj", () => {
  const r = decodePlan("garbage"); assert(typeof r === "object" && r !== null, "garbage obj");
});
check("share: oversized returns obj", () => {
  const r2 = decodePlan("v1." + "A".repeat(200001)); assert(typeof r2 === "object" && r2 !== null, "oversized obj");
});

// --- Export ---
check("export: toCsv", () => {
  const csv = toCsv([["a,b", "c"], ["x\"y", "z"]]);
  assert(csv.includes('"'), "quotes");
  assert(csv.includes("\r\n"), "crlf");
});
check("export: toJson schema", () => {
  const json = toJson({ dashboard: { profile: { businessName: "T" } } });
  assert(json.includes("marketmate.plan.v1"), "schema");
});

// --- Brand Kit ---
check("brand-kit: contrast", () => {
  const c = contrast("#000000", "#FFFFFF");
  assert(Math.abs(c - 21) < 0.5, "contrast ~21");
});
check("brand-kit: wcagLevel", () => {
  assert(wcagLevel(7) === "AAA", "AAA");
  assert(wcagLevel(4.5) === "AA", "AA");
  assert(wcagLevel(3) === "AA large", "AA large");
  assert(wcagLevel(1) === "Fail", "Fail");
});
check("brand-kit: pickPalette deterministic", () => {
  const a = pickPalette("cafe", "Brew & Bloom");
  const b = pickPalette("cafe", "Brew & Bloom");
  assert(a.name === b.name, "deterministic");
});
check("brand-kit: monogram", () => {
  assert(monogram("Brew & Bloom").length >= 1 && monogram("Brew & Bloom").length <= 2, "monogram");
});

if (failures) { console.error("\n" + failures + " failed"); process.exit(1); }
console.log("\nAll feature tests passed.");
// --- Share round trip (async) ---
(async () => {
  const plan = { v: 1 as const, dashboard: { profile: { businessName: "T", category: "C", tagline: "T", strengths: [], evidence: [] }, audiences: [], captions: [], campaigns: [], offers: [], improvements: [], analytics: { healthScore: 50 } } };
  const enc = await encodePlan(plan);
  const dec = await decodePlan(enc);
  if (dec === null) { console.error("FAIL  share: round trip (null)"); process.exit(1); }
  if ((dec as any).dashboard.profile.businessName !== "T") { console.error("FAIL  share: round trip (name)"); process.exit(1); }
  console.log("PASS  share: round trip");
})();
