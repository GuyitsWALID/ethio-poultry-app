import type {TodayTask, TodayFlockContext} from "../today-workspace/contracts";
import type {loadCeoWorkSummary} from "./summary.server";
import type {ActionStatus} from "../action-desk-contract";

export const CEO_WORKSPACE_VERSION = 1 as const;
export type CeoScope = {branchId?: string; farmId?: string; houseId?: string; flockId?: string; batchId?: string};
export type CeoState = "setup_needed" | "no_active_flock" | "blocked" | "not_started" | "in_progress" | "complete";
export type CeoBlocker = "NO_HOUSE" | "NO_ASSIGNED_MANAGER" | "ASSIGNMENT_CONFLICT" | "OPENING_COUNT_UNAVAILABLE" | "BIRD_COUNT_REVIEW" | "DAY_NOT_OPEN";
export type CeoFarmStatus = {
  id: string; name: string; branch: string;
  manager: {id: string; name: string} | null;
  state: CeoState; blockers: CeoBlocker[];
  operatingDay: "open" | "closed" | "locked";
  activeFlocks: number; applicableFlocks: number; liveBirds: number;
  work: {complete: number; required: number; percent: number | null};
  feed: {closed: number; expected: number};
  latestEvidenceAt: string | null;
};
export type CeoFarmDetail = {
  farm: CeoFarmStatus;
  flocks: Array<Pick<TodayFlockContext, "id" | "code" | "type" | "batchLabel" | "houseLabel" | "ageDays" | "openingBirds" | "feedClosed" | "feedActualKg" | "eggsWaterSummary" | "healthSummary" | "suppliesSummary" | "tasks"> & {
    completed: boolean; lifecycleStatus: string; missingRequired: string[];
  }>;
  farmTasks: TodayTask[];
  dependencies: Array<{flockId: string; tasks: string[]}>;
  actions: {items: Array<{id: string; title: string; status: ActionStatus; dueAt: string; href: string}>; total: number; hasMore: boolean};
  revision: string;
  capabilities: {canRecord: false; canAssign: boolean; canApprove: boolean};
};
export type CeoWorkspace = {
  schemaVersion: typeof CEO_WORKSPACE_VERSION;
  meta: {workDate: string; timezone: "Africa/Addis_Ababa"; generatedAt: string; scope: CeoScope; revision: string; managerTodayEnabled: boolean};
  summary: {farms: number; operatingFarms: number; requiredWorkCompleteFarms: number; closedFarms: number; lockedFarms: number; unfinishedFarms: number; setupBlockedFarms: number; noActiveFlockFarms: number};
  queues: Awaited<ReturnType<typeof loadCeoWorkSummary>>;
  farms: CeoFarmStatus[];
  page: {total: number; nextCursor: string | null};
  detail: CeoFarmDetail | null;
};
export class CeoWorkspaceError extends Error {
  constructor(readonly code: string, readonly status: number) {super(code);}
}
