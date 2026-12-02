import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {historyDb} from './helpers/history-db.mjs';

const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const org=id(1), farm=id(2), house=id(3), flock=id(4), batch=id(5), branch=id(6), store=id(7), item=id(8);
const state={};state.db={from:(...args)=>state.activeDb.from(...args),rpc:(...args)=>state.activeDb.rpc(...args)};globalThis.__ceoDashboardTest=state;
const built=await build({stdin:{contents:'export {GET} from "./src/app/api/ceo/dashboard/route.ts"; export {loadCeoDashboard} from "./src/lib/ceo-dashboard.server.ts";',resolveDir:fileURLToPath(new URL('..',import.meta.url)),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',plugins:[{name:'ceo-read-transport',setup(b){
  b.onResolve({filter:/^(server-only|.*access-context)$/},args=>({path:args.path,namespace:'ceo-test'}));
  b.onLoad({filter:/.*/,namespace:'ceo-test'},args=>({contents:args.path==='server-only'?'':'export const governanceAdmin=globalThis.__ceoDashboardTest.db; export async function getAccessContext(){const s=globalThis.__ceoDashboardTest;return s.denied?new Response(null,{status:s.denied}):s.ctx} export const isAccessResponse=v=>v instanceof Response; export function canAccessFarm(){throw Error("Unexpected full workspace authorization call")}'}));
}}]});
const {GET,loadCeoDashboard}=await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const prior=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
const record=(overrides={})=>({id:id(10),org_id:org,flock_id:flock,record_date:today,opening_birds:100,closing_birds:100,deaths:0,culls:0,transfers_in:0,transfers_out:0,other_removals:0,total_eggs:80,normal_eggs:78,broken_eggs:1,dirty_eggs:1,feed_intake_grams:10000,feed_leftover_grams:0,average_egg_weight_g:60,water_consumed_liters:20,updated_at:`${today}T08:00:00Z`,voided_at:null,...overrides});
function reset(){
  state.ctx={orgId:org,userId:id(9),role:'ceo',supportSessionId:null};state.denied=null;state.tokens=[];
  state.tables={
    branches:[{id:branch,org_id:org,name:'Branch'}],farms:[{id:farm,org_id:org,branch_id:branch,name:'Farm',capacity_birds:1000}],houses:[{id:house,org_id:org,branch_id:branch,farm_id:farm,name:'House',capacity:1000}],
    batches:[{id:batch,org_id:org,farm_id:farm,house_id:house,branch_id:branch,batch_code:'Cycle',total_count:100,placement_date:today,source:'external_purchase',status:'active'}],
    flocks:[{id:flock,org_id:org,farm_id:farm,house_id:house,batch_id:batch,flock_code:'Layer',flock_type:'layer',status:'active',initial_count:100,current_count:100,placement_date:today,completed_at:null}],
    report_flock_locations:[{flock_id:flock,farm_id:farm,house_id:house,from_date:today,to_date:null,verified:true}],effective_cycle_clearances:[],batch_cycle_closures:[],
    daily_farm_records:[record()],daily_sales_records:[],stock_ledger:[],cost_entries:[],
    warehouses:[{id:store,org_id:org,name:'Store',farm_id:farm,branch_id:branch,status:'active'}],inventory_items:[{id:item,org_id:org,name:'Feed',category:'feed',unit:'kg',reorder_level:10}],operational_low_stock_balances:[],
    feed_day_closures:[{id:id(11),org_id:org,flock_id:flock,record_date:today,status:'closed',actual_feed_kg:10}],
    health_events:[],mortality_events:[],daily_task_attestations:['health_deaths','routine_supplies'].map((task_code,i)=>({id:id(12+i),org_id:org,farm_id:farm,flock_id:flock,task_code,work_date:today,source_fingerprint:task_code,superseded_at:null})),
    flock_recording_starts:[],farm_operating_days:[],scheduled_work_occurrences:[],operational_action_inbox:[],leads:[],sales_orders:[],management_targets:[],
  };
  const transport=historyDb(state.tables);state.calls=transport.calls;
  state.activeDb={from:transport.from,rpc(name,args){
    if(name==='ceo_farm_resource_tokens'){
      state.tokens.push(args);
      assert.equal(args.p_org,state.ctx.orgId);
      return Promise.resolve({data:args.p_farms.map(farm_id=>({farm_id,tokens:{operating_revision:'day:1',flocks:args.p_flocks.filter(flock_id=>state.tables.flocks.some(f=>f.id===flock_id&&f.farm_id===farm_id)).map(flock_id=>{const row=state.tables.daily_farm_records.find(r=>r.flock_id===flock_id&&r.record_date===today&&!r.voided_at);return {flock_id,daily_record_id:row?.id??null,daily_updated_at:row?.updated_at??null,daily_revision:'record:1',feed_revision:'feed:1',health_fingerprint:'health_deaths',supplies_fingerprint:'routine_supplies'};})}})),error:null});
    }
    assert.equal(args.p_org??args.p_org_id,state.ctx.orgId);
    if(name==='operational_performance_warnings')return Promise.resolve({data:state.tables[name]??[],error:null});
    return transport.from(name);
  }};
}
const read=async(params={})=>{const response=await GET(new Request(`http://local/api/ceo/dashboard?${new URLSearchParams({date_from:today,date_to:today,...params})}`));return {response,body:await response.json().catch(()=>null)};};

