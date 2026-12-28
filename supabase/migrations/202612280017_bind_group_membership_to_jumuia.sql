-- End an active group affiliation when an administrator changes a member's Jumuia.
-- A fresh group request must be approved against the member's new community assignment.
create or replace function public.admin_assign_community_member(p_user_id uuid,p_jumuia_id uuid,p_family_id uuid default null,p_role text default 'member')
returns uuid language plpgsql security invoker set search_path=''
as $function$
declare new_id uuid; previous_jumuia uuid;
begin
 if not (select private.is_church_admin()) then raise exception 'Church administrator access required'; end if;
 if p_role not in ('member','jumuia_leader','zone_leader','family_head') then raise exception 'Invalid community role'; end if;
 if not exists(select 1 from public.jumuia_communities j join public.church_zones z on z.id=j.zone_id where j.id=p_jumuia_id and j.status='verified' and z.status='verified') then raise exception 'Select a verified Jumuia and zone'; end if;
 if p_family_id is not null and not exists(select 1 from public.church_families f where f.id=p_family_id and f.jumuia_id=p_jumuia_id and f.status='active') then raise exception 'Family does not belong to this Jumuia'; end if;
 select jumuia_id into previous_jumuia from public.member_community_assignments where user_id=p_user_id and status='active' order by effective_from desc limit 1;
 if previous_jumuia is distinct from p_jumuia_id then
  update public.group_memberships set status='ended',effective_until=now(),ended_at=now(),ended_reason='Member Jumuia/zone reassignment; new group membership approval required' where user_id=p_user_id and status='active';
 end if;
 update public.member_community_assignments set status='ended',effective_until=now(),updated_at=now() where user_id=p_user_id and status in ('active','pending');
 insert into public.member_community_assignments(user_id,jumuia_id,family_id,membership_role,status,assigned_by,effective_from)
 values(p_user_id,p_jumuia_id,p_family_id,p_role,'active',(select auth.uid()),now()) returning id into new_id;
 return new_id;
end; $function$;
revoke all on function public.admin_assign_community_member(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.admin_assign_community_member(uuid,uuid,uuid,text) to authenticated;
