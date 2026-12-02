export type PlanTier =
  | "free"
  | "link_pro"
  | "dm_starter"
  | "creator"
  | "creator_pro"
  | "agency";

export type LeadStatus = "new" | "contacted" | "converted";
export type PostType = "Reel" | "Post" | "Story" | "Carousel";
export type FollowerGate = "everyone" | "followers_only" | "non_followers_only";
export type AutomationStatus = "active" | "paused" | "archived";
export type DmStatus = "sent" | "queued" | "failed";
export type AIConversationStatus = "replied" | "needs_review" | "pending";
export type CommentType = "keyword" | "purchase_intent" | "spam" | "positive" | "question" | "neutral";
export type Language = "en" | "hi" | "ta" | "te" | "bn";

// ─── Row types ───────────────────────────────────────────────────────────────

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  plan: PlanTier;
  plan_activated_at: string | null;
  plan_renews_at: string | null;
  has_chosen_plan: boolean;
  billing_country: string | null;
  phone: string | null;
  subscription_status: string;
  subscription_paused_at: string | null;
  subscription_cancelled_at: string | null;
  trial_ends_at: string | null;
  free_months_credit: number;
  language: Language;
  website: string | null;
  created_at: string;
  updated_at: string;
  billing_cycle: "monthly" | "annual";
}

export interface InstagramAccount {
  id: string;
  user_id: string;
  ig_user_id: string;
  ig_username: string;
  follower_count: number;
  is_primary: boolean;
  access_token: string | null;
  token_expires_at: string | null;
  connected_at: string;
}

export type TriggerType = "comment" | "story_reply" | "story_mention";

export interface Automation {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  keyword: string;
  post_ref: string | null;
  post_type: PostType;
  trigger_types: TriggerType[];
  message_template: string;
  follower_gate: FollowerGate;
  status: AutomationStatus;
  dms_sent: number;
  queue_remaining: number;
  created_at: string;
  updated_at: string;
}

export interface DmQueueItem {
  id: string;
  automation_id: string;
  ig_account_id: string;
  recipient_ig_user_id: string;
  recipient_username: string;
  message: string;
  status: DmStatus;
  scheduled_at: string;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  automation_id: string | null;
  name: string | null;
  email: string;
  phone: string | null;
  source_keyword: string | null;
  source_post: string | null;
  status: LeadStatus;
  notes: string | null;
  captured_at: string;
  updated_at: string;
}

export interface BioPage {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  slug: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  theme: string;
  custom_domain: string | null;
  domain_verify_token: string | null;   
  domain_verified: boolean;  
  lead_gate_enabled: boolean;
  remove_branding: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface BioLink {
  id: string;
  bio_page_id: string;
  label: string;
  url: string;
  is_active: boolean;
  position: number;
  click_count: number;
  created_at: string;
  updated_at: string;
}

export interface AIKnowledgeBase {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  faq_content: string;
  tone: "formal" | "friendly" | "regional";
  ai_enabled: boolean;
  updated_at: string;
}

export interface AIConversation {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  follower_ig_user_id: string;
  follower_username: string;
  last_message: string;
  ai_reply: string | null;
  status: AIConversationStatus;
  created_at: string;
  updated_at: string;
}

export interface CommentRule {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  trigger_type: string;
  action_type: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommentEvent {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  commenter_ig_user_id: string;
  commenter_username: string;
  comment_text: string;
  post_ref: string | null;
  comment_type: CommentType;
  is_liked: boolean;
  is_hidden: boolean;
  dm_triggered: boolean;
  received_at: string;
}

export interface AnalyticsEvent {
  id: string;
  user_id: string;
  ig_account_id: string | null;
  automation_id: string | null;
  event_type: "dm_sent" | "link_click" | "lead_captured" | "ai_reply";
  post_ref: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface BrandReport {
  id: string;
  user_id: string;
  campaign_name: string;
  brand_name: string | null;
  post_ref: string | null;
  date_range_start: string;
  date_range_end: string;
  dms_sent: number;
  link_clicks: number;
  leads_captured: number;
  purchases: number;
  pdf_url: string | null;
  is_white_label: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreference {
  id: string;
  user_id: string;
  weekly_digest: boolean;
  new_lead: boolean;
  queue_alert: boolean;
  ai_review_needed: boolean;
  payment_receipt: boolean;
  updated_at: string;
}

export interface Invoice {
  id: string;
  user_id: string;
  plan: PlanTier;
  amount: number;
  currency: "INR" | "USD";
  billing_cycle: "monthly" | "annual";
  status: "paid" | "pending" | "failed" | "refunded";
  provider: "razorpay" | "stripe";
  provider_payment_id: string | null;
  invoice_pdf_url: string | null;
  period_start: string;
  period_end: string;
  created_at: string;
}

export interface UsageCounter {
  id: string;
  user_id: string;
  month: string;
  dms_sent: number;
  ai_replies_sent: number;
  leads_captured: number;
  created_at: string;
  updated_at: string;
}

// ─── Supabase Database generic type ──────────────────────────────────────────
// Using `any` for Insert/Update allows the Supabase client to accept partial objects.
// The service layer enforces full type-safety through the Row types above.

export type Database = {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: any; Update: any };
      instagram_accounts: { Row: InstagramAccount; Insert: any; Update: any };
      automations: { Row: Automation; Insert: any; Update: any };
      dm_queue: { Row: DmQueueItem; Insert: any; Update: any };
      leads: { Row: Lead; Insert: any; Update: any };
      bio_pages: { Row: BioPage; Insert: any; Update: any };
      bio_links: { Row: BioLink; Insert: any; Update: any };
      ai_knowledge_base: { Row: AIKnowledgeBase; Insert: any; Update: any };
      ai_conversations: { Row: AIConversation; Insert: any; Update: any };
      comment_rules: { Row: CommentRule; Insert: any; Update: any };
      comment_events: { Row: CommentEvent; Insert: any; Update: any };
      analytics_events: { Row: AnalyticsEvent; Insert: any; Update: any };
      brand_reports: { Row: BrandReport; Insert: any; Update: any };
      notification_preferences: { Row: NotificationPreference; Insert: any; Update: any };
      invoices: { Row: Invoice; Insert: any; Update: any };
      usage_counters: { Row: UsageCounter; Insert: any; Update: any };
    };
    Views: Record<string, never>;
    Functions: {
      increment_usage_counter: { Args: { p_user_id: string; p_month: string; p_field: string }; Returns: void };
      increment_bio_link_click: { Args: { p_link_id: string }; Returns: void };
    };
    Enums: { plan_tier: PlanTier };
  };
};
