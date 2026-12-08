"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { marginCheck } from "@/lib/offers";
import { formatMoney } from "@/lib/analytics";
import { SAMPLE_INPUT } from "@/lib/sample";
import { seedDemoWorkspace, useWorkspace } from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
  Stat,
} from "@/components/workspace/ui";

const inputClass =
  "h-10 rounded-xl border-border bg-background/60 text-foreground placeholder:text-muted-foreground/70";

export default function OffersPage() {
  const workspace = useWorkspace();
  const [price, setPrice] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [discount, setDiscount] = useState("");

  const currency = workspace.sim?.business.currency ?? "₹";
  const offers = workspace.dashboard?.offers ?? [];
  const products = workspace.profile.products.filter((p) => p.name.trim());
  const isSample = workspace.input.trim() === SAMPLE_INPUT.trim() && workspace.dashboard !== null;

  const result = useMemo(
    () => marginCheck(Number(price), Number(unitCost), Number(discount || "0")),
    [price, unitCost, discount]
  );

  const valid = price.trim() !== "" && unitCost.trim() !== "" && result.ok;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Offers"
        title="Discount without losing the margin"
        description="Check how many extra units a discount must sell before it keeps the same gross profit. The maths is local and deterministic."
        actions={
          <Link
            href="/campaigns"
            className="inline-flex h-10 items-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Attach to a campaign
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Margin-safe calculator
          </h2>

          {products.length > 0 ? (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Load a product
              </p>
              <div className="flex flex-wrap gap-2">
                {products.map((product) => (
                  <button
                    key={product.name}
                    type="button"
                    onClick={() => {
                      setPrice(String(product.price || ""));
                      setUnitCost(String(product.unitCost || ""));
                    }}
                    className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {product.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Notice tone="info">
              Add products with a price and unit cost on the{" "}
              <Link href="/profile" className="underline">
                profile
              </Link>{" "}
              to load them here.
            </Notice>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={`Price (${currency})`} htmlFor="offer-price">
              <Input
                id="offer-price"
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="100"
                className={inputClass}
              />
            </Field>
            <Field label={`Unit cost (${currency})`} htmlFor="offer-cost">
              <Input
                id="offer-cost"
                type="number"
                min={0}
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder="40"
                className={inputClass}
              />
            </Field>
            <Field label="Discount (%)" htmlFor="offer-discount">
              <Input
                id="offer-discount"
                type="number"
                min={0}
                max={99}
                step="0.1"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="20"
                className={inputClass}
              />
            </Field>
          </div>

          {!valid ? (
            <Notice tone={price === "" || unitCost === "" ? "info" : "error"}>
              {result.message}
            </Notice>
          ) : result.breakEven ? (
            <div className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4">
              <p className="font-display text-2xl uppercase tracking-tight text-destructive">
                Cannot break even
              </p>
              <p className="mt-1 text-sm leading-relaxed text-destructive/90">{result.message}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat
                  label="Gross margin"
                  value={`${((result.grossMargin ?? 0) * 100).toFixed(1)}%`}
                />
                <Stat label="Discount" value={`${((result.discount ?? 0) * 100).toFixed(1)}%`} />
                <Stat
                  label="Discounted price"
                  value={formatMoney(result.price - (result.discountAmount ?? 0), currency)}
                />
                <Stat
                  label="Profit per unit"
                  value={formatMoney(result.profitPerDiscountedUnit, currency)}
                />
              </div>
              <div className="rounded-2xl border border-primary/40 bg-primary/10 p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Extra unit sales needed
                </p>
                <p className="mt-1 font-display text-3xl uppercase tracking-tight text-primary">
                  +{((result.requiredExtraSales ?? 0) * 100).toFixed(0)}%
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground">
                  {result.requiredExtraSales === 0
                    ? "No extra units needed without a discount."
                    : `Sell ${(1 + (result.requiredExtraSales ?? 0)).toFixed(2)}× your current units, or ${(
                        result.requiredExtraSales ?? 0
                      ).toFixed(2)} extra units for every 1 you sell today, to keep the same gross profit.`}
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border/70 bg-background/40 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">How the number is calculated</p>
            <p className="mt-1">
              m = gross margin and d = discount, both as fractions of price. Required extra unit
              sales = d ÷ (m − d). If d is equal to or larger than m, the discounted unit has no
              margin left and break-even is impossible.
            </p>
          </div>
        </Panel>

        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Offers from your plan
            </h2>
            {isSample ? <SampleBadge label="Sample plan" /> : null}
          </div>
          {offers.length === 0 ? (
            <EmptyState
              title="No offers yet"
              description="Offers arrive with a generated plan. Load the sample workspace to see three examples and check any of them in the calculator."
            >
              <Button type="button" onClick={seedDemoWorkspace} className="h-10 rounded-full px-5 text-sm font-bold">
                Load sample workspace
              </Button>
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {offers.map((offer, index) => (
                <li
                  key={`${offer.title}-${index}`}
                  className="space-y-2 rounded-2xl border border-border/70 bg-background/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-foreground">{offer.title}</h3>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      {offer.type.replace(/-/g, " ")}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">{offer.details}</p>
                  <p className="text-xs text-muted-foreground">For: {offer.audience}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{offer.why}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
