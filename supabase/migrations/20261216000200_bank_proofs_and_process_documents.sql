-- Bank transfer proof submissions and private process-document storage.
create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  method text not null check (method in ('bank_transfer')),
  bank_name text not null,
  amount numeric(14,2) not null check (amount > 0),
  paid_at date not null,
  transaction_reference text,
  proof_path text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'verified', 'rejected')),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.process_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  document_name text not null,
  storage_path text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0),
  whatsapp_delivery_status text not null default 'not_requested'
    check (whatsapp_delivery_status in ('not_requested', 'requested', 'sent', 'failed')),
  whatsapp_delivery_reference text,
  created_at timestamptz not null default now()
);

create index if not exists payment_submissions_request_created_idx
  on public.payment_submissions(request_id, created_at desc);
create index if not exists payment_submissions_status_created_idx
  on public.payment_submissions(status, created_at desc);
create index if not exists process_documents_request_created_idx
  on public.process_documents(request_id, created_at desc);

alter table public.payment_submissions enable row level security;
alter table public.process_documents enable row level security;
revoke all on public.payment_submissions, public.process_documents from anon, authenticated;
grant all on public.payment_submissions, public.process_documents to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'request-private-files',
  'request-private-files',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
