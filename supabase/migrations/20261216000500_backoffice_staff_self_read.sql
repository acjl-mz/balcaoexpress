-- Authenticated staff can only read their own authorization profile.
grant select on public.backoffice_staff to authenticated;
drop policy if exists "Staff can read own access profile" on public.backoffice_staff;
create policy "Staff can read own access profile"
on public.backoffice_staff
for select
to authenticated
using (user_id = (select auth.uid()));
