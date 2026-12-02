-- Allow service role / admin to read all replies (no auth.uid() check)
create policy "Admins full access to replies"
  on public.support_ticket_replies for all
  using (true)
  with check (true);