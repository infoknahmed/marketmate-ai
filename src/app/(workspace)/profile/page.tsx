"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dashboard } from "@/lib/types";
import {
  EMPTY_PROFILE,
  limitText,
  profileFromDashboard,
  profileIsEmpty,
  profileToBrief,
  type BusinessProfile,
  type Product,
} from "@/lib/profile";
import { SAMPLE_INPUT } from "@/lib/sample";
import {
  seedDemoIfEmpty,
  useWorkspace,
  writeWorkspace,
} from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
} from "@/components/workspace/ui";

const inputClass =
  "h-10 rounded-xl border-border bg-background/60 text-foreground placeholder:text-muted-foreground/70";

function cleanProfile(profile: BusinessProfile): BusinessProfile {
  return {
    businessName: limitText(profile.businessName, 120),
    category: limitText(profile.category, 120),
    city: limitText(profile.city, 120),
    audience: limitText(profile.audience, 400),
    budget: Number.isFinite(profile.budget) && profile.budget > 0 ? profile.budget : 0,
    goal: limitText(profile.goal, 300),
    tone: limitText(profile.tone, 300),
    description: limitText(profile.description, 8000),
    products: profile.products
      .map((product) => ({
        name: limitText(product.name, 80),
        price: Number.isFinite(product.price) && product.price > 0 ? product.price : 0,
        unitCost: Number.isFinite(product.unitCost) && product.unitCost > 0 ? product.unitCost : 0,
      }))
      .filter((product) => product.name.length > 0)
      .slice(0, 8),
  };
}

