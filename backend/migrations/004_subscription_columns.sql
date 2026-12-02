-- ============================================================================
-- DripLink — Migration 004: Subscription Provider Columns
-- Run after 003_phase3_additions.sql
-- ============================================================================

-- Stripe customer ID — reused across multiple subscriptions so user
-- is not recreated as a new customer on each renewal
alter table public.profiles
  add column if not exists stripe_customer_id       text,
  add column if not exists stripe_subscription_id   text,
  add column if not exists razorpay_subscription_id text,
  add column if not exists razorpay_plan_cache       jsonb not null default '{}';

-- Index for webhook lookups — Stripe/Razorpay send subscription ID,
-- we need to find the user quickly
create index if not exists idx_profiles_stripe_customer
  on public.profiles(stripe_customer_id)
  where stripe_customer_id is not null;

create index if not exists idx_profiles_stripe_sub
  on public.profiles(stripe_subscription_id)
  where stripe_subscription_id is not null;

create index if not exists idx_profiles_razorpay_sub
  on public.profiles(razorpay_subscription_id)
  where razorpay_subscription_id is not null;

-- ============================================================================
-- Done — Migration 004 complete.
-- ============================================================================