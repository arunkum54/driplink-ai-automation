export type Plan = "free" | "link_pro" | "dm_starter" | "creator" | "creator_pro" | "agency";
export type Currency = "INR" | "USD";
export type LeadStatus = "new" | "contacted" | "converted";
export type AIConversationStatus = "replied" | "needs_review" | "pending";
export type PostType = "Reel" | "Post" | "Story" | "Carousel";
export type FollowerGate = "everyone" | "followers_only" | "non_followers_only";
export type TriggerType = "comment" | "story_reply" | "story_mention";

export interface PlanLimits {
  plan: Plan;
  displayName: string;
  priceINR: number;
  priceUSD: number;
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

export interface Automation {
  id: string;
  keyword: string;
  post: string;
  postType: PostType;
  triggerTypes: TriggerType[];
  dmsSent: number;
  active: boolean;
  followerGate: FollowerGate;
  message: string;
  queueRemaining: number;
  createdAt: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  source: string;
  post: string;
  capturedAt: string;
  status: LeadStatus;
}

export interface AIConversation {
  id: string;
  follower: string;
  lastMessage: string;
  aiReply: string | null;
  time: string;
  status: AIConversationStatus;
}

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: number;
}

export interface StatCard {
  label: string;
  value: number | string;
  change: number;
  prefix?: string;
  suffix?: string;
  color?: string;
}
