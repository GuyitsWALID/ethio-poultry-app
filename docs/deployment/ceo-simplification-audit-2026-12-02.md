 # CEO workspace audit and proposal review — 2026-12-02

What this application does: CEOs oversee farms, assign corrective work and authorize protected changes; Farm Managers perform ordinary recording. This audit covers the CEO command center, its read API, navigation and connections to Alerts, Approvals, History and Farm performance. Assumed load: one or a few executive readers overseeing many farms, alongside concurrent managers, on Cloudflare Workers and Supabase.

## Must fix before the replacement is accepted

### 1. Missing production evidence can look like a healthy zero
- What this is: `src/lib/executive-dashboard.ts:52–119` sums nullable fields and calculates headline values.
- Problem: a row with 1,000 opening birds but null deaths, eggs and feed produces 0% mortality, zero eggs and zero feed. Missing egg grades can also be treated as normal eggs. The newer Farm performance readers already distinguish missing evidence from recorded zero.
- Fix: use shared evidence/completeness rules and nullable metrics, with separate deaths, culls and total losses. Keep flock-type eligibility and weighted denominators; do not introduce another formula implementation.
- If skipped: executives see apparent good results when managers have not supplied the evidence.

### 2. Cost and stock calculations disagree with established reporting rules
- What this is: `src/app/api/ceo/dashboard/route.ts:79–90,159–170` calculates costs, balances and profitability separately.
- Problem: timestamp strings on the final selected day compare greater than a date-only end, excluding that day's consumption. Internal `transfer_out` is counted as consumption cost; returns are not deducted. Farm profit rankings use manual costs while the headline also uses stock costs. Item-only balances merge warehouses and can hide a depleted store or flag unrelated items as zero after a farm filter.
- Fix: reuse Addis timestamp bounds, consumption-cost rules, warehouse/item balance groups and qualified financial results from the reporting foundation. Explain current balances versus period movements and incomplete costs.
- If skipped: the homepage and Farm performance can disagree about profit and stock concerns.

### 3. Work counts do not represent the complete accountable queue
- What this is: CEO `scorecard.actions` is `alerts.length`; Alerts' `loadActionDesk` summaries at `src/lib/accountable-actions.ts:233–246` count only the returned page. `loadGovernanceDesk` (`src/lib/governance-workflow.ts:177–193`) selects only the newest 250 requests.
- Problem: homepage “Open management actions” counts ad-hoc warning descriptions, including a five-item stock slice, not persisted assignments. More than 50 actions undercounts summary categories; an older pending approval can be hidden by 250 newer requests. The Governance reader also expires authorizations, so calling it just for a homepage badge would introduce a read-side business mutation.
- Fix: authoritative read-only counts over complete authorized queues with matching list predicates. Add pending-first stable approval pagination and authorized exact-request reads; do not call a write-bearing full desk reader for a badge. Keep warnings, assignments, verification and governed approvals distinct.
- If skipped: a CEO can miss work or see homepage totals that do not match the work inbox.

### 4. Row existence is mistaken for completed work; lifecycle coverage is overstated
- What this is: CEO route `recordsComplete` checks that a Daily Record exists; `expectedRecords` multiplies all scoped flocks by every selected day (`:99–113,149–154`).
- Problem: a recording-start-only or unfinished record counts as received work without showing other required tasks. A flock placed on the final day of a 30-day period is expected to have 30 records, so its one complete eligible day looks like 3.33% coverage. Farms without active flocks disappear from the live farm set entirely.
- Fix: reuse authoritative task applicability/completion and verified lifecycle intervals. Distinguish records received, required work complete, no active flock, blocked setup and failed evidence. Include all matching authorized farms.
- If skipped: new or cleared farms look missing or disappear, and incomplete days look finished.

### 5. Refresh failures can leave the page stuck
- What this is: `ExecutiveControlTower`'s `load` and click handlers (`src/components/ceo/executive-control-tower.tsx:67–74`).
- Problem: manual refresh sets `loading=true`, but its rejection handler only sets an error. Retry calls the rejecting promise without handling it. Buttons may remain disabled and old-scope data remains displayed beneath the new scope heading.
- Fix: one guarded request path with `finally`, cancellation/request identity and explicit stale-data scope. Clear protected data on denial; never show old-scope results as current.
- If skipped: a temporary network error can require a reload and mislabel the visible results.

## Should fix in the simplification

### 6. Generic destinations drop the reason and selected farm
- What this is: farm/batch `actionRoute` values and homepage scorecards link to generic `/app/daily-records`, `/app/feed`, `/app/inventory`, `/app/mortality` or `/app/analytics`.
- Problem: selecting a farm then inspecting missing work opens an unscoped legacy page; the CEO must find the affected record again. Operating profit opens Inventory rather than the selected financial analysis.
- Fix: route ordinary follow-up to scoped Needs attention, figures to the exact Farm performance view, and evidence to History/existing corrections. Preserve explicit findings, approvals and exceptional editors. Never direct a CEO into manager-only routine Today entry.
- If skipped: fewer sidebar links will not remove the confusing navigation loops.

