#!/usr/bin/env node
// Asserts that the demo/capture safety nets, server timeout + fallback, and
// typed lib exports are present in the source. Reads files only; never runs them.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const page = read("src/app/page.tsx");
const route = read("src/app/api/analyze/route.ts");
const fallbackLib = read("src/lib/fallback.ts");
const sampleLib = read("src/lib/sample.ts");

const results = [];
function check(name, fn) {
  try {
    const detail = fn();
    results.push({ ok: true, name, detail });
  } catch (e) {
    results.push({ ok: false, name, detail: e.message });
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const between = (src, startMarker, endMarker, from = 0) => {
  const a = src.indexOf(startMarker, from);
  const b = src.indexOf(endMarker, a + startMarker.length);
  assert(a !== -1, `marker not found: ${startMarker}`);
  assert(b !== -1, `marker not found: ${endMarker}`);
  return src.slice(a, b);
};

// ---------- src/app/page.tsx ----------
check("page: ?demo=1 read via URLSearchParams and short-circuits to FALLBACK before fetch", () => {
  assert(
    /new URLSearchParams\(\s*window\.location\.search\s*\)/.test(page),
    "URLSearchParams(window.location.search) not found"
  );
  const demoStart = page.indexOf('params.has("demo")');
  const fetchStart = page.indexOf('fetch("/api/analyze"');
  assert(demoStart !== -1, 'params.has("demo") not found');
  assert(fetchStart !== -1, 'fetch("/api/analyze") not found');
  assert(demoStart < fetchStart, "demo branch must run before the network call");
  const branch = page.slice(demoStart, fetchStart);
  assert(/isSample/.test(branch), "demo branch must be gated on SAMPLE_INPUT equality");
  assert(/setData\(FALLBACK\)/.test(branch), "demo branch must set FALLBACK");
  assert(/source\s*===\s*"saved"|setSource\("saved"\)/.test(branch), "demo branch must mark source as saved");
  assert(/return/.test(branch), "demo branch must return before fetching");
  assert(!/fetch\(/.test(branch), "demo branch must not call the network");
  return "demo branch precedes fetch and returns FALLBACK";
});

check("page: catch falls back to FALLBACK only when input equals SAMPLE_INPUT, else shows error", () => {
  // Anchor after the fetch call so the clipboard helper's own catch is not matched.
  const fetchAt = page.indexOf('fetch("/api/analyze"');
  assert(fetchAt !== -1, 'fetch("/api/analyze") not found');
  const block = between(page, "} catch {", "} finally {", fetchAt);
  assert(/if\s*\(\s*isSample\s*\)/.test(block), "catch must branch on isSample");
  assert(/setData\(FALLBACK\)/.test(block), "catch must set FALLBACK in the isSample path");
  assert(/else\s*\{/.test(block) && /setError\(/.test(block), "catch must set an error message otherwise");
  assert(!/fetch\(/.test(block), "catch must not retry the network");
  return "isSample -> FALLBACK / saved; otherwise setError";
});

check("page: ?capture=1 copies live JSON to the clipboard", () => {
  const at = page.indexOf('params.has("capture")');
  assert(at !== -1, 'params.has("capture") not found');
  const window = page.slice(Math.max(0, at - 200), at + 200);
  assert(/navigator\.clipboard/.test(window), "clipboard API not used near capture check");
  assert(/JSON\.stringify\(\s*j\.data/.test(window), "capture must stringify the live data");
  assert(/j\.source\s*===\s*"live"/.test(window), "capture must be limited to live results");
  return "live JSON stringified to clipboard";
});

check("page: client-side abort timeout exists", () => {
  assert(/new AbortController\(\)/.test(page), "AbortController not found");
  assert(/setTimeout\(\s*\(\)\s*=>\s*ctrl\.abort\(\)/.test(page), "abort timer not found");
  assert(/signal:\s*ctrl\.signal/.test(page), "fetch must pass ctrl.signal");
  return "AbortController + setTimeout abort wired into fetch";
});

// ---------- src/app/api/analyze/route.ts ----------
check("route: timeout implemented with Promise.race", () => {
  assert(/Promise\.race\(\s*\[/.test(route), "Promise.race([ ... ]) not found");
  assert(/reject\(new Error\("timeout"\)\)/.test(route), "timeout rejection not found");
  return "Promise.race([call, timeout])";
});

check('route: catch returns FALLBACK with source "saved" only for SAMPLE_INPUT, else 502', () => {
  const block = between(route, "} catch (e) {", "\n}");
  assert(
    /input\.trim\(\)\s*===\s*SAMPLE_INPUT\.trim\(\)/.test(block),
    "catch must compare input to SAMPLE_INPUT"
  );
  assert(/data:\s*FALLBACK/.test(block) && /source:\s*"saved"/.test(block), 'catch must return FALLBACK with source "saved"');
  assert(/status:\s*502/.test(block), "catch must return 502 for other inputs");
  const savedAt = block.indexOf('source: "saved"');
  const errorAt = block.indexOf("status: 502");
  assert(savedAt !== -1 && errorAt !== -1 && savedAt < errorAt, "saved path must precede the 502 path");
  return "sample -> saved FALLBACK; other -> 502 friendly error";
});

check("route: response shape validated before returning", () => {
  const validDef = route.indexOf("const looksValid");
  const validUse = route.indexOf("if (!looksValid(data))");
  const liveReturn = route.indexOf('source: "live"');
  assert(validDef !== -1, "looksValid helper not found");
  assert(validUse !== -1, "looksValid not used in the request path");
  assert(liveReturn !== -1, 'live return not found');
  assert(validUse < liveReturn, "shape must be validated before the response is returned");
  return "looksValid(data) throws before NextResponse.json({ data })";
});

check("route: maxDuration exported and TIMEOUT_MS is lower", () => {
  const md = route.match(/export const maxDuration\s*=\s*(\d+)/);
  const to = route.match(/TIMEOUT_MS\s*=\s*(\d+)/);
  assert(md, "export const maxDuration not found");
  assert(to, "TIMEOUT_MS not found");
  const maxMs = Number(md[1]) * 1000;
  const timeoutMs = Number(to[1]);
  assert(timeoutMs < maxMs, `TIMEOUT_MS (${timeoutMs}) must be < maxDuration (${maxMs}ms)`);
  return `maxDuration=${md[1]}s, TIMEOUT_MS=${timeoutMs}ms`;
});

check("route: does not branch on ?demo (server fallback is the net)", () => {
  assert(!/demo/i.test(route), "server route must not implement ?demo");
  return "no demo handling on the server";
});

// ---------- src/lib ----------
check("lib: FALLBACK is typed as Dashboard", () => {
  assert(/import\s+type\s*\{\s*Dashboard\s*\}/.test(fallbackLib), "Dashboard type import missing");
  assert(/export const FALLBACK\s*:\s*Dashboard/.test(fallbackLib), "FALLBACK is not annotated as Dashboard");
  return "export const FALLBACK: Dashboard";
});

check("lib: SAMPLE_INPUT is exported", () => {
  assert(/export const SAMPLE_INPUT/.test(sampleLib), "SAMPLE_INPUT export missing");
  return "export const SAMPLE_INPUT";
});

// ---------- report ----------
const pad = (n) => n.padEnd(72, ".");
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${pad(r.name)} ${r.detail}`);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} assertions passed`);
if (failed.length) {
  console.error("\nSafety net NOT verified.");
  process.exit(1);
}
console.log("Safety net verified.");
