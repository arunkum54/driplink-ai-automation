-- 1. Add suspension_reason column
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS suspension_reason text NULL;

-- 2. Update the check constraint to allow 'suspended'
ALTER TABLE public.profiles
  DROP CONSTRAINT profiles_subscription_status_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_subscription_status_check CHECK (
    subscription_status = ANY (ARRAY[
      'active'::text,
      'paused'::text,
      'cancelled'::text,
      'past_due'::text,
      'suspended'::text
    ])
  );