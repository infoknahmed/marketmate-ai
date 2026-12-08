"use client";

import Link from "next/link";
import { useState } from "react";
import {
  COMPARISON,
  DEFAULT_PRICING_ASSUMPTIONS,
  PRICING,
  revenueModel,
  type PricingAssumptions,
} from "@/lib/business-model";
import { formatMoney } from "@/lib/analytics";
import { useWorkspace } from "@/lib/workspace";
import { Input } from "@/components/ui/input";
import {
  Field,
  Notice,
  PageHeader,
  Panel,
} from "@/components/workspace/ui";

const BENEFITS = [
  {
    title: "One brief, a full plan",
    body: "Profile, audiences, captions, campaigns and offers come from the description you already wrote.",
  },
  {
    title: "Maths you can audit",
    body: "CTR, conversion, cost per order, ROAS, forecasts and margin checks are plain TypeScript functions.",
  },
  {
    title: "Results that become a fix",
    body: "Import results, see what is more than 20% worse than forecast, and apply one fix as a new campaign version.",
  },
  {
    title: "A version history",
    body: "Edits and applied fixes append a version. The old campaign is never overwritten.",
  },
  {
    title: "Local-language captions",
    body: "English, Hindi and Kannada captions are editable, copyable and shareable as a WhatsApp draft.",
  },
  {
    title: "Demo that needs no key",
    body: "The sample workspace runs every route offline, with sample data clearly labelled.",
  },
];

const EXPANSION = [
  {
    phase: "Now",
    title: "A single-owner workspace",
    items: [
      "Seven connected routes from profile to improvement",
      "Browser storage that a database can replace",
      "CSV results import with row-level validation",
    ],
  },
  {
    phase: "Next",
    title: "Accounts and collaboration",
    items: [
      "Server-side workspaces and sign-in",
      "Team seats and review before publishing",
      "Scheduled posts through an approved integration",
    ],
  },
  {
    phase: "Later",
    title: "Agency operations",
    items: [
      "Multiple businesses per account",
      "Client-ready reports from the same results",
      "Reviewed Hindi and Kannada copy workflows",
    ],
  },
];

