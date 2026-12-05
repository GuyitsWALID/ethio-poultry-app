import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {historyDb} from './helpers/history-db.mjs';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const org=id(1), branch=id(2), ceo=id(3), manager=id(4);
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const state={};globalThis.__ceoWorkspaceTest=state;
const bundle=await build({stdin:{contents:'export {GET} from "./src/app/api/ceo/workspace/route.ts"; export {parseCeoSelection} from "./src/lib/ceo-workspace/selection.ts";',resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',plugins:[{name:'workspace-transport',setup(b){
  b.onResolve({filter:/^(server-only|.*access-context)$/},args=>({path:args.path,namespace:'workspace-test'}));
  b.onLoad({filter:/.*/,namespace:'workspace-test'},args=>({contents:args.path==='server-only'?'':`export const governanceAdmin={from:(...args)=>globalThis.__ceoWorkspaceTest.db.from(...args),rpc:(...args)=>globalThis.__ceoWorkspaceTest.db.rpc(...args)};
    export async function getAccessContext(){const s=globalThis.__ceoWorkspaceTest;return s.denied?new Response(null,{status:s.denied}):s.ctx} export const isAccessResponse=v=>v instanceof Response;
    export function canAccessFarm(){throw Error('Full workspace loading is forbidden in the CEO reader')} `}));
}}]});
const {GET,parseCeoSelection}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

function reset(size=1){
  state.ctx={orgId:org,userId:ceo,role:'ceo',supportSessionId:null};state.denied=null;state.rpcCalls=[];state.mutate=false;state.rpcErrorAt=0;state.rpcErrorCode=null;
  state.tables={organizations:[{id:org,today_workspace_enabled:true,simplified_ceo_workspace_enabled:false,today_pilot_accepted_at:null}],
    branches:[{id:branch,org_id:org,name:'Branch'}],farms:[],houses:[],batches:[],flocks:[],profiles:[{id:manager,org_id:org,full_name:'Manager',role:'farm_manager',is_active:true}],
    daily_farm_records:[],feed_day_closures:[],health_events:[],mortality_events:[],stock_ledger:[],daily_task_attestations:[],flock_recording_starts:[],farm_operating_days:[],scheduled_work_occurrences:[],user_farm_access:[],warehouses:[],operational_action_inbox:[],governance_requests:[]};
  for(let i=0;i<size;i++){
    const farm=id(100+i),house=id(200+i),batch=id(300+i),flock=id(400+i);
    state.tables.farms.push({id:farm,org_id:org,name:`Farm ${i}`,branch_id:branch});state.tables.houses.push({id:house,org_id:org,name:`House ${i}`,farm_id:farm,branch_id:branch});
    state.tables.batches.push({id:batch,org_id:org,batch_code:`Batch ${i}`,farm_id:farm,house_id:house,branch_id:branch});
    state.tables.flocks.push({id:flock,org_id:org,flock_code:`Flock ${i}`,flock_type:'layer',farm_id:farm,house_id:house,batch_id:batch,placement_date:today,initial_count:100,current_count:100,age_at_placement_days:150,status:'active',completed_at:null});
    state.tables.daily_farm_records.push({id:id(500+i),org_id:org,flock_id:flock,record_date:today,opening_birds:100,closing_birds:100,deaths:0,culls:0,transfers_in:0,transfers_out:0,other_removals:0,normal_eggs:78,broken_eggs:1,dirty_eggs:1,total_eggs:80,water_consumed_liters:20,updated_at:`${today}T01:00:00.000Z`,voided_at:null});
    state.tables.feed_day_closures.push({id:id(600+i),org_id:org,flock_id:flock,record_date:today,status:'closed',actual_feed_kg:10});
    state.tables.user_farm_access.push({id:id(700+i),org_id:org,farm_id:farm,profile_id:manager,starts_at:'2020-01-01T00:00:00.000Z',expires_at:null,revoked_at:null});
    for(const [j,task_code] of ['health_deaths','routine_supplies'].entries())state.tables.daily_task_attestations.push({id:id(1000+i*2+j),org_id:org,farm_id:farm,flock_id:flock,task_code,work_date:today,source_fingerprint:task_code,superseded_at:null});
  }
  const transport=historyDb(state.tables);state.calls=transport.calls;
  state.db={from:transport.from,rpc(name,args){
    assert.equal(name,'ceo_farm_resource_tokens');assert.equal(args.p_org,state.ctx.orgId);state.rpcCalls.push(args);
    if(state.rpcErrorAt===state.rpcCalls.length)return Promise.resolve({data:null,error:{code:state.rpcErrorCode,message:'private database failure'}});
    const revision=state.mutate&&state.rpcCalls.length>1?'changed':'stable';
    return Promise.resolve({data:args.p_farms.map(farm_id=>({farm_id,tokens:{operating_revision:revision,flocks:state.tables.flocks.filter(f=>f.farm_id===farm_id&&args.p_flocks.includes(f.id)).map(f=>{
      const record=Array.isArray(state.tables.daily_farm_records)?state.tables.daily_farm_records.find(d=>d.flock_id===f.id&&d.record_date===today&&!d.voided_at):null;
      return {flock_id:f.id,daily_record_id:record?.id??null,daily_updated_at:record?.updated_at??null,daily_revision:'daily',feed_revision:'feed',health_fingerprint:'health_deaths',supplies_fingerprint:'routine_supplies'};
    })}})),error:null});
  }};
}
async function read(params={}){const response=await GET(new Request(`http://local/api/ceo/workspace?${new URLSearchParams(params)}`));return {response,body:await response.json().catch(()=>null)};}

