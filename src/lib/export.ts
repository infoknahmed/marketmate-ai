// Pure export helpers.

export type Plan = { dashboard: any; voice?: unknown; startDate?: string; moves?: Record<string, string> };

export function toMarkdown(plan: any): string {
  const d = plan?.dashboard ?? plan;
  const lines: string[] = [];
  lines.push("# Marketing Plan");
  lines.push("");
  if (d?.profile) {
    lines.push("## Brand profile");
    lines.push("");
    lines.push(`**${d.profile.businessName ?? ""}** — ${d.profile.category ?? ""}`);
    if (d.profile.location) lines.push(`Location: ${d.profile.location}`);
    if (d.profile.tagline) lines.push(`Tagline: ${d.profile.tagline}`);
    if (d.profile.brandVoice) lines.push(`Voice: ${d.profile.brandVoice}`);
    if (Array.isArray(d.profile.strengths)) {
      lines.push("");
      lines.push("Strengths:");
      for (const s of d.profile.strengths) lines.push(`- ${s}`);
    }
    lines.push("");
  }
  if (Array.isArray(d?.audiences)) {
    lines.push("## Audiences");
    lines.push("");
    for (const a of d.audiences) {
      lines.push(`### ${a.name} (${a.type})`);
      lines.push(a.description ?? "");
      lines.push(`Platforms: ${(a.platforms ?? []).join(", ")}`);
      lines.push(`Motivation: ${a.motivation ?? ""}`);
      lines.push(`Best offer: ${a.bestOffer ?? ""}`);
      lines.push("");
    }
  }
  if (Array.isArray(d?.captions)) {
    lines.push("## Captions");
    lines.push("");
    for (const c of d.captions) {
      lines.push(`### ${c.platform} — ${c.goal}`);
      lines.push(c.text ?? "");
      if (Array.isArray(c.hashtags) && c.hashtags.length) lines.push(c.hashtags.join(" "));
      lines.push(`Audience: ${c.audience ?? ""} | Best time: ${c.bestTime ?? ""}`);
      lines.push("");
    }
  }
  if (Array.isArray(d?.campaigns)) {
    lines.push("## Campaigns");
    lines.push("");
    for (const c of d.campaigns) {
      lines.push(`### ${c.name} (${c.durationDays} days)`);
      lines.push(c.goal ?? "");
      lines.push(`Impact: ${c.impact} | Effort: ${c.effort}`);
      lines.push("Steps:");
      for (const s of c.steps ?? []) lines.push(`- [ ] ${s.when}: ${s.action}`);
      lines.push(`Offer: ${c.offer ?? ""}`);
      lines.push(`Success: ${c.successMetric ?? ""}`);
      lines.push("");
    }
  }
  if (Array.isArray(d?.offers)) {
    lines.push("## Offers");
    lines.push("");
    for (const o of d.offers) {
      lines.push(`- **${o.title}** (${o.type}): ${o.details} — for ${o.audience}`);
    }
    lines.push("");
  }
  if (d?.analytics) {
    lines.push("## Scorecard");
    lines.push("");
    for (const s of d.analytics.scorecard ?? []) {
      lines.push(`- ${s.area}: ${s.score}/100 — ${s.note}`);
    }
    lines.push("");
  }
  if (Array.isArray(d?.improvements)) {
    lines.push("## Next best actions");
    lines.push("");
    for (const m of d.improvements) {
      lines.push(`- [ ] ${m.title} (${m.priority} priority, ${m.effort} effort): ${m.how}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function toCsv(rows: string[][]): string {
  const escape = (v: unknown) => {
    const s = String(v ?? "");
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const body = rows.map((r) => r.map(escape).join(",")).join("\r\n");
  return "\uFEFF" + body + "\r\n";
}

export function captionsToRows(dashboard: any): string[][] {
  const rows: string[][] = [["Platform", "Goal", "Audience", "Text", "Hashtags", "Best time"]];
  for (const c of dashboard?.captions ?? []) {
    rows.push([
      c.platform ?? "",
      c.goal ?? "",
      c.audience ?? "",
      c.text ?? "",
      (c.hashtags ?? []).join(" "),
      c.bestTime ?? "",
    ]);
  }
  return rows;
}

export function calendarToRows(items: any[]): string[][] {
  const rows: string[][] = [["Date", "Time", "Channel", "Title", "Detail", "Kind"]];
  for (const it of items ?? []) {
    rows.push([it.date ?? "", it.time ?? "", it.channel ?? "", it.title ?? "", it.detail ?? "", it.kind ?? ""]);
  }
  return rows;
}

export function toJson(plan: any): string {
  const obj = {
    schema: "marketmate.plan.v1",
    exportedAt: new Date().toISOString(),
    dashboard: plan?.dashboard ?? plan,
    voice: plan?.voice,
    calendar: plan?.calendar,
  };
  return JSON.stringify(obj, null, 2);
}

export function download(filename: string, mime: string, content: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}