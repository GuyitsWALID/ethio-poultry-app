import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {ceoPrimary,ceoPrimaryLabel} from "../src/lib/ceo-workspace/navigation.ts";

test("the CEO header and navigation share four primary destinations without swallowing setup routes",async()=>{
  assert.deepEqual(ceoPrimary.map(item=>item.href),["/app/ceo","/app/alerts","/app/reports","/app/governance"]);
  assert.equal(ceoPrimaryLabel("/app/analytics"),"performance");
  assert.equal(ceoPrimaryLabel("/app/ceo/setup"),undefined);
  for (const locale of ["en","am"]){
    const {Navigation}=JSON.parse(await readFile(new URL(`../messages/${locale}.json`,import.meta.url),"utf8"));
    for(const item of ceoPrimary)assert.ok(Navigation[item.navigationKey]);
  }
});
test("CEO navigation is gated independently from manager and existing History navigation",async()=>{
  const read=path=>readFile(new URL(`../src/${path}`,import.meta.url),"utf8");
  const [sidebar,layout,api]=await Promise.all([read("components/app-sidebar.tsx"),read("app/app/layout.tsx"),read("lib/ceo-workspace/reader.server.ts")]);
  assert.match(sidebar,/viewerRole === "farm_manager".*todayWorkspaceEnabled/);
  assert.match(sidebar,/viewerRole === "ceo" && ceoWorkspaceEnabled\) return statusCeoNavSections/);
  assert.match(sidebar,/viewerRole === "ceo" && todayWorkspaceEnabled\) return historyCeoNavSections/);
  assert.match(sidebar,/viewerRole === "ceo" \|\| viewerRole === "system_admin"/);
  assert.match(layout,/await ceoRollout\(access\)/);
  assert.match(api,/await ceoStatusEnabled\(ctx, now\)/);
});
