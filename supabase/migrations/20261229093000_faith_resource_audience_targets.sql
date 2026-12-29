-- Audience targeting for approved church PDF resources.
alter table public.faith_resources
  add column if not exists audience_scope text not null default 'parish',
  add column if not exists audience_group_slug text,
  add column if not exists audience_zone_id uuid references public.church_zones(id) on delete restrict,
  add column if not exists audience_jumuia_id uuid references public.jumuia_communities(id) on delete restrict;

alter table public.faith_resources drop constraint if exists faith_resources_audience_scope_check;
alter table public.faith_resources add constraint faith_resources_audience_scope_check
  check (audience_scope in ('parish','group','zone','jumuia'));

alter table public.faith_resources drop constraint if exists faith_resources_audience_target_check;
alter table public.faith_resources add constraint faith_resources_audience_target_check check (
  (audience_scope='parish' and audience_group_slug is null and audience_zone_id is null and audience_jumuia_id is null)
  or (audience_scope='group' and audience_group_slug in ('cwa','cma','mym','ysc','pmc','youth') and audience_zone_id is null and audience_jumuia_id is null)
  or (audience_scope='zone' and audience_group_slug is null and audience_zone_id is not null and audience_jumuia_id is null)
  or (audience_scope='jumuia' and audience_group_slug is null and audience_zone_id is null and audience_jumuia_id is not null)
);

create index if not exists faith_resources_audience_idx
  on public.faith_resources(audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id,published_at desc)
  where archived_at is null;
