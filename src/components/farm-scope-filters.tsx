 "use client";

import {useLegacyCeoText} from "@/i18n/use-legacy-ceo-text";

import {OperationDateInput} from "@/components/operation-date-input";
import { reportingPeriodFor, useFarmScope, type PeriodPreset } from "@/components/farm-scope-context";
import { ResetPageFilters } from "@/components/page-filter-controls";

export function FarmScopeFilters({ title = "Filter this page", fields = ["branch", "farm", "house", "flock", "batch"], showPeriod = false }: { title?: string; fields?: Array<"branch" | "farm" | "house" | "flock" | "batch">; showPeriod?: boolean }) { const legacyText=useLegacyCeoText();
  const {
    role,
    loading,
    scope,
    setScope,
    period,
    setPeriod,
    branches,
    filteredFarms,
    filteredHouses,
    filteredFlocks,
    filteredBatches,
  } = useFarmScope();

  if (loading) {
    return null;
  }

  const selectClass = "h-10 rounded-xl border border-sand-200 bg-white px-3 text-sm text-forest-900";

  return (
    <div className="mb-4 rounded-2xl border border-sand-200 bg-white p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-forest-500">
        {legacyText(title)}
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        {showPeriod ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("Reporting Period")}<select
            className={selectClass}
            value={period.preset}
            onChange={(event) => {
              const preset = event.target.value as PeriodPreset;
              if (preset === "custom") setPeriod((prev) => ({ ...prev, preset }));
              else setPeriod(reportingPeriodFor(preset));
            }}
          >
            <option value="today">{legacyText("Today")}</option>
            <option value="7d">{legacyText("Last 7 days")}</option>
            <option value="30d">{legacyText("Last 30 days")}</option>
            <option value="mtd">{legacyText("Month to date")}</option>
            <option value="qtd">{legacyText("Quarter to date")}</option>
            <option value="custom">{legacyText("Custom range")}</option>
          </select>
        </label> : null}
        {showPeriod && period.preset === "custom" ? (
          <>
            <label className="grid gap-1 text-xs text-forest-600">{legacyText("From")}<OperationDateInput className={selectClass} value={period.dateFrom} max={period.dateTo} onChange={(event) => setPeriod((prev) => ({ ...prev, dateFrom: event.target.value }))} />
            </label>
            <label className="grid gap-1 text-xs text-forest-600">{legacyText("To")}<OperationDateInput className={selectClass} value={period.dateTo} min={period.dateFrom} onChange={(event) => setPeriod((prev) => ({ ...prev, dateTo: event.target.value }))} />
            </label>
          </>
        ) : null}
        {fields.includes("branch") && role === "ceo" ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("Branch")}<select
            className={selectClass}
            value={scope.branchId}
            onChange={(e) =>
              setScope({
                branchId: e.target.value,
                farmId: "",
                batchId: "",
                houseId: "",
                flockId: "",
              })
            }
          >
            <option value="">{legacyText("All Branches")}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label> : null}

        {fields.includes("farm") ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("Farm")}<select
            className={selectClass}
            value={scope.farmId}
            onChange={(e) =>
              setScope((prev) => ({
                ...prev,
                farmId: e.target.value,
                batchId: "",
                houseId: "",
                flockId: "",
              }))
            }
          >
            <option value="">{legacyText("All Farms")}</option>
            {filteredFarms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label> : null}

        {fields.includes("batch") ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("Batch")}<select
            className={selectClass}
            value={scope.batchId}
            onChange={(e) => setScope((prev) => ({ ...prev, batchId: e.target.value, flockId: "" }))}
          >
            <option value="">{legacyText("All Batches")}</option>
            {filteredBatches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_code}
              </option>
            ))}
          </select>
        </label> : null}

        {fields.includes("house") ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("House")}<select
            className={selectClass}
            value={scope.houseId}
            onChange={(e) =>
              setScope((prev) => ({ ...prev, houseId: e.target.value, batchId: "", flockId: "" }))
            }
          >
            <option value="">{legacyText("All Houses")}</option>
            {filteredHouses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label> : null}

        {fields.includes("flock") ? <label className="grid gap-1 text-xs text-forest-600">{legacyText("Flock")}<select
            className={selectClass}
            value={scope.flockId}
            onChange={(e) => setScope((prev) => ({ ...prev, flockId: e.target.value }))}
          >
            <option value="">{legacyText("All Flocks")}</option>
            {filteredFlocks
              .filter((f) => {
                if (!scope.batchId) return true;
                return f.batch_id === scope.batchId;
              })
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.flock_code}
                </option>
              ))}
          </select>
        </label> : null}
        <div className="self-end"><ResetPageFilters /></div>
      </div>
    </div>
  );
}
