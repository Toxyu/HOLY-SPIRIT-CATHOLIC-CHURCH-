create table if not exists public.mpesa_transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 purpose text not null check (purpose in ('giving','resource')),
 giving_intent_id uuid null references public.giving_intents(id) on delete restrict,
 resource_id uuid null references public.faith_resources(id) on delete restrict,
 amount_kes integer not null check (amount_kes > 0 and amount_kes <= 1000000),
 phone text not null check (phone ~ '^254[17][0-9]{8}$'),
 account_reference text not null unique,
 merchant_request_id text,
 checkout_request_id text unique,
 mpesa_receipt text unique,
 status text not null default 'initiated' check (status in ('initiated','pending','processing','confirmed','failed','cancelled','unknown')),
 result_code text,
 result_description text,
 callback_payload jsonb,
 verified_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint mpesa_purpose_reference check (
  (purpose='giving' and giving_intent_id is not null and resource_id is null) or
  (purpose='resource' and resource_id is not null and giving_intent_id is null)
 )
);
create index if not exists mpesa_transactions_user_created_idx on public.mpesa_transactions(user_id,created_at desc);
create index if not exists mpesa_transactions_status_created_idx on public.mpesa_transactions(status,created_at);
alter table public.mpesa_transactions enable row level security;
revoke all on public.mpesa_transactions from anon, authenticated;
grant select on public.mpesa_transactions to authenticated;
drop policy if exists "members read own mpesa transactions" on public.mpesa_transactions;
create policy "members read own mpesa transactions" on public.mpesa_transactions
 for select to authenticated using ((select auth.uid()) = user_id);
drop trigger if exists mpesa_transactions_updated_at on public.mpesa_transactions;
create trigger mpesa_transactions_updated_at before update on public.mpesa_transactions
 for each row execute function public.set_updated_at();

create table if not exists public.resource_entitlements (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 resource_id uuid not null references public.faith_resources(id) on delete restrict,
 transaction_id uuid not null unique references public.mpesa_transactions(id) on delete restrict,
 created_at timestamptz not null default now(),
 unique(user_id,resource_id)
);
alter table public.resource_entitlements enable row level security;
revoke all on public.resource_entitlements from anon, authenticated;
grant select on public.resource_entitlements to authenticated;
drop policy if exists "members read own resource entitlements" on public.resource_entitlements;
create policy "members read own resource entitlements" on public.resource_entitlements
 for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists faith_resources_verified_purchase_read on storage.objects;
create policy faith_resources_verified_purchase_read on storage.objects
 for select to authenticated
 using (
  bucket_id='faith-resources'
  and exists (
   select 1 from public.faith_resources r
   join public.resource_entitlements e on e.resource_id=r.id
   where r.storage_path=objects.name and r.published=true
    and r.archived_at is null and (r.expires_at is null or r.expires_at>now())
    and e.user_id=(select auth.uid())
  )
 );
