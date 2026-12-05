/* eslint-disable @typescript-eslint/no-explicit-any */
import {warehouseAssignmentScope} from "@/lib/warehouse-access";
import "server-only";
import {allAlertRows} from "./alert-pagination.ts";
import {governanceVisibility, governanceScopeFilter, readGovernanceSummary, type WorkScope} from "./work-summary";

import type { AccessContext } from "@/lib/access-context";
import { canAccessFarm, canAccessWarehouse, governanceAdmin } from "@/lib/access-context";
import { recordAuditEvent } from "@/lib/audit-ledger";
import {loadCycleContext, prepareCycleProposal, cycleSubmissionHash, recoverCycleSubmission} from "@/lib/flock-lifecycle/cycles";
import {addisOperatingDate} from "@/lib/flock-lifecycle/server";
import {loadArchivedCorrectionContext, prepareArchivedCorrection} from "@/lib/flock-lifecycle/archived-corrections";
import {prepareRecordingStart} from "@/lib/recording-start";
import {prepareEggSourceCorrection} from "@/lib/egg-sale-sources.server";
import {governanceCursorFilter, governancePageSize, paginateGovernanceRows, type parseGovernancePage} from "./governance-pagination";
import {ceoQueueScope} from "./ceo-workspace/queue-scope.server";

const requestTypes = ["batch_create","batch_archive","flock_place","flock_transfer","flock_close","flock_archive","feed_template","breed_target","health_schedule","warning_threshold","locked_correction","void_record","egg_opening_balance","sales_unit_conversion","batch_cycle_create","batch_cycle_close","archived_cycle_correction","recording_start","egg_sale_sources"] as const;
const sourceTables = new Set(["flocks","batches","batch_cycles","feed_control_settings","daily_farm_records","daily_sales_records","health_events","vaccination_events","feeding_session_records","biosecurity_checks","batch_weight_check_tasks"]);
const db = governanceAdmin as any;

export type GovernanceInput = {
  request_type?: string; intent?: string; reason?: string; farm_id?: string|null; warehouse_id?: string|null;
  source_table?: string|null; source_id?: string|null; source_version?: string|null; changed_fields?: string[];
  proposed_values?: Record<string,unknown>; correction_route?: string|null; finding_id?: string|null;
  references?: Array<{label?:string;url?:string}>; idempotency_key?: string|null;
};

type Row = Record<string,any>;

function text(value:unknown){return typeof value==="string"?value.trim():""}
function human(value:string){return value.replaceAll("_"," ").replace(/\b\w/g,letter=>letter.toUpperCase())}
function safeRoute(value:unknown){const route=text(value);return route.startsWith("/app/")?route:null}
function defaultRoute(type:string,table:string|null,id:string|null){
  if(type.startsWith("batch_"))return "/app/batches";
  if(type.startsWith("flock_"))return id?`/app/flocks/${id}`:"/app/flocks";
  if(type==="egg_opening_balance"||type==="sales_unit_conversion")return "/app/sales";
  if(table==="daily_farm_records")return "/app/daily-records";
  if(table==="daily_sales_records")return "/app/sales";
  if(table==="health_events"||table==="vaccination_events"||type==="health_schedule")return "/app/health";
  if(type==="feed_template"||type==="warning_threshold")return "/app/feeding-log";
  return "/app/governance";
}

async function profileSnapshot(ctx:AccessContext){
  const {data:profile,error}=await governanceAdmin.from("profiles").select("full_name,role").eq("id",ctx.userId).eq("org_id",ctx.orgId).single();
  if(error)throw new Error(error.message);
  const now=new Date().toISOString();
  const [farmAssignments,warehouseAssignments]=await Promise.all([
    governanceAdmin.from("user_farm_access").select("farm_id").eq("org_id",ctx.orgId).eq("profile_id",ctx.userId).is("revoked_at",null).lte("starts_at",now).or(`expires_at.is.null,expires_at.gt.${now}`),
    warehouseAssignmentScope(ctx),
  ]);
  const farmIds=(farmAssignments.data??[]).map(row=>String(row.farm_id));
  const warehouseIds=(warehouseAssignments.data??[]).map(row=>String(row.warehouse_id));
  const [farms,warehouses]=await Promise.all([
    farmIds.length?governanceAdmin.from("farms").select("id,name").in("id",farmIds):Promise.resolve({data:[]}),
    warehouseIds.length?governanceAdmin.from("warehouses").select("id,name").in("id",warehouseIds):Promise.resolve({data:[]}),
  ]);
  return{name:profile.full_name?.trim()||"Farm Manager",role:String(profile.role),scope:{farms:(farms.data??[]).map(row=>({id:row.id,name:row.name})),warehouses:(warehouses.data??[]).map(row=>({id:row.id,name:row.name}))}};
}

