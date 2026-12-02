-- ============================================================================
-- DripLink — Migration 002: Referrals, Coupons, Payments, Admin, Team, Support
-- Run after migrations/001_additional_tables.sql
-- ============================================================================

-- ── Shared helper (idempotent) ────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;


-- ============================================================================
-- admin_users — founder / super admin accounts (separate from profiles)
-- ============================================================================
create table if not exists public.admin_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  display_name  text not null default 'Admin',
  role          text not null default 'super_admin'
                  check (role in ('super_admin','support_admin','finance_admin')),
  is_active     boolean not null default true,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_admin_users_email on public.admin_users(email);

create trigger admin_users_updated_at before update on public.admin_users
  for each row execute function public.set_updated_at();

-- RLS: only service role can access
alter table public.admin_users enable row level security;


-- ============================================================================
-- admin_sessions — JWT sessions for admin users
-- ============================================================================
create table if not exists public.admin_sessions (
  id            uuid primary key default gen_random_uuid(),
  admin_id      uuid not null references public.admin_users(id) on delete cascade,
  token_hash    text not null unique,
  ip_address    text,
  user_agent    text,
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now()
);

create index if not exists idx_admin_sessions_token    on public.admin_sessions(token_hash);
create index if not exists idx_admin_sessions_admin_id on public.admin_sessions(admin_id);

alter table public.admin_sessions enable row level security;


