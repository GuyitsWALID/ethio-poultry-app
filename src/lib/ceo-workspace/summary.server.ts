import "server-only";
import {governanceAdmin, type AccessContext} from "../access-context";
import {readActionSummary, readGovernanceSummary, type WorkDatabase, type WorkScope} from "../work-summary";

// Scope must come from the authorized workspace reader, never directly from query parameters.
export async function loadCeoWorkSummary(ctx: AccessContext, scope: WorkScope, now = new Date()) {
  if (ctx.role !== "ceo" && !ctx.supportSessionId) throw new Error("CEO_ACCESS_REQUIRED");
  const db = governanceAdmin as unknown as WorkDatabase;
  const [actions, approvals] = await Promise.allSettled([
    readActionSummary(db, ctx, scope, now), readGovernanceSummary(db, ctx, scope, now),
  ]);
  return {
    schemaVersion: 1 as const,
    generatedAt: now.toISOString(),
    actions: actions.status === "fulfilled" ? {state: "available" as const, ...actions.value} : {state: "failed" as const},
    approvals: approvals.status === "fulfilled" ? {state: "available" as const, ...approvals.value} : {state: "failed" as const},
  };
}
