-- Add Pontifical Missionary Childhood and correct group identities.
alter table public.church_groups drop constraint if exists church_groups_slug_check;
alter table public.church_groups add constraint church_groups_slug_check check (slug = any (array['cwa','cma','mym','ysc','pmc','youth']::text[]));
insert into public.church_groups (slug,name,full_name,description,is_active) values ('pmc','PMC','Pontifical Missionary Childhood','Children growing in faith, prayer, solidarity and missionary service.',true) on conflict (slug) do update set name=excluded.name,full_name=excluded.full_name,description=excluded.description,is_active=true,updated_at=now();
update public.church_groups set full_name='Missionary Youth Movement',description='Missionary formation, faith, service and outreach.',updated_at=now() where slug='mym';
update public.church_groups set full_name='Youth Serving Christ',description='Youth discipleship, service, prayer and Christian witness.',updated_at=now() where slug='ysc';
