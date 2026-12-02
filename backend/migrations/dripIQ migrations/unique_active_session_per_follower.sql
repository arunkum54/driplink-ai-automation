-- Prevent duplicate active sessions for the same follower per creator
-- Uses a partial unique index so only one active session can exist at a time
create unique index if not exists idx_unique_active_session
  on public.lead_qual_sessions (user_id, follower_ig_user_id)
  where status = 'active';