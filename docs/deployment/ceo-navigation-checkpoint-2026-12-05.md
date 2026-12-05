# CEO attention, approvals and navigation checkpoint — 2026-12-05

- **5.1:** Alerts opens read-only. Verify/refresh remains explicit; action assignment, deadline, evidence and revision guards are unchanged.
- **5.2:** Approvals uses 25-row pending-first keyset pages and independent exact requests. Current tenant visibility applies before paging or evidence loading. Existing Governance decision, application and expiry behavior remains in place.
- **5.3:** Today’s status, Needs attention, Farm performance and Approvals appear for CEOs only when the shared server rollout state permits them. History, Flocks and existing authorized tools stay accessible. The manager, Admin and rollout-off navigation variants retain their existing inventory.
- **5.4:** Status links carry farm/branch scope into queue reads, the CEO bell opens the exact Action Desk entry, and farm/flock inspections can open the relevant status detail. Local-only return links retain the original scope, cursor and selected farm. Exact findings, existing History return links and protected analytics/correction targets are not redirected.

74 focused tests, scoped ESLint (zero warnings), strict OpenSpec validation and diff checks passed. The queue tests exercise tenant/store scoping against a fixture; they are not signed-in database or browser acceptance.

Full-project TypeScript, Next/OpenNext builds and signed-in/physical-device acceptance were not run for this checkpoint. No migration, push, deployment or rollout flag change. The existing pilot guard remains in force.
