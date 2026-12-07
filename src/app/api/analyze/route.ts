import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { FALLBACK } from "@/lib/fallback";
import { SAMPLE_INPUT } from "@/lib/sample";

export const maxDuration = 30;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
// Tried in order. Busy or overloaded models and occasional truncated JSON are
// retried on the next model instead of failing the whole dashboard.
const MODELS = Array.from(
  new Set([MODEL, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"])
);
// The dashboard is a large JSON payload, so allow more time than a short reply.
const TIMEOUT_MS = 22000;
const ATTEMPT_MS = 15000;

const SYSTEM = `You are a world-class marketing director who builds practical, low-budget marketing plans for small business owners. The user will describe their business. Turn that description into a complete marketing dashboard.

RULES
1. Use only information in the input. Never invent facts, statistics, prices, follower counts, sales figures or customer numbers about the business. If something is missing, use null or an empty array, and list it in analytics.dataGaps.
2. Numbers are allowed only (a) copied from the input, or (b) as clearly recommended suggestions such as campaign length or a promotional offer. Never present a suggestion as a measured fact.
3. Quote evidence. In every "evidence" field, copy a short phrase (under 12 words) taken directly from the input.
4. Be specific to this business. No generic advice that would fit any business. Respect the stated budget, team size and goals.
5. Write in the same language as the input and use the currency shown in the input.
6. Captions must be ready to post: friendly, on-brand, with emojis where natural, and under 280 characters.
7. Keep every string short and concrete. Return ONLY valid JSON. No markdown, no code fences, no commentary before or after.

OUTPUT: one JSON object with exactly this shape.
{
  "profile": {
    "businessName": string,
    "category": string,
    "location": string | null,
    "tagline": string (new, max 10 words),
    "brandVoice": string (one sentence),
    "strengths": string[] (3 to 4 items),
    "evidence": string[] (2 to 3 short quotes from the input)
  },
  "audiences": [ exactly 3 items, one primary, one secondary, one growth:
    { "name": string, "type": "primary" | "secondary" | "growth", "description": string, "platforms": string[], "motivation": string, "bestOffer": string, "evidence": string }
  ],
  "captions": [ exactly 5 items, mixed platforms:
    { "platform": "Instagram" | "Facebook" | "WhatsApp" | "X", "goal": string, "audience": string, "text": string, "hashtags": string[] (empty for WhatsApp), "bestTime": string (a suggestion) }
  ],
  "campaigns": [ exactly 2 items:
    { "name": string, "goal": string, "durationDays": number, "channels": string[], "offer": string, "steps": [ { "when": string, "action": string } ] (3 to 4 steps), "impact": "high" | "medium" | "low", "effort": "high" | "medium" | "low", "successMetric": string }
  ],
  "offers": [ exactly 3 items:
    { "title": string, "type": "discount" | "bundle" | "loyalty" | "referral" | "limited-time" | "free-add-on", "details": string, "audience": string, "why": string }
  ],
  "analytics": {
    "healthScore": number (0 to 100),
    "scorecard": [ exactly 5 items in this order of areas: "Brand clarity", "Social presence", "Offers", "Customer insight", "Retention":
      { "area": string, "score": number (0 to 100, your assessment from the input), "note": string (one sentence citing the input) }
    ],
    "dataFromInput": [ { "label": string, "value": string } ] (only numbers and facts stated in the input),
    "dataGaps": string[] (2 to 4 items the owner should start tracking)
  },
  "improvements": [ exactly 4 items, highest priority first:
    { "title": string, "priority": "high" | "medium" | "low", "why": string, "how": string (concrete, doable this week), "effort": "high" | "medium" | "low" }
  ]
}`;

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
    typeof x.profile === "object" &&
    Array.isArray(x.audiences) &&
    Array.isArray(x.captions) &&
    Array.isArray(x.campaigns) &&
    Array.isArray(x.improvements)
  );
};

export async function POST(req: Request) {
  let input = "";
  try {
    ({ input } = await req.json());
    if (typeof input !== "string" || !input.trim() || input.length > 8000) {
      return NextResponse.json(
        { error: "Describe your business in 1 to 8000 characters." },
        { status: 400 }
      );
    }

    const deadline = Date.now() + TIMEOUT_MS;
    let lastError: unknown = new Error("no model attempted");
    let result: unknown;

    for (const model of MODELS) {
      const remaining = deadline - Date.now();
      if (remaining < 2000) break;
      const attemptMs = Math.min(remaining, ATTEMPT_MS);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const call = ai.models.generateContent({
          model,
          contents: input,
          config: {
            systemInstruction: SYSTEM,
            responseMimeType: "application/json",
            abortSignal: AbortSignal.timeout(attemptMs),
          },
        });
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), attemptMs);
        });

        const res = await Promise.race([call, timeout]);
        const data = parseJson(res.text ?? "");
        if (!looksValid(data)) throw new Error("invalid shape");
        result = data;
        break;
      } catch (e) {
        lastError = e;
        console.error(`analyze failed on ${model}`, e);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    if (result === undefined) throw lastError;

    return NextResponse.json({ data: result, source: "live" });
  } catch (e) {
    console.error(e);
    if (typeof input === "string" && input.trim() === SAMPLE_INPUT.trim()) {
      return NextResponse.json({ data: FALLBACK, source: "saved" });
    }
    return NextResponse.json(
      { error: "The AI is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}
