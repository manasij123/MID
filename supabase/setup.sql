-- =====================================================================
-- MID: database for the hosted app (Supabase)
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- Running it again is safe: it only adds what is missing.
--
-- Who can do what (checked by the database itself, not only by the page):
--   admin  : read and change everything, switch client editing on/off, see history
--   client : read everything; change data only while the admin has switched
--            "client editing" on, and never the signatures/stamp
--   anyone else (not in mid_members, or not signed in): nothing
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.mid_members(
  user_id uuid primary key references auth.users(id) on delete cascade,
  role    text not null check (role in ('admin','client')),
  name    text
);

create table if not exists public.mid_flags(
  id              int primary key default 1 check (id = 1),
  client_can_edit boolean not null default false,
  updated_at      timestamptz not null default now()
);
insert into public.mid_flags(id) values (1) on conflict (id) do nothing;

-- one row per piece of data:
--   settings, signs (signature/stamp images), school,
--   fwd:YYYY-MM, ifa:YYYY-MM, ret:YYYY-MM (one per month and document)
create table if not exists public.mid_docs(
  id         text primary key
             check (id ~ '^(settings|signs|school|(fwd|ifa|ret):[0-9]{4}-[0-9]{2})$'),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- who changed what and when (one line per person and document every 10 minutes)
create table if not exists public.mid_history(
  n       bigserial primary key,
  doc_id  text not null,
  action  text not null,
  by_user uuid,
  by_name text,
  at      timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function public.mid_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.mid_members where user_id = auth.uid()
$$;

create or replace function public.mid_can_write(doc text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.mid_role()
    when 'admin'  then true
    when 'client' then doc <> 'signs'
                       and coalesce((select client_can_edit from public.mid_flags where id = 1), false)
    else false
  end
$$;

create or replace function public.mid_docs_touch() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  d   text := case when tg_op = 'DELETE' then old.id else new.id end;
  act text := case when tg_op = 'DELETE' then 'delete' else 'save' end;
  who text := (select name from public.mid_members where user_id = auth.uid());
begin
  if not exists (select 1 from public.mid_history h
                 where h.doc_id = d and h.by_user is not distinct from auth.uid()
                   and h.action = act and h.at > now() - interval '10 minutes') then
    insert into public.mid_history(doc_id, action, by_user, by_name) values (d, act, auth.uid(), who);
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end
$$;

drop trigger if exists mid_docs_touch on public.mid_docs;
create trigger mid_docs_touch before insert or update or delete on public.mid_docs
  for each row execute function public.mid_docs_touch();

create or replace function public.mid_flags_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists mid_flags_touch on public.mid_flags;
create trigger mid_flags_touch before update on public.mid_flags
  for each row execute function public.mid_flags_touch();

-- ---------- row level security ----------
alter table public.mid_members enable row level security;
alter table public.mid_flags   enable row level security;
alter table public.mid_docs    enable row level security;
alter table public.mid_history enable row level security;

revoke all on public.mid_members, public.mid_flags, public.mid_docs, public.mid_history from anon;
grant select on public.mid_members, public.mid_flags, public.mid_docs, public.mid_history to authenticated;
grant insert, update, delete on public.mid_docs to authenticated;
grant update on public.mid_flags to authenticated;

drop policy if exists mid_members_read on public.mid_members;
create policy mid_members_read on public.mid_members for select to authenticated
  using (user_id = auth.uid() or public.mid_role() = 'admin');

drop policy if exists mid_flags_read on public.mid_flags;
create policy mid_flags_read on public.mid_flags for select to authenticated
  using (public.mid_role() is not null);
drop policy if exists mid_flags_admin on public.mid_flags;
create policy mid_flags_admin on public.mid_flags for update to authenticated
  using (public.mid_role() = 'admin') with check (public.mid_role() = 'admin');

drop policy if exists mid_docs_read on public.mid_docs;
create policy mid_docs_read on public.mid_docs for select to authenticated
  using (public.mid_role() is not null);
drop policy if exists mid_docs_insert on public.mid_docs;
create policy mid_docs_insert on public.mid_docs for insert to authenticated
  with check (public.mid_can_write(id));
drop policy if exists mid_docs_update on public.mid_docs;
create policy mid_docs_update on public.mid_docs for update to authenticated
  using (public.mid_can_write(id)) with check (public.mid_can_write(id));
drop policy if exists mid_docs_delete on public.mid_docs;
create policy mid_docs_delete on public.mid_docs for delete to authenticated
  using (public.mid_can_write(id));

drop policy if exists mid_history_read on public.mid_history;
create policy mid_history_read on public.mid_history for select to authenticated
  using (public.mid_role() = 'admin');

-- ---------- live updates ----------
do $$
begin
  begin alter publication supabase_realtime add table public.mid_docs;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.mid_flags;
  exception when duplicate_object then null; end;
end
$$;
