-- Exclusive group membership, audited official transitions, immutable M-Pesa records,
-- universal successful-payment ledger, and automatic member receipts.
alter table public.group_memberships
 add column if not exists community_assignment_id uuid references public.member_community_assignments(id) on delete restrict,
 add column if not exists jumuia_id uuid references public.jumuia_communities(id) on delete restrict,
 add column if not exists zone_id uuid references public.church_zones(id) on delete restrict,
 add column if not exists effective_from timestamptz not null default now(),
 add column if not exists effective_until timestamptz,
 add column if not exists ended_at timestamptz,
 add column if not exists ended_reason text,
 add column if not exists previous_membership_id uuid references public.group_memberships(id) on delete set null,
 add column if not exists transition_reason text;
alter table public.group_memberships drop constraint if exists group_memberships_status_check;
alter table public.group_memberships add constraint group_memberships_status_check check(status=any(array['pending','active','suspended','ended']));
update public.group_memberships gm set status='suspended',ended_at=now(),ended_reason='Legacy pending request retained while an active group membership already exists'
where gm.status='pending' and exists(select 1 from public.group_memberships a where a.user_id=gm.user_id and a.status='active');
alter table public.group_memberships drop constraint if exists group_memberships_group_slug_user_id_key;
create unique index if not exists group_memberships_one_active_per_member on public.group_memberships(user_id) where status='active';
create unique index if not exists group_memberships_one_pending_request_per_member on public.group_memberships(user_id) where status='pending';
create index if not exists group_memberships_community_idx on public.group_memberships(jumuia_id,zone_id,status);

create table if not exists public.church_group_membership_audit(
 id bigint generated always as identity primary key,membership_id uuid not null,user_id uuid not null references auth.users(id) on delete restrict,
 action text not null check(action in ('created','updated','deleted')),actor_id uuid references auth.users(id) on delete set null,
 before_data jsonb,after_data jsonb,occurred_at timestamptz not null default now());
create index if not exists church_group_membership_audit_user_idx on public.church_group_membership_audit(user_id,occurred_at desc);
alter table public.church_group_membership_audit enable row level security;
revoke all on public.church_group_membership_audit from public,anon,authenticated;
grant select on public.church_group_membership_audit to authenticated;
create policy church_group_membership_audit_finance_read on public.church_group_membership_audit for select to authenticated
 using((select private.can_manage_finance()) or (select private.is_church_admin()));

create or replace function private.stamp_group_membership_community() returns trigger language plpgsql security definer set search_path=''
as $function$ declare a public.member_community_assignments%rowtype; z uuid;
begin
 if tg_op='UPDATE' and old.status='active' and new.status='active' then
  if new.user_id is distinct from old.user_id or new.group_slug is distinct from old.group_slug or new.community_assignment_id is distinct from old.community_assignment_id or new.jumuia_id is distinct from old.jumuia_id or new.zone_id is distinct from old.zone_id then
   raise exception 'An active group membership cannot be reassigned directly; use the official transfer workflow.';
  end if;
  return new;
 end if;
 if new.status in ('pending','active') then
  select * into a from public.member_community_assignments where user_id=new.user_id and status='active' order by effective_from desc limit 1;
  if not found then raise exception 'An approved Jumuia and zone assignment is required before joining a church group.'; end if;
  select zone_id into z from public.jumuia_communities where id=a.jumuia_id and status='verified';
  if z is null or not exists(select 1 from public.church_zones where id=z and status='verified') then raise exception 'Your Jumuia or zone is not verified.'; end if;
  if new.community_assignment_id is not null and new.community_assignment_id<>a.id then raise exception 'Group membership must match the active Jumuia assignment.'; end if;
  new.community_assignment_id:=a.id;new.jumuia_id:=a.jumuia_id;new.zone_id:=z;
 end if;
 if new.status='ended' then new.ended_at:=coalesce(new.ended_at,now());new.effective_until:=coalesce(new.effective_until,now());end if;
 return new;
end;$function$;
revoke all on function private.stamp_group_membership_community() from public,anon,authenticated;
drop trigger if exists group_membership_community_guard on public.group_memberships;
create trigger group_membership_community_guard before insert or update on public.group_memberships for each row execute function private.stamp_group_membership_community();

