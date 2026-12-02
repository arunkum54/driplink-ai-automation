export const mockUser = {
  name: "Priya Sharma",
  handle: "@priyacreates",
  avatar: null,
  plan: "free",
  followers: 284_000,
  igConnected: true,
};

export const mockStats = {
  dmsSent: 12_480,
  dmsSentChange: 23,
  leads: 3_420,
  leadsChange: 18,
  clicks: 8_960,
  clicksChange: 31,
  revenue: 47_200,
  revenueChange: 12,
  aiReplies: 892,
  aiRepliesChange: 44,
  conversion: 27.4,
  conversionChange: 3.2,
};

export const mockDmAnalytics = [
  { date: "Jun 1", dms: 420, clicks: 180, leads: 52 },
  { date: "Jun 3", dms: 680, clicks: 290, leads: 87 },
  { date: "Jun 5", dms: 920, clicks: 380, leads: 115 },
  { date: "Jun 7", dms: 540, clicks: 210, leads: 63 },
  { date: "Jun 9", dms: 1240, clicks: 520, leads: 156 },
  { date: "Jun 11", dms: 860, clicks: 340, leads: 102 },
  { date: "Jun 13", dms: 1480, clicks: 620, leads: 186 },
  { date: "Jun 15", dms: 720, clicks: 280, leads: 84 },
  { date: "Jun 17", dms: 1100, clicks: 450, leads: 135 },
  { date: "Jun 19", dms: 980, clicks: 390, leads: 117 },
  { date: "Jun 21", dms: 1360, clicks: 560, leads: 168 },
  { date: "Jun 23", dms: 1680, clicks: 710, leads: 213 },
  { date: "Jun 25", dms: 940, clicks: 370, leads: 111 },
  { date: "Jun 27", dms: 2100, clicks: 890, leads: 267 },
];

export const mockAutomations: import("@/types").Automation[] = [
  {
    id: "1",
    keyword: "LINK",
    post: "Summer Skincare Routine 🌞",
    postType: "Reel",
    dmsSent: 4_200,
    active: true,
    followerGate: "everyone",
    message: "Hey {name}! Here's your exclusive skincare guide 💫",
    queueRemaining: 0,
    createdAt: "2026-06-20",
  },
  {
    id: "2",
    keyword: "FREEBIE",
    post: "5 Budget Hacks That Changed My Life",
    postType: "Post",
    dmsSent: 2_840,
    active: true,
    followerGate: "followers_only",
    message: "Your free budget template is here! 📊",
    queueRemaining: 340,
    createdAt: "2026-06-22",
  },
  {
    id: "3",
    keyword: "RECIPE",
    post: "Mango Lassi 3 Ways 🥭",
    postType: "Reel",
    dmsSent: 1_680,
    active: true,
    followerGate: "everyone",
    message: "3 mango lassi recipes just for you! 🥭✨",
    queueRemaining: 0,
    createdAt: "2026-06-18",
  },
  {
    id: "4",
    keyword: "GUIDE",
    post: "Instagram Algorithm 2026 Decoded",
    postType: "Carousel",
    dmsSent: 3_760,
    active: false,
    followerGate: "everyone",
    message: "Here's your complete algorithm guide! 📱",
    queueRemaining: 0,
    createdAt: "2026-06-10",
  },
];

export const mockLeads: import("@/types").Lead[] = [
  { id: "1", name: "Ananya M.", email: "ananya@gmail.com", phone: "+91 98765 43210", source: "LINK", post: "Summer Skincare", capturedAt: "2026-06-27T14:23:00Z", status: "new" },
  { id: "2", name: "Rohan K.", email: "rohan.k@gmail.com", phone: null, source: "FREEBIE", post: "Budget Hacks", capturedAt: "2026-06-27T12:11:00Z", status: "contacted" },
  { id: "3", name: "Sneha P.", email: "sneha.p@yahoo.com", phone: "+91 77654 32109", source: "RECIPE", post: "Mango Lassi", capturedAt: "2026-06-27T10:05:00Z", status: "new" },
  { id: "4", name: "Vikram S.", email: "vikram.s@hotmail.com", phone: null, source: "LINK", post: "Summer Skincare", capturedAt: "2026-06-26T22:44:00Z", status: "converted" },
  { id: "5", name: "Meera R.", email: "meera.r@gmail.com", phone: "+91 88234 56789", source: "GUIDE", post: "Algorithm Guide", capturedAt: "2026-06-26T18:30:00Z", status: "new" },
  { id: "6", name: "Arjun T.", email: "arjun.t@gmail.com", phone: "+91 99112 23344", source: "LINK", post: "Summer Skincare", capturedAt: "2026-06-26T15:15:00Z", status: "new" },
  { id: "7", name: "Kavya B.", email: "kavya.b@gmail.com", phone: null, source: "FREEBIE", post: "Budget Hacks", capturedAt: "2026-06-26T11:55:00Z", status: "contacted" },
  { id: "8", name: "Rahul D.", email: "rahul.d@gmail.com", phone: "+91 70011 22333", source: "RECIPE", post: "Mango Lassi", capturedAt: "2026-06-25T20:40:00Z", status: "converted" },
];

