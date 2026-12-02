import { Plan, PlanLimits } from "@/types";
import { mockPlans, type PlanDefinition } from "./mock-data";

/**
 * Single source of truth for plan-based feature gating.
 * Mirrors the India pricing table from the product documentation (Section 05).
 * Every dashboard screen reads from this config to decide what's unlocked vs locked.
 */
export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    plan: "free",
    displayName: "Free",
    priceINR: 0,
    priceUSD: 0,
    maxTriggers: 1,
    maxDmsPerMonth: 500,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: true, // 1 bio page, 5 links — limited, not full feature
    hasLeadCapture: false,
    hasAnalytics: false,
    hasPerPostAnalytics: false,
    hasAiConcierge: false,
    hasWhatsappSync: false,
    hasBrandReports: false,
    hasWhiteLabelReports: false,
    hasCommentManagement: false,
    hasStoryGatekeeping: false,
    hasCustomDomain: false,
    hasVernacularTemplates: false,
    hasMultiAccount: false,
    hasPrioritySupport: false,
    hasGstTdsInvoicing: false,
  },
  link_pro: {
    plan: "link_pro",
    displayName: "Link Pro",
    priceINR: 199,
    priceUSD: 7,
    maxTriggers: 0, // no AutoDM on this plan
    maxDmsPerMonth: 0,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: true,
    hasLeadCapture: true,
    hasAnalytics: false,
    hasPerPostAnalytics: false,
    hasAiConcierge: false,
    hasWhatsappSync: false,
    hasBrandReports: false,
    hasWhiteLabelReports: false,
    hasCommentManagement: false,
    hasStoryGatekeeping: false,
    hasCustomDomain: true,
    hasVernacularTemplates: false,
    hasMultiAccount: false,
    hasPrioritySupport: false,
    hasGstTdsInvoicing: false,
  },
  dm_starter: {
    plan: "dm_starter",
    displayName: "DM Starter",
    priceINR: 399,
    priceUSD: 12,
    maxTriggers: 5,
    maxDmsPerMonth: 3_000,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: false, // AutoDM only, no bio page on this plan
    hasLeadCapture: false,
    hasAnalytics: true, // "basic DM analytics"
    hasPerPostAnalytics: false,
    hasAiConcierge: false,
    hasWhatsappSync: false,
    hasBrandReports: false,
    hasWhiteLabelReports: false,
    hasCommentManagement: false,
    hasStoryGatekeeping: false,
    hasCustomDomain: false,
    hasVernacularTemplates: false,
    hasMultiAccount: false,
    hasPrioritySupport: false,
    hasGstTdsInvoicing: false,
  },
  creator: {
    plan: "creator",
    displayName: "Creator",
    priceINR: 599,
    priceUSD: 19,
    maxTriggers: 10,
    maxDmsPerMonth: 8_000,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: true,
    hasLeadCapture: true,
    hasAnalytics: true,
    hasPerPostAnalytics: true,
    hasAiConcierge: false,
    hasWhatsappSync: true,
    hasBrandReports: false,
    hasWhiteLabelReports: false,
    hasCommentManagement: false,
    hasStoryGatekeeping: false,
    hasCustomDomain: true,
    hasVernacularTemplates: false,
    hasMultiAccount: false,
    hasPrioritySupport: false,
    hasGstTdsInvoicing: false,
  },
  creator_pro: {
    plan: "creator_pro",
    displayName: "Creator Pro",
    priceINR: 999,
    priceUSD: 35,
    maxTriggers: 20, // queue/trigger ceiling tied to 20,000 DMs/mo
    maxDmsPerMonth: 20_000,
    maxAiRepliesPerMonth: 500,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: true,
    hasLeadCapture: true,
    hasAnalytics: true,
    hasPerPostAnalytics: true,
    hasAiConcierge: true,
    hasWhatsappSync: true,
    hasBrandReports: true,
    hasWhiteLabelReports: false,
    hasCommentManagement: true,
    hasStoryGatekeeping: true,
    hasCustomDomain: true,
    hasVernacularTemplates: true,
    hasMultiAccount: false,
    hasPrioritySupport: true,
    hasGstTdsInvoicing: false,
  },
  agency: {
    plan: "agency",
    displayName: "Agency",
    priceINR: 2_499,
    priceUSD: 79,
    maxTriggers: "unlimited",
    maxDmsPerMonth: "unlimited",
    maxAiRepliesPerMonth: 500, // per connected account; surfaced per-account in UI
    maxIgAccounts: 5, // 5 IG accounts on Agency tier
    maxTeamSeats: 3,
    hasLinkInBio: true,
    hasLeadCapture: true,
    hasAnalytics: true,
    hasPerPostAnalytics: true,
    hasAiConcierge: true,
    hasWhatsappSync: true,
    hasBrandReports: true,
    hasWhiteLabelReports: true,
    hasCommentManagement: true,
    hasStoryGatekeeping: true,
    hasCustomDomain: true,
    hasVernacularTemplates: true,
    hasMultiAccount: true,
    hasPrioritySupport: true,
    hasGstTdsInvoicing: true,
  },
};

