create or replace function public.review_payment_submission(
  p_request_id uuid,
  p_payment_id uuid,
  p_decision text,
  p_review_note text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payment_submissions%rowtype;
  v_request public.service_requests%rowtype;
  v_paid numeric(14,2);
  v_financial_status text;
begin
  if p_decision not in ('verified', 'rejected') then
    raise exception 'Invalid payment decision' using errcode = '22023';
  end if;

  select * into v_request
  from public.service_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;

  select * into v_payment
  from public.payment_submissions
  where id = p_payment_id and request_id = p_request_id
  for update;

  if not found then
    raise exception 'Payment submission not found' using errcode = 'P0002';
  end if;

  if v_payment.status <> 'pending_review' then
    raise exception 'Payment submission already reviewed' using errcode = '55000';
  end if;

  update public.payment_submissions
  set status = p_decision,
      reviewed_at = pg_catalog.now(),
      review_note = pg_catalog.left(pg_catalog.coalesce(p_review_note, ''), 1000)
  where id = p_payment_id;

  select pg_catalog.coalesce(pg_catalog.sum(amount), 0)::numeric(14,2)
  into v_paid
  from public.payment_submissions
  where request_id = p_request_id and status = 'verified';

  v_financial_status := case
    when v_request.amount_total is not null and v_paid >= v_request.amount_total then 'paid'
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
    'bank_payment_' || p_decision,
    case when p_decision = 'verified'
      then 'Comprovativo bancário validado pela ACJL.'
      else 'Comprovativo bancário rejeitado pela ACJL.'
    end,
    pg_catalog.jsonb_build_object(
      'payment_id', p_payment_id,
      'review_note', nullif(pg_catalog.left(pg_catalog.coalesce(p_review_note, ''), 1000), ''),
      'actor_user_id', p_actor_user_id
    ),
    'staff'
  );

  return pg_catalog.jsonb_build_object(
    'success', true,
    'payment_status', p_decision,
    'amount_paid', v_paid,
    'financial_status', v_financial_status
  );
end;
$$;

revoke all on function public.review_payment_submission(uuid, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.review_payment_submission(uuid, uuid, text, text, uuid) to service_role;