create or replace function private.audit_group_membership_change() returns trigger language plpgsql security definer set search_path=''
as $function$ declare uid uuid;mid uuid;b jsonb;a jsonb;
begin
 if tg_op='DELETE' then uid:=old.user_id;mid:=old.id;b:=to_jsonb(old);else uid:=new.user_id;mid:=new.id;a:=to_jsonb(new);if tg_op='UPDATE' then b:=to_jsonb(old);end if;end if;
 insert into public.church_group_membership_audit(membership_id,user_id,action,actor_id,before_data,after_data) values(mid,uid,lower(tg_op),(select auth.uid()),b,a);
 if tg_op='DELETE' then return old;else return new;end if;
end;$function$;
revoke all on function private.audit_group_membership_change() from public,anon,authenticated;
drop trigger if exists audit_group_membership_changes on public.group_memberships;
create trigger audit_group_membership_changes after insert or update or delete on public.group_memberships for each row execute function private.audit_group_membership_change();

create or replace function public.admin_transition_group_membership(p_membership_id uuid,p_target_status text,p_membership_role text default 'member',p_reason text default null)
returns uuid language plpgsql security invoker set search_path=''
as $function$ declare target public.group_memberships%rowtype;old_id uuid;a public.member_community_assignments%rowtype;
begin
 if not (select private.is_church_admin()) then raise exception 'Church administrator access required';end if;
 if p_target_status not in ('active','suspended','pending') or p_membership_role not in ('member','coordinator') then raise exception 'Invalid group membership transition.';end if;
 select * into target from public.group_memberships where id=p_membership_id for update;
 if not found then raise exception 'Membership request not found.';end if;
 if p_target_status='active' then
  if target.status<>'pending' then raise exception 'Only a pending group request can be approved.';end if;
  select * into a from public.member_community_assignments where user_id=target.user_id and status='active' order by effective_from desc limit 1;
  if not found then raise exception 'The member must have an approved Jumuia and zone first.';end if;
  select id into old_id from public.group_memberships where user_id=target.user_id and status='active' and id<>target.id limit 1 for update;
  if old_id is not null and length(trim(coalesce(p_reason,'')))<8 then raise exception 'An official transfer or graduation reason is required (at least 8 characters).';end if;
  if old_id is not null then update public.group_memberships set status='ended',ended_at=now(),effective_until=now(),ended_reason=trim(p_reason) where id=old_id;end if;
  update public.group_memberships set status='active',membership_role=p_membership_role,effective_from=now(),effective_until=null,ended_at=null,ended_reason=null,previous_membership_id=old_id,transition_reason=nullif(trim(coalesce(p_reason,'')),'') where id=target.id;
 else
  update public.group_memberships set status=p_target_status,membership_role=p_membership_role,ended_at=case when p_target_status='suspended' then now() else ended_at end,ended_reason=case when p_target_status='suspended' then nullif(trim(coalesce(p_reason,'')),'') else ended_reason end where id=target.id;
 end if;
 return target.id;
end;$function$;
revoke all on function public.admin_transition_group_membership(uuid,text,text,text) from public,anon;
grant execute on function public.admin_transition_group_membership(uuid,text,text,text) to authenticated;

alter table public.giving_intents add column if not exists payer_name_entered text;
alter table public.giving_intents add column if not exists mpesa_account_name_entered text;
alter table public.mpesa_transactions
 add column if not exists payer_name_entered text,
 add column if not exists profile_name_snapshot text,
 add column if not exists mpesa_account_name_entered text,
 add column if not exists provider_payer_name text,
 add column if not exists name_match_status text not null default 'provider_name_unavailable'
 check(name_match_status in ('provider_match','provider_mismatch','provider_name_unavailable','payer_declared_match','payer_declared_mismatch'));
