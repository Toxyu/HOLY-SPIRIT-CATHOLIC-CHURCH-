-- Short-lived mock purchase access for member PDF previews.
-- This does not record a payment or issue a financial receipt.
create table if not exists public.mock_resource_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id uuid not null references public.faith_resources(id) on delete cascade,
  amount_kes integer not null check (amount_kes > 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint mock_resource_access_expiry_window check (
    expires_at > created_at and expires_at <= created_at + interval '10 minutes'
  )
);
create index if not exists mock_resource_access_user_resource_expiry_idx
  on public.mock_resource_access(user_id, resource_id, expires_at desc);
alter table public.mock_resource_access enable row level security;
revoke all on public.mock_resource_access from anon, public;
grant select, insert on public.mock_resource_access to authenticated;
drop policy if exists mock_resource_access_read_own on public.mock_resource_access;
create policy mock_resource_access_read_own
  on public.mock_resource_access for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists mock_resource_access_insert_own on public.mock_resource_access;
create policy mock_resource_access_insert_own
  on public.mock_resource_access for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and expires_at > now()
    and expires_at <= now() + interval '10 minutes'
    and exists (
      select 1 from public.faith_resources r
      where r.id = resource_id
        and r.published = true
        and r.requires_payment = true
        and r.price_kes = amount_kes
    )
  );
drop policy if exists faith_resources_mock_access_read on storage.objects;
create policy faith_resources_mock_access_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'faith-resources'
    and exists (
      select 1
      from public.faith_resources r
      join public.mock_resource_access m on m.resource_id = r.id
      where r.storage_path = objects.name
        and r.published = true
        and r.requires_payment = true
        and m.user_id = (select auth.uid())
        and m.expires_at > now()
    )
  );