export default function ProfilePage() {
  const workspace = useWorkspace();
  const [form, setForm] = useState<BusinessProfile>(EMPTY_PROFILE);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Sync saved or demo-seeded profile data into the form until the owner edits it.
  useEffect(() => {
    if (dirty) return;
    if (!profileIsEmpty(workspace.profile)) setForm(workspace.profile);
  }, [workspace.profile, dirty]);

  const isSample = workspace.input.trim() === SAMPLE_INPUT.trim() && workspace.dashboard !== null;

  function update<K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
    setStatus("");
  }

  function updateProduct(index: number, patch: Partial<Product>) {
    setDirty(true);
    setForm((current) => ({
      ...current,
      products: current.products.map((product, i) =>
        i === index ? { ...product, ...patch } : product
      ),
    }));
    setStatus("");
  }

  function addProduct() {
    setDirty(true);
    setForm((current) => ({
      ...current,
      products: [...current.products, { name: "", price: 0, unitCost: 0 }].slice(0, 8),
    }));
  }

  function removeProduct(index: number) {
    setForm((current) => ({
      ...current,
      products: current.products.filter((_, i) => i !== index),
    }));
  }

  function prefill() {
    setDirty(true);
    setForm(profileFromDashboard(workspace.dashboard, workspace.input));
    setStatus("Prefilled from your plan. Review and save.");
    setError("");
  }

  function save(profile = form) {
    const cleaned = cleanProfile(profile);
    writeWorkspace((current) => ({ ...current, profile: cleaned }));
    setForm(cleaned);
    setDirty(false);
    setStatus("Profile saved in this browser.");
    return cleaned;
  }

  async function generateFromProfile() {
    const cleaned = save();
    const brief = profileToBrief(cleaned);
    if (!brief.trim()) {
      setError("Add a business name or description before generating.");
      return;
    }

    const demo =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("demo");
    if (demo) {
      seedDemoIfEmpty();
      setError("");
      setStatus("Demo plan ready. No Gemini call was made.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 26000);
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: brief }),
          signal: controller.signal,
        });
        const payload: unknown = await response.json();
        const record =
          payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
        if (!response.ok) {
          throw new Error(
            typeof record.error === "string" ? record.error : "The request failed."
          );
        }
        if (!record.data || typeof record.data !== "object") {
          throw new Error("The reply was not a usable plan.");
        }
        writeWorkspace((current) => ({
          ...current,
          dashboard: record.data as Dashboard,
          input: brief,
        }));
        setStatus("Plan generated from your profile.");
      } finally {
        clearTimeout(timer);
      }
    } catch {
      setError("Could not generate a plan right now. Check your connection or load the sample plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Profile"
        title="Know the business"
        description="One structured profile feeds the plan, the audiences, the offers and the language kit. It is saved in this browser only."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={prefill}
              disabled={!workspace.dashboard}
              className="h-10 rounded-full px-5 text-sm"
            >
              Prefill from my plan
            </Button>
            <Button
              type="button"
              onClick={generateFromProfile}
              disabled={busy}
              className="h-10 rounded-full px-5 text-sm font-bold"
            >
              {busy ? "Generating…" : "Generate from profile"}
            </Button>
          </>
        }
      />

      {isSample ? <SampleBadge label="Sample plan" /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Business details
          </h2>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business name" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  value={form.businessName}
                  onChange={(e) => update("businessName", e.target.value)}
                  maxLength={120}
                  placeholder="Brew & Bloom Café"
                  className={inputClass}
                />
              </Field>
              <Field label="Category" htmlFor="profile-category">
                <Input
                  id="profile-category"
                  value={form.category}
                  onChange={(e) => update("category", e.target.value)}
                  maxLength={120}
                  placeholder="Independent café"
                  className={inputClass}
                />
              </Field>
              <Field label="City" htmlFor="profile-city">
                <Input
                  id="profile-city"
                  value={form.city}
                  onChange={(e) => update("city", e.target.value)}
                  maxLength={120}
                  placeholder="Kothrud, Pune"
                  className={inputClass}
                />
              </Field>
              <Field
                label="Monthly marketing budget"
                htmlFor="profile-budget"
                hint="A number, no currency symbol."
              >
                <Input
                  id="profile-budget"
                  type="number"
                  min={0}
                  step="1"
                  value={form.budget || ""}
                  onChange={(e) => update("budget", Number(e.target.value) || 0)}
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Target audience" htmlFor="profile-audience">
              <Textarea
                id="profile-audience"
                value={form.audience}
                onChange={(e) => update("audience", e.target.value)}
                maxLength={400}
                rows={2}
                className="rounded-xl border-border bg-background/60"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Goal" htmlFor="profile-goal">
                <Textarea
                  id="profile-goal"
                  value={form.goal}
                  onChange={(e) => update("goal", e.target.value)}
                  maxLength={300}
                  rows={2}
                  className="rounded-xl border-border bg-background/60"
                />
              </Field>
              <Field label="Tone of voice" htmlFor="profile-tone">
                <Textarea
                  id="profile-tone"
                  value={form.tone}
                  onChange={(e) => update("tone", e.target.value)}
                  maxLength={300}
                  rows={2}
                  className="rounded-xl border-border bg-background/60"
                />
              </Field>
            </div>

            <Field
              label="Business description"
              htmlFor="profile-description"
              hint="Keep the original free-text description for context. Used when you generate a plan."
            >
              <Textarea
                id="profile-description"
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                maxLength={8000}
                rows={6}
                className="rounded-xl border-border bg-background/60"
              />
            </Field>

            {error ? <Notice tone="error">{error}</Notice> : null}
            {status ? <Notice tone="success">{status}</Notice> : null}

            <Button type="submit" className="h-10 rounded-full px-5 text-sm font-bold">
              Save profile
            </Button>
          </form>
        </Panel>

        <div className="space-y-5">
          <Panel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Products
              </h2>
              <Button
                type="button"
                variant="outline"
                onClick={addProduct}
                disabled={form.products.length >= 8}
                className="h-8 rounded-full px-3 text-xs"
              >
                Add product
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Price and unit cost power the margin-safe offer calculator. Leave unit cost at
              zero until you know it; the calculator will say so instead of guessing.
            </p>
            {form.products.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                No products yet. Add one to use its price in the Offers calculator.
              </p>
            ) : (
              <ul className="space-y-3">
                {form.products.map((product, index) => (
                  <li key={index} className="space-y-2 rounded-2xl border border-border/70 bg-background/40 p-3">
                    <Input
                      aria-label={`Product ${index + 1} name`}
                      value={product.name}
                      onChange={(e) => updateProduct(index, { name: e.target.value })}
                      maxLength={80}
                      placeholder="Product name"
                      className={inputClass}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Price" htmlFor={`product-price-${index}`}>
                        <Input
                          id={`product-price-${index}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={product.price || ""}
                          onChange={(e) =>
                            updateProduct(index, { price: Number(e.target.value) || 0 })
                          }
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Unit cost" htmlFor={`product-cost-${index}`}>
                        <Input
                          id={`product-cost-${index}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={product.unitCost || ""}
                          onChange={(e) =>
                            updateProduct(index, { unitCost: Number(e.target.value) || 0 })
                          }
                          className={inputClass}
                        />
                      </Field>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeProduct(index)}
                      className="rounded-full px-2 py-1 text-[11px] text-muted-foreground underline-offset-2 hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Remove product
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Where this is used
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>· The plan brief sent to the existing analyze request.</li>
              <li>· Audience cards and offer suggestions.</li>
              <li>· Margin checks and budget inputs in the simulator.</li>
            </ul>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href="/audiences" className="text-sm text-primary underline-offset-4 hover:underline">
                Audiences
              </Link>
              <Link href="/offers" className="text-sm text-primary underline-offset-4 hover:underline">
                Offers
              </Link>
              <Link href="/analytics" className="text-sm text-primary underline-offset-4 hover:underline">
                Analytics
              </Link>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
