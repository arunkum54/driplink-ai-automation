-- ============================================================================
-- 005_billing_cycle.sql
-- Adds billing_cycle column to profiles, invoices, and payment_orders tables.
-- Supports monthly and annual billing introduced in the frontend pricing toggle.
-- ============================================================================

-- profiles — store the active billing cycle so renewal logic knows what to extend
alter table public.profiles
  add column if not exists billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'annual'));

-- invoices — record whether this invoice was for a monthly or annual period
alter table public.invoices
  add column if not exists billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'annual'));

-- payment_orders — we store billing_cycle in metadata (jsonb) already via the
-- service layer, but adding a dedicated column makes querying/reporting easier
alter table public.payment_orders
  add column if not exists billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'annual'));