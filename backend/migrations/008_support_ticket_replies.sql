-- ============================================================================
-- 008_support_ticket_replies — threaded replies on support tickets
-- ============================================================================
-- Adds a replies table so both users and admins can post follow-up messages
-- on a ticket, creating a full conversation thread.
-- ============================================================================

create table if not exists public.support_ticket_replies (
  id            uuid primary key default gen_random_uuid(),
  ticket_id     uuid not null references public.support_tickets(id) on delete cascade,

  -- Exactly one of these will be set (the author of the reply)
  user_id       uuid references public.profiles(id) on delete set null,
  admin_id      uuid references public.admin_users(id) on delete set null,

  -- 'user' | 'admin'
  author_role   text not null check (author_role in ('user', 'admin')),

  body          text not null check (char_length(body) between 1 and 5000),

  -- If admin marks this reply as the resolution note
  is_resolution boolean not null default false,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Enforce: exactly one author must be set
  constraint chk_one_author check (
    (user_id is not null and admin_id is null and author_role = 'user') or
    (admin_id is not null and user_id is null and author_role = 'admin')
  )
);

create index if not exists idx_ticket_replies_ticket
  on public.support_ticket_replies(ticket_id, created_at asc);

create trigger support_ticket_replies_updated_at
  before update on public.support_ticket_replies
  for each row execute function public.set_updated_at();

-- RLS: users can only read/write replies on their own tickets
alter table public.support_ticket_replies enable row level security;

create policy "Users read replies on own tickets"
  on public.support_ticket_replies for select
  using (
    ticket_id in (
      select id from public.support_tickets where user_id = auth.uid()
    )
  );

create policy "Users insert replies on own open tickets"
  on public.support_ticket_replies for insert
  with check (
    author_role = 'user'
    and user_id = auth.uid()
    and ticket_id in (
      select id from public.support_tickets
      where user_id = auth.uid()
        and status not in ('resolved', 'closed', 'wont_fix')
    )
  );
