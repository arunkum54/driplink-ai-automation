-- ============================================================================
-- DripLink — Additional Tables Migration
-- Run AFTER supabase/schema.sql (which creates profiles + instagram_accounts)
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE throughout.
-- ============================================================================

-- ── Shared trigger: keep updated_at current ──────────────────────────────────
-- Already defined in schema.sql as public.set_updated_at().
-- We reuse it here; no need to redefine.


-- ============================================================================
-- automations — comment-to-DM keyword triggers
-- ============================================================================
create table if not exists public.automations (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  ig_account_id     uuid references public.instagram_accounts(id) on delete set null,
  keyword           text not null,
  post_ref          text,                                 -- Instagram media ID or descriptive title
  post_type         text not null default 'Reel'
                      check (post_type in ('Reel','Post','Story','Carousel')),
  message_template  text not null,
  follower_gate     text not null default 'everyone'
                      check (follower_gate in ('everyone','followers_only','non_followers_only')),
  status            text not null default 'active'
                      check (status in ('active','paused','archived')),
  dms_sent          integer not null default 0,
  queue_remaining   integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- One user cannot have two active automations with the same keyword
  unique (user_id, keyword)
);

comment on table public.automations is
  'Comment-to-DM keyword trigger rules. A follower commenting the keyword triggers a DM.';

create index if not exists idx_automations_user_id    on public.automations(user_id);
create index if not exists idx_automations_status     on public.automations(user_id, status);
create index if not exists idx_automations_ig_account on public.automations(ig_account_id);

drop trigger if exists automations_set_updated_at on public.automations;
create trigger automations_set_updated_at
  before update on public.automations
  for each row execute function public.set_updated_at();

-- RLS
alter table public.automations enable row level security;

drop policy if exists "Users can manage their own automations" on public.automations;
create policy "Users can manage their own automations"
  on public.automations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- dm_queue — outbound DM queue (Meta allows 1,000 DMs/day; extras are queued)
