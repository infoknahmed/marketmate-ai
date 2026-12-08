// Campaign Lab data model. Versions are append-only: edits and applied fixes
// create a new version and never overwrite the previous one.

import type { Dashboard } from "@/lib/types";

export type CampaignStatus = "draft" | "active" | "completed";

export type CampaignStep = { when: string; action: string };

export type CampaignVersion = {
  version: number;
  name: string;
  goal: string;
  offer: string;
  durationDays: number;
  channels: string[];
  steps: CampaignStep[];
  successMetric: string;
  note: string;
  createdAt: string;
};

export type CampaignRecord = {
  id: string;
  status: CampaignStatus;
  versions: CampaignVersion[];
  createdAt: string;
  updatedAt: string;
};

export type CampaignDraft = Omit<CampaignVersion, "version" | "createdAt" | "note">;

function limit(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function finiteNonNegative(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "campaign"
  );
}

function hash(value: string): string {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) {
    h = (h * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

export function normalizeStatus(value: unknown): CampaignStatus {
  return value === "active" || value === "completed" ? value : "draft";
}

export function emptyDraft(name = "New campaign"): CampaignDraft {
  return {
    name: limit(name, 120),
    goal: "",
    offer: "",
    durationDays: 14,
    channels: [],
    steps: [],
    successMetric: "",
  };
}

export function draftFromSuggestion(
  suggestion: Dashboard["campaigns"][number]
): CampaignDraft {
  const steps = Array.isArray(suggestion?.steps)
    ? suggestion.steps
        .map((s) => ({
          when: limit(s?.when, 60),
          action: limit(s?.action, 400),
        }))
        .filter((s) => s.action.length > 0)
        .slice(0, 12)
    : [];

  return {
    name: limit(suggestion?.name, 120) || "Untitled campaign",
    goal: limit(suggestion?.goal, 400),
    offer: limit(suggestion?.offer, 400),
    durationDays: Math.max(1, Math.round(finiteNonNegative(suggestion?.durationDays, 14))) || 14,
    channels: Array.isArray(suggestion?.channels)
      ? suggestion.channels
          .filter((c): c is string => typeof c === "string" && !!c.trim())
          .map((c) => c.trim().slice(0, 40))
          .slice(0, 8)
      : [],
    steps,
    successMetric: limit(suggestion?.successMetric, 400),
  };
}

export function createCampaign(
  draft: CampaignDraft,
  now: string = new Date().toISOString()
): CampaignRecord {
  const id = `c-${slug(draft.name)}-${hash(`${draft.name}|${now}`)}`;
  return {
    id,
    status: "draft",
    versions: [
      {
        ...draft,
        version: 1,
        note: "Saved from a suggested campaign.",
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function latestVersion(record: CampaignRecord): CampaignVersion | null {
  if (!Array.isArray(record.versions) || record.versions.length === 0) return null;
  return record.versions[record.versions.length - 1];
}

/** Appends a new version. The previous version stays untouched. */
export function addVersion(
  record: CampaignRecord,
  patch: Partial<CampaignDraft>,
  note: string,
  now: string = new Date().toISOString()
): CampaignRecord {
  const previous = latestVersion(record);
  if (!previous) return record;
  const nextNumber = Math.max(...record.versions.map((v) => v.version), 0) + 1;
  const version: CampaignVersion = {
    version: nextNumber,
    name: limit(patch.name ?? previous.name, 120) || previous.name,
    goal: limit(patch.goal ?? previous.goal, 400),
    offer: limit(patch.offer ?? previous.offer, 400),
    durationDays:
      Math.max(1, Math.round(finiteNonNegative(patch.durationDays ?? previous.durationDays, 14))) ||
      14,
    channels: (patch.channels ?? previous.channels)
      .filter((c) => typeof c === "string" && !!c.trim())
      .map((c) => c.trim().slice(0, 40))
      .slice(0, 8),
    steps: (patch.steps ?? previous.steps)
      .map((s) => ({ when: limit(s?.when, 60), action: limit(s?.action, 400) }))
      .filter((s) => s.action.length > 0)
      .slice(0, 12),
    successMetric: limit(patch.successMetric ?? previous.successMetric, 400),
    note: limit(note, 400) || "Edited.",
    createdAt: now,
  };
  return {
    ...record,
    versions: [...record.versions, version],
    updatedAt: now,
  };
}

export function setCampaignStatus(
  record: CampaignRecord,
  status: CampaignStatus,
  now: string = new Date().toISOString()
): CampaignRecord {
  return { ...record, status: normalizeStatus(status), updatedAt: now };
}

export type AppliedFix = {
  title: string;
  action: string;
  evidence: string;
};

/**
 * "Apply fix" records the evidence and the single action as a new version of
 * the campaign. Old versions remain in the history.
 */
export function applyFix(
  record: CampaignRecord,
  fix: AppliedFix,
  now: string = new Date().toISOString()
): CampaignRecord {
  const previous = latestVersion(record);
  if (!previous) return record;
  const step: CampaignStep = {
    when: "Next run",
    action: limit(fix.action, 300) || "Apply the recommended fix.",
  };
  const note = limit(
    `${fix.title}: ${fix.action} Evidence: ${fix.evidence}`,
    400
  );
  return addVersion(
    record,
    {
      steps: [...previous.steps, step].slice(-12),
      successMetric:
        previous.successMetric || "Compare this version's results with the previous version.",
    },
    note,
    now
  );
}
