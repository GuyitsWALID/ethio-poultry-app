import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any */
import {governanceAdmin, type AccessContext} from "../access-context";
import {readReportQuery} from "../report-pagination";
import {selectEvidenceScope, ReportEvidenceError, type EvidenceRow} from "../report-evidence";
import {actionReadFilter} from "../alert-pagination";
import {activeActionStatuses} from "../work-summary";
import {reportTimestampBounds} from "../report-safety";
import {deriveTodayWorkspace, type TodayWorkspaceData} from "../today-workspace/workspace";
import {loadCeoWorkSummary} from "./summary.server";
import {CEO_WORKSPACE_VERSION, CeoWorkspaceError, type CeoWorkspace, type CeoFarmStatus, type CeoBlocker, type CeoFarmDetail} from "./contracts";
import {ceoCursor, cursorBinding, evidenceHash, parseCeoSelection} from "./selection";

type Row = EvidenceRow;
const db = governanceAdmin as any;
const numeric = (value: unknown): number | null => value == null ? null : Number(value);
const priority = {blocked: 0, setup_needed: 1, in_progress: 2, not_started: 3, complete: 4, no_active_flock: 5};

export async function loadCeoWorkspace(ctx: AccessContext, query: URLSearchParams, now = new Date()): Promise<CeoWorkspace> {
  if (ctx.role !== "ceo" && !ctx.supportSessionId) throw new CeoWorkspaceError("ROLE_NOT_ALLOWED", 403);
  const selection = parseCeoSelection(query, now), {scope: input, workDate} = selection;
  const binding = cursorBinding(ctx.orgId, selection);
  if (selection.cursor && selection.cursor.binding !== binding) throw new CeoWorkspaceError("CURSOR_SCOPE_CHANGED", 400);
  const organization = await db.from("organizations").select("today_workspace_enabled,simplified_ceo_workspace_enabled,today_pilot_accepted_at").eq("id", ctx.orgId).maybeSingle();
  if (organization.error) throw new CeoWorkspaceError("SOURCE_UNAVAILABLE", 503);
  if (!organization.data) throw new CeoWorkspaceError("SCOPE_UNAVAILABLE", 403);
  // The existing database pilot guard still prohibits these values. Task 7 must
  // replace it with the reviewed evidence/release boundary before activation.
  if (!organization.data.today_workspace_enabled || !organization.data.simplified_ceo_workspace_enabled
    || !organization.data.today_pilot_accepted_at || !Number.isFinite(Date.parse(organization.data.today_pilot_accepted_at))
    || Date.parse(organization.data.today_pilot_accepted_at) > now.getTime()) throw new CeoWorkspaceError("FEATURE_DISABLED", 404);

  let sourceReads = 0;
  const table = (name: string, columns = "*") => db.from(name).select(columns).eq("org_id", ctx.orgId);
  const all = async (build: () => any): Promise<Row[]> => (await readReportQuery<Row>(() => {
    // Reserve headroom for twelve summary counts, auth, gate and two snapshots.
    if (++sourceReads > 26) throw new CeoWorkspaceError("NARROW_SCOPE_REQUIRED", 422);
    return build();
  }, 2000)).data;
  const bounds = reportTimestampBounds(workDate, workDate);
  const [branches, candidateFarms] = await Promise.all([
    all(() => {let q = table("branches", "id,org_id,name"); if (input.branchId) q = q.eq("id", input.branchId); return q.order("id");}),
    all(() => {let q = table("farms", "id,org_id,name,branch_id"); if (input.branchId) q = q.eq("branch_id", input.branchId); if (input.farmId) q = q.eq("id", input.farmId); return q.order("id");}),
  ]);
  const candidates = candidateFarms.map(f => String(f.id));
  if (candidates.length > 100) throw new CeoWorkspaceError("NARROW_SCOPE_REQUIRED", 422);
  const [houses, flocks] = await Promise.all([
    candidates.length ? all(() => {let q = table("houses", "id,org_id,name,farm_id,branch_id").in("farm_id", candidates); if (input.houseId) q = q.eq("id", input.houseId); return q.order("id");}) : [],
    candidates.length ? all(() => {
      let q = table("flocks", "id,org_id,flock_code,flock_type,farm_id,house_id,batch_id,placement_date,age_at_placement_days,initial_count,current_count,status,completed_at").in("farm_id", candidates)
        .lte("placement_date", workDate).or(`and(status.in.(active,quarantined),completed_at.is.null),and(completed_at.gte.${bounds.start},completed_at.lt.${bounds.end})`);
      if (input.houseId) q = q.eq("house_id", input.houseId);
      if (input.flockId) q = q.eq("id", input.flockId);
      if (input.batchId) q = q.eq("batch_id", input.batchId);
      return q.order("id");
    }) : [],
  ]);
  const batchIds = [...new Set([...flocks.flatMap(f => f.batch_id ? [String(f.batch_id)] : []), ...(input.batchId ? [input.batchId] : [])])];
  const batches = batchIds.length ? await all(() => table("batches", "id,org_id,batch_code,farm_id,house_id,branch_id").in("farm_id", candidates).in("id", batchIds).order("id")) : [];
  const targetFarms = [input.houseId ? houses.find(h => h.id === input.houseId)?.farm_id : undefined,
    input.flockId ? flocks.find(f => f.id === input.flockId)?.farm_id : undefined,
    input.batchId ? batches.find(b => b.id === input.batchId)?.farm_id : undefined].filter(value => value !== undefined);
  const farms = candidateFarms.filter(f => targetFarms.every(id => f.id === id));
  if (input.farmId && !farms.some(f => f.id === input.farmId)) throw new CeoWorkspaceError("SCOPE_UNAVAILABLE", 403);
  const authorized = selectEvidenceScope(ctx.orgId, false, farms, flocks, {dateFrom: workDate, dateTo: workDate, ...input}, {houses, batches, branches});
  const farmIds = authorized.farmIds;
  if (selection.detailFarmId && !farmIds.includes(selection.detailFarmId)) throw new CeoWorkspaceError("DETAIL_UNAVAILABLE", 404);
  const operatingFlocks = flocks.filter(f => authorized.flockIds.includes(String(f.id)) && String(f.placement_date) <= workDate
    && ((["active", "quarantined"].includes(String(f.status)) && !f.completed_at)
      || f.completed_at && Date.parse(String(f.completed_at)) >= Date.parse(bounds.start) && Date.parse(String(f.completed_at)) < Date.parse(bounds.end)));
  const flockIds = operatingFlocks.map(f => String(f.id));
  // Bound URL-based PostgREST predicates as well as returned rows and HTTP calls.
  if (farmIds.length > 100 || flockIds.length > 150) throw new CeoWorkspaceError("NARROW_SCOPE_REQUIRED", 422);
  const snapshot = async (): Promise<Row[]> => {
    if (!farmIds.length) return [];
    const {data, error} = await db.rpc("ceo_farm_resource_tokens", {p_actor: ctx.userId, p_org: ctx.orgId, p_day: workDate, p_farms: farmIds, p_flocks: flockIds});
    if (error) throw new CeoWorkspaceError(error.code === "40001" ? "EVIDENCE_CHANGED" : error.code === "42501" ? "SCOPE_UNAVAILABLE" : "SOURCE_UNAVAILABLE", error.code === "40001" ? 409 : error.code === "42501" ? 403 : 503);
    if (!Array.isArray(data) || data.length !== farmIds.length || new Set(data.map(row => row.farm_id)).size !== farmIds.length
      || data.some(row => !farmIds.includes(row.farm_id) || !row.tokens?.operating_revision || !Array.isArray(row.tokens.flocks))) throw new CeoWorkspaceError("SOURCE_UNAVAILABLE", 503);
    return data;
  };
  const before = await snapshot();
  const narrowed = Object.values(input).some(Boolean);
  const selectedBranches = [...new Set([...farms.map(f => String(f.branch_id)), ...(input.branchId ? [input.branchId] : [])])];
  const previousDay = new Date(Date.parse(workDate) - 86400000).toISOString().slice(0, 10);
  const flockRows = (name: string, columns: string, filter: (q: any) => any) => flockIds.length ? all(() => filter(table(name, columns).in("flock_id", flockIds)).order("id")) : Promise.resolve([] as Row[]);
  const farmRows = (name: string, columns: string, filter: (q: any) => any) => farmIds.length ? all(() => filter(table(name, columns).in("farm_id", farmIds)).order("id")) : Promise.resolve([] as Row[]);
  const [daily, closures, health, mortality, supplies, attestations, starts, days, scheduled, assignments, warehouses] = await Promise.all([
    flockRows("daily_farm_records", "id,flock_id,record_date,opening_birds,closing_birds,deaths,culls,transfers_in,transfers_out,other_removals,normal_eggs,broken_eggs,dirty_eggs,total_eggs,water_consumed_liters,updated_at", q => q.is("voided_at", null).gte("record_date", previousDay).lte("record_date", workDate)),
    flockRows("feed_day_closures", "id,flock_id,status,actual_feed_kg", q => q.eq("record_date", workDate)),
    flockRows("health_events", "id,flock_id", q => q.eq("event_date", workDate).is("voided_at", null)),
    flockRows("mortality_events", "id,flock_id", q => q.eq("record_date", workDate)),
    flockRows("stock_ledger", "id,flock_id", q => q.eq("source_kind", "daily_record_usage").gte("transaction_date", bounds.start).lt("transaction_date", bounds.end)),
    flockRows("daily_task_attestations", "id,flock_id,task_code,source_fingerprint", q => q.eq("work_date", workDate).is("superseded_at", null)),
    flockRows("flock_recording_starts", "id,flock_id,effective_date,live_birds", q => q.eq("effective_date", workDate)),
    farmRows("farm_operating_days", "id,farm_id,status,updated_at", q => q.eq("operating_date", workDate)),
    flockRows("scheduled_work_occurrences", "id,flock_id", q => q.eq("status", "pending").lte("due_date", workDate)),
    farmRows("user_farm_access", "id,farm_id,profile_id", q => q.is("revoked_at", null).lte("starts_at", now.toISOString()).or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)),
    narrowed || selection.detailFarmId ? all(() => {
      let q = table("warehouses", "id,farm_id,branch_id");
      if (!narrowed) q = q.eq("farm_id", selection.detailFarmId);
      else {
        const filters = [...(farmIds.length ? [`farm_id.in.(${farmIds.join(",")})`] : []), ...(selectedBranches.length ? [`and(farm_id.is.null,branch_id.in.(${selectedBranches.join(",")}))`] : [])];
        q = filters.length ? q.or(filters.join(",")) : q.eq("id", "00000000-0000-0000-0000-000000000000");
      }
      return q.order("id");
    }) : [],
  ]);
  if (warehouses.length > 150) throw new CeoWorkspaceError("NARROW_SCOPE_REQUIRED", 422);
  const profileIds = [...new Set(assignments.map(a => a.profile_id))];
  const profiles = profileIds.length ? await all(() => table("profiles", "id,full_name").in("id", profileIds).eq("role", "farm_manager").eq("is_active", true).order("id")) : [];
  const after = await snapshot();
  if (evidenceHash(before) !== evidenceHash(after)) throw new CeoWorkspaceError("EVIDENCE_CHANGED", 409);
  const farmMap = new Map(farms.map(f => [f.id, f])), branchMap = new Map(branches.map(b => [b.id, b.name]));
  const dataByFarm = new Map<string, TodayWorkspaceData>();
  const rows = farmIds.map<CeoFarmStatus>(farmId => {
    const farm = farmMap.get(farmId)!, members = operatingFlocks.filter(f => f.farm_id === farmId);
    const tokens = before.find(t => t.farm_id === farmId)!.tokens as {operating_revision: string; flocks: Row[]};
    if (tokens.flocks.length !== members.length || new Set(tokens.flocks.map(t => t.flock_id)).size !== members.length) throw new CeoWorkspaceError("EVIDENCE_CHANGED", 409);
    const day = days.find(d => d.farm_id === farmId), dayStatus = day?.status ?? "open";
    if (!["open", "closed", "locked"].includes(String(dayStatus))) throw new CeoWorkspaceError("SOURCE_UNAVAILABLE", 503);
    const data: TodayWorkspaceData = {organization: {todayWorkspaceEnabled: true}, profile: {preferredLocale: "en"}, farm: {id: farmId, name: String(farm.name)},
      operatingDay: {status: dayStatus as "open" | "closed" | "locked", revision: tokens.operating_revision}, assignedActionCount: 0,
      scheduledWork: members.map(f => ({flockId: String(f.id), pending: scheduled.filter(s => s.flock_id === f.id).length})),
      flocks: members.map(f => {
        const record = daily.find(d => d.flock_id === f.id && d.record_date === workDate), prior = daily.find(d => d.flock_id === f.id && d.record_date === previousDay);
        const token = tokens.flocks.find(t => t.flock_id === f.id), close = closures.find(c => c.flock_id === f.id), start = starts.find(s => s.flock_id === f.id);
        if (!token?.health_fingerprint || !token.supplies_fingerprint || !token.feed_revision || token.daily_record_id !== (record?.id ?? null)
          || record && Date.parse(String(token.daily_updated_at)) !== Date.parse(String(record.updated_at))) throw new CeoWorkspaceError("EVIDENCE_CHANGED", 409);
        return {id: String(f.id), code: String(f.flock_code), type: String(f.flock_type), batchLabel: String(batches.find(b => b.id === f.batch_id)?.batch_code ?? ""), houseLabel: String(houses.find(h => h.id === f.house_id)?.name ?? ""),
          placementDate: String(f.placement_date), ageAtPlacementDays: numeric(f.age_at_placement_days), initialCount: numeric(f.initial_count), currentCount: Number(f.current_count ?? 0), completedAt: f.completed_at ? String(f.completed_at) : null,
          previousClosingBirds: numeric(prior?.closing_birds), previousRecordDate: prior ? String(prior.record_date) : null, recordingStart: start ? {effectiveDate: String(start.effective_date), liveBirds: Number(start.live_birds)} : null,
          dailyRecord: record ? {id: String(record.id), openingBirds: numeric(record.opening_birds), closingBirds: numeric(record.closing_birds), deaths: numeric(record.deaths), culls: numeric(record.culls), transfersIn: numeric(record.transfers_in), transfersOut: numeric(record.transfers_out), otherRemovals: numeric(record.other_removals), normalEggs: numeric(record.normal_eggs), brokenEggs: numeric(record.broken_eggs), dirtyEggs: numeric(record.dirty_eggs), totalEggs: numeric(record.total_eggs), waterLiters: numeric(record.water_consumed_liters), revision: String(token.daily_revision)} : null,
          feedClosed: close?.status === "closed", feedActualKg: numeric(close?.actual_feed_kg), feedRevision: String(token.feed_revision), hasHealthOrDeathActivity: health.some(h => h.flock_id === f.id) || mortality.some(m => m.flock_id === f.id), hasRoutineSupplyUsage: supplies.some(s => s.flock_id === f.id),
          healthFingerprint: String(token.health_fingerprint), suppliesFingerprint: String(token.supplies_fingerprint), healthAttestationFingerprint: String(attestations.find(a => a.flock_id === f.id && a.task_code === "health_deaths")?.source_fingerprint ?? "") || null, suppliesAttestationFingerprint: String(attestations.find(a => a.flock_id === f.id && a.task_code === "routine_supplies")?.source_fingerprint ?? "") || null};
      })};
    dataByFarm.set(farmId, data);
    const workspace = deriveTodayWorkspace(data, {farmId, workDate}, false), required = workspace.flocks.flatMap(f => f.tasks).filter(t => t.required && t.applicable);
    const complete = required.filter(t => t.state === "complete").length;
    const managers = assignments.filter(a => a.farm_id === farmId && profiles.some(p => p.id === a.profile_id));
    const manager = managers.length === 1 ? profiles.find(p => p.id === managers[0].profile_id)! : null;
    const blockers: CeoBlocker[] = [];
    if (!houses.some(h => h.farm_id === farmId)) blockers.push("NO_HOUSE");
    if (!manager) blockers.push(managers.length > 1 ? "ASSIGNMENT_CONFLICT" : "NO_ASSIGNED_MANAGER");
    for (const f of workspace.flocks) {
      if (f.openingBirds === null) blockers.push("OPENING_COUNT_UNAVAILABLE");
      else if (f.tasks.find(t => t.code === "birds")?.state === "needs_attention") blockers.push("BIRD_COUNT_REVIEW");
    }
    if (dayStatus !== "open" && complete < required.length) blockers.push("DAY_NOT_OPEN");
    const state = blockers.some(b => ["NO_HOUSE", "NO_ASSIGNED_MANAGER", "ASSIGNMENT_CONFLICT"].includes(b)) ? "setup_needed" : !members.length ? "no_active_flock" : blockers.length ? "blocked" : complete === required.length ? "complete" : complete ? "in_progress" : "not_started";
    const timestamps = [day?.updated_at, ...daily.filter(d => members.some(f => f.id === d.flock_id) && d.record_date === workDate).map(d => d.updated_at)].filter((t): t is string => typeof t === "string" && Number.isFinite(Date.parse(t))).sort();
    return {id: farmId, name: String(farm.name), branch: String(branchMap.get(farm.branch_id) ?? ""), manager: manager ? {id: String(manager.id), name: String(manager.full_name ?? "").trim() || "Farm Manager"} : null,
      state, blockers: [...new Set(blockers)], operatingDay: data.operatingDay.status, activeFlocks: members.filter(f => !f.completed_at).length, applicableFlocks: members.length,
      liveBirds: members.filter(f => !f.completed_at).reduce((sum, f) => sum + Number(f.current_count ?? 0), 0), work: {complete, required: required.length, percent: required.length ? Math.round(complete / required.length * 100) : null},
      feed: {closed: members.filter(f => closures.some(c => c.flock_id === f.id && c.status === "closed")).length, expected: members.length}, latestEvidenceAt: timestamps.at(-1) ?? null};
  }).sort((a, b) => priority[a.state] - priority[b.state] || a.id.localeCompare(b.id));
  const revision = evidenceHash([before, rows]);
  if (selection.cursor && selection.cursor.revision !== revision) throw new CeoWorkspaceError("EVIDENCE_CHANGED", 409);
  const afterIndex = selection.cursor ? rows.findIndex(f => f.id === selection.cursor!.after) : -1;
  if (selection.cursor && afterIndex < 0) throw new CeoWorkspaceError("INVALID_CURSOR", 400);
  const page = rows.slice(afterIndex + 1, afterIndex + 1 + selection.limit);
  const workScope = {farms: narrowed ? new Set(farmIds) : null, warehouses: narrowed ? new Set(warehouses.map(w => String(w.id))) : null};
  let detail: CeoFarmDetail | null = null;
  if (selection.detailFarmId) {
    const farm = rows.find(f => f.id === selection.detailFarmId)!;
    const data = dataByFarm.get(farm.id)!, workspace = deriveTodayWorkspace(data, {farmId: farm.id, workDate}, false);
    const actionFilter = actionReadFilter({farms: new Set([farm.id]), warehouses: new Set(warehouses.filter(w => w.farm_id === farm.id).map(w => String(w.id)))})!;
    const actions = await db.from("operational_action_inbox").select("id,title,status,due_at", {count: "exact"}).eq("org_id", ctx.orgId).in("status", activeActionStatuses)
      .or(actionFilter).order("inbox_priority").order("due_at").order("id").limit(51);
    if (actions.error || !Number.isSafeInteger(actions.count) || !Array.isArray(actions.data)) throw new CeoWorkspaceError("SOURCE_UNAVAILABLE", 503);
    const flocks = workspace.flocks.map(f => {
      const {id, code, type, batchLabel, houseLabel, ageDays, openingBirds, feedClosed, feedActualKg, eggsWaterSummary, healthSummary, suppliesSummary, tasks} = f;
      return {id, code, type, batchLabel, houseLabel, ageDays, openingBirds, feedClosed, feedActualKg, eggsWaterSummary, healthSummary, suppliesSummary, tasks,
        completed: Boolean(data.flocks.find(row => row.id === id)?.completedAt), lifecycleStatus: String(operatingFlocks.find(row => row.id === id)?.status), missingRequired: tasks.filter(t => t.required && t.applicable && t.state !== "complete").map(t => t.code)};
    });
    detail = {farm, flocks, farmTasks: workspace.farmTasks.filter(t => t.code === "review_finish"), dependencies: flocks.filter(f => f.missingRequired.length).map(f => ({flockId: f.id, tasks: f.missingRequired})),
      actions: {items: actions.data.slice(0, 50).map((a: Row) => ({id: String(a.id), title: String(a.title), status: String(a.status), dueAt: String(a.due_at), href: `/app/alerts#action-${a.id}`})), total: actions.count, hasMore: actions.data.length > 50}, revision,
      capabilities: {canRecord: false, canAssign: ctx.role === "ceo", canApprove: ctx.role === "ceo"}};
  }
  return {schemaVersion: CEO_WORKSPACE_VERSION, meta: {workDate, timezone: "Africa/Addis_Ababa", generatedAt: now.toISOString(), scope: input, revision},
    summary: {farms: rows.length, operatingFarms: rows.filter(f => f.activeFlocks > 0).length, requiredWorkCompleteFarms: rows.filter(f => f.work.required > 0 && f.work.complete === f.work.required).length, closedFarms: rows.filter(f => f.operatingDay === "closed").length, lockedFarms: rows.filter(f => f.operatingDay === "locked").length, unfinishedFarms: rows.filter(f => f.work.complete < f.work.required).length, setupBlockedFarms: rows.filter(f => f.state === "setup_needed").length, noActiveFlockFarms: rows.filter(f => !f.applicableFlocks).length},
    queues: await loadCeoWorkSummary(ctx, workScope, now), farms: page, page: {total: rows.length, nextCursor: afterIndex + 1 + page.length < rows.length ? ceoCursor(page.at(-1)!.id, binding, revision) : null}, detail};
}

export function ceoWorkspaceFailure(error: unknown) {
  const known = error instanceof CeoWorkspaceError || error instanceof ReportEvidenceError;
  const status = known ? error.status : error instanceof Error && error.message === "REPORT_TOO_LARGE" ? 422 : 503;
  return {status, code: known ? error.code : status === 422 ? "NARROW_SCOPE_REQUIRED" : "SOURCE_UNAVAILABLE",
    message: status === 400 ? "Choose a valid current-day scope and page." : status === 403 ? "This workspace scope is unavailable." : status === 404 ? "This workspace or farm detail is not available." : status === 409 ? "The day or evidence changed. Refresh to continue." : status === 422 ? "Choose a narrower farm scope." : "Farm status could not be loaded. Refresh and try again."};
}
