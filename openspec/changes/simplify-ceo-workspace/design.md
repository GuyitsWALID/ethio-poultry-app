# Design: CEO oversight, not operational entry

## 1. User decisions and navigation

| Destination | Question answered | Existing URL |
| --- | --- | --- |
| Today's status | Which farms are operating, finished, blocked or missing evidence today? | `/app/ceo` |
| Needs attention | What needs assignment, follow-up or verification? | `/app/alerts` |
| Farm performance | What do production, health, feed, stock and money figures show over time? | `/app/reports` |
| Approvals | Which exact governed requests need a CEO decision? | `/app/governance` |

History and Flocks remain visible secondary destinations. A collapsed More section retains Organization/branch setup, Access & Users, Record Checks, Operating days, Scheduler, Feed templates, Expenses & purchases and authorized audit access. Use existing pages/controls; do not build a new settings portal just to relocate links. Existing Farm Network and commercial destinations remain reachable through authorized contextual links where supported, not invented new pages.

Keep manager and Admin navigation unchanged. Organizations not effectively enabled keep existing CEO navigation. Header titles, breadcrumbs, active-link detection and exact deep links must agree with the selected presentation. `/app/today` remains the manager workspace; never use it as the CEO home.

## 2. Today's status layout

1. Compact organization heading: Addis operating date, selected branch/farm, evidence freshness and refresh state. Default to current day; no historical-period picker that appears to change live status. History/Performance retain historical dates. House/flock/batch scope is secondary and shown automatically when an exact legacy link supplies it; validate and label narrowed summaries rather than silently discarding those filters. Retained historical-period context gets an explicit Performance/History handoff, never a mislabeled historical live view.
2. Small summary: operating farms, farms with required work complete, farms needing follow-up, pending CEO decisions. Include denominators and unavailable/partial states.
3. One attention-ordered farm list, including farms with no active flock or incomplete setup. Each row names its manager or missing assignment, applicable flock count, live population with evidence confidence, required-work progress, blockers and next supported step.
4. View details expands exactly one farm directly below its row, preserving scroll position. Show flock-level task completion, feed closure, operating-day status, unresolved work and evidence freshness. Do not use a top-aligned side panel or forced navigation for inspection.
5. Named actions open scoped Needs attention, exact History evidence, relevant flock profile or existing governed correction. “View performance” opens the selected farm and topic in Farm performance. Return restores original scope and expanded farm.

Do not copy analytics charts, profit rankings, batch carousels or CRM pipeline blocks into this home. Their established workspaces remain the detailed destinations. Do not mark routine in-progress work urgent before its actual deadline; incomplete, overdue, blocked, awaiting review and source-read failure remain distinct.

## 3. One meaning for each figure

- Today completion follows shared Today task applicability/dependencies, not Daily Record existence. A verified starting point is not completed activity. Health/supplies attestations, scheduled required work, feed close and day-close prerequisites retain their authoritative meaning.
- Lifecycle-aware expected flock-days exclude dates before placement/after verified completion and respect transfers and same-day turnover. No-active-flock/setup-needed farms remain visible, not falsely 100% complete or missing.
- Production/performance uses existing authorized report calculations, eligibility, units and coverage. Deaths, culls and final sale/departures remain distinct. Never infer zero, healthy status, normal egg grades or complete costs from absent inputs.
- Costs use Addis inclusive final-day bounds; exclude internal transfers from consumption and reverse eligible returns. Warehouse balances group by warehouse/item/unit. Collections against selected sales are not period cash receipts; estimates are not reconciled profit.
- Use existing age/breed/type targets and severity rules rather than command-center-only fixed 60%/2% cutoffs. Missing targets are a coverage concern, not a diagnosis.
- Due vaccination/work comes from authoritative schedules; completed work belongs to history and selected-period performance.

Correct retained legacy CEO calculations too. Presentation rollback must not restore false totals. Preserve valid contracts/authorized callers; compatibility adapters must use shared calculations and explicit null/confidence states, not a second formula set.

## 4. Server/read boundaries

Add a server-only `ceo-workspace` module and thin `GET /api/ceo/workspace` for current operating status. Input: validated branch/farm and optional exact house/flock/batch scope, bounded farm cursor and an exact expansion target. The server fixes the operating date in `Africa/Addis_Ababa`; stale client-day context receives a readable refresh requirement. Return versioned typed summaries, paginated readable farm rows, exact expansion data/capabilities, dependency/blocker codes, scope and source timestamps. Disabled rollout rejects this new reader before source queries; the legacy authorized reader remains available.

Use existing canonical calculations/read helpers and request-local evidence reuse. Query authorized scope before pagination. Use batch queries/aggregates for farm readiness, not `loadTodayWorkspace` once per farm/flock. Load expansion details lazily; do not load historical stock/CRM/performance on the home request. Stable ordering/cursors must include scope/date and retain an authorized exact target without substituting another farm.

