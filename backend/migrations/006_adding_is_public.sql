ALTER TABLE public.coupons
ADD COLUMN is_public boolean NOT NULL DEFAULT true;