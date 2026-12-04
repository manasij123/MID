-- =====================================================================
-- MID: who may use the app. Run after setup.sql, once the two people exist in
-- Supabase → Authentication → Users (Add user → email + password, "Auto confirm").
-- Replace the two email addresses below, then Run.
-- =====================================================================
insert into public.mid_members(user_id, role, name)
select id, 'admin', 'Admin' from auth.users where email = 'ADMIN-EMAIL@example.com'
on conflict (user_id) do update set role = excluded.role, name = excluded.name;

insert into public.mid_members(user_id, role, name)
select id, 'client', 'Client' from auth.users where email = 'CLIENT-EMAIL@example.com'
on conflict (user_id) do update set role = excluded.role, name = excluded.name;

-- check: both people should be listed with their role
select u.email, m.role from public.mid_members m join auth.users u on u.id = m.user_id;
