-- Keep the root registry private and remove the exposed SECURITY DEFINER RPC.
alter table private.church_super_admins disable row level security;
drop function if exists public.is_church_super_admin();
