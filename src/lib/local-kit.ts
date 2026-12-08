// Local-language kit: editable captions in English, Hindi and Kannada, plus a
// WhatsApp share link. Nothing is ever sent automatically.

import type { Dashboard } from "@/lib/types";

export type LanguageKit = {
  english: string[];
  hindi: string[];
  kannada: string[];
};

export type LanguageKey = keyof LanguageKit;

export const SAMPLE_KIT: LanguageKit = {
  english: [
    "Between classes? Beat the afternoon slump at Brew & Bloom. Show your student ID after 2 PM for a brownie + cold brew combo. The terrace is waiting!",
    "Our brownie is the bestseller. Fudgy, fresh and best enjoyed on the terrace with a cold brew.",
    "Working on your laptop today? Settle into a quiet corner at Brew & Bloom. Great filter coffee, calm vibes and a terrace for fresh air.",
  ],
  hindi: [
    "क्लास के बीच ब्रेक? ब्रू एंड ब्लूम में दोपहर की थकान भगाइए। 2 बजे के बाद अपना स्टूडेंट आईडी दिखाइए और ब्राउनी + कोल्ड ब्रू कॉम्बो पाइए। टेरेस आपका इंतज़ार कर रहा है!",
    "हमारी ब्राउनी सबसे ज़्यादा बिकती है। मुलायम, ताज़ी और कोल्ड ब्रू के साथ टेरेस पर सबसे अच्छी लगती है।",
    "आज लैपटॉप पर काम कर रहे हैं? ब्रू एंड ब्लूम के शांत कोने में बैठिए। बढ़िया फ़िल्टर कॉफ़ी, सुकून भरा माहौल और ताज़ी हवा के लिए टेरेस।",
  ],
  kannada: [
    "ತರಗತಿಗಳ ನಡುವೆ ವಿರಾಮವೇ? ಬ್ರೂ ಆ್ಯಂಡ್ ಬ್ಲೂಮ್‌ನಲ್ಲಿ ಮಧ್ಯಾಹ್ನದ ಆಯಾಸ ಕಳೆಯಿರಿ. 2 ಗಂಟೆಯ ನಂತರ ನಿಮ್ಮ ವಿದ್ಯಾರ್ಥಿ ಐಡಿ ತೋರಿಸಿ ಬ್ರೌನಿ + ಕೋಲ್ಡ್ ಬ್ರೂ ಕಾಂಬೊ ಪಡೆಯಿರಿ. ಟೆರೇಸ್ ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿದೆ!",
    "ನಮ್ಮ ಬ್ರೌನಿ ಅತ್ಯಂತ ಜನಪ್ರಿಯ. ಮೃದು, ತಾಜಾ ಮತ್ತು ಕೋಲ್ಡ್ ಬ್ರೂ ಜೊತೆ ಟೆರೇಸ್‌ನಲ್ಲಿ ಸವಿಯಲು ಉತ್ತಮ.",
    "ಇಂದು ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತಿದ್ದೀರಾ? ಬ್ರೂ ಆ್ಯಂಡ್ ಬ್ಲೂಮ್‌ನ ಶಾಂತ ಮೂಲೆಯಲ್ಲಿ ಕುಳಿತುಕೊಳ್ಳಿ. ಉತ್ತಮ ಫಿಲ್ಟರ್ ಕಾಫಿ, ಪ್ರಶಾಂತ ವಾತಾವರಣ ಮತ್ತು ತಾಜಾ ಗಾಳಿಗಾಗಿ ಟೆರೇಸ್.",
  ],
};

export const LANGUAGES: { key: LanguageKey; label: string; fontClass: string }[] = [
  { key: "english", label: "English", fontClass: "" },
  { key: "hindi", label: "हिन्दी · Hindi", fontClass: "lang-hi" },
  { key: "kannada", label: "ಕನ್ನಡ · Kannada", fontClass: "lang-kn" },
];

export function trimCaption(value: unknown, max = 2200): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Loads the English captions from the plan and keeps prepared translations. */
export function kitFromDashboard(dashboard: Dashboard | null, previous?: LanguageKit): LanguageKit {
  const english = (Array.isArray(dashboard?.captions) ? dashboard.captions : [])
    .map((c) => trimCaption(c?.text, 2200))
    .filter(Boolean)
    .slice(0, 5);

  const hindi =
    previous?.hindi?.filter(Boolean).slice(0, english.length || undefined) ??
    SAMPLE_KIT.hindi.slice(0, english.length || SAMPLE_KIT.hindi.length);
  const kannada =
    previous?.kannada?.filter(Boolean).slice(0, english.length || undefined) ??
    SAMPLE_KIT.kannada.slice(0, english.length || SAMPLE_KIT.kannada.length);

  return {
    english: english.length ? english : previous?.english ?? [],
    hindi,
    kannada,
  };
}

export function whatsappShareUrl(text: string, phone?: string): string {
  const digits = String(phone ?? "").replace(/\D/g, "").slice(0, 15);
  const body = encodeURIComponent(String(text ?? "").slice(0, 2000));
  return digits ? `https://wa.me/${digits}?text=${body}` : `https://wa.me/?text=${body}`;
}

export function captionLength(text: string): number {
  return [...String(text ?? "")].length;
}
