// Closed-loop tests. Run with: npx tsx scripts/test-closed-loop.ts
import {
  EMPTY_TOTALS,
  MIN_CLICKS,
  MIN_IMPRESSIONS,
  aov,
  changePct,
  channelBreakdown,
  comparePeriods,
  cpo,
  ctr,
  cvr,
  diagnose,
  forecastByChannel,
  formatMetric,
  roas,
  ruleImprovements,
  totalsOf,
  type ResultRow,
} from "@/lib/analytics";
import { marginCheck, marginPct } from "@/lib/offers";
import {
  addVersion,
  applyFix,
  createCampaign,
  draftFromSuggestion,
  latestVersion,
  setCampaignStatus,
  type CampaignStatus,
} from "@/lib/campaigns";
import { parseResultsCsv, RESULTS_HEADER } from "@/lib/csv-import";
import {
  DEFAULT_PRICING_ASSUMPTIONS,
  revenueModel,
} from "@/lib/business-model";
import { profileFromDashboard, profileToBrief } from "@/lib/profile";
import { SAMPLE_KIT, kitFromDashboard, whatsappShareUrl } from "@/lib/local-kit";
import { FALLBACK } from "@/lib/fallback";
import { SAMPLE_INPUT } from "@/lib/sample";
import { SIM_FALLBACK } from "@/lib/sim-fallback";
import { SAMPLE_RESULTS } from "@/lib/demo";

let failures = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    failures += 1;
    console.error(`FAIL  ${name}`);
    console.error(`      ${(e as Error).message}`);
  }
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function assertClose(actual: number | null, expected: number, msg: string, eps = 1e-6) {
  if (actual === null) throw new Error(`${msg}: got null`);
  assert(
    Number.isFinite(actual) && Math.abs(actual - expected) <= eps,
    `${msg}: expected ${expected}, got ${actual}`
  );
}

/* ------------------------------- analytics ------------------------------ */

check("analytics: rate metrics divide by zero -> null", () => {
  assert(ctr({ clicks: 0, impressions: 0 }) === null, "ctr");
  assert(cvr({ orders: 0, clicks: 0 }) === null, "cvr");
  assert(cpo({ spend: 100, orders: 0 }) === null, "cpo");
  assert(roas({ revenue: 100, spend: 0 }) === null, "roas");
  assert(aov({ revenue: 100, orders: 0 }) === null, "aov");
  assertClose(ctr({ clicks: 10, impressions: 200 }), 5, "ctr value");
  assertClose(cvr({ orders: 2, clicks: 50 }), 4, "cvr value");
  assertClose(roas({ revenue: 300, spend: 100 }), 3, "roas value");
});

check("analytics: changePct returns null on a zero base", () => {
  assert(changePct(10, 0) === null, "zero base");
  assert(changePct(null, 5) === null, "null later");
  assertClose(changePct(150, 100), 50, "50%");
  assertClose(changePct(50, 100), -50, "-50%");
});

check("analytics: totals ignore invalid rows and NaN", () => {
  const rows = [
    { ...SAMPLE_RESULTS[0] },
    { ...SAMPLE_RESULTS[1], spend: NaN, revenue: -50 },
  ] as ResultRow[];
  const t = totalsOf(rows);
  assert(t.spend === 700, `spend ${t.spend}`);
  assert(t.revenue === 1500, `revenue ${t.revenue}`);
  assert(t.orders === 8, `orders ${t.orders}`);
});

check("analytics: forecast uses simulator channel and fallback", () => {
  const forecast = forecastByChannel(SAMPLE_RESULTS, SIM_FALLBACK);
  if (!forecast) throw new Error("forecast null");
  assert(forecast.totals.clicks > 0, "clicks > 0");
  assert(forecast.totals.orders > 0, "orders > 0");
  assert(forecast.totals.revenue > 0, "revenue > 0");
  assert(
    forecast.matched["Instagram local ads"] === "instagram",
    `instagram matched (${forecast.matched["Instagram local ads"]})`
  );
  assert(forecastByChannel(SAMPLE_RESULTS, null) === null, "no sim -> null");
});

check("analytics: diagnosis flags a metric more than 20% worse", () => {
  const actual = {
    ...EMPTY_TOTALS,
    spend: 1000,
    impressions: 1000,
    clicks: 100,
    orders: 7,
    revenue: 700,
  };
  const dx = diagnose(actual, { clicks: 100, orders: 10, revenue: 1000 });
  const orders = dx.find((d) => d.key === "orders");
  const roasMetric = dx.find((d) => d.key === "roas");
  assert(orders?.status === "worse", `orders ${orders?.status}`);
  assert(roasMetric?.status === "worse", `roas ${roasMetric?.status}`);
  const cpoMetric = dx.find((d) => d.key === "cpo");
  assert(cpoMetric?.status === "worse", `cpo ${cpoMetric?.status}`);
  assert(dx.find((d) => d.key === "ctr")?.status === "no-forecast", "ctr has no forecast");
  assert(dx.find((d) => d.key === "cvr")?.status === "worse", "cvr uses the forecast");
});

