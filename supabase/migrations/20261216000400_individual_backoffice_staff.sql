-- Individual staff accounts for the BalcaoExpress back-office.
create table if not exists public.backoffice_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'staff' check (role in ('super_admin','staff')),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint backoffice_staff_email_unique unique (email)
);
create index if not exists backoffice_staff_role_active_idx on public.backoffice_staff(role,is_active);
alter table public.backoffice_staff enable row level security;
revoke all on public.backoffice_staff from anon, authenticated;
grant all on public.backoffice_staff to service_role;

comment on table public.backoffice_staff is 'Authorised BalcaoExpress staff accounts. Credentials are managed by Supabase Auth; never store passwords here.';
comment on column public.backoffice_staff.role is 'Authorization role: super_admin or staff. Never derive this from user-editable metadata.';
