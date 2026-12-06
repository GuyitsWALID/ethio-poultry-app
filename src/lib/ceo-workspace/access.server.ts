import "server-only";
import {cache} from "react";
import {governanceAdmin, type AccessContext} from "../access-context";
import {CeoWorkspaceError} from "./contracts";

const readRollout = cache(async (orgId: string) => {
  const {data, error} = await governanceAdmin.from("organizations")
    .select("today_workspace_enabled,simplified_ceo_workspace_enabled,today_pilot_accepted_at").eq("id", orgId).maybeSingle();
  if (error) throw new CeoWorkspaceError("SOURCE_UNAVAILABLE", 503);
  if (!data) throw new CeoWorkspaceError("SCOPE_UNAVAILABLE", 403);
  return data;
});
export async function ceoRollout(ctx: AccessContext, now = new Date()) {
  if (ctx.role !== "ceo" && !ctx.supportSessionId) throw new CeoWorkspaceError("ROLE_NOT_ALLOWED", 403);
  const data = await readRollout(ctx.orgId);
  // Activation still requires the separately reviewed Task 7 evidence boundary.
  const accepted = Date.parse(data.today_pilot_accepted_at ?? "");
  return {todayWorkspaceEnabled:Boolean(data.today_workspace_enabled),
    ceoWorkspaceEnabled:Boolean(data.today_workspace_enabled && data.simplified_ceo_workspace_enabled && Number.isFinite(accepted) && accepted <= now.getTime())};
}
export async function ceoStatusEnabled(ctx: AccessContext, now = new Date()) {
  return (await ceoRollout(ctx,now)).ceoWorkspaceEnabled;
}
