import {CeoStatusWorkspace} from "@/components/ceo/ceo-status-workspace";
import {getAccessContext, isAccessResponse} from "@/lib/access-context";
import {ceoStatusError} from "@/i18n/ceo-status-copy";
import {getLocale} from "next-intl/server";

export default async function CeoOverview() {
  const locale = await getLocale();
  let error: string | null = null;
  try {
    const ctx = await getAccessContext({tenant: true});
    if (isAccessResponse(ctx)) error = ctx.status === 401 ? "AUTH_REQUIRED" : ctx.status === 403 ? "ACCESS_DENIED" : "SOURCE_UNAVAILABLE";
    else if (ctx.role!=="ceo" && !ctx.supportSessionId) error = "ACCESS_DENIED";
  } catch {error = "ACCESS_UNAVAILABLE";}
  if (error) return <p role="alert">{ceoStatusError(error, locale === "am")}</p>;
  return <CeoStatusWorkspace/>;
}
