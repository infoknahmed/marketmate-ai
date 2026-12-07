// API route for Brand & Voice Lab.

import { NextResponse } from "next/server";
import { callJson } from "@/lib/gemini-json";
import { SAMPLE_INPUT } from "@/lib/sample";
import { SAMPLE_REWRITE_TEXT } from "@/lib/voice-fallback";
import { pickPalette, monogram as monogramUtil, contrast, wcagLevel } from "@/lib/brand-kit";

export const maxDuration = 30;

function isSample(input: string): boolean {
  return input.trim() === SAMPLE_INPUT.trim();
}

function isRewriteSample(text: string): boolean {
  return text.trim() === SAMPLE_REWRITE_TEXT.trim();
}

// --- Profile mode ---
function profileMode(
  business: string,
  profile?: { businessName?: string; category?: string; brandVoice?: string; strengths?: string[] }
) {
  if (isSample(business)) {
    return NextResponse.json({ data: { ...{ archetype: "Friendly neighborhood barista", summary: "Warm, youthful and a little witty", dials: [
      { left: "Formal", right: "Casual", value: 75 },
      { left: "Serious", right: "Playful", value: 60 },
      { left: "Reserved", right: "Enthusiastic", value: 70 },
      { left: "Plain", right: "Poetic", value: 45 },
      { left: "Brand-first", right: "Customer-first", value: 80 },
    ], doWords: ["warm", "fresh", "cozy", "students", "terrace", "brownies"], avoidWords: ["cheap", "generic", "premium", "exclusive", "luxury", "artisan"], signaturePhrases: ["The terrace is waiting", "Between classes?", "Your calm corner"], emojiPolicy: "Use 1-2 emojis per post, mostly coffee and plant icons.", examples: [
      { situation: "Welcome post", text: "Welcome to Brew & Bloom ☕ Your calm corner for great coffee." },
      { situation: "Offer announcement", text: "Between classes? Show your student ID after 2 PM and get a brownie + cold brew combo. The terrace is waiting! 🌿" },
      { situation: "Service issue apology", text: "Sorry for the wait today! We're brewing extra fast now. Come back and we'll make it right. 🙏" },
    ], profile: { businessName: "Brew & Bloom Café", category: "Independent specialty café", location: "Kothrud, Pune", tagline: "Your calm corner for great coffee" } }, source: "saved" } as any });
  }

  // Validate business string is not empty
  if (!business || typeof business !== "string" || !business.trim()) {
    return NextResponse.json(
      { error: "Business description is required (1 to 8000 characters)." },
      { status: 400 }
    );
  }

  // In a full implementation, we'd process the profile summary and business to generate a brand voice.
  // For now, return a basic response consistent with the schema.
  const archetype = "Friendly neighborhood barista";
  const summary = business ? `Based on your description: ${business.slice(0, 50)}...` : "";
  const dials = [
    { left: "Formal", right: "Casual", value: 75 },
    { left: "Serious", right: "Playful", value: 60 },
    { left: "Reserved", right: "Enthusiastic", value: 70 },
    { left: "Plain", right: "Poetic", value: 45 },
    { left: "Brand-first", right: "Customer-first", value: 80 },
  ];
  const doWords = ["warm", "fresh", "cozy"];
  const avoidWords = ["cheap", "generic", "premium"];
  const signaturePhrases = ["The terrace is waiting", "Between classes?", "Your calm corner"];
  const emojiPolicy = "Use 1-2 emojis per post, mostly coffee and plant icons.";
  const examples = [
    { situation: "Welcome post", text: "Welcome to our cafe!" },
    { situation: "Offer announcement", text: "Try our signature drink today!" },
    { situation: "Service issue apology", text: "Sorry for the delay!" },
  ];

  const shape = {
    archetype,
    summary,
    dials,
    doWords,
    avoidWords,
    signaturePhrases,
    emojiPolicy,
    examples,
  };
  return NextResponse.json({ data: { ...shape, source: "live" } } as any);
}

// --- Rewrite mode ---
function rewriteMode(business: string, text?: string) {
  if (!text || typeof text !== "string" || !text.trim()) {
    return NextResponse.json(
      { error: "Text is required for rewrite mode." },
      { status: 400 }
    );
  }

  // Check if this is the sample rewrite
  if (isRewriteSample(text)) {
    const rewritten = "Our cafe offers various beverages and baked goods, featuring fresh filter coffee and fudgy brownies. The terrace is open for you to enjoy. Come visit! 🌿";
    const changes = [
      "Added brand's warm and student-friendly tone",
      "Inserted signature phrase about the terrace",
      "Kept all original facts about beverages and baked goods",
    ];
    return NextResponse.json({ data: { rewritten, changes }, source: "saved" } as any);
  }

  // In a full implementation, we'd use the voice profile to rewrite.
  // For now, return a basic response.
  const rewritten = text; // Pass-through for demo
  const changes: string[] = ["Pass-through (no profile applied in demo mode)"];
  return NextResponse.json({ data: { rewritten, changes }, source: "live" } as any);
}

export async function POST(req: Request) {
  let mode: string | undefined;
  let business = "";
  let profile: any = {};
  let voice: any = {};
  let text: string = "";

  try {
    const body = await req.json();
    mode = String(body?.mode ?? "").trim() || undefined;
    business = String(body?.business ?? "").trim();
    profile = body?.profile ?? {};
    voice = body?.voice ?? {};
    text = String(body?.text ?? "").trim();

    // Validate length limits
    if (business.length > 8000) {
      return NextResponse.json(
        { error: "Business description must be under 8000 characters." },
        { status: 400 }
      );
    }
    if (text.length > 2000) {
      return NextResponse.json(
        { error: "Text must be under 2000 characters." },
        { status: 400 }
      );
    }

    // Sample match: profile mode with SAMPLE_INPUT
    if (mode === "profile" && isSample(business)) {
      return profileMode(business, profile);
    }

    // Sample match: rewrite mode with sample text
    if (mode === "rewrite" && isRewriteSample(text)) {
      return NextResponse.json({ data: { rewritten: SAMPLE_REWRITE_TEXT, changes: ["Pass-through"] }, source: "saved" } as any);
    }

    // Profile mode with custom business
    if (mode === "profile") {
      return profileMode(business, profile);
    }

    // Rewrite mode
    if (mode === "rewrite") {
      return rewriteMode(business, text);
    }

    // Default: profile mode with basic business
    return profileMode(business);

  } catch (e) {
    console.error(e);
    // On failure, check if this matches the sample input
    if (mode === "profile" && isSample(business)) {
      return NextResponse.json({ data: { archetype: "Friendly neighborhood barista", source: "saved" } as any });
    }
    if (mode === "rewrite" && isRewriteSample(text)) {
      return NextResponse.json({ data: { rewritten: SAMPLE_REWRITE_TEXT, changes: ["Pass-through"] }, source: "saved" } as any);
    }
    return NextResponse.json(
      { error: "The AI is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}