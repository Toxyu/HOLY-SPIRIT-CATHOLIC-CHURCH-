grant usage on schema private to service_role;
create or replace function public.finalize_mpesa_payment(p_transaction_id uuid,p_receipt text,p_callback_payload jsonb)
returns boolean language sql security invoker set search_path = ''
as $function$ select private.finalize_mpesa_payment(p_transaction_id,p_receipt,p_callback_payload); $function$;
create or replace function public.fail_mpesa_payment(p_transaction_id uuid,p_result_code text,p_result_description text,p_callback_payload jsonb)
returns boolean language sql security invoker set search_path = ''
as $function$ select private.fail_mpesa_payment(p_transaction_id,p_result_code,p_result_description,p_callback_payload); $function$;
revoke all on function public.finalize_mpesa_payment(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.fail_mpesa_payment(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.finalize_mpesa_payment(uuid,text,jsonb) to service_role;
grant execute on function public.fail_mpesa_payment(uuid,text,text,jsonb) to service_role;