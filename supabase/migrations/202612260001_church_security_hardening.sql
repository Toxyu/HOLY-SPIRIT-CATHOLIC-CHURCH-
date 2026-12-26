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
revoke all on function public.claim_initial_church_admin(text) from public, anon;
grant execute on function public.claim_initial_church_admin(text) to authenticated, service_role;

revoke all on function public.has_finance_access() from public, anon;
grant execute on function public.has_finance_access() to authenticated, service_role;

-- Administrators must be able to preview and manage their private uploads.
drop policy if exists church_media_admin_read_files on storage.objects;
create policy church_media_admin_read_files
on storage.objects for select
to authenticated
using (bucket_id = 'church-media' and private.is_church_admin());