check("analytics: exactly 20% worse is still within tolerance", () => {
  const actual = { ...EMPTY_TOTALS, spend: 1000, impressions: 1000, clicks: 100, orders: 8, revenue: 800 };
  const dx = diagnose(actual, { clicks: 100, orders: 10, revenue: 1000 });
  assert(dx.find((d) => d.key === "orders")?.status === "ok", "20% is ok");
});

check("analytics: low volume says Not enough data", () => {
  const actual = {
    ...EMPTY_TOTALS,
    spend: 50,
    impressions: MIN_IMPRESSIONS - 1,
    clicks: 10,
    orders: 1,
    revenue: 100,
  };
  const dx = diagnose(actual, { clicks: 100, orders: 10, revenue: 1000 });
  const ctrMetric = dx.find((d) => d.key === "ctr");
  assert(ctrMetric?.status === "not-enough-data", `ctr ${ctrMetric?.status}`);
  assert(ctrMetric?.message.includes("Not enough data"), "message");
  for (const key of ["cvr", "cpo", "roas"] as const) {
    const d = dx.find((x) => x.key === key);
    assert(d?.status === "not-enough-data", `${key} ${d?.status}`);
  }
  const enough = diagnose(
    { ...EMPTY_TOTALS, spend: 100, impressions: 500, clicks: MIN_CLICKS, orders: 3, revenue: 300 },
    { clicks: 100, orders: 10, revenue: 1000 }
  );
  assert(enough.find((d) => d.key === "cvr")?.status === "ok", `30 clicks is enough (${enough.find((d) => d.key === "cvr")?.status})`);
});

check("analytics: zero orders shows a dash for cost per order", () => {
  const t = { ...EMPTY_TOTALS, spend: 200, impressions: 500, clicks: 40, orders: 0, revenue: 0 };
  assert(cpo(t) === null, "cpo null");
  assert(formatMetric("cpo", cpo(t)) === "—", "dash");
  const dx = diagnose(t, { clicks: 50, orders: 2, revenue: 500 });
  assert(dx.find((d) => d.key === "cpo")?.status === "not-enough-data", "no orders");
});

check("analytics: channel breakdown marks thin data", () => {
  const rows = [
    ...SAMPLE_RESULTS,
    {
      id: "thin",
      date: "2026-12-08",
      channel: "Thin channel",
      spend: 50,
      impressions: 60,
      clicks: 5,
      orders: 0,
      revenue: 0,
    },
  ];
  const forecast = forecastByChannel(rows, SIM_FALLBACK);
  const list = channelBreakdown(rows, forecast);
  const thin = list.find((c) => c.channel === "Thin channel");
  assert(thin?.hasCtr === false, "ctr insufficient");
  assert(thin?.hasConversionData === false, "cvr insufficient");
  assert(thin?.ctr !== null, "raw ctr still computable");
});

check("analytics: improvements carry evidence, hypothesis and one action", () => {
  const actual = {
    ...EMPTY_TOTALS,
    spend: 1000,
    impressions: 2000,
    clicks: 100,
    orders: 5,
    revenue: 500,
  };
  const dx = diagnose(actual, { clicks: 100, orders: 10, revenue: 1000 });
  const fixes = ruleImprovements(dx, SAMPLE_RESULTS);
  assert(fixes.length > 0, "has fixes");
  for (const fix of fixes) {
    assert(fix.evidence.length > 0, "evidence");
    assert(fix.hypothesis.length > 0, "hypothesis");
    assert(fix.action.length > 0, "action");
    assert(/may|likely/.test(fix.hypothesis), "hedged cause");
  }
  assert(ruleImprovements(diagnose(actual, null), []).length === 0, "no forecast -> no fixes");
});

check("analytics: period comparison and trend are deterministic", () => {
  const cmp = comparePeriods(SAMPLE_RESULTS);
  if (!cmp) throw new Error("comparison null");
  assert(cmp.later.spend > 0 && cmp.earlier.spend > 0, "both periods");
  assert(comparePeriods([]) === null, "empty -> null");
  assert(comparePeriods([SAMPLE_RESULTS[0]]) === null, "one date -> null");
});

/* -------------------------------- offers -------------------------------- */

