"use client";

import { useMemo, useState } from "react";
import {
  buildCalendar,
  toIcs,
  type CalendarItem,
} from "@/lib/calendar";
import { DUEL_WEIGHTS, weightedTotals, winner, type Rubric } from "@/lib/duel";
import {
  FONT_PAIRINGS,
  contrast,
  monogram,
  pickPalette,
  wcagLevel,
} from "@/lib/brand-kit";
import {
  COMPETITOR_FALLBACK,
  SAMPLE_COMPETITOR_AD,
} from "@/lib/competitor-fallback";
import {
  captionsToRows,
  download,
  toCsv,
  toJson,
  toMarkdown,
} from "@/lib/export";
import { SAMPLE_INPUT } from "@/lib/sample";
import { useWorkspace } from "@/lib/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Notice,
  PageHeader,
  Panel,
  SampleBadge,
} from "@/components/workspace/ui";

const CRITERIA = Object.keys(DUEL_WEIGHTS) as (keyof typeof DUEL_WEIGHTS)[];

type CompetitorView = {
  adSummary: string;
  angle: string;
  strengths: string[];
  weaknesses: string[];
  scores: { dimension: string; score: number; note: string }[];
  positioning: { theirs: string; yours: string; gap: string } | null;
  opportunities: { title: string; why: string; howToWin: string }[];
  counterAds: {
    platform: string;
    angle: string;
    text: string;
    hashtags: string[];
    whyItWins: string;
  }[];
};

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && !!item.trim())
    : [];
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function normalizeCompetitor(raw: unknown): CompetitorView | null {
  const root = record(raw);
  if (!root || typeof root.adSummary !== "string") return null;
  const breakdown = record(root.breakdown);
  const positioning = record(root.positioning);
  return {
    adSummary: root.adSummary,
    angle: typeof breakdown?.angle === "string" ? breakdown.angle : "",
    strengths: strings(root.strengths),
    weaknesses: strings(root.weaknesses),
    scores: Array.isArray(root.scores)
      ? root.scores
          .map((score) => {
            const item = record(score);
            if (!item || typeof item.dimension !== "string") return null;
            return {
              dimension: item.dimension,
              score: typeof item.score === "number" ? item.score : 0,
              note: typeof item.note === "string" ? item.note : "",
            };
          })
          .filter((score): score is CompetitorView["scores"][number] => score !== null)
      : [],
    positioning:
      positioning &&
      typeof positioning.theirs === "string" &&
      typeof positioning.yours === "string" &&
      typeof positioning.gap === "string"
        ? { theirs: positioning.theirs, yours: positioning.yours, gap: positioning.gap }
        : null,
    opportunities: Array.isArray(root.opportunities)
      ? root.opportunities
          .map((item) => {
            const row = record(item);
            if (!row || typeof row.title !== "string") return null;
            return {
              title: row.title,
              why: typeof row.why === "string" ? row.why : "",
              howToWin: typeof row.howToWin === "string" ? row.howToWin : "",
            };
          })
          .filter((item): item is CompetitorView["opportunities"][number] => item !== null)
      : [],
    counterAds: Array.isArray(root.counterAds)
      ? root.counterAds
          .map((item) => {
            const row = record(item);
            if (!row || typeof row.text !== "string") return null;
            return {
              platform: typeof row.platform === "string" ? row.platform : "Post",
              angle: typeof row.angle === "string" ? row.angle : "",
              text: row.text,
              hashtags: strings(row.hashtags),
              whyItWins: typeof row.whyItWins === "string" ? row.whyItWins : "",
            };
          })
          .filter((item): item is CompetitorView["counterAds"][number] => item !== null)
      : [],
  };
}

