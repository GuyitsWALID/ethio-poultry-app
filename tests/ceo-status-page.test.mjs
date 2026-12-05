import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const state={};globalThis.__ceoPage=state;
const output=await build({entryPoints:['src/app/app/ceo/page.tsx'],bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react/jsx-runtime'],plugins:[{name:'page-boundaries',setup(b){
  b.onResolve({filter:/^(server-only|next-intl\/server)$|access-context$|components\/(ceo\/(ceo-status-workspace|executive-control-tower)|farm-scope-filters)$/},a=>({path:a.path,namespace:'test'}));
  b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='server-only'?'':a.path==='next-intl/server'?`export const getLocale=async()=>'en';`:a.path.endsWith('access-context')?`export const getAccessContext=async()=>globalThis.__ceoPage.ctx;export const isAccessResponse=v=>v instanceof Response;export const governanceAdmin={from(){return {select(){return this},eq(){return this},async maybeSingle(){return globalThis.__ceoPage.organization}}}};`:`import React from 'react';export const CeoStatusWorkspace=()=>React.createElement('div',null,'new-status');export const ExecutiveControlTower=()=>React.createElement('div',null,'legacy-dashboard');export const FarmScopeFilters=()=>React.createElement('div',null,'legacy-period-filters');`,loader:'js'}));
}}]});
const module={exports:{}};new Function('require','module','exports',output.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
const render=async()=>renderToStaticMarkup(await module.exports.default());
function reset(){state.ctx={orgId:'org',role:'ceo',supportSessionId:null};state.organization={data:{today_workspace_enabled:true,simplified_ceo_workspace_enabled:true,today_pilot_accepted_at:'2020-01-01T00:00:00Z'},error:null};}
test('only current server rollout evidence selects the simplified page; disabled retains the old workspace',async()=>{
  reset();assert.equal(await render(),'<div>new-status</div>');
  for(const key of ['today_workspace_enabled','simplified_ceo_workspace_enabled','today_pilot_accepted_at']){reset();state.organization.data[key]=null;const html=await render();assert.match(html,/legacy-dashboard/);assert.match(html,/legacy-period-filters/);assert.doesNotMatch(html,/new-status/);}
  reset();state.organization.data.today_pilot_accepted_at='2999-01-01';assert.match(await render(),/legacy-dashboard/);
});
test('expired sessions, lost role and failed gate reads never render protected legacy or new status',async()=>{
  for(const mode of ['session','role','source','missing']){reset();if(mode==='session')state.ctx=new Response(null,{status:401});if(mode==='role')state.ctx.role='farm_manager';if(mode==='source')state.organization.error={message:'secret'};if(mode==='missing')state.organization.data=null;const html=await render();assert.match(html,/role="alert"/);assert.doesNotMatch(html,/legacy-dashboard|new-status|secret/);}
});
test('support keeps the legacy page presentation',async()=>{
  reset();state.ctx.role='system_admin';state.ctx.supportSessionId='approved';
  assert.match(await render(),/legacy-dashboard/);
});
