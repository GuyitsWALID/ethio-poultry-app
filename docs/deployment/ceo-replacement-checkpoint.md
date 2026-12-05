# CEO dashboard replacement checkpoint

The owner chose a direct application replacement at `/app/ceo`, without a tenant CEO toggle. The old dashboard component is removed. The authenticated legacy API stays for existing clients and release rollback. The manager Today toggle, direct-write database guard, protected editors and existing tenant/support authorization remain unchanged.

If Manager Today is off, the CEO sees the same dashboard and destinations. Completion covers bird counts, feeding, and eggs/water only, with an English/Amharic explanation. Today-only confirmations and Finish day aren't counted; the report does not certify health, supplies or day closure. History and Farm performance remain available to the CEO without changing manager permissions or presentation.

Deployment requires separate approval and integrated verification. Rollback uses the previous compatible application; do not change rollout flags, undo the existing bulk-reader migration, or change drafts. The owner decision is not manager-pilot sign-off. There is no schema change in this checkpoint.

Focused coverage includes authorized role/support and denial, 1/10/50 farm read budgets, both manager settings, preserved compatibility API, and tenant-scoped History. Chromium fixture runs exercise English and Amharic with Manager Today off. These are not signed-in production or rollback-device acceptance.

Executed: 697 unit/integration tests, two Chromium fixtures, scoped ESLint, strict validation of both OpenSpec changes, and Git diff checks. CEO-only navigation copy now has its own catalog, leaving the reviewed manager terminology manifest unchanged. TypeScript, application builds, and signed-in rollback rehearsal remain release checks.
