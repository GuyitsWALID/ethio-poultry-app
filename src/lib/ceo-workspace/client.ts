import type {CeoWorkspace} from "./contracts";
import {buildHistoryHref, validHistoryDate} from "../history/contracts";

const scopes = ["branch", "farm", "house", "flock", "batch"] as const;
export function statusListKey(query: string) {
  const params = new URLSearchParams(query); params.delete("detail_farm_id"); return params.toString();
}
export function statusQuery(search: string) {
  const source = new URLSearchParams(search), query = new URLSearchParams();
  for (const key of scopes) {
    const value = source.get(`ceo_${key}`) ?? source.get(`filter_${key}Id`);
    if (value) query.set(`${key}_id`, value);
  }
  for (const key of ["cursor", "detail_farm_id"]) if (source.get(`ceo_${key}`)) query.set(key, source.get(`ceo_${key}`)!);
  return query.toString();
}
export function statusHref(search: string, changes: Record<string, string>, reset = false) {
  const query = new URLSearchParams(search);
  if (reset) {
    for (const key of scopes) {query.set(`ceo_${key}`, ""); query.delete(`filter_${key}Id`);}
    query.delete("ceo_cursor"); query.delete("ceo_detail_farm_id");
  }
  for (const [key, value] of Object.entries(changes)) query.set(`ceo_${key}`, value);
  return `/app/ceo?${query}`;
}
export function statusHandoffs(search: string, today: string) {
  const source = new URLSearchParams(search), scope = new URLSearchParams(statusQuery(search));
  const from = source.get("filter_page_dateFrom") ?? source.get("filter_dateFrom") ?? today;
  const to = source.get("filter_page_dateTo") ?? source.get("filter_dateTo") ?? today;
  const period = validHistoryDate(from) && validHistoryDate(to) && from <= to ? {from, to} : {from: today, to: today};
  const targets = Object.fromEntries(scopes.map(key => [key, scope.get(`${key}_id`) ?? ""]));
  const performance = new URLSearchParams({filter_view: "1", filter_page_dateFrom: period.from, filter_page_dateTo: period.to});
  for (const key of scopes) performance.set(`filter_${key}Id`, targets[key]);
  const {farm, house, flock, batch} = targets;
  return {history: targets.branch && !farm && !house && !flock && !batch ? null : buildHistoryHref({farm, house, flock, batch, ...period}), performance: `/app/reports?${performance}`};
}

// One request owner for automatic loads, manual refresh and retries alike.
export function latestStatusRequest() {
  let controller: AbortController | null = null;
  return {
    cancel() {controller?.abort();},
    async run(url: string, receive: (data: CeoWorkspace | null, error: string | null, loading: boolean) => void, transport = fetch) {
      controller?.abort();
      const current = new AbortController(); controller = current;
      receive(null, null, true);
      let data: CeoWorkspace | null = null, error: string | null = null;
      try {
        const response = await transport(url, {signal: current.signal, cache: "no-store"});
        const body = await response.json();
        if (!response.ok) throw new Error(response.status === 401 ? "AUTH_REQUIRED" : response.status === 403 ? "ACCESS_DENIED" : body.code || "SOURCE_UNAVAILABLE");
        if (body.schemaVersion !== 1 || !body.meta || !Array.isArray(body.farms)) throw new Error("SOURCE_UNAVAILABLE");
        data = body;
      } catch (failure) {
        error = failure instanceof Error ? failure.message : "SOURCE_UNAVAILABLE";
      } finally {
        if (!current.signal.aborted && current === controller) receive(data, error, false);
      }
    },
  };
}
