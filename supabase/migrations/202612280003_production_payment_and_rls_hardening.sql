-- Production hardening: close mock paid-resource access, make payment finalization atomic,
-- reduce unnecessary permissive RLS policies, and add missing FK indexes.

-- The mock checkout endpoint is disabled in production. Remove its database bypass too.
drop policy if exists mock_resource_access_insert_own on public.mock_resource_access;
drop policy if exists mock_resource_access_read_own on public.mock_resource_access;
drop policy if exists faith_resources_mock_access_read on storage.objects;
revoke all on public.mock_resource_access from public, anon, authenticated;

-- Anonymous users are read-only. RLS remains the row-level boundary for public content.
revoke insert, update, delete, truncate, references, trigger
on all tables in schema public from anon;
revoke all on public.profiles, public.group_memberships, public.staff_roles,
 public.giving_intents, public.giving_receipts, public.resource_entitlements,
 public.mpesa_transactions, public.church_content_audit
from anon;

-- Replace duplicate permissive SELECT policies with one explicit read policy per table.
drop policy if exists church_media_admin_read on public.church_media_posts;
drop policy if exists church_media_public_read on public.church_media_posts;
create policy church_media_public_or_admin_read on public.church_media_posts
for select to anon, authenticated
using (
 (published = true and archived_at is null
  and (expires_at is null or expires_at > now())
  and (published_at is null or published_at <= now()))
 or (select private.is_church_admin())
);

drop policy if exists notices_admin_manage on public.church_notices;
create policy notices_admin_insert on public.church_notices
for insert to authenticated with check ((select private.is_church_admin()));
create policy notices_admin_update on public.church_notices
for update to authenticated using ((select private.is_church_admin()))
with check ((select private.is_church_admin()));
create policy notices_admin_delete on public.church_notices
for delete to authenticated using ((select private.is_church_admin()));

drop policy if exists resources_admin_manage on public.faith_resources;
create policy resources_admin_insert on public.faith_resources
for insert to authenticated with check ((select private.is_church_admin()));
create policy resources_admin_update on public.faith_resources
for update to authenticated using ((select private.is_church_admin()))
with check ((select private.is_church_admin()));
create policy resources_admin_delete on public.faith_resources
for delete to authenticated using ((select private.is_church_admin()));

drop policy if exists "members read own resource entitlements" on public.resource_entitlements;

drop policy if exists staff_roles_super_admin_manage on public.staff_roles;
drop policy if exists staff_roles_admin_only on public.staff_roles;
drop policy if exists staff_roles_read_own on public.staff_roles;
create policy staff_roles_read_own_or_admin on public.staff_roles
for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_church_admin()));
create policy staff_roles_super_admin_insert on public.staff_roles
for insert to authenticated with check ((select private.can_manage_staff_roles()));
create policy staff_roles_super_admin_update on public.staff_roles
for update to authenticated using ((select private.can_manage_staff_roles()))
with check ((select private.can_manage_staff_roles()));
create policy staff_roles_super_admin_delete on public.staff_roles
for delete to authenticated using ((select private.can_manage_staff_roles()));

-- Avoid per-row evaluation in the media administrator insert policy.
drop policy if exists church_media_admin_insert on public.church_media_posts;
create policy church_media_admin_insert on public.church_media_posts
for insert to authenticated
with check ((select private.is_church_admin()) and created_by = (select auth.uid()));

-- The content timeline must always respect the calling user's underlying table RLS.
alter view public.church_content_timeline set (security_invoker = true);

-- Foreign-key indexes reported missing by the database advisor.
create index if not exists church_content_audit_actor_idx on public.church_content_audit(actor_id);
create index if not exists church_events_created_by_idx on public.church_events(created_by);
create index if not exists church_media_posts_created_by_idx on public.church_media_posts(created_by);
create index if not exists church_notices_created_by_idx on public.church_notices(created_by);
create index if not exists faith_resources_created_by_idx on public.faith_resources(created_by);
create index if not exists giving_intents_user_idx on public.giving_intents(user_id);
create index if not exists giving_receipts_issued_by_idx on public.giving_receipts(issued_by);
create index if not exists mpesa_transactions_giving_intent_idx on public.mpesa_transactions(giving_intent_id);
create index if not exists mpesa_transactions_resource_idx on public.mpesa_transactions(resource_id);
create index if not exists resource_entitlements_granted_by_idx on public.resource_entitlements(granted_by);
create index if not exists resource_entitlements_user_idx on public.resource_entitlements(user_id);

-- Atomic, idempotent payment finalization. The application calls this only after
-- verifying the callback against Daraja's STK Query response.
create or replace function private.finalize_mpesa_payment(
 p_transaction_id uuid,
 p_receipt text,
 p_callback_payload jsonb
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
 tx public.mpesa_transactions%rowtype;
begin
 if p_receipt is null or p_receipt !~ '^[A-Za-z0-9]{8,20}$' then
  raise exception 'Invalid M-Pesa receipt reference.';
 end if;

 select * into tx from public.mpesa_transactions
 where id = p_transaction_id for update;
 if not found then return false; end if;
 if tx.status in ('failed','cancelled') then return false; end if;

 update public.mpesa_transactions
 set status='confirmed', mpesa_receipt=p_receipt, result_code='0',
     result_description='Verified by Daraja STK Query and matched callback metadata',
     callback_payload=p_callback_payload, verified_at=now()
 where id=tx.id;

 if tx.purpose='resource' then
  if tx.resource_id is null then raise exception 'Resource payment has no resource reference.'; end if;
  insert into public.resource_entitlements(user_id,resource_id,transaction_id,payment_reference,granted_by)
  values(tx.user_id,tx.resource_id,tx.id,p_receipt,null)
  on conflict do nothing;
 elsif tx.purpose='giving' then
  if tx.giving_intent_id is null then raise exception 'Giving payment has no giving reference.'; end if;
  update public.giving_intents
  set status='confirmed', provider_reference=p_receipt, confirmed_at=coalesce(confirmed_at,now())
  where id=tx.giving_intent_id and status in ('pending','confirmed');
  if not found then raise exception 'Giving intent could not be reconciled.'; end if;
 else
  raise exception 'Unsupported payment purpose.';
 end if;
 return true;
end;
$function$;

create or replace function private.fail_mpesa_payment(
 p_transaction_id uuid,
 p_result_code text,
 p_result_description text,
 p_callback_payload jsonb
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
 tx public.mpesa_transactions%rowtype;
begin
 select * into tx from public.mpesa_transactions
 where id=p_transaction_id for update;
 if not found then return false; end if;
 if tx.status='confirmed' then return false; end if;

 update public.mpesa_transactions
 set status='failed', result_code=left(coalesce(p_result_code,''),20),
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

revoke all on function private.finalize_mpesa_payment(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function private.fail_mpesa_payment(uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function private.finalize_mpesa_payment(uuid,text,jsonb) to service_role;
grant execute on function private.fail_mpesa_payment(uuid,text,text,jsonb) to service_role;
