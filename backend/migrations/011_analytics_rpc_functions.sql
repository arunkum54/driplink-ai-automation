-- Aggregate daily analytics in the database, not in Node.
-- Returns one row per day that has at least one event.
CREATE OR REPLACE FUNCTION get_daily_analytics(
  p_user_id UUID,
  p_since    TIMESTAMPTZ
)
RETURNS TABLE (
  date       TEXT,
  dms        BIGINT,
  clicks     BIGINT,
  leads      BIGINT,
  ai_replies BIGINT
)
LANGUAGE sql STABLE AS $$
  SELECT
    (created_at AT TIME ZONE 'UTC')::date::text AS date,
    COUNT(*) FILTER (WHERE event_type = 'dm_sent')        AS dms,
    COUNT(*) FILTER (WHERE event_type = 'link_click')     AS clicks,
    COUNT(*) FILTER (WHERE event_type = 'lead_captured')  AS leads,
    COUNT(*) FILTER (WHERE event_type = 'ai_reply')       AS ai_replies
  FROM analytics_events
  WHERE user_id   = p_user_id
    AND created_at >= p_since
  GROUP BY 1
  ORDER BY 1;
$$;

-- Aggregate top posts in the database, not in Node.
-- Returns at most p_limit rows sorted by DMs sent.
CREATE OR REPLACE FUNCTION get_top_posts(
  p_user_id UUID,
  p_since   TIMESTAMPTZ,
  p_limit   INT DEFAULT 10
)
RETURNS TABLE (
  post_ref TEXT,
  dms      BIGINT,
  clicks   BIGINT,
  leads    BIGINT
)
LANGUAGE sql STABLE AS $$
  SELECT
    post_ref,
    COUNT(*) FILTER (WHERE event_type = 'dm_sent')       AS dms,
    COUNT(*) FILTER (WHERE event_type = 'link_click')    AS clicks,
    COUNT(*) FILTER (WHERE event_type = 'lead_captured') AS leads
  FROM analytics_events
  WHERE user_id    = p_user_id
    AND created_at  >= p_since
    AND post_ref    IS NOT NULL
  GROUP BY post_ref
  ORDER BY dms DESC
  LIMIT p_limit;
$$;