async function labelMaps(ctx:AccessContext){
  const [farms,houses,flocks,batches,warehouses,branches,cycles,sales,breeds]=await Promise.all([
    governanceAdmin.from("farms").select("id,name,branch_id").eq("org_id",ctx.orgId),
    governanceAdmin.from("houses").select("id,name,farm_id").eq("org_id",ctx.orgId),
    governanceAdmin.from("flocks").select("id,flock_code,farm_id,house_id,batch_id").eq("org_id",ctx.orgId),
    governanceAdmin.from("batches").select("id,batch_code,farm_id,house_id").eq("org_id",ctx.orgId),
    governanceAdmin.from("warehouses").select("id,name,farm_id,branch_id").eq("org_id",ctx.orgId),
    governanceAdmin.from("branches").select("id,name").eq("org_id",ctx.orgId),
    db.from("batch_cycles").select("id,cycle_code").eq("org_id",ctx.orgId),
    governanceAdmin.from("daily_sales_records").select("id,product_label,sale_date").eq("org_id",ctx.orgId),
    governanceAdmin.from("breeds").select("id,name").eq("org_id",ctx.orgId),
  ]);
  const maps=new Map<string,string>();
  for(const [rows,key] of [[farms.data,"name"],[houses.data,"name"],[flocks.data,"flock_code"],[batches.data,"batch_code"],[warehouses.data,"name"],[branches.data,"name"]] as Array<[Row[]|null,string]>)for(const row of rows??[])maps.set(String(row.id),String(row[key]));
  for(const row of cycles.data??[])maps.set(String(row.id),String(row.cycle_code));
  for(const row of breeds.data??[])maps.set(String(row.id),String(row.name));
  for(const row of sales.data??[])maps.set(String(row.id),`${row.product_label} · ${row.sale_date}`);
  return{maps,farms:farms.data??[],houses:houses.data??[],flocks:flocks.data??[],batches:batches.data??[],warehouses:warehouses.data??[],branches:branches.data??[]};
}

function readableValues(values:Record<string,unknown>,maps:Map<string,string>){
  const readable=(value:unknown):unknown=>{
    if(typeof value==="string")return maps.get(value)??(/^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(value)?"Unavailable record":value);
    if(Array.isArray(value))return value.map(readable);
    if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([key])=>!key.endsWith("revision")).map(([key,entry])=>[human(key),readable(entry)]));
    return value;
  };
  return Object.entries(values).filter(([field])=>!field.endsWith("revision")).map(([field,value])=>({field,label:human(field),value:readable(value)}));
}

async function sourceEvidence(ctx:AccessContext,table:string|null,id:string|null,changed:string[],maps:Map<string,string>){
  if(!table||!id||!sourceTables.has(table))return{version:null,values:[] as Array<{field:string;label:string;value:unknown}>,record:null as Row|null};
  const {data,error}=await db.from(table).select("*").eq("id",id).eq("org_id",ctx.orgId).maybeSingle();
  if(error)throw new Error(error.message);if(!data)throw new Error("The affected record was not found.");
  const fields=changed.length?changed:Object.keys(data).filter(key=>!["id","org_id","created_at","updated_at"].includes(key)).slice(0,12);
  return{version:data.updated_at??null,values:fields.map(field=>({field,label:human(field),value:typeof data[field]==="string"&&maps.has(data[field])?maps.get(data[field]):data[field]})),record:data};
}

