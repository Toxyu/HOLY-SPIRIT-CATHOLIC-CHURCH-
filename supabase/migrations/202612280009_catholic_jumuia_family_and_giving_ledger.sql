-- Catholic Jumuia, zone, family and verified giving ledger.
create table if not exists public.church_zones (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 2 and 100),
 code text not null unique check(code ~ '^[A-Z0-9-]{2,24}$'), status text not null default 'pending' check(status in ('pending','verified','archived')),
 verified_by uuid references auth.users(id) on delete set null, verified_at timestamptz,
 created_by uuid references auth.users(id) on delete set null, notes text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check ((status='verified')=(verified_at is not null))
);
create table if not exists public.jumuia_communities (
 id uuid primary key default gen_random_uuid(), zone_id uuid not null references public.church_zones(id) on delete restrict,
 name text not null check(length(trim(name)) between 2 and 120), code text not null unique check(code ~ '^[A-Z0-9-]{2,32}$'),
 meeting_place text not null default '', meeting_schedule text not null default '',
 status text not null default 'pending' check(status in ('pending','verified','archived')),
 verified_by uuid references auth.users(id) on delete set null, verified_at timestamptz,
 created_by uuid references auth.users(id) on delete set null, notes text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(zone_id,name), check ((status='verified')=(verified_at is not null))
);
create table if not exists public.church_families (
 id uuid primary key default gen_random_uuid(), jumuia_id uuid not null references public.jumuia_communities(id) on delete restrict,
 family_name text not null check(length(trim(family_name)) between 2 and 120),
 status text not null default 'active' check(status in ('active','inactive')),
 created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), unique(jumuia_id,family_name)
);
create table if not exists public.member_community_assignments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 jumuia_id uuid not null references public.jumuia_communities(id) on delete restrict,
 family_id uuid references public.church_families(id) on delete restrict,
 membership_role text not null default 'member' check(membership_role in ('member','jumuia_leader','zone_leader','family_head')),
 status text not null default 'pending' check(status in ('pending','active','suspended','ended')),
 assigned_by uuid references auth.users(id) on delete set null, effective_from timestamptz not null default now(),
 effective_until timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(effective_until is null or effective_until>=effective_from)
);
create unique index if not exists member_one_active_community on public.member_community_assignments(user_id) where status='active';
create index if not exists jumuia_zone_status_idx on public.jumuia_communities(zone_id,status);
create index if not exists community_assignments_jumuia_idx on public.member_community_assignments(jumuia_id,status);
create index if not exists community_assignments_family_idx on public.member_community_assignments(family_id,status);
alter table public.giving_intents add column if not exists full_name_snapshot text, add column if not exists login_id_snapshot text,
 add column if not exists jumuia_id uuid references public.jumuia_communities(id) on delete set null, add column if not exists jumuia_name_snapshot text,
 add column if not exists zone_id uuid references public.church_zones(id) on delete set null, add column if not exists zone_name_snapshot text,
 add column if not exists family_id uuid references public.church_families(id) on delete set null, add column if not exists family_name_snapshot text;
alter table public.mpesa_transactions add column if not exists jumuia_id uuid references public.jumuia_communities(id) on delete set null,
 add column if not exists jumuia_name_snapshot text, add column if not exists zone_id uuid references public.church_zones(id) on delete set null,
 add column if not exists zone_name_snapshot text, add column if not exists family_id uuid references public.church_families(id) on delete set null,
 add column if not exists family_name_snapshot text;
