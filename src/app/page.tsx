"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Gift,
  Lightbulb,
  Loader2,
  Megaphone,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

function arr<T>(x?: T[] | null): T[] {
  return x ?? [];
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: ignore */
        }
      }}
    >
      {done ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
      {done ? "Copied" : "Copy"}
    </Button>
  );
}

function ScoreBar({ label, score, note }: { label: string; score: number; note?: string }) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  const color = s >= 70 ? "bg-emerald-500" : s >= 45 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-slate-500">{s}/100</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${s}%` }} />
      </div>
      {note && <p className="text-xs text-slate-500">{note}</p>}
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

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, [loading]);

  async function run(text: string) {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError("");
    setData(null);
    setStage(0);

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

  const scorecard = arr(data?.analytics?.scorecard);
  const health = scorecard.length
    ? Math.round(scorecard.reduce((a, c) => a + (Number(c.score) || 0), 0) / scorecard.length)
    : Math.round(Number(data?.analytics?.healthScore) || 0);

  return (
    <main className="min-h-screen bg-[#FAFAF7] px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">MarketMate AI</h1>
          <p className="text-slate-600">
            Describe your business. Get a full marketing plan in seconds.
          </p>
        </header>

        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="What do you sell, who buys, what is your budget and your goal?"
              className="min-h-[160px]"
            />
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => run(input)}
                disabled={loading || !input.trim()}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                {loading ? "Building your plan..." : "Build my marketing plan"}
              </Button>
              <Button variant="outline" onClick={() => setInput(SAMPLE_INPUT)} disabled={loading}>
                Load sample business
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive">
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
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        )}

        {data && !loading && (
          <div className="space-y-6">
            {/* Hero */}
            <section className="rounded-2xl border border-emerald-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Badge className="bg-emerald-600 hover:bg-emerald-600">
                      {data.profile?.category}
                    </Badge>
                    {data.profile?.location && (
                      <Badge variant="outline">{data.profile.location}</Badge>
                    )}
                    {source === "saved" && (
                      <Badge
                        variant="outline"
                        className="border-amber-300 bg-amber-50 text-amber-700"
                      >
                        Saved sample result
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight">
                    {data.profile?.businessName}
                  </h2>
                  <p className="text-slate-600">{data.profile?.tagline}</p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-5xl font-bold tabular-nums text-emerald-700">{health}</div>
                  <div className="text-xs text-slate-500">
                    Marketing health
                    <br />
                    out of 100
                  </div>
                </div>
              </div>
            </section>

            <Tabs defaultValue="overview" className="space-y-4">
              <div className="-mx-1 overflow-x-auto px-1">
                <TabsList className="w-max">
                  <TabsTrigger value="overview">
                    <Store className="mr-1.5 h-4 w-4" />
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="captions">
                    <Megaphone className="mr-1.5 h-4 w-4" />
                    Captions
                  </TabsTrigger>
                  <TabsTrigger value="audience">
                    <Users className="mr-1.5 h-4 w-4" />
                    Audience
                  </TabsTrigger>
                  <TabsTrigger value="plan">
                    <Gift className="mr-1.5 h-4 w-4" />
                    Campaign Plan
                  </TabsTrigger>
                  <TabsTrigger value="improve">
                    <Lightbulb className="mr-1.5 h-4 w-4" />
                    Improve
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Overview */}
              <TabsContent value="overview" className="space-y-6">
                <section className="space-y-3">
                  <h3 className="font-semibold">Brand profile</h3>
                  <p className="text-slate-700">{data.profile?.brandVoice}</p>
                  <div className="flex flex-wrap gap-2">
                    {arr(data.profile?.strengths).map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <ul className="space-y-1 border-l-2 border-amber-400 pl-3 text-sm italic text-slate-500">
                    {arr(data.profile?.evidence).map((e) => (
                      <li key={e}>“{e}”</li>
                    ))}
                  </ul>
                </section>

                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                  <div>
                    <h3 className="font-semibold">Marketing scorecard</h3>
                    <p className="text-xs text-slate-500">
                      AI assessment based on your description, not measured data.
                    </p>
                  </div>
                  {scorecard.map((s) => (
                    <ScoreBar key={s.area} label={s.area} score={s.score} note={s.note} />
                  ))}
                </section>

                {arr(data.analytics?.dataFromInput).length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-semibold">Numbers from your description</h3>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                      {arr(data.analytics?.dataFromInput).map((d) => (
                        <div key={d.label}>
                          <dd className="text-lg font-semibold text-emerald-700">{d.value}</dd>
                          <dt className="text-xs text-slate-500">{d.label}</dt>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {arr(data.analytics?.dataGaps).length > 0 && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Start tracking these</AlertTitle>
                    <AlertDescription>
                      <ul className="list-disc space-y-0.5 pl-4">
                        {arr(data.analytics?.dataGaps).map((g) => (
                          <li key={g}>{g}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </TabsContent>

              {/* Captions */}
              <TabsContent value="captions" className="grid gap-4 sm:grid-cols-2">
                {arr(data.captions).map((c, i) => (
                  <Card key={i} className="rounded-2xl border-slate-200">
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-emerald-600 hover:bg-emerald-600">{c.platform}</Badge>
                        <span className="text-xs text-slate-500">{c.goal}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{c.text}</p>
                      {arr(c.hashtags).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {arr(c.hashtags).map((h) => (
                            <Badge key={h} variant="outline" className="font-normal">
                              {h}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-1">
                        <span className="text-xs text-slate-500">
                          For {c.audience}. Try: {c.bestTime}
                        </span>
                        <CopyButton
                          text={`${c.text}${arr(c.hashtags).length ? "\n\n" + arr(c.hashtags).join(" ") : ""}`}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              {/* Audience */}
              <TabsContent value="audience" className="space-y-4">
                {arr(data.audiences).map((a) => (
                  <section
                    key={a.name}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{a.name}</h3>
                      <Badge className={AUDIENCE_TYPE[a.type] ?? AUDIENCE_TYPE.growth}>
                        {a.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-700">{a.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {arr(a.platforms).map((p) => (
                        <Badge key={p} variant="outline">
                          {p}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-sm">
                      <span className="font-medium">They want: </span>
                      {a.motivation}
                    </p>
                    <p className="text-sm">
                      <span className="font-medium">Best offer: </span>
                      {a.bestOffer}
                    </p>
                    <p className="border-l-2 border-amber-400 pl-3 text-xs italic text-slate-500">
                      “{a.evidence}”
                    </p>
                  </section>
                ))}
              </TabsContent>

              {/* Campaign Plan */}
              <TabsContent value="plan" className="space-y-8">
                <div className="space-y-4">
                  <h3 className="font-semibold">Campaigns</h3>
                  {arr(data.campaigns).map((c) => (
                    <section
                      key={c.name}
                      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold">{c.name}</h4>
                        <Badge variant="outline" className={levelClass(c.impact)}>
                          {c.impact} impact
                        </Badge>
                        <Badge variant="outline">{c.effort} effort</Badge>
                        <span className="text-xs text-slate-500">{c.durationDays} days</span>
                      </div>
                      <p className="text-sm text-slate-700">{c.goal}</p>
                      <ol className="space-y-3 border-l-2 border-emerald-200 pl-4">
                        {arr(c.steps).map((s, i) => (
                          <li key={i} className="text-sm">
                            <span className="font-medium text-emerald-700">{s.when}: </span>
                            {s.action}
                          </li>
                        ))}
                      </ol>
                      <div className="flex flex-wrap gap-1.5">
                        {arr(c.channels).map((ch) => (
                          <Badge key={ch} variant="secondary">
                            {ch}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-sm">
                        <span className="font-medium">Offer: </span>
                        {c.offer}
                      </p>
                      <p className="text-sm">
                        <span className="font-medium">Success looks like: </span>
                        {c.successMetric}
                      </p>
                    </section>
                  ))}
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold">Promotional offers</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {arr(data.offers).map((o) => (
                      <section
                        key={o.title}
                        className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
                      >
                        <Badge className="bg-amber-500 hover:bg-amber-500">{o.type}</Badge>
                        <h4 className="font-semibold">{o.title}</h4>
                        <p className="text-sm text-slate-700">{o.details}</p>
                        <p className="text-xs text-slate-500">For {o.audience}</p>
                        <p className="text-xs text-slate-500">{o.why}</p>
                      </section>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* Improve */}
              <TabsContent value="improve" className="space-y-3">
                {arr(data.improvements).map((m) => (
                  <section
                    key={m.title}
                    className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{m.title}</h3>
                      <Badge variant="outline" className={levelClass(m.priority)}>
                        {m.priority} priority
                      </Badge>
                      <Badge variant="outline">{m.effort} effort</Badge>
                    </div>
                    <p className="text-sm text-slate-500">{m.why}</p>
                    <p className="text-sm">
                      <span className="font-medium">Do this week: </span>
                      {m.how}
                    </p>
                  </section>
                ))}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>
    </main>
  );
}