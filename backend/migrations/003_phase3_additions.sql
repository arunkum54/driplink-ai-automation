-- ============================================================================
-- DripLink — Migration 003: Phase 3 Completion Additions
-- Run after 002_phase2_tables.sql
-- ============================================================================

-- ── Security columns on profiles ─────────────────────────────────────────────
alter table public.profiles
  add column if not exists two_factor_enabled  boolean not null default false,
  add column if not exists totp_secret         text,
  add column if not exists totp_secret_pending text;

-- ── Increment automation DMs sent ───────────────────────────────────────────
create or replace function public.increment_automation_dms_sent(p_automation_id uuid)
returns void language plpgsql security definer as $$
begin
  update public.automations
  set dms_sent = dms_sent + 1,
      queue_remaining = greatest(0, queue_remaining - 1)
  where id = p_automation_id;
end; $$;

-- ── Platform config seeds ────────────────────────────────────────────────────
insert into public.platform_config (key, value, description) values
  ('ip_blacklist',      '[]', 'Blacklisted IP addresses'),
  ('blocked_countries', '[]', 'Blocked country codes (ISO alpha-2)'),
  ('automation_rules',  '[]', 'Founder platform automation rules')
on conflict (key) do nothing;

-- ── Payment reminders unique constraint for safe upsert ─────────────────────
alter table public.payment_reminders
  drop constraint if exists payment_reminders_user_type_attempt_key;
alter table public.payment_reminders
  add constraint payment_reminders_user_type_attempt_key
  unique (user_id, type, attempt_number);

-- ── Indexes for fraud detection ──────────────────────────────────────────────
create index if not exists idx_login_history_ip
  on public.login_history(ip_address, created_at desc);

create index if not exists idx_login_history_fail
  on public.login_history(success, created_at desc)
  where success = false;

-- ── Referral fraud detection trigger ────────────────────────────────────────
create or replace function public.detect_referral_fraud()
returns trigger language plpgsql security definer as $$
begin
  if new.referrer_id = new.referred_id then
    new.is_self_referral := true;
    new.fraud_flags := array_append(coalesce(new.fraud_flags, '{}'), 'self_referral');
    new.status := 'fraud';
  end if;

  if new.referrer_ip is not null and new.referred_ip is not null
     and new.referrer_ip = new.referred_ip then
    new.fraud_flags := array_append(coalesce(new.fraud_flags, '{}'), 'same_ip');
    new.status := 'fraud';
  end if;

  return new;
end; $$;

drop trigger if exists referrals_fraud_detection on public.referrals;
create trigger referrals_fraud_detection
  before insert or update on public.referrals
  for each row execute function public.detect_referral_fraud();

-- ── AI prompt templates seed ─────────────────────────────────────────────────
insert into public.ai_prompt_templates
  (name, slug, category, system_prompt, user_template, model, is_active, version)
values
  (
    'FAQ Reply — Friendly',
    'faq-reply-friendly',
    'ai-concierge',
    'You are a helpful assistant for an Instagram creator. Answer follower questions in a warm, friendly tone. Use ONLY the knowledge base provided. If not covered, reply exactly: OUTSIDE_FAQ',
    '{question}',
    'claude-sonnet-4-6',
    true,
    1
  ),
  (
    'FAQ Reply — Formal',
    'faq-reply-formal',
    'ai-concierge',
    'You are a professional assistant for an Instagram creator. Answer follower questions formally and concisely. Use ONLY the knowledge base. If not covered, reply exactly: OUTSIDE_FAQ',
    '{question}',
    'claude-sonnet-4-6',
    false,
    1
  ),
  (
    'Comment Classifier',
    'comment-classifier',
    'moderation',
    'Classify Instagram comments into: keyword, purchase_intent, spam, positive, question, neutral. Respond ONLY with JSON: {"type":"...","confidence":0.0-1.0}',
    '{comment}',
    'claude-sonnet-4-6',
    true,
    1
  )
on conflict (slug) do nothing;

-- ── Reports directory (ensure uploads path is tracked) ───────────────────────
-- (Physical directory is created by the application at startup)

-- ============================================================================
-- Done — Phase 3 complete.
-- ============================================================================
