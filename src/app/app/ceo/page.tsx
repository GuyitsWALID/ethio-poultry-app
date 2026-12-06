import { ExecutiveControlTower } from "@/components/ceo/executive-control-tower";
import { FarmScopeFilters } from "@/components/farm-scope-filters";
import {CeoStatusWorkspace} from "@/components/ceo/ceo-status-workspace";
import {getAccessContext, isAccessResponse} from "@/lib/access-context";
import {ceoStatusEnabled} from "@/lib/ceo-workspace/access.server";
import {CeoWorkspaceError} from "@/lib/ceo-workspace/contracts";
import {ceoStatusError} from "@/i18n/ceo-status-copy";
import {getLocale} from "next-intl/server";

export default async function AdminOverview() {
  const locale = await getLocale();
  let enabled = false, error: string | null = null;
  try {
    const ctx = await getAccessContext({tenant: true});
    if (isAccessResponse(ctx)) error = ctx.status === 401 ? "AUTH_REQUIRED" : ctx.status === 403 ? "ACCESS_DENIED" : "SOURCE_UNAVAILABLE";
    else if (ctx.role==="ceo") enabled = await ceoStatusEnabled(ctx);
    else if (!ctx.supportSessionId) error = "ACCESS_DENIED";
  } catch (failure) {error = failure instanceof CeoWorkspaceError ? failure.code : "SOURCE_UNAVAILABLE";}
  if (error) return <p role="alert">{ceoStatusError(error, locale === "am")}</p>;
  if (enabled) return <CeoStatusWorkspace/>;
  return <><FarmScopeFilters title="Command Center filters" showPeriod /><ExecutiveControlTower /></>;
}
