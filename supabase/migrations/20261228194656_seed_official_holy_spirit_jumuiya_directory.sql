-- Seed the four official parish zones and fourteen Small Christian Communities.
-- Correct the existing community audit trigger so its action values match the audit constraint.
create or replace function private.audit_church_community_change()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare et text; eid uuid; before_row jsonb; after_row jsonb; action_name text;
begin
 et:=case tg_table_name when 'church_zones' then 'zone' when 'jumuia_communities' then 'jumuia' when 'church_families' then 'family' else 'member_assignment' end;
 if tg_op='DELETE' then before_row:=to_jsonb(old);eid:=(old).id;action_name:='deleted';
 elsif tg_op='INSERT' then after_row:=to_jsonb(new);eid:=(new).id;action_name:='created';
 else after_row:=to_jsonb(new);before_row:=to_jsonb(old);eid:=(new).id;action_name:='updated';end if;
 insert into public.church_community_audit(entity_type,entity_id,action,actor_id,before_data,after_data)
 values(et,eid,action_name,(select auth.uid()),before_row,after_row);
 if tg_op='DELETE' then return old;else return new;end if;
end;$function$;
revoke all on function private.audit_church_community_change() from public,anon,authenticated;

insert into public.church_zones(name,code,status,verified_at,notes)
values
 ('Mount Olive','MOUNT-OLIVE','verified',now(),'Official parish zone supplied for the Holy Spirit Catholic Church Jumuiya directory.'),
 ('Mount Tabor','MOUNT-TABOR','verified',now(),'Official parish zone supplied for the Holy Spirit Catholic Church Jumuiya directory.'),
 ('Mount Nebo','MOUNT-NEBO','verified',now(),'Official parish zone supplied for the Holy Spirit Catholic Church Jumuiya directory.'),
 ('Mount Moriah','MOUNT-MORIAH','verified',now(),'Official parish zone supplied for the Holy Spirit Catholic Church Jumuiya directory.')
on conflict(code) do update set name=excluded.name,status='verified',verified_at=coalesce(public.church_zones.verified_at,now()),updated_at=now();

insert into public.jumuia_communities(zone_id,name,code,status,verified_at,notes)
select z.id,v.name,v.code,'verified',now(),'Official parish Small Christian Community supplied for the Holy Spirit Catholic Church Jumuiya directory.'
from (values
 ('MOUNT-OLIVE','St Anthony','MO-ANTHONY'),
 ('MOUNT-OLIVE','St Rita','MO-RITA'),
 ('MOUNT-OLIVE','St Agatha','MO-AGATHA'),
 ('MOUNT-OLIVE','St Dominic Savio','MO-DOMINIC-SAVIO'),
 ('MOUNT-TABOR','St Teresia of Avilla','MT-TERESIA-AVILLA'),
 ('MOUNT-TABOR','St Don Bosco','MT-DON-BOSCO'),
 ('MOUNT-TABOR','Charles Lwanga','MT-CHARLES-LWANGA'),
 ('MOUNT-TABOR','St Joseph Mukasa','MT-JOSEPH-MUKASA'),
 ('MOUNT-NEBO','St Fransisco','MN-FRANSISCO'),
 ('MOUNT-NEBO','St Lucia','MN-LUCIA'),
 ('MOUNT-NEBO','St Jacinta','MN-JACINTA'),
 ('MOUNT-MORIAH','St James','MM-JAMES'),
 ('MOUNT-MORIAH','St Camillus','MM-CAMILLUS'),
 ('MOUNT-MORIAH','Archangel Raphael','MM-ARCHANGEL-RAPHAEL')
) as v(zone_code,name,code)
join public.church_zones z on z.code=v.zone_code
on conflict(code) do update set zone_id=excluded.zone_id,name=excluded.name,status='verified',verified_at=coalesce(public.jumuia_communities.verified_at,now()),updated_at=now();
