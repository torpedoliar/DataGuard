# Audit Checklist, Grid, Report & Offline PWA

## Fungsi
Menangani input audit harian per kategori/rack/fasilitas, revisi audit backdate, tampilan matriks grid, ekspor Excel/PDF, jadwal laporan otomatis, pemindaian QR perangkat, statistik dashboard/analitik, serta antrean audit offline berbasis IndexedDB.

## File Inti
- `actions/checklist.ts` — `getAuditEntryByDate`, `submitChecklist`, `getChecklistEntry`, `updateChecklist`, `deleteChecklistEntry`, `getRecentChecklists`.
- `lib/checklist-scope.ts` — mode cakupan audit (`"category" | "rack"`), `facilityAuditGroups`, `sortRacksByLayout`, `selectScopeDevices`.
- `actions/grid.ts`, `lib/grid-export.ts`, `lib/grid-pdf.ts` — `getAuditGridData`, `fetchAuditGridDataForSite`, ekspor Excel/PDF grid.
- `actions/report.ts`, `actions/report-schedules.ts`, `lib/report-schedules.ts` — laporan, ekspor Excel/suhu ruang, revisi checklist, dan jadwal kirim laporan.
- `actions/qr.ts`, `actions/dashboard.ts`, `actions/analytics.ts` — QR code perangkat, ringkasan dashboard, riwayat kesehatan perangkat harian.
- `lib/pwa/db.ts`, `lib/pwa/audit-queue.ts`, `lib/pwa/cache-config.ts`, `hooks/use-online-status.ts` — antrean offline IndexedDB (`enqueue`, `getQueue`, `replay`) dan TTL cache.
- `scripts/report-scheduler-worker.ts` — worker jadwal laporan (`npm run reports:scheduler`, `npm run reports:scheduler:run-once`).
- Route & UI: `app/[locale]/(dashboard)/checklist/page.tsx`, `app/[locale]/(dashboard)/grid/page.tsx`, `app/[locale]/(dashboard)/report/page.tsx`, `app/[locale]/(dashboard)/report/edit/[entryId]/page.tsx`, `app/[locale]/(dashboard)/report/schedules/page.tsx`, `app/[locale]/audit/new/page.tsx`, `app/[locale]/audit/scan/page.tsx`, `components/checklist/`, `components/grid/`, `components/report/`.

## Relasi
- Memanggil: `core-auth-platform` (guard site/auth, `db`, `lib/audit.ts`, `lib/upload.ts`), `incidents-notifications` (`createIncidentsForChecklistItems` dari `actions/incidents.ts`, `lib/email.ts`, `lib/telegram.ts`), `inventory-facility` (data perangkat/rack/lokasi).
- Dipanggil oleh: `inventory-facility` (cek ketergantungan hapus perangkat/riwayat audit), `rack3d` (1 impor lintas modul; belum dipastikan detailnya tanpa cek caller), `compliance-threat-intel` (1 impor).
- Tabel bersama: `checklist_entries`, `checklist_items`, `checklist_revisions`, `report_schedules`, `devices`, `racks`, `categories`, `locations`, `incidents`.

## Perintah Tes
- `npx vitest run actions/checklist.test.ts actions/backdate-integrity.test.ts actions/grid.test.ts actions/report-schedules.test.ts lib/checklist-scope.test.ts`

## Jebakan
- Audit backdate (`isBackdatedCheckDate` di `actions/checklist.ts`) wajib verifikasi password operator (`verifyBackdateOperatorPassword`) dan mencatat revisi di `checklist_revisions`.
- `lib/pwa/audit-queue.ts` belum memiliki constraint unik `UNIQUE(siteId, checkDate, shift)` di DB (tercatat di komentar baris 4 file) sehingga duplikasi diselesaikan sebagai error saat `replay`.
- `actions/report-schedules.ts` memakai `scripts/report-scheduler-worker.ts` (`REPORTS_POLL_INTERVAL_MS`); worker ini ada di `package.json` tetapi tidak terdaftar sebagai service di `docker-compose.yml`.
- Batas body Server Action 10MB (`next.config.ts`), relevan saat kirim banyak foto bukti dalam satu checklist.
