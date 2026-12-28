-- Preserve the community assignment on active memberships and make group history append-only.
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
create or replace function private.protect_group_membership_history()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if tg_op='DELETE' then raise exception 'Group membership history cannot be deleted.';end if;
 if new.user_id is distinct from old.user_id or new.group_slug is distinct from old.group_slug or new.requested_at is distinct from old.requested_at then
  raise exception 'Member identity, group identity and request timestamp are immutable. Use an official transfer record.';
 end if;
 return new;
end;$function$;
revoke all on function private.protect_group_membership_history() from public,anon,authenticated;
drop trigger if exists protect_group_membership_history on public.group_memberships;
create trigger protect_group_membership_history before update or delete on public.group_memberships for each row execute function private.protect_group_membership_history();
drop trigger if exists church_group_membership_audit_immutable on public.church_group_membership_audit;
create trigger church_group_membership_audit_immutable before update or delete on public.church_group_membership_audit for each row execute function private.prevent_church_financial_mutation();