update public.mpesa_transactions set payer_name_entered=coalesce(full_name_snapshot,'Historical payer'),profile_name_snapshot=coalesce(full_name_snapshot,'Historical profile name') where payer_name_entered is null;
update public.giving_intents set payer_name_entered=coalesce(full_name_snapshot,'Historical payer') where payer_name_entered is null;
alter table public.mpesa_transactions alter column payer_name_entered set not null;
alter table public.giving_intents alter column payer_name_entered set not null;
alter table public.mpesa_transactions add constraint mpesa_payer_name_length_check check(length(trim(payer_name_entered)) between 3 and 120);
alter table public.giving_intents add constraint giving_payer_name_length_check check(length(trim(payer_name_entered)) between 3 and 120);

create table if not exists public.church_transaction_audit(
 id bigint generated always as identity primary key,transaction_id uuid not null references public.mpesa_transactions(id) on delete restrict,
 event_type text not null check(event_type in ('created','status_changed','receipt_recorded','updated')),
 actor_id uuid references auth.users(id) on delete set null,before_data jsonb,after_data jsonb not null,occurred_at timestamptz not null default now());
create index if not exists church_transaction_audit_transaction_idx on public.church_transaction_audit(transaction_id,occurred_at);
create index if not exists church_transaction_audit_time_idx on public.church_transaction_audit(occurred_at desc);
alter table public.church_transaction_audit enable row level security;
revoke all on public.church_transaction_audit from public,anon,authenticated;
grant select on public.church_transaction_audit to authenticated;
create policy church_transaction_audit_finance_read on public.church_transaction_audit for select to authenticated using((select private.can_manage_finance()) or (select private.is_church_admin()));

