import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {readActionSummary, readGovernanceSummary, governanceVisibility} from '../src/lib/work-summary.ts';
import {historyDb} from './helpers/history-db.mjs';

const ctx={orgId:'org',userId:'ceo',role:'ceo',supportSessionId:null};
const scope={farms:null,warehouses:null};
const now=new Date('2026-12-02T09:00:00Z');
const action=(overrides={})=>({id:'action',org_id:'org',farm_id:'farm',warehouse_id:null,status:'assigned',owner_id:null,due_at:'2026-12-03T09:00:00.000Z',...overrides});
const approval=(overrides={})=>({id:'approval',org_id:'org',farm_id:'farm',warehouse_id:null,status:'pending',requested_by:'manager',approval_expires_at:null,...overrides});

test('action summary is complete beyond the 50-row list and uses a fixed seven count reads',async()=>{
  for(const size of [1,50,1205]){
    const db=historyDb({operational_action_inbox:Array.from({length:size},(_,i)=>action({id:String(i),status:i===0?'awaiting_verification':'assigned'}))});
    const result=await readActionSummary(db,ctx,scope,now);
    assert.equal(result.total,size);assert.equal(result.unassigned,size);assert.equal(result.dueSoon,size);assert.equal(result.awaitingVerification,1);assert.equal(db.calls.length,7);
  }
});

test('resolved, foreign tenant and inaccessible sources cannot inflate scoped counts',async()=>{
  const db=historyDb({operational_action_inbox:[action(),action({id:'resolved',status:'resolved'}),action({id:'foreign',org_id:'other'}),action({id:'other',farm_id:'other'}),action({id:'shared',farm_id:null,warehouse_id:'shared',status:'escalated',owner_id:'manager',due_at:'2026-12-01T09:00:00Z'})]});
  const result=await readActionSummary(db,{...ctx,userId:'manager',role:'farm_manager'},{farms:new Set(['farm']),warehouses:new Set(['shared'])},now);
  assert.equal(result.total,2);assert.equal(result.mine,1);assert.equal(result.overdue,1);assert.equal(result.escalated,1);
  assert.equal((await readActionSummary(db,ctx,{farms:new Set(),warehouses:new Set()},now)).total,0);
});

test('older approvals beyond the 250-row cap count independently from applied work and action verification',async()=>{
  const rows=Array.from({length:350},(_,i)=>approval({id:String(i)}));
  rows.push(approval({id:'approved',status:'approved',approval_expires_at:'2026-12-03T09:00:00Z'}),approval({id:'applied',status:'applied'}),approval({id:'conflict',status:'conflict'}));
  const db=historyDb({governance_requests:rows});
  assert.deepEqual(await readGovernanceSummary(db,ctx,scope,now),{pending:350,conflict:1,approvedUnapplied:1,expired:0,applied:1});
  assert.equal(db.calls.length,5);
});

test('expired and malformed approvals never count as permission to apply; the read performs no expiry write',async()=>{
  const rows=[approval({status:'expired'}),approval({status:'approved',approval_expires_at:'2026-12-02T09:00:00.000Z'}),approval({status:'approved'})];
  const db=historyDb({governance_requests:rows});
  const result=await readGovernanceSummary(db,ctx,scope,now);assert.equal(result.expired,3);assert.equal(result.approvedUnapplied,0);
  assert.deepEqual(rows.map(r=>r.status),['expired','approved','approved']);
});

