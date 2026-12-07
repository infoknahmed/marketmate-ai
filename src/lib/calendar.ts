// Deterministic content calendar. Pure functions, no React, no network.

export type CalendarItem = {
  id: string;
  date: string; // ISO yyyy-mm-dd
  time: string; // HH:MM 24h
  channel: string;
  title: string;
  detail: string;
  kind: "post" | "campaign" | "offer" | "review";
  source: string;
};

const DAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const DAY_SHORT = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function hashId(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return `ci-${Math.abs(h).toString(36)}`;
}

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function parseBestTime(text: string): { days: number[] | null; time: string | null } {
  const t = String(text ?? "").trim();
  if (!t) return { days: null, time: null };

  // Split on comma or space-separated
  const lower = t.toLowerCase();

  // Days
  let days: number[] | null = null;
  if (/\bdaily\b/.test(lower)) {
    days = [0, 1, 2, 3, 4, 5, 6];
  } else if (/\bweekdays\b/.test(lower)) {
    days = [0, 1, 2, 3, 4];
  } else if (/\bweekends\b/.test(lower)) {
    days = [5, 6];
  } else {
    const found: number[] = [];
    for (let i = 0; i < DAY_NAMES.length; i++) {
      const name = DAY_NAMES[i];
      const short = DAY_SHORT[i];
      const reName = new RegExp(`\\b${name}\\b`, "i");
      const reShort = new RegExp(`\\b${short}\\b`, "i");
      if (reName.test(lower) || reShort.test(lower)) found.push(i);
    }
    if (found.length > 0) days = found;
  }

  // Time: "1:00 PM", "13:00", "1 PM"
  let time: string | null = null;
  const m12 = t.match(/(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)/);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const min = m12[2];
    const ampm = m12[3].toUpperCase();
    if (ampm === "PM" && h !== 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    time = `${String(h).padStart(2, "0")}:${min}`;
  } else {
    const m24 = t.match(/\b(\d{1,2}):(\d{2})\b/);
    if (m24) {
      const h = parseInt(m24[1], 10);
      const min = m24[2];
      if (h >= 0 && h <= 23 && parseInt(min, 10) <= 59) {
        time = `${String(h).padStart(2, "0")}:${min}`;
      }
    } else {
      const m12b = t.match(/(\d{1,2})\s*(AM|PM|am|pm)/);
      if (m12b) {
        let h = parseInt(m12b[1], 10);
        const ampm = m12b[2].toUpperCase();
        if (ampm === "PM" && h !== 12) h += 12;
        if (ampm === "AM" && h === 12) h = 0;
        time = `${String(h).padStart(2, "0")}:00`;
      }
    }
  }

  // If nothing parsed, return nulls
  if (days === null && time === null) {
    // check if it was garbage
    if (!/\d/.test(t) && !DAY_NAMES.some((d) => lower.includes(d)) && !DAY_SHORT.some((d) => lower.includes(d))) {
      return { days: null, time: null };
    }
  }

  // Return nulls on unparseable
  // If days couldn't be parsed but time could, days null
  // If time couldn't be parsed but days could, time null
  // If neither, nulls
  return { days, time };
}

export function parseStepWhen(text: string): { from: number; to: number } | null {
  const t = String(text ?? "").trim();
  if (!t) return null;

  // "Week 2"
  const weekMatch = t.match(/week\s*(\d+)/i);
  if (weekMatch) {
    const w = parseInt(weekMatch[1], 10);
    const from = (w - 1) * 7 + 1;
    return { from, to: from + 6 };
  }

  // "Days 2-3" or "Day 2-3"
  const rangeMatch = t.match(/days?\s*(\d+)\s*-\s*(\d+)/i);
  if (rangeMatch) {
    const from = parseInt(rangeMatch[1], 10);
    const to = parseInt(rangeMatch[2], 10);
    if (from >= 1 && to >= from) return { from, to };
  }

  // "Day 1" or "Day 14"
  const singleMatch = t.match(/day\s*(\d+)/i);
  if (singleMatch) {
    const d = parseInt(singleMatch[1], 10);
    if (d >= 1) return { from: d, to: d };
  }

  return null;
}

type Dashboard = {
  profile?: { businessName?: string; category?: string };
  captions?: { platform?: string; text?: string; goal?: string; audience?: string; hashtags?: string[]; bestTime?: string }[];
  campaigns?: { name?: string; goal?: string; durationDays?: number; channels?: string[]; offer?: string; steps?: { when?: string; action?: string }[] }[];
  offers?: { title?: string; type?: string; details?: string; audience?: string; why?: string }[];
};

