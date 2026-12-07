export type Level = "high" | "medium" | "low";

export interface Dashboard {
  profile: {
    businessName: string;
    category: string;
    location: string | null;
    tagline: string;
    brandVoice: string;
    strengths: string[];
    evidence: string[];
  };
  audiences: {
    name: string;
    type: "primary" | "secondary" | "growth";
    description: string;
    platforms: string[];
    motivation: string;
    bestOffer: string;
    evidence: string;
  }[];
  captions: {
    platform: string;
    goal: string;
    audience: string;
    text: string;
    hashtags: string[];
    bestTime: string;
  }[];
  campaigns: {
    name: string;
    goal: string;
    durationDays: number;
    channels: string[];
    offer: string;
    steps: { when: string; action: string }[];
    impact: Level;
    effort: Level;
    successMetric: string;
  }[];
  offers: {
    title: string;
    type: string;
    details: string;
    audience: string;
    why: string;
  }[];
  analytics: {
    healthScore: number;
    scorecard: { area: string; score: number; note: string }[];
    dataFromInput: { label: string; value: string }[];
    dataGaps: string[];
  };
  improvements: {
    title: string;
    priority: Level;
    why: string;
    how: string;
    effort: Level;
  }[];
}