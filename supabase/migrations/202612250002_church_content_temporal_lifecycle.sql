-- Universal timestamp and lifecycle foundation for all published church content.
alter table public.church_events
  add column if not exists published_at timestamptz,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.church_notices
  add column if not exists expires_at timestamptz,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.faith_resources
  add column if not exists published_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists created_by uuid references auth.users(id) on delete set null;

update public.church_events set published_at = coalesce(published_at, created_at) where published = true;
update public.church_notices set published_at = coalesce(published_at, created_at) where published = true;
update public.faith_resources set published_at = coalesce(published_at, created_at) where published = true;

create index if not exists church_events_lifecycle_idx on public.church_events (published, starts_at, ends_at) where archived_at is null;
create index if not exists church_notices_lifecycle_idx on public.church_notices (published, published_at, expires_at) where archived_at is null;
create index if not exists faith_resources_lifecycle_idx on public.faith_resources (published, published_at, expires_at) where archived_at is null;

create or replace function public.set_church_content_timestamps()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.published then new.published_at := coalesce(new.published_at, now()); end if;
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := now();
  else
    new.updated_at := now();
    if new.published and not old.published then new.published_at := now(); end if;
    if not new.published then new.published_at := null; end if;
  end if;
  return new;
end $$;

drop trigger if exists church_events_timestamps on public.church_events;
create trigger church_events_timestamps before insert or update on public.church_events for each row execute function public.set_church_content_timestamps();
drop trigger if exists church_notices_timestamps on public.church_notices;
create trigger church_notices_timestamps before insert or update on public.church_notices for each row execute function public.set_church_content_timestamps();
drop trigger if exists faith_resources_timestamps on public.faith_resources;
create trigger faith_resources_timestamps before insert or update on public.faith_resources for each row execute function public.set_church_content_timestamps();

create table if not exists public.church_content_audit (
  id bigint generated always as identity primary key,
  table_name text not null check (table_name in ('church_events','church_notices','faith_resources')),
  record_id uuid not null,
  action text not null check (action in ('created','updated','deleted')),
  actor_id uuid references auth.users(id) on delete set null,
  occurred_at timestamptz not null default now(),
  before_data jsonb,
  after_data jsonb
);
create index if not exists church_content_audit_record_idx on public.church_content_audit(table_name, record_id, occurred_at desc);
alter table public.church_content_audit enable row level security;
revoke all on public.church_content_audit from anon, public;
grant select on public.church_content_audit to authenticated;
drop policy if exists church_content_audit_admin_read on public.church_content_audit;
create policy church_content_audit_admin_read on public.church_content_audit for select to authenticated using (private.is_church_admin());

create or replace function public.audit_church_content_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare old_json jsonb; new_json jsonb; row_id uuid; audit_action text;
begin
  if tg_op <> 'INSERT' then old_json := to_jsonb(old); row_id := (old_json->>'id')::uuid; end if;
  if tg_op <> 'DELETE' then new_json := to_jsonb(new); row_id := (new_json->>'id')::uuid; end if;
  audit_action := case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end;
  insert into public.church_content_audit(table_name,record_id,action,actor_id,before_data,after_data)
  values (tg_table_name,row_id,audit_action,auth.uid(),old_json,new_json);
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists church_events_audit on public.church_events;
create trigger church_events_audit after insert or update or delete on public.church_events for each row execute function public.audit_church_content_change();
drop trigger if exists church_notices_audit on public.church_notices;
create trigger church_notices_audit after insert or update or delete on public.church_notices for each row execute function public.audit_church_content_change();
drop trigger if exists faith_resources_audit on public.faith_resources;
create trigger faith_resources_audit after insert or update or delete on public.faith_resources for each row execute function public.audit_church_content_change();

create or replace view public.church_content_timeline with (security_invoker = true) as
select id, 'event'::text as content_type, coalesce(group_slug, 'parish') as category, title, published, created_at, published_at, updated_at,
 starts_at as effective_start_at, coalesce(ends_at, starts_at + interval '2 hours') as effective_end_at, archived_at, null::timestamptz as expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when coalesce(ends_at, starts_at + interval '2 hours') <= now() then 'past' when starts_at > now() then 'upcoming' else 'current' end as lifecycle_status
from public.church_events
union all
select id, 'notice'::text, 'bulletin'::text, title, published, created_at, published_at, updated_at, coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.church_notices
union all
select id, 'resource'::text, resource_type, title, published, created_at, published_at, updated_at, coalesce(published_at, created_at), expires_at, archived_at, expires_at,
 case when archived_at is not null then 'archived' when not published then 'draft' when published_at is null or published_at > now() then 'scheduled'
 when expires_at is not null and expires_at <= now() then 'expired' else 'current' end
from public.faith_resources;

grant select on public.church_content_timeline to anon, authenticated;
