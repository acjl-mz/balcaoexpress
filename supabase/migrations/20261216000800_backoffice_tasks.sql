create table if not exists public.backoffice_tasks (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 180),
  description text not null default '' check (char_length(description) <= 4000),
  status text not null default 'open' check (status in ('open','in_progress','blocked','completed','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references public.backoffice_staff(user_id) on delete set null,
  due_at timestamptz,
  created_by uuid not null references public.backoffice_staff(user_id) on delete restrict,
  updated_by uuid not null references public.backoffice_staff(user_id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists backoffice_tasks_request_created_idx
  on public.backoffice_tasks(request_id, created_at desc);
create index if not exists backoffice_tasks_assignee_status_idx
  on public.backoffice_tasks(assigned_to, status, due_at);

alter table public.backoffice_tasks enable row level security;
revoke all on table public.backoffice_tasks from public, anon, authenticated;
grant select, insert, update, delete on table public.backoffice_tasks to service_role;

create or replace function public.log_backoffice_task_event()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid;
  v_event text;
  v_description text;
begin
  if tg_op = 'INSERT' then
    v_actor := new.created_by;
    v_event := 'task_created';
    v_description := 'Tarefa criada: ' || new.title;
  else
    v_actor := new.updated_by;
    v_event := case
      when old.status is distinct from new.status and new.status = 'completed' then 'task_completed'
      when old.status is distinct from new.status then 'task_status_changed'
      when old.assigned_to is distinct from new.assigned_to then 'task_reassigned'
      else 'task_updated'
    end;
    v_description := 'Tarefa actualizada: ' || new.title;
  end if;

  insert into public.request_history (
    request_id, event_type, description, metadata, actor_type
  ) values (
    new.request_id,
    v_event,
    v_description,
    pg_catalog.jsonb_build_object(
      'task_id', new.id,
      'title', new.title,
      'status', new.status,
      'priority', new.priority,
      'assigned_to', new.assigned_to,
      'actor_user_id', v_actor
    ),
    'staff'
  );
  return new;
end;
$$;

revoke all on function public.log_backoffice_task_event() from public, anon, authenticated;
drop trigger if exists backoffice_tasks_audit on public.backoffice_tasks;
create trigger backoffice_tasks_audit
after insert or update on public.backoffice_tasks
for each row execute function public.log_backoffice_task_event();
