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
 other_org uuid:='29000000-0000-4000-8000-000000000010';
 administrator uuid:='29000000-0000-4000-8000-000000000011';
 support_request uuid:='29000000-0000-4000-8000-000000000012';
 support_session uuid:='29000000-0000-4000-8000-000000000013';
 other_ceo uuid:='29000000-0000-4000-8000-000000000014';
 day date:=(now() at time zone 'Africa/Addis_Ababa')::date;
 result jsonb; audit_before bigint; budget_farms uuid[]; extra_farm uuid; i integer; farm_count integer;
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
 budget_farms:=array[farm_a,farm_b];
 for i in 1..48 loop
   insert into public.farms(org_id,branch_id,name) values(org,branch,'Budget farm '||i) returning id into extra_farm;
   budget_farms:=array_append(budget_farms,extra_farm);
 end loop;
 foreach farm_count in array array[1,10,50] loop
   result:=public.ceo_farm_resource_tokens(actor,org,day,budget_farms[1:farm_count],array[flock]);
   if jsonb_array_length(result)<>farm_count
     or (select sum(jsonb_array_length(entry->'tokens'->'flocks')) from jsonb_array_elements(result) entry)<>1 then
     raise exception 'Bulk membership incomplete at % farms',farm_count;
   end if;
 end loop;
 begin
   perform public.ceo_farm_resource_tokens(manager,org,day,array[farm_a],array[flock]);
   raise exception 'Manager bypassed CEO-only batching';
 exception when insufficient_privilege then null; end;
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day-1,array[farm_a],array[flock]);
   raise exception 'Stale day accepted';
 exception when serialization_failure then null; end;
 -- Service credentials cannot substitute another authenticated actor.
 perform set_config('request.jwt.claim.sub',manager::text,true);
 begin
   perform public.ceo_farm_resource_tokens(actor,org,day,array[farm_a],array[flock]);
   raise exception 'Authenticated actor substitution accepted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','',true);
 insert into public.organizations(id,name) values(other_org,'CEO read foreign tenant');
 insert into public.profiles(id,org_id,full_name,role,is_active) values
   (administrator,other_org,'Support inspector','system_admin',true),(other_ceo,other_org,'Other CEO','ceo',true);
 begin
   perform public.ceo_farm_resource_tokens(other_ceo,org,day,array[farm_a],array[flock]);
   raise exception 'Foreign CEO gained tenant access';
 exception when insufficient_privilege then null; end;
 begin
   perform public.ceo_farm_resource_tokens(administrator,org,day,array[farm_a],array[flock]);
   raise exception 'Support inspector gained access without a session';
 exception when insufficient_privilege then null; end;
 insert into public.break_glass_requests(id,target_org_id,administrator_id,reason,ticket_reference,requested_minutes,status,decided_by,decided_at,expires_at)
 values(support_request,org,administrator,'Rollback-only CEO reader support test','CEO-3.4',60,'approved',actor,now(),now()+interval '1 hour');
 insert into public.break_glass_sessions(id,request_id,target_org_id,administrator_id,started_at,expires_at)
 values(support_session,support_request,org,administrator,now()-interval '1 minute',now()+interval '1 hour');
 result:=public.ceo_farm_resource_tokens(administrator,org,day,array[farm_a],array[flock]);
 if jsonb_array_length(result)<>1 then raise exception 'Approved support cannot inspect its target'; end if;
 begin
   perform public.ceo_farm_resource_tokens(administrator,other_org,day,'{}'::uuid[],'{}'::uuid[]);
   raise exception 'Support session escaped its target organization';
 exception when insufficient_privilege then null; end;
 update public.break_glass_sessions set expires_at=now()-interval '1 second' where id=support_session;
 begin
   perform public.ceo_farm_resource_tokens(administrator,org,day,array[farm_a],array[flock]);
   raise exception 'Expired support session accepted';
 exception when insufficient_privilege then null; end;
 update public.break_glass_sessions set expires_at=now()+interval '1 hour',revoked_at=now() where id=support_session;
 begin
   perform public.ceo_farm_resource_tokens(administrator,org,day,array[farm_a],array[flock]);
   raise exception 'Revoked support session accepted';
 exception when insufficient_privilege then null; end;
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
 update public.profiles set is_active=true where id=actor;
end $$;
set local role service_role;
do $$ begin
 if public.ceo_farm_resource_tokens('29000000-0000-4000-8000-000000000002','29000000-0000-4000-8000-000000000001',
   (now() at time zone 'Africa/Addis_Ababa')::date,'{}'::uuid[],'{}'::uuid[])<>'[]'::jsonb then raise exception 'Service empty scope is not empty'; end if;
end $$;
reset role;
rollback;
