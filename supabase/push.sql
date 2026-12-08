-- =====================================================================
-- MID: phone notifications ("Monthly documents are ready")
-- Run once in Supabase → SQL Editor → New query → Run (after setup.sql).
-- Running it again is safe.
--
-- One row per phone/browser that turned notifications on. Each person can
-- see, add and remove only their own rows. The "mid-push" Edge Function
-- (supabase/functions/mid-push) reads them on the server to send a message.
-- =====================================================================

create table if not exists public.mid_push(
  endpoint   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  sub        jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.mid_push enable row level security;
revoke all on public.mid_push from anon;
grant select, insert, update, delete on public.mid_push to authenticated;

drop policy if exists mid_push_own on public.mid_push;
create policy mid_push_own on public.mid_push for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.mid_role() is not null);
