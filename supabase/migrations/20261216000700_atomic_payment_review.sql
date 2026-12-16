create or replace function public.review_payment_submission(
  p_request_id uuid,
  p_payment_id uuid,
  p_status text,
  p_review_note text,
  p_actor_user_id uuid
)
returns table(amount_paid numeric, financial_status text)
language plpgsql
set search_path = ''
as $$
declare
  v_payment public.payment_submissions%rowtype;
  v_total numeric;
  v_paid numeric;
  v_financial_status text;
begin
  if p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment review status' using errcode = '22023';
  end if;

  -- Lock the parent process first so simultaneous reviews for the same
  -- request follow one consistent lock order.
  select sr.amount_total
    into v_total
    from public.service_requests sr
   where sr.id = p_request_id
   for update;

  if not found then
    raise exception 'Service request not found' using errcode = 'P0002';
  end if;

  select ps.*
    into v_payment
    from public.payment_submissions ps
   where ps.id = p_payment_id
     and ps.request_id = p_request_id
   for update;

  if not found then
    raise exception 'Payment submission not found' using errcode = 'P0002';
  end if;

  if v_payment.status <> 'pending_review' then
    raise exception 'Payment submission has already been reviewed' using errcode = '55000';
  end if;

  update public.payment_submissions
     set status = p_status,
         reviewed_at = pg_catalog.now(),
         review_note = pg_catalog.left(pg_catalog.coalesce(p_review_note, ''), 1000)
   where id = p_payment_id;

  select pg_catalog.coalesce(pg_catalog.sum(ps.amount), 0)
    into v_paid
    from public.payment_submissions ps
   where ps.request_id = p_request_id
     and ps.status = 'verified';

  v_financial_status := case
    when v_total is not null and v_paid >= v_total then 'paid'
    when v_paid > 0 then 'partially_paid'
    else 'pending'
  end;

  update public.service_requests
     set amount_paid = v_paid,
         financial_status = v_financial_status,
         updated_at = pg_catalog.now()
   where id = p_request_id;

  insert into public.request_history (
    request_id, event_type, description, metadata, actor_type
  ) values (
    p_request_id,
    'bank_payment_' || p_status,
    case when p_status = 'verified'
      then 'Comprovativo bancário validado pela ACJL.'
      else 'Comprovativo bancário rejeitado pela ACJL.'
    end,
    pg_catalog.jsonb_build_object(
      'payment_id', p_payment_id,
      'review_note', nullif(pg_catalog.left(pg_catalog.coalesce(p_review_note, ''), 1000), ''),
      'actor_user_id', p_actor_user_id,
      'amount', v_payment.amount
    ),
    'staff'
  );

  return query select v_paid, v_financial_status;
end;
$$;

revoke all on function public.review_payment_submission(uuid, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.review_payment_submission(uuid, uuid, text, text, uuid) to service_role;