test('legacy CEO shape stays private and complete while a starting point is not finished work',async()=>{
  reset();await loadCeoDashboard(state.ctx,new URLSearchParams({date_from:today,date_to:today})).catch(error=>{throw Error(error.message);});
  reset();let {response,body}=await read();assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);
  for(const key of ['meta','live','scorecard','operations','financials','commercial','rankings','alerts'])assert.ok(key in body,key);
  assert.equal(body.live.recordsComplete,1);assert.equal(body.operations.eggs,80);
  state.tables.daily_farm_records=[record({normal_eggs:null,broken_eggs:null,dirty_eggs:null,total_eggs:null,water_consumed_liters:null,feed_intake_grams:null,deaths:null,culls:null})];
  ({body}=await read());assert.equal(body.live.recordsComplete,0);assert.equal(body.live.farms[0].status,'data_gap');assert.equal(body.operations.eggs,null);assert.equal(body.operations.mortality,null);assert.equal(body.operations.feedKg,null);
});
test('stale zero confirmations and required scheduled work prevent a completed flock day',async()=>{
  reset();state.tables.daily_task_attestations[0].source_fingerprint='old';assert.equal((await read()).body.live.recordsComplete,0);
  reset();state.tables.scheduled_work_occurrences=[{id:id(40),org_id:org,farm_id:farm,flock_id:flock,due_date:today,status:'pending',kind:'vaccination'}];
  const {body}=await read();assert.equal(body.live.recordsComplete,0);assert.equal(body.operations.upcomingVaccinations,1);
});
test('record coverage starts at placement and a farm without active flocks stays visible',async()=>{
  reset();const from=new Date(Date.parse(today)-29*86400000).toISOString().slice(0,10);
  assert.equal((await read({date_from:from})).body.meta.recordCoverage,100);
  state.tables.farms.push({id:id(20),org_id:org,branch_id:branch,name:'New farm'});
  const {body}=await read();assert.equal(body.live.farms.length,2);assert.equal(body.live.farms.find(f=>f.id===id(20)).status,'setup_needed');
  state.tables.houses.push({id:id(21),org_id:org,farm_id:id(20),name:'Empty house'});
  assert.equal((await read()).body.live.farms.find(f=>f.id===id(20)).status,'no_active_flock');
});
test('final Addis day consumption, returns and farm rankings share one qualified cost basis',async()=>{
  reset();state.tables.stock_ledger=[['issue',10],['return',2],['transfer_out',100]].map(([transaction_type,quantity],i)=>({id:id(30+i),org_id:org,farm_id:farm,warehouse_id:store,item_id:item,transaction_type,quantity,unit_cost:5,transaction_date:new Date(`${today}T23:59:00+03:00`).toISOString()}));
  const {body}=await read();assert.equal(body.financials.estimatedCost,40);assert.equal(body.rankings.farms[0].cost,40);assert.equal(body.financials.profit,-40);
  state.tables.stock_ledger[0].unit_cost=null;assert.equal((await read()).body.financials.profit,null);
});
test('warehouse-specific low stock does not net stores or invent zero-stock items',async()=>{
  reset();state.tables.operational_low_stock_balances=[{item_id:item,warehouse_id:store,quantity:2}];
  let {body}=await read();assert.equal(body.alerts.length,1);assert.match(body.alerts[0].context,/Store: 2 kg/);
  state.tables.operational_low_stock_balances=[];({body}=await read());assert.equal(body.alerts.length,0);
});
test('invalid periods and scope IDs fail before ledger reads; contradictory targets are denied',async()=>{
  for(const params of [{date_from:'2026-02-30'},{date_from:'2020-01-01'},{farm_id:'not-a-uuid'}]){reset();assert.equal((await read(params)).response.status,400);assert.equal(state.calls.length,0);}
  reset();assert.equal((await read({farm_id:id(90)})).response.status,403);assert.ok(!state.calls.some(call=>call.table==='stock_ledger'));
  reset();state.tables.farms.push({id:id(91),org_id:org,branch_id:branch,name:'Other farm'});state.tables.houses.push({id:id(92),org_id:org,farm_id:id(91),branch_id:branch,name:'Other house'});
  assert.equal((await read({farm_id:farm,house_id:id(92)})).response.status,403);assert.ok(!state.calls.some(call=>call.table==='stock_ledger'));
});
test('tenant scope, manager/Admin denial and approved support behavior remain at the route boundary',async()=>{
  for(const role of ['farm_manager','system_admin']){reset();state.ctx.role=role;assert.equal((await read()).response.status,403);assert.equal(state.calls.length,0);}
  reset();state.denied=401;assert.equal((await read()).response.status,401);assert.equal(state.calls.length,0);
  reset();state.ctx.role='system_admin';state.ctx.supportSessionId=id(70);assert.equal((await read()).response.status,200);
  reset();state.tables.daily_farm_records.push(record({id:id(80),org_id:id(90),total_eggs:999}));assert.equal((await read()).body.operations.eggs,80);
});
test('large histories paginate with stable ordering and action count is not a warning preview',async()=>{
  reset();state.tables.operational_action_inbox=Array.from({length:1205},(_,i)=>({id:id(100+i),org_id:org,farm_id:farm,status:'assigned'}));
  const {body}=await read();assert.equal(body.scorecard.actions.value,1205);
  const pages=state.calls.filter(call=>call.table==='operational_action_inbox');assert.equal(pages.length,3);assert.ok(pages.every(call=>call.ordering.some(order=>order.field==='id')));
});
test('source failures return a safe error, never database details or zero success',async()=>{
  reset();state.tables.cost_entries=new Error('private SQL password detail');const {response,body}=await read();assert.equal(response.status,500);assert.doesNotMatch(JSON.stringify(body),/private SQL|password/);
});