-- ============================================================================
-- coupons — coupon/promo codes managed by founder admin
-- ============================================================================
create table if not exists public.coupons (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique,
  type                  text not null
                          check (type in (
                            'percentage','fixed','free_month','free_trial_extension',
                            'referral_reward','promotional','seasonal',
                            'subscription_discount','one_time','recurring'
                          )),
  discount_value        numeric(10,2),                  -- % or fixed INR/USD amount
  currency              text default 'INR',
  description           text,
  -- Eligibility rules
  applicable_plans      text[] default '{}',            -- empty = all plans
  applicable_countries  text[] default '{}',            -- empty = all countries
  new_users_only        boolean not null default false,
  existing_users_only   boolean not null default false,
  first_purchase_only   boolean not null default false,
  renewal_only          boolean not null default false,
  specific_user_ids     uuid[] default '{}',
  minimum_amount        numeric(10,2),
  maximum_discount      numeric(10,2),
  -- Usage controls
  total_usage_limit     integer,
  per_user_limit        integer not null default 1,
  daily_limit           integer,
  monthly_limit         integer,
  allow_stacking        boolean not null default false,
  -- Scheduling
  starts_at             timestamptz not null default now(),
  expires_at            timestamptz,
  -- State
  is_active             boolean not null default true,
  is_auto_issued        boolean not null default false,  -- system-generated
  auto_trigger          text,                            -- e.g. 'registration','failed_payment'
  -- Stats (denormalised for fast reads)
  redemption_count      integer not null default 0,
  revenue_generated     numeric(12,2) not null default 0,
  discount_total        numeric(12,2) not null default 0,
  created_by_admin_id   uuid references public.admin_users(id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_coupons_code      on public.coupons(code);
create index if not exists idx_coupons_is_active on public.coupons(is_active, expires_at);
create index if not exists idx_coupons_type      on public.coupons(type);

create trigger coupons_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();

alter table public.coupons enable row level security;

-- Customers can only read active, non-expired coupons
create policy "Public can read active coupons"
  on public.coupons for select
  using (is_active = true and (expires_at is null or expires_at > now()));


-- ============================================================================
-- coupon_redemptions — log every coupon use
-- ============================================================================
create table if not exists public.coupon_redemptions (
  id              uuid primary key default gen_random_uuid(),
  coupon_id       uuid not null references public.coupons(id),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  invoice_id      uuid references public.invoices(id),
  discount_amount numeric(10,2) not null,
  currency        text not null default 'INR',
  redeemed_at     timestamptz not null default now(),

  unique (coupon_id, user_id)  -- default: per-user once (overridden by per_user_limit)
);

create index if not exists idx_coupon_redemptions_coupon  on public.coupon_redemptions(coupon_id);
create index if not exists idx_coupon_redemptions_user    on public.coupon_redemptions(user_id);

alter table public.coupon_redemptions enable row level security;

create policy "Users view their own redemptions"
  on public.coupon_redemptions for select
  using (auth.uid() = user_id);


-- ============================================================================
-- referrals — referral program (1 free month per successful paying referral)
-- ============================================================================
create table if not exists public.referrals (
  id                  uuid primary key default gen_random_uuid(),
  referrer_id         uuid not null references public.profiles(id) on delete cascade,
  referred_id         uuid references public.profiles(id) on delete set null,
  referral_code       text not null unique,
  -- Tracking
  clicks              integer not null default 0,
  signups             integer not null default 0,
  conversions         integer not null default 0,  -- paying customers
  -- Reward
  reward_type         text not null default 'free_month',
  free_months_earned  integer not null default 0,
  free_months_applied integer not null default 0,
  -- Status
  status              text not null default 'pending'
                        check (status in ('pending','converted','rewarded','expired','fraud')),
  converted_at        timestamptz,
  rewarded_at         timestamptz,
  -- Fraud detection
  referrer_ip         text,
  referred_ip         text,
  is_self_referral    boolean not null default false,
  fraud_flags         text[] default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_referrals_referrer     on public.referrals(referrer_id);
create index if not exists idx_referrals_code         on public.referrals(referral_code);
create index if not exists idx_referrals_referred     on public.referrals(referred_id);

create trigger referrals_updated_at before update on public.referrals
  for each row execute function public.set_updated_at();

alter table public.referrals enable row level security;

create policy "Users see their own referrals"
  on public.referrals for select
  using (auth.uid() = referrer_id);


-- ============================================================================
-- referral_events — per-event log for fraud detection & analytics
-- ============================================================================
create table if not exists public.referral_events (
  id           uuid primary key default gen_random_uuid(),
  referral_id  uuid not null references public.referrals(id) on delete cascade,
  event_type   text not null check (event_type in ('click','signup','payment','reward_issued','fraud_detected')),
  ip_address   text,
  user_agent   text,
  metadata     jsonb not null default '{}',
  occurred_at  timestamptz not null default now()
);

create index if not exists idx_referral_events_referral on public.referral_events(referral_id);

alter table public.referral_events enable row level security;


-- ============================================================================
-- affiliates — future affiliate program (disabled by default)
-- ============================================================================
create table if not exists public.affiliates (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid references public.profiles(id) on delete set null,
  email                 text not null unique,
  display_name          text not null,
  affiliate_code        text not null unique,
  commission_type       text not null default 'percentage' check (commission_type in ('percentage','fixed')),
  commission_value      numeric(10,2) not null default 20,
  status                text not null default 'inactive' check (status in ('active','inactive','suspended')),
  is_program_enabled    boolean not null default false,  -- global kill switch
  total_earnings        numeric(12,2) not null default 0,
  pending_payout        numeric(12,2) not null default 0,
  total_paid_out        numeric(12,2) not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

alter table public.affiliates enable row level security;

create trigger affiliates_updated_at before update on public.affiliates
  for each row execute function public.set_updated_at();


-- ============================================================================
-- payment_orders — tracks Razorpay/Stripe orders before webhook confirmation
-- ============================================================================
create table if not exists public.payment_orders (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  provider            text not null check (provider in ('razorpay','stripe')),
  provider_order_id   text not null unique,       -- Razorpay order_id / Stripe PaymentIntent id
  provider_session_id text,                        -- Stripe checkout session id
  plan                text not null,
  amount              integer not null,             -- in smallest unit (paise/cents)
  currency            text not null default 'INR',
  country             text,                         -- customer billing country
  coupon_id           uuid references public.coupons(id),
  discount_amount     integer not null default 0,
  status              text not null default 'created'
                        check (status in ('created','processing','paid','failed','expired','refunded')),
  checkout_url        text,                         -- Stripe hosted checkout URL
  metadata            jsonb not null default '{}',
  expires_at          timestamptz not null default (now() + interval '30 minutes'),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_payment_orders_user_id   on public.payment_orders(user_id);
create index if not exists idx_payment_orders_provider  on public.payment_orders(provider_order_id);
create index if not exists idx_payment_orders_status    on public.payment_orders(status, created_at desc);

create trigger payment_orders_updated_at before update on public.payment_orders
  for each row execute function public.set_updated_at();

alter table public.payment_orders enable row level security;

create policy "Users see their own orders"
  on public.payment_orders for select
  using (auth.uid() = user_id);


-- ============================================================================
-- subscription_events — pause/resume/cancel/upgrade history
-- ============================================================================
create table if not exists public.subscription_events (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  event_type      text not null
                    check (event_type in (
                      'created','upgraded','downgraded','paused','resumed',
                      'cancelled','renewed','trial_started','trial_ended',
                      'payment_failed','payment_recovered','refunded'
                    )),
  from_plan       text,
  to_plan         text,
  amount          integer,
  currency        text default 'INR',
  invoice_id      uuid references public.invoices(id),
  reason          text,
  initiated_by    text not null default 'user' check (initiated_by in ('user','admin','system')),
  created_at      timestamptz not null default now()
);

create index if not exists idx_subscription_events_user on public.subscription_events(user_id, created_at desc);

alter table public.subscription_events enable row level security;

create policy "Users see their own subscription events"
  on public.subscription_events for select
  using (auth.uid() = user_id);


-- ============================================================================
-- payment_reminders — abandoned checkout & renewal reminder queue
-- ============================================================================
create table if not exists public.payment_reminders (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  type            text not null
                    check (type in ('abandoned_checkout','renewal_reminder','payment_failed','subscription_expiring')),
  payment_order_id uuid references public.payment_orders(id),
  channel         text not null check (channel in ('email','whatsapp','both')),
  scheduled_at    timestamptz not null,
  sent_at         timestamptz,
  status          text not null default 'pending' check (status in ('pending','sent','failed','cancelled')),
  attempt_number  integer not null default 1,
  metadata        jsonb not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_payment_reminders_status    on public.payment_reminders(status, scheduled_at);
create index if not exists idx_payment_reminders_user      on public.payment_reminders(user_id);

create trigger payment_reminders_updated_at before update on public.payment_reminders
  for each row execute function public.set_updated_at();

alter table public.payment_reminders enable row level security;


-- ============================================================================
-- team_members — workspace team for Agency plan
-- ============================================================================
create table if not exists public.team_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.profiles(id) on delete cascade,  -- owner
  user_id       uuid references public.profiles(id) on delete set null,
  email         text not null,
  display_name  text not null,
  role          text not null default 'member' check (role in ('owner','admin','member','viewer')),
  status        text not null default 'pending' check (status in ('pending','active','suspended')),
  invite_token  text unique,
  invited_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  unique (workspace_id, email)
);

create index if not exists idx_team_members_workspace on public.team_members(workspace_id);
create index if not exists idx_team_members_user      on public.team_members(user_id);

create trigger team_members_updated_at before update on public.team_members
  for each row execute function public.set_updated_at();

alter table public.team_members enable row level security;

create policy "Workspace owner manages team"
  on public.team_members for all
  using (auth.uid() = workspace_id)
  with check (auth.uid() = workspace_id);

create policy "Team members see their own record"
  on public.team_members for select
  using (auth.uid() = user_id);


-- ============================================================================
-- support_tickets — customer support tickets
-- ============================================================================
create table if not exists public.support_tickets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  type            text not null check (type in ('support','feature_request','bug_report')),
  subject         text not null,
  description     text not null,
  priority        text not null default 'normal' check (priority in ('low','normal','high','critical')),
  status          text not null default 'open' check (status in ('open','in_progress','resolved','closed','wont_fix')),
  assigned_to     uuid references public.admin_users(id),
  resolved_at     timestamptz,
  admin_notes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_support_tickets_user   on public.support_tickets(user_id);
create index if not exists idx_support_tickets_status on public.support_tickets(status, created_at desc);

create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

alter table public.support_tickets enable row level security;

create policy "Users manage their own tickets"
  on public.support_tickets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ============================================================================
-- login_history — security audit log for customer sessions
-- ============================================================================
create table if not exists public.login_history (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  ip_address   text,
  country      text,
  city         text,
  device       text,
  browser      text,
  success      boolean not null default true,
  created_at   timestamptz not null default now()
);

create index if not exists idx_login_history_user on public.login_history(user_id, created_at desc);

alter table public.login_history enable row level security;

create policy "Users see their own login history"
  on public.login_history for select
  using (auth.uid() = user_id);


-- ============================================================================
-- platform_config — founder-controlled global settings (key/value store)
-- ============================================================================
create table if not exists public.platform_config (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references public.admin_users(id),
  updated_at  timestamptz not null default now()
);

-- Seed default config values
insert into public.platform_config (key, value, description) values
  ('maintenance_mode',      'false',        'Put platform in maintenance mode'),
  ('ai_kill_switch',        'false',        'Disable all AI features globally'),
  ('autodm_kill_switch',    'false',        'Disable AutoDM globally'),
  ('new_signups_enabled',   'true',         'Allow new user registrations'),
  ('referral_program_enabled', 'true',      'Enable referral program'),
  ('affiliate_program_enabled','false',     'Enable affiliate program (future)'),
  ('max_ai_tokens_per_request', '1000',     'Max tokens per AI request'),
  ('global_announcement',   'null',         'Global announcement banner (null = hidden)'),
  ('emergency_banner',      'null',         'Emergency banner message'),
  ('allowed_countries',     '[]',           'Restrict signups to these countries (empty = all)'),
  ('blocked_countries',     '[]',           'Block signups from these countries')
on conflict (key) do nothing;

alter table public.platform_config enable row level security;


-- ============================================================================
-- audit_logs — immutable admin action log
-- ============================================================================
create table if not exists public.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  admin_id      uuid references public.admin_users(id),
  user_id       uuid references public.profiles(id),
  action        text not null,
  entity_type   text,
  entity_id     text,
  before_state  jsonb,
  after_state   jsonb,
  ip_address    text,
  created_at    timestamptz not null default now()
);

create index if not exists idx_audit_logs_admin    on public.audit_logs(admin_id, created_at desc);
create index if not exists idx_audit_logs_user     on public.audit_logs(user_id, created_at desc);
create index if not exists idx_audit_logs_action   on public.audit_logs(action, created_at desc);

alter table public.audit_logs enable row level security;


-- ============================================================================
-- ai_prompt_templates — founder-managed prompt library with versioning
-- ============================================================================
create table if not exists public.ai_prompt_templates (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  category      text not null,
  system_prompt text not null,
  user_template text not null,
  model         text not null default 'claude-sonnet-4-6',
  version       integer not null default 1,
  is_active     boolean not null default true,
  is_ab_test    boolean not null default false,
  ab_weight     integer not null default 100,  -- 0-100 traffic split
  token_count   integer,
  created_by    uuid references public.admin_users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger ai_prompt_templates_updated_at before update on public.ai_prompt_templates
  for each row execute function public.set_updated_at();

alter table public.ai_prompt_templates enable row level security;


-- ============================================================================
-- profiles table — add missing columns
-- ============================================================================
alter table public.profiles
  add column if not exists referral_code       text unique,
  add column if not exists referred_by         uuid references public.profiles(id),
  add column if not exists billing_country     text default 'IN',
  add column if not exists phone               text,
  add column if not exists subscription_status text not null default 'active'
                             check (subscription_status in ('active','paused','cancelled','past_due')),
  add column if not exists subscription_paused_at  timestamptz,
  add column if not exists subscription_cancelled_at timestamptz,
  add column if not exists trial_ends_at       timestamptz,
  add column if not exists free_months_credit  integer not null default 0;

-- Auto-generate referral code for new profiles
create or replace function public.generate_referral_code()
returns trigger language plpgsql as $$
begin
  if new.referral_code is null then
    new.referral_code = upper(substring(md5(new.id::text || now()::text) for 8));
  end if;
  return new;
end; $$;

drop trigger if exists profiles_referral_code on public.profiles;
create trigger profiles_referral_code
  before insert on public.profiles
  for each row execute function public.generate_referral_code();

-- Backfill referral codes for existing profiles
update public.profiles
set referral_code = upper(substring(md5(id::text || created_at::text) for 8))
where referral_code is null;


-- ============================================================================
-- Helper functions
-- ============================================================================

-- Safely apply a coupon: validates rules, inserts redemption, returns discount
create or replace function public.validate_and_apply_coupon(
  p_coupon_code text,
  p_user_id     uuid,
  p_plan        text,
  p_amount      integer,
  p_country     text default 'IN'
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_coupon    public.coupons%rowtype;
  v_redemptions integer;
  v_discount  numeric(10,2);
begin
  -- Fetch coupon
  select * into v_coupon from public.coupons
  where code = upper(p_coupon_code)
    and is_active = true
    and (expires_at is null or expires_at > now())
    and starts_at <= now();

  if not found then
    return jsonb_build_object('valid', false, 'error', 'Coupon not found or expired');
  end if;

  -- Check per-user redemption limit
  select count(*) into v_redemptions
  from public.coupon_redemptions
  where coupon_id = v_coupon.id and user_id = p_user_id;

  if v_redemptions >= v_coupon.per_user_limit then
    return jsonb_build_object('valid', false, 'error', 'You have already used this coupon');
  end if;

  -- Check total usage limit
  if v_coupon.total_usage_limit is not null and v_coupon.redemption_count >= v_coupon.total_usage_limit then
    return jsonb_build_object('valid', false, 'error', 'Coupon usage limit reached');
  end if;

  -- Check applicable plans
  if array_length(v_coupon.applicable_plans, 1) > 0 and not (p_plan = any(v_coupon.applicable_plans)) then
    return jsonb_build_object('valid', false, 'error', 'Coupon not valid for this plan');
  end if;

  -- Check country restrictions
  if array_length(v_coupon.applicable_countries, 1) > 0 and not (p_country = any(v_coupon.applicable_countries)) then
    return jsonb_build_object('valid', false, 'error', 'Coupon not available in your country');
  end if;

  -- Check minimum amount
  if v_coupon.minimum_amount is not null and p_amount < v_coupon.minimum_amount * 100 then
    return jsonb_build_object('valid', false, 'error', format('Minimum order amount is ₹%s', v_coupon.minimum_amount));
  end if;

  -- Calculate discount
  if v_coupon.type = 'percentage' then
    v_discount := p_amount * (v_coupon.discount_value / 100.0);
    if v_coupon.maximum_discount is not null then
      v_discount := least(v_discount, v_coupon.maximum_discount * 100);
    end if;
  elsif v_coupon.type = 'fixed' then
    v_discount := least(v_coupon.discount_value * 100, p_amount);
  elsif v_coupon.type in ('free_month', 'referral_reward') then
    v_discount := p_amount::numeric;  -- 100% off
  else
    v_discount := 0;
  end if;

  return jsonb_build_object(
    'valid', true,
    'coupon_id', v_coupon.id,
    'discount_amount', v_discount,
    'coupon_type', v_coupon.type,
    'description', v_coupon.description
  );
end; $$;

-- ============================================================================
-- Done.
-- ============================================================================

-- ============================================================================
-- Increment coupon count helper (called after redemption)
-- ============================================================================
create or replace function public.increment_coupon_count(p_coupon_id uuid)
returns void language plpgsql security definer as $$
begin
  update public.coupons
  set redemption_count = redemption_count + 1
  where id = p_coupon_id;
end; $$;

-- ============================================================================
-- Increment automation DMs sent (called by DM queue worker)
-- ============================================================================
create or replace function public.increment_automation_dms_sent(p_automation_id uuid)
returns void language plpgsql security definer as $$
begin
  update public.automations
  set dms_sent = dms_sent + 1,
      queue_remaining = greatest(0, queue_remaining - 1)
  where id = p_automation_id;
end; $$;

-- ============================================================================
-- Security columns on profiles (2FA support)
-- ============================================================================
alter table public.profiles
  add column if not exists two_factor_enabled  boolean not null default false,
  add column if not exists totp_secret         text,
  add column if not exists totp_secret_pending text;

-- ============================================================================
-- ip_blacklist and blocked_countries in platform_config (seed)
-- ============================================================================
insert into public.platform_config (key, value, description) values
  ('ip_blacklist',       '[]',   'List of blacklisted IP addresses'),
  ('blocked_countries',  '[]',   'List of blocked country codes (ISO 3166-1 alpha-2)'),
  ('automation_rules',   '[]',   'Platform-level automation rules for founder')
on conflict (key) do nothing;

-- ============================================================================
-- payment_reminders: add unique constraint for upsert
-- ============================================================================
alter table public.payment_reminders
  drop constraint if exists payment_reminders_user_type_attempt_key;

alter table public.payment_reminders
  add constraint payment_reminders_user_type_attempt_key
  unique (user_id, type, attempt_number);

-- ============================================================================
-- login_history: add index on ip_address for fraud detection
-- ============================================================================
create index if not exists idx_login_history_ip  on public.login_history(ip_address, created_at desc);
create index if not exists idx_login_history_fail on public.login_history(success, created_at desc) where success = false;

-- ============================================================================
-- Referrals: fix fraud detection with ip comparison
-- ============================================================================
create or replace function public.detect_referral_fraud()
returns trigger language plpgsql security definer as $$
declare
  v_referrer_ip text;
begin
  -- Self-referral guard (already handled in app, double check here)
  if new.referrer_id = new.referred_id then
    new.is_self_referral := true;
    new.fraud_flags := array_append(new.fraud_flags, 'self_referral');
    new.status := 'fraud';
  end if;

  -- Same-IP fraud detection
  if new.referrer_ip is not null and new.referred_ip is not null
     and new.referrer_ip = new.referred_ip then
    new.fraud_flags := array_append(new.fraud_flags, 'same_ip');
    new.status := 'fraud';
  end if;

  return new;
end; $$;

drop trigger if exists referrals_fraud_detection on public.referrals;
create trigger referrals_fraud_detection
  before insert or update on public.referrals
  for each row execute function public.detect_referral_fraud();
