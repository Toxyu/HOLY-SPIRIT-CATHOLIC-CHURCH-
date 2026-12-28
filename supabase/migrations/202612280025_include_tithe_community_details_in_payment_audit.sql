alter table public.church_financial_ledger_entries
 add column if not exists jumuia_name_entered text,
 add column if not exists zone_name_entered text;
alter table public.church_payment_receipts
 add column if not exists jumuia_name_entered text,
 add column if not exists zone_name_entered text;

create or replace function private.prevent_mpesa_identity_mutation()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if tg_op='DELETE' then raise exception 'Payment transactions cannot be deleted.';end if;
 if new.user_id is distinct from old.user_id or new.purpose is distinct from old.purpose
 or new.giving_intent_id is distinct from old.giving_intent_id or new.resource_id is distinct from old.resource_id
 or new.amount_kes is distinct from old.amount_kes or new.phone is distinct from old.phone
 or new.account_reference is distinct from old.account_reference or new.full_name_snapshot is distinct from old.full_name_snapshot
 or new.login_id_snapshot is distinct from old.login_id_snapshot or new.email_snapshot is distinct from old.email_snapshot
 or new.payer_name_entered is distinct from old.payer_name_entered or new.profile_name_snapshot is distinct from old.profile_name_snapshot
 or new.mpesa_account_name_entered is distinct from old.mpesa_account_name_entered
 or new.jumuia_name_entered is distinct from old.jumuia_name_entered or new.zone_name_entered is distinct from old.zone_name_entered
 or new.jumuia_id is distinct from old.jumuia_id or new.jumuia_name_snapshot is distinct from old.jumuia_name_snapshot
 or new.zone_id is distinct from old.zone_id or new.zone_name_snapshot is distinct from old.zone_name_snapshot
 or new.family_id is distinct from old.family_id or new.family_name_snapshot is distinct from old.family_name_snapshot
 or new.created_at is distinct from old.created_at then raise exception 'Payment identity and initiation snapshots are immutable.';end if;
 if old.mpesa_receipt is not null and new.mpesa_receipt is distinct from old.mpesa_receipt then raise exception 'A verified M-Pesa receipt code is immutable.';end if;
 if old.verified_at is not null and new.verified_at is distinct from old.verified_at then raise exception 'The original payment verification timestamp is immutable.';end if;
 if coalesce(trim(old.provider_payer_name),'')<>'' and new.provider_payer_name is distinct from old.provider_payer_name then raise exception 'The provider-returned payer name is immutable once recorded.';end if;
 if coalesce(trim(new.provider_payer_name),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.provider_payer_name),'\\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\\s+','','g')) then 'provider_match' else 'provider_mismatch' end;
 elsif coalesce(trim(new.mpesa_account_name_entered),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.mpesa_account_name_entered),'\\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\\s+','','g')) then 'payer_declared_match' else 'payer_declared_mismatch' end;
 else new.name_match_status:='provider_name_unavailable';end if;
 return new;
end;$function$;
revoke all on function private.prevent_mpesa_identity_mutation() from public,anon,authenticated;

create or replace function private.capture_church_payment_records()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare evt text;title_snapshot text;
begin
 if tg_op='INSERT' then evt:='created';elsif old.status is distinct from new.status then evt:='status_changed';elsif old.mpesa_receipt is distinct from new.mpesa_receipt then evt:='receipt_recorded';else evt:='updated';end if;
 insert into public.church_transaction_audit(transaction_id,event_type,actor_id,before_data,after_data)
 values(new.id,evt,(select auth.uid()),case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
 if new.status='confirmed' and new.mpesa_receipt is not null and new.verified_at is not null then
  if new.purpose='resource' then select title into title_snapshot from public.faith_resources where id=new.resource_id;end if;
  insert into public.church_financial_ledger_entries(
   transaction_id,user_id,full_name_snapshot,payer_name_entered,profile_name_snapshot,
   mpesa_account_name_entered,provider_payer_name,name_match_status,login_id_snapshot,email_snapshot,
   payment_purpose,payment_category,resource_id,resource_title_snapshot,amount_kes,phone_snapshot,
   account_reference,mpesa_receipt,jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,
   family_id,family_name_snapshot,jumuia_name_entered,zone_name_entered,confirmed_at
  )
  values(
   new.id,new.user_id,coalesce(new.full_name_snapshot,new.payer_name_entered),new.payer_name_entered,
   new.profile_name_snapshot,new.mpesa_account_name_entered,new.provider_payer_name,new.name_match_status,
   coalesce(new.login_id_snapshot,'HSC-UNKNOWN'),new.email_snapshot,new.purpose,
   coalesce(new.purpose_label,'Church payment'),new.resource_id,title_snapshot,new.amount_kes,new.phone,
   new.account_reference,new.mpesa_receipt,new.jumuia_id,new.jumuia_name_snapshot,new.zone_id,
   new.zone_name_snapshot,new.family_id,new.family_name_snapshot,new.jumuia_name_entered,new.zone_name_entered,
   new.verified_at
  ) on conflict(transaction_id) do nothing;
  insert into public.church_payment_receipts(
   transaction_id,user_id,payer_name,login_id,payment_purpose,payment_category,amount_kes,phone,
   mpesa_receipt,account_reference,jumuia_name,zone_name,family_name,jumuia_name_entered,zone_name_entered
  )
  values(
   new.id,new.user_id,new.payer_name_entered,coalesce(new.login_id_snapshot,'HSC-UNKNOWN'),new.purpose,
   coalesce(new.purpose_label,'Church payment'),new.amount_kes,new.phone,new.mpesa_receipt,new.account_reference,
   new.jumuia_name_snapshot,new.zone_name_snapshot,new.family_name_snapshot,new.jumuia_name_entered,new.zone_name_entered
  ) on conflict(transaction_id) do nothing;
 end if;
 return new;
end;$function$;
revoke all on function private.capture_church_payment_records() from public,anon,authenticated;

comment on column public.church_financial_ledger_entries.jumuia_name_entered is 'Immutable payer-entered Jumuia label captured on confirmed payment.';
comment on column public.church_financial_ledger_entries.zone_name_entered is 'Immutable payer-entered zone label captured on confirmed payment.';
comment on column public.church_payment_receipts.jumuia_name_entered is 'Payer-entered Jumuia label captured on confirmed payment.';
comment on column public.church_payment_receipts.zone_name_entered is 'Payer-entered zone label captured on confirmed payment.';
