alter table public.automations
  add column if not exists trigger_types text[] not null default '{comment}';

comment on column public.automations.trigger_types is
  'Array of trigger types for this automation: comment, story_reply, story_mention.';

create index if not exists idx_automations_trigger_types
  on public.automations using gin(trigger_types);