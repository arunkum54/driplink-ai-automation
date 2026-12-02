alter table public.lead_qual_sessions
  drop constraint if exists lead_qual_sessions_status_check;

alter table public.lead_qual_sessions
  add constraint lead_qual_sessions_status_check
  check (status in ('active', 'completed', 'abandoned', 'contacted', 'converted', 'archived'));