function readableSourceLabel(table:string|null,record:Row|null,maps:Map<string,string>){
  if(!table||!record)return null;
  if(table==="flocks")return maps.get(String(record.id))??"Flock";
  if(table==="batches")return maps.get(String(record.id))??"Batch cycle";
  if(table==="batch_cycles")return maps.get(String(record.id))??"Batch cycle";
  if(table==="daily_farm_records")return `${maps.get(String(record.flock_id))??"Flock"} Daily Record · ${record.record_date}`;
  if(table==="daily_sales_records")return `${record.product_label??"Sale"} · ${record.sale_date}`;
  if(table==="health_events")return `${human(String(record.event_type??"Health event"))} · ${record.event_date}`;
  if(table==="vaccination_events")return `Vaccination · ${record.scheduled_date??record.administered_on??"scheduled date"}`;
  if(table==="feeding_session_records")return `${maps.get(String(record.flock_id))??"Flock"} ${record.session_name??"feeding session"} · ${record.record_date}`;
  if(table==="biosecurity_checks")return `Biosecurity check · ${record.checklist_date}`;
  if(table==="batch_weight_check_tasks")return `Weight check · ${record.due_date}`;
  if(table==="feed_control_settings")return "Feed Control warning thresholds";
  return `${human(table)} record`;
}

