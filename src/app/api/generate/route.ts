import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

export async function POST(req: Request) {
  try {
    const { input } = await req.json();
    if (!input || typeof input !== "string" || input.length > 8000) {
      return NextResponse.json(
        { error: "Please enter some text (max 8000 characters)." },
        { status: 400 }
      );
    }
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: input,
      config: { systemInstruction: "You are a helpful, concise assistant." },
    });
    return NextResponse.json({ output: res.text ?? "" });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "The AI service failed. Please try again." },
      { status: 500 }
    );
  }
}