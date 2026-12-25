alter table public.church_notices
  add column if not exists category text not null default 'General',
  add column if not exists group_slug text;
create index if not exists church_notices_group_category_idx on public.church_notices(group_slug,category,published_at desc) where archived_at is null;

create or replace view public.church_content_timeline with (security_invoker = true) as
select id, 'event'::text as content_type, coalesce(group_slug, 'parish') as category, title, published, created_at, published_at, updated_at,
 starts_at as effective_start_at, coalesce(ends_at, starts_at + interval '2 hours') as effective_end_at, archived_at, null::timestamptz as expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when coalesce(ends_at, starts_at + interval '2 hours') <= now() then 'past' when starts_at > now() then 'upcoming' else 'current' end
from public.church_events
union all
select id, 'notice'::text, coalesce(group_slug, category, 'General'), title, published, created_at, published_at, updated_at,
 coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.church_notices
union all
select id, 'resource'::text, resource_type, title, published, created_at, published_at, updated_at,
 coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.faith_resources;
