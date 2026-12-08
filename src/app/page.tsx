"use client";

import { useCallback, useEffect, useState } from "react";
import { usePlan } from "@/hooks/use-plan";
import { SAMPLE_INPUT } from "@/lib/sample";
import { FALLBACK } from "@/lib/fallback";
import type { Dashboard } from "@/lib/types";
import { STAGES } from "@/hooks/use-plan";
import { parseBestTime } from "@/lib/calendar";
import { weightedTotals, winner } from "@/lib/duel";
import { pickPalette, monogram, contrast, wcagLevel } from "@/lib/brand-kit";
import { toCsv, toJson } from "@/lib/export";

const GLASS = "glassmorphism";
function GlassCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={GLASS + " p-4 rounded-lg " + className}>{children}</div>;
}
const RISE = "rise-up";

const NAV_ITEMS = [
  { key: "overview", label: "Plan", description: "Business profile & goals" },
  { key: "captions", label: "Captions", description: "AI-generated captions" },
  { key: "audience", label: "Audience", description: "Customer groups & personas" },
  { key: "campaigns", label: "Campaigns", description: "Marketing campaigns & offers" },
  { key: "simulator", label: "Simulator", description: "Growth projections & scenarios" },
  { key: "calendar", label: "Calendar", description: "Content calendar & scheduling" },
  { key: "duel", label: "Duel", description: "Caption battle & scoring" },
  { key: "competitor", label: "Competitor", description: "Competitor ad analysis" },
  { key: "brand", label: "Brand Kit", description: "Palette, monogram, WCAG checks" },
  { key: "export", label: "Export", description: "Markdown, CSV, JSON download" },
];

function arr<T>(x?: T[] | null): T[] {
  return x != null ? (Array.isArray(x) ? x : [x]) : [];
}

