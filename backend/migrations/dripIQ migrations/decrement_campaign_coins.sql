create or replace function decrement_campaign_coins(p_user_id uuid, p_amount integer)
returns void language plpgsql security definer as $$
begin
  update public.profiles
  set campaign_coins = greatest(0, coalesce(campaign_coins, 0) - p_amount)
  where id = p_user_id;
end;
$$;