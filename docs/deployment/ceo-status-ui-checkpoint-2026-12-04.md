# CEO status UI checkpoint — 2026-12-04

Scope: `simplify-ceo-workspace` Tasks 4.1–4.3. This is a local implementation checkpoint, not rollout or pilot acceptance.

## Implemented

- Compact current-Addis-day heading, one readiness strip and one paginated farm list. Rows show manager, required-task denominators, active/applicable flocks, population, feeding closure, operating-day state, blockers and evidence freshness.
- Exactly one selected farm expands underneath its own row. Its flock task/evidence details, farm-day review and bounded follow-up are read-only. Exact History/Flocks/Alerts links and Performance/CRM destinations retain the removed home panels' destinations without reproducing their calculations.
- Namespaced URL scope, selection and cursor state use Next navigation with scrolling disabled. Explicit values (including cleared filters) take precedence over remembered legacy filters. Incompatible children and cursor/selection clear on parent changes. Unknown exact targets reach server validation rather than silently selecting a different farm.
- Today never consumes historical dates. Valid historical period/scope context is handed to History/Performance. Branch-only History navigation requests a farm instead of dropping the branch or inventing an unsupported History filter.
- Automatic load, refresh and retry share one abortable/latest-request owner. Scope changes immediately hide unrelated evidence; failed/revoked reads clear results; canceled requests cannot settle newer ones. Day rollover requests the new Addis day. Details are hidden while revalidating, while same-scope list rows remain in place.
- Legacy refresh/retry now catch errors and settle loading in `finally`; obsolete requests cannot overwrite current results. The legacy dashboard remains the rollout-off presentation.
- Shared server gate is reused by page and API. Failed gate/identity reads render no protected fallback. No client/query flag can activate the new workspace.
- New copy is bilingual, dates use existing Ethiopian-calendar/Addis helpers, controls have 48px minimum height and visible focus, disclosure state is announced, and no animation is required.

The Frontend Design skill guided the compact farm-board layout using existing tokens/fonts, without another hero, chart board or decorative motion.

## Verification

63 focused tests passed across the status client/component/page, workspace reader, work summary, retained dashboard reader/calculations, branch structure and pilot-gate tests. Coverage includes races/abort/retry, denied-session cleanup, exact/historical links, explicit resets, bilingual server rendering, missing/no-work states, legacy fallback, current authorization and unchanged modeled read budgets.

Scoped ESLint (zero warnings), strict OpenSpec validation and `git diff --check` passed. Full-project TypeScript was time-boxed and interrupted after prolonged paging (about 500 MB free physical memory); it did not finish and is **not a pass**. A fresh completed TypeScript check remains mandatory under Task 8.1 before release. Interrupted commands are not release evidence.

## Still open / unchanged

- No signed-in browser, native Back/Forward/scroll, screenshot, screen-reader or physical-device acceptance in this checkpoint. These remain Tasks 6/8; SSR and URL helper tests are not substitutes.
- No fresh full suite, Next/OpenNext builds or integrated release acceptance here.
- No new migration. The existing Task 3 bulk-reader migration must precede any future deployment of this reader, including the retained dashboard.
- No push, deployment, remote database writes, staging changes, pilot attestation or activation. The database pilot guard remains unchanged.
- Task 5 still owns broader sidebar/header routing, approval pagination and shared contextual navigation. Task 7 still owns the separately reviewed activation boundary.
