update public.group_memberships
set status='suspended',ended_at=coalesce(ended_at,now()),effective_until=coalesce(effective_until,now()),
 ended_reason=coalesce(ended_reason,'Legacy membership held until verified Jumuia and zone assignment')
where status in ('active','pending') and (community_assignment_id is null or jumuia_id is null or zone_id is null);

update public.group_memberships
set effective_until=coalesce(effective_until,ended_at,now())
where status='suspended' and effective_until is null;

insert into public.church_group_membership_audit(membership_id,user_id,action,actor_id,before_data,after_data)
select gm.id,gm.user_id,'updated',null,
 jsonb_set(to_jsonb(gm),'{status}','"pending"'::jsonb),
 to_jsonb(gm)
from public.group_memberships gm
where gm.ended_reason like 'Legacy duplicate pending request retained%'
and not exists(
 select 1 from public.church_group_membership_audit a
 where a.membership_id=gm.id and a.after_data->>'ended_reason'=gm.ended_reason
);
