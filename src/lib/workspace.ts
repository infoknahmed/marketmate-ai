// One typed persistence module for the closed loop. localStorage today; a
// database can replace the read/write functions without touching the UI.

import { useSyncExternalStore } from "react";
import type { Dashboard } from "@/lib/types";
import { FALLBACK } from "@/lib/fallback";
import { SAMPLE_INPUT } from "@/lib/sample";
import { SIM_FALLBACK } from "@/lib/sim-fallback";
import { sanitize, type SimAssumptions } from "@/lib/simulator";
import {
  EMPTY_PROFILE,
  profileFromDashboard,
  toNonNegative,
  type BusinessProfile,
  type Product,
} from "@/lib/profile";
import {
  addVersion,
  createCampaign,
  draftFromSuggestion,
  latestVersion,
  normalizeStatus,
  setCampaignStatus,
  type CampaignRecord,
  type CampaignStep,
  type CampaignVersion,
} from "@/lib/campaigns";
import type { ResultRow } from "@/lib/analytics";
import { SAMPLE_RESULTS } from "@/lib/demo";
import { SAMPLE_KIT, type LanguageKit } from "@/lib/local-kit";

export type Workspace = {
  v: 1;
  input: string;
  dashboard: Dashboard | null;
  profile: BusinessProfile;
  sim: SimAssumptions | null;
  results: ResultRow[];
  campaigns: CampaignRecord[];
  kit: LanguageKit | null;
  updatedAt: string;
};

const KEY = "marketmate.closed-loop.v1";

export const EMPTY_WORKSPACE: Workspace = {
  v: 1,
  input: "",
  dashboard: null,
  profile: EMPTY_PROFILE,
  sim: null,
  results: [],
  campaigns: [],
  kit: null,
  updatedAt: "",
};

let cache: Workspace | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function number(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizeProduct(raw: unknown): Product | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const name = text(o.name, 80).trim();
  if (!name) return null;
  return { name, price: number(o.price), unitCost: number(o.unitCost) };
}

function normalizeProfile(raw: unknown): BusinessProfile {
  if (!raw || typeof raw !== "object") return { ...EMPTY_PROFILE };
  const o = raw as Record<string, unknown>;
  const products = Array.isArray(o.products)
    ? o.products.map(normalizeProduct).filter((p): p is Product => p !== null).slice(0, 8)
    : [];
  return {
    businessName: text(o.businessName, 120),
    category: text(o.category, 120),
    city: text(o.city, 120),
    products,
    audience: text(o.audience, 400),
    budget: toNonNegative(o.budget),
    goal: text(o.goal, 300),
    tone: text(o.tone, 300),
    description: text(o.description, 8000),
  };
}

function isDashboard(raw: unknown): raw is Dashboard {
  if (!raw || typeof raw !== "object") return false;
  const o = raw as Record<string, unknown>;
  return (
    !!o.profile &&
    typeof o.profile === "object" &&
    Array.isArray(o.audiences) &&
    Array.isArray(o.captions) &&
    Array.isArray(o.campaigns) &&
    Array.isArray(o.offers) &&
    Array.isArray(o.improvements) &&
    !!o.analytics &&
    typeof o.analytics === "object"
  );
}

function normalizeResult(raw: unknown): ResultRow | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const date = text(o.date, 10);
  const channel = text(o.channel, 60).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !channel) return null;
  return {
    id: text(o.id, 80) || `stored-${date}-${channel}`,
    date,
    channel,
    spend: number(o.spend),
    impressions: Math.floor(number(o.impressions)),
    clicks: Math.floor(number(o.clicks)),
    orders: Math.floor(number(o.orders)),
    revenue: number(o.revenue),
  };
}

function normalizeStep(raw: unknown): CampaignStep | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const action = text(o.action, 400).trim();
  if (!action) return null;
  return { when: text(o.when, 60), action };
}

function normalizeVersion(raw: unknown): CampaignVersion | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const version = Math.floor(number(o.version));
  if (version < 1) return null;
  return {
    version,
    name: text(o.name, 120) || "Untitled campaign",
    goal: text(o.goal, 400),
    offer: text(o.offer, 400),
    durationDays: Math.max(1, Math.floor(number(o.durationDays)) || 14),
    channels: Array.isArray(o.channels)
      ? o.channels.filter((c): c is string => typeof c === "string").map((c) => c.slice(0, 40)).slice(0, 8)
      : [],
    steps: Array.isArray(o.steps)
      ? o.steps.map(normalizeStep).filter((s): s is CampaignStep => s !== null).slice(0, 12)
      : [],
    successMetric: text(o.successMetric, 400),
    note: text(o.note, 400),
    createdAt: text(o.createdAt, 40),
  };
}

