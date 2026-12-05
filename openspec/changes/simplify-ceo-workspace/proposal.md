# Simplified CEO Oversight Workspace

## Why
The CEO command center combines operational status, performance analysis and follow-up work while calculating several figures differently from the newer authoritative readers. Simplification must make decisions easier and make the figures trustworthy, not only reduce sidebar links.

## What Changes
- Four primary destinations: Today's status, Needs attention, Farm performance and Approvals.
- Replace repeated home-page boards/charts with an authoritative farm-readiness summary and one expandable farm list.
- Reuse existing Alerts, Farm performance, Governance, History and Flocks, with exact scoped links and safe return navigation.
- Correct missing-evidence, cost/stock, lifecycle-coverage, work-count and refresh behavior in the retained CEO read path.
- Add an authorized bounded CEO status read model, complete queue summaries, bilingual responsive presentation and role/rollout compatibility tests.
- Replace the legacy CEO dashboard at release, without a tenant toggle. Keep the manager Today toggle and use application rollback for the CEO replacement.

## Capabilities
### New Capabilities
- `ceo-oversight-workspace`: CEO status, navigation, authoritative oversight reads, compatibility and activation requirements.

## Non-goals
No CEO routine farm entry, new ledger, alternative approval/action lifecycle, forecasting, accounting policy, CRM redesign, deleted legacy routes, automatic email enablement or new chart library. No automatic pilot sign-off or live activation.

## Related Changes and Release Boundary
Preparatory proposal for Task 8.7 of `simplify-farm-operations`, linked to `unify-operational-history`, `unify-farm-performance`, `inherit-farm-warehouse-access` and `simplify-flock-lifecycle`.

The owner approved a direct CEO replacement rather than a separately enabled workspace. That decision supersedes the former CEO activation prerequisite only. It does not certify the Farm Manager pilot or authorize a live release. Leave the original database guard and unused CEO flag columns intact for backward compatibility. Staging remains frozen by owner instruction; production needs separate approval.

Audit: [2026-12-02 findings](../../../docs/deployment/ceo-simplification-audit-2026-12-02.md).