test('a valid 366-day period retains its equal-length comparison',async()=>{
  reset();const from=new Date(Date.parse(today)-365*86400000).toISOString().slice(0,10);
  const {response,body}=await read({date_from:from});assert.equal(response.status,200);assert.ok(body.meta.previous.dateTo<from);
});

test('complete work does not hide canonical performance warnings or missing targets',async()=>{
  reset();state.tables.operational_performance_warnings=[{flock_id:flock,farm_id:farm,kind:'mortality',state:'active',severity:'high',actual:3,target:1,flock_code:'Layer'}];
  let {body}=await read();assert.equal(body.live.recordsComplete,1);assert.equal(body.live.farms[0].status,'critical');assert.equal(body.live.batches[0].status,'critical');assert.equal(body.live.farmsNeedingAttention,1);assert.match(body.alerts[0].title,/Mortality/);
  state.tables.operational_performance_warnings[0].state='unavailable';({body}=await read());assert.equal(body.live.farms[0].status,'data_gap');assert.match(body.live.farms[0].nextAction,/targets/);
});

test('shared-store actions count for the company, inactive action states do not',async()=>{
  reset();state.tables.operational_action_inbox=[{id:id(81),org_id:org,farm_id:null,warehouse_id:store,status:'assigned'},{id:id(82),org_id:org,farm_id:farm,status:'resolved'}];
  assert.equal((await read()).body.scorecard.actions.value,1);
  assert.equal((await read({farm_id:farm})).body.scorecard.actions.value,1);
});

