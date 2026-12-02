-- Migration 005: Add metadata column to comment_events for follower gate tracking
-- Safe to run even if column already exists (IF NOT EXISTS guard)

ALTER TABLE comment_events
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}';

-- Index for querying gate-blocked events in admin analytics
CREATE INDEX IF NOT EXISTS idx_comment_events_gate_blocked
  ON comment_events ((metadata->>'gate_blocked'))
  WHERE metadata->>'gate_blocked' = 'true';

COMMENT ON COLUMN comment_events.metadata IS
  'Stores extra context per event, e.g. { gate_blocked: true, gate: "followers_only", followerStatus: "non_follower" }';