import "server-only";

export type ExecutiveDashboardAlert = {severity:string;title:string;context:string;route:string;copy: {kind:"stock";item:string|null;warehouse:string|null;quantity:number|null;unit:string|null}|{kind:"production"|"mortality";flock:string;actual:number;target:number;from:string;to:string;evidence:number;expected:number}};
/* eslint-disable @typescript-eslint/no-explicit-any */
import {governanceAdmin, type AccessContext} from "./access-context";
import {calculateProduction, executiveCosts, previousPeriod, round, summarizeSales, type ExecutiveDailyRow} from "./executive-dashboard";
import {parsePerformanceInput, PerformanceError} from "./farm-performance";
import {expectedRecordsForPeriod, type AnalyticsFlock} from "./operational-analytics";
import {selectEvidenceScope, type EvidenceRow} from "./report-evidence";
import {projectLocationFlocks, reportRowInLocations, selectReportLocations, type ReportLocation} from "./report-locations";
import {readReportQuery} from "./report-pagination";
import {reportOperatingDate, reportTimestampBounds} from "./report-safety";
import {projectEggSales} from "./egg-sale-sources";
import type {DailySalesRecord} from "./sales";
import {deriveTodayWorkspace, type TodayWorkspaceData} from "./today-workspace/workspace";
import {selectPerformanceWarehouses, type PerformanceWarehouse} from "./farm-performance-adapters";
import {actionReadFilter} from "./alert-pagination";

const db=governanceAdmin as any;
type Row=EvidenceRow;
const n=(value:unknown)=>value==null ? null : Number(value);
const all=async<T=Row>(query:()=>any):Promise<T[]> => (await readReportQuery<T>(query)).data;
const count=async(query:any):Promise<number>=>{const result=await query;if(result.error||typeof result.count!=="number")throw new Error("CEO_COUNT_FAILED");return result.count;};
const performanceWarnings=async(orgId:string,today:string):Promise<Row[]>=>{
  const {data,error}=await db.rpc("operational_performance_warnings",{p_org_id:orgId,p_today:today});
  if(error||!Array.isArray(data))throw new Error("CEO_PERFORMANCE_FAILED");
  return data;
};
const rank=(status:string)=>({critical:0,watch:1,data_gap:2,setup_needed:3,no_active_flock:4,on_track:5}[status]??6);

