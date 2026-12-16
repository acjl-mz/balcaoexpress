-- Bootstrap the initial BalcaoExpress super administrator from an existing Supabase Auth account.
-- No public registration or password creation is performed by this migration.
insert into public.backoffice_staff (user_id, email, full_name, role, is_active)
select
  u.id,
  lower(u.email),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'Super Administrador'),
  'super_admin',
  true
from auth.users as u
where lower(u.email) = lower('al.andrelangaa@gmail.com')
on conflict (user_id) do update
set
  email = excluded.email,
  role = 'super_admin',
  is_active = true,
  updated_at = now();

-- Fail visibly during migration if the Auth identity does not already exist.
do $$
begin
  if not exists (
    select 1
    from public.backoffice_staff
    where lower(email) = lower('al.andrelangaa@gmail.com')
      and role = 'super_admin'
      and is_active = true
  ) then
    raise exception 'BalcaoExpress bootstrap: existing Supabase Auth user al.andrelangaa@gmail.com was not found. Create/confirm this identity in Supabase Auth first, then re-run this migration.';
  end if;
end
$$;
