"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dashboard } from "@/lib/types";
import {
  addVersion,
  createCampaign,
  draftFromSuggestion,
  emptyDraft,
  latestVersion,
  setCampaignStatus,
  type CampaignDraft,
  type CampaignRecord,
  type CampaignStatus,
} from "@/lib/campaigns";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  seedDemoWorkspace,
  useWorkspace,
  writeWorkspace,
} from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
} from "@/components/workspace/ui";

const STATUSES: { value: CampaignStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

const inputClass =
  "h-10 rounded-xl border-border bg-background/60 text-foreground placeholder:text-muted-foreground/70";

type FormState = {
  name: string;
  goal: string;
  offer: string;
  durationDays: string;
  channels: string;
  successMetric: string;
  stepsText: string;
  note: string;
};

function toForm(record: CampaignRecord | null): FormState {
  const version = record ? latestVersion(record) : null;
  return {
    name: version?.name ?? "",
    goal: version?.goal ?? "",
    offer: version?.offer ?? "",
    durationDays: String(version?.durationDays ?? 14),
    channels: (version?.channels ?? []).join(", "),
    successMetric: version?.successMetric ?? "",
    stepsText: (version?.steps ?? [])
      .map((step) => (step.when ? `${step.when} | ${step.action}` : step.action))
      .join("\n"),
    note: "",
  };
}

function parseSteps(text: string): { when: string; action: string }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((line) => {
      const at = line.indexOf("|");
      if (at === -1) return { when: "", action: line.slice(0, 400) };
      return { when: line.slice(0, at).trim().slice(0, 60), action: line.slice(at + 1).trim().slice(0, 400) };
    })
    .filter((step) => step.action.length > 0);
}

