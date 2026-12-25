alter table public.church_content_audit drop constraint if exists church_content_audit_table_name_check;
alter table public.church_content_audit add constraint church_content_audit_table_name_check check (table_name in ('church_events','church_notices','faith_resources','church_media_posts'));
drop trigger if exists church_media_posts_audit on public.church_media_posts;
create trigger church_media_posts_audit after insert or update or delete on public.church_media_posts for each row execute function public.audit_church_content_change();
create or replace view public.church_content_timeline with (security_invoker = true) as
select id, 'event'::text as content_type, coalesce(group_slug, 'parish') as category, title, published, created_at, published_at, updated_at,
 starts_at as effective_start_at, coalesce(ends_at, starts_at + interval '2 hours') as effective_end_at, archived_at, null::timestamptz as expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when coalesce(ends_at, starts_at + interval '2 hours') <= now() then 'past' when starts_at > now() then 'upcoming' else 'current' end as lifecycle_status
from public.church_events
union all
select id, 'notice'::text, coalesce(group_slug,'bulletin')::text, title, published, created_at, published_at, updated_at, coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.church_notices
union all
select id, 'resource'::text, resource_type, title, published, created_at, published_at, updated_at, coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.faith_resources
union all
select id, 'media'::text, coalesce(group_slug,category), title, published, created_at, published_at, updated_at,
 coalesce(event_starts_at,published_at,created_at), event_ends_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' when event_ends_at is not null and event_ends_at <= now() then 'past'
 when event_starts_at is not null and event_starts_at > now() then 'upcoming' when event_starts_at is not null and (event_ends_at is null or event_ends_at > now()) then 'current' else 'current' end
from public.church_media_posts;