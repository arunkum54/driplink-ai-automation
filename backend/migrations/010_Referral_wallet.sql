-- Referral wallet: each coin batch with its own expiry
create table referral_wallet (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  referral_id uuid references referrals(id) not null,
  coins integer not null,
  coins_remaining integer not null,
  currency text not null default 'INR',
  earned_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active',
  created_at timestamptz default now()
);

-- Wallet transaction log
create table referral_wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) not null,
  wallet_id uuid references referral_wallet(id) not null,
  coins_used integer not null,
  amount_discounted integer not null,
  currency text not null,
  plan text not null,
  created_at timestamptz default now()
);

create index on referral_wallet(user_id, status, expires_at);