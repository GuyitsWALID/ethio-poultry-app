# Implementation tasks

Owner approved the first implementation checkpoint (Tasks 1–2), its local commit, and continuation into Task 3. This does not mark parent Task 8.7 complete or waive its pilot gate. Activation and release require separate approval; no migration or flag change is authorized by these checkboxes.

Checkpoint evidence: `docs/deployment/ceo-foundation-checkpoint-2026-12-02.md`. Later UI defects and request-budget work are explicitly retained below.

## 1. Freeze scope and baseline
- [x] 1.1 Approve four primary destinations, secondary History/Flocks and More inventory; capture existing CEO/manager/Admin/disabled-tenant and support-session route behavior.
- [x] 1.2 Save reproducible fixtures/tests for the audit's missing-data, stock/cost, task-coverage, action-count, refresh and generic-link defects; record current API consumers and contracts.
- [x] 1.3 Confirm release policy, staging freeze and incomplete pilot/backup evidence; do not manufacture acceptance.

## 2. Repair CEO trust rules
- [x] 2.1 Replace missing-value/egg-grade assumptions with shared eligible production/loss/feeding completeness rules; retain valid weighted calculations and separate deaths/culls/departures.
- [x] 2.2 Align final-day bounds, returns/transfers, warehouse/item/unit balances and qualified profit/collection results with established report readers; make old CEO values consistent too.
- [x] 2.3 Use lifecycle-aware record expectations and authoritative required-work completion; include no-active-flock/setup-blocked farms and scheduled due work.
- [x] 2.4 Add strict scope/date/period validation, stable bounded source reads, private/no-store responses and safe errors to retained CEO readers; test large histories and contradictory targets.

## 3. Build bounded CEO status reads
- [x] 3.1 Define versioned status/summary/farm/detail contracts and implement server-only authorized batch readers; no per-farm full-workspace calls or homepage history/CRM scans.
- [x] 3.2 Add thin current-day GET, bounded stable farm pagination and authorized exact expansion; share evidence/calculation rules rather than another ledger or formula set.
  - Evidence: `docs/deployment/ceo-status-reader-checkpoint-2026-12-02.md`. The new bulk-read migration passed a rollback-only Docker integration dry run; no rollout values or remote databases changed. Deployment must apply this migration before the updated app, including its retained dashboard reader.
- [x] 3.3 Implement full-scope pure queue/approval summary reads using the same authorization/filter predicates as their lists; verify over 50 actions, over 250 approvals and distinct pending/verification/applied states without invoking expiry or source-refresh mutations on homepage GET.
  - Summary seam is wired through the completed 3.2 reader. Eight focused summary tests cover twelve fixed head-only reads at 1/10/50 farms; complete endpoint verification is recorded in 3.4 below.
- [x] 3.4 Test request budgets at 1/10/50 farms, partial failures, stale client day, no-active-farm/empty-scope cases, tenant isolation, revoked roles and controlled support access.
  - Evidence: `docs/deployment/ceo-reader-verification-2026-12-04.md`. Twenty-four focused tests pass, with exact modeled endpoint budgets of 31 reads (33 with details) at 1/10/50 farms. PostgreSQL membership, caller identity, tenant and support-session checks passed in a rollback-only disposable local database. This is not deployed latency, signed-in/device acceptance or pilot evidence; those remain under Task 8.

## 4. Deliver Today's status
- [x] 4.1 Build compact heading/readiness summary and one farm list with manager, completion, blockers and freshness; remove duplicate home analytics/batch/pipeline blocks only with retained destinations.
- [x] 4.2 Add one inline farm expansion directly below its row with exact flock tasks, evidence and named contextual next actions; preserve scroll, URL and Back/Forward state.
- [x] 4.3 Fix refresh/retry cancellation/finally, stale-scope handling and denied-session cleanup; distinguish missing, no work, source failure, in progress and overdue.
  - Evidence: `docs/deployment/ceo-status-ui-checkpoint-2026-12-04.md`. Sixty-three focused regressions pass, including URL/request races, bilingual rendering, gate-off fallback and retained-reader compatibility. Native browser/device acceptance and integrated release checks remain Tasks 6/8; no activation, deployment or remote migration is authorized by this checkpoint.

## 5. Connect attention, approvals and navigation
- [x] 5.1 Reuse existing Alerts for CEO Needs attention; preserve assignment, acknowledgment, verification, deadlines, evidence and revision/audit rules. Keep GET read-only and verification explicit.
- [x] 5.2 Reuse existing Governance Approvals; add compatible pending-first stable pagination/exact-request reads beyond 250 requests. Keep submitted action verification separate and preserve previews, protected correction apply, return links, expiry rules and stale-decision protection.
- [x] 5.3 Add gated CEO sidebar/header behavior and four primary routes; retain History/Flocks and authorized More tools. Resolve one effective state from current server identity in layout/context/home/API, independently of manager-only activation; manager/Admin/disabled navigation stays unchanged.
- [x] 5.4 Repair contextual links from status cards, bell, farm/flock inspection and legacy aliases; preserve findings, approvals, financial targets and legacy editors without blanket redirects.

## 6. Complete localization/accessibility
- [x] 6.1 Translate new labels, statuses, errors and generated explanations; use shared Ethiopian date/Addis/number/ETB helpers and preserve source text.
- [x] 6.2 Verify narrow screen/tablet orientations, 48px targets, keyboard/screen-reader behavior, reduced motion and data alternatives; inspect both English/Amharic layouts.

## 7. Replace the CEO dashboard and prepare rollback
- [x] 7.1 Record owner decision: one CEO dashboard with no CEO tenant switch or manager-pilot activation prerequisite. The manager toggle and outstanding pilot evidence remain separate.
- [x] 7.2 Replace the legacy presentation and disregard retired CEO flag fields in reads/navigation. Preserve tenant/role checks, manager behavior, and authorized exact links and compatibility API. No migration is needed.
- [ ] 7.3 Rehearse application rollback and signed-in manager Today disable/re-enable on an approved environment; verify compatibility and preserved drafts without changing live flags.
- [ ] 7.4 Obtain separate production cutover approval after integrated acceptance and verified recovery readiness. Do not mark the parent manager pilot complete without its actual evidence.

## 8. Integrated release acceptance
- [ ] 8.1 Run focused regressions, full tests, SQL/RLS/migration suites where changed, TypeScript, lint and Next/OpenNext builds; record executed results separately from test discovery.
- [ ] 8.2 Run authenticated CEO/manager/Admin/support and English/Amharic tablet/browser journeys; verify cross-workspace figure agreement, exact links, queue counts, failures and rollback.
- [ ] 8.3 Obtain separate permission before altering frozen staging; validate the replacement and application rollback on an approved environment. Production requires its own approval and verified recovery readiness.
- [ ] 8.4 Commit/push only approved checkpoints, verify deployed release/smoke results and update parent evidence without claiming a real-farm pilot from automated tests.
