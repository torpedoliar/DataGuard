# Operations UX, Backdate Integrity, EPDR Sync Fix & Notification Center Design

Date: 2026-12-17
Status: Draft for review

## Goal

Deliver four focused operational improvements in a single coordinated rollout:
1. Make the four Dashboard KPI cards (`Checked today`, `Open incidents`, `Critical pressure`, `Total devices`) clickable links to their corresponding operational views.
2. Enforce operator password verification for backdated audit submissions and edits (`checkDate < today`), record structured revision history + audit logs, and expose backdate/change history in Reports (web table, Excel, PDF).
3. Fix the Endpoint Security (WatchGuard EPDR) bug where `Check connection` in the warning banner and `Sync now` after credential updates appear unresponsive or permanently stuck.
4. Replace the header bell link with a grouped, searchable Notification Center popover with unread tracking and direct click-to-navigate links across DC-Check operational domains.

---

## 1. Dashboard KPI Cards Clickable

### Behavior & Route Mapping
In `app/[locale]/(dashboard)/checklist/page.tsx`, extend `KpiCard` with an optional `href?: string` prop. When `href` is provided, render the card as a Next.js `<Link>` with subtle hover border elevation, focus-visible ring, and an affordance indicator (pointer cursor + subtle arrow/hover shift) while preserving the existing `ops-panel` visual design.

| KPI Card | Target `href` | Notes |
| --- | --- | --- |
| Checked today | `/grid` | Opens today's Audit Grid |
| Open incidents | `/admin/incidents?status=Open` | Opens Incident Center filtered to Open |
| Critical pressure | `/admin/incidents?pressure=true` | New composite filter matching KPI definition (`critical + overdue` open incidents) |
| Total devices | `/admin` | Opens Devices management page |

### Incident Pressure Filter
In `app/[locale]/(dashboard)/admin/incidents/page.tsx` and `actions/incidents.ts`:
- Support `pressure=true` in `IncidentListFilters` (`pressure?: boolean`).
- When `pressure` is `true`, filter open incidents (`status != 'Resolved'` and `status != 'Closed'`) where `severity = 'Critical'` OR (`dueDate < now` / overdue), matching `getDashboardStats().incidentStats.critical + overdue`.
- Show an active filter indicator and `Reset` button when `pressure=true` is active.

### Testing
- Unit test for `getIncidents({ pressure: true })` / filter query builder verifying critical + overdue open incidents are matched and resolved/closed incidents are excluded.

---

## 2. Audit Backdate Integrity Control (Password + Revision History + Report)

### Policy & Scope
- **Trigger**: Any checklist submission or edit where `checkDate < todayIso` (strictly before the active server date `YYYY-MM-DD`). Applies to:
  - New or update submission on `/audit/new` (`components/checklist/checklist-form.tsx` → `submitChecklist` in `actions/checklist.ts`).
  - Existing entry edit on `/report/edit/[entryId]` (`components/checklist/checklist-edit-form.tsx` → `updateChecklistEntry` in `actions/checklist.ts`).
- **Verification**:
  - Client opens an integrity confirmation dialog before submitting when `checkDate < todayIso`.
  - Dialog requires the **current logged-in operator's password** (`backdatePassword`, required) and an optional **reason** (`backdateReason`, max 500 chars).
  - Server re-evaluates `checkDate < todayIso` independently (cannot be bypassed by client tampering).
  - Server loads `users.passwordHash` for `session.userId` and verifies with `bcrypt.compare(password, user.passwordHash)`.
  - Missing or wrong password aborts the mutation and returns a clear validation error without modifying data.

### Data Model (Migration `0089_backdate_revisions_and_notification_reads.sql`)
Add `checklist_revisions` table (hand-written SQL in `drizzle/0089_backdate_revisions_and_notification_reads.sql` + `drizzle/meta/_journal.json` entry + `db/schema.ts` definition):

- `id`: serial primary key
- `entry_id`: integer references `checklist_entries(id)` on delete cascade, not null
- `site_id`: integer references `sites(id)` on delete cascade, not null
- `check_date`: varchar(10) not null (`YYYY-MM-DD`)
- `action_type`: varchar(32) not null (`backdate_create` | `backdate_update` | `edit`)
- `edited_by`: integer references `users(id)` on delete set null
- `edited_by_username`: varchar(120) not null (snapshot for audit immutability)
- `is_backdated`: boolean not null default false
- `password_verified`: boolean not null default false
- `reason`: text
- `changes_json`: jsonb not null default `'[]'` — array of `{ deviceId, deviceName, previousStatus, newStatus, previousRemarks, newRemarks }`
- `created_at`: timestamp not null default now()
- Index on `(site_id, check_date)` and `(entry_id, created_at desc)`.

