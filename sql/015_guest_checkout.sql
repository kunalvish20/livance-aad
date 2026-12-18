-- Guest checkout migration (APPLY AFTER 014_crm_workflow.sql)
-- Preserves existing authenticated orders. No external KYC or provider integrations.
begin;
alter table public.livance_checkout_orders alter column user_id drop not null;
alter table public.livance_checkout_orders add column if not exists guest_name text;
alter table public.livance_checkout_orders add column if not exists guest_email text;
alter table public.livance_checkout_orders add column if not exists guest_phone text;
alter table public.livance_checkout_orders add column if not exists guest_claim_hash text;
alter table public.livance_checkout_orders add column if not exists guest_claimed_at timestamptz;
alter table public.livance_checkout_orders add column if not exists guest_recovery_hash text;
alter table public.livance_checkout_orders add column if not exists guest_terms_accepted_at timestamptz;
alter table public.livance_checkout_orders add column if not exists crm_lead_id uuid references public.livance_enquiries(id) on delete set null;
-- A mode/attempt pair must never create two orders, even while user_id is NULL.
create unique index if not exists lv_checkout_mode_attempt_unique on public.livance_checkout_orders(mode,attempt_id);
create index if not exists lv_checkout_guest_email_idx on public.livance_checkout_orders(guest_email,created_at desc);
do $$begin
 if not exists(select 1 from pg_constraint where conrelid='public.livance_checkout_orders'::regclass and conname='lv_checkout_guest_identity_check') then
 alter table public.livance_checkout_orders add constraint lv_checkout_guest_identity_check check (
  user_id is not null or (guest_name is not null and guest_email is not null
    and guest_phone is not null and guest_claim_hash ~ '^[0-9a-f]{64}$')) not valid;
 end if;
end $$;
-- Invoice row is created exactly once for each verified captured payment.
create table if not exists public.livance_guest_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.livance_checkout_orders(id) on delete restrict,
  document_no bigint generated always as identity unique,
  document_type text not null check(document_type in ('payment_receipt','tax_invoice')),
  email_status text not null default 'pending' check(email_status in ('pending','sending','sent','failed')),
  email_attempts int not null default 0 check(email_attempts>=0),
  email_sent_at timestamptz, email_last_error text, smtp_message_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.livance_guest_documents enable row level security;
revoke all on public.livance_guest_documents from anon,authenticated;
grant select,insert,update on public.livance_guest_documents to service_role;
grant usage,select on sequence public.livance_guest_documents_document_no_seq to service_role;
-- Preserve the original stock locking and booking hold transaction for BOTH flows.
create or replace function public.livance_create_checkout(p_payload jsonb)
returns public.livance_checkout_orders language plpgsql security definer set search_path = '' as $$
declare v public.livance_checkout_orders%rowtype; v_kind text; v_centre text; v_date date;
 v_room text; v_start integer; v_end integer; v_qty integer; v_capacity integer; v_taken integer; v_held integer; v_lead uuid;
