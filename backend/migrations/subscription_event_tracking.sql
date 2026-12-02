ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS subscription_expired_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_profiles_expiry_check
  ON public.profiles (plan_renews_at, subscription_status, plan)
  WHERE subscription_status = 'active' AND plan != 'free';

ALTER TABLE public.subscription_events
  DROP CONSTRAINT IF EXISTS subscription_events_event_type_check;

ALTER TABLE public.subscription_events
  ADD CONSTRAINT subscription_events_event_type_check
  CHECK (event_type IN (
    'created','upgraded','downgraded','paused','resumed',
    'cancelled','renewed','trial_started','trial_ended',
    'payment_failed','payment_recovered','refunded','expired'
  ));