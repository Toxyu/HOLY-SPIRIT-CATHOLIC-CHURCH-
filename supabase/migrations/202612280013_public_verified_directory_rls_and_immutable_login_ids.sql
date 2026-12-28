drop policy if exists zones_public_verified_read on public.church_zones;
create policy zones_anon_verified_read on public.church_zones for select to anon using(status='verified');
create policy zones_authenticated_verified_or_admin_read on public.church_zones for select to authenticated using(status='verified' or (select private.is_church_admin()));
drop policy if exists jumuia_public_verified_read on public.jumuia_communities;
create policy jumuia_anon_verified_read on public.jumuia_communities for select to anon using(status='verified' and exists(select 1 from public.church_zones z where z.id=zone_id and z.status='verified'));
create policy jumuia_authenticated_verified_or_admin_read on public.jumuia_communities for select to authenticated using((status='verified' and exists(select 1 from public.church_zones z where z.id=zone_id and z.status='verified')) or (select private.is_church_admin()));
create index if not exists church_community_audit_actor_idx on public.church_community_audit(actor_id);
create index if not exists church_financial_adjustments_created_by_idx on public.church_financial_adjustments(created_by);
create index if not exists church_financial_adjustments_transaction_idx on public.church_financial_adjustments(transaction_id);
create or replace function private.prevent_login_id_change()
returns trigger language plpgsql set search_path=''
as $function$ begin
 if new.login_id is distinct from old.login_id then raise exception 'Member login IDs are permanent and cannot be edited.'; end if;
 return new;
end; $function$;
revoke all on function private.prevent_login_id_change() from public,anon,authenticated;
drop trigger if exists profiles_login_id_immutable on public.profiles;
create trigger profiles_login_id_immutable before update of login_id on public.profiles for each row execute function private.prevent_login_id_change();