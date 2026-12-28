-- Server-authoritative snapshots: ignore any member-supplied Jumuia or identity fields.
create or replace function private.stamp_giving_intent_identity()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare p public.profiles%rowtype; a record;
begin
 select * into p from public.profiles where user_id=new.user_id;
 new.full_name_snapshot:=coalesce(p.display_name,'Church member');
 new.login_id_snapshot:=coalesce(p.login_id,'HSC-UNKNOWN');
 new.jumuia_id:=null;new.jumuia_name_snapshot:=null;new.zone_id:=null;new.zone_name_snapshot:=null;new.family_id:=null;new.family_name_snapshot:=null;
 select m.jumuia_id,j.name,z.id as zone_id,z.name as zone_name,m.family_id,f.family_name
 into a
 from public.member_community_assignments m
 join public.jumuia_communities j on j.id=m.jumuia_id and j.status='verified'
 join public.church_zones z on z.id=j.zone_id and z.status='verified'
 left join public.church_families f on f.id=m.family_id and f.jumuia_id=j.id and f.status='active'
 where m.user_id=new.user_id and m.status='active'
 order by m.effective_from desc limit 1;
 if found then
  new.jumuia_id:=a.jumuia_id;new.jumuia_name_snapshot:=a.name;new.zone_id:=a.zone_id;new.zone_name_snapshot:=a.zone_name;
  new.family_id:=a.family_id;new.family_name_snapshot:=a.family_name;
 end if;
 return new;
end; $function$;
revoke all on function private.stamp_giving_intent_identity() from public,anon,authenticated;
drop trigger if exists stamp_giving_intent_identity_before_insert on public.giving_intents;
create trigger stamp_giving_intent_identity_before_insert before insert on public.giving_intents
for each row execute function private.stamp_giving_intent_identity();

-- The immutable financial ledger uses only server-created M-Pesa transaction snapshots.
create or replace function private.write_confirmed_church_gift()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare gi public.giving_intents%rowtype;
begin
 if new.purpose<>'giving' or new.status<>'confirmed' or (tg_op='UPDATE' and old.status='confirmed') then return new; end if;
 if new.giving_intent_id is null or new.mpesa_receipt is null or new.verified_at is null then return new; end if;
 select * into gi from public.giving_intents where id=new.giving_intent_id for update;
 if not found then return new; end if;
 insert into public.church_financial_ledger(transaction_id,giving_intent_id,user_id,full_name_snapshot,login_id_snapshot,giving_category,amount_kes,phone_snapshot,mpesa_receipt,jumuia_id,jumuia_name_snapshot,zone_id,zone_name_snapshot,family_id,family_name_snapshot,confirmed_at)
 values(new.id,gi.id,new.user_id,coalesce(new.full_name_snapshot,'Church member'),coalesce(new.login_id_snapshot,'HSC-UNKNOWN'),gi.giving_category,new.amount_kes,new.phone,new.mpesa_receipt,new.jumuia_id,new.jumuia_name_snapshot,new.zone_id,new.zone_name_snapshot,new.family_id,new.family_name_snapshot,new.verified_at)
 on conflict(transaction_id) do nothing;
 return new;
end; $function$;
revoke all on function private.write_confirmed_church_gift() from public,anon,authenticated;