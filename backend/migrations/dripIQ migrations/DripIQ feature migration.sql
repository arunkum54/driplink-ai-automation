-- ============================================================
-- Migration 005 — DripIQ + AI Campaign Generator (CLEAN)
-- Run this in your Supabase SQL editor
-- ============================================================

-- ── 1. Add coin wallets to profiles ─────────────────────────
alter table public.profiles
  add column if not exists drip_iq_coins   integer not null default 0,
  add column if not exists campaign_coins  integer not null default 0;

-- ── 2. DripIQ — per-creator settings ────────────────────────
create table if not exists public.drip_iq_settings (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  is_enabled       boolean not null default true,
  questions        jsonb not null default '["Are you an individual or business?","What is your monthly budget?","Which city or country are you from?","When are you planning to buy?"]',
  tone             text not null default 'friendly'
                     check (tone in ('friendly', 'formal', 'regional')),
  opening_message  text not null default 'Thanks for reaching out! Can I ask you a couple of quick questions first?',
  closing_message  text not null default 'Amazing! Someone from our team will reach out to you shortly.',
  whatsapp_number  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id)
);

-- ── 3. DripIQ — qualification conversations (THIS is the lead store) ──
create table if not exists public.lead_qual_sessions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles(id) on delete cascade,
  ig_account_id         uuid references public.instagram_accounts(id) on delete set null,
  automation_id         uuid references public.automations(id) on delete set null,
  follower_ig_user_id   text not null,
  follower_username     text not null,
  conversation          jsonb not null default '[]',
  step                  integer not null default 0,
  answers               jsonb not null default '{}',
  score                 integer,
  tier                  text check (tier in ('hot', 'warm', 'cold')),
  status                text not null default 'active'
                          check (status in ('active', 'completed', 'abandoned')),
  coin_deducted         boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_lqs_user_status
  on public.lead_qual_sessions(user_id, status);

create index if not exists idx_lqs_follower
  on public.lead_qual_sessions(user_id, follower_ig_user_id);

-- ── 4. Coin purchase ledger (DripIQ + Campaign) ──────────────
create table if not exists public.coin_purchases (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  product             text not null check (product in ('drip_iq', 'campaign')),
  coins               integer not null,
  amount              integer not null,
  currency            text not null,
  provider            text not null check (provider in ('razorpay', 'stripe')),
  provider_order_id   text,
  provider_payment_id text,
  status              text not null default 'pending'
                        check (status in ('pending', 'paid', 'failed')),
  created_at          timestamptz not null default now()
);

create index if not exists idx_coin_purchases_user
  on public.coin_purchases(user_id, product, created_at desc);

-- ── 5. Generated campaigns store ─────────────────────────────
create table if not exists public.generated_campaigns (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  description     text not null,
  generated_data  jsonb not null,
  status          text not null default 'draft'
                    check (status in ('draft', 'applied', 'discarded')),
  applied_at      timestamptz,
  coin_deducted   boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_gen_campaigns_user
  on public.generated_campaigns(user_id, created_at desc);

-- ── 6. RPC functions for safe atomic coin operations ─────────
create or replace function add_drip_iq_coins(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer as $$
begin
  update public.profiles
  set drip_iq_coins = greatest(0, coalesce(drip_iq_coins, 0) + p_amount)
  where id = p_user_id;
end;
$$;

create or replace function add_campaign_coins(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer as $$
begin
  update public.profiles
  set campaign_coins = greatest(0, coalesce(campaign_coins, 0) + p_amount)
  where id = p_user_id;
end;
$$;

create or replace function decrement_drip_iq_coins(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer as $$
begin
  update public.profiles
  set drip_iq_coins = greatest(0, coalesce(drip_iq_coins, 0) - p_amount)
  where id = p_user_id;
end;
$$;