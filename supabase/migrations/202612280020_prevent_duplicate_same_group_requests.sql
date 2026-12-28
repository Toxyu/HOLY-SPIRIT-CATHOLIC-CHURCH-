create or replace function private.stamp_group_membership_community()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare a public.member_community_assignments%rowtype; z uuid;
begin
 if tg_op='UPDATE' and old.status='active' and new.status='active' then
  if new.user_id is distinct from old.user_id or new.group_slug is distinct from old.group_slug
   or new.community_assignment_id is distinct from old.community_assignment_id
   or new.jumuia_id is distinct from old.jumuia_id or new.zone_id is distinct from old.zone_id then
   raise exception 'An active group membership cannot be reassigned directly; use the official transfer workflow.';
  end if;
  return new;
 end if;
 if new.status in ('pending','active') then
  if new.status='pending' and exists(select 1 from public.group_memberships g where g.user_id=new.user_id and g.group_slug=new.group_slug and g.status='active') then
   raise exception 'You already belong to this group.';
  end if;
  select * into a from public.member_community_assignments where user_id=new.user_id and status='active' order by effective_from desc limit 1;
  if not found then raise exception 'An approved Jumuia and zone assignment is required before joining a church group.'; end if;
  select zone_id into z from public.jumuia_communities where id=a.jumuia_id and status='verified';
  if z is null or not exists(select 1 from public.church_zones where id=z and status='verified') then raise exception 'Your Jumuia or zone is not verified.'; end if;
  if new.community_assignment_id is not null and new.community_assignment_id<>a.id then raise exception 'Group membership must match the active Jumuia assignment.'; end if;
  new.community_assignment_id:=a.id;new.jumuia_id:=a.jumuia_id;new.zone_id:=z;
 end if;
 if new.status='ended' then new.ended_at:=coalesce(new.ended_at,now());new.effective_until:=coalesce(new.effective_until,now());end if;
 return new;
end;$function$;
