-- Durable member identifiers, payment-time identity snapshots and append-only payment history.
alter table public.profiles
  add column if not exists login_id text not null
  default ('HSC-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
create unique index if not exists profiles_login_id_unique on public.profiles(login_id);

alter table public.mpesa_transactions
  add column if not exists full_name_snapshot text,
  add column if not exists login_id_snapshot text,
  add column if not exists email_snapshot text;

update public.mpesa_transactions t
set full_name_snapshot=coalesce(t.full_name_snapshot,p.display_name),
    login_id_snapshot=coalesce(t.login_id_snapshot,p.login_id),
    email_snapshot=coalesce(t.email_snapshot,u.email)
from public.profiles p
join auth.users u on u.id=p.user_id
where p.user_id=t.user_id
  and (t.full_name_snapshot is null or t.login_id_snapshot is null or t.email_snapshot is null);

alter table public.mpesa_transactions drop constraint if exists mpesa_transactions_status_check;
alter table public.mpesa_transactions add constraint mpesa_transactions_status_check
check (status = any (array['initiated','pending','processing','confirmed','failed','declined','cancelled','timeout','reversed','refunded','unknown']::text[]));

create table if not exists public.mpesa_transaction_events (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references public.mpesa_transactions(id) on delete restrict,
  event_type text not null,
  previous_status text,
  new_status text,
  result_code text,
  result_description text,
  occurred_at timestamptz not null default now()
);
create index if not exists mpesa_transaction_events_transaction_idx
  on public.mpesa_transaction_events(transaction_id,occurred_at desc);
alter table public.mpesa_transaction_events enable row level security;
revoke all on public.mpesa_transaction_events from public,anon;
grant select on public.mpesa_transaction_events to authenticated;
drop policy if exists mpesa_transaction_events_owner_read on public.mpesa_transaction_events;
create policy mpesa_transaction_events_owner_read on public.mpesa_transaction_events
for select to authenticated using (
  exists (
    select 1 from public.mpesa_transactions t
    where t.id=transaction_id
      and (t.user_id=(select auth.uid()) or (select private.is_church_admin()))
  )
);
revoke insert,update,delete on public.mpesa_transaction_events from anon,authenticated;

create or replace function public.record_mpesa_transaction_event()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
begin
  if tg_op='INSERT' then
    insert into public.mpesa_transaction_events(transaction_id,event_type,new_status,result_code,result_description)
    values(new.id,'created',new.status,new.result_code,new.result_description);
    return new;
  end if;
  if new.status is distinct from old.status
     or new.mpesa_receipt is distinct from old.mpesa_receipt
     or new.result_code is distinct from old.result_code then
    insert into public.mpesa_transaction_events(transaction_id,event_type,previous_status,new_status,result_code,result_description)
    values(new.id,'status_changed',old.status,new.status,new.result_code,new.result_description);
  end if;
  return new;
end;
$function$;
revoke all on function public.record_mpesa_transaction_event() from public,anon,authenticated;
drop trigger if exists mpesa_transaction_event_audit on public.mpesa_transactions;
create trigger mpesa_transaction_event_audit
after insert or update on public.mpesa_transactions
for each row execute function public.record_mpesa_transaction_event();

create or replace function private.fail_mpesa_payment(
 p_transaction_id uuid,
 p_result_code text,
 p_result_description text,
 p_callback_payload jsonb
) returns boolean
language plpgsql
security definer
set search_path=''
as $function$
declare
 tx public.mpesa_transactions%rowtype;
 next_status text;
begin
 select * into tx from public.mpesa_transactions where id=p_transaction_id for update;
 if not found then return false; end if;
 if tx.status in ('confirmed','reversed','refunded') then return false; end if;
 next_status := case
   when p_result_code='1032' then 'cancelled'
   when p_result_code='1037' then 'timeout'
   when p_result_code='STK_INIT_FAILED' then 'failed'
   else 'declined'
 end;
 update public.mpesa_transactions
 set status=next_status,
     result_code=left(coalesce(p_result_code,''),20),
     result_description=left(coalesce(p_result_description,'Payment not completed'),250),
     callback_payload=p_callback_payload
 where id=tx.id;
 if tx.purpose='giving' and tx.giving_intent_id is not null then
   update public.giving_intents set status='failed'
   where id=tx.giving_intent_id and status='pending';
 end if;
 return true;
end;
$function$;
revoke all on function private.fail_mpesa_payment(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function private.fail_mpesa_payment(uuid,text,text,jsonb) to service_role;
