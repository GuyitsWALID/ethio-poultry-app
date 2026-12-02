# CEO simplification — foundation checkpoint

Scope: `simplify-ceo-workspace` Tasks 1–2 only. Owner approved preparatory implementation; this is not approval for release or activation.

## Frozen destination and role baseline

Planned primary destinations: Today's status, Needs attention, Farm performance, Approvals. History and Flocks remain secondary; existing setup, access, operating-day and exceptional tools remain under More. This checkpoint does not change navigation.

| Identity/state | Retained behavior |
| --- | --- |
| CEO, Today disabled | Existing command center and executive navigation |
| CEO, Today enabled | Existing History/Farm performance navigation exception; no new CEO status workspace |
| Farm Manager | Existing Today-enabled or legacy manager navigation; CEO dashboard returns 403 |
| System Administrator without support session | Existing Admin workflow; CEO tenant dashboard denied |
| Approved active tenant support session | Existing tenant-scoped CEO read behavior, checked by current server identity |
| Expired/revoked session | Existing access-context denial; protected response is not cached |

Automated baselines: `ceo-workspace-pilot-gate`, `today-navigation`, `auth-role-context`, `ceo-dashboard-reader` tests. No rollout flag, database guard, sidebar or role permission changes are included.

## Callers and compatibility contract

`ExecutiveControlTower` is the only application caller of `/api/ceo/dashboard`; browser role tests also exercise it. It supplies Gregorian `date_from`, `date_to` and optional branch/farm/house/flock/batch IDs. The route still returns `meta`, `live`, `scorecard`, `operations`, `financials`, `commercial`, `rankings`, `alerts`.

Nullable evidence is now retained in the old UI. Daily-work completion means all applicable required Today tasks, not existence of a Daily Record. Cost figures are explicitly period consumption plus expenses estimates, not reconciled profit. Sales collections mean amounts against selected sales, not period-dated cash receipts. CRM remains explicitly company-wide.

The reader reuses report validation, verified movement/clearance metadata, weighted production calculations, stock-consumption signs, warehouse balances, canonical performance warnings and pure Today derivation. It does not refresh actions, expire approvals, close days, write records or load a full manager workspace.

## Reproducible regression fixtures

- Starting-point-only Daily Record: known birds but null eggs, water, feed and losses; incomplete work and unavailable metrics.
- Stale health confirmation or pending vaccination: Daily Record and feeding can be complete while the flock day is unfinished.
- New placement, verified completed cycle and same-day turnover: applicability follows operating identities, not current-active-flocks multiplied by all period days; final departures are not mortality.
- Mixed layers/broilers: only eligible layers contribute egg denominators/FCR; culls stay distinct from deaths.
- Final Addis-day stock issue, return and internal transfer: inclusive final day, reversed consumption, no transfer expense; missing unit cost makes the estimate unavailable.
- Manual inventory estimates: no duplicate charge for the same farm/category, and one farm's issue does not suppress another farm's expense.
- Separate warehouse balances, shared-store actions, 1,205 daily records/actions/leads, valid 366-day periods, invalid dates and incompatible/foreign targets.
- Database failure: safe error instead of SQL details, zero metrics or empty success.

Fixtures are executable in `tests/ceo-dashboard-reader.test.mjs` and `tests/executive-dashboard.test.mjs`; transport is in-memory, not a substitute for PostgreSQL integration.

Deferred UI reproduction cases remain deliberate work for Tasks 4–5:

1. Load the CEO command center, disconnect the network, press Refresh, then Retry. Existing manual loading/error handling must be replaced with cancellation/identity/finally handling in Task 4.3; this checkpoint does not certify it.
2. Select one farm, open an existing generic revenue/coverage card, inspect the resulting route and return. These old generic card links lose context; Task 5.4 must replace them with exact scope-preserving destinations. The new reader's farm/warehouse links already use existing filter keys.

## Release boundary and next checkpoint

Staging remains frozen. No migration, remote database operation, push or deployment is part of this checkpoint. The owner subsequently authorized its local commit. Real-farm pilot, silent usability, backup/restore and other acceptance evidence remain open as recorded in the parent change; no evidence is manufactured.

Task 3 must replace per-farm resource-token requests with bounded batched current-day status reads, lazy farm expansion and request-budget tests. The retained legacy reader now pages evidence safely, but is not a certification of 50-farm Cloudflare request budgets. Complete read-only action/approval summaries, the 250-request approval backlog, refresh UX, exact links, bilingual new UI and authenticated acceptance remain later tasks.

## Checkpoint verification

- All 650 unit tests passed, including 23 focused CEO/calculation regressions.
- TypeScript passed after correcting inferred row types.
- Both linked OpenSpec changes passed strict validation; `git diff --check` passed.
- Full ESLint passed with zero warnings.
- No signed-in browser, real PostgreSQL integration, Next/OpenNext build, device or deployed acceptance was performed for this checkpoint. These remain required before the integrated release, not grounds to activate the CEO workspace now.
