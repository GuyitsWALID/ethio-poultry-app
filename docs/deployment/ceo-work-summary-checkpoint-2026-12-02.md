# CEO work-summary checkpoint — Task 3.3

Tasks 1–2 were committed locally as `285feb2`. This continuation is not pushed, deployed or activated.

## Implemented

- `work-summary.ts` performs complete head-only exact counts rather than counting loaded list rows. Action lists and counts share active statuses and assignment predicates. Governance lists and counts share visibility and selected-scope predicates.
- Manager governance visibility is applied before the existing 250-row list limit, preserving own requests and authorized assigned approved work. Full list pagination remains Task 5.2; this checkpoint does not claim older list rows are all reachable yet.
- Pending requests, conflicts, valid approved-but-unapplied authorizations, expired authorizations, applied requests and action resolutions awaiting verification remain distinct. Expired or missing approval expiry evidence never counts as current apply authority.
- Existing Action Desk summaries now cover the complete authorized scope, not its 30/50-row preview. Governance responses gain a compatible summary field.
- The server-only CEO summary seam uses the pure count readers directly, without importing either refresh/verification or expiry-capable desk loaders. Existing Governance expiry behavior is retained in the existing list workflow, not invoked by this new seam.
- One failed summary source remains failed while the other can remain available; no private error contents or invented zero counts are returned.

## Verification

- Eight focused summary tests pass, including 1,205 actions, 350 approvals, tenant/assignment/empty scope, deadlines, expiry, role denial and source failures.
- Summary-only request budget is twelve count reads at 1, 10 and 50 farms. The status endpoint and its full request budget are not implemented or certified by this test.
- Full unit suite: 658 passed. TypeScript and scoped ESLint passed. No migration or database write is needed for these existing-source count readers.

## Still open

Tasks 3.1, 3.2 and the complete-endpoint tests in 3.4 remain open: versioned current-day status/farm/detail contracts, bounded batched evidence, gated thin GET, stable farm pagination and exact expansion. No new endpoint is exposed prematurely. Legacy approval pagination is still Task 5.2.

No signed-in acceptance, real database integration, fresh Next/OpenNext build, release or live flag changes were performed for this continuation. Staging remains frozen and the pilot gate remains intact.