check("offers: required extra units = d / (m - d)", () => {
  const r = marginCheck(100, 40, 20);
  assert(r.ok, "ok");
  assertClose(r.grossMargin, 0.6, "m");
  assertClose(r.discount, 0.2, "d");
  assertClose(r.requiredExtraSales, 0.5, "extra sales");
  assert(!r.breakEven, "break even false");
  assertClose(marginPct(100, 40), 60, "margin pct");
});

check("offers: zero discount needs no extra units", () => {
  const r = marginCheck(100, 40, 0);
  assert(r.ok, "ok");
  assertClose(r.requiredExtraSales, 0, "zero extra");
});

check("offers: d >= m cannot break even", () => {
  const equal = marginCheck(100, 40, 60);
  assert(equal.ok, "valid input");
  assert(equal.breakEven, "break even");
  assert(equal.requiredExtraSales === null, "no finite target");
  assert(equal.message.includes("Cannot break even"), "message");
  assert(marginCheck(100, 40, 70).breakEven, "above margin");
});

check("offers: invalid inputs are rejected", () => {
  assert(!marginCheck(0, 10, 10).ok, "zero price");
  assert(!marginCheck(100, 100, 10).ok, "cost equals price");
  assert(!marginCheck(100, -1, 10).ok, "negative cost");
  assert(!marginCheck(100, 10, -5).ok, "negative discount");
  assert(!marginCheck(100, 10, 100).ok, "100% discount");
  assert(!marginCheck(NaN, 10, 10).ok, "NaN price");
});

/* ------------------------------- campaigns ------------------------------ */

check("campaigns: save, edit and apply fix append versions", () => {
  const draft = draftFromSuggestion(FALLBACK.campaigns[0]);
  const created = createCampaign(draft, "2026-01-01T00:00:00.000Z");
  assert(created.versions.length === 1, "one version");
  assert(created.status === "draft", "draft");
  const originalName = created.versions[0].name;

  const edited = addVersion(
    created,
    { name: "Afternoon Rescue v2" },
    "Sharpened the offer.",
    "2026-01-02T00:00:00.000Z"
  );
  assert(edited.versions.length === 2, "two versions");
  assert(edited.versions[0].name === originalName, "old version untouched");
  assert(latestVersion(edited)?.name === "Afternoon Rescue v2", "new version name");
  assert(latestVersion(edited)?.version === 2, "version number");

  const fixed = applyFix(
    edited,
    { title: "Fix the click-to-order step", action: "Rewrite the CTA.", evidence: "5 vs 10 orders." },
    "2026-01-03T00:00:00.000Z"
  );
  assert(fixed.versions.length === 3, "three versions");
  assert(fixed.versions[1].name === "Afternoon Rescue v2", "middle untouched");
  const latest = latestVersion(fixed);
  assert(latest?.steps.length === (edited.versions[1].steps.length + 1), "step added");
  assert(latest?.note.includes("5 vs 10 orders"), "evidence in note");
});

check("campaigns: status is draft, active or completed", () => {
  const created = createCampaign(draftFromSuggestion(FALLBACK.campaigns[0]), "2026-01-01T00:00:00.000Z");
  assert(setCampaignStatus(created, "active").status === "active", "active");
  assert(setCampaignStatus(created, "completed").status === "completed", "completed");
  const unknownStatus = "paused" as unknown as CampaignStatus;
  assert(setCampaignStatus(created, unknownStatus).status === "draft", "unknown -> draft");
});

/* --------------------------------- CSV --------------------------------- */

check("csv: valid rows import with a quoted channel", () => {
  const csv = [
    RESULTS_HEADER,
    '2026-11-17,"Instagram, local ads",700,8000,110,6,1500',
    "2026-11-18,WhatsApp,500,3000,90,2,500",
    "",
  ].join("\n");
  const result = parseResultsCsv(csv);
  assert(result.errors.length === 0, `errors: ${JSON.stringify(result.errors)}`);
  assert(result.rows.length === 2, "two rows");
  assert(result.rows[0].channel === "Instagram, local ads", "quoted comma");
  assert(result.rows[0].clicks === 110, "clicks");
});

