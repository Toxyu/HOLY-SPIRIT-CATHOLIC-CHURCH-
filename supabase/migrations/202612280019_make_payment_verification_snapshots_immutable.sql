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
 or new.jumuia_id is distinct from old.jumuia_id or new.jumuia_name_snapshot is distinct from old.jumuia_name_snapshot
 or new.zone_id is distinct from old.zone_id or new.zone_name_snapshot is distinct from old.zone_name_snapshot
 or new.family_id is distinct from old.family_id or new.family_name_snapshot is distinct from old.family_name_snapshot
 or new.created_at is distinct from old.created_at then raise exception 'Payment identity and initiation snapshots are immutable.';end if;
 if old.mpesa_receipt is not null and new.mpesa_receipt is distinct from old.mpesa_receipt then raise exception 'A verified M-Pesa receipt code is immutable.';end if;
 if old.verified_at is not null and new.verified_at is distinct from old.verified_at then raise exception 'The original payment verification timestamp is immutable.';end if;
 if coalesce(trim(old.provider_payer_name),'')<>'' and new.provider_payer_name is distinct from old.provider_payer_name then raise exception 'The provider-returned payer name is immutable once recorded.';end if;
 if coalesce(trim(new.provider_payer_name),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.provider_payer_name),'\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\s+','','g')) then 'provider_match' else 'provider_mismatch' end;
 elsif coalesce(trim(new.mpesa_account_name_entered),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.mpesa_account_name_entered),'\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\s+','','g')) then 'payer_declared_match' else 'payer_declared_mismatch' end;
 else new.name_match_status:='provider_name_unavailable';end if;
 return new;
end;$function$;
revoke all on function private.prevent_mpesa_identity_mutation() from public,anon,authenticated;

create or replace function private.finalize_mpesa_payment(p_transaction_id uuid,p_receipt text,p_callback_payload jsonb)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare tx public.mpesa_transactions%rowtype;
begin
 if p_receipt is null or p_receipt !~ '^[A-Za-z0-9]{8,20}$' then raise exception 'Invalid M-Pesa receipt reference.';end if;
 select * into tx from public.mpesa_transactions where id=p_transaction_id for update;
 if not found then return false;end if;
 if tx.status in ('failed','cancelled','declined','timeout','reversed','refunded') then return false;end if;
 if tx.status='confirmed' then
  if tx.mpesa_receipt=p_receipt then return true;end if;
  raise exception 'A confirmed transaction cannot be assigned a different M-Pesa receipt.';
 end if;
 update public.mpesa_transactions set status='confirmed',mpesa_receipt=p_receipt,result_code='0',
  result_description='Verified by Daraja STK Query and matched callback metadata',
  callback_payload=p_callback_payload,verified_at=now() where id=tx.id;
 if tx.purpose='resource' then
  if tx.resource_id is null then raise exception 'Resource payment has no resource reference.';end if;
  insert into public.resource_entitlements(user_id,resource_id,transaction_id,payment_reference,granted_by)
  values(tx.user_id,tx.resource_id,tx.id,p_receipt,null) on conflict do nothing;
 elsif tx.purpose='giving' then
  if tx.giving_intent_id is null then raise exception 'Giving payment has no giving reference.';end if;
  update public.giving_intents set status='confirmed',provider_reference=p_receipt,confirmed_at=coalesce(confirmed_at,now())
  where id=tx.giving_intent_id and status in ('pending','confirmed');
  if not found then raise exception 'Giving intent could not be reconciled.';end if;
 else raise exception 'Unsupported payment purpose.';end if;
 return true;
end;$function$;
revoke all on function private.finalize_mpesa_payment(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function private.finalize_mpesa_payment(uuid,text,jsonb) to service_role;
