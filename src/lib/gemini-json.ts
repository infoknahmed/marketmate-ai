// Shared helper used ONLY by the new AI routes (competitor, duel, brand).
// Does not refactor the existing analyze/simulate routes.

export type CallJsonArgs = {
  system: string;
  contents: string;
  timeoutMs?: number;
};

export async function callJson({ system, contents, timeoutMs = 18000 }: CallJsonArgs): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("missing api key");

  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";

  const call = ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
    },
  });

  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), timeoutMs);
  });

  const res = (await Promise.race([call, timeout])) as { text?: string | null };
  const text = res?.text ?? "";
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON object in reply");
  return JSON.parse(cleaned.slice(start, end + 1));
}