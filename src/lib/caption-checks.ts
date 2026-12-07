// Deterministic caption checks. Pure functions, no React, no network.

export type CheckStatus = "pass" | "warn" | "fail";

export type CaptionCheck = { label: string; status: CheckStatus; detail: string };

const RANGES: Record<string, [number, number]> = {
  Instagram: [80, 220],
  Facebook: [80, 250],
  WhatsApp: [60, 300],
  X: [1, 280],
};

const HASHTAG_RANGES: Record<string, [number, number]> = {
  Instagram: [3, 8],
  Facebook: [0, 3],
  WhatsApp: [0, 3],
  X: [0, 3],
};

const CTA_VERBS = [
  "buy", "shop", "order", "book", "reserve", "visit", "try", "get", "claim",
  "join", "sign", "subscribe", "download", "learn", "discover", "explore",
  "call", "contact", "reply", "comment", "tag", "share", "follow", "save",
  "start", "grab", "enjoy", "taste", "come", "drop", "dm", "message",
];

function countEmojis(text: string): number {
  try {
    const matches = text.match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu);
    return matches ? matches.length : 0;
  } catch {
    return 0;
  }
}

function countHashtags(text: string): number {
  const matches = text.match(/#[\w\u00C0-\u024F]+/g);
  return matches ? matches.length : 0;
}

function firstSentence(text: string): string {
  const m = text.match(/^[^.!?]*[.!?]?/);
  return (m ? m[0] : text).trim();
}

function avgWordsPerSentence(text: string): number {
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length === 0) return 0;
  const words = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const total = words.reduce((a, b) => a + b, 0);
  return total / sentences.length;
}

function hasQuestionHook(text: string): boolean {
  const fs = firstSentence(text);
  return /\?/.test(fs) || /^(what|why|how|when|where|who|did you|have you|want|need|ready)/i.test(fs);
}

function hasCta(text: string): boolean {
  const lower = text.toLowerCase();
  return CTA_VERBS.some((v) => new RegExp(`\\b${v}\\b`, "i").test(lower));
}

export function checkCaption(text: string, platform: string): CaptionCheck[] {
  const t = String(text ?? "");
  const p = String(platform ?? "");
  const out: CaptionCheck[] = [];

  // Length
  const range = RANGES[p];
  if (range) {
    const len = t.length;
    const [min, max] = range;
    let status: CheckStatus = "pass";
    let detail = `${len} chars (recommended ${min}-${max})`;
    if (len === 0) status = "fail";
    else if (len < min || len > max) status = "warn";
    if (len > max) detail = `${len} chars (over recommended ${max})`;
    out.push({ label: "Length", status, detail });
  } else {
    out.push({ label: "Length", status: "pass", detail: `${t.length} chars` });
  }

  // Hashtag count
  const hr = HASHTAG_RANGES[p];
  const hc = countHashtags(t);
  if (hr) {
    const [min, max] = hr;
    let status: CheckStatus = "pass";
    if (hc < min || hc > max) status = "warn";
    out.push({ label: "Hashtags", status, detail: `${hc} hashtags (recommended ${min}-${max})` });
  } else {
    out.push({ label: "Hashtags", status: "pass", detail: `${hc} hashtags` });
  }

  // Emoji count
  const ec = countEmojis(t);
  let emojiStatus: CheckStatus = "pass";
  if (ec > 4) emojiStatus = "warn";
  out.push({ label: "Emojis", status: emojiStatus, detail: `${ec} emojis (recommended 0-4)` });

  // CTA
  const ctaOk = hasCta(t);
  out.push({
    label: "Call to action",
    status: ctaOk ? "pass" : "warn",
    detail: ctaOk ? "Includes a call-to-action verb" : "No clear call-to-action verb found",
  });

  // Question / curiosity hook in first sentence
  const hookOk = hasQuestionHook(t);
  out.push({
    label: "Hook",
    status: hookOk ? "pass" : "warn",
    detail: hookOk ? "First sentence has a curiosity hook" : "First sentence lacks a question or hook",
  });

  // Readability
  const avg = avgWordsPerSentence(t);
  let readStatus: CheckStatus = "pass";
  if (avg > 20) readStatus = "warn";
  out.push({
    label: "Readability",
    status: readStatus,
    detail: `Average ${avg.toFixed(1)} words per sentence${avg > 20 ? " (warn above 20)" : ""}`,
  });

  return out;
}