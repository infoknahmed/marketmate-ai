// Deterministic-engine tests. Run with: npx tsx scripts/test-simulator.ts
import {
  DEFAULT_ASSUMPTIONS,
  channelResult,
  project,
  projectRange,
  sanitize,
  scenarioAllocation,
  type SimAssumptions,
} from "../src/lib/simulator";
import { SIM_FALLBACK } from "../src/lib/sim-fallback";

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

function assertClose(actual: number, expected: number, msg: string, eps = 1e-9) {
  assert(
    Number.isFinite(actual) && Math.abs(actual - expected) <= eps,
    `${msg}: expected ${expected}, got ${actual}`
  );
}

/** Walk any structure and fail on NaN / Infinity. */
function assertNoBadNumbers(value: unknown, path = "$") {
  if (typeof value === "number") {
    assert(Number.isFinite(value), `${path} is not finite: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoBadNumbers(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) assertNoBadNumbers(v, `${path}.${k}`);
  }
}

check("(a) zero spend gives zero customers, revenue and ROI", () => {
  const r = project(SIM_FALLBACK, {});
  assertClose(r.totals.customers, 0, "customers");
  assertClose(r.totals.revenue, 0, "revenue");
  assertClose(r.totals.roiPct, 0, "roiPct");
  assertClose(r.totals.spend, 0, "spend");
  for (const c of r.perChannel) {
    assertClose(c.customers, 0, `${c.id} customers`);
    assertClose(c.revenue, 0, `${c.id} revenue`);
  }
});

check("(b) doubling spend less than doubles clicks (diminishing returns)", () => {
  const ch = SIM_FALLBACK.channels[0];
  const one = channelResult(ch, 1000, SIM_FALLBACK).clicks;
  const two = channelResult(ch, 2000, SIM_FALLBACK).clicks;
  assert(one > 0, "base clicks should be positive");
  assert(two < one * 2, `expected ${two} < ${one * 2}`);
  assert(two > one, `expected ${two} > ${one}`);
});

check("(c) revenue never decreases as spend increases", () => {
  for (const ch of SIM_FALLBACK.channels) {
    let prev = -1;
    for (let spend = 0; spend <= 20000; spend += 250) {
      const rev = channelResult(ch, spend, SIM_FALLBACK).revenue;
      assert(rev >= prev, `${ch.id}: revenue dropped at spend ${spend} (${prev} -> ${rev})`);
      prev = rev;
    }
  }
  // Total revenue is monotonic when every channel scales up together.
  let prevTotal = -1;
  for (let spend = 0; spend <= 30000; spend += 500) {
    const a = SIM_FALLBACK.channels.reduce(
      (acc, ch) => ({ ...acc, [ch.id]: spend / SIM_FALLBACK.channels.length }),
      {} as Record<string, number>
    );
    const total = project(SIM_FALLBACK, a).totals.revenue;
    assert(total >= prevTotal, `total revenue dropped at spend ${spend}`);
    prevTotal = total;
  }
});

check("(d) sanitize() of garbage returns a valid model with no NaN", () => {
  const garbage: unknown[] = [
    null,
    undefined,
    {},
    "garbage",
    NaN,
    42,
    [],
    { business: null, channels: null, risks: "nope", summary: 5 },
    { channels: [] },
    {
      business: { currency: 7, avgOrderValue: { value: null }, monthlyBudget: { value: NaN } },
      channels: [{ name: "", costPerClick: NaN }, { name: "A", costPerClick: -5, conversionRatePct: 900 }, "x", null],
      risks: [1, "ok", null],
      summary: "",
    },
    {
      business: { avgOrderValue: { value: Infinity }, monthlyBudget: "lots" },
      channels: Array.from({ length: 9 }, (_, i) => ({
        id: "same",
        name: `Channel ${i}`,
        costPerClick: 5,
        conversionRatePct: 3,
        saturationSpend: 1000,
        suggestedSpend: 100,
      })),
    },
  ];

  for (const g of garbage) {
    const s = sanitize(g);
    assert(s && typeof s === "object", "sanitize must return an object");
    assert(typeof s.business.currency === "string" && s.business.currency.length > 0, "currency");
    assert(s.channels.length >= 1 && s.channels.length <= 5, "1 to 5 channels");
    assert(Array.isArray(s.risks) && s.risks.every((r) => typeof r === "string"), "risks strings");
    assert(typeof s.summary === "string" && s.summary.length > 0, "summary string");
    assert(typeof s.business.avgOrderValue.value === "number", "aov number");
    assert(typeof s.business.monthlyBudget.value === "number", "budget number");
    assert(typeof s.business.visitsPerCustomer.value === "number", "visits number");
    assert(typeof s.business.grossMarginPct.value === "number", "margin number");
    for (const ch of s.channels) {
      assert(ch.costPerClick >= 0.01, `costPerClick clamped (${ch.costPerClick})`);
      assert(ch.conversionRatePct >= 0.1 && ch.conversionRatePct <= 30, "conversion clamped");
      assert(ch.saturationSpend >= 100, "saturation clamped");
      assert(ch.suggestedSpend >= 0, "suggestedSpend non-negative");
    }
    assertNoBadNumbers(s);
  }

  // Default channels are used when nothing usable is supplied.
  const empty = sanitize({ channels: [] });
  assert(
    empty.channels.length === DEFAULT_ASSUMPTIONS.channels.length,
    "empty channels should fall back to defaults"
  );
});

check("(e) sample model projections are finite", () => {
  const alloc = scenarioAllocation(SIM_FALLBACK, 1);
  const r = project(SIM_FALLBACK, alloc);
  assertNoBadNumbers(r);
  assert(r.totals.spend > 0, "spend should be positive");
  assert(r.totals.customers > 0, "customers should be positive");
  assert(r.totals.revenue > 0, "revenue should be positive");
  assert(Number.isFinite(r.totals.roiPct), "roiPct finite");
});

check("(f) projectRange is ordered low <= mid <= high", () => {
  const alloc = scenarioAllocation(SIM_FALLBACK, 1);
  const range = projectRange(SIM_FALLBACK, alloc);
  assertNoBadNumbers(range);
  assert(range.low.totals.revenue <= range.mid.totals.revenue, "low <= mid revenue");
  assert(range.mid.totals.revenue <= range.high.totals.revenue, "mid <= high revenue");
  assert(range.low.totals.customers <= range.mid.totals.customers, "low <= mid customers");
  assert(range.mid.totals.customers <= range.high.totals.customers, "mid <= high customers");
});

check("(bonus) zero-cost and zero-saturation inputs do not divide by zero", () => {
  const broken: SimAssumptions = {
    ...DEFAULT_ASSUMPTIONS,
    channels: [
      {
        ...DEFAULT_ASSUMPTIONS.channels[0],
        costPerClick: 0,
        saturationSpend: 0,
        conversionRatePct: 0,
      },
    ],
  };
  const r = project(broken, { social: 1000 });
  assertNoBadNumbers(r);
});

if (failures) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll simulator tests passed.");