export async function submitGovernanceRequest(ctx:AccessContext,input:GovernanceInput){
  if(input.request_type==="egg_sale_sources") input=await prepareEggSourceCorrection(ctx,input);
  if(input.request_type==="recording_start") input=await prepareRecordingStart(ctx,input);
  const cycleRequest=input.request_type==="batch_cycle_create"||input.request_type==="batch_cycle_close"||input.request_type==="flock_transfer"||input.request_type==="archived_cycle_correction";
  const cycleHash=cycleRequest?await cycleSubmissionHash(input):null;
  if(cycleHash){const existing=await recoverCycleSubmission(ctx,input,cycleHash);if(existing)return existing;input=input.request_type==="archived_cycle_correction"?await prepareArchivedCorrection(ctx,input):await prepareCycleProposal(ctx,input);}
  const requestType=text(input.request_type);const reason=text(input.reason);const farmId=text(input.farm_id)||null;const warehouseId=text(input.warehouse_id)||null;
  const sourceTable=text(input.source_table)||null;const sourceId=text(input.source_id)||null;const changed=[...new Set((input.changed_fields??[]).map(text).filter(Boolean))];
  const proposed=input.proposed_values&&typeof input.proposed_values==="object"?input.proposed_values:{};
  if(!requestTypes.includes(requestType as typeof requestTypes[number])||reason.length<8)throw new Error("Choose a supported change and explain why it is needed.");
  if(farmId&&!await canAccessFarm(ctx,farmId))throw new Error("The affected farm is outside your active assignment.");
  if(warehouseId&&!await canAccessWarehouse(ctx,warehouseId))throw new Error("The affected warehouse is outside your active assignment.");
  if(sourceTable&&!sourceTables.has(sourceTable))throw new Error("This source record cannot be changed through Governance.");
  if(Object.keys(proposed).length===0||changed.length===0)throw new Error("At least one requested change is required.");
  const [requester,labels]=await Promise.all([profileSnapshot(ctx),labelMaps(ctx)]);
  const source=await sourceEvidence(ctx,sourceTable,sourceId,changed,labels.maps);
  const sourceRecord=source.record??{};const flockId=text(sourceRecord.flock_id)||text(proposed.flock_id);const flock=labels.flocks.find((row:Row)=>String(row.id)===flockId);
  const houseId=text(sourceRecord.house_id)||text(proposed.house_id)||text(flock?.house_id);const batchId=text(sourceRecord.batch_id)||text(proposed.batch_id)||text(flock?.batch_id);
  const resolvedFarmId=farmId||text(sourceRecord.farm_id)||text(proposed.farm_id)||text(flock?.farm_id);
  const farmName=resolvedFarmId?labels.maps.get(resolvedFarmId)??null:null;const warehouseName=warehouseId?labels.maps.get(warehouseId)??null:null;
  const intent=text(input.intent)||requestType;
  const context={title:human(requestType),farmName,houseName:houseId?labels.maps.get(houseId)??null:null,flockName:flockId?labels.maps.get(flockId)??null:null,batchName:batchId?labels.maps.get(batchId)??null:null,warehouseName,sourceLabel:sourceId?(readableSourceLabel(sourceTable,source.record,labels.maps)??`${human(sourceTable??"record")} record`):"New governed record",currentValues:source.values,proposedValues:readableValues(proposed,labels.maps),impact:requestType==="void_record"?"The original record remains auditable and normal calculations exclude it.":"Only the listed values may change after approval.",...(cycleHash?{cycle_submission_hash:cycleHash}:{})};
  if(requestType==="egg_sale_sources") {
    context.currentValues = readableValues({egg_sources: sourceRecord.egg_sources ?? [], sale_date: sourceRecord.sale_date,
      quantity: sourceRecord.quantity, unit: sourceRecord.unit, gross_amount: sourceRecord.gross_amount, paid_amount: sourceRecord.paid_amount}, labels.maps);
    context.impact = "Only the listed flock egg sources change. Sale amount, payments and original source revisions remain preserved.";
  }
  if(requestType==="batch_cycle_close"&&farmId&&sourceId){
    const reviewed=await loadCycleContext(ctx,farmId,sourceId,addisOperatingDate(new Date(String(proposed.completed_at))));
    // Bind the human review to the same source revision as the typed proposal.
    if(reviewed.cycle?.revision!==proposed.expected_revision)throw new Error("CYCLE_SOURCE_CHANGED");
    const legacy=proposed.mode==="legacy_attestation";
    context.currentValues.push({field:"member_evidence",label:"Every affected house and final record",value:reviewed.members.map(member=>({Flock:member.code,House:member.house,Batch:member.batch,"Remaining birds":member.currentBirds,"Final Daily Record":member.finalValues,"Feeding closed":member.feedClosed}))});
    context.proposedValues.push({field:"member_evidence",label:"Approved final record changes",value:reviewed.members.map(member=>({Flock:member.code,House:member.house,"Historical count preserved":legacy,"Closing birds":legacy?member.finalValues?.closing??null:0,"Other removals":legacy?member.finalValues?.otherRemovals??null:(member.finalValues?.otherRemovals??0)+member.currentBirds,"Deaths unchanged":member.finalValues?.deaths??null,"Culls unchanged":member.finalValues?.culls??null}))});
  }
  if(requestType==="archived_cycle_correction"&&sourceId){
    const reviewed=await loadArchivedCorrectionContext(ctx,sourceId,{recordIds:(proposed.records as Array<{id:string}>).map(r=>r.id),revision:String(proposed.expected_revision)});
    if(reviewed.cycle.revision!==proposed.expected_revision)throw new Error("CYCLE_SOURCE_CHANGED");
    const corrections=proposed.records as Array<Record<string,unknown>>;
    const readable=(row:Record<string,unknown>)=>{const current=reviewed.records.find(r=>r.id===row.id)!;return {Flock:current.flock,House:current.house,Date:current.date,"Final record":current.final,...Object.fromEntries(Object.entries(row).filter(([key])=>key!=="id"))};};
    context.currentValues.push({field:"archived_records",label:"Current historical counts",value:corrections.map(row=>readable(reviewed.records.find(r=>r.id===row.id)!))});
    context.proposedValues=context.proposedValues.filter(row=>!["records","loss_events","departures"].includes(row.field));
    context.proposedValues.push({field:"archived_records",label:"Exact corrected counts; cycle remains archived",value:corrections.map(readable)});
    if(proposed.loss_events){
      const loss=(event:{record_id:string;kind:string;count:number;explanation:string})=>{const record=reviewed.records.find(r=>r.id===event.record_id)!;return {Flock:record.flock,House:record.house,Date:record.date,Type:event.kind,"Bird count":event.count,Explanation:event.explanation,"Remove event":event.count===0};};
      context.currentValues.push({field:"loss_evidence",label:"Current linked loss events",value:reviewed.lossEvents.filter(e=>corrections.some(r=>r.id===e.record_id)).map(loss)});
      context.proposedValues.push({field:"loss_evidence",label:"Exact loss events after correction (zero removes an incorrect event)",value:(proposed.loss_events as typeof reviewed.lossEvents).map(loss)});
    }
    if(proposed.departures){
      const departure=(d:Record<string,unknown>)=>({Flock:reviewed.members.find(m=>m.id===d.flock_id)?.label??"Unavailable",Type:d.kind,"Physical birds":d.quantity,Sale:d.kind==="sale"?reviewed.sales.find(s=>s.id===d.sale_id)?.label:null,Reason:d.reason??null,"Supporting reference":d.supporting_reference??null,"Approved head-count capacity":d.physical_head_count??null});
      context.currentValues.push({field:"departure_evidence",label:"Current final departures for all member flocks",value:reviewed.departures.map(d=>departure(d))});
      context.proposedValues.push({field:"departure_evidence",label:"Complete replacement departure allocation evidence",value:(proposed.departures as Array<Record<string,unknown>>).map(departure)});
    }
    context.impact="Original closure and audit evidence remain preserved. Only listed count/loss changes and explicitly reviewed replacement departure allocations apply. No sale revenue, payment, feed or stock change; birds remain archived at zero.";
  }
  const row={org_id:ctx.orgId,request_type:requestType,intent,farm_id:farmId,warehouse_id:warehouseId,source_table:sourceTable,source_id:sourceId,source_version:input.source_version||source.version,changed_fields:changed,proposed_values:proposed,reason,requested_by:ctx.userId,requester_name_snapshot:requester.name,requester_role_snapshot:requester.role,requester_scope_snapshot:requester.scope,context_snapshot:context,correction_route:safeRoute(input.correction_route)||defaultRoute(requestType,sourceTable,sourceId),finding_id:text(input.finding_id)||null,latest_submitted_at:new Date().toISOString(),idempotency_key:text(input.idempotency_key)||crypto.randomUUID()};
  const {data,error}=await db.from("governance_requests").insert(row).select("*").single();
  if(error){if(error.code==="23505"){if(cycleHash){const existing=await recoverCycleSubmission(ctx,input,cycleHash);if(existing)return existing;}throw new Error("An active request already covers this record and change.");}throw new Error(error.message)}
  await db.from("governance_request_activity").insert({org_id:ctx.orgId,request_id:data.id,action:"submitted",actor_id:ctx.userId,actor_name_snapshot:requester.name,actor_role_snapshot:requester.role,note:reason});
  for(const reference of input.references??[]){const url=text(reference.url);if(!url)continue;await db.from("governance_request_evidence").insert({org_id:ctx.orgId,request_id:data.id,reference_label:text(reference.label)||"Supporting reference",reference_url:url,uploaded_by:ctx.userId})}
  await recordAuditEvent(ctx,{eventType:"governance_request.submitted",operation:"decision",entityTable:"governance_requests",entityId:String(data.id),reason,after:data,farmId,warehouseId});
  return data;
}

