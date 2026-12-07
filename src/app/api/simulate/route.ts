import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { SAMPLE_INPUT } from "@/lib/sample";
import { SIM_FALLBACK } from "@/lib/sim-fallback";

export const maxDuration = 30;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
const TIMEOUT_MS = 15000;

const SYSTEM = `You are a marketing analyst building a simple, honest growth model for a small business. You receive the owner's business description and the channels already suggested in their marketing plan. Return the assumptions for a budget simulator.
RULES
1. A number that appears in the business description gets source "input" and a short quote in its note. Any other number is a typical, conservative estimate for this kind of business and location and gets source "assumed". Never present an assumption as a fact or a prediction.
2. Use the currency used in the input.
3. Return 3 to 4 channels, using the suggested channels where sensible. costPerClick is the cost of one interested visitor (an ad click, a message, or a QR scan). conversionRatePct is the percent of those visitors who become paying customers (0.5 to 15). saturationSpend is the monthly spend at which extra spend becomes about half as efficient.
4. suggestedSpend values should add up to the monthly budget when the input gives one; otherwise to a sensible small-business amount.
5. confidence is low, medium or high and reflects how well the input supports the estimates. rationale is one sentence.
6. Return ONLY valid JSON. No markdown, no code fences, no commentary.
SHAPE: {"business":{"currency":string,"avgOrderValue":{"value":number|null,"source":"input"|"assumed","note":string},"monthlyBudget":{"value":number|null,"source":"input"|"assumed","note":string},"visitsPerCustomer":{"value":number,"source":"assumed","note":string},"grossMarginPct":{"value":number,"source":"input"|"assumed","note":string}},"channels":[{"id":string (short slug),"name":string,"costPerClick":number,"conversionRatePct":number,"saturationSpend":number,"suggestedSpend":number,"confidence":"low"|"medium"|"high","rationale":string}],"risks":string[] (exactly 3),"summary":string (one sentence)}`;

const parseJson = (t: string) => {
  const cleaned = t.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON object in reply");
  return JSON.parse(cleaned.slice(start, end + 1));
};

const looksValid = (d: unknown) => {
  const x = d as Record<string, unknown> | null;
  return (
    !!x &&
    typeof x.business === "object" &&
    x.business !== null &&
    Array.isArray(x.channels) &&
    x.channels.length > 0
  );
};

export async function POST(req: Request) {
  let input = "";
  try {
    const body = await req.json();
    input = body?.input;
    const rawChannels: unknown = body?.channels;

    if (typeof input !== "string" || !input.trim() || input.length > 8000) {
      return NextResponse.json(
        { error: "Describe your business in 1 to 8000 characters." },
        { status: 400 }
      );
    }

    if (rawChannels !== undefined) {
      const validChannels =
        Array.isArray(rawChannels) &&
        rawChannels.length <= 8 &&
        rawChannels.every(
          (c) => typeof c === "string" && c.length <= 40 && c.trim().length > 0
        );
      if (!validChannels) {
        return NextResponse.json(
          { error: "Channels must be a short list of channel names." },
          { status: 400 }
        );
      }
    }

    const channels = Array.isArray(rawChannels)
      ? (rawChannels as string[]).map((c) => c.trim()).filter(Boolean)
      : [];

    const contents =
      input +
      (channels.length
        ? `\n\nChannels already suggested in the marketing plan: ${channels.join(", ")}.`
        : "");

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const call = ai.models.generateContent({
        model: MODEL,
        contents,
        config: {
          systemInstruction: SYSTEM,
          responseMimeType: "application/json",
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
        },
      });
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
      });

      const res = await Promise.race([call, timeout]);
      const data = parseJson(res.text ?? "");
      if (!looksValid(data)) throw new Error("invalid shape");

      return NextResponse.json({ data, source: "live" });
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (e) {
    console.error(e);
    if (typeof input === "string" && input.trim() === SAMPLE_INPUT.trim()) {
      return NextResponse.json({ data: SIM_FALLBACK, source: "saved" });
    }
    return NextResponse.json(
      { error: "The AI is unavailable right now." },
      { status: 502 }
    );
  }
}