begin
 v_kind=p_payload->>'kind';v_centre=p_payload->'selection'->>'centre';
 v_date=(p_payload->>'booking_date')::date;v_room=p_payload->>'room_id';
 v_start=(p_payload->>'start_hour')::integer;v_end=(p_payload->>'end_hour')::integer;
 if v_kind='meeting_room' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('room|'||v_room||'|'||v_date::text));
  if exists(select 1 from public.livance_booking_requests where kind='meeting_room' and status='confirmed'
   and room_id=v_room and booking_date=v_date and start_hour<v_end and end_hour>v_start)
  then raise exception using errcode='23P01',message='Room is already booked'; end if;
 elsif v_kind='day_pass' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('pass|'||v_centre||'|'||v_date::text));
  v_capacity=public.livance_day_pass_capacity(v_centre,v_date);
  select coalesce(sum(quantity),0) into v_taken from public.livance_booking_requests
   where kind='day_pass' and status='confirmed' and centre=v_centre and booking_date=v_date;
  select coalesce(sum((selection->'params'->>'qty')::integer),0) into v_held
   from public.livance_checkout_orders where kind='day_pass' and selection->>'centre'=v_centre
   and booking_date=v_date and booking_request_id is null
   and (status='paid' or (status in ('created','authorized') and hold_until>now()));
  v_qty=(p_payload->'selection'->'params'->>'qty')::integer;
  if v_capacity is null or v_taken+v_held+v_qty>v_capacity
  then raise exception using errcode='23P01',message='Day passes are sold out'; end if;
 end if;
 insert into public.livance_checkout_orders
  (user_id,attempt_id,member_email,mode,razorpay_order_id,amount_paise,kind,selection,quote,billing,
   room_id,booking_date,start_hour,end_hour,guest_name,guest_email,guest_phone,guest_claim_hash,guest_terms_accepted_at)
 values
  ((p_payload->>'user_id')::uuid,(p_payload->>'attempt_id')::uuid,p_payload->>'member_email',p_payload->>'mode',
   p_payload->>'razorpay_order_id',(p_payload->>'amount_paise')::bigint,v_kind,
   p_payload->'selection',p_payload->'quote',p_payload->'billing',v_room,v_date,v_start,v_end,
  p_payload->>'guest_name',lower(p_payload->>'guest_email'),p_payload->>'guest_phone',p_payload->>'guest_claim_hash',case when p_payload->>'guest_claim_hash' is not null then now() else null end)
 returning * into v;
 if v.user_id is null then
   insert into public.livance_enquiries
    (name,email,phone,company,solution,centre,source,marketing_opt_in,stage,deal_value_paise)
   values(left(v.guest_name,100),v.guest_email,v.guest_phone,left(v.selection->>'business',140),
    case v.kind when 'meeting_room' then 'Meeting room' when 'day_pass' then 'Day pass' else 'Virtual office' end,
    case v.selection->>'centre' when 'gurugram' then 'gurgaon' else 'delhi' end,'Website',false,'new',v.amount_paise)
   returning id into v_lead;
   update public.livance_checkout_orders set crm_lead_id=v_lead where id=v.id returning * into v;
 end if;
 return v;
end $$;
revoke all on function public.livance_create_checkout(jsonb) from public,anon,authenticated;
grant execute on function public.livance_create_checkout(jsonb) to service_role;

-- Secure booking claim: server supplies JWT-derived user id, never a frontend user id.
-- Single transaction locks paid order, verifies confirmed email+secret and creates booking.
create or replace function public.livance_claim_guest_checkout(p_order_id uuid,p_user_id uuid,p_claim_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
declare o public.livance_checkout_orders%rowtype; v_mail text; v_confirm timestamptz; v_booking uuid;
begin
  select * into o from public.livance_checkout_orders where id=p_order_id for update;
  if not found or o.guest_claim_hash is null or (o.guest_claim_hash<>p_claim_hash and coalesce(o.guest_recovery_hash,'')<>p_claim_hash)
     or o.status<>'paid' then raise exception 'Paid guest checkout unavailable'; end if;
  select lower(email),email_confirmed_at into v_mail,v_confirm from auth.users where id=p_user_id;
  if v_mail is null or v_confirm is null or v_mail<>lower(o.guest_email) then
    raise exception 'Confirm the purchasing email before claiming this booking';
  end if;
  if o.user_id is not null then
    if o.user_id<>p_user_id then raise exception 'Booking has already been claimed'; end if;
    return o.booking_request_id;
  end if;
  update public.livance_checkout_orders set user_id=p_user_id,member_email=v_mail,
    guest_claimed_at=now(),updated_at=now() where id=o.id;
  v_booking=public.livance_fulfill_checkout(o.id);
  if v_booking is null then
    raise exception 'Paid slot conflict: contact support for rebooking or refund';
  end if;
  return v_booking;
end $$;
revoke all on function public.livance_claim_guest_checkout(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.livance_claim_guest_checkout(uuid,uuid,text) to service_role;

-- Existing public/admin booking availability also respects guest paid holds.
-- Replaces the original guard with only the additional paid/active guest hold check.
create or replace function public.livance_guard_room_checkout_hold()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='meeting_room' and new.status='confirmed' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('room|'||new.room_id||'|'||new.booking_date::text));
  if exists(select 1 from public.livance_checkout_orders o
   where o.kind='meeting_room' and o.room_id=new.room_id and o.booking_date=new.booking_date
   and o.start_hour<new.end_hour and o.end_hour>new.start_hour
   and o.id::text<>coalesce(new.parameters->>'checkout_order_id','')
   and (o.status='paid' or (o.status in ('created','authorized') and o.hold_until>now())))
  then raise exception using errcode='23P01',message='Room has an active checkout hold'; end if;
 end if;
 return new;
end $$;
notify pgrst,'reload schema';
commit;