const TABS = [
  { key: "calendar", label: "Calendar" },
  { key: "duel", label: "Duel" },
  { key: "competitor", label: "Competitor" },
  { key: "brand", label: "Brand kit" },
  { key: "export", label: "Export" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function ToolsPage() {
  const workspace = useWorkspace();
  const [tab, setTab] = useState<TabKey>("calendar");
  const [startDate, setStartDate] = useState("");
  const [scores, setScores] = useState<Record<string, { a: number; b: number }>>({});
  const [captionA, setCaptionA] = useState("");
  const [captionB, setCaptionB] = useState("");
  const [ad, setAd] = useState("");
  const [competitor, setCompetitor] = useState<CompetitorView | null>(null);
  const [competitorSource, setCompetitorSource] = useState<"live" | "saved" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dashboard = workspace.dashboard;
  const isSample = dashboard !== null && workspace.input.trim() === SAMPLE_INPUT.trim();

  const calendar = useMemo<CalendarItem[]>(() => {
    if (!dashboard || !startDate) return [];
    const start = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return [];
    return buildCalendar(dashboard, start);
  }, [dashboard, startDate]);

  const rubric: Rubric[] = CRITERIA.map((criterion) => ({
    criterion,
    a: scores[criterion]?.a ?? 0,
    b: scores[criterion]?.b ?? 0,
    note: "",
  }));
  const totals = weightedTotals(rubric);
  const duelWinner = winner(totals.a, totals.b);

  const brandName = workspace.profile.businessName || dashboard?.profile.businessName || "MarketMate";
  const category = workspace.profile.category || dashboard?.profile.category || "cafe";
  const palette = pickPalette(category, brandName);
  const primaryHex = palette.swatches.find((s) => s.role === "primary")?.hex ?? "#10B981";
  const surfaceHex = palette.swatches.find((s) => s.role === "surface")?.hex ?? "#F9FAFB";
  const inkHex = palette.swatches.find((s) => s.role === "ink")?.hex ?? "#111827";
  const surfaceContrast = contrast(inkHex, surfaceHex);
  const primaryContrast = contrast(inkHex, primaryHex);

  function setScore(criterion: string, side: "a" | "b", value: number) {
    const safe = Number.isFinite(value) ? Math.min(10, Math.max(0, value)) : 0;
    setScores((current) => ({
      ...current,
      [criterion]: { a: current[criterion]?.a ?? 0, b: current[criterion]?.b ?? 0, [side]: safe },
    }));
  }

  function usePlanCaptions() {
    setCaptionA(dashboard?.captions[0]?.text ?? "");
    setCaptionB(dashboard?.captions[1]?.text ?? "");
  }

  async function analyzeCompetitor() {
    const business = workspace.input.trim();
    if (!business) {
      setError("Build a plan first so the analysis has a business to compare against.");
      return;
    }
    if (!ad.trim()) {
      setError("Paste a competitor ad.");
      return;
    }
    setError("");
    setBusy(true);
    setCompetitor(null);
    setCompetitorSource("");
    try {
      const demo =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("demo");
      if (demo) {
        if (ad.trim() !== SAMPLE_COMPETITOR_AD.trim()) {
          setError("In demo mode only the sample ad is analyzed. Use the sample ad button.");
          return;
        }
        const normalized = normalizeCompetitor(COMPETITOR_FALLBACK);
        setCompetitor(normalized);
        setCompetitorSource("saved");
        return;
      }

      const response = await fetch("/api/competitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business, ad }),
      });
      const payload: unknown = await response.json();
      const body = record(payload);
      if (!response.ok) {
        throw new Error(typeof body?.error === "string" ? body.error : "The request failed.");
      }
      const normalized = normalizeCompetitor(body?.data);
      if (!normalized) throw new Error("The reply was not a usable analysis.");
      setCompetitor(normalized);
      setCompetitorSource(body?.source === "saved" ? "saved" : "live");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Tools"
        title="The rest of the kit"
        description="Calendar, caption duel, competitor analysis, brand kit and export. All still here, all local unless you explicitly ask the model."
      />
      {isSample ? <SampleBadge label="Sample plan" /> : null}

      <div
        className="flex flex-wrap gap-1 rounded-full bg-secondary/50 p-1"
        role="tablist"
        aria-label="Tools"
      >
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              tab === item.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "calendar" ? (
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Content calendar
          </h2>
          {!dashboard ? (
            <Notice tone="info">Generate a plan to build a calendar from its captions and campaigns.</Notice>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="calendar-start"
                    className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
                  >
                    Start date
                  </label>
                  <Input
                    id="calendar-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-10 w-48 rounded-xl border-border bg-background/60"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStartDate(new Date().toISOString().slice(0, 10))}
                  className="h-10 rounded-full px-4 text-sm"
                >
                  Use today
                </Button>
                <Button
                  type="button"
                  disabled={calendar.length === 0}
                  onClick={() =>
                    download(
                      "marketmate-calendar.ics",
                      "text/calendar;charset=utf-8",
                      toIcs(calendar, "MarketMate content calendar")
                    )
                  }
                  className="h-10 rounded-full px-4 text-sm font-bold"
                >
                  Download .ics
                </Button>
              </div>

              {!startDate ? (
                <Notice tone="info">Choose a start date to place the plan on a calendar.</Notice>
              ) : calendar.length === 0 ? (
                <Notice tone="info">This plan has no captions, campaign steps or offers to schedule.</Notice>
              ) : (
                <ol className="space-y-3">
                  {Array.from(new Set(calendar.map((item) => item.date))).map((date) => (
                    <li key={date} className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                        {new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </h3>
                      <ul className="space-y-2">
                        {calendar
                          .filter((item) => item.date === date)
                          .map((item) => (
                            <li
                              key={item.id}
                              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border border-border/70 bg-background/40 px-3 py-2"
                            >
                              <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                                {item.time}
                              </span>
                              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                                {item.kind}
                              </span>
                              <span className="text-sm text-foreground">{item.title}</span>
                              <span className="text-xs text-muted-foreground">{item.channel}</span>
                            </li>
                          ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </Panel>
      ) : null}

      {tab === "duel" ? (
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Caption duel
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Score both captions from 0 to 10 on each criterion. The weighted total is computed
            here, and it is a craft critique, not a performance prediction.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="duel-a" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Caption A
              </label>
              <Textarea
                id="duel-a"
                value={captionA}
                onChange={(e) => setCaptionA(e.target.value)}
                rows={4}
                className="rounded-xl border-border bg-background/60"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="duel-b" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Caption B
              </label>
              <Textarea
                id="duel-b"
                value={captionB}
                onChange={(e) => setCaptionB(e.target.value)}
                rows={4}
                className="rounded-xl border-border bg-background/60"
              />
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={usePlanCaptions}
            disabled={!dashboard}
            className="h-9 rounded-full px-4 text-sm"
          >
            Use the first two plan captions
          </Button>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Criterion</th>
                  <th className="py-2 pr-3 font-semibold">A</th>
                  <th className="py-2 font-semibold">B</th>
                </tr>
              </thead>
              <tbody>
                {CRITERIA.map((criterion) => (
                  <tr key={criterion} className="border-b border-border/50">
                    <td className="py-2 pr-3 text-foreground">{criterion}</td>
                    <td className="py-2 pr-3">
                      <Input
                        aria-label={`Caption A ${criterion} score`}
                        type="number"
                        min={0}
                        max={10}
                        step={1}
                        value={scores[criterion]?.a ?? 0}
                        onChange={(e) => setScore(criterion, "a", Number(e.target.value))}
                        className="h-9 w-20 rounded-lg border-border bg-background/60 tabular-nums"
                      />
                    </td>
                    <td className="py-2">
                      <Input
                        aria-label={`Caption B ${criterion} score`}
                        type="number"
                        min={0}
                        max={10}
                        step={1}
                        value={scores[criterion]?.b ?? 0}
                        onChange={(e) => setScore(criterion, "b", Number(e.target.value))}
                        className="h-9 w-20 rounded-lg border-border bg-background/60 tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-background/40 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">A weighted</p>
              <p className="text-2xl font-bold tabular-nums text-foreground">{totals.a.toFixed(2)}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/40 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">B weighted</p>
              <p className="text-2xl font-bold tabular-nums text-foreground">{totals.b.toFixed(2)}</p>
            </div>
            <div className="rounded-2xl border border-primary/40 bg-primary/10 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Winner</p>
              <p className="font-display text-2xl uppercase tracking-tight text-primary">
                {duelWinner === "Tie" ? "Tie" : `${duelWinner} wins`}
              </p>
            </div>
          </div>
        </Panel>
      ) : null}

      {tab === "competitor" ? (
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Competitor ad analysis
            </h2>
            {competitorSource === "saved" ? <SampleBadge label="Sample analysis" /> : null}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Paste one competitor ad. The analysis is limited to that text; counter-ads may only
            use facts from your own plan.
          </p>
          <Textarea
            aria-label="Competitor ad text"
            value={ad}
            onChange={(e) => setAd(e.target.value.slice(0, 3000))}
            rows={4}
            placeholder="Paste the competitor ad here"
            className="rounded-xl border-border bg-background/60"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={analyzeCompetitor}
              disabled={busy}
              className="h-10 rounded-full px-5 text-sm font-bold"
            >
              {busy ? "Analyzing…" : "Analyze ad"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAd(SAMPLE_COMPETITOR_AD);
                setError("");
              }}
              className="h-10 rounded-full px-4 text-sm"
            >
              Use sample ad
            </Button>
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}

          {competitor ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border/70 bg-background/40 p-4">
                <p className="text-sm leading-relaxed text-foreground">{competitor.adSummary}</p>
                {competitor.angle ? (
                  <p className="mt-2 text-xs text-muted-foreground">Angle: {competitor.angle}</p>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Strengths
                  </h3>
                  <ul className="mt-1 space-y-1 text-sm text-foreground">
                    {competitor.strengths.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Weaknesses
                  </h3>
                  <ul className="mt-1 space-y-1 text-sm text-foreground">
                    {competitor.weaknesses.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {competitor.opportunities.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Opportunities
                  </h3>
                  <ul className="space-y-2">
                    {competitor.opportunities.map((item) => (
                      <li key={item.title} className="rounded-xl border border-border/70 bg-background/40 p-3">
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.why}</p>
                        <p className="text-xs text-primary">{item.howToWin}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {competitor.counterAds.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Counter-ads
                  </h3>
                  <ul className="space-y-2">
                    {competitor.counterAds.map((item, index) => (
                      <li
                        key={`${item.platform}-${index}`}
                        className="space-y-1 rounded-xl border border-border/70 bg-background/40 p-3"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                          {item.platform} · {item.angle}
                        </p>
                        <p className="text-sm leading-relaxed text-foreground">{item.text}</p>
                        {item.hashtags.length > 0 ? (
                          <p className="text-xs text-muted-foreground">{item.hashtags.join(" ")}</p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">{item.whyItWins}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </Panel>
      ) : null}

      {tab === "brand" ? (
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Brand kit
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            A starting palette chosen deterministically from the category and name. It is a
            starting point, not a finished identity.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border font-display text-2xl uppercase"
              style={{ background: primaryHex, color: inkHex }}
              aria-label={`Monogram ${monogram(brandName)}`}
            >
              {monogram(brandName)}
            </div>
            <div>
              <p className="font-semibold text-foreground">{brandName}</p>
              <p className="text-xs text-muted-foreground">{palette.name} · {category}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {palette.swatches.map((swatch) => (
              <div key={swatch.hex} className="space-y-1">
                <div
                  className="h-16 rounded-xl border border-border"
                  style={{ background: swatch.hex }}
                />
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {swatch.role}
                </p>
                <p className="text-xs tabular-nums text-foreground">{swatch.hex}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-border/70 bg-background/40 p-3 text-sm">
              Ink on surface: <strong className="text-foreground">{surfaceContrast.toFixed(2)}:1</strong> ·{" "}
              {wcagLevel(surfaceContrast)}
            </div>
            <div className="rounded-xl border border-border/70 bg-background/40 p-3 text-sm">
              Ink on primary: <strong className="text-foreground">{primaryContrast.toFixed(2)}:1</strong> ·{" "}
              {wcagLevel(primaryContrast)}
            </div>
          </div>
          <div>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Font pairings
            </h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {FONT_PAIRINGS.map((pairing) => (
                <li key={pairing.name} className="rounded-xl border border-border/70 bg-background/40 p-3">
                  <p className="font-semibold text-foreground">{pairing.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Display {pairing.display} · Body {pairing.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      ) : null}

      {tab === "export" ? (
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Export
          </h2>
          {!dashboard ? (
            <Notice tone="info">Generate a plan to export it.</Notice>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Downloads stay on your device. The plan export includes the dashboard; the
                calendar export uses the start date selected in the Calendar tab.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() =>
                    download("marketmate-plan.md", "text/markdown;charset=utf-8", toMarkdown({ dashboard }))
                  }
                  className="h-10 rounded-full px-4 text-sm font-bold"
                >
                  Download Markdown
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    download(
                      "marketmate-plan.json",
                      "application/json;charset=utf-8",
                      toJson({ dashboard, calendar })
                    )
                  }
                  className="h-10 rounded-full px-4 text-sm"
                >
                  Download JSON
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    download(
                      "marketmate-captions.csv",
                      "text/csv;charset=utf-8",
                      toCsv(captionsToRows(dashboard))
                    )
                  }
                  className="h-10 rounded-full px-4 text-sm"
                >
                  Download captions CSV
                </Button>
              </div>
            </>
          )}
        </Panel>
      ) : null}
    </div>
  );
}