### Audit Log Integration
- Every backdated create/update writes both a `checklist_revisions` row AND a `logAudit()` record (`action: "CREATE"` or `"UPDATE"`, `entity: "checklist"`, `entityId: entryId`, `entityName: checkDate`, `detail` containing operator username, `backdated=true`, `passwordVerified=true`, optional reason, and count of changed devices).
- Non-backdated edits on `/report/edit/[entryId]` also record a `checklist_revisions` row (`is_backdated: false`, `password_verified: false`) so edit history in reports is complete.

### Report Integration (`/report`, Excel, PDF)
- `actions/report.ts`:
  - Add `getChecklistRevisionsForRange(startDate, endDate)` scoped to active site.
  - Attach `isBackdated` and `revisionCount` metadata to report entries.
- `app/[locale]/(dashboard)/report/page.tsx`:
  - Show a `Backdate` badge on entries that have backdated revisions.
  - Render a collapsible/clear **Audit Change & Backdate History** section listing: Timestamp, Audit Date, Operator, Type (`Backdate Create` / `Backdate Edit` / `Edit`), Password Verified badge, Reason, and Changed Devices summary.
- `components/report/export-button.tsx` & `actions/report.ts`:
  - **Excel (`exportToExcel`)**: Add a dedicated `"Audit History"` worksheet containing all revisions in the exported date range (Timestamp, Audit Date, Operator, Action, Backdated, Password Verified, Reason, Changes).
  - **PDF (`ExportButton`)**: Append an `"Audit Backdate & Change History"` table section when revisions exist in the selected date range.

### Testing
- Unit tests in `actions/checklist.test.ts`:
  - Rejects backdated `submitChecklist` / `updateChecklistEntry` when password is missing or invalid.
  - Accepts backdated submission with valid operator password, writes `checklist_revisions` row with `isBackdated: true, passwordVerified: true`, and invokes `logAudit`.
  - Allows same-day (`checkDate === todayIso`) submission without password.

---

## 3. EPDR WatchGuard Bug Fix (`Check connection` & `Sync now`)

### Root Causes Identified
1. **`Check connection` button in `FreshnessWarning` / `ConnectionGate` (`components/admin/epdr/security-chrome.tsx`)**:
   - Currently renders a plain `<ActionButton href="/admin/settings/watchguard">` without locale prefix and without executing a live connection test. Clicking it from `/en/admin/epdr` or `/en/admin/epdr/endpoints` neither runs a diagnostic check nor gives immediate feedback.
2. **`Sync now` unresponsive / stuck disabled after credential update**:
   - `saveWatchGuardConnection` (`actions/watchguard-settings.ts`) only calls `revalidatePath("/admin/settings")` and never revalidates `/admin/settings/watchguard`, `/admin/epdr`, or `/admin/epdr/endpoints`.
   - `saveWatchGuardConnection` does **not** cancel active (`queued` / `running`) `epdr_read_sync_requests` rows when credentials change (`credentialChanged`), and `processReadSyncQueue` only checks `account_revision` (not `credential_revision`). When credentials are updated for the same WatchGuard account, an old stuck `running` request keeps holding the slot and disables `Sync now` indefinitely (`disabled={!enabled || pending || activeRequest}`).
   - `processReadSyncQueue` (`lib/epdr/read-sync-queue.ts`) renews `lease_until` every 60s with no maximum runtime ceiling, allowing a hung worker read to stay `running` indefinitely.

### Fixes
1. **Interactive `Check connection` action (`components/admin/epdr/check-connection-button.tsx`)**:
   - Replace the static `SETTINGS_HREF` button in `FreshnessWarning` and `ConnectionGate` (`syncing_first` / `error` / `stale`) with a small client component for superadmins that:
     - Calls `testWatchGuardConnection` directly for the active site with a loading spinner.
     - Displays the concise test result inline (OK vs failure summary) and refreshes the page (`router.refresh()`) on completion.
     - Provides a secondary locale-aware link (`/${locale}/admin/settings/watchguard`) to edit credentials.
2. **Cancel stale read-sync requests & revalidate on credential save (`actions/watchguard-settings.ts`)**:
   - When `credentialChanged || accountChanged` (or connection disabled / secrets cleared), cancel any `queued` or `running` `epdr_read_sync_requests` for that site (`status = 'cancelled', error = 'connection_changed', finished_at = clock_timestamp(), lease_token = NULL, lease_until = NULL`).
   - Revalidate `/admin/settings`, `/admin/settings/watchguard`, `/admin/epdr`, and `/admin/epdr/endpoints`.
3. **Read-sync queue hard runtime ceiling & clearer UI feedback (`lib/epdr/read-sync-queue.ts`, `components/admin/epdr/read-sync-panel.tsx`)**:
   - Enforce a maximum runtime ceiling (15 minutes from `started_at`) in `expireStaleReadSyncForSite` / `expireStaleReadSyncForConnection` and in lease renewal so a hung WatchGuard read cannot block `Sync now` forever.
   - In `ReadSyncPanel`, ensure `Cancel request` immediately clears local active state + refreshes, and show an explicit hint when `Sync now` is disabled due to an in-flight request (pointing user to `Cancel request`).

