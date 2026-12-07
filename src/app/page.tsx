"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Gift,
  Lightbulb,
  Loader2,
  Megaphone,
  RefreshCw,
  Sparkles,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Simulator from "@/components/Simulator";
import { SAMPLE_INPUT } from "@/lib/sample";
import { FALLBACK } from "@/lib/fallback";
import type { Dashboard } from "@/lib/types";

const STAGES = [
  "Profiling your business...",
  "Finding your customer groups...",
  "Writing captions...",
  "Designing campaigns and offers...",
  "Scoring your marketing health...",
];

const LEVEL: Record<string, string> = {
  high: "border-red-200 bg-red-50 text-red-700",
  medium: "border-amber-200 bg-amber-50 text-amber-700",
  low: "border-emerald-200 bg-emerald-50 text-emerald-700",
};
const levelClass = (k?: string) =>
  LEVEL[(k ?? "").toLowerCase()] ?? "border-slate-200 bg-slate-50 text-slate-700";

const AUDIENCE_TYPE: Record<string, string> = {
  primary: "bg-emerald-600 text-white hover:bg-emerald-600",
  secondary: "bg-amber-500 text-white hover:bg-amber-500",
  growth: "bg-slate-700 text-white hover:bg-slate-700",
};

// Shared surface: glassmorphism + soft, layered shadow.
const GLASS =
  "rounded-2xl border border-white/60 bg-white/75 ring-1 ring-slate-900/5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_48px_-28px_rgba(15,23,42,0.28)] backdrop-blur-md";

const RISE = "animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both";

const TAB_TRIGGER =
  "gap-1.5 rounded-full px-3.5 py-2 text-slate-500 transition-all hover:text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-[0_1px_2px_rgba(15,23,42,0.08),0_8px_20px_-12px_rgba(15,23,42,0.4)]";

function arr<T>(x?: T[] | null): T[] {
  return x ?? [];
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(id);
  }, [done]);

  return (
    <Button
      size="sm"
      variant="outline"
      aria-label={done ? "Copied" : label}
      className={`h-8 min-w-[92px] rounded-full border-slate-200 bg-white/80 px-3 text-xs font-medium transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 ${
        done ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "text-slate-600"
      }`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
        } catch {
          /* clipboard blocked: ignore */
        }
      }}
    >
      {done ? (
        <Check className="mr-1.5 h-3.5 w-3.5" strokeWidth={3} />
      ) : (
        <Copy className="mr-1.5 h-3.5 w-3.5" />
      )}
      {done ? "Copied!" : label}
    </Button>
  );
}

function StepCheckbox({
  checked,
  onToggle,
  children,
}: {
  checked: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="group/step flex w-full items-start gap-3 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-slate-50/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
          checked
            ? "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/40"
            : "border-slate-300 bg-white group-hover/step:border-emerald-400"
        }`}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span
        className={`text-sm leading-relaxed transition-colors ${
          checked ? "text-slate-400 line-through decoration-slate-400" : "text-slate-700"
        }`}
      >
        {children}
      </span>
    </button>
  );
}

function ScoreBar({ label, score, note }: { label: string; score: number; note?: string }) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  const color =
    s >= 70
      ? "from-emerald-500 to-teal-400"
      : s >= 45
        ? "from-amber-500 to-amber-400"
        : "from-red-500 to-rose-400";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="tabular-nums text-xs font-semibold text-slate-500">{s}/100</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-[width] duration-700 ease-out`}
          style={{ width: `${s}%` }}
        />
      </div>
      {note && <p className="text-xs leading-relaxed text-slate-500">{note}</p>}
    </div>
  );
}

