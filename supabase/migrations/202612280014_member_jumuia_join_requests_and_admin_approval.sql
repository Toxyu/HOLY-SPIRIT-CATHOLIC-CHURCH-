drop policy if exists community_assignment_admin_insert on public.member_community_assignments;
drop policy if exists community_assignment_insert on public.member_community_assignments;
create policy community_assignment_insert on public.member_community_assignments for insert to authenticated with check(
 (select private.is_church_admin())
 or (
  user_id=(select auth.uid()) and status='pending' and membership_role='member' and family_id is null and assigned_by is null
  and exists(select 1 from public.jumuia_communities j join public.church_zones z on z.id=j.zone_id where j.id=jumuia_id and j.status='verified' and z.status='verified')
 )
);
create unique index if not exists member_one_pending_community_request on public.member_community_assignments(user_id) where status='pending';
create or replace function public.admin_assign_community_member(p_user_id uuid,p_jumuia_id uuid,p_family_id uuid default null,p_role text default 'member')
returns uuid language plpgsql security invoker set search_path=''
as $function$
declare new_id uuid;
begin
 if not (select private.is_church_admin()) then raise exception 'Church administrator access required'; end if;
 if p_role not in ('member','jumuia_leader','zone_leader','family_head') then raise exception 'Invalid community role'; end if;
 if not exists(select 1 from public.jumuia_communities j join public.church_zones z on z.id=j.zone_id where j.id=p_jumuia_id and j.status='verified' and z.status='verified') then raise exception 'Select a verified Jumuia and zone'; end if;
 if p_family_id is not null and not exists(select 1 from public.church_families f where f.id=p_family_id and f.jumuia_id=p_jumuia_id and f.status='active') then raise exception 'Family does not belong to this Jumuia'; end if;
 update public.member_community_assignments set status='ended',effective_until=now(),updated_at=now() where user_id=p_user_id and status in ('active','pending');
 insert into public.member_community_assignments(user_id,jumuia_id,family_id,membership_role,status,assigned_by,effective_from)
 values(p_user_id,p_jumuia_id,p_family_id,p_role,'active',(select auth.uid()),now()) returning id into new_id;
 return new_id;
end; $function$;
revoke all on function public.admin_assign_community_member(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.admin_assign_community_member(uuid,uuid,uuid,text) to authenticated;