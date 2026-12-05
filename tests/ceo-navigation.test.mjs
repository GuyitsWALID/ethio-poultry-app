import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {ceoPrimary,ceoPrimaryLabel,ceoQueueHref,ceoActionHref,safeCeoReturn,withCeoReturn,ceoInspectionHref} from "../src/lib/ceo-workspace/navigation.ts";

test("the CEO header and navigation share four primary destinations without swallowing setup routes",async()=>{
  assert.deepEqual(ceoPrimary.map(item=>item.href),["/app/ceo","/app/alerts","/app/reports","/app/governance"]);
  assert.equal(ceoPrimaryLabel("/app/analytics"),"performance");
  assert.equal(ceoPrimaryLabel("/app/ceo/setup"),undefined);
  for (const locale of ["en","am"]){
    const {Navigation,CeoNavigation}=JSON.parse(await readFile(new URL(`../messages/${locale}.json`,import.meta.url),"utf8"));
    for(const item of ceoPrimary)assert.ok(Navigation[item.navigationKey]??CeoNavigation[item.navigationKey]);
  }
});
test("CEO queue and inspection links carry exact scope, with a validated local return",()=>{
  const original=ceoInspectionHref("farm",{house:"house",flock:"flock"});
  const approval=new URL(withCeoReturn(ceoQueueHref("approvals",{farmId:"farm",branchId:"branch"},true),original),"https://local.invalid");
  assert.equal(approval.pathname,"/app/governance");
  assert.equal(approval.searchParams.get("queue_farm"),"farm");
  assert.equal(approval.searchParams.get("queue_branch"),"branch");
  assert.equal(approval.searchParams.get("filter_page_status"),"pending");
  assert.equal(safeCeoReturn(approval.searchParams.get("ceo_return")),original);
  assert.match(ceoQueueHref("attention",{},true),/queue_overdue=1/);
  assert.match(withCeoReturn(ceoActionHref("exact-action"),original),/action_id=exact-action.*#action-exact-action$/);
  assert.match(withCeoReturn("/app/reconciliation?finding=exact&history_return=keep#evidence",original),/finding=exact&history_return=keep.*#evidence$/);
  assert.match(withCeoReturn("/app/analytics?financial_period=exact&cost_entry=record",original),/financial_period=exact&cost_entry=record/);
  for(const unsafe of ["//evil.invalid/app/ceo?x=1","/app/ceo/setup?x=1","/app/alerts?x=1","/app/ceo?x=1#bad"]){
    assert.equal(safeCeoReturn(unsafe),null);
    assert.equal(withCeoReturn("/app/alerts",unsafe),"/app/alerts");
  }
});
test("CEO uses one navigation regardless of rollout flags; manager and Admin variants stay separate",async()=>{
  const read=path=>readFile(new URL(`../src/${path}`,import.meta.url),"utf8");
  const [sidebar,layout,api]=await Promise.all([read("components/app-sidebar.tsx"),read("app/app/layout.tsx"),read("lib/ceo-workspace/reader.server.ts")]);
  assert.match(sidebar,/viewerRole === "farm_manager".*todayWorkspaceEnabled/);
  assert.match(sidebar,/viewerRole === "ceo"\) return statusCeoNavSections/);
  assert.match(sidebar,/viewerRole === "system_admin"\) return ceoNavSections/);
  assert.match(layout,/select\("today_workspace_enabled"\)/);
  assert.doesNotMatch(sidebar+layout+api,/historyCeoNavSections|ceoWorkspaceEnabled|ceoRollout|ceoStatusEnabled/);
  assert.match(api,/ctx.role !== "ceo" && !ctx.supportSessionId/);
});
