\set ON_ERROR_STOP on
begin;
do $$
declare
 org uuid:='29000000-0000-4000-8000-000000000001';
 actor uuid:='29000000-0000-4000-8000-000000000002';
 manager uuid:='29000000-0000-4000-8000-000000000003';
 branch uuid:='29000000-0000-4000-8000-000000000004';
 farm_a uuid:='29000000-0000-4000-8000-000000000005';
 farm_b uuid:='29000000-0000-4000-8000-000000000006';
 house uuid:='29000000-0000-4000-8000-000000000007';
 batch uuid:='29000000-0000-4000-8000-000000000008';
 flock uuid:='29000000-0000-4000-8000-000000000009';
 day date:=(now() at time zone 'Africa/Addis_Ababa')::date;
 result jsonb; audit_before bigint;
begin
 insert into public.organizations(id,name) values(org,'CEO batch read test');
 insert into public.profiles(id,org_id,full_name,role,is_active) values(actor,org,'CEO','ceo',true),(manager,org,'Manager','farm_manager',true);
 insert into public.branches(id,org_id,name) values(branch,org,'Branch');
 insert into public.farms(id,org_id,branch_id,name) values(farm_a,org,branch,'Farm A'),(farm_b,org,branch,'Farm B');
 insert into public.houses(id,org_id,branch_id,farm_id,name,house_type) values(house,org,branch,farm_a,'House','layer');
 insert into public.batches(id,org_id,branch_id,farm_id,house_id,batch_code,source,placement_date,age_at_placement_days,total_count,status)
 values(batch,org,branch,farm_a,house,'CEO-READ-TEST','external_purchase',day,0,100,'active');
 insert into public.flocks(id,org_id,farm_id,house_id,batch_id,flock_code,flock_type,source,placement_date,initial_count,current_count,age_at_placement_days,status)
 values(flock,org,farm_a,house,batch,'CEO-READ-FLOCK','layer','external_purchase',day,100,100,0,'active');
 select count(*) into audit_before from public.governance_audit_events where org_id=org;
 result:=public.ceo_farm_resource_tokens(actor,org,day,array[farm_a,farm_b],array[flock]);
 if jsonb_array_length(result)<>2 or jsonb_array_length(result->0->'tokens'->'flocks')<>1
   or jsonb_array_length(result->1->'tokens'->'flocks')<>0 then raise exception 'Bulk read lost farm/flock identity'; end if;
 if (select count(*) from public.governance_audit_events where org_id=org)<>audit_before
   or exists(select 1 from public.farm_operating_days where org_id=org) then raise exception 'Read mutated business state'; end if;
 begin
   perform public.ceo_farm_resource_tokens(manager,org,day,array[farm_a],array[flock]);
   raise exception 'Manager bypassed CEO-only batching';
 exception when insufficient_privilege then null; end;
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day-1,array[farm_a],array[flock]);
   raise exception 'Stale day accepted';
 exception when serialization_failure then null; end;
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day,array[farm_a,farm_a],array[flock]);
   raise exception 'Duplicate farm accepted';
 exception when serialization_failure then null; end;
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day,array[farm_b],array[flock]);
   raise exception 'Contradictory flock farm accepted';
 exception when serialization_failure then null; end;
 update public.profiles set is_active=false where id=actor;
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day,array[farm_a],array[flock]);
   raise exception 'Revoked actor accepted';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.organizations where id=org and (simplified_ceo_workspace_enabled or today_pilot_accepted_at is not null)) then
   raise exception 'Batch read changed the pilot gate'; end if;
 if has_function_privilege('authenticated','public.ceo_farm_resource_tokens(uuid,uuid,date,uuid[],uuid[])','EXECUTE')
   or has_function_privilege('anon','public.ceo_farm_resource_tokens(uuid,uuid,date,uuid[],uuid[])','EXECUTE') then raise exception 'Browser role can call bulk RPC'; end if;
 if not has_function_privilege('service_role','public.ceo_farm_resource_tokens(uuid,uuid,date,uuid[],uuid[])','EXECUTE') then raise exception 'Service role cannot call bulk RPC'; end if;
end $$;
rollback;