test('manager approval visibility is own requests or assigned approved work, matching the list predicate',async()=>{
  const manager={...ctx,userId:'manager',role:'farm_manager'};
  const selected={farms:new Set(['farm']),warehouses:new Set(['shared'])};
  const db=historyDb({governance_requests:[approval(),approval({id:'own',farm_id:'other',requested_by:'manager'}),approval({id:'other',requested_by:'someone'}),approval({id:'shared',farm_id:null,warehouse_id:'shared',requested_by:'someone',status:'approved',approval_expires_at:'2026-12-03T09:00:00Z'}),approval({id:'denied',farm_id:'other',requested_by:'someone',status:'approved',approval_expires_at:'2026-12-03T09:00:00Z'})]});
  const result=await readGovernanceSummary(db,manager,selected,now);assert.equal(result.pending,2);assert.equal(result.approvedUnapplied,1);
  assert.match(governanceVisibility(manager,selected),/requested_by.eq.manager, and|requested_by.eq.manager,and/);
  await assert.rejects(readActionSummary(db,manager,scope,now),/WORK_SCOPE_REQUIRED/);
  await assert.rejects(readGovernanceSummary(db,{...ctx,role:'system_admin'},scope,now),/WORK_SCOPE_REQUIRED/);
});

test('failed or missing counts are unavailable, never zero',async()=>{
  await assert.rejects(readActionSummary(historyDb({operational_action_inbox:new Error('source failed')}),ctx,scope,now),/WORK_SUMMARY_UNAVAILABLE/);
  const db={from:()=>{const q={then:resolve=>Promise.resolve({count:null,error:null}).then(resolve)};for(const key of ['select','eq','in','is','lte','lt','gt','or'])q[key]=()=>q;return q;}};
  await assert.rejects(readGovernanceSummary(db,ctx,scope,now));
});

test('existing list readers share summary predicates and the CEO summary never invokes mutation-capable desks',async()=>{
  const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');
  const actions=await read('src/lib/accountable-actions.ts'), governance=await read('src/lib/governance-workflow.ts'), summary=await read('src/lib/ceo-workspace/summary.server.ts');
  assert.match(actions,/activeStatuses = activeActionStatuses/);assert.match(actions,/readActionSummary\(db, ctx, ids\)/);
  assert.match(governance,/governanceVisibility\(ctx,accessible\)/);assert.match(governance,/readGovernanceSummary\(db,ctx,summaryScope\)/);
  assert.doesNotMatch(summary,/loadGovernanceDesk|expire_governance|refreshActionDesk|collectOperationalAlerts/);
});

test('CEO summary isolates source failures and uses twelve reads at 1, 10 and 50 farms',async()=>{
  const state={};globalThis.__workSummaryTest=state;
  const bundle=await build({entryPoints:['src/lib/ceo-workspace/summary.server.ts'],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',plugins:[{name:'summary-transport',setup(b){
    b.onResolve({filter:/^(server-only|.*access-context)$/},args=>({path:args.path,namespace:'summary-test'}));
    b.onLoad({filter:/.*/,namespace:'summary-test'},args=>({contents:args.path==='server-only'?'':'export const governanceAdmin={from:(...args)=>globalThis.__workSummaryTest.db.from(...args)};'}));
  }}]});
  const {loadCeoWorkSummary}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
  for(const size of [1,10,50]){
    const farms=Array.from({length:size},(_,i)=>`farm-${i}`);
    state.db=historyDb({operational_action_inbox:farms.map(farm_id=>action({id:farm_id,farm_id})),governance_requests:farms.map(farm_id=>approval({id:farm_id,farm_id}))});
    const result=await loadCeoWorkSummary(ctx,{farms:new Set(farms),warehouses:new Set()},now);
    assert.equal(result.schemaVersion,1);assert.equal(result.actions.total,size);assert.equal(result.approvals.pending,size);assert.equal(state.db.calls.length,12);
  }
  state.db=historyDb({operational_action_inbox:new Error('private source error'),governance_requests:[]});
  const partial=await loadCeoWorkSummary(ctx,scope,now);assert.deepEqual(partial.actions,{state:'failed'});assert.equal(partial.approvals.state,'available');assert.doesNotMatch(JSON.stringify(partial),/private source error/);
  state.db=historyDb({});await assert.rejects(loadCeoWorkSummary({...ctx,role:'farm_manager'},scope,now),/CEO_ACCESS_REQUIRED/);assert.equal(state.db.calls.length,0);
});