export const PLAN_ORDER: Plan[] = ["free", "link_pro", "dm_starter", "creator", "creator_pro", "agency"];

export function planRank(plan: Plan): number {
  return PLAN_ORDER.indexOf(plan);
}

/** Returns true if `plan` meets or exceeds the rank of `required` */
export function planMeets(plan: Plan, required: Plan): boolean {
  return planRank(plan) >= planRank(required);
}

/** Finds the cheapest plan (by rank) that satisfies a given feature flag */
export function cheapestPlanWithFeature(feature: keyof PlanLimits): Plan | null {
  for (const p of PLAN_ORDER) {
    const limits = PLAN_LIMITS[p];
    if (limits[feature] === true) return p;
  }
  return null;
}

export function formatLimit(value: number | "unlimited"): string {
  if (value === "unlimited") return "Unlimited";
  if (value >= 1000) return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}K`;
  return value.toString();
}

/** Get the full marketing/pricing definition (price, copy, badge) for a plan */
export function getPlanDefinition(plan: Plan): PlanDefinition {
  return mockPlans.find((p) => p.id === plan)!;
}

/**
 * Named, gateable capabilities across the dashboard. Each key maps to a
 * boolean flag on PlanLimits, so feature gating and numeric limits share
 * one source of truth (PLAN_LIMITS above).
 */
export type FeatureKey =
  | "linkInBio"
  | "leadCapture"
  | "analytics"
  | "perPostAnalytics"
  | "aiConcierge"
  | "whatsappSync"
  | "brandReports"
  | "whiteLabelReports"
  | "commentManagement"
  | "storyGatekeeping"
  | "customDomain"
  | "vernacularTemplates"
  | "multiAccount"
  | "prioritySupport"
  | "gstTdsInvoicing"
  | "automations"; // derived: maxTriggers > 0

const FEATURE_TO_FLAG: Record<FeatureKey, keyof PlanLimits | null> = {
  linkInBio: "hasLinkInBio",
  leadCapture: "hasLeadCapture",
  analytics: "hasAnalytics",
  perPostAnalytics: "hasPerPostAnalytics",
  aiConcierge: "hasAiConcierge",
  whatsappSync: "hasWhatsappSync",
  brandReports: "hasBrandReports",
  whiteLabelReports: "hasWhiteLabelReports",
  commentManagement: "hasCommentManagement",
  storyGatekeeping: "hasStoryGatekeeping",
  customDomain: "hasCustomDomain",
  vernacularTemplates: "hasVernacularTemplates",
  multiAccount: "hasMultiAccount",
  prioritySupport: "hasPrioritySupport",
  gstTdsInvoicing: "hasGstTdsInvoicing",
  automations: null, // special-cased below
};

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  linkInBio: "Smart Link-in-Bio",
  leadCapture: "Email/phone lead capture",
  analytics: "Analytics dashboard",
  perPostAnalytics: "Per-post analytics",
  aiConcierge: "AI DM Concierge",
  whatsappSync: "WhatsApp broadcast sync",
  brandReports: "Brand PDF reports",
  whiteLabelReports: "White-labelled reports",
  commentManagement: "Comment management inbox",
  storyGatekeeping: "Story link gatekeeping",
  customDomain: "Custom domain",
  vernacularTemplates: "Vernacular (Hindi/Tamil/Telugu) templates",
  multiAccount: "Multi-account management",
  prioritySupport: "Priority support",
  gstTdsInvoicing: "GST + TDS invoice support",
  automations: "AutoDM automations",
};

/** Returns true if the given plan unlocks the given feature */
export function planHasFeature(plan: Plan, feature: FeatureKey): boolean {
  const limits = PLAN_LIMITS[plan];
  if (feature === "automations") {
    return limits.maxTriggers !== 0;
  }
  const flagKey = FEATURE_TO_FLAG[feature];
  if (!flagKey) return false;
  return limits[flagKey] === true;
}

/** Returns the cheapest plan (by tier order) that unlocks the given feature */
export function cheapestPlanFor(feature: FeatureKey): Plan | null {
  for (const p of PLAN_ORDER) {
    if (planHasFeature(p, feature)) return p;
  }
  return null;
}
