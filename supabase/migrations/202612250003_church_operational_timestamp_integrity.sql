-- Keep operational records timestamped and protect trigger-only audit functions.
alter table public.church_groups add column if not exists created_at timestamptz not null default now(), add column if not exists updated_at timestamptz not null default now();
alter table public.group_memberships add column if not exists updated_at timestamptz not null default now();
alter table public.giving_intents add column if not exists updated_at timestamptz not null default now();
alter table public.staff_roles add column if not exists updated_at timestamptz not null default now();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists church_groups_updated_at on public.church_groups;
create trigger church_groups_updated_at before update on public.church_groups for each row execute function public.set_updated_at();
drop trigger if exists group_memberships_updated_at on public.group_memberships;
create trigger group_memberships_updated_at before update on public.group_memberships for each row execute function public.set_updated_at();
drop trigger if exists giving_intents_updated_at on public.giving_intents;
create trigger giving_intents_updated_at before update on public.giving_intents for each row execute function public.set_updated_at();
drop trigger if exists staff_roles_updated_at on public.staff_roles;
create trigger staff_roles_updated_at before update on public.staff_roles for each row execute function public.set_updated_at();

revoke all on function public.audit_church_content_change() from public, anon, authenticated;
revoke all on function public.set_church_content_timestamps() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
