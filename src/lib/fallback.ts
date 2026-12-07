import type { Dashboard } from "@/lib/types";

// Tip: replace this with a REAL Gemini result for SAMPLE_INPUT.
// Open the app with ?capture=1, click Generate on the sample, then paste the
// JSON that gets copied to your clipboard over the object below.
export const FALLBACK: Dashboard = {
  profile: {
    businessName: "Brew & Bloom Café",
    category: "Independent specialty café",
    location: "Kothrud, Pune",
    tagline: "Your calm corner for great coffee",
    brandVoice:
      "Warm, youthful and a little witty, like a friendly barista who remembers your order.",
    strengths: [
      "Specialty filter coffee and cold brews",
      "Brownies as a proven bestseller",
      "Terrace seating and a laptop-friendly space",
      "Location between two colleges",
    ],
    evidence: [
      "near two colleges in Kothrud, Pune",
      "Our brownies are our bestseller",
      "12-seat terrace that is mostly empty",
    ],
  },
  audiences: [
    {
      name: "Campus Regulars",
      type: "primary",
      description:
        "College students who want an affordable hangout and a place to study.",
      platforms: ["Instagram", "WhatsApp"],
      motivation: "Budget-friendly treats, study-friendly space, vegan options",
      bestOffer: "Student-ID afternoon combo",
      evidence: "About 40% of our customers are students",
    },
    {
      name: "Laptop Professionals",
      type: "secondary",
      description:
        "IT professionals who work from cafés and value calm seating and good coffee.",
      platforms: ["Instagram", "Facebook"],
      motivation: "Quiet corners, focus-friendly afternoons, quality coffee",
      bestOffer: "Weekday Work Pass refill deal",
      evidence: "the rest are IT professionals working on laptops",
    },
    {
      name: "Plant-Based Seekers",
      type: "growth",
      description:
        "Health-conscious customers who keep asking for vegan options and are underserved today.",
      platforms: ["Instagram"],
      motivation: "Vegan bakes and dairy-free coffee options",
      bestOffer: "Limited vegan brownie launch",
      evidence: "Customers often ask for vegan options",
    },
  ],
  captions: [
    {
      platform: "Instagram",
      goal: "Drive afternoon footfall",
      audience: "Campus Regulars",
      text: "Between classes? Beat the afternoon slump at Brew & Bloom ☕ Show your student ID after 2 PM and get a brownie + cold brew combo. The terrace is waiting! 🌿",
      hashtags: ["#BrewAndBloom", "#PuneCafe", "#KothrudEats", "#StudentDeals"],
      bestTime: "Weekdays, 1:00 PM",
    },
    {
      platform: "Instagram",
      goal: "Showcase the bestseller",
      audience: "Campus Regulars",
      text: "Our brownie. Your afternoon. 🍫 Our bestseller is fudgy, fresh and best enjoyed on the terrace with a cold brew. Tag the friend who owes you a brownie date.",
      hashtags: ["#BrownieLove", "#BrewAndBloom", "#PuneFoodies"],
      bestTime: "Saturday, 11:00 AM",
    },
    {
      platform: "Facebook",
      goal: "Win remote workers",
      audience: "Laptop Professionals",
      text: "Working on your laptop today? Settle into a quiet corner at Brew & Bloom. Great filter coffee, calm vibes and a terrace for fresh air between meetings. Ask us about our weekday Work Pass refill.",
      hashtags: ["#WorkFromCafe", "#PuneCafe"],
      bestTime: "Weekdays, 9:00 AM",
    },
    {
      platform: "WhatsApp",
      goal: "Capture vegan demand",
      audience: "Plant-Based Seekers",
      text: "Hi from Brew & Bloom ☕ You asked, we listened: vegan options are coming! Reply YES to be first to taste our vegan brownie this Friday. 🌱",
      hashtags: [],
      bestTime: "Thursday, 6:00 PM",
    },
    {
      platform: "Instagram",
      goal: "Promote the study-friendly space",
      audience: "Campus Regulars",
      text: "Quiet corner? ✔ Fresh filter coffee? ✔ Open-air terrace? ✔ Your new favorite study spot is here. Come for the coffee, stay for the focus. 📚🌿",
      hashtags: ["#StudySpot", "#PuneStudents", "#BrewAndBloom"],
      bestTime: "Sunday, 7:00 PM",
    },
  ],
  campaigns: [
    {
      name: "Afternoon Rescue",
      goal: "Fill the quiet 12 to 3 PM window",
      durationDays: 14,
      channels: ["Instagram", "WhatsApp"],
      offer: "Student-ID brownie + cold brew combo after 2 PM",
      steps: [
        { when: "Day 1", action: "Post a teaser reel of the terrace and the combo" },
        {
          when: "Days 2-3",
          action: "Share the offer in college WhatsApp groups and put a poster near both campus gates",
        },
        { when: "Day 7", action: "Repost customer photos and tag the students" },
        { when: "Day 14", action: "Compare afternoon bills with the two weeks before" },
      ],
      impact: "high",
      effort: "low",
      successMetric: "More 12 to 3 PM bills per day than in the previous two weeks",
    },
    {
      name: "Vegan Friday Launch",
      goal: "Test demand for plant-based items and reach a new audience",
      durationDays: 10,
      channels: ["Instagram", "WhatsApp"],
      offer: "Limited vegan brownie drop with a free sample for early sign-ups",
      steps: [
        { when: "Day 1", action: "Announce the vegan brownie with an Instagram Stories poll" },
        { when: "Days 2-5", action: "Collect 'notify me' replies on WhatsApp" },
        { when: "Day 6", action: "Launch on Friday and send a morning WhatsApp reminder" },
        { when: "Day 10", action: "Count sales and sign-ups, then decide on a permanent menu spot" },
      ],
      impact: "medium",
      effort: "medium",
      successMetric: "Sell-through of the vegan batch and number of WhatsApp sign-ups",
    },
  ],
  offers: [
    {
      title: "Student Afternoon Combo",
      type: "bundle",
      details: "Brownie + cold brew at a bundled price after 2 PM with a valid student ID.",
      audience: "Campus Regulars",
      why: "Targets the quiet afternoon window with the bestseller as the hook.",
    },
    {
      title: "Work Pass Refill",
      type: "free-add-on",
      details: "Buy one coffee and get a discounted refill on weekday afternoons.",
      audience: "Laptop Professionals",
      why: "Encourages longer, repeat sessions in quiet hours and fills the empty terrace.",
    },
    {
      title: "7th Coffee Free Stamp Card",
      type: "loyalty",
      details: "A simple paper or WhatsApp stamp card where the 7th coffee is free.",
      audience: "All regulars",
      why: "There is no loyalty program today and repeat customers are a stated goal.",
    },
  ],
  analytics: {
    healthScore: 45,
    scorecard: [
      { area: "Brand clarity", score: 68, note: "Strong product story and location, but no defined voice yet." },
      { area: "Social presence", score: 40, note: "1,800 followers and about one post a week with no plan." },
      { area: "Offers", score: 30, note: "No loyalty program or time-based deals." },
      { area: "Customer insight", score: 60, note: "Knows peak hours and customer mix, but not repeat visits." },
      { area: "Retention", score: 28, note: "No loyalty system, and repeat customers are a stated goal." },
    ],
    dataFromInput: [
      { label: "Instagram followers", value: "1,800" },
      { label: "Average bill", value: "₹220" },
      { label: "Student share", value: "About 40%" },
      { label: "Marketing budget", value: "₹5,000 per month" },
      { label: "Terrace seats", value: "12" },
    ],
    dataGaps: [
      "Daily footfall and sales by hour",
      "Repeat-customer rate",
      "Instagram reach and engagement per post",
    ],
  },
  improvements: [
    {
      title: "Post on a fixed weekly schedule",
      priority: "high",
      why: "Posting about once a week with no plan limits reach.",
      how: "Plan three posts a week: one bestseller shot, one customer moment, one offer. Batch-create them on Sunday.",
      effort: "low",
    },
    {
      title: "Launch a loyalty stamp card",
      priority: "high",
      why: "There is no loyalty program and repeat customers are a stated goal.",
      how: "Start with 'every 7th coffee free' and track stamps on paper or WhatsApp.",
      effort: "low",
    },
    {
      title: "Make the terrace the hero",
      priority: "medium",
      why: "A 12-seat terrace is mostly empty and costs nothing to promote.",
      how: "Shoot a short reel of the terrace in soft evening light and pin it to the profile.",
      effort: "low",
    },
    {
      title: "Track results every week",
      priority: "medium",
      why: "Without hourly sales or repeat data you cannot tell which campaign works.",
      how: "Log afternoon bills and offer redemptions daily in a simple sheet and compare weekly.",
      effort: "low",
    },
  ],
};