test('current-day contract is private, bounded and read-only with lazy exact details',async()=>{
  reset(3);let {response,body}=await read({limit:'1'});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);assert.equal(body.schemaVersion,1);assert.equal(body.meta.workDate,today);
  assert.equal(body.farms.length,1);assert.equal(body.summary.requiredWorkCompleteFarms,3);assert.equal(body.summary.closedFarms,0);assert.equal(body.detail,null);assert.equal(state.rpcCalls.length,2);
  assert.ok(!state.calls.some(c=>['leads','sales_orders','daily_sales_records','cost_entries','report_flock_locations'].includes(c.table)));
  const withoutDetail=state.calls.filter(c=>c.table==='operational_action_inbox').length;
  ({body}=await read({limit:'1',detail_farm_id:id(102)}));assert.equal(body.detail.farm.id,id(102));assert.equal(body.farms[0].id,id(100));assert.equal(body.detail.flocks[0].code,'Flock 2');assert.equal(body.detail.capabilities.canRecord,false);
  assert.equal(state.calls.filter(c=>c.table==='operational_action_inbox').length-withoutDetail,8);
});

test('stable attention pagination has no duplicates and is bound to scope and evidence',async()=>{
  reset(5);let {body}=await read({limit:'2'});const selected=[...body.farms.map(f=>f.id)];let cursor=body.page.nextCursor;
  while(cursor){({body}=await read({limit:'2',cursor}));selected.push(...body.farms.map(f=>f.id));cursor=body.page.nextCursor;}
  assert.equal(selected.length,5);assert.equal(new Set(selected).size,5);
  reset(5);cursor=(await read({limit:'2'})).body.page.nextCursor;
  assert.equal((await read({limit:'2',farm_id:id(100),cursor})).response.status,400);
  state.tables.daily_farm_records[0].water_consumed_liters=null;assert.equal((await read({limit:'2',cursor})).response.status,409);
});

test('CEO oversight ignores retired flags and uses only observable checklist items with manager Today off',async()=>{
  reset();state.tables.organizations[0].today_workspace_enabled=false;
  state.tables.daily_task_attestations=[];
  const response=await read({enabled:'false',detail_farm_id:id(100)});
  assert.equal(response.response.status,200);
  assert.equal(response.body.meta.managerTodayEnabled,false);
  assert.deepEqual(response.body.farms[0].work,{complete:3,required:3,percent:100});
  assert.deepEqual(response.body.detail.flocks[0].tasks.map(task=>task.code),['birds','feeding','eggs_water']);
  assert.deepEqual(response.body.detail.farmTasks,[]);
  state.tables.daily_farm_records[0].water_consumed_liters=null;
  assert.equal((await read()).body.farms[0].work.complete,2);
  reset();state.ctx.role='farm_manager';
  assert.equal((await read({enabled:'true'})).response.status,403);assert.equal(state.calls.length,0);
});

