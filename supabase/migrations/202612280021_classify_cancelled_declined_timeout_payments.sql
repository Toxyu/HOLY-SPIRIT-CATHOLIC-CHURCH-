alter table public.giving_intents drop constraint if exists giving_intents_status_check;
alter table public.giving_intents add constraint giving_intents_status_check
 check(status=any(array['pending','confirmed','failed','cancelled','declined','timeout']));

create or replace function private.fail_mpesa_payment(
 p_transaction_id uuid,p_result_code text,p_result_description text,p_callback_payload jsonb
) returns boolean language plpgsql security definer set search_path=''
as $function$
declare tx public.mpesa_transactions%rowtype; mapped_status text;
begin
 select * into tx from public.mpesa_transactions where id=p_transaction_id for update;
 if not found then return false;end if;
 if tx.status='confirmed' then return false;end if;
 mapped_status:=case
  when p_result_code='1032' then 'cancelled'
  when p_result_code='1037' then 'timeout'
  when p_result_code in ('1','2001','2006') then 'declined'
  else 'failed'
 end;
 update public.mpesa_transactions set status=mapped_status,result_code=left(coalesce(p_result_code,''),20),
  result_description=left(coalesce(p_result_description,'Payment not completed'),250),callback_payload=p_callback_payload
 where id=tx.id;
 if tx.purpose='giving' and tx.giving_intent_id is not null then
  update public.giving_intents set status=mapped_status where id=tx.giving_intent_id and status='pending';
 end if;
 return true;
end;$function$;
revoke all on function private.fail_mpesa_payment(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function private.fail_mpesa_payment(uuid,text,text,jsonb) to service_role;