export default function BusinessPage() {
  const workspace = useWorkspace();
  const [assumptions, setAssumptions] = useState<PricingAssumptions>(
    DEFAULT_PRICING_ASSUMPTIONS
  );
  const model = revenueModel(assumptions);
  const audiences = workspace.dashboard?.audiences ?? [];
  const targetAudience =
    workspace.profile.audience ||
    audiences.map((a) => a.name).join(", ") ||
    "";

  function update(key: keyof PricingAssumptions, value: number) {
    setAssumptions((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Business"
        title="Who pays, and why"
        description="The proposed pricing, an editable revenue model, the customers this is built for and a fair comparison with the tools people use today."
      />

      <section className="grid gap-3 md:grid-cols-3">
        {PRICING.map((plan) => (
          <Panel
            key={plan.key}
            className={plan.key === "pro" ? "border-primary/60 bg-primary/5" : ""}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl uppercase tracking-tight text-foreground">
                {plan.name}
              </h2>
              {plan.key === "pro" ? (
                <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary-foreground">
                  Proposed
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
              {plan.price === 0 ? "₹0" : formatMoney(plan.price)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {plan.period}
              </span>
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{plan.summary}</p>
          </Panel>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Revenue calculator
            </h2>
            <span className="rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Editable assumptions
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="Pro paying users"
              htmlFor="biz-pro"
              hint="₹499 each per month."
            >
              <Input
                id="biz-pro"
                type="number"
                min={0}
                step={1}
                value={assumptions.proUsers}
                onChange={(e) => update("proUsers", Number(e.target.value) || 0)}
                className="h-10 rounded-xl border-border bg-background/60 tabular-nums"
              />
            </Field>
            <Field
              label="Agency paying users"
              htmlFor="biz-agency"
              hint="₹1,999 each per month."
            >
              <Input
                id="biz-agency"
                type="number"
                min={0}
                step={1}
                value={assumptions.agencyUsers}
                onChange={(e) => update("agencyUsers", Number(e.target.value) || 0)}
                className="h-10 rounded-xl border-border bg-background/60 tabular-nums"
              />
            </Field>
            <Field
              label="Monthly cost"
              htmlFor="biz-cost"
              hint="Hosting, model calls and tooling."
            >
              <Input
                id="biz-cost"
                type="number"
                min={0}
                step={100}
                value={assumptions.monthlyCost}
                onChange={(e) => update("monthlyCost", Number(e.target.value) || 0)}
                className="h-10 rounded-xl border-border bg-background/60 tabular-nums"
              />
            </Field>
          </div>

          <Notice tone="info">
            Free stays at ₹0 and is not counted as revenue. These are assumptions you can edit,
            not a forecast or a claim about existing customers.
          </Notice>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ["Paying users", model.payingUsers.toLocaleString("en-IN")],
              ["MRR", formatMoney(model.mrr)],
              ["ARR", formatMoney(model.arr)],
              ["Monthly cost", formatMoney(model.monthlyCost)],
              [
                "Monthly profit",
                `${model.monthlyProfit < 0 ? "−" : ""}${formatMoney(Math.abs(model.monthlyProfit))}`,
              ],
              ["ARPU", formatMoney(model.arpu)],
              [
                "Margin",
                model.marginPct === null ? "—" : `${model.marginPct.toFixed(1)}%`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-border/70 bg-background/40 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {label}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            MRR = Pro users × ₹499 + Agency users × ₹1,999. ARR is MRR × 12. ARPU divides MRR by
            paying users.
          </p>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Target customers
          </h2>
          {targetAudience ? (
            <p className="text-sm leading-relaxed text-foreground">{targetAudience}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Add a target audience on the{" "}
              <Link href="/profile" className="text-primary underline-offset-4 hover:underline">
                profile
              </Link>{" "}
              so this page reflects a real business.
            </p>
          )}
          {audiences.length > 0 ? (
            <ul className="space-y-2">
              {audiences.map((audience) => (
                <li
                  key={audience.name}
                  className="rounded-xl border border-border/70 bg-background/40 p-3"
                >
                  <p className="text-sm font-semibold text-foreground">{audience.name}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {audience.description}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs leading-relaxed text-muted-foreground">
            The paying customer is the owner or agency doing the marketing, not the cafe or shop
            end customer.
          </p>
        </Panel>
      </div>

      <Panel className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          What the product does for them
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((benefit) => (
            <li key={benefit.title} className="rounded-2xl border border-border/70 bg-background/40 p-4">
              <h3 className="font-semibold text-foreground">{benefit.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{benefit.body}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Expansion plan
        </h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {EXPANSION.map((phase) => (
            <li key={phase.phase} className="rounded-2xl border border-border/70 bg-background/40 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                {phase.phase}
              </p>
              <h3 className="mt-1 font-semibold text-foreground">{phase.title}</h3>
              <ul className="mt-2 space-y-1 text-sm leading-relaxed text-muted-foreground">
                {phase.items.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            How it compares
          </h2>
          <p className="text-xs text-muted-foreground">
            General differences only. No benchmarks, logos or claims about specific vendors.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Category</th>
                <th className="py-2 pr-3 font-semibold">What they do</th>
                <th className="py-2 pr-3 font-semibold">Where they are stronger</th>
                <th className="py-2 font-semibold">MarketMate focus</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.category} className="border-b border-border/50 align-top">
                  <td className="py-3 pr-3 font-semibold text-foreground">{row.category}</td>
                  <td className="py-3 pr-3 text-muted-foreground">{row.theyDo}</td>
                  <td className="py-3 pr-3 text-muted-foreground">{row.whereTheyAreStronger}</td>
                  <td className="py-3 text-primary">{row.marketMate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
