import {getAccessContext, isAccessResponse} from "@/lib/access-context";
import {loadCeoWorkspace, ceoWorkspaceFailure} from "@/lib/ceo-workspace/reader.server";

const headers = {"Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store", Vary: "Cookie, Authorization"};
export async function GET(request: Request) {
  try {
    const ctx = await getAccessContext({tenant: true});
    if (isAccessResponse(ctx)) {
      if (ctx.status >= 500) return Response.json({code: "ACCESS_UNAVAILABLE", error: "Workspace access could not be checked."}, {status: ctx.status, headers});
      Object.entries(headers).forEach(([key, value]) => ctx.headers.set(key, value));
      return ctx;
    }
    return Response.json(await loadCeoWorkspace(ctx, new URL(request.url).searchParams), {headers});
  } catch (error) {
    const result = ceoWorkspaceFailure(error);
    return Response.json({code: result.code, error: result.message}, {status: result.status, headers});
  }
}
