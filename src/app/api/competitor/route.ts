// API route for Competitor Ad Analyzer.

import { NextResponse } from "next/server";
import { callJson } from "@/lib/gemini-json";
import { SAMPLE_COMPETITOR_AD } from "@/lib/competitor-fallback";

export const maxDuration = 30;

export async function POST(req: Request) {
  let business = "";
  let ad = "";

  try {
    const body = await req.json();
    business = String(body?.business ?? "").trim();
    ad = String(body?.ad ?? "").trim();

    if (!business || business.length > 8000) {
      return NextResponse.json(
        { error: "Business description must be 1 to 8000 characters." },
        { status: 400 }
      );
    }
    if (!ad || ad.length > 3000) {
      return NextResponse.json(
        { error: "Ad text must be 1 to 3000 characters." },
        { status: 400 }
      );
    }

    // Sample match: ad.trim() === SAMPLE_COMPETITOR_AD.trim()
    if (ad.trim() === SAMPLE_COMPETITOR_AD.trim()) {
      const fallback = await import("@/lib/competitor-fallback").then((m) => m.COMPETITOR_FALLBACK);
      return NextResponse.json({ data: fallback, source: "saved" });
    }

    const system = `You are a senior competitive-marketing analyst. You receive (1) a small business's description and (2) the text of ONE competitor advertisement. Analyze the ad and write counter-ads for the business.

RULES
1. Base the analysis ONLY on the ad text. Do not invent facts about the competitor, its prices, results or customers. In hook.evidence copy a short phrase (under 12 words) from the ad.
2. Counter-ads may use ONLY facts and offers from the business description, or clearly marked suggestions. Never claim the competitor is worse, never name the competitor, never make unverifiable superiority claims.
3. Be specific and practical for a small team with a small budget.
4. Scores are your assessment of the ad's craft from 0 to 10, each with a one-sentence note.
5. Write in the same language as the input.
6. Return ONLY valid JSON. No markdown, no code fences, no commentary.

SHAPE: {"adSummary":string,"breakdown":{"hook":{"type":"question"|"stat"|"offer"|"story"|"fear"|"social-proof"|"curiosity"|"other","text":string,"evidence":string},"angle":string,"offer":{"description":string|null,"strength":"weak"|"moderate"|"strong"},"cta":{"text":string|null,"clarity":"low"|"medium"|"high"},"tone":string[],"audience":string},"strengths":string[] (2-3),"weaknesses":string[] (2-3),"scores":[{"dimension":"Hook"|"Offer"|"Clarity"|"Emotion"|"Trust","score":number,"note":string}] (exactly 5, in that order),"positioning":{"theirs":string,"yours":string,"gap":string},"opportunities":[{"title":string,"why":string,"howToWin":string}] (exactly 3),"counterAds":[{"platform":"Instagram"|"Facebook"|"WhatsApp"|"X","angle":string,"text":string,"hashtags":string[],"whyItWins":string}] (exactly 3)}`;

    const contents = `BUSINESS:\n${business}\n\nCOMPETITOR AD:\n${ad}`;
    const data = await callJson({ system, contents });

    // Validate shape
    if (!data || typeof data !== "object" || !("adSummary" in data)) {
      throw new Error("invalid shape");
    }

    return NextResponse.json({ data, source: "live" });
  } catch (e) {
    console.error(e);
    if (ad.trim() === SAMPLE_COMPETITOR_AD.trim()) {
      const fallback = await import("@/lib/competitor-fallback").then((m) => m.COMPETITOR_FALLBACK);
      return NextResponse.json({ data: fallback, source: "saved" });
    }
    return NextResponse.json(
      { error: "The AI is unavailable right now." },
      { status: 502 }
    );
  }
}