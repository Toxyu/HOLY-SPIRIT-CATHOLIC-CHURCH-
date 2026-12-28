drop policy if exists faith_resources_verified_purchase_read on storage.objects;
drop policy if exists faith_resources_admin_read on storage.objects;
drop policy if exists faith_resources_entitled_read on storage.objects;
create policy faith_resources_admin_or_entitled_read on storage.objects
for select to anon, authenticated
using (
 bucket_id='faith-resources'
 and (
  (select private.is_church_admin())
  or exists (
   select 1 from public.faith_resources r
   where r.storage_path=objects.name
    and r.published=true and r.archived_at is null
    and (r.published_at is null or r.published_at<=now())
    and (r.expires_at is null or r.expires_at>now())
    and (
     r.requires_payment=false
     or exists (
      select 1 from public.resource_entitlements e
      where e.resource_id=r.id and e.user_id=(select auth.uid())
     )
    )
  )
 )
);
drop policy if exists church_media_admin_read_files on storage.objects;
drop policy if exists church_media_public_published_read on storage.objects;
create policy church_media_admin_or_published_read on storage.objects
for select to anon, authenticated
using (
 bucket_id='church-media'
 and (
  (select private.is_church_admin())
  or exists (
   select 1 from public.church_media_posts p
   where p.published=true and p.archived_at is null
    and (p.expires_at is null or p.expires_at>now())
    and (p.published_at is null or p.published_at<=now())
    and p.media @> jsonb_build_array(jsonb_build_object('path',objects.name))
  )
 )
);