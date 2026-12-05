## ADDED Requirements

### Requirement: Distinct CEO oversight destinations
The system SHALL provide CEO primary destinations for Today's status, Needs attention, Farm performance and Approvals using existing operational authority. History, Flocks and authorized setup/exceptional tools SHALL remain reachable without adding routine Farm Manager entry rights.

#### Scenario: CEO inspects and follows up on a farm
- **WHEN** an authorized CEO selects a farm on Today's status
- **THEN** one inline detail section SHALL open below that farm and named actions SHALL preserve its exact context in the existing attention, history, performance or authorized correction workflow

#### Scenario: Other presentations are preserved
- **WHEN** the viewer is a Farm Manager or Admin outside an explicitly approved support session
- **THEN** the system SHALL preserve the applicable existing navigation and permissions

### Requirement: Authoritative and complete status evidence
The system SHALL derive work completion, eligible populations, lifecycle coverage, costs and stock from existing authoritative rules and records. Missing, partial, failed, empty and recorded-zero evidence SHALL remain distinguishable. Action/approval totals SHALL cover the complete authorized selected scope, independently of list pagination.

#### Scenario: Starting point is not completed work
- **WHEN** a verified opening exists but required production, feed or health work is unfinished
- **THEN** the CEO SHALL see the applicable unfinished work rather than a completed day inferred from record existence

#### Scenario: A source has no loss evidence
- **WHEN** a record has opening birds but no recorded deaths or culls
- **THEN** the system SHALL NOT describe missing loss evidence as zero mortality or healthy status

#### Scenario: Final-day consumption and internal transfers
- **WHEN** stock consumption occurs during the selected final Addis day and an internal transfer also exists
- **THEN** reporting SHALL include that day's eligible consumption, exclude transfer movement from consumption cost and use the established return/coverage rules

#### Scenario: More than one page of work exists
- **WHEN** a CEO has over 50 authorized active actions
- **THEN** summary totals SHALL include all matching actions and paginated lists SHALL remain stable without omissions or duplicates

### Requirement: Bounded authorized read-only oversight
The system SHALL validate tenant, current role/support authority, compatible scope and date boundaries before bounded stable queries. Homepage reads SHALL NOT create, refresh, escalate, approve or verify operational work. Protected CEO responses SHALL be private/no-store and SHALL NOT enter offline caches/outboxes.

#### Scenario: Contradictory scope or revoked authority
- **WHEN** an incompatible target is requested or current authority is revoked
- **THEN** the server SHALL reject it with a safe readable state, the client SHALL clear protected results and it SHALL NOT silently select a different target

#### Scenario: Refresh fails after a scope change
- **WHEN** the latest refresh fails or an older request finishes late
- **THEN** loading SHALL finish, retry SHALL remain available and old-scope results SHALL NOT be represented as current-scope evidence

### Requirement: Bilingual accessible inspection
The system SHALL provide English/Amharic controls and structured explanations, shared Ethiopian-calendar display for Amharic, Gregorian API dates, Addis operating boundaries, 48px controls and accessible responsive details without translating user evidence.

#### Scenario: Narrow Amharic inspection
- **WHEN** a CEO inspects a farm on a narrow Amharic viewport with keyboard or touch
- **THEN** its status, date and action controls SHALL remain readable and operable and details SHALL expand beneath the selected row

### Requirement: Single CEO dashboard and application rollback
The system SHALL replace the legacy CEO dashboard at the existing URL without a tenant enablement switch. Authorization SHALL continue to depend on current role, tenant and approved support. The manager Today toggle SHALL NOT govern CEO availability, but SHALL determine which workflow checks can be included in completion. Retired CEO flag fields SHALL NOT be written or used to select the workspace.

#### Scenario: Manager Today is disabled
- **WHEN** an authorized CEO opens the workspace for that organization
- **THEN** the new workspace SHALL show core evidence available from legacy entry and SHALL NOT report Today-only confirmations or day review as required or complete.

#### Scenario: A release must be rolled back
- **WHEN** the release operator redeploys the previous compatible application
- **THEN** manager Today and offline drafts SHALL remain unchanged, and the release SHALL NOT require a schema rollback or organization flag edit. A CEO release SHALL NOT certify the manager pilot.
