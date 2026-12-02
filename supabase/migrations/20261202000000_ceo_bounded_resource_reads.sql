-- Read-only batching; does not change the CEO activation/pilot guard.
create function public.ceo_farm_resource_tokens(p_actor uuid,p_org uuid,p_day date,p_farms uuid[],p_flocks uuid[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare farm uuid; flock_ids uuid[]; result jsonb:='[]';
begin
 if not public.actor_has_operational_scope(p_actor,p_org,null,null)
   or (auth.uid() is not null and auth.uid()<>p_actor) then
   raise exception 'CEO_READ_DENIED' using errcode='42501';
 end if;
 if p_day is distinct from (now() at time zone 'Africa/Addis_Ababa')::date then
   raise exception 'OPERATING_DAY_CHANGED' using errcode='40001';
 end if;
 if p_farms is null or p_flocks is null or cardinality(p_farms)>1000 or cardinality(p_flocks)>2000
   or cardinality(p_farms)<>(select count(distinct id) from unnest(p_farms) id)
   or cardinality(p_flocks)<>(select count(distinct id) from unnest(p_flocks) id)
   or cardinality(p_farms)<>(select count(*) from public.farms where org_id=p_org and id=any(p_farms))
   or cardinality(p_flocks)<>(select count(*) from public.flocks f where f.org_id=p_org and f.id=any(p_flocks)
     and f.farm_id=any(p_farms) and public.flock_operates_on(f,p_day)) then
   raise exception 'CEO_SCOPE_CHANGED' using errcode='40001';
 end if;
 for farm in select unnest(p_farms) order by 1 loop
   select coalesce(array_agg(id order by id),'{}'::uuid[]) into flock_ids
     from public.flocks where org_id=p_org and farm_id=farm and id=any(p_flocks);
   result:=result||jsonb_build_array(jsonb_build_object('farm_id',farm,
     'tokens',public.today_farm_resource_tokens(p_actor,farm,p_day,flock_ids,'{}'::uuid[])));
 end loop;
 return result;
end $$;
revoke all on function public.ceo_farm_resource_tokens(uuid,uuid,date,uuid[],uuid[]) from public,anon,authenticated;
grant execute on function public.ceo_farm_resource_tokens(uuid,uuid,date,uuid[],uuid[]) to service_role;
notify pgrst,'reload schema';