export default function CampaignsPage() {
  const workspace = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const campaigns = workspace.campaigns;
  const selected = campaigns.find((c) => c.id === selectedId) ?? campaigns[0] ?? null;
  const isSample = workspace.dashboard !== null && workspace.input.trim() === SAMPLE_INPUT.trim();
  const suggestions = workspace.dashboard?.campaigns ?? [];

  function saveSuggestion(suggestion: Dashboard["campaigns"][number]) {
    const record = createCampaign(draftFromSuggestion(suggestion));
    writeWorkspace((current) => ({ ...current, campaigns: [...current.campaigns, record] }));
    setSelectedId(record.id);
  }

  function addBlank() {
    const record = createCampaign(emptyDraft("Untitled campaign"));
    writeWorkspace((current) => ({ ...current, campaigns: [...current.campaigns, record] }));
    setSelectedId(record.id);
  }

  function saveVersion(record: CampaignRecord, patch: Partial<CampaignDraft>, note: string) {
    const updated = addVersion(record, patch, note || "Edited campaign details.");
    writeWorkspace((current) => ({
      ...current,
      campaigns: current.campaigns.map((c) => (c.id === record.id ? updated : c)),
    }));
  }

  function changeStatus(record: CampaignRecord, status: CampaignStatus) {
    const updated = setCampaignStatus(record, status);
    writeWorkspace((current) => ({
      ...current,
      campaigns: current.campaigns.map((c) => (c.id === record.id ? updated : c)),
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Campaign Lab"
        title="Campaigns with a paper trail"
        description="Save a suggested campaign, edit it, move it through Draft, Active and Completed, and keep every previous version."
        actions={
          <>
            <Button
              type="button"
              onClick={addBlank}
              className="h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              New campaign
            </Button>
            <Link
              href="/analytics"
              className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              View results
            </Link>
          </>
        }
      />

      {suggestions.length > 0 ? (
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Suggested campaigns
            </h2>
            {isSample ? <SampleBadge label="Sample plan" /> : null}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {suggestions.map((suggestion) => {
              const saved = campaigns.some(
                (c) => c.versions[0]?.name === suggestion.name
              );
              return (
                <article
                  key={`${suggestion.name}-${suggestion.goal}`}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/40 p-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-semibold text-foreground">{suggestion.name}</h3>
                    <p className="text-sm text-muted-foreground">{suggestion.goal}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {suggestion.durationDays} days · {suggestion.channels.join(", ") || "No channels"}
                  </p>
                  <p className="text-sm text-foreground">{suggestion.offer}</p>
                  <Button
                    type="button"
                    variant={saved ? "outline" : "default"}
                    disabled={saved}
                    onClick={() => saveSuggestion(suggestion)}
                    className="h-9 w-fit rounded-full px-4 text-sm font-semibold"
                  >
                    {saved ? "Saved to Campaign Lab" : "Save to Campaign Lab"}
                  </Button>
                </article>
              );
            })}
          </div>
        </Panel>
      ) : null}

      {campaigns.length === 0 ? (
        <EmptyState
          title="No saved campaigns yet"
          description="Save one of the suggestions above, start a blank campaign, or load the sample workspace to see version history and an applied fix."
        >
          <Button
            type="button"
            onClick={seedDemoWorkspace}
            className="h-10 rounded-full px-5 text-sm font-bold"
          >
            Load sample workspace
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium hover:border-primary hover:text-primary"
          >
            Build a plan first
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <Panel className="h-fit space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Saved campaigns
            </h2>
            <ul className="space-y-2">
              {campaigns.map((record) => {
                const latest = latestVersion(record);
                const active = selected?.id === record.id;
                return (
                  <li key={record.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(record.id)}
                      aria-pressed={active}
                      className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active
                          ? "border-primary bg-primary/10"
                          : "border-border/70 bg-background/40 hover:border-primary/50"
                      }`}
                    >
                      <span className="block text-sm font-semibold text-foreground">
                        {latest?.name ?? "Untitled campaign"}
                      </span>
                      <span className="mt-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        {record.status} · v{latest?.version ?? 1}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          {selected ? (
            <CampaignEditor
              key={`${selected.id}-${latestVersion(selected)?.version ?? 0}`}
              record={selected}
              onSave={(patch, note) => saveVersion(selected, patch, note)}
              onStatus={(status) => changeStatus(selected, status)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function CampaignEditor({
  record,
  onSave,
  onStatus,
}: {
  record: CampaignRecord;
  onSave: (patch: Partial<CampaignDraft>, note: string) => void;
  onStatus: (status: CampaignStatus) => void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(record));
  const [error, setError] = useState("");
  const latest = latestVersion(record);
  const saved = latest;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const duration = Number(form.durationDays);
    if (!form.name.trim()) {
      setError("Give the campaign a name.");
      return;
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 365) {
      setError("Duration must be between 1 and 365 days.");
      return;
    }
    setError("");
    onSave(
      {
        name: form.name,
        goal: form.goal,
        offer: form.offer,
        durationDays: duration,
        channels: form.channels
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        successMetric: form.successMetric,
        steps: parseSteps(form.stepsText),
      },
      form.note.trim() || "Edited campaign details."
    );
  }

  if (!saved) {
    return <Notice tone="error">This campaign has no versions.</Notice>;
  }

  return (
    <div className="space-y-5">
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl uppercase tracking-tight text-foreground">
              {saved.name}
            </h2>
            <p className="text-xs text-muted-foreground">
              Version {saved.version} · saved {new Date(saved.createdAt).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Campaign status">
            {STATUSES.map((status) => (
              <button
                key={status.value}
                type="button"
                aria-pressed={record.status === status.value}
                onClick={() => onStatus(status.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  record.status === status.value
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="campaign-name">
              <Input
                id="campaign-name"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                maxLength={120}
                className={inputClass}
              />
            </Field>
            <Field label="Duration (days)" htmlFor="campaign-duration">
              <Input
                id="campaign-duration"
                type="number"
                min={1}
                max={365}
                value={form.durationDays}
                onChange={(e) => update("durationDays", e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Goal" htmlFor="campaign-goal">
            <Textarea
              id="campaign-goal"
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
              maxLength={400}
              rows={2}
              className="rounded-xl border-border bg-background/60"
            />
          </Field>

          <Field label="Offer" htmlFor="campaign-offer">
            <Textarea
              id="campaign-offer"
              value={form.offer}
              onChange={(e) => update("offer", e.target.value)}
              maxLength={400}
              rows={2}
              className="rounded-xl border-border bg-background/60"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Channels"
              htmlFor="campaign-channels"
              hint="Comma separated, up to 8."
            >
              <Input
                id="campaign-channels"
                value={form.channels}
                onChange={(e) => update("channels", e.target.value)}
                maxLength={400}
                className={inputClass}
              />
            </Field>
            <Field label="Success metric" htmlFor="campaign-metric">
              <Input
                id="campaign-metric"
                value={form.successMetric}
                onChange={(e) => update("successMetric", e.target.value)}
                maxLength={400}
                className={inputClass}
              />
            </Field>
          </div>

          <Field
            label="Steps"
            htmlFor="campaign-steps"
            hint="One per line, as “Day 1 | what happens”. A line without a day is still saved."
          >
            <Textarea
              id="campaign-steps"
              value={form.stepsText}
              onChange={(e) => update("stepsText", e.target.value)}
              rows={5}
              className="rounded-xl border-border bg-background/60 font-mono text-xs"
            />
          </Field>

          <Field
            label="Change note"
            htmlFor="campaign-note"
            hint="Shown in version history. Saving always creates a new version."
          >
            <Input
              id="campaign-note"
              value={form.note}
              onChange={(e) => update("note", e.target.value)}
              maxLength={200}
              placeholder="e.g. Narrowed the offer to students"
              className={inputClass}
            />
          </Field>

          {error ? <Notice tone="error">{error}</Notice> : null}

          <Button
            type="submit"
            className="h-10 rounded-full px-5 text-sm font-bold text-primary-foreground"
          >
            Save as version {saved.version + 1}
          </Button>
        </form>
      </Panel>

      <Panel className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Version history
        </h3>
        <ol className="space-y-2">
          {[...record.versions].reverse().map((version) => (
            <li key={version.version}>
              <details className="rounded-2xl border border-border/70 bg-background/40 p-3">
                <summary className="cursor-pointer list-none text-sm font-medium text-foreground marker:hidden">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      v{version.version}
                    </span>
                    <span>{version.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(version.createdAt).toLocaleString("en-IN")}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {version.note || "No note"}
                  </span>
                </summary>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Goal</dt>
                    <dd className="text-foreground">{version.goal || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Offer</dt>
                    <dd className="text-foreground">{version.offer || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Channels</dt>
                    <dd className="text-foreground">{version.channels.join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Metric</dt>
                    <dd className="text-foreground">{version.successMetric || "—"}</dd>
                  </div>
                </dl>
                {version.steps.length > 0 ? (
                  <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {version.steps.map((step, index) => (
                      <li key={`${version.version}-${index}`}>
                        {step.when ? <span className="font-semibold text-foreground">{step.when}: </span> : null}
                        {step.action}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </details>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
