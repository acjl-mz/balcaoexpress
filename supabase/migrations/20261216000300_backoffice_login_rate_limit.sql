-- Persistent rate limiting for the shared staff back-office password.
create table if not exists public.backoffice_login_attempts (
 id uuid primary key default gen_random_uuid(),
 ip_hash text not null,
 created_at timestamptz not null default now()
);
create index if not exists backoffice_login_attempts_ip_created_idx
 on public.backoffice_login_attempts(ip_hash, created_at desc);
alter table public.backoffice_login_attempts enable row level security;
revoke all on public.backoffice_login_attempts from anon, authenticated;
grant all on public.backoffice_login_attempts to service_role;
