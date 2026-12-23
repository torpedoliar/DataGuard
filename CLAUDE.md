# CLAUDE.md

DC-Check: aplikasi Next.js 16 (App Router, React 19, Tailwind v4, PostgreSQL + Drizzle ORM, `next-intl`, Vitest, Zod) untuk audit data center multi-site (`superadmin`/`admin`/`staff`), inventaris/rack 3D, insiden, NCM, SIEM, WatchGuard EPDR, dan compliance ISO 27001.

## Aturan Wajib
- **Migrasi manual saja**: jangan jalankan `drizzle-kit generate`/`push` (`db:generate` dan `db:push` telah dihapus). Snapshot `drizzle/meta/0023_snapshot.json` tertinggal dari jurnal `0024`–`0089`. Perubahan skema = SQL manual di `drizzle/` + entri `drizzle/meta/_journal.json`, diterapkan via `npm run db:migrate`.
- **Arsitektur & gaya**: TypeScript `strict` dengan alias `@/*`; indentasi spasi; komponen PascalCase; fungsi/variabel camelCase; folder route lowercase/kebab-case. Simpan logika server/query/mutasi di `actions/`, `lib/`, atau `db/`; pakai `"use client"` hanya jika butuh state/effect/API browser. Dashboard berada di `app/[locale]/(dashboard)/`.
- **Keamanan**: jangan commit `.env`, file upload privat, dump DB, atau secret. Konfigurasi DB via `DATABASE_URL` atau `DB_HOST`/`DB_USER`/`DB_PASSWORD`/`DB_NAME` (khusus backup wajib pisah `DB_*`). `SESSION_SECRET` min 32 karakter; rotasi kredensial default setelah seed.
- **Kualitas & commit**: tes Vitest colocated `*.test.ts`/`*.test.tsx`. Sebelum handoff wajib hijau: `npm run test`, `npm run lint`, `npm run typecheck`. Gunakan pesan commit imperative bergaya conventional (`feat:`, `fix:`, `chore:`). PR menyertakan ringkasan, langkah verifikasi, tautan isu, screenshot UI (bila ada), serta catatan migrasi/seed/env.
- **SIEM**: aturan isolasi worker, immutabilitas log mentah, redaksi, dan TDD ada di `docs/modules/siem.md`.

## Perintah Build, Test & Lint
- App: `npm run dev` | `npm run build` | `npm run start`
- Cek: `npm run test` | `npm run test:watch` | `npm run lint` | `npm run typecheck` | `npm run check` (`lint && test && build`)
- EPDR Postgres: `npm run test:epdr:postgres` | `npm run test:epdr:postgres:integration`
- DB & seed: `npm run db:migrate` | `npm run db:studio` | `npm run seed` | `npm run seed:users` | `npm run reset:devices`
- Worker utama: `syslog:receiver`, `siem:parser`, `siem:rules`, `siem:alerts`, `siem:ai`, `siem:snapshot`, `siem:response`, `siem:retention`, `watchguard:worker`, `epdr:retention`, `ncm:heartbeat`, `network-doc:sync:loop`, `incidents:notify-overdue:loop`, `backup:scheduler`, `reports:scheduler` (lihat `package.json`).

## Peta Modul
| Kerja di | Mulai dari | Baca |
| --- | --- | --- |
| Auth, sesi, CSRF, RBAC, i18n, DB, upload, nav, health/metrics | `middleware.ts`, `lib/action-auth.ts`, `db/index.ts` | `docs/modules/core-auth-platform.md` |
| Checklist audit, backdate, grid, report, jadwal, QR, offline PWA | `actions/checklist.ts`, `actions/grid.ts`, `lib/pwa/audit-queue.ts` | `docs/modules/audit-checklist.md` |
| Master data, perangkat, fasilitas, rack 2D, VLAN, port | `actions/master-data.ts`, `actions/rack-management.ts`, `actions/network.ts` | `docs/modules/inventory-facility.md` |
| Visualisasi rack/ruang 3D (Three.js / R3F) | `components/rack3d/rack-view-3d.tsx`, `components/rack3d/rack-scene.tsx` | `docs/modules/rack3d.md` |
| Insiden, SLA, notifikasi, email log, Telegram, eskalasi overdue | `actions/incidents.ts`, `lib/incidents.ts`, `actions/notifications.ts` | `docs/modules/incidents-notifications.md` |
| NCM ingest/heartbeat/fleet & Network Docs sync | `actions/ncm.ts`, `app/api/ncm/ingest/route.ts`, `lib/network-doc.ts` | `docs/modules/ncm-network-docs.md` |
| SIEM syslog, normalizer, rule, IOC, finding, alert, AI, SOAR | `lib/siem/process-raw-event.ts`, `lib/siem/rule-runner.ts`, `scripts/syslog-receiver.ts` | `docs/modules/siem.md` |
| WatchGuard Cloud & EPDR endpoint/deteksi/playbook/eksekusi | `lib/watchguard/guard.ts`, `lib/epdr/execution-engine.ts`, `scripts/watchguard-worker.ts` | `docs/modules/watchguard-epdr.md` |
| Compliance ISO 27001 & Threat Intelligence | `actions/threat-intel.ts`, `lib/threat-intel.ts` | `docs/modules/compliance-threat-intel.md` |
| Backup/restore ZIP, migrasi, update OTA, Docker/deploy | `lib/backup/build-archive.ts`, `lib/backup/restore-archive.ts`, `scripts/migrate.ts` | `docs/modules/backup-ops.md` |

## Aturan Navigasi
1. Baca peta modul terkait di `docs/modules/` terlebih dahulu sebelum menelusuri file luas.
2. Cari dan grep di dalam folder modul terkait dulu (misalnya `lib/epdr/`, `lib/siem/`, `components/rack3d/`).
3. Telusuri caller di luar modul hanya ketika kontrak fungsi, skema DB, payload API, atau event bersama berubah.

## Rujukan
- **Issue tracker**: GitHub Issues `torpedoliar/DataGuard` (sesuai `version.json`).
- **Label triage**: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`.
