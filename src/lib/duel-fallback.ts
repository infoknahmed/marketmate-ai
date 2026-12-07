import { FALLBACK } from "@/lib/fallback";

export const SAMPLE_DUEL = {
  platform: "Instagram",
  a: FALLBACK.captions[0].text,
  b: FALLBACK.captions[1].text,
};

export const DUEL_FALLBACK = {
  rubric: [
    { criterion: "Hook", a: 8, b: 7, note: "Caption A opens with a direct time cue ('Between classes?') while Caption B leads with the product name." },
    { criterion: "Clarity", a: 8, b: 7, note: "Both are easy to read, but A states the offer and conditions in one sentence." },
    { criterion: "Call to action", a: 9, b: 6, note: "A explicitly asks for a student ID and visit; B only invites a tag." },
    { criterion: "Emotional pull", a: 7, b: 8, note: "B leans on sensory words ('fudgy, fresh') that feel more indulgent." },
    { criterion: "Platform fit", a: 8, b: 8, note: "Both fit Instagram length and emoji use." },
    { criterion: "Brand fit", a: 8, b: 7, note: "A matches the warm, student-friendly voice; B is slightly more product-focused." },
  ],
  strengths: {
    a: ["Clear offer with conditions", "Direct call to action"],
    b: ["Strong sensory appeal", "Invites sharing"],
  },
  improvedVersion: {
    text: "Between classes? Beat the afternoon slump at Brew & Bloom ☕ Show your student ID after 2 PM for a brownie + cold brew combo, then tag the friend who owes you a brownie date. The terrace is waiting! 🌿🍫",
    changes: [
      "Combined the offer from A with the sharing prompt from B",
      "Kept the student-ID condition and afternoon timing",
      "Added a second emoji to match Instagram style",
    ],
  },
  caveat: "Rubric critique, not a performance prediction. Test real posts to learn what works.",
};