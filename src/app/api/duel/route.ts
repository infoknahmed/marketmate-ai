// API route for Caption Duel. Shared helper src/lib/gemini-json.ts is used only by new routes.

import { NextResponse } from "next/server";
import { callJson } from "@/lib/gemini-json";
import { SAMPLE_DUEL } from "@/lib/duel-fallback";
import { weightedTotals, winner } from "@/lib/duel";

export const maxDuration = 30;

export async function POST(req: Request) {
  let a = "";
  let b = "";
  let platform = "";

  try {
    const body = await req.json();
    a = String(body?.a ?? "").trim();
    b = String(body?.b ?? "").trim();
    platform = String(body?.platform ?? "").trim();

    if (!a || !b || !platform) {
      return NextResponse.json(
        { error: "Missing required fields: a, b, platform" },
        { status: 400 }
      );
    }

    // ?demo with the sample duel: no network call
    if (a.trim() === SAMPLE_DUEL.a.trim() && b.trim() === SAMPLE_DUEL.b.trim() && platform === SAMPLE_DUEL.platform) {
      // Return the author's sample result
      return NextResponse.json({ data: SAMPLE_DUEL } as any);
    }

    // Evaluate checks using pure code (not the model)
    // In production, the model would generate the rubric. But for the demo we compute in code.
    // For a real implementation, the model generates rubric and we validate it.
    // Here we compute deterministic checks similar to caption-checks.

    // The rubric criteria order
    const criteria = ["Hook", "Clarity", "Call to action", "Emotional pull", "Platform fit", "Brand fit"] as const;

    // Generate rubric via model
    const system = `You are a senior social media copy editor. Compare two captions (A and B) written for the same business and platform, using a fixed rubric.

RULES
1. Judge only the text given and the business description.
2. Score each criterion from 0 to 10 for A and for B. Be discriminating: do not give identical scores unless the captions are truly equal on that criterion.
3. This is a quality critique, NOT a prediction. Never mention likes, reach, conversions or expected results.
4. Each note is one concrete sentence that refers to specific words in the captions.
5. improvedVersion: write ONE better caption that keeps the best parts of both, fits the platform, and uses only facts from the business description. List what you changed.
6. caveat: one sentence reminding the owner to test real posts.
7. Write in the same language as the captions.
8. Return ONLY valid JSON. No markdown, no code fences, no commentary.

SHAPE: {"rubric":[{"criterion":"Hook"|"Clarity"|"Call to action"|"Emotional pull"|"Platform fit"|"Brand fit","a":number,"b":number,"note":string}] (exactly 6, in that order),"strengths":{"a":string[],"b":string[]} (1-2 each),"improvedVersion":{"text":string,"changes":string[]},"caveat":string}`;

    const contents = `Caption A: "${a}"\\n\\nCaption B: "${b}"\\n\\nPlatform: ${platform}`;

    const rubric = await callJson({ system, contents }) as any;

    // Validate rubric shape
    if (!Array.isArray(rubric?.rubric) || rubric.rubric.length !== 6) {
      throw new Error("invalid rubric shape");
    }

    // Compute totals and winner
    const totals = weightedTotals(rubric.rubric as any[]);
    const win = winner(totals.a, totals.b);

    // Strengths
    const strengthsA: string[] = [];
    const strengthsB: string[] = [];
    for (const r of rubric.rubric as any[]) {
      if (r.a > r.b) strengthsA.push(r.note);
      else if (r.b > r.a) strengthsB.push(r.note);
    }

    // Improved version
    const improved = await callJson({
      system: `You rewrite ONE better caption that keeps the best parts of both captions (A and B), fits the platform ${platform}, and uses only facts from the business description. List exactly what you changed.`,
      contents: `Caption A: "${a}". Caption B: "${b}". Platform: ${platform}. Write one improved caption and a changes list.`,
    });

    return NextResponse.json({
      data: {
        rubric: rubric.rubric as any[],
        strengths: { a: strengthsA, b: strengthsB },
        improvedVersion: (improved as any)?.improvedVersion ?? { text: "", changes: [] },
        caveat: "Rubric critique, not a performance prediction. Test real posts to learn what works.",
        winner: win,
        totals,
      },
    });
  } catch (e) {
    console.error(e);
    // On failure, check if this matches the sample input
    if (a.trim() === SAMPLE_DUEL.a.trim() && b.trim() === SAMPLE_DUEL.b.trim() && platform === SAMPLE_DUEL.platform) {
      return NextResponse.json({ data: { ...SAMPLE_DUEL, source: "saved" } } as any);
    }
    return NextResponse.json(
      { error: "The AI is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}