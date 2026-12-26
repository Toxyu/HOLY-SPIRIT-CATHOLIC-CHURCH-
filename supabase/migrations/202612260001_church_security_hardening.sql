-- Church security hardening: private media storage and least-privilege RPC grants.
update storage.buckets
set public = false
where id = 'church-media';

drop policy if exists church_media_public_published_read on storage.objects;
create policy church_media_public_published_read
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'church-media'
  and exists (
    select 1
    from public.church_media_posts p
    where p.published = true
      and p.archived_at is null
      and (p.expires_at is null or p.expires_at > now())
      and (p.published_at is null or p.published_at <= now())
      and p.media @> jsonb_build_array(jsonb_build_object('path', name))
  )
);

-- Trigger functions are not RPC endpoints. Trigger execution does not require
-- the calling role to have EXECUTE on the trigger function.
revoke all on function public.handle_new_church_user() from public, anon, authenticated;
grant execute on function public.handle_new_church_user() to service_role;

-- Bootstrap requires an authenticated user plus the one-time secret stored as
-- a hash in the private schema; anonymous execution is never permitted.
revoke all on function public.claim_initial_church_admin(text) from public, anon, authenticated;
grant execute on function public.claim_initial_church_admin(text) to service_role;

revoke all on function public.has_finance_access() from public, anon, authenticated;
grant execute on function public.has_finance_access() to service_role;

-- Administrators must be able to preview and manage their private uploads.
drop policy if exists church_media_admin_read_files on storage.objects;
create policy church_media_admin_read_files
on storage.objects for select
to authenticated
using (bucket_id = 'church-media' and private.is_church_admin());

-- A signed-in user may read only their own staff role. This removes the need
-- for an externally callable SECURITY DEFINER finance-role probe.
drop policy if exists staff_roles_read_own on public.staff_roles;
create policy staff_roles_read_own on public.staff_roles
for select to authenticated using (user_id = (select auth.uid()));

-- Public Data API reads must not expose scheduled, expired, or archived items.
drop policy if exists events_read_published on public.church_events;
create policy events_read_published on public.church_events
for select to anon, authenticated
using (
  (published = true and archived_at is null and (published_at is null or published_at <= now()))
  or private.can_manage_group(group_slug)
  or private.is_church_admin()
);

drop policy if exists notices_read_published on public.church_notices;
create policy notices_read_published on public.church_notices
for select to anon, authenticated
using (
  (published = true and archived_at is null
   and (published_at is null or published_at <= now())
   and (expires_at is null or expires_at > now()))
  or private.is_church_admin()
);

drop policy if exists resources_read_published on public.faith_resources;
create policy resources_read_published on public.faith_resources
for select to anon, authenticated
using (
  (published = true and archived_at is null
   and (published_at is null or published_at <= now())
   and (expires_at is null or expires_at > now()))
  or private.is_church_admin()
);

-- Private PDF objects must follow the same publication, archive, expiry and
-- entitlement checks as the public resource API.
drop policy if exists faith_resources_entitled_read on storage.objects;
create policy faith_resources_entitled_read
on storage.objects for select
to anon, authenticated
using (
 bucket_id = 'faith-resources'
 and (
  private.is_church_admin()
  or exists (
   select 1 from public.faith_resources r
   where r.storage_path = name
    and r.published = true
    and r.archived_at is null
    and (r.published_at is null or r.published_at <= now())
    and (r.expires_at is null or r.expires_at > now())
    and (
     r.requires_payment = false
     or exists (
      select 1 from public.resource_entitlements e
      where e.resource_id = r.id and e.user_id = (select auth.uid())
     )
    )
  )
 )
);

drop policy if exists faith_resources_mock_access_read on storage.objects;
create policy faith_resources_mock_access_read
on storage.objects for select
to authenticated
using (
 bucket_id = 'faith-resources'
 and exists (
  select 1
  from public.faith_resources r
  join public.mock_resource_access m on m.resource_id = r.id
  where r.storage_path = name
   and r.published = true
   and r.archived_at is null
   and (r.published_at is null or r.published_at <= now())
   and (r.expires_at is null or r.expires_at > now())
   and r.requires_payment = true
   and m.user_id = (select auth.uid())
   and m.expires_at > now()
 )
);
