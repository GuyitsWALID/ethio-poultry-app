import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {historyDb} from "./helpers/history-db.mjs";

const result=await build({entryPoints:["src/lib/ceo-workspace/queue-scope.server.ts"],bundle:true,write:false,platform:"node",format:"esm",plugins:[{name:"queue-transport",setup(b){
  b.onResolve({filter:/^(server-only|.*access-context)$/},a=>({path:a.path,namespace:"queue-test"}));
  b.onLoad({filter:/.*/,namespace:"queue-test"},a=>({contents:a.path==="server-only"?"":"export const governanceAdmin = {from:(...args)=>globalThis.__queueScope.from(...args)};"}));
}}]});
const {ceoQueueScope}=await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
test("queue scopes match farm-owned and shared branch stores without broadening invalid selections",async()=>{
  globalThis.__queueScope=historyDb({farms:[
    {id:"farmA",org_id:"org",branch_id:"branchA"},{id:"farmB",org_id:"org",branch_id:"branchB"},{id:"foreign",org_id:"other",branch_id:"branchA"},
  ],warehouses:[
    {id:"farmStore",org_id:"org",farm_id:"farmA",branch_id:"branchA"},
    {id:"otherFarmStore",org_id:"org",farm_id:"farmB",branch_id:"branchB"},
    {id:"shared",org_id:"org",farm_id:null,branch_id:"branchA"},
    {id:"emptyBranchStore",org_id:"org",farm_id:null,branch_id:"empty"},
    {id:"foreignStore",org_id:"other",farm_id:null,branch_id:"branchA"},
  ]});
  assert.deepEqual(await ceoQueueScope({orgId:"org"},"farmA","branchA"),{farms:new Set(["farmA"]),warehouses:new Set(["farmStore","shared"])});
  assert.deepEqual(await ceoQueueScope({orgId:"org"},"farmA","branchB"),{farms:new Set(),warehouses:new Set()});
  assert.deepEqual(await ceoQueueScope({orgId:"org"},undefined,"empty"),{farms:new Set(),warehouses:new Set(["emptyBranchStore"])});
  assert.deepEqual(await ceoQueueScope({orgId:"org"},"foreign"),{farms:new Set(),warehouses:new Set()});
});
