import {z} from "zod";

const id = z.string().uuid();
const cursorSchema = z.object({
  pending: z.boolean(),
  at: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/).refine(at => Number.isFinite(Date.parse(at))),
  id,
  farm: id.optional(),
  branch: id.optional(),
});
export type GovernanceCursor = z.infer<typeof cursorSchema>;
export const governancePageSize = 25;
export function parseGovernancePage(search: URLSearchParams) {
  const target = search.get("request_id"), token = search.get("cursor"), farm = search.get("farm_id");
  if (token && (target || token.length > 250 || !/^[A-Za-z0-9_-]+$/.test(token))) throw new SyntaxError("Invalid approval page");
  const selectedFarm=farm?id.parse(farm):undefined;
  const branch=id.nullable().parse(search.get("branch_id"))??undefined;
  const cursor=token?cursorSchema.parse(JSON.parse(Buffer.from(token,"base64url").toString("utf8"))):undefined;
  if(cursor&&(cursor.farm!==selectedFarm||cursor.branch!==branch))throw new SyntaxError("Approval scope changed");
  return {target:target?id.parse(target):undefined,farm:selectedFarm,branch,cursor};
}
export function governanceCursorFilter(cursor: GovernanceCursor) {
  return `requested_at.lt.${cursor.at},and(requested_at.eq.${cursor.at},id.gt.${cursor.id})`;
}
export function paginateGovernanceRows<T extends {id:string; status:string; requested_at:string}>(rows: T[], farm?:string, branch?:string) {
  const page = rows.slice(0, governancePageSize), last = page.at(-1);
  const nextCursor = rows.length > governancePageSize && last
    ? Buffer.from(JSON.stringify({pending: last.status === "pending", at: last.requested_at, id: last.id, farm, branch})).toString("base64url") : null;
  return {page, nextCursor};
}
