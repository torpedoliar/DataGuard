# UI Structure, Device Page, CRUD Standardization & Uniform App Branding Design

Date: 2026-12-21

## Goals

1. **Uniform Application Logo & Branding**: Use `appSettings.logoPath`, `appSettings.faviconPath`, and `appSettings.appName` consistently via shared `AppLogo` component across Login, Select Site, Mobile/Tablet top bar, Desktop Rail/Sidebar, standalone Audit/QR Scanner pages, About page, browser/mobile touch icons (`faviconPath || logoPath`), and clean page `<title>` metadata (without duplicate `| DataGuard` suffixes).
2. **Device Management Page (`/admin`) Overhaul**: Remove the legacy collapsible `Admin workspace` panel and duplicate `Device list` heading; consolidate into a single `PageHeader` with count pill, `Convert PAC/UPS`, and `+ Add Device`. Fix sticky `Actions` overlapping `Status`, clip-free group headers with inline count badges, clean `DataToolbar` (filters only), ignore placeholder IP `"-"`/`"—"`, and unify mixed EN/ID labels.
3. **Global Navigation & Shell Consolidation**: Add orphan routes (`PIC Groups` `/admin/device-groups` under `Infrastructure`, `Backup & Restore` `/admin/backup` under `Global`) to `lib/ui/navigation.ts` and i18n messages; mount `<OfflineBanner />` and `<BottomNav />` once inside `AppShell`.
4. **Table-First + Modal Add CRUD Standardization**: Standardize `Racks`, `Locations`, `Brands`, `Categories`, `VLANs`, `Users`, and `Sites` so tables render immediately below `PageHeader`, `+ Add ...` opens `<Modal>` (auto-closing on submit success), solo KPI cards and redundant `"Back to admin"`/`"Manage devices"` buttons are removed, and `RackTable` gains a search/filter `DataToolbar`.
5. **Tabbed Settings (`/admin/settings`)**: Split the 5 stacked forms into category tabs (`General & Alerts`, `SIEM & AI`, `NCM & Network Docs`, `Endpoint Security`) inside `max-w-5xl`.
6. **EPDR Layout Jump Fix, Audit Grid Density & Container Standardization**:
   - Move `TimeZoneSelector` into `SubNav`'s new `trailing` slot inside `EpdrNav` and unify all 7 EPDR pages to `max-w-[1920px] gap-3.5 px-4 py-4 lg:px-6`.
   - Update Audit Grid height to `lg:h-[calc(100dvh-80px)]` and compress 6 `StatsCard`s into a flush metric strip with inline legend.
   - Replace nested `<main>` tags inside dashboard pages with `<div>`, align `max-w-[1920px] gap-3.5 px-4 py-4 lg:px-6` on data pages (`max-w-4xl`/`5xl` on focused forms), align `PageHeader` eyebrows with navigation domains, and convert `SchedulesTable`'s hand-rolled heading to `<PageHeader>`.

## Verification

- `components/ui/app-logo.test.tsx`: renders `<img>` when `logoPath` is set and fallback icon when absent.
- `lib/ui/navigation.test.ts`: asserts `/admin/device-groups` for `admin` and `/admin/backup` for `superadmin` only.
- Existing tests (`device-management.test.tsx`, `epdr-nav.test.tsx`, `epdr/layout.test.tsx`, `a11y.test.tsx`) remain green.
- `npm run typecheck`, `npm run lint`, and `npm run test` pass cleanly.
