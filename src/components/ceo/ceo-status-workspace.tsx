"use client";

import Link from "next/link";
import {useRouter, useSearchParams} from "next/navigation";
import {useEffect, useMemo, useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import {useFarmScope} from "../farm-scope-context";
import {ceoStatusCopy, ceoStatusError, ceoStatusTerms} from "@/i18n/ceo-status-copy";
import {formatNumber, formatOperationDate, formatOperationDateTime} from "@/i18n/formats";
import {latestStatusRequest, statusHref, statusQuery, statusListKey, statusHandoffs} from "@/lib/ceo-workspace/client";
import type {CeoFarmDetail, CeoFarmStatus, CeoWorkspace} from "@/lib/ceo-workspace/contracts";
import {buildHistoryHref} from "@/lib/history/contracts";
import {ceoQueueHref,ceoActionHref,withCeoReturn} from "@/lib/ceo-workspace/navigation";
import type {ActionStatus} from "@/lib/action-desk-contract";

const control = "inline-flex min-h-12 max-w-full scroll-mt-24 touch-manipulation items-center justify-center rounded-lg border border-sand-200 px-4 py-2 text-sm font-semibold hover:border-forest-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:opacity-50";
const day = () => new Intl.DateTimeFormat("en-CA", {timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());

export function CeoStatusWorkspace() {
  const locale = useLocale() === "am" ? "am" : "en", c = ceoStatusCopy[locale];
  const search = useSearchParams().toString(), router = useRouter(), metadata = useFarmScope();
  const query = statusQuery(search), parsed = new URLSearchParams(query);
  const listKey = statusListKey(query), selected = parsed.get("detail_farm_id");
  const request = useMemo(() => latestStatusRequest(), []);
  const [attempt, setAttempt] = useState(0), [today, setToday] = useState(day);
  const [result, setResult] = useState<{key: string; data: CeoWorkspace | null; error: string | null; loading: boolean}>({key: "", data: null, error: null, loading: true});
  useEffect(() => {
    void request.run(`/api/ceo/workspace?${query}`, (data, error, loading) => setResult(previous => ({key: query, data: loading && statusListKey(previous.key) === listKey ? previous.data : data, error, loading})));
    return () => request.cancel();
  }, [query, listKey, attempt, today, request]);
  useEffect(() => {const timer = setInterval(() => setToday(day()), 60000); return () => clearInterval(timer);}, []);
  const data = statusListKey(result.key) === listKey && result.data?.meta.workDate === today ? result.data : null;
  const loading = result.key !== query || result.loading, error = result.key === query ? result.error : null;
  const navigate = (changes: Record<string, string>, reset = false) => router.push(statusHref(search, changes, reset), {scroll: false});
  const branch = parsed.get("branch_id") ?? "", farm = parsed.get("farm_id") ?? "";
  const detail = !loading && result.key === query && data?.detail?.farm.id === selected ? data.detail : null;
  const rows = data ? data.detail && selected === data.detail.farm.id && !data.farms.some(f => f.id === selected) ? [data.detail.farm, ...data.farms] : data.farms : [];
  const n = (value: number) => formatNumber(value, locale);
  const links = statusHandoffs(search, today);
  const returnTo = statusHref(search,{});
  const queueScope = {branchId:branch,farmId:farm||(["house_id","flock_id","batch_id"].some(key=>parsed.has(key)) ? data?.farms[0]?.id : undefined)};
  return <section aria-label={c.title} className="min-w-0 space-y-5 text-forest-900 [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-display text-3xl font-semibold">{c.title}</h1><p className="mt-2 max-w-2xl text-sm leading-6">{c.help}</p><p className="mt-1 text-sm">{formatOperationDate(`${today}T12:00:00+03:00`, locale)} · {c.addis}</p></div><button className={control} onClick={() => setAttempt(a => a + 1)} disabled={loading}>{c.refresh}</button></header>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-1 gap-2 text-sm sm:max-w-xs">{c.branch}<select className={`${control} w-full bg-white`} value={branch} onChange={e => navigate({branch: e.target.value}, true)}><option value="">{c.all}</option>{branch && !metadata.branches.some(b => b.id === branch) ? <option value={branch}>{c.unavailable}</option> : null}{metadata.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="grid min-w-0 flex-1 gap-2 text-sm sm:max-w-xs">{c.farm}<select className={`${control} w-full bg-white`} value={farm} onChange={e => navigate({branch, farm: e.target.value}, true)}><option value="">{c.all}</option>{farm && !metadata.farms.some(f => f.id === farm) ? <option value={farm}>{c.unavailable}</option> : null}{metadata.farms.filter(f => !branch || f.branch_id === branch).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <button className={control} onClick={() => navigate({}, true)}>{c.clear}</button>
    </div>
    {["house_id", "flock_id", "batch_id"].some(key => parsed.has(key)) ? <p className="text-sm">{c.exact}</p> : null}
    <p className="text-sm">{c.past} {links.history ? null : c.historyFarm}</p>
    <nav aria-label={c.overviewLinks} className="flex flex-wrap gap-3">
      {links.history ? <Link className={control} href={withCeoReturn(links.history,returnTo)}>{c.history}</Link> : null}
      <Link className={control} href={withCeoReturn(links.performance,returnTo)}>{c.performance}</Link>
    </nav>
    <div role="status" aria-atomic="true" className="text-sm">{loading ? c.loading : data ? <>{detail ? <span className="sr-only">{c.detailReady}: {detail.farm.name}. </span> : null}{c.evidence}: {formatOperationDateTime(data.meta.generatedAt, locale)}</> : null}</div>
    {error ? <div role="alert" className="space-y-3 rounded-xl border border-ember-500 bg-white p-5"><p>{ceoStatusError(error, locale === "am")}</p><button className={control} onClick={() => setAttempt(a => a + 1)}>{c.retry}</button>{parsed.has("cursor") ? <button className={`${control} ml-2`} onClick={() => navigate({cursor: ""})}>{c.first}</button> : null}</div> : null}
    {data ? <>
      {data.meta.managerTodayEnabled===false ? <p className="rounded-xl border border-sand-200 bg-white p-4 text-sm">{c.managerTodayOff}</p> : null}
      <section aria-label={c.title} className="rounded-xl bg-forest-900 p-5 text-sand-50"><dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">{[[c.operating, data.summary.operatingFarms], [c.complete, `${n(data.summary.requiredWorkCompleteFarms)} / ${n(data.summary.operatingFarms)}`], [c.unfinished, data.summary.unfinishedFarms], [c.blocked, data.summary.setupBlockedFarms]].map(([label, value]) => <div key={label}><dt className="text-sm text-sand-100">{label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{typeof value === "number" ? n(value) : value}</dd></div>)}</dl><p className="mt-5 border-t border-white/20 pt-3 text-sm">{c.noFlocks}: {n(data.summary.noActiveFlockFarms)} · {c.closed}: {n(data.summary.closedFarms)} · {c.locked}: {n(data.summary.lockedFarms)}</p></section>
      <nav className="flex flex-wrap gap-3" aria-label={c.attention}><Link className={control} href={withCeoReturn(ceoQueueHref("attention",queueScope,true),returnTo)}>{c.overdue}: {data.queues.actions.state === "available" ? n(data.queues.actions.overdue) : c.unavailable}</Link><Link className={control} href={withCeoReturn(ceoQueueHref("approvals",queueScope,true),returnTo)}>{c.decisions}: {data.queues.approvals.state === "available" ? n(data.queues.approvals.pending) : c.unavailable}</Link><Link className={control} href={withCeoReturn(links.performance,returnTo)}>{c.performance}</Link></nav>
      <section className="overflow-hidden rounded-xl border border-sand-200 bg-white" aria-busy={loading}>
        {!rows.length ? <p className="p-6">{c.empty}</p> : rows.map(row => <article key={row.id} className="border-b border-sand-200 last:border-0"><FarmRow farm={row} locale={locale} expanded={selected === row.id} onToggle={() => navigate({detail_farm_id: selected === row.id ? "" : row.id})}/><div id={`farm-${row.id}`} role="region" aria-labelledby={`farm-name-${row.id}`} hidden={selected !== row.id} className="border-t border-sand-200 bg-sand-50 p-4 sm:p-6">{selected === row.id ? detail ? <FarmDetail detail={detail} returnTo={returnTo} date={data.meta.workDate} capturedAt={data.meta.generatedAt} locale={locale}/> : <p>{c.loading}</p> : null}</div></article>)}
      </section>
      <footer className="flex flex-wrap items-center gap-3"><p className="mr-auto text-sm">{c.shown}: {n(data.farms.length)} / {n(data.page.total)}</p>{parsed.has("cursor") ? <button className={control} onClick={() => navigate({cursor: "", detail_farm_id: ""})}>{c.first}</button> : null}{data.page.nextCursor ? <button className={control} disabled={loading} onClick={() => navigate({cursor: data.page.nextCursor!, detail_farm_id: ""})}>{c.next}</button> : null}</footer>
      <nav className="flex flex-wrap gap-3 border-t border-sand-200 pt-4"><Link className={control} href={`/app/flocks?filter_view=1&filter_farmId=${encodeURIComponent(farm)}&filter_branchId=${encodeURIComponent(branch)}`}>{c.cycles}</Link><Link className={control} href="/app/crm">{c.commercial}</Link></nav>
    </> : null}
  </section>;
}

export function FarmRow({farm, locale, expanded, onToggle}: {farm: CeoFarmStatus; locale: "en" | "am"; expanded: boolean; onToggle: () => void}) {
  const c = ceoStatusCopy[locale], terms = ceoStatusTerms[locale], n = (v: number) => formatNumber(v, locale);
  return <div className="p-4 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 id={`farm-name-${farm.id}`} translate="no" className="text-lg font-semibold">{farm.name}</h2><p className="text-sm">{farm.branch} · {c.manager}: {farm.manager?.name ?? c.unassigned}</p></div><span className={`rounded-md px-3 py-2 text-sm font-semibold ${farm.state === "complete" ? "bg-leaf-500/15 text-forest-900" : farm.state === "blocked" || farm.state === "setup_needed" ? "bg-amber-500/15 text-forest-900" : "bg-sand-100"}`}>{terms[farm.state]}</span></div>
    <dl className="my-4 grid grid-cols-2 gap-4 text-sm lg:grid-cols-4"><div><dt>{c.work}</dt><dd className="font-semibold">{farm.work.required ? `${n(farm.work.complete)} / ${n(farm.work.required)}` : c.noWork}</dd></div><div><dt>{c.flocks}</dt><dd className="font-semibold">{n(farm.applicableFlocks)} / {n(farm.activeFlocks)}</dd></div><div><dt>{c.birds}</dt><dd className="font-semibold">{n(farm.liveBirds)}</dd></div><div><dt>{c.feed}</dt><dd className="font-semibold">{n(farm.feed.closed)} / {n(farm.feed.expected)}</dd></div></dl>
    {farm.blockers.length ? <ul className="mb-3 list-inside list-disc text-sm">{farm.blockers.map(b => <li key={b}>{terms[b] ?? c.unavailable}</li>)}</ul> : null}
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{c.day}: {farm.operatingDay === "open" ? c.open : farm.operatingDay === "closed" ? c.closedDay : c.lockedDay}<br/>{c.updated}: {farm.latestEvidenceAt ? formatOperationDateTime(farm.latestEvidenceAt, locale) : c.unavailable}</p><button className={control} aria-expanded={expanded} aria-controls={`farm-${farm.id}`} aria-describedby={`farm-name-${farm.id}`} onClick={onToggle}>{expanded ? c.hide : c.view}<span aria-hidden className="ml-3">{expanded ? "−" : "+"}</span></button></div>
  </div>;
}

export function FarmDetail({detail, date, locale, returnTo,capturedAt}: {detail: CeoFarmDetail; date: string; locale: "en" | "am"; returnTo?:string;capturedAt?:string}) {
  const c = ceoStatusCopy[locale], terms = ceoStatusTerms[locale], n = (v: number | null) => v == null ? c.unavailable : formatNumber(v, locale);
  const notifications = useTranslations("Notifications");
  const actionStatus=(status:ActionStatus)=>{
    const key=`status.${status}` as const;
    return notifications.has(key)?notifications(key):c.unavailable;
  };
  const link = (href:string) => withCeoReturn(href,returnTo);
  const history = (flock = "") => link(buildHistoryHref({farm: detail.farm.id, flock, from: date, to: date}));
  return <div className="space-y-5"><nav className="flex flex-wrap gap-3"><Link className={control} href={history()}>{c.history}</Link><Link className={control} href={link(ceoQueueHref("attention",{farmId:detail.farm.id}))}>{c.attention}</Link><Link className={control} href={link(`/app/reports?filter_view=1&filter_farmId=${encodeURIComponent(detail.farm.id)}`)}>{c.performance}</Link></nav>
    {detail.flocks.map(flock => <section key={flock.id} className="border-t border-sand-200 pt-4"><h3 className="font-semibold">{flock.code}</h3><p className="text-sm">{flock.houseLabel} · {flock.batchLabel ?? c.unavailable}</p><dl className="my-3 grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">{[[c.opening, flock.openingBirds], [c.feedKg, flock.feedActualKg], [c.eggs, flock.eggsWaterSummary.totalEggs], [c.water, flock.eggsWaterSummary.waterLiters]].map(([label, value]) => <div key={String(label)}><dt>{label}</dt><dd className="font-semibold">{n(value as number | null)}</dd></div>)}</dl><h4 className="text-sm font-semibold">{c.tasks}</h4><ul className="my-2 grid gap-2 text-sm sm:grid-cols-2">{flock.tasks.filter(t => t.required && t.applicable).map(task => <li key={task.code}>{terms[task.code] ?? c.unavailable}: <strong>{terms[task.state] ?? c.unavailable}</strong></li>)}</ul><div className="flex flex-wrap gap-3"><Link className={control} href={history(flock.id)}>{c.history}</Link><Link className={control} href={link(`/app/flocks/${encodeURIComponent(flock.id)}`)}>{c.flock}</Link></div></section>)}
    {detail.farmTasks.length ? <section className="border-t border-sand-200 pt-4"><h3 className="font-semibold">{c.finish}</h3>{detail.farmTasks.map(task => <p className="mt-2 text-sm" key={task.code}>{terms[task.code] ?? c.unavailable}: {terms[task.state] ?? c.unavailable}</p>)}{detail.dependencies.some(d => d.tasks.length) ? <p className="mt-2 text-sm">{c.dependencies}</p> : null}</section> : null}
    <section className="border-t border-sand-200 pt-4"><h3 className="font-semibold">{c.actions} ({n(detail.actions.total)})</h3>{detail.actions.items.length ? <ul className="divide-y divide-sand-200">{detail.actions.items.map(action => <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={action.id}><Link className={`${control} max-w-full break-words text-left`} href={link(ceoActionHref(action.id))}><span translate="no">{action.title}</span></Link><span className="text-sm">{c.status}: {actionStatus(action.status)} · {c.due}: <time dateTime={action.dueAt}>{formatOperationDateTime(action.dueAt, locale)}</time>{capturedAt && Date.parse(action.dueAt) < Date.parse(capturedAt) ? ` · ${c.overdueAction}` : null}</span></li>)}</ul> : <p className="mt-2 text-sm">{c.noActions}</p>}{detail.actions.hasMore ? <p className="text-sm">{c.moreActions}</p> : null}</section>
  </div>;
}
