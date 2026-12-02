alter table public.generated_campaigns
  drop constraint if exists generated_campaigns_status_check;

alter table public.generated_campaigns
  add constraint generated_campaigns_status_check
  check (status in ('draft', 'applying', 'applied', 'discarded'));