import {actionReadFilter} from "./alert-pagination.ts";
import type {AccessContext} from "./access-context";

export type WorkScope = {farms: Set<string> | null; warehouses: Set<string> | null};
type CountResult = {count: number | null; error: unknown};
type CountQuery = PromiseLike<CountResult> & {
  eq(field: string, value: string): CountQuery;
  in(field: string, values: readonly string[]): CountQuery;
  is(field: string, value: null): CountQuery;
  lte(field: string, value: string): CountQuery;
  lt(field: string, value: string): CountQuery;
  gt(field: string, value: string): CountQuery;
  or(filter: string): CountQuery;
};
export type WorkDatabase = {from(table: string): {select(columns: string, options: {count: "exact"; head: true}): CountQuery}};
export const activeActionStatuses = ["open", "assigned", "acknowledged", "in_progress", "awaiting_verification", "escalated"];

async function exact(query: CountQuery) {
  const result = await query;
  if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0) throw new Error("WORK_SUMMARY_UNAVAILABLE");
  return result.count;
}

// Apply the same predicates to counts and lists, before either pagination or aggregation.
export function governanceVisibility(ctx: AccessContext, scope: WorkScope) {
  if (ctx.role === "ceo" || ctx.supportSessionId) return null;
  if (ctx.role !== "farm_manager" || scope.farms === null) throw new Error("WORK_SCOPE_REQUIRED");
  const assigned = actionReadFilter(scope)!;
  return `requested_by.eq.${ctx.userId},and(status.eq.approved,${assigned})`;
}

export function governanceScopeFilter(scope: WorkScope) {return actionReadFilter(scope);}

export async function readActionSummary(db: WorkDatabase, ctx: AccessContext, scope: WorkScope, now = new Date()) {
  if (ctx.role !== "ceo" && !ctx.supportSessionId && (ctx.role !== "farm_manager" || scope.farms === null)) throw new Error("WORK_SCOPE_REQUIRED");
  const filter = actionReadFilter(scope);
  const base = () => {
    let query = db.from("operational_action_inbox").select("id", {count: "exact", head: true}).eq("org_id", ctx.orgId).in("status", activeActionStatuses);
    if (filter) query = query.or(filter);
    return query;
  };
  const [total, unassigned, mine, dueSoon, escalated, awaitingVerification, overdue] = await Promise.all([
    exact(base()), exact(base().is("owner_id", null)), exact(base().eq("owner_id", ctx.userId)),
    exact(base().lte("due_at", new Date(now.getTime() + 86400000).toISOString())),
    exact(base().eq("status", "escalated")), exact(base().eq("status", "awaiting_verification")),
    exact(base().lt("due_at", now.toISOString())),
  ]);
  return {total, unassigned, mine, dueSoon, escalated, awaitingVerification, overdue};
}

export async function readGovernanceSummary(db: WorkDatabase, ctx: AccessContext, scope: WorkScope, now = new Date()) {
  const visibility = governanceVisibility(ctx, scope), selection = governanceScopeFilter(scope);
  const base = () => {
    let query = db.from("governance_requests").select("id", {count: "exact", head: true}).eq("org_id", ctx.orgId);
    if (visibility) query = query.or(visibility);
    if (selection && (ctx.role === "ceo" || ctx.supportSessionId)) query = query.or(selection);
    return query;
  };
  const [pending, conflict, approvedUnapplied, expired, applied] = await Promise.all([
    exact(base().eq("status", "pending")), exact(base().eq("status", "conflict")),
    exact(base().eq("status", "approved").gt("approval_expires_at", now.toISOString())),
    exact(base().or(`status.eq.expired,and(status.eq.approved,or(approval_expires_at.is.null,approval_expires_at.lte.${now.toISOString()}))`)),
    exact(base().eq("status", "applied")),
  ]);
  return {pending, conflict, approvedUnapplied, expired, applied};
}
