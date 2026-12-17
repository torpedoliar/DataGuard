# Operations UX, Backdate Integrity, EPDR Sync Fix & Notification Center Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver clickable dashboard KPI cards, password-verified backdate audit control with revision history in reports, WatchGuard EPDR check-connection & sync-now fixes, and a grouped Notification Center popover.

**Architecture:** One hand-written SQL migration (`0089_backdate_revisions_and_notification_reads.sql`) adds `checklist_revisions` and `notification_reads`. Each of the four features stays tightly scoped to its existing server actions and components with colocated Vitest unit tests.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4 (`ops-*` tokens), Drizzle ORM (PostgreSQL), Vitest, `bcryptjs`, `xlsx`, `jspdf`/`jspdf-autotable`.

## Global Constraints
- Never run `drizzle-kit generate` or `db:push`; hand-write SQL migration + `drizzle/meta/_journal.json` entry.
- Verify `npm run test`, `npm run typecheck`, and `npm run lint` before completion.

---

### Task 1: Database Migration `0089` & Schema
- Create `drizzle/0089_backdate_revisions_and_notification_reads.sql`
- Register `0089_backdate_revisions_and_notification_reads` in `drizzle/meta/_journal.json`
- Add `checklistRevisions` and `notificationReads` to `db/schema.ts`

### Task 2: Dashboard KPI Cards Clickable + Incident Pressure Filter
- Add `pressure?: boolean` to `IncidentListFilters` and `getIncidents` in `actions/incidents.ts`
- Wire `pressure=true` in `app/[locale]/(dashboard)/admin/incidents/page.tsx`
- Add `href` support + hover/focus affordance to `KpiCard` in `app/[locale]/(dashboard)/checklist/page.tsx`:
  - `Checked today` → `/grid`
  - `Open incidents` → `/admin/incidents?status=Open`
  - `Critical pressure` → `/admin/incidents?pressure=true`
  - `Total devices` → `/admin`
- Test pressure filter behavior in `actions/incidents.test.ts`

### Task 3: Audit Backdate Integrity Control + Revision History + Reports
- Enforce server-side `checkDate < todayIso` operator password verification (`bcrypt.compare`) in `submitChecklist` & `updateChecklist` (`actions/checklist.ts`), persist `checklist_revisions` + `logAudit()`
- Add backdate password confirmation modal to `components/checklist/checklist-form.tsx` and `components/checklist/edit-checklist-form.tsx`
- Expose revisions in `actions/report.ts` (`getChecklistRevisionsForRange`, `exportToExcel` Audit History sheet), `app/[locale]/(dashboard)/report/page.tsx` (Backdate badge + Audit Change & Backdate History section), and `components/report/export-button.tsx` (PDF table)
- Add unit tests in `actions/checklist.test.ts`

### Task 4: Fix EPDR WatchGuard `Check connection` & `Sync now`
- Create `components/admin/epdr/check-connection-button.tsx` and wire into `components/admin/epdr/security-chrome.tsx` so `Check connection` runs `testWatchGuardConnection` inline + links to `/${locale}/admin/settings/watchguard`
- Update `actions/watchguard-settings.ts`: cancel active `epdr_read_sync_requests` when credentials/account change or secrets cleared, and revalidate `/admin/settings`, `/admin/settings/watchguard`, `/admin/epdr`, `/admin/epdr/endpoints`
- Update `lib/epdr/read-sync-queue.ts`: add 15-minute maximum runtime ceiling so stuck syncs auto-expire instead of renewing leases forever
- Update `components/admin/epdr/read-sync-panel.tsx`: clearer active/disabled feedback
- Add/update tests in `actions/watchguard-settings.test.ts` and `lib/epdr/read-sync-queue.test.ts`

### Task 5: Grouped Notification Center Popover
- Create `actions/notifications.ts` aggregating `action`, `audit`, and `system` notifications for active site + `markNotificationRead` / `markAllNotificationsRead`
- Create `components/ui/notification-center.tsx` modeled on the reference screenshot (header + search + mark-all-read + 3 summary pills + 4 filter tabs + grouped cards + click-to-navigate)
- Replace header bell link in `components/ui/app-shell.tsx` with `NotificationCenter`
- Add unit tests in `actions/notifications.test.ts`

### Task 6: Final Verification
- Run `npm run test`, `npm run typecheck`, `npm run lint`
