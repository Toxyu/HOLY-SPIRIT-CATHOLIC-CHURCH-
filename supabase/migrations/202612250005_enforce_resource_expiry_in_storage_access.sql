drop policy if exists faith_resources_mock_access_read on storage.objects;
create policy faith_resources_mock_access_read on storage.objects for select to authenticated
using (
 bucket_id = 'faith-resources'
 and exists (
  select 1 from public.faith_resources r
  join public.mock_resource_access m on m.resource_id = r.id
  where r.storage_path = objects.name and r.published = true and r.archived_at is null
   and (r.expires_at is null or r.expires_at > now()) and r.requires_payment = true
   and m.user_id = (select auth.uid()) and m.expires_at > now()
 )
);
