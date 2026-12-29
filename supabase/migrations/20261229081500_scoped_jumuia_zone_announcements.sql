alter table public.church_notices
 add column if not exists jumuia_id uuid references public.jumuia_communities(id) on delete restrict,
 add column if not exists zone_id uuid references public.church_zones(id) on delete restrict;
create index if not exists church_notices_jumuia_scope_idx on public.church_notices(jumuia_id,published_at desc) where jumuia_id is not null;
create index if not exists church_notices_zone_scope_idx on public.church_notices(zone_id,published_at desc) where zone_id is not null;
create or replace function private.can_manage_community_announcement(p_jumuia_id uuid,p_zone_id uuid)
returns boolean language sql stable security definer set search_path=public,private as $$
 select exists(select 1 from public.member_community_assignments a
 join public.jumuia_communities j on j.id=a.jumuia_id
 where a.user_id=auth.uid() and a.status='active' and (a.effective_until is null or a.effective_until>now())
 and ((a.membership_role='jumuia_leader' and p_jumuia_id=a.jumuia_id and p_zone_id is null)
 or (a.membership_role='zone_leader' and p_zone_id=j.zone_id and p_jumuia_id is null)));
$$;
grant execute on function private.can_manage_community_announcement(uuid,uuid) to authenticated;
drop policy if exists notices_community_leader_insert on public.church_notices;
create policy notices_community_leader_insert on public.church_notices for insert to authenticated
 with check(private.can_manage_community_announcement(jumuia_id,zone_id) and group_slug is null and published=true);
drop policy if exists notices_community_leader_update on public.church_notices;
create policy notices_community_leader_update on public.church_notices for update to authenticated
 using(private.can_manage_community_announcement(jumuia_id,zone_id))
 with check(private.can_manage_community_announcement(jumuia_id,zone_id) and group_slug is null);
drop policy if exists notices_community_leader_delete on public.church_notices;
create policy notices_community_leader_delete on public.church_notices for delete to authenticated
 using(private.can_manage_community_announcement(jumuia_id,zone_id));