test('role, stale-day, malformed selection and unavailable exact targets fail closed',async()=>{
  for(const role of ['farm_manager','system_admin']){reset();state.ctx.role=role;assert.equal((await read()).response.status,403);assert.equal(state.calls.length,0);}
  reset();state.denied=401;assert.equal((await read()).response.status,401);
  for(const params of [{work_date:'2026-02-30'},{limit:'0'},{limit:'51'},{farm_id:'bad'},{cursor:'broken'},{date_from:today}]){reset();assert.equal((await read(params)).response.status,400);assert.equal(state.calls.length,0);}
  reset();assert.equal((await read({work_date:'2020-01-01'})).response.status,409);assert.equal(state.calls.length,0);
  reset();assert.equal((await read({detail_farm_id:id(9999)})).response.status,404);assert.equal(state.rpcCalls.length,0);
  reset();assert.equal((await read({farm_id:id(100),house_id:id(201)})).response.status,403);
});

test('empty farms, missing assignment, starting points and scheduled work remain distinct',async()=>{
  reset();state.tables.flocks=[];state.tables.daily_farm_records=[];let {body}=await read();assert.equal(body.farms[0].state,'no_active_flock');assert.equal(body.farms[0].work.percent,null);
  state.tables.user_farm_access=[];({body}=await read());assert.equal(body.farms[0].state,'setup_needed');assert.ok(body.farms[0].blockers.includes('NO_ASSIGNED_MANAGER'));
  reset();state.tables.daily_farm_records[0].water_consumed_liters=null;({body}=await read({detail_farm_id:id(100)}));assert.equal(body.farms[0].state,'in_progress');assert.ok(body.detail.dependencies[0].tasks.includes('eggs_water'));
  state.tables.scheduled_work_occurrences.push({id:id(900),org_id:org,farm_id:id(100),flock_id:id(400),status:'pending',due_date:today});({body}=await read({detail_farm_id:id(100)}));assert.ok(body.detail.dependencies[0].tasks.includes('scheduled_work'));
});

test('resource races and source failures never turn into complete or zero evidence',async()=>{
  reset();state.mutate=true;assert.equal((await read()).response.status,409);
  reset();state.tables.daily_farm_records=new Error('private database password text');const result=await read();assert.equal(result.response.status,503);assert.doesNotMatch(JSON.stringify(result.body),/private database|password/);
  reset();state.tables.operational_action_inbox=new Error('private action failure');const {body}=await read();assert.equal(body.queues.actions.state,'failed');assert.equal(body.queues.approvals.state,'available');assert.ok(!('total' in body.queues.actions));
});

test('source HTTP budget stays at 31 reads and 33 with exact details for 1, 10 and 50 farms',async()=>{
  const budgets=[];
  for(const size of [1,10,50]){
    reset(size);const result=await read();assert.equal(result.response.status,200);assert.equal(result.body.summary.farms,size);assert.equal(state.rpcCalls.length,2);
    const calls=state.calls.length+state.rpcCalls.length;budgets.push(calls);
    const detail=await read({detail_farm_id:id(100+size-1)});assert.equal(detail.response.status,200);assert.equal(detail.body.detail.farm.id,id(100+size-1));
    assert.equal(state.calls.length+state.rpcCalls.length-calls,33);
  }
  assert.deepEqual(budgets,[31,31,31]);
});

test('tenant isolation and approved support retain read-only capabilities',async()=>{
  reset();state.tables.farms.push({id:id(9000),org_id:id(9001),branch_id:branch,name:'Other tenant'});let {body}=await read();assert.equal(body.summary.farms,1);
  state.ctx.role='system_admin';state.ctx.supportSessionId=id(999);({body}=await read({detail_farm_id:id(100)}));assert.equal(body.detail.capabilities.canAssign,false);assert.equal(body.detail.capabilities.canApprove,false);
});

test('branch-only shared-store follow-up remains visible even without farms',async()=>{
  reset(0);state.tables.warehouses=[{id:id(800),org_id:org,farm_id:null,branch_id:branch,status:'inactive'}];
  state.tables.operational_action_inbox=[{id:id(801),org_id:org,farm_id:null,warehouse_id:id(800),status:'assigned',owner_id:manager,due_at:'2099-01-01T00:00:00.000Z'}];
  const {response,body}=await read({branch_id:branch});assert.equal(response.status,200);assert.equal(body.summary.farms,0);assert.equal(body.queues.actions.total,1);
  assert.equal(body.detail,null);assert.equal(state.rpcCalls.length,0);
});

