import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const state={};globalThis.__ceoPage=state;
const output=await build({entryPoints:['src/app/app/ceo/page.tsx'],bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react/jsx-runtime'],plugins:[{name:'page-boundaries',setup(b){
  b.onResolve({filter:/^(server-only|next-intl\/server)$|access-context$|components\/ceo\/ceo-status-workspace$/},a=>({path:a.path,namespace:'test'}));
  b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='server-only'?'':a.path==='next-intl/server'?`export const getLocale=async()=>'en';`:a.path.endsWith('access-context')?`export const getAccessContext=async()=>globalThis.__ceoPage.ctx;export const isAccessResponse=v=>v instanceof Response;export const governanceAdmin={from(){throw Error('Presentation must not read pilot flags')}};`:`import React from 'react';export const CeoStatusWorkspace=()=>React.createElement('div',null,'new-status');`,loader:'js'}));
}}]});
const compiled={exports:{}};new Function('require','module','exports',output.outputFiles[0].text)(createRequire(import.meta.url),compiled,compiled.exports);
const render=async()=>renderToStaticMarkup(await compiled.exports.default());
test('an authenticated CEO sees the replacement without consulting organization flags',async()=>{
  state.ctx={orgId:'org',role:'ceo',supportSessionId:null};
  assert.equal(await render(),'<div>new-status</div>');
});
test('expired sessions, farm managers and Admin without support do not render CEO status',async()=>{
  for(const ctx of [new Response(null,{status:401}),new Response(null,{status:503}),{role:'farm_manager'},{role:'system_admin'}]){
    state.ctx=ctx;const html=await render();assert.match(html,/role="alert"/);assert.doesNotMatch(html,/new-status/);
  }
});
test('existing approved support can inspect the replacement without gaining CEO authority',async()=>{
  state.ctx={orgId:'org',role:'system_admin',supportSessionId:'approved'};
  assert.equal(await render(),'<div>new-status</div>');
});