export async function loadGovernanceDesk(ctx:AccessContext, page:Partial<ReturnType<typeof parseGovernancePage>>={}){
  await db.rpc("expire_governance_authorizations");
  let accessible:WorkScope={farms:null,warehouses:null};
  if(ctx.role==="farm_manager"&&!ctx.supportSessionId){
    const now=new Date().toISOString();const [farms,warehouses]=await Promise.all([
      allAlertRows<Row>((from,to)=>db.from("user_farm_access").select("farm_id").eq("org_id",ctx.orgId).eq("profile_id",ctx.userId).is("revoked_at",null).lte("starts_at",now).or(`expires_at.is.null,expires_at.gt.${now}`).order("id").range(from,to)),
      warehouseAssignmentScope(ctx),
    ]);
    accessible={farms:new Set(farms.map(row=>String(row.farm_id))),warehouses:new Set((warehouses.data??[]).map(row=>String(row.warehouse_id)))};
  }
  const scoped=ctx.role==="ceo"&&!page.target&&Boolean(page.farm||page.branch);
  const summaryScope=scoped?await ceoQueueScope(ctx,page.farm,page.branch):accessible;
  const visibility=governanceVisibility(ctx,accessible),selection=governanceScopeFilter(summaryScope);
  const base=()=>{
    let query=db.from("governance_requests").select("*").eq("org_id",ctx.orgId);
    if(visibility)query=query.or(visibility);
    if(scoped&&selection)query=query.or(selection);
    return query;
  };
  const read=async(pending:boolean,limit:number)=>{
    let query=pending?base().eq("status","pending"):base().neq("status","pending");
    if(page.cursor?.pending===pending)query=query.or(governanceCursorFilter(page.cursor));
    const {data,error}=await query.order("requested_at",{ascending:false}).order("id").limit(limit);
    if(error)throw new Error("Governance requests could not be read.");
    return data??[];
  };
  let rows:Row[], nextCursor:string|null=null;
  if(page.target){
    const {data,error}=await base().eq("id",page.target).maybeSingle();
    if(error)throw new Error("Governance request could not be read.");
    rows=data?[data]:[];
  }else{
    const pending=page.cursor?.pending===false?[]:await read(true,governancePageSize+1);
    const remaining=governancePageSize+1-pending.length;
    const result=paginateGovernanceRows([...pending,...(remaining>0?await read(false,remaining):[])],page.farm,page.branch);
    rows=result.page;nextCursor=result.nextCursor;
  }
  const summary=await readGovernanceSummary(db,ctx,summaryScope);
  const ids=rows.map((row:Row)=>row.id);const [activity,evidence,labels]=await Promise.all([
    ids.length?allAlertRows<Row>((from,to)=>db.from("governance_request_activity").select("*").eq("org_id",ctx.orgId).in("request_id",ids).order("created_at",{ascending:true}).order("id").range(from,to)):[],
    ids.length?allAlertRows<Row>((from,to)=>db.from("governance_request_evidence").select("id,request_id,reference_label,reference_url,file_name,content_type,byte_size,uploaded_at").eq("org_id",ctx.orgId).in("request_id",ids).order("uploaded_at",{ascending:true}).order("id").range(from,to)):[],
    labelMaps(ctx),
  ]);
  return{meta:{role:ctx.role,canApprove:ctx.role==="ceo",canRequest:ctx.role==="farm_manager"},summary,page:{nextCursor},requests:rows.map(row=>({...row,activity:activity.filter(item=>item.request_id===row.id),evidence:evidence.filter(item=>item.request_id===row.id)})),options:{farms:labels.farms,warehouses:labels.warehouses,flocks:labels.flocks,batches:labels.batches,houses:labels.houses,branches:labels.branches}};
}