create table if not exists public.church_financial_ledger_entries(
 id uuid primary key default gen_random_uuid(),transaction_id uuid not null unique references public.mpesa_transactions(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,full_name_snapshot text not null,payer_name_entered text not null,
 profile_name_snapshot text,mpesa_account_name_entered text,provider_payer_name text,name_match_status text not null,
 login_id_snapshot text not null,email_snapshot text,payment_purpose text not null check(payment_purpose in ('giving','resource')),
 payment_category text not null,resource_id uuid references public.faith_resources(id) on delete restrict,resource_title_snapshot text,
 amount_kes integer not null check(amount_kes>0),phone_snapshot text not null,account_reference text not null unique,
 mpesa_receipt text not null unique,jumuia_id uuid references public.jumuia_communities(id) on delete set null,jumuia_name_snapshot text,
 zone_id uuid references public.church_zones(id) on delete set null,zone_name_snapshot text,
 family_id uuid references public.church_families(id) on delete set null,family_name_snapshot text,
 confirmed_at timestamptz not null,recorded_at timestamptz not null default now());
create index if not exists church_financial_ledger_entries_time_idx on public.church_financial_ledger_entries(confirmed_at desc);
create index if not exists church_financial_ledger_entries_user_idx on public.church_financial_ledger_entries(user_id,confirmed_at desc);
create index if not exists church_financial_ledger_entries_category_idx on public.church_financial_ledger_entries(payment_purpose,payment_category,confirmed_at desc);
alter table public.church_financial_ledger_entries enable row level security;
revoke all on public.church_financial_ledger_entries from public,anon;
grant select on public.church_financial_ledger_entries to authenticated;
create policy church_financial_ledger_entries_read on public.church_financial_ledger_entries for select to authenticated using(user_id=(select auth.uid()) or (select private.can_manage_finance()));

create table if not exists public.church_payment_receipts(
 id uuid primary key default gen_random_uuid(),receipt_number text not null unique default ('HSC-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
 transaction_id uuid not null unique references public.mpesa_transactions(id) on delete restrict,user_id uuid not null references auth.users(id) on delete restrict,
 payer_name text not null,login_id text not null,payment_purpose text not null,payment_category text not null,amount_kes integer not null check(amount_kes>0),
 phone text not null,mpesa_receipt text not null unique,account_reference text not null unique,jumuia_name text,zone_name text,family_name text,issued_at timestamptz not null default now());
create index if not exists church_payment_receipts_user_idx on public.church_payment_receipts(user_id,issued_at desc);
alter table public.church_payment_receipts enable row level security;
revoke all on public.church_payment_receipts from public,anon;
grant select on public.church_payment_receipts to authenticated;
create policy church_payment_receipts_owner_or_finance_read on public.church_payment_receipts for select to authenticated using(user_id=(select auth.uid()) or (select private.can_manage_finance()));

create or replace function private.prevent_church_financial_mutation() returns trigger language plpgsql set search_path=''
as $function$ begin raise exception 'Church financial audit and receipt records are immutable. Record a correction or reversal instead.';end;$function$;
revoke all on function private.prevent_church_financial_mutation() from public,anon,authenticated;
create trigger church_financial_ledger_entries_immutable before update or delete on public.church_financial_ledger_entries for each row execute function private.prevent_church_financial_mutation();
create trigger church_payment_receipts_immutable before update or delete on public.church_payment_receipts for each row execute function private.prevent_church_financial_mutation();
create trigger church_transaction_audit_immutable before update or delete on public.church_transaction_audit for each row execute function private.prevent_church_financial_mutation();

create or replace function private.prevent_mpesa_identity_mutation() returns trigger language plpgsql set search_path=''
as $function$ begin
 if tg_op='DELETE' then raise exception 'Payment transactions cannot be deleted.';end if;
 if new.user_id is distinct from old.user_id or new.purpose is distinct from old.purpose or new.giving_intent_id is distinct from old.giving_intent_id or new.resource_id is distinct from old.resource_id or new.amount_kes is distinct from old.amount_kes or new.phone is distinct from old.phone or new.account_reference is distinct from old.account_reference or new.full_name_snapshot is distinct from old.full_name_snapshot or new.login_id_snapshot is distinct from old.login_id_snapshot or new.email_snapshot is distinct from old.email_snapshot or new.payer_name_entered is distinct from old.payer_name_entered or new.profile_name_snapshot is distinct from old.profile_name_snapshot or new.mpesa_account_name_entered is distinct from old.mpesa_account_name_entered or new.jumuia_id is distinct from old.jumuia_id or new.jumuia_name_snapshot is distinct from old.jumuia_name_snapshot or new.zone_id is distinct from old.zone_id or new.zone_name_snapshot is distinct from old.zone_name_snapshot or new.family_id is distinct from old.family_id or new.family_name_snapshot is distinct from old.family_name_snapshot or new.created_at is distinct from old.created_at then raise exception 'Payment identity and initiation snapshots are immutable.';end if;
 if coalesce(trim(new.provider_payer_name),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.provider_payer_name),'\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\s+','','g')) then 'provider_match' else 'provider_mismatch' end;
 elsif coalesce(trim(new.mpesa_account_name_entered),'')<>'' then
  new.name_match_status:=case when lower(regexp_replace(trim(new.mpesa_account_name_entered),'\s+','','g'))=lower(regexp_replace(trim(new.payer_name_entered),'\s+','','g')) then 'payer_declared_match' else 'payer_declared_mismatch' end;
 else new.name_match_status:='provider_name_unavailable';end if;
 return new;
end;$function$;
revoke all on function private.prevent_mpesa_identity_mutation() from public,anon,authenticated;
drop trigger if exists mpesa_identity_immutable on public.mpesa_transactions;
create trigger mpesa_identity_immutable before update or delete on public.mpesa_transactions for each row execute function private.prevent_mpesa_identity_mutation();

