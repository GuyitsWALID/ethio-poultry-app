import {createHash} from "node:crypto";
import {z} from "zod";
import {reportOperatingDate, validReportDate} from "../report-safety.ts";
import {CeoWorkspaceError, type CeoScope} from "./contracts.ts";

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const cursorSchema = z.object({version: z.literal(1), after: uuid, binding: z.string().regex(/^[a-f0-9]{64}$/), revision: z.string().regex(/^[a-f0-9]{64}$/)}).strict();
export const evidenceHash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export type CeoSelection = {scope: CeoScope; workDate: string; limit: number; detailFarmId?: string; cursor?: z.infer<typeof cursorSchema>};

export function parseCeoSelection(query: URLSearchParams, now: Date): CeoSelection {
  const workDate = query.get("work_date") ?? reportOperatingDate(now.toISOString())!;
  if (!validReportDate(workDate)) throw new CeoWorkspaceError("INVALID_WORK_DATE", 400);
  if (workDate !== reportOperatingDate(now.toISOString())) throw new CeoWorkspaceError("OPERATING_DAY_CHANGED", 409);
  if (["date_from", "date_to", "warehouse_id"].some(key => query.get(key))) throw new CeoWorkspaceError("CURRENT_DAY_SCOPE_REQUIRED", 400);
  const scope: CeoScope = {};
  for (const [key, param] of [["branchId", "branch_id"], ["farmId", "farm_id"], ["houseId", "house_id"], ["flockId", "flock_id"], ["batchId", "batch_id"]] as const) {
    const value = query.get(param);
    if (value) {if (!uuid.safeParse(value).success) throw new CeoWorkspaceError("INVALID_SCOPE", 400); scope[key] = value;}
  }
  const limit = Number(query.get("limit") ?? 20), detailFarmId = query.get("detail_farm_id") || undefined;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50 || detailFarmId && !uuid.safeParse(detailFarmId).success) throw new CeoWorkspaceError("INVALID_SELECTION", 400);
  let cursor: CeoSelection["cursor"];
  if (query.has("cursor")) {
    try {
      const raw = query.get("cursor")!;
      if (raw.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(raw)) throw new Error();
      cursor = cursorSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    } catch {throw new CeoWorkspaceError("INVALID_CURSOR", 400);}
  }
  return {scope, workDate, limit, detailFarmId, cursor};
}

export function cursorBinding(orgId: string, selection: CeoSelection) {
  return evidenceHash([orgId, selection.workDate, selection.scope, selection.limit]);
}
export function ceoCursor(after: string, binding: string, revision: string) {
  return Buffer.from(JSON.stringify({version: 1, after, binding, revision})).toString("base64url");
}
