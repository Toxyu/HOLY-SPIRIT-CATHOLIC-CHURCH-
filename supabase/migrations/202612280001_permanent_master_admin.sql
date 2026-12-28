-- Permanent root administrator for Holy Spirit Catholic Church.
-- The identity is anchored to the Supabase auth user UUID, not editable profile metadata.

create schema if not exists private;

create table if not exists private.church_super_admins (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  email text not null,
  created_at timestamptz not null default now()
);

alter table private.church_super_admins enable row level security;
revoke all on private.church_super_admins from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from private.church_super_admins
    where singleton = true and user_id <> '981ec737-0851-48fa-89c6-f26a9792af1f'::uuid
  ) then
    raise exception 'A different permanent Master Administrator is already configured.';
  end if;
  insert into private.church_super_admins(singleton,user_id,email)
  values(true,'981ec737-0851-48fa-89c6-f26a9792af1f'::uuid,'maina7390@gmail.com')
  on conflict(singleton) do nothing;
end $$;

create or replace function private.is_church_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from private.church_super_admins
    where user_id = (select auth.uid())
  );
$function$;

create or replace function public.is_church_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from private.church_super_admins
    where user_id = (select auth.uid())
  );
$function$;
revoke all on function public.is_church_super_admin() from public, anon;
grant execute on function public.is_church_super_admin() to authenticated;

create or replace function private.is_church_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_church_super_admin() or exists (
    select 1 from public.staff_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$function$;

create or replace function private.can_manage_staff_roles()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_church_super_admin();
$function$;
revoke all on function private.is_church_super_admin() from public;
revoke all on function private.can_manage_staff_roles() from public;
grant execute on function private.is_church_super_admin() to authenticated;
grant execute on function private.can_manage_staff_roles() to authenticated;

create or replace function private.prevent_master_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  root_user_id uuid;
begin
  select user_id into root_user_id
  from private.church_super_admins
  where singleton = true;

  if tg_table_schema = 'private' and tg_table_name = 'church_super_admins' then
    raise exception 'The permanent Master Administrator identity cannot be changed or removed.';
  end if;

  if tg_table_schema = 'public' and tg_table_name = 'staff_roles'
     and old.user_id = root_user_id then
    if tg_op = 'DELETE' then
      raise exception 'The permanent Master Administrator role cannot be removed.';
    end if;
    if new.user_id <> root_user_id or new.role <> 'admin' then
      raise exception 'The permanent Master Administrator role cannot be changed.';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

drop trigger if exists protect_church_super_admin_identity on private.church_super_admins;
create trigger protect_church_super_admin_identity
before update or delete on private.church_super_admins
for each row execute function private.prevent_master_admin_removal();

drop trigger if exists protect_church_super_admin_staff_role on public.staff_roles;
create trigger protect_church_super_admin_staff_role
before update or delete on public.staff_roles
for each row execute function private.prevent_master_admin_removal();

drop policy if exists staff_roles_admin_manage on public.staff_roles;
create policy staff_roles_super_admin_manage
on public.staff_roles
for all to authenticated
using (private.can_manage_staff_roles())
with check (private.can_manage_staff_roles());
