-- ============================================================================
-- DripLink — Supabase schema
-- Run this in the Supabase SQL Editor (Project → SQL Editor → New query)
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE throughout.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enum: subscription plan tiers (matches src/types/index.ts -> Plan)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'plan_tier') then
    create type plan_tier as enum (
      'free',
      'link_pro',
      'dm_starter',
      'creator',
      'creator_pro',
      'agency'
    );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. profiles — one row per DripLink account, linked 1:1 to auth.users
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  display_name    text not null default '',
  email           text not null,
  avatar_url      text,
  plan            plan_tier not null default 'free',
  plan_renews_at  timestamptz,
  has_chosen_plan boolean not null default false,   -- false = new user, hasn't been through /onboarding/plan yet
  language        text not null default 'en',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.profiles is 'One row per DripLink account. Mirrors auth.users, adds product-specific fields (plan, language, etc).';

-- Keep updated_at fresh on every change
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Auto-create a profile row whenever a new auth.users row appears
-- (covers email/password signup, Google OAuth, magic link — all paths)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- If you already ran an earlier version of this schema, run this to add the new column:
-- alter table public.profiles add column if not exists has_chosen_plan boolean not null default false;

-- ----------------------------------------------------------------------------
-- 3. instagram_accounts — connected IG Business accounts (Agency: up to 5)
-- ----------------------------------------------------------------------------
create table if not exists public.instagram_accounts (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  ig_user_id          text not null,            -- Instagram-side account id
  ig_username         text not null,
  follower_count      integer not null default 0,
  is_primary          boolean not null default false,
  access_token        text,                     -- store encrypted/in Vault in production
  token_expires_at    timestamptz,
  connected_at        timestamptz not null default now(),

  unique (user_id, ig_user_id)
);

comment on table public.instagram_accounts is 'Instagram Business accounts connected via Meta Graph API OAuth. One DripLink user can have multiple (Agency plan: up to 5).';

-- ----------------------------------------------------------------------------
-- 4. Row Level Security — every table is private to its owning user
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.instagram_accounts enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

drop policy if exists "Users can view their own IG accounts" on public.instagram_accounts;
create policy "Users can view their own IG accounts"
  on public.instagram_accounts for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own IG accounts" on public.instagram_accounts;
create policy "Users can insert their own IG accounts"
  on public.instagram_accounts for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own IG accounts" on public.instagram_accounts;
create policy "Users can delete their own IG accounts"
  on public.instagram_accounts for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Helpful index
-- ----------------------------------------------------------------------------
create index if not exists idx_instagram_accounts_user_id on public.instagram_accounts (user_id);

-- ============================================================================
-- Done. Next steps in Supabase Dashboard:
-- 1. Authentication → Providers → enable "Email" (on by default) and "Google"
--    (paste your Google OAuth Client ID + Secret there).
-- 2. Authentication → URL Configuration → set Site URL to your deployed URL
--    and add http://localhost:3000/** to Redirect URLs for local dev.
-- 3. Copy Project URL + anon public key into .env.local (see .env.local.example).
-- ============================================================================