export default function Page() {
  const plan = usePlan();
  const { input, setInput, data, setData, source, setSource, loading, stage, error, setError, lastInput, setLastInput, run, loadSample } = plan;
  const [active, setActive] = useState<string>("overview");

  // ?demo=1 loads sample on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("demo")) {
      loadSample();
    }
  }, [loadSample]);

  // Handle view param from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("view");
    if (q && NAV_ITEMS.some((n) => n.key === q)) {
      setActive(q);
    }
  }, [setActive]);

  // Command palette Ctrl+K
  const [showPalette, setShowPalette] = useState(false);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setShowPalette(true);
      }
      if (e.key === "Escape") {
        setShowPalette(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleRun = useCallback(
    async (text: string) => {
      if (!text.trim() || loading) return;
      await run(text);
    },
    [loading, run]
  );

  // --- Views ---

  function OverviewView() {
    const scorecard = arr(data?.analytics?.scorecard);
    const health = scorecard.length
      ? Math.round(scorecard.reduce((a, c) => a + (Number(c.score) || 0), 0) / scorecard.length)
      : Math.round(Number(data?.analytics?.healthScore) || 0);
    const captions = arr(data?.captions);
    const simChannels = Array.from(
      new Set(arr(data?.campaigns).flatMap((c) => arr(c?.channels).filter((ch) => typeof ch === "string")))
    );

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Overview</h2>
        <p className="text-muted-foreground mb-4">
          Welcome to MarketMate AI. Connect your business description or load the sample to get started.
        </p>
        {data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <GlassCard className="bg-primary text-primary-foreground rounded-2xl p-4 flex-col gap-2">
              <h3 className="text-xs font-medium uppercase tracking-wider mb-1">Health Score</h3>
              <p className="text-2xl font-bold">{health}</p>
            </GlassCard>
            {captions.length > 0 && (
              <GlassCard className="bg-secondary text-white rounded-2xl p-4 flex-col gap-2">
                <h3 className="text-xs font-medium uppercase tracking-wider mb-1">Captions Generated</h3>
                <p className="text-lg font-bold">{captions.length} captions</p>
              </GlassCard>
            )}
            {simChannels.length > 0 && (
              <GlassCard className="bg-card text-muted-foreground rounded-2xl p-4 flex-col gap-2">
                <h3 className="text-xs font-medium uppercase tracking-wider mb-1">Channels</h3>
                <p className="text-lg font-bold">{simChannels.length} channels</p>
              </GlassCard>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Load a business description to see overview metrics.</p>
        )}
      </section>
    );
  }

  function CaptionsView() {
    const captions = arr(data?.captions);

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Captions</h2>
        {loading ? (
          <p className="text-muted-foreground">Generating captions…</p>
        ) : data == null ? (
          <p className="text-muted-foreground text-sm">Enter a business description above.</p>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {captions.map((c, i) => (
              <div key={i} className="glassmorphism p-3 rounded border">
                <p className="text-muted-foreground">{c.text}</p>
              </div>
            ))}
          </div>
        )}
        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
        <div className="mt-4 flex gap-2">
          <input
            value={lastInput || ""}
            onChange={(e) => setLastInput(e.target.value)}
            className="flex-1 border rounded p-2 focus-outline"
            placeholder="Describe your business…"
            onKeyDown={(e) => e.key === "Enter" && handleRun(lastInput || "")}
          />
          <button
            onClick={() => handleRun(lastInput || "")}
            className="btn-primary h-20 w-full rounded-full"
            disabled={!lastInput || lastInput.trim().length === 0}
          >
            Generate
          </button>
        </div>
      </section>
    );
  }

  function AudienceView() {
    const audiences = arr(data?.audiences);

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Audience</h2>
        {data == null ? (
          <p className="text-muted-foreground text-sm">Enter a business description to see audience insights.</p>
        ) : (
          <div className="space-y-3">
            {audiences.map((a, i) => (
              <div key={i} className="glassmorphism p-3 rounded border">
                <p className="font-medium text-white">{a.name || `Segment ${i + 1}`}</p>
                <p className="text-muted-foreground small">{a.description || ""}</p>
              </div>
            ))}
          </div>
        )}
        <p className="text-muted-foreground text-sm small mt-2">
          Audience insights are derived from your business description.
        </p>
      </section>
    );
  }

  function CampaignsView() {
    const campaigns = arr(data?.campaigns);

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Campaigns</h2>
        {data == null ? (
          <p className="text-muted-foreground text-sm">Enter a business description to see campaign ideas.</p>
        ) : (
          <div className="space-y-3">
            {campaigns.map((c, i) => (
              <div key={i} className="glassmorphism p-3 rounded border">
                <h3 className="font-medium text-white">{c.name || `Campaign ${i + 1}`}</h3>
                <p className="text-muted-foreground small">{c.goal || ""}</p>
                {c.channels && c.channels.length > 0 && (
                  <p className="text-muted-foreground small">Channels: {c.channels.join(", ")}</p>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-muted-foreground text-sm small mt-2">
          Campaign ideas derive from your business description.
        </p>
      </section>
    );
  }

  function Simulator() {
    const channels = Array.from(
      new Set(arr(data?.campaigns).flatMap((c) => arr(c?.channels).filter((ch) => typeof ch === "string")))
    );

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Simulator</h2>
        <p className="text-muted-foreground mb-4">
          Projected growth based on {channels.length} active channel(s).
        </p>
        {STAGES.map((s, i) => (
          <div key={i} className="glassmorphism p-3 rounded border mb-2">
            <h3 className="text-sm text-muted-foreground uppercase tracking-wider mb-1">{s}</h3>
            <p className="text-muted-foreground">{i < stage ? "Completed" : "In progress"}</p>
          </div>
        ))}
        <p className="text-muted-foreground text-sm mt-2">
          Stage progress is driven by the AI analysis of your business.
        </p>
      </section>
    );
  }

  function CalendarView() {
    const { days, time } = parseBestTime("Weekdays, 9:00 AM");

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Content Calendar</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <GlassCard>
            <h3 className="text-sm text-muted-foreground uppercase tracking-wider mb-2">Suggested Time</h3>
            <p className="text-2xl font-bold text-white font-display uppercase tracking-tight">{time || "—"}</p>
          </GlassCard>
          {days !== null && days.length > 0 && (
            <GlassCard>
              <h3 className="text-sm text-muted-foreground uppercase tracking-wider mb-2">Days</h3>
              <p className="text-muted-foreground">
                {days.length === 7
                  ? "Every day"
                  : days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ")}
              </p>
            </GlassCard>
          )}
        </div>
        <p className="text-muted-foreground text-sm mt-4">
          Use the schedule planner to set posting times and generate an iCalendar file.
        </p>
      </section>
    );
  }

  function DuelView() {
    const rubric: any = [
      { criterion: "Hook", a: 8, b: 7, note: "" },
      { criterion: "Clarity", a: 7, b: 8, note: "" },
      { criterion: "Call to action", a: 6, b: 6, note: "" },
      { criterion: "Emotional pull", a: 5, b: 9, note: "" },
      { criterion: "Platform fit", a: 6, b: 6, note: "" },
      { criterion: "Brand fit", a: 7, b: 7, note: "" },
    ] as const;

    const totals = weightedTotals(rubric);
    const win = winner(totals.a, totals.b);

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Caption Duel</h2>
        <p className="text-muted-foreground mb-4">
          Two captions scored against six criteria. Winner: <strong className="font-bold">{win}</strong>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <GlassCard>
            <h3 className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Caption A</h3>
            <p className="text-3xl font-bold">{totals.a}</p>
          </GlassCard>
          <GlassCard>
            <h3 className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Caption B</h3>
            <p className="text-3xl font-bold">{totals.b}</p>
          </GlassCard>
        </div>
        <GlassCard className="mt-4">
          <h3 className="text-sm text-muted-foreground uppercase tracking-wider mb-2">Result</h3>
          <p className="text-2xl font-bold">{win === "Tie" ? "Tie" : win === "A" ? "A wins" : "B wins"}</p>
        </GlassCard>
      </section>
    );
  }

  function CompetitorView() {
    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Competitor Ad Analysis</h2>
        <p className="text-muted-foreground mb-4">
          Enter a business description to analyze competitor ad copy and positioning.
        </p>
        <p className="text-muted-foreground text-sm small">
          Uses the competitor ad API route with saved-sample fallback (source: "saved").
        </p>
      </section>
    );
  }

  function BrandKitView() {
    const primary = pickPalette("cafe", "MarketMate");
    const mono = monogram("MarketMate");
    const c = contrast("#1e293b", "#f1f5f9");
    const wc = wcagLevel(4.5);

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Brand Kit</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <GlassCard>
            <div className="h-12 rounded-md mb-3" style={{ background: primary.swatches[0].hex }}></div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{primary.name}</p>
          </GlassCard>
          <GlassCard>
            <div className="h-12 rounded-md mb-3" style={{ background: primary.swatches[1].hex }}></div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{primary.swatches[1].role}</p>
          </GlassCard>
          <GlassCard>
            <div className="h-12 rounded-md mb-3" style={{ background: primary.swatches[2].hex }}></div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{primary.swatches[2].role}</p>
          </GlassCard>
          <GlassCard>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Monogram</p>
            <p className="font-mono text-lg">{mono}</p>
          </GlassCard>
          <GlassCard>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">WCAG Contrast</p>
            <p className="font-mono text-lg">{c >= 4.5 ? "AA" : "FAIL"}</p>
          </GlassCard>
          <GlassCard>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">WCAG Level</p>
            <p className="font-mono text-lg">{wc}</p>
          </GlassCard>
        </div>
      </section>
    );
  }

  function ExportView() {
    const csv = toCsv(arr(data?.captions).map((x: any) => [String(x)]));
    const json = toJson({ dashboard: data });

    return (
      <section className={`${GLASS} ${RISE} space-y-3 p-6`}>
        <h2 className="text-xl font-semibold text-white font-display uppercase tracking-tight mb-4">Export</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <GlassCard>
            <h3 className="text-xs text-muted-foreground uppercase tracking-wider mb-2">CSV</h3>
            <pre className="text-xs text-muted-foreground overflow-auto">{csv || "—"}</pre>
            <button className="btn-secondary mt-2 w-full">Copy CSV</button>
          </GlassCard>
          <GlassCard>
            <h3 className="text-xs text-muted-foreground uppercase tracking-wider mb-2">JSON</h3>
            <pre className="text-xs text-muted-foreground overflow-auto">{json || "—"}</pre>
            <button className="btn-secondary mt-2 w-full">Copy JSON</button>
          </GlassCard>
        </div>
        <p className="text-muted-foreground text-sm small mt-4">
          Exported data includes the full dashboard with profile, captions, campaigns, and analytics.
        </p>
      </section>
    );
  }

  const ViewMap: Record<string, React.FC> = {
    overview: OverviewView,
    captions: CaptionsView,
    audience: AudienceView,
    campaigns: CampaignsView,
    simulator: Simulator,
    calendar: CalendarView,
    duel: DuelView,
    competitor: CompetitorView,
    brand: BrandKitView,
    export: ExportView,
  };

  const ViewComponent = ViewMap[active] || OverviewView;

  // --- Shell ---

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* TopBar */}
      <header className={`${GLASS} ${RISE} fixed top-0 left-0 right-0 z-30 border-b border-border/50`}>
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-white font-display uppercase tracking-tight">MarketMate AI</h1>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowPalette(true)}
              className="p-2 rounded hover:bg-border/30 transition-colors"
              aria-label="Open command palette (Ctrl+K)"
            >
              ↦
            </button>
            <button
              onClick={loadSample}
              className="btn-secondary text-sm"
              disabled={loading}
            >
              Load Sample
            </button>
          </div>
        </div>
      </header>

      {/* Sidebar (desktop) */}
      <nav className={`${GLASS} ${RISE} fixed left-0 top-14 h-screen w-64 border-r border-border/50 overflow-y-auto z-20 hidden md:block`}>
        <ul className="p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.key;
            return (
              <li key={item.key}>
                <button
                  onClick={() => setActive(item.key)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground rounded-full"
                      : "text-muted-foreground hover:bg-border/30 hover:text-white"
                  }`}
                  aria-pressed={isActive}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* MobileNav */}
      <button
        className="md:hidden fixed bottom-4 right-4 rounded-full bg-white/10 backdrop-blur p-2 z-30"
        aria-label="Open navigation"
        onClick={() => setShowPalette(true)}
      >
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
        </svg>
      </button>

      {/* Command Palette */}
      {showPalette && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center pt-20"
          onClick={() => setShowPalette(false)}
        >
          <div
            className={`${GLASS} ${RISE} w-full max-w-md rounded-lg border border-border/50 shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-border/50">
              <input
                autoFocus
                className="w-full bg-transparent outline-none text-white"
                placeholder="Search commands…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const match = NAV_ITEMS.find((n) => n.label.toLowerCase().includes((e.target as HTMLInputElement).value.toLowerCase()));
                    if (match) setActive(match.key);
                    setShowPalette(false);
                  }
                }}
              />
            </div>
            <ul className="max-h-64 overflow-y-auto p-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <button
                    onClick={() => {
                      setActive(item.key);
                      setShowPalette(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-md hover:bg-border/30 transition-colors text-sm"
                  >
                    {item.label}
                    <span className="text-xs text-muted-foreground ml-2">{item.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="md:ml-64 min-h-screen pt-14 atmosphere">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {loading && (
            <div className="mb-4">
              <p className="text-muted-foreground text-sm">{STAGES[stage] || "Working…"}</p>
              <div className="h-1 bg-border/30 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${((stage + 1) / STAGES.length) * 100}%` }}
                />
              </div>
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}
          <ViewComponent />
        </div>
      </main>
    </div>
  );
}

