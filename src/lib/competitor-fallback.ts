export const SAMPLE_COMPETITOR_AD = "BEST COFFEE IN KOTHRUD! Buy 2 cappuccinos, get 1 FREE this week only. Limited seats, don't miss out! Open 7 AM to 11 PM. #coffee #pune";

export const COMPETITOR_FALLBACK = {
  adSummary:
    "A street-side cafe ad in Kothrud, Pune promoting filter coffee with a buy-2-get-1-free offer this week. Open 7 AM to 11 PM.",
  breakdown: {
    hook: {
      type: "offer",
      text: "Buy 2 cappuccinos, get 1 FREE this week only.",
      evidence: "Buy 2 cappuccinos, get 1 FREE this week only.",
    },
    angle: "Time-limited offer driving urgency for foot traffic.",
    offer: {
      description: "Buy 2 cappuccinos, get 1 free",
      strength: "moderate",
    },
    cta: {
      text: "don't miss out!",
      clarity: "high",
    },
    tone: ["enthusiastic", "urgent"],
    audience: "local coffee drinkers in Kothrud, students and IT professionals",
  },
  strengths: [
    "Clear, time-limited offer",
    "Easy to understand",
    "Targets both students and professionals",
  ],
  weaknesses: [
    "No differentiation from competitors",
    "Limited emotional engagement",
    "No social proof or testimonials",
  ],
  scores: [
    { dimension: "Hook", score: 7, note: "Strong offer hook from the buy-2-get-1 deal." },
    { dimension: "Offer", score: 6, note: "Moderate strength; clear but generic offer." },
    { dimension: "Clarity", score: 8, note: "Very easy to read, no ambiguity." },
    { dimension: "Emotion", score: 5, note: "Mild enthusiasm, no deeper story." },
    { dimension: "Trust", score: 5, note: "No reason given to trust quality beyond the name." },
  ],
  positioning: {
    theirs: "A street-side cafe in Kothrud, Pune promoting filter coffee with buy-2-get-1-free",
    yours: "Brew & Bloom Café - specialty filter coffee, cold brews, fresh sandwiches, 12-seat terrace",
    gap: "The competitor lacks a loyalty program or differentiated experience; you can add a terrace and repeat-visit incentives.",
  },
  opportunities: [
    { title: "Highlight the terrace", why: "The 12-seat terrace is a quiet, differentiated space; most ads ignore indoor ambience.", howToWin: "Show the terrace in photos and offer a terrace-only deal." },
    { title: "Add loyalty incentive", why: "Repeat customers increase lifetime value; the competitor has no loyalty system.", howToWin: "Offer a '7th coffee free' stamp card or afternoon combo discounts." },
    { title: "Inject emotional appeal", why: "Pure price offers are forgettable; a story about the cafe's origin sticks.", howToWin: "Share the story of the cafe between two colleges and its student roots." },
  ],
  counterAds: [
    {
      platform: "Instagram",
      angle: "Student-ID afternoon combo",
      text: "Between classes? Beat the afternoon slump at Brew & Bloom ☕ Show your student ID after 2 PM and get a brownie + cold brew combo. The terrace is waiting! 🌿🍫",
      hashtags: ["#BrewAndBloom", "#PuneCafe", "#KothrudEats", "#StudentDeals"],
      whyItWins: "Positions our terrace and afternoon combo directly against the competitor's time-limited rush.",
    },
    {
      platform: "Facebook",
      angle: "Work-from-cafe escape",
      text: "Working on your laptop today? Settle into a quiet corner at Brew & Bloom. Great filter coffee, calm vibes and a terrace for fresh air between meetings. Ask us about our weekday Work Pass refill. 📚☕",
      hashtags: ["#WorkFromCafe", "#PuneCafe"],
      whyItWins: "Offers a quiet terrace and work-pass incentive that the competitor's noisy street ad doesn't mention.",
    },
    {
      platform: "WhatsApp",
      angle: "Vegan Friday launch",
      text: "Hi from Brew & Bloom ☕ You asked, we listened: vegan options are coming! Reply YES to be first to taste our vegan brownie this Friday. 🌱",
      hashtags: [],
      whyItWins: "Targets the vegan gap; the competitor's ad mentions nothing about inclusivity or menu variety.",
    },
  ],
};