check("csv: bad rows are rejected with line messages", () => {
  const csv = [
    RESULTS_HEADER,
    "17/11/2026,Instagram,700,8000,110,6,1500",
    "2026-11-18,WhatsApp,-500,3000,90,2,500",
    "2026-11-19,Facebook,700,100,200,6,1500",
    "2026-11-20,Print,700,8000,110,200,1500",
    "2026-11-21,Facebook,not-a-number,8000,110,6,1500",
    "2026-11-22,Facebook,700,8000,110,6,1500",
  ].join("\n");
  const result = parseResultsCsv(csv);
  assert(result.rows.length === 1, `only one valid row, got ${result.rows.length}`);
  assert(result.errors.length >= 5, `errors ${result.errors.length}`);
  assert(result.errors.some((e) => e.message.includes("YYYY-MM-DD")), "date message");
  assert(result.errors.some((e) => e.message.includes("cannot be negative")), "negative message");
  assert(result.errors.some((e) => e.message.includes("clicks cannot exceed impressions")), "click message");
  assert(result.errors.some((e) => e.message.includes("orders cannot exceed clicks")), "order message");
  assert(result.errors.some((e) => e.message.includes("must be a number")), "number message");
  assert(result.errors.every((e) => e.line > 0), "line numbers");
});

check("csv: missing columns and empty input are rejected", () => {
  const missing = parseResultsCsv("date,channel,spend\n2026-11-17,Instagram,700");
  assert(missing.rows.length === 0, "no rows");
  assert(missing.errors[0].message.includes("Missing column"), "missing column message");
  const empty = parseResultsCsv("   ");
  assert(empty.errors.length === 1 && empty.errors[0].line === 0, "empty message");
});

/* ----------------------------- business model -------------------------- */

check("business: revenue model uses Free, Pro 499 and Agency 1999", () => {
  const model = revenueModel({ proUsers: 20, agencyUsers: 3, monthlyCost: 8000 });
  assert(model.mrr === 20 * 499 + 3 * 1999, "mrr");
  assert(model.arr === model.mrr * 12, "arr");
  assert(model.monthlyProfit === model.mrr - 8000, "profit");
  assertClose(model.arpu, model.mrr / 23, "arpu");
  assert(model.marginPct !== null && model.marginPct > 0, "margin");
});

check("business: zero paying users shows dashes, not Infinity", () => {
  const model = revenueModel({ proUsers: 0, agencyUsers: 0, monthlyCost: 0 });
  assert(model.mrr === 0, "mrr");
  assert(model.arpu === null, "arpu null");
  assert(model.marginPct === null, "margin null");
});

check("business: defaults are editable assumptions", () => {
  const model = revenueModel(DEFAULT_PRICING_ASSUMPTIONS);
  assert(model.payingUsers > 0, "has paying users");
  assert(Number.isFinite(model.mrr), "finite");
});

/* ------------------------------- profile ------------------------------- */

check("profile: prefills from the free-text flow and feeds a brief", () => {
  const profile = profileFromDashboard(FALLBACK, SAMPLE_INPUT);
  assert(profile.businessName === "Brew & Bloom Café", "name");
  assert(profile.city.includes("Pune"), "city");
  assert(profile.budget === 5000, `budget ${profile.budget}`);
  assert(profile.audience.length > 0, "audience");
  assert(profile.tone.length > 0, "tone");
  const brief = profileToBrief(profile);
  assert(brief.includes("Brew & Bloom Café"), "brief name");
  assert(brief.includes("Marketing budget: 5000"), "brief budget");
  assert(brief.length <= 8000, "brief limit");
  assert(profileToBrief(profileFromDashboard(null, "A tiny bakery")).includes("tiny bakery"), "fallback description");
});

/* ----------------------------- language kit ---------------------------- */

check("kit: prepared English, Hindi and Kannada captions", () => {
  assert(SAMPLE_KIT.english.length >= 3, "english");
  assert(SAMPLE_KIT.hindi.length >= 3, "hindi");
  assert(SAMPLE_KIT.kannada.length >= 3, "kannada");
  const kit = kitFromDashboard(FALLBACK);
  assert(kit.english.length === 5, `plan captions ${kit.english.length}`);
  assert(kit.hindi.length > 0 && kit.kannada.length > 0, "translations kept");
});

check("kit: WhatsApp link encodes text and never sends", () => {
  const url = whatsappShareUrl("Hi & bye", "+91 99999-99999");
  assert(url.startsWith("https://wa.me/919999999999?text="), url);
  assert(url.includes("Hi%20%26%20bye"), "encoded");
  const noPhone = whatsappShareUrl("Hello");
  assert(noPhone.startsWith("https://wa.me/?text=Hello"), noPhone);
  assert(whatsappShareUrl("x".repeat(5000)).length < 4500, "length limited");
});

/* ------------------------------- formatting ----------------------------- */

check("formatting: nulls render as a dash", () => {
  assert(formatMetric("ctr", null) === "—", "ctr dash");
  assert(formatMetric("revenue", null) === "—", "revenue dash");
  assert(formatMetric("roas", 2) === "2.00×", "roas");
  assert(formatMetric("revenue", 1500) === "₹1,500", "money");
});

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll closed-loop tests passed.");