function HealthRing({ score }: { score: number }) {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (s / 100) * circumference;
  const [from, to] =
    s >= 70 ? ["#059669", "#2dd4bf"] : s >= 45 ? ["#d97706", "#fbbf24"] : ["#dc2626", "#fb7185"];

  return (
    <div className="relative h-40 w-40 shrink-0">
      <div className="absolute inset-4 rounded-full bg-emerald-400/20 blur-2xl" />
      <svg viewBox="0 0 144 144" className="relative h-full w-full -rotate-90">
        <defs>
          <linearGradient id="health-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          strokeWidth="9"
          className="stroke-slate-200/80"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="url(#health-ring-gradient)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-6xl font-black leading-none tracking-tight text-slate-900 tabular-nums">
          {s}
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  const [input, setInput] = useState("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [source, setSource] = useState<"live" | "saved">("live");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState(0);
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});
  const [regenLoading, setRegenLoading] = useState(false);
  const [regenError, setRegenError] = useState("");
  const [lastInput, setLastInput] = useState("");

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, [loading]);

  async function run(text: string) {
    if (!text.trim() || loading) return;
    setLastInput(text);
    setLoading(true);
    setError("");
    setData(null);
    setStage(0);
    setDoneSteps({});
    setRegenError("");

    const isSample = text.trim() === SAMPLE_INPUT.trim();
    const params = new URLSearchParams(window.location.search);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 26000);

    try {
      // ?demo=1 skips the network for the sample business
      if (params.has("demo") && isSample) {
        await new Promise((r) => setTimeout(r, 800));
        setData(FALLBACK);
        setSource("saved");
        return;
      }

      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: text }),
        signal: ctrl.signal,
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Request failed");
      setData(j.data as Dashboard);
      setSource(j.source === "saved" ? "saved" : "live");

      // ?capture=1 copies a real live result so you can paste it into fallback.ts
      if (j.source === "live" && params.has("capture")) {
        navigator.clipboard?.writeText(JSON.stringify(j.data, null, 2))?.catch(() => {});
      }
    } catch {
      if (isSample) {
        setData(FALLBACK);
        setSource("saved");
      } else {
        setError(
          "Can't reach the AI right now. Check your connection, or load the sample business."
        );
      }
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }

  async function regenerateCaptions() {
    if (!input.trim() || regenLoading) return;
    setRegenLoading(true);
    setRegenError("");

    const base = input.trim();
    const nudge =
      "\n\nWrite a fresh set of 5 captions with new angles and hooks. Same language and business.";
    const payload = base.length + nudge.length <= 8000 ? base + nudge : base;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 26000);

    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: payload }),
        signal: ctrl.signal,
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Request failed");
      const fresh = arr((j.data as Dashboard | undefined)?.captions);
      if (!fresh.length) throw new Error("No captions returned");
      setData((d) => (d ? { ...d, captions: fresh } : d));
    } catch {
      setRegenError("Couldn't refresh the captions. Your current set is still here.");
    } finally {
      clearTimeout(timer);
      setRegenLoading(false);
    }
  }

  const scorecard = arr(data?.analytics?.scorecard);
  const health = scorecard.length
    ? Math.round(scorecard.reduce((a, c) => a + (Number(c.score) || 0), 0) / scorecard.length)
    : Math.round(Number(data?.analytics?.healthScore) || 0);
  const captions = arr(data?.captions);
  const simChannels = Array.from(
    new Set(
      arr(data?.campaigns).flatMap((c) => arr(c?.channels).filter((ch) => typeof ch === "string"))
    )
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-white to-emerald-50/30 px-4 py-12 text-slate-900 sm:py-16">
      {/* Ambient background glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-emerald-200/30 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 -right-32 h-80 w-80 rounded-full bg-teal-200/30 blur-[100px]"
      />

      <div className="relative mx-auto max-w-4xl space-y-10">
        <header className="space-y-5 text-center">
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/70 bg-white/70 py-1 pr-3.5 pl-1 text-xs font-semibold text-emerald-700 shadow-sm backdrop-blur">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-teal-400 text-white shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              AI marketing copilot
            </div>
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
            MarketMate{" "}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-400 bg-clip-text text-transparent">
              AI
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-lg leading-relaxed text-slate-600">
            Describe your business. Get a full marketing plan — profiles, captions, campaigns and
            offers — in seconds.
          </p>
        </header>

        <div className={`${GLASS} ${RISE} bg-white/80 p-4 sm:p-5`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 px-1">
              <label
                htmlFor="business-input"
                className="text-sm font-semibold text-slate-700"
              >
                Tell us about your business
              </label>
              <span className="text-xs text-slate-400 tabular-nums">{input.length}/8000</span>
            </div>
            <Textarea
              id="business-input"
              value={input}
              maxLength={8000}
              onChange={(e) => setInput(e.target.value)}
              placeholder="What do you sell, who buys, what is your budget and your goal?"
              className="min-h-[180px] rounded-xl border-slate-200/80 bg-white/90 p-4 text-base leading-relaxed shadow-inner shadow-slate-900/[0.02] placeholder:text-slate-400 focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-500/20 focus-visible:shadow-[0_0_0_4px_rgba(16,185,129,0.08)]"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={() => run(input)}
                disabled={loading || !input.trim()}
                className="h-12 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-8 text-lg font-semibold text-white shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5 hover:from-emerald-500 hover:to-teal-400 hover:shadow-xl hover:shadow-emerald-500/40 disabled:translate-y-0 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-5 w-5" />
                )}
                {loading ? "Building your plan..." : "Build my marketing plan"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setInput(SAMPLE_INPUT)}
                disabled={loading}
                className="h-12 rounded-xl border-slate-200 bg-white/70 px-5 text-slate-700 hover:bg-white"
              >
                Load sample business
              </Button>
              <p className="text-xs text-slate-500 sm:ml-auto">
                Tip: include budget, audience and goal for sharper results.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="rounded-xl border-red-200 bg-red-50/80">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              {STAGES[stage]}
            </p>
            <Skeleton className="h-36 w-full rounded-2xl bg-white/60" />
            <Skeleton className="h-56 w-full rounded-2xl bg-white/60" />
          </div>
        )}

        {data && !loading && (
          <div className="space-y-6">
            {/* Hero */}
            <section
              className={`${GLASS} ${RISE} relative overflow-hidden bg-white/80 p-6 sm:p-8`}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-emerald-400/20 blur-3xl"
              />
              <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge className="rounded-full bg-emerald-600 px-3 py-1 hover:bg-emerald-600">
                      {data.profile?.category}
                    </Badge>
                    {data.profile?.location && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-slate-200 bg-white/70 px-3 py-1 font-medium text-slate-600"
                      >
                        {data.profile.location}
                      </Badge>
                    )}
                    {source === "saved" && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-amber-300 bg-amber-50 px-3 py-1 font-medium text-amber-700"
                      >
                        Saved sample result
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                    {data.profile?.businessName}
                  </h2>
                  <p className="max-w-md text-slate-600">{data.profile?.tagline}</p>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <HealthRing score={health} />
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    Marketing health
                  </p>
                </div>
              </div>
            </section>

            <Tabs defaultValue="overview" className="space-y-5">
              <div className="-mx-1 overflow-x-auto px-1 pb-1">
                <TabsList className="h-auto w-max gap-1 rounded-full border border-slate-200/70 bg-slate-100/90 p-1 shadow-inner shadow-slate-900/[0.03] backdrop-blur">
                  <TabsTrigger value="overview" className={TAB_TRIGGER}>
                    <Store className="h-4 w-4" />
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="captions" className={TAB_TRIGGER}>
                    <Megaphone className="h-4 w-4" />
                    Captions
                  </TabsTrigger>
                  <TabsTrigger value="audience" className={TAB_TRIGGER}>
                    <Users className="h-4 w-4" />
                    Audience
                  </TabsTrigger>
                  <TabsTrigger value="plan" className={TAB_TRIGGER}>
                    <Gift className="h-4 w-4" />
                    Campaign Plan
                  </TabsTrigger>
                  <TabsTrigger value="improve" className={TAB_TRIGGER}>
                    <Lightbulb className="h-4 w-4" />
                    Improve
                  </TabsTrigger>
                  <TabsTrigger value="simulator" className={TAB_TRIGGER}>
                    <TrendingUp className="h-4 w-4" />
                    Simulator
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Overview */}
              <TabsContent value="overview" className="space-y-6">
                <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
                  <h3 className="text-lg font-semibold tracking-tight">Brand profile</h3>
                  <p className="leading-relaxed text-slate-700">{data.profile?.brandVoice}</p>
                  <div className="flex flex-wrap gap-2">
                    {arr(data.profile?.strengths).map((s) => (
                      <Badge
                        key={s}
                        variant="secondary"
                        className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700"
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <ul className="space-y-1 border-l-2 border-amber-400 pl-3 text-sm text-slate-500 italic">
                    {arr(data.profile?.evidence).map((e) => (
                      <li key={e}>“{e}”</li>
                    ))}
                  </ul>
                </section>

                <section className={`${GLASS} ${RISE} space-y-4 p-6`}>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">Marketing scorecard</h3>
                    <p className="text-xs text-slate-500">
                      AI assessment based on your description, not measured data.
                    </p>
                  </div>
                  {scorecard.map((s) => (
                    <ScoreBar key={s.area} label={s.area} score={s.score} note={s.note} />
                  ))}
                </section>

                {arr(data.analytics?.dataFromInput).length > 0 && (
                  <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
                    <h3 className="text-lg font-semibold tracking-tight">
                      Numbers from your description
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                      {arr(data.analytics?.dataFromInput).map((d) => (
                        <div key={d.label}>
                          <dd className="text-2xl font-bold text-emerald-700">{d.value}</dd>
                          <dt className="text-xs text-slate-500">{d.label}</dt>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {arr(data.analytics?.dataGaps).length > 0 && (
                  <Alert className="rounded-xl border-amber-200 bg-amber-50/60">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <AlertTitle>Start tracking these</AlertTitle>
                    <AlertDescription>
                      <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                        {arr(data.analytics?.dataGaps).map((g) => (
                          <li key={g}>{g}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </TabsContent>

              {/* Captions */}
              <TabsContent value="captions" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">Ready-to-post captions</h3>
                    <p className="text-sm text-slate-500">
                      {captions.length} drafts written for your audiences.
                    </p>
                  </div>
                  <Button
                    onClick={regenerateCaptions}
                    disabled={regenLoading}
                    className="h-10 rounded-full border border-emerald-200 bg-white/80 px-4 font-medium text-emerald-700 shadow-sm transition-all hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    {regenLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="mr-2 h-4 w-4" />
                    )}
                    {regenLoading ? "Regenerating..." : "Regenerate"}
                  </Button>
                </div>

                {regenError && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2 text-sm text-amber-800">
                    {regenError}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  {captions.map((c, i) => (
                    <Card
                      key={`${i}-${c.platform}-${c.text.slice(0, 12)}`}
                      className={`${GLASS} ${RISE} transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(15,23,42,0.04),0_28px_60px_-30px_rgba(5,150,105,0.45)]`}
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <CardContent className="flex h-full flex-col gap-3 p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="rounded-full bg-emerald-600 px-2.5 py-0.5 hover:bg-emerald-600">
                            {c.platform}
                          </Badge>
                          <span className="text-xs font-medium text-slate-500">{c.goal}</span>
                        </div>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-700">
                          {c.text}
                        </p>
                        {arr(c.hashtags).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {arr(c.hashtags).map((h) => (
                              <Badge
                                key={h}
                                variant="outline"
                                className="rounded-full border-slate-200 bg-white/60 font-normal text-slate-600"
                              >
                                {h}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
                          <span className="text-xs leading-relaxed text-slate-500">
                            For {c.audience}. Try: {c.bestTime}
                          </span>
                          <CopyButton
                            text={`${c.text}${arr(c.hashtags).length ? "\n\n" + arr(c.hashtags).join(" ") : ""}`}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              {/* Audience */}
              <TabsContent value="audience" className="space-y-4">
                {arr(data.audiences).map((a) => (
                  <section key={a.name} className={`${GLASS} ${RISE} space-y-3 p-6`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold tracking-tight">{a.name}</h3>
                      <Badge
                        className={`rounded-full px-2.5 py-0.5 ${AUDIENCE_TYPE[a.type] ?? AUDIENCE_TYPE.growth}`}
                      >
                        {a.type}
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700">{a.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {arr(a.platforms).map((p) => (
                        <Badge
                          key={p}
                          variant="outline"
                          className="rounded-full border-slate-200 bg-white/60 font-normal text-slate-600"
                        >
                          {p}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-sm">
                      <span className="font-semibold">They want: </span>
                      {a.motivation}
                    </p>
                    <p className="text-sm">
                      <span className="font-semibold">Best offer: </span>
                      {a.bestOffer}
                    </p>
                    <p className="border-l-2 border-amber-400 pl-3 text-xs text-slate-500 italic">
                      “{a.evidence}”
                    </p>
                  </section>
                ))}
              </TabsContent>

              {/* Campaign Plan */}
              <TabsContent value="plan" className="space-y-8">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold tracking-tight">Campaigns</h3>
                  {arr(data.campaigns).map((c, ci) => (
                    <section key={c.name} className={`${GLASS} ${RISE} space-y-4 p-6`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-semibold">{c.name}</h4>
                        <Badge variant="outline" className={levelClass(c.impact)}>
                          {c.impact} impact
                        </Badge>
                        <Badge variant="outline" className={levelClass(c.effort)}>
                          {c.effort} effort
                        </Badge>
                        <span className="text-xs text-slate-500">{c.durationDays} days</span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-700">{c.goal}</p>
                      <ol className="space-y-1.5 border-l-2 border-emerald-200 pl-3">
                        {arr(c.steps).map((s, i) => {
                          const key = `step-${ci}-${i}`;
                          return (
                            <li key={key}>
                              <StepCheckbox
                                checked={!!doneSteps[key]}
                                onToggle={() =>
                                  setDoneSteps((prev) => ({ ...prev, [key]: !prev[key] }))
                                }
                              >
                                <span className="font-semibold text-emerald-700">{s.when}: </span>
                                {s.action}
                              </StepCheckbox>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="flex flex-wrap gap-1.5">
                        {arr(c.channels).map((ch) => (
                          <Badge
                            key={ch}
                            variant="secondary"
                            className="rounded-full bg-slate-100 font-medium text-slate-600"
                          >
                            {ch}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-sm">
                        <span className="font-semibold">Offer: </span>
                        {c.offer}
                      </p>
                      <p className="text-sm">
                        <span className="font-semibold">Success looks like: </span>
                        {c.successMetric}
                      </p>
                    </section>
                  ))}
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold tracking-tight">Promotional offers</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {arr(data.offers).map((o) => (
                      <section
                        key={o.title}
                        className={`${RISE} space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-5 shadow-[0_18px_40px_-28px_rgba(180,83,9,0.5)] backdrop-blur-md`}
                      >
                        <Badge className="rounded-full bg-amber-500 px-2.5 py-0.5 hover:bg-amber-500">
                          {o.type}
                        </Badge>
                        <h4 className="font-semibold text-slate-900">{o.title}</h4>
                        <p className="text-sm leading-relaxed text-slate-700">{o.details}</p>
                        <p className="text-xs text-slate-500">For {o.audience}</p>
                        <p className="text-xs leading-relaxed text-slate-500">{o.why}</p>
                      </section>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* Improve */}
              <TabsContent value="improve" className="space-y-3">
                {arr(data.improvements).map((m) => (
                  <section key={m.title} className={`${GLASS} ${RISE} space-y-2 p-6`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold tracking-tight">{m.title}</h3>
                      <Badge variant="outline" className={levelClass(m.priority)}>
                        {m.priority} priority
                      </Badge>
                      <Badge variant="outline" className={levelClass(m.effort)}>
                        {m.effort} effort
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-500">{m.why}</p>
                    <p className="text-sm leading-relaxed">
                      <span className="font-semibold">Do this week: </span>
                      {m.how}
                    </p>
                  </section>
                ))}
              </TabsContent>

              {/* Simulator */}
              <TabsContent value="simulator">
                <Simulator input={lastInput} channels={simChannels} />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>
    </main>
  );
}