create or replace function private.capture_church_payment_records() returns trigger language plpgsql security definer set search_path=''
as $function$ declare evt text;title_snapshot text;
begin
 if tg_op='INSERT' then evt:='created';elsif old.status is distinct from new.status then evt:='status_changed';elsif old.mpesa_receipt is distinct from new.mpesa_receipt then evt:='receipt_recorded';else evt:='updated';end if;
 insert into public.church_transaction_audit(transaction_id,event_type,actor_id,before_data,after_data) values(new.id,evt,(select auth.uid()),case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
 if new.status='confirmed' and new.mpesa_receipt is not null and new.verified_at is not null then
  if new.purpose='resource' then select title into title_snapshot from public.faith_resources where id=new.resource_id;end if;
  insert into public.church_financial_ledger_entries(transaction_id,user_id,full_name_snapshot,payer_name_entered,profile_name_snapshot,mpesa_account_name_entered,provider_payer_name,name_match_status,login_id_snapshot,email_snapshot,payment_purpose,payment_category,resource_id,resource_title_snapshot,amount_kes,phone_snapshot,account_reference,mpesa_receipt,jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,family_id,family_name_snapshot,confirmed_at)
  values(new.id,new.user_id,coalesce(new.full_name_snapshot,new.payer_name_entered),new.payer_name_entered,new.profile_name_snapshot,new.mpesa_account_name_entered,new.provider_payer_name,new.name_match_status,coalesce(new.login_id_snapshot,'HSC-UNKNOWN'),new.email_snapshot,new.purpose,coalesce(new.purpose_label,'Church payment'),new.resource_id,title_snapshot,new.amount_kes,new.phone,new.account_reference,new.mpesa_receipt,new.jumuia_id,new.jumuia_name_snapshot,new.zone_id,new.zone_name_snapshot,new.family_id,new.family_name_snapshot,new.verified_at) on conflict(transaction_id) do nothing;
  insert into public.church_payment_receipts(transaction_id,user_id,payer_name,login_id,payment_purpose,payment_category,amount_kes,phone,mpesa_receipt,account_reference,jumuia_name,zone_name,family_name)
  values(new.id,new.user_id,new.payer_name_entered,coalesce(new.login_id_snapshot,'HSC-UNKNOWN'),new.purpose,coalesce(new.purpose_label,'Church payment'),new.amount_kes,new.phone,new.mpesa_receipt,new.account_reference,new.jumuia_name_snapshot,new.zone_name_snapshot,new.family_name_snapshot) on conflict(transaction_id) do nothing;
 end if;
 return new;
end;$function$;
revoke all on function private.capture_church_payment_records() from public,anon,authenticated;
drop trigger if exists capture_church_payment_records on public.mpesa_transactions;
create trigger capture_church_payment_records after insert or update on public.mpesa_transactions for each row execute function private.capture_church_payment_records();

insert into public.church_financial_ledger_entries(transaction_id,user_id,full_name_snapshot,payer_name_entered,profile_name_snapshot,mpesa_account_name_entered,provider_payer_name,name_match_status,login_id_snapshot,email_snapshot,payment_purpose,payment_category,resource_id,resource_title_snapshot,amount_kes,phone_snapshot,account_reference,mpesa_receipt,jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,family_id,family_name_snapshot,confirmed_at)
select t.id,t.user_id,coalesce(t.full_name_snapshot,t.payer_name_entered,'Historical payer'),coalesce(t.payer_name_entered,t.full_name_snapshot,'Historical payer'),t.profile_name_snapshot,t.mpesa_account_name_entered,t.provider_payer_name,'provider_name_unavailable',coalesce(t.login_id_snapshot,'HSC-UNKNOWN'),t.email_snapshot,t.purpose,coalesce(t.purpose_label,'Church payment'),t.resource_id,(select title from public.faith_resources where id=t.resource_id),t.amount_kes,t.phone,t.account_reference,t.mpesa_receipt,t.jumuia_id,t.jumuia_name_snapshot,t.zone_id,t.zone_name_snapshot,t.family_id,t.family_name_snapshot,t.verified_at
from public.mpesa_transactions t where t.status='confirmed' and t.mpesa_receipt is not null and t.verified_at is not null on conflict(transaction_id) do nothing;
insert into public.church_payment_receipts(transaction_id,user_id,payer_name,login_id,payment_purpose,payment_category,amount_kes,phone,mpesa_receipt,account_reference,jumuia_name,zone_name,family_name)
select t.id,t.user_id,coalesce(t.payer_name_entered,t.full_name_snapshot,'Historical payer'),coalesce(t.login_id_snapshot,'HSC-UNKNOWN'),t.purpose,coalesce(t.purpose_label,'Church payment'),t.amount_kes,t.phone,t.mpesa_receipt,t.account_reference,t.jumuia_name_snapshot,t.zone_name_snapshot,t.family_name_snapshot
from public.mpesa_transactions t where t.status='confirmed' and t.mpesa_receipt is not null and t.verified_at is not null on conflict(transaction_id) do nothing;
