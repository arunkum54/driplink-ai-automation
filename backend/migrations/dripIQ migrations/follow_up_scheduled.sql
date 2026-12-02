alter table public.generated_campaigns
  add column if not exists follow_up_message text,
  add column if not exists follow_up_scheduled_at timestamptz,
  add column if not exists follow_up_sent_at timestamptz;