export async function refreshGovernanceRequestContext(ctx:AccessContext,requestId:string,values:Record<string,unknown>){
  const [{data:request,error},labels]=await Promise.all([
    db.from("governance_requests").select("id,context_snapshot").eq("id",requestId).eq("org_id",ctx.orgId).single(),
    labelMaps(ctx),
  ]);
  if(error)throw new Error(error.message);
  const context={...(request.context_snapshot??{}),proposedValues:readableValues(values,labels.maps)};
  const updated=await db.from("governance_requests").update({context_snapshot:context}).eq("id",requestId).eq("org_id",ctx.orgId);
  if(updated.error)throw new Error(updated.error.message);
}

export function governanceAlertTitle(row:Row,role:string){
  const manager=row.requester_name_snapshot||"A Farm Manager";const label=row.context_snapshot?.sourceLabel||human(row.request_type);
  if(role==="ceo"&&row.status==="pending")return `${manager} submitted a change for ${label}`;
  if(role==="farm_manager"&&row.status==="approved")return `Approved: fix ${label} before ${new Date(row.approval_expires_at).toLocaleDateString("en",{timeZone:"Africa/Addis_Ababa"})}`;
  if(role==="farm_manager"&&row.status==="returned")return `CEO returned your ${label} request`;
  if(row.status==="conflict")return `Governance request needs fresh source values: ${label}`;
  return `Governance request ${row.status}: ${label}`;
}

export async function getGovernanceAlerts(ctx:AccessContext){
  const actionable=ctx.role==="ceo"?["pending","conflict"]:["approved","returned","conflict","expired"];
  const rows=await allAlertRows<Row>((from,to)=>db.from("governance_requests")
    .select("id,status,request_type,requester_name_snapshot,context_snapshot,approval_expires_at,decision_note,reason,latest_submitted_at,decided_at,updated_at,requested_at,farm_id,warehouse_id")
    .eq("org_id",ctx.orgId).in("status",actionable).order("id").range(from,to));
  return rows.map((row:Row)=>({
    id:`governance-${row.id}`,
    title:governanceAlertTitle(row,ctx.role),
    severity:(row.status==="conflict"||row.status==="expired"?"high":"medium") as "high"|"medium",
    source:"Governance" as const,
    context:row.status==="pending"?`Submitted by ${row.requester_name_snapshot||"Farm Manager"}`:String(row.decision_note??row.reason),
    route:`/app/governance?request=${encodeURIComponent(row.id)}`,
    createdAt:String(row.latest_submitted_at??row.decided_at??row.updated_at??row.requested_at),
    farmId:row.farm_id?String(row.farm_id):null,
    warehouseId:row.warehouse_id?String(row.warehouse_id):null,
  }));
}
