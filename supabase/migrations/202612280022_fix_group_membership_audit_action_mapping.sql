create or replace function private.audit_group_membership_change()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare uid uuid;mid uuid;b jsonb;a jsonb;action_name text;
begin
 if tg_op='DELETE' then uid:=old.user_id;mid:=old.id;b:=to_jsonb(old);action_name:='deleted';
 elsif tg_op='INSERT' then uid:=new.user_id;mid:=new.id;a:=to_jsonb(new);action_name:='created';
 else uid:=new.user_id;mid:=new.id;a:=to_jsonb(new);b:=to_jsonb(old);action_name:='updated';end if;
 insert into public.church_group_membership_audit(membership_id,user_id,action,actor_id,before_data,after_data)
 values(mid,uid,action_name,(select auth.uid()),b,a);
 if tg_op='DELETE' then return old;else return new;end if;
end;$function$;
revoke all on function private.audit_group_membership_change() from public,anon,authenticated;
