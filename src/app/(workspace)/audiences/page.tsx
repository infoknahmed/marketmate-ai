"use client";

import Link from "next/link";
import { SAMPLE_INPUT } from "@/lib/sample";
import { seedDemoWorkspace, useWorkspace } from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  PageHeader,
  Panel,
  SampleBadge,
} from "@/components/workspace/ui";

const TYPE_STYLE: Record<string, string> = {
  primary: "bg-primary/15 text-primary",
  secondary: "bg-chart-4/15 text-chart-4",
  growth: "bg-chart-5/15 text-chart-5",
};

export default function AudiencesPage() {
  const workspace = useWorkspace();
  const audiences = workspace.dashboard?.audiences ?? [];
  const captions = workspace.dashboard?.captions ?? [];
  const isSample = workspace.input.trim() === SAMPLE_INPUT.trim() && workspace.dashboard !== null;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Audiences"
        title="Who the message is for"
        description="Customer groups with their needs, channels, a message and the offer that fits. No audience sizes are invented."
        actions={
          <Link
            href="/content"
            className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Write the message
          </Link>
        }
      />

      {isSample ? <SampleBadge label="Sample plan" /> : null}

      {audiences.length === 0 ? (
        <EmptyState
          title="No audience groups yet"
          description="Generate a plan from the landing page or the profile, or load the sample workspace to see three customer groups with real evidence from the description."
        >
          <Button type="button" onClick={seedDemoWorkspace} className="h-10 rounded-full px-5 text-sm font-bold">
            Load sample workspace
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium hover:border-primary hover:text-primary"
          >
            Build a plan
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {audiences.map((audience, index) => {
            const caption = captions.find(
              (c) =>
                c.audience.trim().toLowerCase() === audience.name.trim().toLowerCase()
            );
            const message = caption?.text ?? audience.bestOffer;
            return (
              <Panel key={`${audience.name}-${index}`} className="flex flex-col gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl uppercase tracking-tight text-foreground">
                      {audience.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
                        TYPE_STYLE[audience.type] ?? TYPE_STYLE.primary
                      }`}
                    >
                      {audience.type}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {audience.description}
                  </p>
                </div>

                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Needs
                    </dt>
                    <dd className="mt-1 leading-relaxed text-foreground">{audience.motivation}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Channels
                    </dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {audience.platforms.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        audience.platforms.map((platform) => (
                          <span
                            key={platform}
                            className="rounded-full border border-border px-2 py-0.5 text-xs text-foreground"
                          >
                            {platform}
                          </span>
                        ))
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Message{caption ? "" : " (offer-led fallback)"}
                    </dt>
                    <dd className="mt-1 rounded-xl border border-border/70 bg-background/40 p-3 leading-relaxed text-foreground">
                      {message || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Offer
                    </dt>
                    <dd className="mt-1 leading-relaxed text-primary">{audience.bestOffer || "—"}</dd>
                  </div>
                </dl>

                <div className="mt-auto border-t border-border/70 pt-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Evidence from the brief
                  </p>
                  <p className="mt-1 text-xs italic leading-relaxed text-muted-foreground">
                    “{audience.evidence}”
                  </p>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Panel className="text-sm leading-relaxed text-muted-foreground">
        <p>
          These groups come from the written brief, not from inferred market data. There are no
          audience sizes here because the brief does not contain them; add real counts only when
          you have a source.
        </p>
      </Panel>
    </div>
  );
}
