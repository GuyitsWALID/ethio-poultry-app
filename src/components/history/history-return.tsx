"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {useTranslations} from "next-intl";
import {safeHistoryReturn} from "@/lib/history/contracts";
import {safeCeoReturn} from "@/lib/ceo-workspace/navigation";
import {useFarmScope} from "@/components/farm-scope-context";

export function HistoryReturn() {
  const query = useSearchParams(), t = useTranslations("History");
  const nav=useTranslations("CeoNavigation"),{role,ceoWorkspaceEnabled}=useFarmScope();
  const history=safeHistoryReturn(query.get("history_return"));
  const href=history??(role==="ceo"&&ceoWorkspaceEnabled?safeCeoReturn(query.get("ceo_return")):null);
  return href ? <div className="mx-4 mt-4 sm:mx-6 lg:mx-8"><Link href={href} className="inline-flex min-h-12 items-center rounded-lg border border-sand-300 bg-white px-4 font-semibold text-forest-900 underline underline-offset-4 visited:text-forest-600">{history?t("back"):nav("ceoReturn")}</Link></div> : null;
}
