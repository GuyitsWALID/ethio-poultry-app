# CEO read-model verification — Task 3.4

Scope: automated API/read-boundary and PostgreSQL authorization verification for `simplify-ceo-workspace`. Tasks 3.1–3.3 were already committed in `b247682`; this checkpoint preserves the subsequent calendar commits and changes no business code, migration or rollout flag.

## Executed regressions

Twenty-four focused tests passed across `ceo-workspace-reader.test.mjs` and `work-summary.test.mjs`:

- Exactly 31 modeled database/RPC reads for normal status, and 33 for explicit farm details, at 1, 10 and 50 farms. The latter includes both lazy warehouse context and the bounded action query, not only the action query. These are transport-boundary counts excluding real authentication/network overhead, not deployed Cloudflare latency measurements.
- Full-scope summaries beyond 50 actions and 250 approvals, independent of the visible page. Exact details retain at most 50 actions, with the complete total and `hasMore` metadata.
- Stable paging, off-page exact selection, cursor scope/revision binding and no substitution for an unavailable target.
- No-farm organizations, farms without applicable flocks, missing manager assignments, pending scheduled work and empty-branch shared-store follow-up.
- Current day switches at 21:00 UTC (midnight Addis Ababa). Stale client days fail explicitly; permission/day/source errors at either resource snapshot return no protected success payload.
- Fresh requests reject revoked roles/sessions. Partial queue failures remain failed while the other source can stay available. Exact-detail failures and oversized histories/scopes never become zero or truncated success.
- Role and tenant isolation, private/no-store responses, read-only support capabilities and unchanged rollout denial.

## PostgreSQL integration

Used the existing disposable Docker database `ethio_jobs_20261110_e0d55b2d`, not the original development `postgres` database or a remote database. The existing bulk-reader migration and expanded integration fixture ran in one transaction and rolled back.

Assertions passed for:

- Complete membership at 1/10/50 farms, with one applicable flock and empty-farm evidence retained.
- No operating-day or audit writes from the reader.
- Manager denial, revoked CEO denial, foreign CEO denial and authenticated actor-substitution denial.
- Administrator denial without a support session; authorized cross-organization support only for its approved target; denial after expiry or revocation.
- Actual `service_role` execution on an empty authorized scope, browser-role execute denial, and unchanged CEO pilot flags.

All inserted organizations, farms, requests and support grants were transactional test fixtures. No live grant, pilot acceptance or data migration was applied.

Changed-file ESLint, strict OpenSpec validation and whitespace checks passed. The final global TypeScript run could not be confirmed after a tool/runtime restart; no production TypeScript was changed by this test-only checkpoint. No fresh full unit suite or build was repeated for this checkpoint.

## Boundary

This test-only checkpoint does not certify signed-in browser behavior, physical devices, fresh Next/OpenNext builds, deployed performance or genuine pilot acceptance. Those remain in the integrated release tasks. Staging stays frozen; production and any remote migration need separate approval. The already-existing `20261202000000_ceo_bounded_resource_reads.sql` remains an application-release prerequisite.