### Testing
- `actions/watchguard-settings.test.ts`: Verify saving updated credentials cancels in-flight read-sync requests and revalidates EPDR paths.
- `lib/epdr/read-sync-queue.test.ts`: Verify requests running longer than the 15-minute ceiling are expired as `worker_timeout` even if lease renewal ran.
- `components/admin/epdr/read-sync-panel.test.tsx`: Verify `Sync now` and `Cancel request` feedback states.

---

## 4. Notification Center Popover (Header Bell)

### Architecture
Replace the static `<ActionButton href="/admin/incidents" icon={<Bell />} />` in `components/ui/app-shell.tsx` with `<NotificationCenter user={user} activeSiteId={activeSite.id} />` (`components/ui/notification-center.tsx`).

### Data Sources & Grouping (`actions/notifications.ts`)
Aggregate live operational signals for the active site (role-aware: admin/superadmin see security/admin items; staff see site operational items) into three groups matching the reference UI structure:

| Group Key | Tab Label (ID / EN) | Summary Pill | Sources & Target Route |
| --- | --- | --- | --- |
| `action` | `Tindakan` / `Action` | `perlu tindakan` | • Open/Critical/Overdue Incidents → `/admin/incidents/[id]`<br>• EPDR Pending Approvals → `/admin/epdr/approvals`<br>• EPDR High/Critical Threats → `/admin/epdr/threats`<br>• SIEM High/Critical Open Findings → `/admin/siem/findings` |
| `audit` | `Audit` / `Audit` | `audit & jadwal` | • Today's audit incomplete (`remaining > 0`) → `/audit/new`<br>• Recent backdated audit edits (last 7 days) → `/report` |
| `system` | `Sistem` / `System` | `sistem & info` | • WatchGuard EPDR connection error/stale → `/admin/epdr`<br>• NCM recent backup failures/drift → `/admin/ncm/fleet` |

Each notification item has a deterministic `key` (e.g., `incident:123`, `epdr-approval:45`, `siem-finding:88`, `audit-incomplete:2026-12-17:site-1`, `backdate-rev:12`, `epdr-sync-error:site-1`, `ncm-drift:7`), `group`, `title`, `description`, `categoryLabel`, `actionLabel` (e.g., `→ Buka Incident`), `href`, `createdAt`, `severity`, and `isRead`.

### Read State Persistence
In migration `0089_backdate_revisions_and_notification_reads.sql`, add `notification_reads`:
- `user_id`: integer references `users(id)` on delete cascade, not null
- `notification_key`: varchar(160) not null
- `read_at`: timestamp not null default now()
- Primary key on `(user_id, notification_key)`.

Server actions in `actions/notifications.ts`:
- `getNotifications()`: Fetches and groups active-site notifications, joins against `notification_reads` for `session.userId`, returns `{ items, counts: { all, unread, action, audit, system } }`.
- `markNotificationRead(key: string)`: Upserts `(session.userId, key)`.
- `markAllNotificationsRead(keys: string[])`: Bulk upserts all visible keys.

### UI & Interaction (`components/ui/notification-center.tsx`)
Modeled directly on the user's reference screenshot using DC-Check's `ops-*` design tokens (light + dark mode compatible):
- **Trigger button**: Header bell icon with unread count badge (`99+` cap) when `unread > 0`.
- **Popover panel** (`w-[420px] max-w-[calc(100vw-2rem)]`):
  - **Header**: Bell icon box, title (`Notifikasi` / `Notifications`), subtitle (`{username} · {unread} belum dibaca`), inline search toggle button, and mark-all-read (`CheckCheck`) button.
  - **Search bar** (when toggled): Filters notifications client-side by title, description, or category.
  - **Summary pills** (3-column grid): Counts for `Perlu Tindakan`, `Audit & Jadwal`, `Sistem & Info` — clicking a pill switches to that tab.
  - **Filter tabs**: `Semua`, `Tindakan`, `Audit`, `Sistem` with inline counts.
  - **Grouped list** (scrollable): Section header (e.g., `⚡ PERLU TINDAKAN`) + cards with unread blue dot, category icon box, bold title, relative timestamp, description, category badge, and `→ Buka ...` pill.
  - **Click behavior**: Clicking any notification card marks it as read (optimistically + server action), closes the popover, and navigates directly to `item.href` via `router.push`.
  - **Dismissal**: Click outside or press `Escape` to close.

### Testing
- Unit tests in `actions/notifications.test.ts`: Verify grouping, counts, role scoping, and read-state marking.

---

## Rollout & Verification

1. Apply hand-written migration `0089_backdate_revisions_and_notification_reads.sql` via `npm run db:migrate` (do not use `db:generate`/`db:push`).
2. Run targeted unit tests for all four areas, then full suite:
   - `npm run test`
   - `npm run typecheck`
   - `npm run lint`
