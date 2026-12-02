# CEO current-status reader — Tasks 3.1–3.2

## Delivered contract

`GET /api/ceo/workspace` is a thin private/no-store authenticated read. Version 1 returns current Addis operating date, validated scope, full-scope readiness and queue summaries, a stable farm page, evidence revision and optional exact farm details.

Accepted controls: `work_date`, `branch_id`, `farm_id`, `house_id`, `flock_id`, `batch_id`, `limit`, `cursor`, `detail_farm_id`. Date defaults to today in Africa/Addis_Ababa. An explicitly stale day returns 409. Historical reporting date parameters are rejected instead of relabeling historical results as live status.

Page size defaults to 20 and is limited to 50. Attention state followed by unique farm ID determines ordering. Cursor binds organization, scope, day, page size and evidence revision; changes require refresh rather than silently omitting/duplicating rows. An authorized exact detail target can be off the current page. Missing/foreign/incompatible targets never select a substitute farm.

Farm rows distinguish setup blockers, no applicable flock, incomplete work, invalid counts and complete required work. Completed required work, actual closed operating days and locked days have separate fields; one is not inferred from another. No-active-flock completion percentage is null, not 100%.

Exact details contain named flock/house/batch context, lifecycle state, authoritative task states and references, missing dependencies, day-close status, a revision and read-only capabilities. Unresolved action detail is fetched only for an explicitly selected farm, limited to 50 items with complete total/more metadata and exact existing Alerts links. Support inspection does not grant CEO approval/assignment or recording rights.

## Bounded reads and reuse

- Tenant/current-role or approved support authority is checked on every request. The new reader then checks the organization rollout boundary before operational source reads. Query parameters cannot enable it.
- The existing database pilot trigger remains unchanged: there is still no normal activation path until Task 7 introduces the separately reviewed evidence/release boundary. Enabled unit fixtures are in-memory only, not acceptance evidence.
- Metadata and current/preceding-day evidence are batch-read with stable ordering and explicit row/call ceilings. Normal status reads do not fetch CRM, sales, cost histories, historical stock balances or old flock-profile histories.
- `deriveTodayWorkspace` remains the task/completion authority, including first placement, preceding close, recording starts, feeding closure, layer/parent-stock eggs and water, health/supplies confirmations and pending scheduled work. The reader does not load a complete manager workspace per farm.
- A service-only read RPC batches the existing canonical resource-token helper across farms. Two snapshots bracket the evidence read; changed revisions reject the response. The retained dashboard also uses the bulk helper rather than per-farm HTTP requests.
- Scope currently caps at 100 farms, 150 applicable flocks and 150 relevant warehouse choices. Source scans cap at 2,000 rows and 26 source HTTP reads; larger contexts receive 422 with a request to narrow scope. Twelve count reads, authentication, the gate and two snapshots retain subrequest headroom. Limits never yield truncated success or invented zero evidence.
- No business ledger, calculation rule, command, action transition, approval mutation, source refresh or expiry job is introduced. Queue failures stay explicitly failed; they are not zeroed.

## Migration and local verification

New forward-only migration: `20261202000000_ceo_bounded_resource_reads.sql`. It adds only a service-only authorized read function, preserving the CEO pilot guard. Actor/tenant/current-day/duplicate/farm-flock checks are revalidated in PostgreSQL; browser roles cannot execute it.

The original local `postgres` database is still at its existing 68-migration baseline and was not upgraded. Validation used the existing disposable `ethio_jobs_20261110_e0d55b2d` database, where prerequisite helpers already exist. The migration and integration fixtures executed inside one transaction and rolled back. Tests checked grouped farm/flock identities, empty-farm membership, no business/audit writes, stale day, duplicate/contradictory scope, manager/revoked actor denial, role grants and unchanged pilot flags.

The focused CEO suite covers both retained and new readers plus queue summaries (32 tests), including no-duplicate pagination, changed evidence, off-page exact details, rollout denial, role/tenant restrictions, scheduled work, missing assignments and failures. Modeled status-read calls remain constant below 40 at 1/10/50 farms. This does not certify deployed authenticated latency/load or the remaining acceptance matrix in Task 3.4.

## Release boundary

Task 3.4, the CEO UI, integrated authenticated/device acceptance and evidenced activation remain open. No new presentation was enabled. No migration was applied to the original local, staging or production database; no commit/push/deployment is included in this continuation.

**Apply the reviewed migration before releasing the updated application**, because the retained dashboard now also requires its bulk-read helper. Staging remains frozen; production requires separate approval.