### 7. A filtered homepage still scans whole-organization history
- What this is: CEO route `allRows` and 18 parallel source reads (`:16–24,42–62`) load tenant-wide rows before filtering in memory; stock, leads, orders and targets have no period bound. Paged queries lack stable ordering.
- Problem: selecting one farm still reads other farms and every old stock movement. Large histories grow request count and memory. Invalid dates or contradictory IDs are not validated through the existing reporting guards.
- Fix: validate scope/real dates first, restrict queries before pagination, use stable ordering and bounded reads. Keep Today cheap; load historical analysis only in Farm performance. Reuse the per-request read-session pattern, not a shared cross-tenant cache.
- If skipped: a cosmetic redesign keeps the same expensive request and ambiguous empty/error results.

### 8. CEO command-center localization and touch behavior are incomplete
- What this is: the tower's labels, generated routes/descriptions, money/date helpers and `FarmScopeFilters` use English literals/local formatting; cards/charts include fixed minimum widths and several 40px controls.
- Problem: Amharic switching does not translate the main executive work surface or consistently display Ethiopian dates; narrow devices need repeated horizontal scrolling to inspect decisions.
- Fix: translate UI plus structured explanation/status codes, reuse Ethiopian-date/Addis/ETB helpers, use 48px controls and stacked/inline details. Provide chart text/table alternatives rather than copying the manager screen.
- If skipped: the simplified CEO experience remains uneven between languages and devices.

### 9. “Upcoming vaccines” is not an upcoming-work count
- What this is: the route reads `vaccination_events` inside the selected report period and displays the count as upcoming (`:62,169`; tower `:82`).
- Problem: a past-period completed vaccination is counted under a future-work label; due scheduled work is not the source being queried.
- Fix: show due work from the authoritative Scheduler reader on Today, with due dates and status. Keep completed vaccinations in Health analysis/History.
- If skipped: a CEO can mistake completed history for remaining work.

### 10. The homepage duplicates several already-existing workspaces
- What this is: Today farm pulse, active batch runway, executive scorecards, trend chart, alert list, profit table, pipeline and data-trust section all compete on one page.
- Problem: the same farm/flock and financial decisions appear in multiple blocks with different rules. Finding the day's unfinished farm work requires navigating through analysis and commercial information that already has its own destination.
- Fix: keep one compact readiness summary and one expandable farm list on Today; reuse Alerts, Farm performance, Governance and Flocks for their established jobs. Remove redundant dashboard blocks only after equivalent destinations remain reachable.
- If skipped: new styling or collapsed menus reduce visual noise without reducing decisions or duplicated maintenance.

## Proposal review

What this change would do: create a CEO oversight workspace, not a CEO recording workspace. Four primary destinations answer what is happening today, what requires intervention, how performance is changing and what needs authorization.

- Reuse existing `/app/alerts`, `/app/reports`, `/app/governance`, `/app/history` and `/app/flocks`; no replacement ledgers or second action/approval workflow.
- Preserve CEO restrictions, exact corrections, manager navigation, disabled organizations and approved support-session scope.
- Fix existing CEO correctness issues independently of the presentation flag. A rollback must not restore known incorrect arithmetic.
- Do not call a complete Today workspace per farm or load every performance topic for the home screen. Use bounded batch reads and request-local reuse.
- Do not reuse first-page Action Desk summary counts as global counts. Counts and lists must share authorization and filters.
- Keep the existing pilot guard unchanged during planning and development. Owner/partner product approval is not the missing real-farm pilot evidence. Activation requires the separately approved evidence/release operation; no timestamp fabrication or general service-role bypass.

## Verification performed

- Traced command-center input, tenant/role checks, source reads, calculations, rendering, navigation and request failure handling. Inspected connected reporting guards/read-model contracts, Action Desk reads/refresh separation, Governance entry points, rollout gate and relevant tests.
- Read-only probes reproduced missing evidence becoming zero, final-day timestamp exclusion and internal transfers inflating consumption cost. The 30-day/new-placement coverage formula was checked directly.
- 22 focused existing tests passed across executive calculations, CEO pilot guard, Farm performance contracts and reporting safety. Their success does not cover the newly identified CEO regressions; implementation must add those tests.
- No demonstrated new tenant bypass was established in the scoped CEO route review. This is not a full platform security recertification.

Verdict: fix evidence, financial and work-count correctness before accepting the redesigned workspace. Plan ready for owner review; not approval to implement or activate.

Lean: remove duplicate dashboard rendering/calculation branches after reuse and compatibility checks; no new dependency needed. Exact line savings are not measured.

Not checked: live signed-in visual/browser behavior, production data, database query plans/load benchmarks, complete CRM internals or every exceptional legacy editor. No business code, deployment, migration, live flags or records changed.
