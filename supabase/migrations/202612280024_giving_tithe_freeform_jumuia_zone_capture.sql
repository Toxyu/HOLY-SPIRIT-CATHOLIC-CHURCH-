alter table public.giving_intents
  add column if not exists jumuia_name_entered text,
  add column if not exists zone_name_entered text;

alter table public.mpesa_transactions
  add column if not exists jumuia_name_entered text,
  add column if not exists zone_name_entered text;

alter table public.church_financial_ledger
  add column if not exists jumuia_name_entered text,
  add column if not exists zone_name_entered text;

create or replace function private.write_confirmed_church_gift()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare gi public.giving_intents%rowtype;
begin
 if new.purpose<>'giving' or new.status<>'confirmed' or (tg_op='UPDATE' and old.status='confirmed') then return new; end if;
 if new.giving_intent_id is null or new.mpesa_receipt is null or new.verified_at is null then return new; end if;
 select * into gi from public.giving_intents where id=new.giving_intent_id for update;
 if not found then return new; end if;
 insert into public.church_financial_ledger(
  transaction_id,giving_intent_id,user_id,full_name_snapshot,login_id_snapshot,
  giving_category,amount_kes,phone_snapshot,mpesa_receipt,
  jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,family_id,family_name_snapshot,
  jumuia_name_entered,zone_name_entered,confirmed_at
 )
 values(
  new.id,gi.id,new.user_id,coalesce(new.full_name_snapshot,gi.full_name_snapshot,'Church member'),
  coalesce(new.login_id_snapshot,gi.login_id_snapshot,'HSC-UNKNOWN'),gi.giving_category,
  new.amount_kes,new.phone,new.mpesa_receipt,new.jumuia_id,new.jumuia_name_snapshot,
  new.zone_id,new.zone_name_snapshot,new.family_id,new.family_name_snapshot,
  coalesce(nullif(trim(new.jumuia_name_entered),''),nullif(trim(gi.jumuia_name_entered),'')),
  coalesce(nullif(trim(new.zone_name_entered),''),nullif(trim(gi.zone_name_entered),'')),
  new.verified_at
 )
 on conflict(transaction_id) do nothing;
 return new;
end; $function$;
revoke all on function private.write_confirmed_church_gift() from public,anon,authenticated;

comment on column public.giving_intents.jumuia_name_entered is 'Payer-entered Jumuia label; informational and not a verified membership claim.';
comment on column public.giving_intents.zone_name_entered is 'Payer-entered zone label; informational and not a verified membership claim.';
comment on column public.church_financial_ledger.jumuia_name_entered is 'Immutable payer-entered Jumuia label captured at confirmed payment.';
comment on column public.church_financial_ledger.zone_name_entered is 'Immutable payer-entered zone label captured at confirmed payment.';