export async function loadCeoDashboard(ctx:AccessContext, params:URLSearchParams, now=new Date()) {
  const today=reportOperatingDate(now.toISOString())!;
  const query=new URLSearchParams(params);
  if(!query.has("date_from"))query.set("date_from",`${query.get("date_to")??today}`.slice(0,7)+"-01");
  const input=parsePerformanceInput(query,now), previous=previousPeriod(input.dateFrom,input.dateTo);
  const bounds={start:reportTimestampBounds(previous.dateFrom,previous.dateTo).start,end:reportTimestampBounds(input.dateFrom,input.dateTo).end}, dayBounds=reportTimestampBounds(today,today);
  const table=(name:string,columns="*")=>db.from(name).select(columns).eq("org_id",ctx.orgId);
  // Small tenant metadata is needed to reject contradictory targets before any
  // ledger read, including a flock's verified historical location.
  const [branches,farms,houses,batches,flocks,locations,clearances,cycleClosures]=await Promise.all([
    all(()=>table("branches","id,org_id,name").order("id")),
    all(()=>table("farms","id,org_id,name,branch_id,capacity_birds").order("id")),
    all(()=>table("houses","id,org_id,name,farm_id,branch_id,capacity").order("id")),
    all(()=>table("batches","id,org_id,batch_code,farm_id,house_id,branch_id,total_count,source,placement_date,age_at_placement_days,status").order("id")),
    all(()=>table("flocks","id,org_id,flock_code,flock_type,farm_id,house_id,batch_id,placement_date,completed_at,age_at_placement_days,initial_count,current_count,status,breed_id").order("id")),
    all<ReportLocation>(()=>db.rpc("report_flock_locations",{p_org:ctx.orgId}).order("flock_id").order("from_at").order("house_id")),
    all(()=>table("effective_cycle_clearances","flock_id,closure_id").order("flock_id")),
    all(()=>table("batch_cycle_closures","id,completed_at").order("id")),
  ]);
  const selectedLocations=selectReportLocations(locations,flocks,farms,input);
  const permittedLocations=selectReportLocations(locations.filter(row=>row.verified),flocks,farms,{});
  const scope=selectEvidenceScope(ctx.orgId,false,farms,projectLocationFlocks(flocks,permittedLocations),input,{houses,batches,branches});
  const farmIds=scope.farmIds, flockIds=scope.flockIds;
  const farmMap=new Map(farms.map(row=>[row.id,row])), branchMap=new Map(branches.map(row=>[row.id,row])), houseMap=new Map(houses.map(row=>[row.id,row]));
  const completion=new Map(clearances.map(row=>[row.flock_id,reportOperatingDate(String(cycleClosures.find(closure=>closure.id===row.closure_id)?.completed_at))]));
  const scopedFlocks=flocks.filter(row=>flockIds.includes(String(row.id)));
  const analyticsFlocks:AnalyticsFlock[]=scopedFlocks.map(row=>({id:String(row.id),code:String(row.flock_code),type:row.flock_type as AnalyticsFlock["type"],farmId:String(row.farm_id),farmName:"",houseId:String(row.house_id),houseName:"",placementDate:String(row.placement_date),completionDate:completion.get(row.id)??null,scopePeriods:selectedLocations.filter(location=>location.flock_id===row.id).map(location=>({from:location.from_date,to:location.to_date})),ageAtPlacementDays:n(row.age_at_placement_days),currentBirds:Number(row.current_count??0),breedId:row.breed_id?String(row.breed_id):null}));
  const layerIds=new Set(scopedFlocks.filter(row=>["layer","parent_stock"].includes(String(row.flock_type))).map(row=>String(row.id)));
  const scoped=(q:any)=>{
    for(const [key,column] of [["branchId","branch_id"],["farmId","farm_id"],["houseId","house_id"],["flockId","flock_id"],["batchId","batch_id"]] as const)if(input[key])q=q.eq(column,input[key]);
    return q;
  };
  const columns="id,record_date,flock_id,opening_birds,closing_birds,deaths,culls,transfers_in,transfers_out,other_removals,total_eggs,normal_eggs,broken_eggs,dirty_eggs,feed_intake_grams,feed_leftover_grams,average_egg_weight_g,water_consumed_liters,updated_at";
  const previousDay=new Date(Date.parse(today+"T00:00:00Z")-86400000).toISOString().slice(0,10);
  const saleQuery=()=>{
    let q=table("daily_sales_records").is("voided_at",null);
    if(input.branchId||input.farmId||input.houseId||input.flockId||input.batchId)q=q.in("farm_id",farmIds);
    for(const [key,column] of [["houseId","house_id"],["flockId","flock_id"],["batchId","batch_id"]] as const)if(input[key])q=q.or(`${column}.eq.${input[key]},egg_sources.cs.${JSON.stringify([{[column]:input[key]}])}`);
    return q;
  };
  const staleBefore=new Date(now.getTime()-7*86400000).toISOString();
  const [daily,sales,stock,costs,warehouses,items,lowBalances,closures,health,mortality,supplies,attestations,starts,operatingDays,scheduled,warnings,totalLeads,wonLeads,staleLeads,orders,targets]=await Promise.all([
    flockIds.length?all(()=>table("daily_farm_records",columns).in("flock_id",flockIds).is("voided_at",null).or(`and(record_date.gte.${previous.dateFrom},record_date.lte.${input.dateTo}),and(record_date.gte.${previousDay},record_date.lte.${today})`).order("record_date").order("id")):[],
    // Egg sales are allocated to named sources before location filtering.
    farmIds.length?all<DailySalesRecord>(()=>saleQuery().gte("sale_date",previous.dateFrom).lte("sale_date",input.dateTo).order("sale_date").order("id")):[],
    all(()=>scoped(table("stock_ledger","id,item_id,warehouse_id,quantity,transaction_type,unit_cost,transaction_date,branch_id,farm_id,house_id,flock_id,batch_id")).gte("transaction_date",bounds.start).lt("transaction_date",bounds.end).in("transaction_type",["issue","return"]).order("transaction_date").order("id")),
    all(()=>scoped(table("cost_entries","id,amount,entry_date,category,branch_id,farm_id,house_id,flock_id,batch_id")).gte("entry_date",previous.dateFrom).lte("entry_date",input.dateTo).order("entry_date").order("id")),
    all(()=>table("warehouses","id,name,farm_id,branch_id,status").eq("status","active").order("id")),
    all(()=>table("inventory_items","id,name,category,unit,reorder_level").order("id")),
    all(()=>db.rpc("operational_low_stock_balances",{p_org_id:ctx.orgId}).order("warehouse_id").order("item_id")),
    flockIds.length?all(()=>table("feed_day_closures").in("flock_id",flockIds).eq("record_date",today).order("id")):[],
    flockIds.length?all(()=>table("health_events","id,flock_id").in("flock_id",flockIds).is("voided_at",null).eq("event_date",today).order("id")):[],
    flockIds.length?all(()=>table("mortality_events","id,flock_id").in("flock_id",flockIds).eq("record_date",today).order("id")):[],
    flockIds.length?all(()=>table("stock_ledger","id,flock_id").in("flock_id",flockIds).eq("source_kind","daily_record_usage").gte("transaction_date",dayBounds.start).lt("transaction_date",dayBounds.end).order("id")):[],
    farmIds.length?all(()=>table("daily_task_attestations").in("farm_id",farmIds).eq("work_date",today).is("superseded_at",null).order("id")):[],
    farmIds.length?all(()=>table("flock_recording_starts").in("farm_id",farmIds).eq("effective_date",today).order("id")):[],
    farmIds.length?all(()=>table("farm_operating_days").in("farm_id",farmIds).eq("operating_date",today).order("id")):[],
    farmIds.length?all(()=>table("scheduled_work_occurrences").in("farm_id",farmIds).eq("status","pending").lte("due_date",today).order("due_date").order("id")):[],
    performanceWarnings(ctx.orgId,today),
    count(db.from("leads").select("id",{count:"exact",head:true}).eq("org_id",ctx.orgId)),
    count(db.from("leads").select("id",{count:"exact",head:true}).eq("org_id",ctx.orgId).in("pipeline_stage",["delivered","closed"])),
    count(db.from("leads").select("id",{count:"exact",head:true}).eq("org_id",ctx.orgId).not("pipeline_stage","in","(closed,lost)").or(`last_activity.lte.${staleBefore},and(last_activity.is.null,created_at.lte.${staleBefore})`)),
    all(()=>table("sales_orders","id,total,balance_due,status").not("status","in","(completed,cancelled)").order("id")),
    all(()=>table("management_targets").eq("period_month",input.dateTo.slice(0,7)+"-01").order("id")),
  ]);
  const eligible=(row:Row)=>reportRowInLocations(row,selectedLocations)&&scopedFlocks.some(flock=>flock.id===row.flock_id&&String(flock.placement_date)<=String(row.record_date))&&(!completion.get(row.flock_id)||String(row.record_date)<=completion.get(row.flock_id)!);
  const rows=daily.filter(eligible) as unknown as ExecutiveDailyRow[];
  const current=rows.filter(row=>row.record_date>=input.dateFrom&&row.record_date<=input.dateTo), prior=rows.filter(row=>row.record_date>=previous.dateFrom&&row.record_date<=previous.dateTo);
  const expected=expectedRecordsForPeriod(analyticsFlocks,input.dateFrom,input.dateTo);
  const production=calculateProduction(current,layerIds,expected), priorProduction=calculateProduction(prior,layerIds,expectedRecordsForPeriod(analyticsFlocks,previous.dateFrom,previous.dateTo));
  const matches=(row:Row)=>[ ["branchId","branch_id"],["farmId","farm_id"],["houseId","house_id"],["flockId","flock_id"],["batchId","batch_id"] ].every(([key,column])=>!input[key as keyof typeof input]||row[column]===input[key as keyof typeof input]);
  const selectedSales=projectEggSales(sales).filter(row=>matches(row as unknown as Row));
  const financials=summarizeSales(selectedSales.filter(row=>row.sale_date>=input.dateFrom) as never), priorFinancials=summarizeSales(selectedSales.filter(row=>row.sale_date<=previous.dateTo) as never);
  const currentCosts=costs.filter(row=>String(row.entry_date)>=input.dateFrom);
  const stockCosts:Row[]=stock.map(row=>({...row,category:items.find(item=>item.id===row.item_id)?.category}));
  const estimatedCost=executiveCosts(stockCosts,currentCosts,input.dateFrom,input.dateTo);
  const profit=estimatedCost===null?null:round(financials.revenue-estimatedCost);
  const live=scopedFlocks.filter(row=>selectedLocations.some(location=>location.flock_id===row.id&&location.farm_id===row.farm_id&&location.house_id===row.house_id&&location.from_date<=today&&(!location.to_date||location.to_date>=today))&&String(row.placement_date)<=today&&(["active","quarantined"].includes(String(row.status))&&!row.completed_at||row.completed_at&&reportOperatingDate(String(row.completed_at))===today));
  if(farmIds.length>1000||live.length>2000)throw new PerformanceError("NARROW_SCOPE_REQUIRED",422);
  const resource=farmIds.length?await db.rpc("ceo_farm_resource_tokens",{p_actor:ctx.userId,p_org:ctx.orgId,p_day:today,p_farms:farmIds,p_flocks:live.map(row=>row.id)}):{data:[],error:null};
  if(resource.error?.code==="42501")throw new PerformanceError("REPORT_SCOPE_DENIED",403);
  if(resource.error&&resource.error.code!=="40001")throw new Error("CEO_RESOURCE_UNAVAILABLE");
  if(resource.error||!Array.isArray(resource.data)||resource.data.length!==farmIds.length)throw new Error("CEO_EVIDENCE_CHANGED");
  const workspaces=farmIds.map(farmId=>{
    const farm=farmMap.get(farmId)!, members=live.filter(row=>row.farm_id===farmId);
    const tokens=resource.data.find((entry:Row)=>entry.farm_id===farmId)?.tokens;
    if(!tokens?.operating_revision||tokens.flocks?.length!==members.length)throw new Error("CEO_EVIDENCE_CHANGED");
    const data:TodayWorkspaceData={organization:{todayWorkspaceEnabled:true},profile:{preferredLocale:"en"},farm:{id:farmId,name:String(farm.name)},operatingDay:{status:(operatingDays.find(row=>row.farm_id===farmId)?.status??"open") as "open"|"closed"|"locked",revision:tokens.operating_revision},assignedActionCount:0,
      scheduledWork:members.map(row=>({flockId:String(row.id),pending:scheduled.filter(work=>work.flock_id===row.id).length})),
      flocks:members.map(row=>{
        const record=daily.find(d=>d.flock_id===row.id&&d.record_date===today), close=closures.find(d=>d.flock_id===row.id), previousRecord=daily.find(d=>d.flock_id===row.id&&d.record_date===previousDay), start=starts.find(d=>d.flock_id===row.id);
        const token=tokens.flocks.find((t:Row)=>t.flock_id===row.id);
        if(!token?.health_fingerprint||!token.supplies_fingerprint||token.daily_record_id!==(record?.id??null)||record&&token.daily_updated_at!==record.updated_at)throw new Error("CEO_EVIDENCE_CHANGED");
        return {id:String(row.id),code:String(row.flock_code),type:String(row.flock_type),batchLabel:String(batches.find(b=>b.id===row.batch_id)?.batch_code??""),houseLabel:String(houseMap.get(row.house_id)?.name??""),placementDate:String(row.placement_date),ageAtPlacementDays:n(row.age_at_placement_days),currentCount:Number(row.current_count??0),initialCount:n(row.initial_count),previousClosingBirds:n(previousRecord?.closing_birds),previousRecordDate:previousRecord?String(previousRecord.record_date):null,recordingStart:start?{effectiveDate:String(start.effective_date),liveBirds:Number(start.live_birds)}:null,completedAt:row.completed_at?String(row.completed_at):null,
          dailyRecord:record?{id:String(record.id),openingBirds:n(record.opening_birds),closingBirds:n(record.closing_birds),deaths:n(record.deaths),culls:n(record.culls),transfersIn:n(record.transfers_in),transfersOut:n(record.transfers_out),otherRemovals:n(record.other_removals),normalEggs:n(record.normal_eggs),brokenEggs:n(record.broken_eggs),dirtyEggs:n(record.dirty_eggs),totalEggs:n(record.total_eggs),waterLiters:n(record.water_consumed_liters),revision:token.daily_revision}:null,
          feedClosed:close?.status==="closed",feedActualKg:n(close?.actual_feed_kg),feedRevision:token.feed_revision,hasHealthOrDeathActivity:health.some(d=>d.flock_id===row.id)||mortality.some(d=>d.flock_id===row.id),hasRoutineSupplyUsage:supplies.some(d=>d.flock_id===row.id),healthFingerprint:token.health_fingerprint,suppliesFingerprint:token.supplies_fingerprint,healthAttestationFingerprint:String(attestations.find(d=>d.flock_id===row.id&&d.task_code==="health_deaths")?.source_fingerprint??"")||null,suppliesAttestationFingerprint:String(attestations.find(d=>d.flock_id===row.id&&d.task_code==="routine_supplies")?.source_fingerprint??"")||null};
      })};
    return deriveTodayWorkspace(data,{farmId,workDate:today},false);
  });
  const workspaceFlocks=new Map(workspaces.flatMap(w=>w.flocks).map(row=>[row.id,row]));
  const liveComplete=(id:unknown)=>workspaceFlocks.get(String(id))?.tasks.every(task=>!task.required||!task.applicable||task.state==="complete")??false;
  const liveWarnings=warnings.filter(w=>live.some(f=>f.id===w.flock_id));
  const performanceStatus=(members:Row[])=>{
    const evidence=liveWarnings.filter(w=>members.some(f=>f.id===w.flock_id));
    return evidence.some(w=>w.state==="active"&&w.severity==="high")?"critical":evidence.some(w=>w.state==="active")?"watch":evidence.some(w=>w.state==="unavailable")?"data_gap":"on_track";
  };
  const farmPulse=farmIds.map(id=>{
    const farm=farmMap.get(id)!, members=live.filter(row=>row.farm_id===id), liveRows=rows.filter(row=>row.record_date===today&&members.some(f=>f.id===row.flock_id));
    const p=calculateProduction(liveRows,layerIds,members.length), complete=members.filter(row=>liveComplete(row.id)).length, feedClosed=members.filter(row=>closures.some(c=>c.flock_id===row.id&&c.status==="closed")).length;
    const farmHouses=houses.filter(row=>row.farm_id===id), birds=members.filter(row=>!row.completed_at).reduce((sum,row)=>sum+Number(row.current_count??0),0);
    const capacity=Number(farm.capacity_birds??0)||farmHouses.reduce((sum,row)=>sum+Number(row.capacity??0),0), active=members.filter(row=>!row.completed_at).length;
    const setup=!farmHouses.length, performance=performanceStatus(members), status=setup?"setup_needed":["critical","watch"].includes(performance)?performance:members.length&&complete<members.length?"data_gap":!active?"no_active_flock":performance;
    const nextAction=setup?"Complete farm setup":!members.length?"No active flock":["critical","watch"].includes(status)?"Review age-specific performance warnings":complete<members.length?`${members.length-complete} flock days unfinished`:performance==="data_gap"?"Review missing performance evidence or targets":"Daily work complete";
    return {id,name:String(farm.name),branchName:String(branchMap.get(farm.branch_id)?.name??""),status,liveBirds:birds,activeFlocks:active,operatingFlocks:members.length,operatingHouses:new Set(members.map(row=>row.house_id)).size,totalHouses:farmHouses.length,capacityUtilization:capacity?round(birds/capacity*100):null,recordsComplete:complete,recordsReceived:liveRows.length,recordsExpected:members.length,feedClosed,feedExpected:members.length,eggs:p.eggs,hdep:p.hdep,mortality:p.mortality,feedPerBirdGrams:p.feedPerBirdGrams,latestRecordAt:p.latestAt,nextAction,actionRoute:`/app/alerts?filter_page_farm=${id}`};
  }).sort((a,b)=>rank(a.status)-rank(b.status)||a.name.localeCompare(b.name));
  const batchPulse=batches.filter(b=>live.some(f=>f.batch_id===b.id)).map(batch=>{
    const members=live.filter(f=>f.batch_id===batch.id), p=calculateProduction(rows.filter(r=>r.record_date===today&&members.some(f=>f.id===r.flock_id)),layerIds,members.length);
    const birds=members.reduce((sum,f)=>sum+Number(f.current_count??0),0), initial=Number(batch.total_count??0), complete=members.filter(f=>liveComplete(f.id)).length;
    const performance=performanceStatus(members), status=["critical","watch"].includes(performance)?performance:complete<members.length?"data_gap":performance;
    return {id:String(batch.id),code:String(batch.batch_code),source:String(batch.source??""),status,placementDate:String(batch.placement_date),ageDays:Math.max(0,Math.floor((Date.parse(today)-Date.parse(String(batch.placement_date)))/86400000))+Number(batch.age_at_placement_days??0),farmName:String(farmMap.get(batch.farm_id)?.name??""),houseName:String(houseMap.get(batch.house_id)?.name??""),flocks:members.length,liveBirds:birds,initialBirds:initial,retentionPct:initial?round(birds/initial*100):null,recordsComplete:complete,recordsExpected:members.length,feedClosed:members.filter(f=>closures.some(c=>c.flock_id===f.id&&c.status==="closed")).length,feedExpected:members.length,primaryLabel:members.some(f=>layerIds.has(String(f.id)))?"Today's HDEP":"Feed / bird",primaryValue:members.some(f=>layerIds.has(String(f.id)))?p.hdep:p.feedPerBirdGrams,primaryUnit:members.some(f=>layerIds.has(String(f.id)))?"%":" g",mortality:p.mortality,nextAction:["critical","watch"].includes(status)?"Review age-specific performance warnings":complete<members.length?"Daily work unfinished":performance==="data_gap"?"Review missing performance evidence or targets":"Daily work complete",actionRoute:`/app/flocks?filter_batchId=${batch.id}`};
  });
  const stockFarms=input.houseId||input.flockId||input.batchId?[...new Set(selectedLocations.filter(location=>location.from_date<=input.dateTo&&(!location.to_date||location.to_date>=input.dateFrom)).map(location=>location.farm_id))]:farmIds;
  const selectedWarehouses=selectPerformanceWarehouses(warehouses as PerformanceWarehouse[],input,stockFarms,[...new Set(stockFarms.map(id=>String(farmMap.get(id)?.branch_id)))]);
  const hasScope=Boolean(input.branchId||input.farmId||input.houseId||input.flockId||input.batchId);
  const actionFilter=actionReadFilter({farms:hasScope?new Set(farmIds):null,warehouses:hasScope?new Set(selectedWarehouses.map(w=>w.id)):null});
  const actions=await all(()=>{
    let q=table("operational_action_inbox","id").in("status",["open","assigned","acknowledged","in_progress","awaiting_verification","escalated"]);
    if(actionFilter)q=q.or(actionFilter);
    return q.order("id");
  });
  const alerts: ExecutiveDashboardAlert[] = lowBalances.filter(balance=>selectedWarehouses.some(w=>w.id===balance.warehouse_id)).map(balance=>{const item=items.find(row=>row.id===balance.item_id), warehouse=warehouses.find(row=>row.id===balance.warehouse_id);return {copy:{kind:"stock" as const,item:typeof item?.name==="string"?item.name:null,warehouse:typeof warehouse?.name==="string"?warehouse.name:null,quantity:n(balance.quantity),unit:typeof item?.unit==="string"?item.unit:null},severity:"high",title:`Low stock: ${item?.name??"Item"}`,context:`${warehouse?.name??"Warehouse"}: ${balance.quantity} ${item?.unit??"units"} on hand`,route:`/app/inventory?filter_page_warehouseId=${balance.warehouse_id}`};});
  for(const warning of liveWarnings.filter(w=>w.state==="active"))alerts.push({copy:{kind:warning.kind==="production"?"production":"mortality",flock:String(warning.flock_code),actual:Number(warning.actual),target:Number(warning.target),from:String(warning.date_from),to:String(warning.date_to),evidence:Number(warning.evidence_days),expected:Number(warning.expected_days)},severity:String(warning.severity),title:`${warning.kind==="production"?"Egg production below target":"Mortality above target"}: ${warning.flock_code}`,context:`${warning.actual}% against ${warning.target}% age-specific target; ${warning.date_from} to ${warning.date_to}. Evidence: ${warning.evidence_days}/${warning.expected_days} days.`,route:`/app/flocks?flock=${warning.flock_id}&details=1`});
  const target=targets.find(row=>row.scope_id===input.farmId)||targets.find(row=>row.scope_id===input.branchId)||targets.find(row=>!row.scope_id);
  const farmRanking=farmIds.map(id=>{const revenue=selectedSales.filter(row=>row.sale_date>=input.dateFrom&&row.farm_id===id).reduce((sum,row)=>sum+Number(row.gross_amount),0), cost=executiveCosts(stockCosts.filter(row=>row.farm_id===id),currentCosts.filter(row=>row.farm_id===id),input.dateFrom,input.dateTo);return {id,label:String(farmMap.get(id)?.name),revenue:round(revenue),cost,profit:cost===null?null:round(revenue-cost),margin:cost===null||!revenue?null:round((revenue-cost)/revenue*100)};}).sort((a,b)=>(b.profit??-Infinity)-(a.profit??-Infinity));
  const activeFarmCount=farmPulse.filter(row=>row.activeFlocks>0).length, liveBirds=farmPulse.reduce((sum,row)=>sum+row.liveBirds,0), totalCapacity=farms.filter(row=>farmIds.includes(String(row.id))).reduce((sum,row)=>sum+Number(row.capacity_birds??0),0);
  return {meta:{dateFrom:input.dateFrom,dateTo:input.dateTo,previous,scope:{branch_id:input.branchId??"",farm_id:input.farmId??"",house_id:input.houseId??"",flock_id:input.flockId??"",batch_id:input.batchId??""},refreshedAt:now.toISOString(),liveAsOf:today,recordCoverage:production.recordCoveragePct,calculationCompleteness:production.completeness,latestRecordAt:production.latestAt,financialStatus:estimatedCost===null?"unavailable":"estimate",costBasis:"period_consumption_and_expenses"},
    live:{farms:farmPulse,batches:batchPulse,recordsComplete:farmPulse.reduce((sum,row)=>sum+row.recordsComplete,0),recordsExpected:live.length,feedClosed:farmPulse.reduce((sum,row)=>sum+row.feedClosed,0),feedExpected:live.length,farmsNeedingAttention:farmPulse.filter(row=>["critical","watch","data_gap","setup_needed"].includes(row.status)).length,batchesNeedingAttention:batchPulse.filter(row=>row.status!=="on_track").length},
    scorecard:{revenue:{value:financials.revenue,previous:priorFinancials.revenue,target:n(target?.revenue_target_etb),confidence:"actual"},profit:{value:profit,previous:null,target:null,confidence:profit===null?"unavailable":"estimate"},collection:{value:financials.collectionRate,previous:priorFinancials.collectionRate,target:n(target?.cash_collection_target_pct),confidence:"actual"},hdep:{value:production.hdep,previous:priorProduction.hdep,target:null,confidence:production.hdep===null?"unavailable":"actual"},mortality:{value:production.mortality,previous:priorProduction.mortality,target:null,confidence:production.mortality===null?"unavailable":"actual"},actions:{value:actions.length,previous:null,target:0,confidence:"actual"}},
    operations:{...production,liveBirds,activeFlocks:live.filter(row=>!row.completed_at).length,operatingFlocks:live.length,activeFarms:activeFarmCount,activeHouses:new Set(live.map(row=>row.house_id)).size,capacityUtilization:totalCapacity?round(liveBirds/totalCapacity*100):null,upcomingVaccinations:scheduled.filter(row=>row.kind==="vaccination"&&live.some(f=>f.id===row.flock_id&&!f.completed_at)).length},financials:{...financials,estimatedCost,profit,margin:profit===null||!financials.revenue?null:round(profit/financials.revenue*100),confidence:profit===null?"unavailable":"estimate"},commercial:{companyWide:true,totalLeads,staleLeads,conversionRate:totalLeads?round(wonLeads/totalLeads*100):null,openOrders:orders.length,pipelineValue:round(orders.reduce((sum,row)=>sum+Number(row.total??0),0))},rankings:{farms:farmRanking},alerts};
}

export function ceoReadError(error:unknown) {
  const code=error instanceof Error?error.message:"CEO_LOAD_FAILED";
  const status=error instanceof PerformanceError?error.status:typeof error==="object"&&error&&"status" in error?Number(error.status):code==="REPORT_TOO_LARGE"?422:code==="CEO_EVIDENCE_CHANGED"?409:500;
  return {status,code:status===500?"CEO_LOAD_FAILED":code,message:status===400?"Choose a valid reporting period and scope.":status===403?"This reporting scope is unavailable.":status===422?"Narrow the reporting scope or period.":status===409?"Evidence changed. Refresh and try again.":"The command center could not be loaded. Refresh and try again."};
}