Retain `/api/ceo/dashboard` for old clients/disabled presentation; remove unsafe raw scans and conflicting calculations through compatible shared readers. All retained period reads validate real Gregorian dates, the established 366-day maximum and compatible authorized IDs. Add private/no-store headers and stable safe error codes; never return raw database messages or cache protected results offline.

Needs attention uses existing Action Desk read/transition routes and revision checks. Add complete authorized aggregate summary counts independent of list pagination; reuse identical predicates. A homepage GET must not call `refreshActionDesk` or create/escalate/verify work. Source verification remains an explicit existing POST/action or authorized background operation. If counts cannot load, display unavailable, not zero.

Approvals reuses Governance decisions/apply boundaries, evidence previews and locks. Extend its existing desk read contract with authorized status/scope predicates, stable cursor pagination and exact-request selection, retaining compatible fields for existing callers. Older pending requests must remain reachable beyond the current newest-250 cap. Bound supporting activity/evidence to the selected page/record. Pending requests, approved-but-unapplied work and submitted action resolutions are different states. Action resolution verification stays in Needs attention; do not approve it through a duplicate Governance implementation. Summary badges must match complete scoped sources, not capped previews. The current `loadGovernanceDesk` invokes authorization expiry; new homepage summaries must use a pure expiry-aware read rather than triggering that mutation. Preserve the established expiry/job/apply safeguards separately.

## 5. Client behavior and compatibility

Use one request lifecycle with cancellation/request identity, `finally`, and caught retry errors. On changed scope, old values must not masquerade as new results. On expired/revoked authority clear protected results; preserve unrelated manager drafts. Keep current freshness visible; “live” means last successful evidence read, not a permanent green pulse.

Persist page-specific scope, selection and return state in validated local URLs. Explicit targets override remembered filters. Preserve finding, approval, request, financial-period, batch and flock identities. Unauthorized/missing targets produce unavailable states; no silent fallback. Historical correction links retain existing editors and permissions. Never blanket-redirect legacy route families.

Use English/Amharic catalogs for labels and structured explanations. Reuse Ethiopian-calendar display/inputs in Amharic, Gregorian API dates, Addis boundaries and shared number/ETB helpers. Preserve entered names/evidence. Require keyboard operation, announced loading/status changes, visible focus, reduced motion, text/table alternatives and 48px controls at narrow/tablet/desktop widths. No new dependencies.

## 6. Gate and rollout

The existing guard currently prohibits pilot acceptance/CEO activation even through normal service-role writes. Planning and behind-flag implementation do not change that. Before replacing the guard, review a forward-only migration introducing tenant-scoped immutable acceptance/release evidence and explicitly authorized release/toggle operations. Evidence must cover Tasks 8.3–8.6, organization, manager, dates, linked results, reviewer/owner sign-off and integrity reconciliation. A timestamp or seven calendar dates is not evidence of an unassisted pilot.

No client/service-role direct UPDATE may fabricate acceptance or bypass the release operation. Keep fixed search paths, narrow grants, current-actor authorization, revision/concurrency protection and an audit event in the same transaction. CEO activation cannot be global or inferred from the manager Today flag.

Effective presentation requires authorized CEO, accepted release evidence, the separate CEO flag and manager Today enabled for that organization. Manager Today enabled alone never activates this workspace; disabling it restores compatible legacy CEO presentation. CEO-only rollback disables the CEO flag without disabling manager Today or undoing correctness fixes. Unaffected tenant/manager/Admin behavior must remain identical.

Resolve effective activation from current server identity and tenant evidence in the app layout/access-context response. Pass the same derived state to home, sidebar, header and new reader; never trust a query string, localStorage flag, profile-metadata fallback or stale client state. Refresh after rollout/authority changes and recheck on each request. Do not expose acceptance evidence to unauthorized roles merely to decide navigation.

Real pilot evidence is currently unavailable; activation is blocked, not silently waived. Any change to that policy needs an explicit separately reviewed owner decision. The owner's existing staging freeze also remains: no staging migration/deployment without renewed approval. Production release requires separate approval and backup/recovery readiness.

## 7. Delivery and acceptance

Implement the tasks in order, one reviewable checkpoint per task group. Reuse passing unchanged evidence; add regressions for every reproduced defect. Run focused checks while building, then full unit/SQL/RLS checks, TypeScript, lint, Next/OpenNext builds and authenticated bilingual tablet/browser acceptance for the integrated release. No chart redesign or unrelated module rewrite is required.

Acceptance: a CEO can identify an unfinished/blocked farm, inspect its evidence, assign follow-up, inspect selected performance and decide an exact approval without re-finding context, entering manager-only routine work or receiving conflicting figures. Disabled presentation and rollback retain authorized legacy paths. Actual activation remains gated by the evidence above.
