alter table public.profiles
  add column if not exists drip_iq_starter_coins_granted boolean not null default false;