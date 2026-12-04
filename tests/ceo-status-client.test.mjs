import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/lib/ceo-workspace/client.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {statusQuery,statusHref,statusListKey,statusHandoffs,latestStatusRequest}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const fixture={schemaVersion:1,meta:{workDate:'2026-12-04'},farms:[]};
test('explicit URL scope wins over legacy filters, including explicit clear and exact targets',()=>{
  assert.equal(statusQuery('ceo_farm=new&filter_farmId=old&ceo_house=exact&ceo_detail_farm_id=selected&ceo_cursor=page'),'farm_id=new&house_id=exact&cursor=page&detail_farm_id=selected');
  assert.equal(statusQuery('ceo_farm=&filter_farmId=old&filter_dateFrom=1990-01-01'),'');
  assert.equal(statusQuery('filter_houseId=bad-target'),'house_id=bad-target');
  assert.equal(statusListKey('farm_id=new&detail_farm_id=selected&cursor=page'),'farm_id=new&cursor=page');
});
test('scope changes clear incompatible targets and paging without losing finding context',()=>{
  const href=statusHref('filter_houseId=old&ceo_flock=old&ceo_cursor=old&ceo_detail_farm_id=old&finding=keep',{branch:'branch',farm:'farm'},true);
  const params=new URL(href,'http://local').searchParams;
  assert.equal(params.get('finding'),'keep');assert.equal(params.get('ceo_branch'),'branch');assert.equal(params.get('ceo_farm'),'farm');
  for(const key of ['filter_houseId','ceo_cursor','ceo_detail_farm_id'])assert.equal(params.has(key),false);
  assert.equal(params.get('ceo_flock'),'');assert.equal(statusQuery(`${params}&filter_flockId=stale`).includes('flock_id'),false);
  assert.equal(statusHref('ceo_farm=farm',{detail_farm_id:'selected'}),'/app/ceo?ceo_farm=farm&ceo_detail_farm_id=selected');
});
test('historical scope is handed to History and Performance, never sent as today evidence',()=>{
  const search='ceo_farm=farm&ceo_house=house&filter_dateFrom=2026-10-01&filter_dateTo=2026-10-30';
  const links=statusHandoffs(search,'2026-12-04');
  assert.match(links.history,/filter_page_history_from=2026-10-01/);assert.match(links.history,/filter_page_history_house=house/);
  assert.match(links.performance,/filter_page_dateTo=2026-10-30/);assert.match(links.performance,/filter_houseId=house/);
  assert.equal(statusQuery(search),'farm_id=farm&house_id=house');
  assert.match(statusHandoffs('filter_dateFrom=bad','2026-12-04').history,/filter_page_history_from=2026-12-04/);
  assert.equal(statusHandoffs('ceo_branch=branch','2026-12-04').history,null);
  assert.doesNotMatch(statusHandoffs('ceo_branch=branch&ceo_farm=farm','2026-12-04').history,/history_branch/);
});
test('latest request wins even when transport ignores abort; only current finally settles',async()=>{
  const request=latestStatusRequest(), events=[], pending=[];
  const transport=(url,options)=>new Promise(resolve=>pending.push({url,options,resolve}));
  const first=request.run('/first',(...e)=>events.push(['first',...e]),transport);
  const second=request.run('/second',(...e)=>events.push(['second',...e]),transport);
  assert.equal(pending[0].options.signal.aborted,true);assert.equal(pending[1].options.cache,'no-store');
  pending[1].resolve(Response.json({...fixture,farms:[{name:'New scope'}]}));await second;
  pending[0].resolve(Response.json({...fixture,farms:[{name:'Old scope'}]}));await first;
  assert.equal(events.filter(e=>!e[3]).length,1);assert.equal(events.at(-1)[1].farms[0].name,'New scope');
});
test('denied, expired, feature-disabled and failed reads clear protected values and finish loading; retry recovers',async()=>{
  for(const [status,code] of [[401,'AUTH_REQUIRED'],[403,'ACCESS_DENIED'],[404,'FEATURE_DISABLED'],[503,'SOURCE_UNAVAILABLE']]){
    const request=latestStatusRequest(),events=[];
    await request.run('/read',(...e)=>events.push(e),async()=>Response.json({code},{status}));
    assert.deepEqual(events.at(-1),[null,code,false]);
    await request.run('/retry',(...e)=>events.push(e),async()=>Response.json(fixture));
    assert.deepEqual(events.at(-1),[fixture,null,false]);
  }
});
test('invalid responses, network failure and unmount cannot leave a settled request loading or leak data',async()=>{
  const request=latestStatusRequest(),events=[];
  await request.run('/invalid',(...e)=>events.push(e),async()=>Response.json({}));
  assert.deepEqual(events.at(-1),[null,'SOURCE_UNAVAILABLE',false]);
  await request.run('/offline',(...e)=>events.push(e),async()=>{throw Error('offline')});
  assert.deepEqual(events.at(-1),[null,'offline',false]);
  let finish;const pending=request.run('/unmount',(...e)=>events.push(e),()=>new Promise(resolve=>{finish=resolve}));
  request.cancel();const count=events.length;finish(Response.json(fixture));await pending;assert.equal(events.length,count);
});
