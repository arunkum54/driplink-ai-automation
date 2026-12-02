-- ============================================================================
-- DripLink — Migration 004: Live Operations Dashboard Tables
-- Run after migrations/003_phase3_additions.sql
-- ============================================================================

-- ── system_alerts — active platform alerts (threshold breaches, failures) ────
create table if not exists public.system_alerts (
  id           uuid primary key default gen_random_uuid(),
  level        text not null check (level in ('info', 'warning', 'critical')),
  category     text not null,    -- 'queue', 'payment', 'api', 'infra', 'abuse'
  title        text not null,
  message      text not null,
  metadata     jsonb not null default '{}',
  is_resolved  boolean not null default false,
  resolved_at  timestamptz,
  resolved_by  uuid references public.admin_users(id),
  created_at   timestamptz not null default now()
);

create index if not exists idx_system_alerts_unresolved
  on public.system_alerts(is_resolved, created_at desc)
  where is_resolved = false;

create index if not exists idx_system_alerts_level
  on public.system_alerts(level, created_at desc);

alter table public.system_alerts enable row level security;
-- Service role only — no customer access


-- ── error_logs — application error capture ───────────────────────────────────
create table if not exists public.error_logs (
  id           uuid primary key default gen_random_uuid(),
  source       text not null,    -- module/route that threw the error
  error_code   text,
  message      text not null,
  stack_trace  text,
  request_path text,
  user_id      uuid references public.profiles(id) on delete set null,
  metadata     jsonb not null default '{}',
  created_at   timestamptz not null default now()
);

create index if not exists idx_error_logs_created
  on public.error_logs(created_at desc);

create index if not exists idx_error_logs_source
  on public.error_logs(source, created_at desc);

alter table public.error_logs enable row level security;
-- Service role only


-- ── user_presence — Redis-free fallback for active user tracking ─────────────
-- Updated by the authenticate middleware on every authenticated request
create table if not exists public.user_presence (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  ip_address   text,
  path         text
);

create index if not exists idx_user_presence_last_seen
  on public.user_presence(last_seen_at desc);

alter table public.user_presence enable row level security;


-- ============================================================================
-- Done.
-- ============================================================================