create table if not exists public.church_financial_ledger (
 id uuid primary key default gen_random_uuid(), transaction_id uuid not null unique references public.mpesa_transactions(id) on delete restrict,
 giving_intent_id uuid not null unique references public.giving_intents(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict, full_name_snapshot text not null, login_id_snapshot text not null,
 giving_category text not null, amount_kes integer not null check(amount_kes>0), phone_snapshot text not null,
 mpesa_receipt text not null unique, jumuia_id uuid references public.jumuia_communities(id) on delete set null,
 jumuia_name_snapshot text, zone_id uuid references public.church_zones(id) on delete set null, zone_name_snapshot text,
 family_id uuid references public.church_families(id) on delete set null, family_name_snapshot text,
 confirmed_at timestamptz not null, recorded_at timestamptz not null default now()
);
create index if not exists church_financial_ledger_date_idx on public.church_financial_ledger(confirmed_at desc);
create index if not exists church_financial_ledger_community_idx on public.church_financial_ledger(jumuia_id,confirmed_at desc);
alter table public.church_financial_ledger enable row level security;
revoke all on public.church_financial_ledger from anon,public; grant select on public.church_financial_ledger to authenticated;
drop policy if exists church_financial_ledger_owner_or_finance on public.church_financial_ledger;
create policy church_financial_ledger_owner_or_finance on public.church_financial_ledger for select to authenticated using(user_id=(select auth.uid()) or (select private.can_manage_finance()));
alter table public.church_zones enable row level security; alter table public.jumuia_communities enable row level security;
alter table public.church_families enable row level security; alter table public.member_community_assignments enable row level security;
revoke all on public.church_zones,public.jumuia_communities,public.church_families,public.member_community_assignments from anon,public;
grant select on public.church_zones,public.jumuia_communities to anon,authenticated;
grant select on public.church_families,public.member_community_assignments to authenticated;
grant insert,update,delete on public.church_zones,public.jumuia_communities,public.church_families,public.member_community_assignments to authenticated;
drop policy if exists zones_public_verified_read on public.church_zones;
create policy zones_public_verified_read on public.church_zones for select to anon,authenticated using(status='verified' or (select private.is_church_admin()));
drop policy if exists zones_admin_manage on public.church_zones;
create policy zones_admin_manage on public.church_zones for all to authenticated using((select private.is_church_admin())) with check((select private.is_church_admin()));
drop policy if exists jumuia_public_verified_read on public.jumuia_communities;
create policy jumuia_public_verified_read on public.jumuia_communities for select to anon,authenticated using((status='verified' and exists(select 1 from public.church_zones z where z.id=zone_id and z.status='verified')) or (select private.is_church_admin()));
drop policy if exists jumuia_admin_manage on public.jumuia_communities;
create policy jumuia_admin_manage on public.jumuia_communities for all to authenticated using((select private.is_church_admin())) with check((select private.is_church_admin()));
drop policy if exists families_member_or_admin_read on public.church_families;
create policy families_member_or_admin_read on public.church_families for select to authenticated using((select private.is_church_admin()) or exists(select 1 from public.member_community_assignments a where a.family_id=id and a.user_id=(select auth.uid()) and a.status='active'));
drop policy if exists families_admin_manage on public.church_families;
create policy families_admin_manage on public.church_families for all to authenticated using((select private.is_church_admin())) with check((select private.is_church_admin()));
drop policy if exists community_assignment_owner_or_admin_read on public.member_community_assignments;
create policy community_assignment_owner_or_admin_read on public.member_community_assignments for select to authenticated using(user_id=(select auth.uid()) or (select private.is_church_admin()));
drop policy if exists community_assignment_admin_manage on public.member_community_assignments;
create policy community_assignment_admin_manage on public.member_community_assignments for all to authenticated using((select private.is_church_admin())) with check((select private.is_church_admin()));
create or replace function private.write_confirmed_church_gift() returns trigger language plpgsql security definer set search_path='' as $function$
declare gi public.giving_intents%rowtype;
begin
 if new.purpose<>'giving' or new.status<>'confirmed' or (tg_op='UPDATE' and old.status='confirmed') then return new; end if;
 if new.giving_intent_id is null or new.mpesa_receipt is null or new.verified_at is null then return new; end if;
 select * into gi from public.giving_intents where id=new.giving_intent_id for update;
 if not found then return new; end if;
 insert into public.church_financial_ledger(transaction_id,giving_intent_id,user_id,full_name_snapshot,login_id_snapshot,giving_category,amount_kes,phone_snapshot,mpesa_receipt,jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,family_id,family_name_snapshot,confirmed_at)
 values(new.id,gi.id,new.user_id,coalesce(new.full_name_snapshot,gi.full_name_snapshot,'Church member'),coalesce(new.login_id_snapshot,gi.login_id_snapshot,'HSC-UNKNOWN'),gi.giving_category,new.amount_kes,new.phone,new.mpesa_receipt,coalesce(new.jumuia_id,gi.jumuia_id),coalesce(new.jumuia_name_snapshot,gi.jumuia_name_snapshot),coalesce(new.zone_id,gi.zone_id),coalesce(new.zone_name_snapshot,gi.zone_name_snapshot),coalesce(new.family_id,gi.family_id),coalesce(new.family_name_snapshot,gi.family_name_snapshot),new.verified_at) on conflict(transaction_id) do nothing;
 return new;
end; $function$;
revoke all on function private.write_confirmed_church_gift() from public,anon,authenticated;
drop trigger if exists mpesa_confirmed_gift_ledger on public.mpesa_transactions;
create trigger mpesa_confirmed_gift_ledger after insert or update of status on public.mpesa_transactions for each row execute function private.write_confirmed_church_gift();
create or replace function private.prevent_financial_ledger_mutation() returns trigger language plpgsql set search_path='' as $function$ begin raise exception 'Financial ledger entries are immutable; use a correcting adjustment record.'; end; $function$;
revoke all on function private.prevent_financial_ledger_mutation() from public,anon,authenticated;
drop trigger if exists church_financial_ledger_no_mutation on public.church_financial_ledger;
create trigger church_financial_ledger_no_mutation before update or delete on public.church_financial_ledger for each row execute function private.prevent_financial_ledger_mutation();
