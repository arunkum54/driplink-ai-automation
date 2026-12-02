import type { PlanTier } from "../../database/types.js";

export interface PlanLimits {
  plan: PlanTier;
  maxTriggers: number | "unlimited";
  maxDmsPerMonth: number | "unlimited";
  maxAiRepliesPerMonth: number;
  maxIgAccounts: number;
  maxTeamSeats: number;
  hasLinkInBio: boolean;
  hasLeadCapture: boolean;
  hasAnalytics: boolean;
  hasPerPostAnalytics: boolean;
  hasAiConcierge: boolean;
  hasWhatsappSync: boolean;
  hasBrandReports: boolean;
  hasWhiteLabelReports: boolean;
  hasCommentManagement: boolean;
  hasStoryGatekeeping: boolean;
  hasCustomDomain: boolean;
  hasVernacularTemplates: boolean;
  hasMultiAccount: boolean;
  hasPrioritySupport: boolean;
  hasGstTdsInvoicing: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    plan: "free",
    maxTriggers: 1,
    maxDmsPerMonth: 500,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: true,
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
    maxTriggers: 0,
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
    maxTriggers: 5,
    maxDmsPerMonth: 3000,
    maxAiRepliesPerMonth: 0,
    maxIgAccounts: 1,
    maxTeamSeats: 1,
    hasLinkInBio: false,
    hasLeadCapture: false,
    hasAnalytics: true,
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
    maxTriggers: 10,
    maxDmsPerMonth: 8000,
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
    maxTriggers: 20,
    maxDmsPerMonth: 20000,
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
    maxTriggers: "unlimited",
    maxDmsPerMonth: "unlimited",
    maxAiRepliesPerMonth: 500,
    maxIgAccounts: 5,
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

export function getLimits(plan: PlanTier): PlanLimits {
  return PLAN_LIMITS[plan];
}

export function numericLimit(limit: number | "unlimited"): number {
  return limit === "unlimited" ? Infinity : limit;
}