export function buildCalendar(dashboard: any, startDate: Date): CalendarItem[] {
  const items: CalendarItem[] = [];
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);

  const captions = Array.isArray(dashboard?.captions) ? dashboard.captions : [];
  const campaigns = Array.isArray(dashboard?.campaigns) ? dashboard.campaigns : [];
  const offers = Array.isArray(dashboard?.offers) ? dashboard.offers : [];

  // Track used slots for round-robin fallback: day offset -> count
  const slotCounts: Record<string, number> = {};

  // Captions: first matching weekday on or after start
  const usedDayOffsets = new Set<number>();
  let roundRobinIndex = 0;
  const freeSlots: number[] = [];

  for (let i = 0; i < captions.length; i++) {
    const c = captions[i];
    const bt = parseBestTime(c?.bestTime ?? "");
    let targetDate: Date | null = null;
    let targetTime = bt.time ?? "12:00";

    if (bt.days && bt.days.length > 0) {
      // first matching weekday on or after start
      for (let d = 0; d < 28; d++) {
        const cand = addDays(start, d);
        const dow = (cand.getDay() + 6) % 7; // 0=Monday
        if (bt.days.includes(dow)) {
          targetDate = cand;
          break;
        }
      }
    }

    if (!targetDate) {
      // next free slot round-robin at 12:00
      // find next day offset not used too many times
      while (true) {
        const cand = addDays(start, roundRobinIndex);
        const key = isoDate(cand);
        if ((slotCounts[key] ?? 0) < 3) {
          targetDate = cand;
          slotCounts[key] = (slotCounts[key] ?? 0) + 1;
          break;
        }
        roundRobinIndex++;
        if (roundRobinIndex > 100) {
          targetDate = addDays(start, roundRobinIndex);
          break;
        }
      }
      targetTime = "12:00";
      roundRobinIndex++;
    }

    const id = hashId(`post-${c?.platform ?? ""}-${c?.text ?? ""}-${i}`);
    items.push({
      id,
      date: isoDate(targetDate),
      time: targetTime,
      channel: c?.platform ?? "General",
      title: (c?.goal ?? c?.text ?? "Post").slice(0, 60),
      detail: c?.text ?? "",
      kind: "post",
      source: `caption-${i}`,
    });
  }

  // Campaign steps
  for (let ci = 0; ci < campaigns.length; ci++) {
    const camp = campaigns[ci];
    const steps = Array.isArray(camp?.steps) ? camp.steps : [];
    const durationDays = Number.isFinite(camp?.durationDays) ? camp.durationDays : 14;
    // offer text to match
    const offerText = camp?.offer ?? "";

    for (let si = 0; si < steps.length; si++) {
      const step = steps[si];
      const parsed = parseStepWhen(step?.when ?? "");
      if (!parsed) continue;
      const dayOffset = parsed.from - 1; // 0-based
      const date = addDays(start, dayOffset);
      const id = hashId(`campaign-${camp?.name ?? ""}-${step?.when ?? ""}-${si}`);
      items.push({
        id,
        date: isoDate(date),
        time: "09:00",
        channel: (camp?.channels ?? []).join(", ") || "Campaign",
        title: step?.action ?? step?.when ?? "Campaign step",
        detail: `${camp?.name ?? "Campaign"}: ${step?.action ?? ""}`,
        kind: "campaign",
        source: `campaign-${ci}-step-${si}`,
      });
    }

    // Review item at last day
    const lastDay = durationDays - 1;
    const reviewDate = addDays(start, lastDay);
    const rid = hashId(`review-${camp?.name ?? ""}-${ci}`);
    items.push({
      id: rid,
      date: isoDate(reviewDate),
      time: "17:00",
      channel: "Review",
      title: `Review: ${camp?.name ?? "campaign"}`,
      detail: `Review results of ${camp?.name ?? "campaign"}.`,
      kind: "review",
      source: `campaign-${ci}-review`,
    });
  }

  // Offers: on first day of the campaign that mentions it, or day 1
  for (let oi = 0; oi < offers.length; oi++) {
    const o = offers[oi];
    let targetDay = 0;
    // find campaign that mentions it
    for (let ci = 0; ci < campaigns.length; ci++) {
      const camp = campaigns[ci];
      const offerText = (camp?.offer ?? "").toLowerCase();
      if (offerText && o?.title && offerText.includes(o.title.toLowerCase().split(" ")[0])) {
        targetDay = 0;
        break;
      }
    }
    const date = addDays(start, targetDay);
    const id = hashId(`offer-${o?.title ?? ""}-${oi}`);
    items.push({
      id,
      date: isoDate(date),
      time: "10:00",
      channel: o?.audience ?? "Offer",
      title: o?.title ?? "Offer",
      detail: o?.details ?? "",
      kind: "offer",
      source: `offer-${oi}`,
    });
  }

  // Stable ordering: by date, then time, then kind priority
  const kindOrder: Record<string, number> = { post: 0, campaign: 1, offer: 2, review: 3 };
  items.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.time !== b.time) return a.time < b.time ? -1 : 1;
    return (kindOrder[a.kind] ?? 9) - (kindOrder[b.kind] ?? 9);
  });

  return items;
}

export function toIcs(items: CalendarItem[], calendarName: string): string {
  const lines: string[] = [];
  lines.push("BEGIN:VCALENDAR");
  lines.push("VERSION:2.0");
  lines.push("PRODID:-//MarketMate AI//Content Calendar//EN");
  lines.push(`X-WR-CALNAME:${escapeText(calendarName)}`);

  const now = new Date();
  const stamp = formatIcsDate(now) + "T" + formatIcsTime(now);

  for (const item of items) {
    const uid = `${item.id}@marketmate`;
    const dtStart = `${item.date.replace(/-/g, "")}T${item.time.replace(":", "")}00`;
    // DTEND +30 min
    const [hh, mm] = item.time.split(":").map((x) => parseInt(x, 10));
    let endH = hh;
    let endM = mm + 30;
    if (endM >= 60) {
      endH += Math.floor(endM / 60);
      endM = endM % 60;
    }
    const dtEnd = `${item.date.replace(/-/g, "")}T${String(endH).padStart(2, "0")}${String(endM).padStart(2, "0")}00`;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(foldLine(`SUMMARY:${escapeText(item.title)}`));
    lines.push(foldLine(`DESCRIPTION:${escapeText(item.detail)}`));
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

function escapeText(s: string): string {
  return String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
}

function formatIcsDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function formatIcsTime(d: Date): string {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  return `${h}${m}${s}`;
}

function foldLine(line: string, max = 75): string {
  if (line.length <= max) return line;
  const out: string[] = [];
  let i = 0;
  // First segment up to max
  out.push(line.slice(0, max));
  i = max;
  while (i < line.length) {
    // continuation lines start with a space
    out.push(" " + line.slice(i, i + max - 1));
    i += max - 1;
  }
  return out.join("\r\n");
}