function normalizeCampaign(raw: unknown): CampaignRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const versions = Array.isArray(o.versions)
    ? o.versions
        .map(normalizeVersion)
        .filter((v): v is CampaignVersion => v !== null)
        .sort((a, b) => a.version - b.version)
    : [];
  if (versions.length === 0) return null;
  const id = text(o.id, 80).trim();
  if (!id) return null;
  return {
    id,
    status: normalizeStatus(o.status),
    versions,
    createdAt: text(o.createdAt, 40),
    updatedAt: text(o.updatedAt, 40),
  };
}

function normalizeKit(raw: unknown): LanguageKit | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const list = (value: unknown): string[] =>
    Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string" && !!v.trim()).map((v) => v.slice(0, 2200)).slice(0, 8)
      : [];
  const kit = { english: list(o.english), hindi: list(o.hindi), kannada: list(o.kannada) };
  if (!kit.english.length && !kit.hindi.length && !kit.kannada.length) return null;
  return kit;
}

export function normalizeWorkspace(raw: unknown): Workspace {
  if (!raw || typeof raw !== "object") return { ...EMPTY_WORKSPACE };
  const o = raw as Record<string, unknown>;
  let sim: SimAssumptions | null = null;
  if (o.sim && typeof o.sim === "object") {
    try {
      sim = sanitize(o.sim);
    } catch {
      sim = null;
    }
  }
  return {
    v: 1,
    input: text(o.input, 8000),
    dashboard: isDashboard(o.dashboard) ? o.dashboard : null,
    profile: normalizeProfile(o.profile),
    sim,
    results: Array.isArray(o.results)
      ? o.results.map(normalizeResult).filter((r): r is ResultRow => r !== null).slice(0, 2000)
      : [],
    campaigns: Array.isArray(o.campaigns)
      ? o.campaigns.map(normalizeCampaign).filter((c): c is CampaignRecord => c !== null).slice(0, 50)
      : [],
    kit: normalizeKit(o.kit),
    updatedAt: text(o.updatedAt, 40),
  };
}

export function getWorkspace(): Workspace {
  if (!isBrowser()) return EMPTY_WORKSPACE;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? normalizeWorkspace(JSON.parse(raw)) : EMPTY_WORKSPACE;
  } catch {
    cache = EMPTY_WORKSPACE;
  }
  return cache;
}

function persist(next: Workspace): Workspace {
  cache = { ...next, v: 1, updatedAt: new Date().toISOString() };
  if (isBrowser()) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      // Storage full or blocked: the in-memory copy still works for this tab.
    }
  }
  emit();
  return cache;
}

export function writeWorkspace(updater: (current: Workspace) => Workspace): Workspace {
  return persist(updater(getWorkspace()));
}

export function replaceWorkspace(next: Workspace): Workspace {
  return persist(normalizeWorkspace(next));
}

export function clearWorkspace(): Workspace {
  if (isBrowser()) {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  }
  cache = EMPTY_WORKSPACE;
  emit();
  return cache;
}

export function subscribeWorkspace(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWorkspace(): Workspace {
  return useSyncExternalStore(subscribeWorkspace, getWorkspace, () => EMPTY_WORKSPACE);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) {
      cache = null;
      emit();
    }
  });
}

export function demoWorkspace(): Workspace {
  const now = new Date().toISOString();
  const dashboard = FALLBACK;
  const first = createCampaign(draftFromSuggestion(dashboard.campaigns[0]), now);
  const withHistory = addVersion(
    first,
    {},
    "Added a WhatsApp reminder step before the final weekend.",
    now
  );
  const second = createCampaign(draftFromSuggestion(dashboard.campaigns[1]), now);
  return {
    v: 1,
    input: SAMPLE_INPUT,
    dashboard,
    profile: profileFromDashboard(dashboard, SAMPLE_INPUT),
    sim: SIM_FALLBACK,
    results: SAMPLE_RESULTS,
    campaigns: [
      setCampaignStatus(withHistory, "active", now),
      setCampaignStatus(second, "draft", now),
    ],
    kit: SAMPLE_KIT,
    updatedAt: now,
  };
}

export function seedDemoWorkspace(): Workspace {
  return persist(demoWorkspace());
}

/** Seeds demo data only when the workspace is genuinely empty. */
export function seedDemoIfEmpty(): Workspace {
  const current = getWorkspace();
  const empty =
    !current.dashboard &&
    current.results.length === 0 &&
    current.campaigns.length === 0 &&
    !current.profile.businessName;
  return empty ? seedDemoWorkspace() : current;
}

export function currentCampaignVersion(record: CampaignRecord): CampaignVersion | null {
  return latestVersion(record);
}