test('empty organization and empty active scope do not invent complete work or token reads',async()=>{
  reset(0);const {response,body}=await read();assert.equal(response.status,200);assert.deepEqual(body.farms,[]);assert.equal(body.page.total,0);assert.equal(body.page.nextCursor,null);
  assert.equal(body.summary.requiredWorkCompleteFarms,0);assert.equal(body.queues.actions.total,0);assert.equal(body.queues.approvals.pending,0);assert.equal(state.rpcCalls.length,0);
});

test('current operating date changes at Addis midnight, not UTC midnight',()=>{
  const before=new Date('2026-12-03T20:59:59.999Z'),after=new Date('2026-12-03T21:00:00.000Z');
  assert.equal(parseCeoSelection(new URLSearchParams(),before).workDate,'2026-12-03');assert.equal(parseCeoSelection(new URLSearchParams(),after).workDate,'2026-12-04');
  assert.throws(()=>parseCeoSelection(new URLSearchParams({work_date:'2026-12-03'}),after),error=>error.status===409&&error.code==='OPERATING_DAY_CHANGED');
});

test('fresh requests reject revoked roles and sessions without reusing protected results',async()=>{
  reset();assert.equal((await read()).response.status,200);const reads=state.calls.length;
  state.ctx.role='farm_manager';assert.equal((await read()).response.status,403);assert.equal(state.calls.length,reads);
  state.denied=401;assert.equal((await read()).response.status,401);assert.equal(state.calls.length,reads);
  reset();state.ctx.role='system_admin';state.ctx.supportSessionId=id(999);assert.equal((await read()).response.status,200);const supportReads=state.calls.length;
  state.ctx.supportSessionId=null;assert.equal((await read()).response.status,403);assert.equal(state.calls.length,supportReads);
});

test('authority revocation and midnight races at either resource snapshot return no protected success',async()=>{
  for(const at of [1,2])for(const code of ['42501','40001','XX000']){
    reset();state.rpcErrorAt=at;state.rpcErrorCode=code;
    const {response,body}=await read({detail_farm_id:id(100)});assert.equal(response.status,code==='42501'?403:code==='40001'?409:503);
    assert.ok(!('farms' in body));assert.ok(!('detail' in body));assert.doesNotMatch(JSON.stringify(body),/private database/);assert.match(response.headers.get('cache-control'),/no-store/);
  }
});

test('failed approval counts and failed exact details cannot masquerade as zero work',async()=>{
  reset();state.tables.governance_requests=new Error('private approval failure');let {body}=await read();assert.deepEqual(body.queues.approvals,{state:'failed'});assert.equal(body.queues.actions.state,'available');
  reset();state.tables.operational_action_inbox=new Error('private action failure');const {response,body:failure}=await read({detail_farm_id:id(100)});
  assert.equal(response.status,503);assert.ok(!('detail' in failure));assert.doesNotMatch(JSON.stringify(failure),/private action/);
});

test('large source and scope limits fail explicitly rather than returning truncated totals',async()=>{
  reset(101);assert.equal((await read()).response.status,422);assert.equal(state.rpcCalls.length,0);
  reset();const original=state.tables.flocks[0];for(let i=0;i<150;i++)state.tables.flocks.push({...original,id:id(3000+i)});
  assert.equal((await read()).response.status,422);assert.equal(state.rpcCalls.length,0);
  reset();state.tables.health_events=Array.from({length:2100},(_,i)=>({id:id(3000+i),org_id:org,flock_id:id(400),event_date:today,voided_at:null}));
  const {response,body}=await read();assert.equal(response.status,422);assert.equal(body.code,'NARROW_SCOPE_REQUIRED');assert.ok(!('farms' in body));
});

test('exact action expansion stays bounded while its complete count remains available',async()=>{
  reset();state.tables.operational_action_inbox=Array.from({length:120},(_,i)=>({id:id(3000+i),org_id:org,farm_id:id(100),title:`Fix ${i}`,status:'assigned',inbox_priority:1,due_at:'2099-01-01T00:00:00.000Z'}));
  const {body}=await read({detail_farm_id:id(100)});assert.equal(body.detail.actions.items.length,50);assert.equal(body.detail.actions.total,120);assert.equal(body.detail.actions.hasMore,true);
  assert.equal(new Set(body.detail.actions.items.map(a=>a.id)).size,50);assert.match(body.detail.actions.items[0].href,/#action-/);
});
