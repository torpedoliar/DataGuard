# Compliance & Threat Intelligence (ISO 27001)

## Fungsi
Mengelola registri Threat Intelligence ISO 27001 beserta bukti pendukung (upload/URL), kalkulasi severity berbasis CVSS, tampilan KPI/tabel/detail modal, serta ekspor Excel dan PDF laporan kepatuhan.

## File Inti
- `actions/threat-intel.ts` — `getThreatIntelligences`, `createThreatIntel`, `updateThreatIntel`, `deleteThreatIntel`.
- `lib/threat-intel.ts` — enum `threatStatuses`, `threatSeverities`, `calculateCvssSeverity`, pemetaan warna UI (`getThreatStatusTone`, `getThreatSeverityTone`), schema Zod `threatIntelSchema`.
- `lib/compliance/threat-intel-export.ts` — `exportThreatIntelToExcel`.
- `lib/compliance/threat-intel-pdf.ts` — `generateIso27001ThreatIntelPdf`.
- Route & UI: `app/[locale]/(dashboard)/compliance/threat-intel/page.tsx`, `components/compliance/threat-intel-client.tsx`, `components/compliance/threat-intel-table.tsx`, `components/compliance/threat-intel-kpi.tsx`, `components/compliance/threat-intel-form-modal.tsx`, `components/compliance/threat-intel-detail-modal.tsx`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/action-auth.ts`, `lib/audit.ts`, `lib/upload.ts` dengan direktori `"threat-intel"`, `lib/ui/status.ts`), `audit-checklist` (1 impor lintas modul; belum dipastikan detailnya), `inventory-facility` (1 impor lintas modul; belum dipastikan detailnya).
- Dipanggil oleh: tidak ada modul backend lain yang mengimpor modul ini secara langsung (akses lewat route & navigasi `lib/ui/navigation.ts`).
- Tabel bersama: `threat_intelligences`, `threat_intelligence_evidences`.

## Perintah Tes
- `npx vitest run lib/compliance/threat-intel-export.test.ts`

## Jebakan
- `sourceUrl` di `threatIntelSchema` (`lib/threat-intel.ts`) hanya menerima URL valid atau string kosong.
- Bukti upload disimpan di subdirektori `threat-intel` via `lib/upload.ts` dan disajikan melalui `/api/uploads/...`; jangan akses filesystem mentah tanpa `resolveStoredUploadPath`.
- Tidak ada file test colocated untuk `actions/threat-intel.ts` atau `lib/threat-intel.ts` saat ini (cakupan test otomatis hanya `lib/compliance/threat-intel-export.test.ts`).
