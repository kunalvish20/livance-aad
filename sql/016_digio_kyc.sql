-- Apply AFTER 015_guest_checkout.sql. Run once in Supabase SQL Editor.
-- Digio KYC is checked server-to-server BEFORE a guest virtual office order is created.
begin;
create table if not exists public.livance_digio_kyc(
 id uuid primary key default gen_random_uuid(),
 attempt_id uuid not null unique,
 claim_hash text not null check(claim_hash ~ '^[0-9a-f]{64}$'),
 identity_hash text not null check(identity_hash ~ '^[0-9a-f]{64}$'),
 customer_email text not null,customer_phone text not null,customer_name text not null,
 selection jsonb not null,billing jsonb not null,
 digio_request_id text not null unique,status text not null default 'pending' check(status in ('pending','verified','review','rejected')),
 environment text not null check(environment in ('sandbox','production')),
 consent_at timestamptz not null,verified_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists lv_digio_customer_idx on public.livance_digio_kyc(customer_email,created_at desc);
alter table public.livance_digio_kyc enable row level security;
revoke all on public.livance_digio_kyc from anon,authenticated;
grant select,insert,update on public.livance_digio_kyc to service_role;
alter table public.livance_checkout_orders add column if not exists digio_kyc_id uuid references public.livance_digio_kyc(id) on delete restrict;

-- Upgrade the trusted checkout RPC without altering stock hold/claim behavior.
create or replace function public.livance_create_checkout(p_payload jsonb)
returns public.livance_checkout_orders language plpgsql security definer set search_path = '' as $$
declare v public.livance_checkout_orders%rowtype; v_kind text; v_centre text; v_date date;
 v_room text; v_start integer; v_end integer; v_qty integer; v_capacity integer; v_taken integer; v_held integer; v_lead uuid;
begin
 v_kind=p_payload->>'kind';v_centre=p_payload->'selection'->>'centre';
 if v_kind='virtual_office' and p_payload->>'guest_claim_hash' is not null and not exists(
 select 1 from public.livance_digio_kyc k where k.id=(p_payload->>'digio_kyc_id')::uuid and k.status='verified'
 and k.attempt_id=(p_payload->>'attempt_id')::uuid and k.customer_email=lower(p_payload->>'guest_email')
 ) then raise exception 'Verified Digio KYC is required for virtual office checkout'; end if;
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
   room_id,booking_date,start_hour,end_hour,guest_name,guest_email,guest_phone,guest_claim_hash,guest_terms_accepted_at,digio_kyc_id)
 values
  ((p_payload->>'user_id')::uuid,(p_payload->>'attempt_id')::uuid,p_payload->>'member_email',p_payload->>'mode',
   p_payload->>'razorpay_order_id',(p_payload->>'amount_paise')::bigint,v_kind,
   p_payload->'selection',p_payload->'quote',p_payload->'billing',v_room,v_date,v_start,v_end,
  p_payload->>'guest_name',lower(p_payload->>'guest_email'),p_payload->>'guest_phone',p_payload->>'guest_claim_hash',case when p_payload->>'guest_claim_hash' is not null then now() else null end,(p_payload->>'digio_kyc_id')::uuid)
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
commit;