export const mockAIConversations: import("@/types").AIConversation[] = [
  {
    id: "1",
    follower: "@fitness_ananya",
    lastMessage: "Is the skincare guide for oily skin too?",
    aiReply: "Yes! The guide has a dedicated section for oily skin types with 5 non-comedogenic product picks under ₹500.",
    time: "2 min ago",
    status: "replied",
  },
  {
    id: "2",
    follower: "@rohan_invests",
    lastMessage: "Do you ship the budget planner to Pune?",
    aiReply: "The budget planner is a digital PDF — no shipping needed! You'll get instant access on your email after entering your details.",
    time: "15 min ago",
    status: "replied",
  },
  {
    id: "3",
    follower: "@sneha_cooks",
    lastMessage: "Can I substitute mango with papaya?",
    aiReply: null,
    time: "32 min ago",
    status: "needs_review",
  },
  {
    id: "4",
    follower: "@meera_travels",
    lastMessage: "What algorithm trick worked best for you?",
    aiReply: "Posting Reels between 7-9 PM IST and replying to comments in the first 30 minutes drove the most reach for me!",
    time: "1 hr ago",
    status: "replied",
  },
];

export const mockTopPosts = [
  { post: "Summer Skincare Routine", type: "Reel", dms: 4200, leads: 1200, clicks: 3100, date: "Jun 20" },
  { post: "Algorithm 2026 Decoded", type: "Carousel", dms: 3760, leads: 980, clicks: 2800, date: "Jun 10" },
  { post: "5 Budget Hacks", type: "Post", dms: 2840, leads: 720, clicks: 2100, date: "Jun 22" },
  { post: "Mango Lassi 3 Ways", type: "Reel", dms: 1680, leads: 430, clicks: 1260, date: "Jun 18" },
];

import type { Plan } from "@/types";

export interface PlanBadge {
  type: string;
  text: string;
  variant: "secondary" | "warning" | "info" | "success" | "default";
}

export interface PlanDefinition {
  id: Plan;
  name: string;
  price: number;
  currency: "INR";
  period: "forever" | "month";
  description: string;
  color: string;
  badge: PlanBadge | null;
  popular: boolean;
  features: string[];
  missing: string[];
  cta: string;
}

export const mockPlans: PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "INR",
    period: "forever",
    description: "For new creators testing the product",
    color: "text-muted",
    badge: null,
    popular: false,
    features: ["1 bio page", "5 links", "500 DMs/month", "1 keyword trigger"],
    missing: ["Lead capture", "Analytics", "AI DMs", "Remove DripLink branding"],
    cta: "Get Started Free",
  },
  {
    id: "link_pro",
    name: "Link Pro",
    price: 199,
    currency: "INR",
    period: "month",
    description: "Link-in-bio only",
    color: "text-primary",
    badge: { type: "bio", text: "Best for Bio", variant: "secondary" },
    popular: false,
    features: [
      "Unlimited links",
      "Custom domain",
      "Email/phone capture gate",
      "Per-link analytics",
      "Razorpay checkout embed",
      "Remove DripLink branding",
    ],
    missing: ["AutoDM", "AI DMs", "WhatsApp sync", "Brand reports"],
    cta: "Start Link Pro",
  },
  {
    id: "dm_starter",
    name: "DM Starter",
    price: 399,
    currency: "INR",
    period: "month",
    description: "AutoDM only",
    color: "text-secondary",
    badge: { type: "automation", text: "Best for Automation", variant: "warning" },
    popular: false,
    features: ["5 keyword triggers", "Follower gate", "3,000 DMs/month", "Basic DM analytics"],
    missing: ["Link-in-bio", "AI DMs", "WhatsApp sync", "Brand reports"],
    cta: "Start DM Starter",
  },
  {
    id: "creator",
    name: "Creator",
    price: 599,
    currency: "INR",
    period: "month",
    description: "AutoDM + Link-in-bio",
    color: "text-accent",
    badge: { type: "popular", text: "Most Popular", variant: "info" },
    popular: true,
    features: [
      "10 keyword triggers",
      "8,000 DMs/month",
      "WhatsApp sync",
      "Per-post analytics",
      "Hindi/English UI",
      "All Link Pro features",
    ],
    missing: ["AI DMs", "Brand PDF reports"],
    cta: "Start Creator",
  },
  {
    id: "creator_pro",
    name: "Creator Pro",
    price: 999,
    currency: "INR",
    period: "month",
    description: "AI DMs + Full Analytics",
    color: "gradient-text",
    badge: { type: "value", text: "Best Value", variant: "success" },
    popular: false,
    features: [
      "500 AI DMs/month included",
      "20,000 DMs/month",
      "Brand PDF reports",
      "Story link gatekeeping",
      "Comment management inbox",
      "Vernacular templates",
      "Priority support",
    ],
    missing: [],
    cta: "Go Pro",
  },
  {
    id: "agency",
    name: "Agency",
    price: 2499,
    currency: "INR",
    period: "month",
    description: "Multi-account management",
    color: "text-yellow",
    badge: { type: "teams", text: "For Teams", variant: "default" },
    popular: false,
    features: [
      "Up to 5 Instagram accounts",
      "Unlimited DMs",
      "All Creator Pro features",
      "White-label reports",
      "3 team member seats",
      "Dedicated onboarding",
      "GST + TDS invoice support",
    ],
    missing: ["API access"],
    cta: "Go Agency",
  },
];
