-- BalcaoExpress Phase 1: durable request intake
-- All tables are private to server-side operations. No anon/authenticated policies are created.

create sequence if not exists public.request_reference_seq;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  primary_contact text not null unique,
  name text not null,
  phone text,
  email text,
  company text,
  nuit text,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_contact_present check (phone is not null or email is not null)
);

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'BE-' || to_char(timezone('Africa/Maputo', now()), 'YYYY') || '-' ||
    lpad(nextval('public.request_reference_seq')::text, 6, '0')
  ),
  customer_id uuid not null references public.customers(id) on delete restrict,
  service_slug text not null,
  service_name text not null,
  service_category text not null,
  commercial_type text not null default 'assessment'
    check (commercial_type in ('direct', 'assessment')),
  commercial_status text not null default 'new'
    check (commercial_status in ('new', 'under_review', 'proposal_sent', 'accepted', 'declined')),
  financial_status text not null default 'not_due'
    check (financial_status in ('not_due', 'pending', 'partially_paid', 'paid', 'failed', 'refunded')),
  operational_status text not null default 'received'
    check (operational_status in ('received', 'awaiting_documents', 'ready', 'in_progress', 'in_review', 'completed', 'cancelled')),
  amount_total numeric(14,2),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  currency char(3) not null default 'MZN',
  client_snapshot jsonb not null,
  accepted_terms boolean not null default false check (accepted_terms),
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint amount_paid_not_over_total check (amount_total is null or amount_paid <= amount_total)
);

create table if not exists public.request_answers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  question text not null,
  answer text not null,
  position integer not null,
  created_at timestamptz not null default now(),
  unique (request_id, position)
);

create table if not exists public.request_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  event_type text not null,
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  actor_type text not null default 'system' check (actor_type in ('system', 'staff', 'customer')),
  created_at timestamptz not null default now()
);

create index if not exists service_requests_customer_created_idx
  on public.service_requests(customer_id, created_at desc);
create index if not exists service_requests_status_created_idx
  on public.service_requests(operational_status, created_at desc);
create index if not exists request_history_request_created_idx
  on public.request_history(request_id, created_at desc);
create index if not exists request_answers_request_position_idx
  on public.request_answers(request_id, position);

alter table public.customers enable row level security;
alter table public.service_requests enable row level security;
alter table public.request_answers enable row level security;
alter table public.request_history enable row level security;

revoke all on public.customers, public.service_requests, public.request_answers, public.request_history from anon, authenticated;
grant all on public.customers, public.service_requests, public.request_answers, public.request_history to service_role;
grant usage, select on sequence public.request_reference_seq to service_role;

create or replace function public.create_service_request(
  p_customer jsonb,
  p_request jsonb,
  p_answers jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_request_id uuid;
  v_reference text;
  v_contact text;
begin
  v_contact := coalesce(nullif(lower(trim(p_customer->>'phone')), ''), nullif(lower(trim(p_customer->>'email')), ''));
  if v_contact is null then
    raise exception 'A valid phone number or email is required';
  end if;

  insert into public.customers (primary_contact, name, phone, email, company, nuit, location)
  values (
    v_contact,
    trim(p_customer->>'name'),
    nullif(trim(p_customer->>'phone'), ''),
    nullif(lower(trim(p_customer->>'email')), ''),
    nullif(trim(p_customer->>'company'), ''),
    nullif(trim(p_customer->>'nuit'), ''),
    nullif(trim(p_customer->>'location'), '')
  )
  on conflict (primary_contact) do update set
    name = excluded.name,
    phone = coalesce(excluded.phone, customers.phone),
    email = coalesce(excluded.email, customers.email),
    company = coalesce(excluded.company, customers.company),
    nuit = coalesce(excluded.nuit, customers.nuit),
    location = coalesce(excluded.location, customers.location),
    updated_at = now()
  returning id into v_customer_id;

  insert into public.service_requests (
    customer_id, service_slug, service_name, service_category,
    commercial_type, client_snapshot, accepted_terms
  ) values (
    v_customer_id,
    p_request->>'service_slug',
    p_request->>'service_name',
    p_request->>'service_category',
    coalesce(p_request->>'commercial_type', 'assessment'),
    p_customer,
    true
  )
  returning id, reference into v_request_id, v_reference;

  insert into public.request_answers (request_id, question, answer, position)
  select v_request_id, item->>'question', item->>'answer', (item->>'position')::integer
  from jsonb_array_elements(p_answers) as item;

  insert into public.request_history (request_id, event_type, description, metadata)
  values (
    v_request_id,
    'request_created',
    'Pedido recebido pelo BalcaoExpress.',
    jsonb_build_object('source', 'public_website', 'service_slug', p_request->>'service_slug')
  );

  return jsonb_build_object('id', v_request_id, 'reference', v_reference);
end;
$$;

revoke all on function public.create_service_request(jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_service_request(jsonb, jsonb, jsonb) to service_role;
