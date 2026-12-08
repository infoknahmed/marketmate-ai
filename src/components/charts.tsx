import type { Funnel, TrendPoint } from "@/lib/analytics";
import { formatDelta, formatMoney } from "@/lib/analytics";

const W = 640;
const H = 240;
const PAD = { left: 58, right: 16, top: 16, bottom: 32 };

export function TrendChart({ points, currency = "₹" }: { points: TrendPoint[]; currency?: string }) {
  if (points.length < 2) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Add results for at least two dates to see a trend.
      </p>
    );
  }

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const maxY = Math.max(1, ...points.map((p) => Math.max(p.revenue, p.spend)));
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * plotW;
  const y = (v: number) => PAD.top + plotH - (Math.max(0, v) / maxY) * plotH;

  const line = (key: "revenue" | "spend") =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join(" ");

  const revenueArea = `${line("revenue")} L${x(points.length - 1).toFixed(1)},${
    PAD.top + plotH
  } L${PAD.left},${PAD.top + plotH} Z`;

  const ticks = [0, 0.5, 1].map((t) => ({ v: maxY * t, y: PAD.top + plotH - t * plotH }));
  const dateLabel = (date: string) => {
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return date;
    return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };
  const labelIndexes = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];

  return (
    <figure className="space-y-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Revenue and spend trend across ${points.length} dates`}
        className="h-auto w-full"
      >
        <title>Revenue and spend over time</title>
        <defs>
          <linearGradient id="mm-trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t.v}>
            <line
              x1={PAD.left}
              y1={t.y}
              x2={W - PAD.right}
              y2={t.y}
              stroke="var(--border)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={t.y + 3}
              textAnchor="end"
              fontSize="10"
              fill="var(--muted-foreground)"
            >
              {formatMoney(t.v, currency)}
            </text>
          </g>
        ))}
        <path d={revenueArea} fill="url(#mm-trend-fill)" />
        <path d={line("revenue")} fill="none" stroke="var(--primary)" strokeWidth="2.5" />
        <path
          d={line("spend")}
          fill="none"
          stroke="var(--muted-foreground)"
          strokeWidth="1.8"
          strokeDasharray="5 4"
        />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(i)} cy={y(p.revenue)} r="3" fill="var(--primary)">
            <title>{`${p.date}: ${formatMoney(p.revenue, currency)} revenue`}</title>
          </circle>
        ))}
        {labelIndexes.map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 10}
            textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
            fontSize="10"
            fill="var(--muted-foreground)"
          >
            {dateLabel(points[i].date)}
          </text>
        ))}
      </svg>
      <figcaption className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 rounded-full bg-primary" aria-hidden /> Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 border-t-2 border-dashed border-muted-foreground" aria-hidden />{" "}
          Spend
        </span>
      </figcaption>
    </figure>
  );
}

export function FunnelChart({ funnel, currency = "₹" }: { funnel: Funnel; currency?: string }) {
  const rows = [
    { label: "Impressions", value: funnel.impressions, rate: null as string | null },
    {
      label: "Clicks",
      value: funnel.clicks,
      rate:
        funnel.impressionToClick === null
          ? "Not enough data"
          : `${funnel.impressionToClick.toFixed(1)}% of impressions`,
    },
    {
      label: "Orders",
      value: funnel.orders,
      rate:
        funnel.clickToOrder === null
          ? "Not enough data"
          : `${funnel.clickToOrder.toFixed(1)}% of clicks`,
    },
  ];
  const base = Math.max(1, funnel.impressions);

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const width = Math.max(4, (row.value / base) * 100);
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-medium text-foreground">{row.label}</span>
              <span className="tabular-nums text-muted-foreground">
                {row.value.toLocaleString("en-IN")}
                {row.rate ? ` · ${row.rate}` : ""}
              </span>
            </div>
            <div className="h-7 overflow-hidden rounded-lg bg-secondary/50">
              <div
                className="flex h-full items-center rounded-lg bg-primary/80 px-2 text-[10px] font-bold text-primary-foreground"
                style={{ width: `${width}%` }}
              >
                {width > 18 ? row.label : ""}
              </div>
            </div>
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">
        Clicks and orders are shown against total impressions so the drop-off is visible.
        {funnel.impressions === 0 ? " No impressions recorded yet." : ""} Currency {currency} applies to revenue, not counts.
      </p>
    </div>
  );
}

export function DeltaChip({
  label,
  value,
  invert = false,
}: {
  label: string;
  value: number | null;
  invert?: boolean;
}) {
  const good = value !== null && (invert ? value < 0 : value > 0);
  const bad = value !== null && (invert ? value > 0 : value < 0);
  return (
    <div
      className={`rounded-xl border px-3 py-2 ${
        good
          ? "border-primary/40 bg-primary/10"
          : bad
            ? "border-destructive/40 bg-destructive/10"
            : "border-border bg-secondary/30"
      }`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums text-foreground">
        {formatDelta(value, 1)}
      </p>
    </div>
  );
}