-- ============================================================================
create table if not exists public.dm_queue (
  id                      uuid primary key default gen_random_uuid(),
  automation_id           uuid not null references public.automations(id) on delete cascade,
  ig_account_id           uuid not null references public.instagram_accounts(id) on delete cascade,
  recipient_ig_user_id    text not null,
  recipient_username      text not null,
  message                 text not null,
  status                  text not null default 'queued'
                            check (status in ('sent','queued','failed')),
  scheduled_at            timestamptz not null default now(),
  sent_at                 timestamptz,
  error_message           text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

comment on table public.dm_queue is
  'Outbound DM queue. A background worker polls this table, sends DMs via Meta Graph API (max 1,000/day), and updates status.';

create index if not exists idx_dm_queue_status       on public.dm_queue(status, scheduled_at);
create index if not exists idx_dm_queue_automation   on public.dm_queue(automation_id);
create index if not exists idx_dm_queue_ig_account   on public.dm_queue(ig_account_id);

drop trigger if exists dm_queue_set_updated_at on public.dm_queue;
create trigger dm_queue_set_updated_at
  before update on public.dm_queue
  for each row execute function public.set_updated_at();

-- RLS: service role only (background worker uses service key)
alter table public.dm_queue enable row level security;


-- ============================================================================
-- leads — email/phone contacts captured via bio page lead gate
-- ============================================================================
create table if not exists public.leads (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  ig_account_id   uuid references public.instagram_accounts(id) on delete set null,
  automation_id   uuid references public.automations(id) on delete set null,
  name            text,
  email           text not null,
  phone           text,
  source_keyword  text,
  source_post     text,
  status          text not null default 'new'
                    check (status in ('new','contacted','converted')),
  notes           text,
  captured_at     timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.leads is
  'Email/phone contacts captured via bio page lead gate or AutoDM flow.';

create index if not exists idx_leads_user_id    on public.leads(user_id);
create index if not exists idx_leads_status     on public.leads(user_id, status);
create index if not exists idx_leads_email      on public.leads(user_id, email);
create index if not exists idx_leads_captured   on public.leads(user_id, captured_at desc);

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

alter table public.leads enable row level security;

drop policy if exists "Users manage their own leads" on public.leads;
create policy "Users manage their own leads"
  on public.leads for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- bio_pages — Smart Link-in-Bio pages
-- ============================================================================
create table if not exists public.bio_pages (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  ig_account_id       uuid references public.instagram_accounts(id) on delete set null,
  slug                text not null,
  display_name        text not null,
  bio                 text,
  avatar_url          text,
  theme               text not null default 'minimal',
  custom_domain       text,
  lead_gate_enabled   boolean not null default false,
  remove_branding     boolean not null default false,
  is_published        boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  unique (slug),
  unique (user_id)        -- one bio page per DripLink account
);

comment on table public.bio_pages is
  'Smart Link-in-Bio page configuration per user.';

create index if not exists idx_bio_pages_slug    on public.bio_pages(slug);
create index if not exists idx_bio_pages_user_id on public.bio_pages(user_id);

drop trigger if exists bio_pages_set_updated_at on public.bio_pages;
create trigger bio_pages_set_updated_at
  before update on public.bio_pages
  for each row execute function public.set_updated_at();

alter table public.bio_pages enable row level security;

drop policy if exists "Users manage their own bio page" on public.bio_pages;
create policy "Users manage their own bio page"
  on public.bio_pages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Public can read published bio pages" on public.bio_pages;
create policy "Public can read published bio pages"
  on public.bio_pages for select
  using (is_published = true);


-- ============================================================================
-- bio_links — individual links on a bio page
-- ============================================================================
create table if not exists public.bio_links (
  id            uuid primary key default gen_random_uuid(),
  bio_page_id   uuid not null references public.bio_pages(id) on delete cascade,
  label         text not null,
  url           text not null,
  is_active     boolean not null default true,
  position      integer not null default 0,
  click_count   integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.bio_links is
  'Individual links shown on a bio page, ordered by position.';

create index if not exists idx_bio_links_page_id  on public.bio_links(bio_page_id, position);

drop trigger if exists bio_links_set_updated_at on public.bio_links;
create trigger bio_links_set_updated_at
  before update on public.bio_links
  for each row execute function public.set_updated_at();

alter table public.bio_links enable row level security;

drop policy if exists "Bio page owner manages links" on public.bio_links;
create policy "Bio page owner manages links"
  on public.bio_links for all
  using (
    exists (
      select 1 from public.bio_pages p
      where p.id = bio_page_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.bio_pages p
      where p.id = bio_page_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "Public can read active links on published pages" on public.bio_links;
create policy "Public can read active links on published pages"
  on public.bio_links for select
  using (
    is_active = true
    and exists (
      select 1 from public.bio_pages p
      where p.id = bio_page_id and p.is_published = true
    )
  );


-- ============================================================================
-- ai_knowledge_base — FAQ content for AI DM Concierge
-- ============================================================================
create table if not exists public.ai_knowledge_base (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  ig_account_id   uuid references public.instagram_accounts(id) on delete set null,
  faq_content     text not null default '',
  tone            text not null default 'friendly'
                    check (tone in ('formal','friendly','regional')),
  ai_enabled      boolean not null default true,
  updated_at      timestamptz not null default now(),

  unique (user_id)
);

comment on table public.ai_knowledge_base is
  'FAQ/Q&A content used to train the AI DM Concierge for each creator.';

drop trigger if exists ai_knowledge_base_set_updated_at on public.ai_knowledge_base;
create trigger ai_knowledge_base_set_updated_at
  before update on public.ai_knowledge_base
  for each row execute function public.set_updated_at();

alter table public.ai_knowledge_base enable row level security;

drop policy if exists "Users manage their own AI knowledge base" on public.ai_knowledge_base;
create policy "Users manage their own AI knowledge base"
  on public.ai_knowledge_base for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- ai_conversations — inbound DM threads handled by AI Concierge
-- ============================================================================
create table if not exists public.ai_conversations (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles(id) on delete cascade,
  ig_account_id         uuid references public.instagram_accounts(id) on delete set null,
  follower_ig_user_id   text not null,
  follower_username     text not null,
  last_message          text not null,
  ai_reply              text,
  status                text not null default 'pending'
                          check (status in ('replied','needs_review','pending')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  unique (user_id, follower_ig_user_id)
);

comment on table public.ai_conversations is
  'Inbound DM threads tracked by the AI Concierge. One row per unique follower conversation.';

create index if not exists idx_ai_conversations_user_id on public.ai_conversations(user_id, updated_at desc);
create index if not exists idx_ai_conversations_status  on public.ai_conversations(user_id, status);

drop trigger if exists ai_conversations_set_updated_at on public.ai_conversations;
create trigger ai_conversations_set_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

alter table public.ai_conversations enable row level security;

drop policy if exists "Users manage their own AI conversations" on public.ai_conversations;
create policy "Users manage their own AI conversations"
  on public.ai_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- comment_rules — auto-routing rules for the comment inbox
-- ============================================================================
create table if not exists public.comment_rules (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  ig_account_id   uuid references public.instagram_accounts(id) on delete set null,
  trigger_type    text not null,
  action_type     text not null,
  description     text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_comment_rules_user_id on public.comment_rules(user_id);

drop trigger if exists comment_rules_set_updated_at on public.comment_rules;
create trigger comment_rules_set_updated_at
  before update on public.comment_rules
  for each row execute function public.set_updated_at();

alter table public.comment_rules enable row level security;

drop policy if exists "Users manage their own comment rules" on public.comment_rules;
create policy "Users manage their own comment rules"
  on public.comment_rules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- comment_events — incoming Instagram comments streamed via webhook
-- ============================================================================
create table if not exists public.comment_events (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.profiles(id) on delete cascade,
  ig_account_id           uuid references public.instagram_accounts(id) on delete set null,
  commenter_ig_user_id    text not null,
  commenter_username      text not null,
  comment_text            text not null,
  post_ref                text,
  comment_type            text not null default 'neutral'
                            check (comment_type in ('keyword','purchase_intent','spam','positive','question','neutral')),
  is_liked                boolean not null default false,
  is_hidden               boolean not null default false,
  dm_triggered            boolean not null default false,
  received_at             timestamptz not null default now()
);

comment on table public.comment_events is
  'Instagram comment events received via Meta webhooks, classified by type.';

create index if not exists idx_comment_events_user_id      on public.comment_events(user_id, received_at desc);
create index if not exists idx_comment_events_type         on public.comment_events(user_id, comment_type);
create index if not exists idx_comment_events_ig_account   on public.comment_events(ig_account_id);

alter table public.comment_events enable row level security;

drop policy if exists "Users view their own comment events" on public.comment_events;
create policy "Users view their own comment events"
  on public.comment_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- analytics_events — immutable event log for dashboard charts
-- ============================================================================
create table if not exists public.analytics_events (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  ig_account_id   uuid references public.instagram_accounts(id) on delete set null,
  automation_id   uuid references public.automations(id) on delete set null,
  event_type      text not null
                    check (event_type in ('dm_sent','link_click','lead_captured','ai_reply')),
  post_ref        text,
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

comment on table public.analytics_events is
  'Immutable append-only analytics event log. Never updated, only inserted and queried.';

create index if not exists idx_analytics_events_user_date   on public.analytics_events(user_id, created_at desc);
create index if not exists idx_analytics_events_type        on public.analytics_events(user_id, event_type);
create index if not exists idx_analytics_events_automation  on public.analytics_events(automation_id);
create index if not exists idx_analytics_events_post        on public.analytics_events(user_id, post_ref) where post_ref is not null;

alter table public.analytics_events enable row level security;

drop policy if exists "Users view their own analytics" on public.analytics_events;
create policy "Users view their own analytics"
  on public.analytics_events for select
  using (auth.uid() = user_id);

drop policy if exists "Service role inserts analytics" on public.analytics_events;
create policy "Service role inserts analytics"
  on public.analytics_events for insert
  with check (auth.uid() = user_id);


-- ============================================================================
-- brand_reports — campaign PDF reports for sponsors
-- ============================================================================
create table if not exists public.brand_reports (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  campaign_name     text not null,
  brand_name        text,
  post_ref          text,
  date_range_start  timestamptz not null,
  date_range_end    timestamptz not null,
  dms_sent          integer not null default 0,
  link_clicks       integer not null default 0,
  leads_captured    integer not null default 0,
  purchases         integer not null default 0,
  pdf_url           text,
  is_white_label    boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_brand_reports_user_id on public.brand_reports(user_id, created_at desc);

drop trigger if exists brand_reports_set_updated_at on public.brand_reports;
create trigger brand_reports_set_updated_at
  before update on public.brand_reports
  for each row execute function public.set_updated_at();

alter table public.brand_reports enable row level security;

drop policy if exists "Users manage their own brand reports" on public.brand_reports;
create policy "Users manage their own brand reports"
  on public.brand_reports for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- notification_preferences — per-user email notification toggles
-- ============================================================================
create table if not exists public.notification_preferences (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  weekly_digest       boolean not null default true,
  new_lead            boolean not null default true,
  queue_alert         boolean not null default false,
  ai_review_needed    boolean not null default true,
  payment_receipt     boolean not null default true,
  updated_at          timestamptz not null default now(),

  unique (user_id)
);

drop trigger if exists notification_prefs_set_updated_at on public.notification_preferences;
create trigger notification_prefs_set_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

alter table public.notification_preferences enable row level security;

drop policy if exists "Users manage their own notification preferences" on public.notification_preferences;
create policy "Users manage their own notification preferences"
  on public.notification_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- invoices — payment records (Razorpay / Stripe)
-- ============================================================================
create table if not exists public.invoices (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles(id) on delete cascade,
  plan                  plan_tier not null,
  amount                integer not null,                  -- in smallest currency unit (paise / cents)
  currency              text not null default 'INR'
                          check (currency in ('INR','USD')),
  status                text not null
                          check (status in ('paid','pending','failed','refunded')),
  provider              text not null
                          check (provider in ('razorpay','stripe')),
  provider_payment_id   text,
  invoice_pdf_url       text,
  period_start          timestamptz not null,
  period_end            timestamptz not null,
  created_at            timestamptz not null default now()
);

create index if not exists idx_invoices_user_id on public.invoices(user_id, created_at desc);

alter table public.invoices enable row level security;

drop policy if exists "Users view their own invoices" on public.invoices;
create policy "Users view their own invoices"
  on public.invoices for select
  using (auth.uid() = user_id);


-- ============================================================================
-- usage_counters — monthly rolling counters (DMs, AI replies, leads)
-- ============================================================================
create table if not exists public.usage_counters (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  month             text not null,                          -- 'YYYY-MM'
  dms_sent          integer not null default 0,
  ai_replies_sent   integer not null default 0,
  leads_captured    integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  unique (user_id, month)
);

create index if not exists idx_usage_counters_user_month on public.usage_counters(user_id, month);

drop trigger if exists usage_counters_set_updated_at on public.usage_counters;
create trigger usage_counters_set_updated_at
  before update on public.usage_counters
  for each row execute function public.set_updated_at();

alter table public.usage_counters enable row level security;

drop policy if exists "Users view their own usage" on public.usage_counters;
create policy "Users view their own usage"
  on public.usage_counters for select
  using (auth.uid() = user_id);


-- ============================================================================
-- Helper functions
-- ============================================================================

-- Atomic usage counter increment (used by analytics event tracker and DM sender)
create or replace function public.increment_usage_counter(
  p_user_id uuid,
  p_month   text,
  p_field   text
)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.usage_counters (user_id, month)
  values (p_user_id, p_month)
  on conflict (user_id, month) do nothing;

  if p_field = 'dms_sent' then
    update public.usage_counters
    set dms_sent = dms_sent + 1
    where user_id = p_user_id and month = p_month;
  elsif p_field = 'ai_replies_sent' then
    update public.usage_counters
    set ai_replies_sent = ai_replies_sent + 1
    where user_id = p_user_id and month = p_month;
  elsif p_field = 'leads_captured' then
    update public.usage_counters
    set leads_captured = leads_captured + 1
    where user_id = p_user_id and month = p_month;
  end if;
end;
$$;

-- Atomic bio link click counter
create or replace function public.increment_bio_link_click(p_link_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  update public.bio_links
  set click_count = click_count + 1
  where id = p_link_id;
end;
$$;

-- ============================================================================
-- profiles table additions (safe if columns already exist)
-- ============================================================================
alter table public.profiles
  add column if not exists plan_activated_at timestamptz,
  add column if not exists website text;

-- ============================================================================
-- Done.
-- ============================================================================