test('verified archival bounds historical coverage and does not create mortality',async()=>{
  reset();state.tables.flocks[0].placement_date=prior;state.tables.flocks[0].status='completed';state.tables.flocks[0].completed_at=`${prior}T15:00:00Z`;state.tables.flocks[0].current_count=0;
  state.tables.report_flock_locations[0].from_date=prior;
  state.tables.effective_cycle_clearances=[{org_id:org,flock_id:flock,closure_id:id(83)}];state.tables.batch_cycle_closures=[{id:id(83),org_id:org,completed_at:`${prior}T15:00:00Z`}];
  state.tables.daily_farm_records=[record({record_date:prior,closing_birds:0,other_removals:100})];
  const {body}=await read({date_from:prior});assert.equal(body.meta.recordCoverage,100);assert.equal(body.operations.mortality,0);assert.equal(body.operations.activeFlocks,0);assert.equal(body.live.recordsExpected,0);assert.equal(body.live.farms[0].status,'no_active_flock');
});

test('CRM counts include all rows and require a genuinely stale lead',async()=>{
  reset();const old=new Date(Date.parse(today)-8*86400000).toISOString();
  state.tables.leads=Array.from({length:1205},(_,i)=>({id:id(2000+i),org_id:org,pipeline_stage:i===0?'closed':'contacted',created_at:old,last_activity:i<2?null:new Date().toISOString()}));
  const {body}=await read();assert.equal(body.commercial.totalLeads,1205);assert.equal(body.commercial.staleLeads,1);assert.equal(body.commercial.conversionRate,0.08);
});

test('same-day turnover counts both operating identities but only the replacement is live',async()=>{
  reset();const replacement=id(84), original={...state.tables.flocks[0]};
  Object.assign(state.tables.flocks[0],{status:'completed',completed_at:`${today}T07:00:00Z`,current_count:0});
  state.tables.flocks.push({...original,id:replacement,flock_code:'Replacement'});
  state.tables.report_flock_locations.push({...state.tables.report_flock_locations[0],flock_id:replacement});
  state.tables.effective_cycle_clearances=[{org_id:org,flock_id:flock,closure_id:id(85)}];state.tables.batch_cycle_closures=[{org_id:org,id:id(85),completed_at:`${today}T07:00:00Z`}];
  state.tables.daily_farm_records=[record({closing_birds:0,other_removals:100}),record({id:id(86),flock_id:replacement})];
  const {body}=await read();assert.equal(body.operations.activeFlocks,1);assert.equal(body.operations.liveBirds,100);assert.equal(body.live.recordsExpected,2);assert.equal(body.operations.mortality,0);
});

test('daily evidence beyond 1000 rows remains reachable without truncating totals',async()=>{
  reset();const original=state.tables.flocks[0];
  state.tables.flocks=Array.from({length:1205},(_,i)=>({...original,id:id(4000+i),placement_date:prior,status:'completed',completed_at:`${prior}T15:00:00Z`,current_count:0}));
  state.tables.report_flock_locations=state.tables.flocks.map(f=>({flock_id:f.id,farm_id:farm,house_id:house,from_date:prior,to_date:null,verified:true}));
  state.tables.daily_farm_records=state.tables.flocks.map((f,i)=>record({id:id(6000+i),flock_id:f.id,record_date:prior}));
  state.tables.effective_cycle_clearances=state.tables.flocks.map(f=>({org_id:org,flock_id:f.id,closure_id:id(87)}));state.tables.batch_cycle_closures=[{org_id:org,id:id(87),completed_at:`${prior}T15:00:00Z`}];
  const {response,body}=await read({date_from:prior});assert.equal(response.status,200);assert.equal(body.operations.eggs,1205*80);assert.equal(body.meta.recordCoverage,100);
  assert.equal(state.calls.filter(c=>c.table==='daily_farm_records').length,3);
});
