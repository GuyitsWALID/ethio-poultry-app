import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {parseGovernancePage, paginateGovernanceRows, governanceCursorFilter} from "../src/lib/governance-pagination.ts";

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
test("pending-first keyset traverses more than 250 equal-time requests without losing the phase boundary",()=>{
  const rows=Array.from({length:305},(_,i)=>({id:id(i),status:i<251?"pending":"applied",requested_at:"2026-12-05T01:02:03.123456+00:00"}));
  let cursor;const seen=[];
  do{
    const eligible=rows.filter(row=>!cursor || (row.status==="pending")===cursor.pending&&row.id>cursor.id || cursor.pending&&row.status!=="pending");
    const result=paginateGovernanceRows(eligible.slice(0,26));seen.push(...result.page);
    cursor=result.nextCursor?parseGovernancePage(new URLSearchParams({cursor:result.nextCursor})).cursor:undefined;
    if(cursor)assert.match(governanceCursorFilter(cursor),/requested_at.eq.2026-12-05T01:02:03.123456\+00:00/);
  }while(cursor);
  assert.deepEqual(seen,rows);
});
test("exact IDs and cursors reject malformed or ambiguous queries",()=>{
  assert.equal(parseGovernancePage(new URLSearchParams({request_id:id(1)})).target,id(1));
  for(const params of [{request_id:"unknown"},{cursor:"bogus"},{cursor:"e30",request_id:id(1)},{farm_id:"bad"}]){
    assert.throws(()=>parseGovernancePage(new URLSearchParams(params)));
  }
});
test("an approval cursor cannot be replayed at another farm or branch",()=>{
  const rows=Array.from({length:26},(_,i)=>({id:id(i),status:"pending",requested_at:"2026-12-05T01:02:03Z"}));
  const {nextCursor:cursor}=paginateGovernanceRows(rows,id(301),id(401));
  assert.equal(parseGovernancePage(new URLSearchParams({cursor,farm_id:id(301),branch_id:id(401)})).cursor.branch,id(401));
  assert.throws(()=>parseGovernancePage(new URLSearchParams({cursor,farm_id:id(301),branch_id:id(402)})));
});
test("exact reads share the authorized tenant query and only load supporting evidence for returned IDs",async()=>{
  const code=await readFile(new URL("../src/lib/governance-workflow.ts",import.meta.url),"utf8");
  const desk=code.slice(code.indexOf("export async function loadGovernanceDesk"),code.indexOf("export async function refreshGovernanceRequestContext"));
  assert.match(desk,/select\("\*"\).eq\("org_id",ctx.orgId\)/);
  assert.match(desk,/if\(visibility\)query=query.or\(visibility\)/);
  assert.match(desk,/base\(\).eq\("id",page.target\).maybeSingle\(\)/);
  assert.equal([...desk.matchAll(/eq\("org_id",ctx.orgId\).in\("request_id",ids\)/g)].length,2);
  assert.doesNotMatch(desk,/limit\(250\)/);
});
