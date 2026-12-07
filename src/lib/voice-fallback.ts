import { FALLBACK } from "@/lib/fallback";

export const SAMPLE_REWRITE_TEXT = "Our cafe offers various beverages and baked goods. Visit us for a pleasant experience.";

export const VOICE_FALLBACK = {
  archetype: "Friendly neighborhood barista",
  summary: "Warm, youthful and a little witty, like a friendly barista who remembers your order.",
  dials: [
    { left: "Formal", right: "Casual", value: 75 },
    { left: "Serious", right: "Playful", value: 60 },
    { left: "Reserved", right: "Enthusiastic", value: 70 },
    { left: "Plain", right: "Poetic", value: 45 },
    { left: "Brand-first", right: "Customer-first", value: 80 },
  ],
  doWords: ["warm", "fresh", "cozy", "students", "terrace", "brownies"],
  avoidWords: ["cheap", "generic", "premium", "exclusive", "luxury", "artisan"],
  signaturePhrases: ["The terrace is waiting", "Between classes?", "Your calm corner"],
  emojiPolicy: "Use 1-2 emojis per post, mostly coffee and plant icons.",
  examples: [
    { situation: "Welcome post", text: "Welcome to Brew & Bloom ☕ Your calm corner for great coffee." },
    { situation: "Offer announcement", text: "Between classes? Show your student ID after 2 PM and get a brownie + cold brew combo. The terrace is waiting! 🌿" },
    { situation: "Service issue apology", text: "Sorry for the wait today! We're brewing extra fast now. Come back and we'll make it right. 🙏" },
  ],
};

export const REWRITE_FALLBACK = {
  rewritten: "Between classes? Beat the afternoon slump at Brew & Bloom ☕ We've got fresh filter coffee, cold brews and fudgy brownies waiting for you. The terrace is open - come settle in! 🌿",
  changes: [
    "Added the brand's warm, student-friendly tone",
    "Inserted signature phrases 'Between classes?' and 'The terrace is open'",
    "Kept all original facts (beverages and baked goods)",
  ],
};