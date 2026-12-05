import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ceoStatusError} from '../src/i18n/ceo-status-copy.ts';
import {formatOperationDateTime} from '../src/i18n/formats.ts';

const require=createRequire(import.meta.url);
const output=await build({entryPoints:['src/components/ceo/ceo-status-workspace.tsx'],bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',external:['react','react-dom','react/jsx-runtime'],plugins:[{name:'ui-context',setup(b){
  b.onResolve({filter:/^(next\/link|next\/navigation|next-intl)$|farm-scope-context$/},a=>({path:a.path,namespace:'test'}));
  b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='next/link'?`import React from 'react';export default function Link({children,...props}){return React.createElement('a',props,children)}`:a.path==='next/navigation'?`export const useRouter=()=>({push(){}});export const useSearchParams=()=>new URLSearchParams();`:a.path==='next-intl'?`export const useLocale=()=>globalThis.__ceoLocale;export const useTranslations=()=>Object.assign(key=>key==='status.assigned'?(globalThis.__ceoLocale==='am'?'ተመድቧል':'Assigned'):key,{has:()=>true});`:`export const useFarmScope=()=>({branches:[],farms:[]});`,loader:'js'}));
}}]});
const module={exports:{}};new Function('require','module','exports',output.outputFiles[0].text)(require,module,module.exports);
const {FarmRow,FarmDetail,CeoStatusWorkspace}=module.exports;
const farm={id:'private-farm-id',name:'Uno',branch:'Addis',manager:{name:'Manager'},state:'in_progress',blockers:[],operatingDay:'open',activeFlocks:1,applicableFlocks:1,liveBirds:100,work:{complete:1,required:5,percent:20},feed:{closed:0,expected:1},latestEvidenceAt:null};
const detail={farm,flocks:[{id:'private-flock-id',code:'Layer A',houseLabel:'House A',batchLabel:'Cycle A',openingBirds:null,feedActualKg:null,eggsWaterSummary:{totalEggs:null,waterLiters:20},tasks:[{code:'birds',required:true,applicable:true,state:'complete'},{code:'feeding',required:true,applicable:true,state:'not_started'},{code:'sales',required:false,applicable:true,state:'not_started'}]}],farmTasks:[{code:'review_finish',state:'not_started'}],dependencies:[{flockId:'private-flock-id',tasks:['feeding']}],actions:{items:[],total:0,hasMore:false}};
test('rows have explicit accessible disclosure, task denominators and distinct unavailable/no-work states',()=>{
  const html=renderToStaticMarkup(React.createElement(FarmRow,{farm,locale:'en',expanded:true,onToggle(){}}));
  assert.match(html,/aria-expanded="true"/);assert.match(html,/aria-controls="farm-private-farm-id"/);assert.match(html,/Hide farm details/);assert.match(html,/In progress/);assert.match(html,/1 \/ 5/);assert.match(html,/Evidence updated.*Unavailable/);assert.doesNotMatch(html,/Overdue|Urgent/);
  const empty=renderToStaticMarkup(React.createElement(FarmRow,{farm:{...farm,state:'no_active_flock',work:{complete:0,required:0,percent:null}},locale:'en',expanded:false,onToggle(){}}));
  assert.match(empty,/No required work/);assert.match(empty,/No active flock/);assert.doesNotMatch(empty,/100%/);
});
test('inline farm evidence links are exact, missing figures stay unavailable and CEO has no routine entry',()=>{
  const html=renderToStaticMarkup(React.createElement(FarmDetail,{detail,date:'2026-12-04',locale:'en'}));
  assert.match(html,/filter_page_history_farm=private-farm-id/);assert.match(html,/filter_page_history_flock=private-flock-id/);assert.match(html,/filter_page_history_from=2026-12-04/);assert.match(html,/href="\/app\/flocks\/private-flock-id"/);assert.match(html,/Record feeding/);assert.match(html,/Unavailable/);assert.doesNotMatch(html,/\/app\/today|Record sales|modal|dialog/);
});
test('new controls and evidence labels render in Amharic without translating names',()=>{
  globalThis.__ceoLocale='am';
  const html=renderToStaticMarkup(React.createElement(CeoStatusWorkspace));assert.match(html,/የዛሬ ሁኔታ/);assert.doesNotMatch(html,/Today’s status|Refresh status/);
  const row=renderToStaticMarkup(React.createElement(FarmRow,{farm,locale:'am',expanded:false,onToggle(){}}));assert.match(row,/Uno/);assert.match(row,/በሂደት ላይ/);assert.doesNotMatch(row,/View farm details|Unavailable/);
  const expanded=renderToStaticMarkup(React.createElement(FarmDetail,{detail,date:'2026-12-04',locale:'am'}));assert.match(expanded,/Layer A/);assert.match(expanded,/አይገኝም/);assert.doesNotMatch(expanded,/Required work|Recorded feed|Opening birds/);
});
test('action state and deadline explanations are bilingual; source titles and machine dates stay intact',()=>{
  const dueAt='2026-12-04T10:00:00Z';
  const sample={...detail,actions:{items:[{id:'action',title:'Original source title',status:'assigned',dueAt}],total:1,hasMore:false}};
  for(const [locale,status,overdue] of [['en','Assigned','Overdue'],['am','ተመድቧል','ጊዜው ያለፈ']]){
    globalThis.__ceoLocale=locale;
    const html=renderToStaticMarkup(React.createElement(FarmDetail,{detail:sample,date:'2026-12-04',locale,capturedAt:'2026-12-04T11:00:00Z'}));
    assert.ok(html.includes(status));assert.ok(html.includes(overdue));
    assert.ok(html.includes(formatOperationDateTime(dueAt,locale)));
    assert.match(html,/translate="no">Original source title/);assert.ok(html.includes(dueAt));
  }
});
test('inaccessible farm and new operating day have distinct localized recovery guidance',()=>{
  for(const am of [false,true]){
    for(const code of ['DETAIL_UNAVAILABLE','OPERATING_DAY_CHANGED','ACCESS_UNAVAILABLE']){
      assert.notEqual(ceoStatusError(code,am),ceoStatusError('SOURCE_UNAVAILABLE',am));
      assert.notEqual(ceoStatusError(code,true),ceoStatusError(code,false));
    }
  }
});
