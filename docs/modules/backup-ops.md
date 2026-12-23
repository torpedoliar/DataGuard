# Backup, Restore, Migrations & Ops

## Fungsi
Menangani backup & restore arsip ZIP (dump PostgreSQL + folder uploads), lock anti-konkurensi, rotasi backup, backup terjadwal, migrasi database manual, seeding data dev, pengecekan update OTA Git, serta skrip container/deployment.

## File Inti
- `lib/backup/build-archive.ts` — `buildBackupArchive`, `writeBackupToFile` (memanggil `pg_dump` + `archiver` ZipArchive).
- `lib/backup/restore-archive.ts` — `restoreBackupArchive` (mode `"wipe" | "append"`, `unzipper`, `pg_restore`/`pg_restore17`, retry `EBUSY`/`EPERM`/`ENOTEMPTY`/`EACCES`).
- `lib/backup/env.ts`, `lib/backup/lock.ts`, `lib/backup/rotation.ts`, `lib/backup/run-shell.ts` — pembacaan env, lockfile (`acquireLock`/`releaseLock`), rotasi retensi, wrapper subprocess.
- `app/api/admin/backup/route.ts` (`GET`, `maxDuration = 600`), `app/api/admin/restore/route.ts` (`POST`, `maxDuration = 600`).
- `scripts/scheduled-backup.ts` (`npm run backup:scheduler`), `scripts/restore-from-file.ts` (`npm run backup:restore`).
- `scripts/migrate.ts` (`npm run db:migrate`), `scripts/baseline-existing.ts`, `scripts/seed.ts` (`npm run seed`), `scripts/seed-users.ts` (`npm run seed:users`), `scripts/reset-devices.ts` (`npm run reset:devices`).
- `actions/update.ts`, `app/[locale]/(dashboard)/admin/backup/page.tsx`, `app/[locale]/(dashboard)/admin/update/page.tsx`, `components/admin/backup-form.tsx`, `version.json`.
- Infra: `Dockerfile`, `docker-compose.yml`, `deploy.sh`, `update.sh`, `update.ps1`, `update.bat`.

## Relasi
- Memanggil: `core-auth-platform` (`lib/action-auth.ts`, `lib/audit.ts`, `lib/database-url.ts`).
- Dipanggil oleh: `core-auth-platform` (`lib/metrics.ts` melacak `lastBackupAt`/`lastRestoreAt`, navigasi admin).
- Tabel terkait: `audit_logs` dan seluruh skema PostgreSQL saat backup/restore/migrasi.
- Kontrak operasional: `docker-compose.yml` menjalankan `app`, `db`, `syslog-receiver`, `siem-parser`, `siem-rules`, `siem-alerts`, `siem-ai`, `siem-retention`, `siem-snapshot`, `siem-response`, `incidents-overdue-notify`, `backup-scheduler`, `network-doc-sync`, `watchguard-worker`, dan `epdr-retention`.

## Perintah Tes
- `npx vitest run lib/backup scripts/migrate.test.ts scripts/dockerfile.test.ts scripts/deploy-secrets.test.ts scripts/update-scripts.test.ts`

## Jebakan
- `resolveBackupEnv` (`lib/backup/env.ts`) **wajib** menerima `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME` terpisah; tidak mem-parsing `DATABASE_URL`.
- `scripts/migrate.ts` mengeksekusi migrasi berdasarkan urutan array `idx` di `drizzle/meta/_journal.json` (bukan timestamp `when`) dan menyelaraskan ulang sequence tabel migrasi setelah baseline seeding.
- Jangan jalankan `drizzle-kit generate` / `push` (lihat aturan migrasi di `docs/modules/core-auth-platform.md` dan `CLAUDE.md`).
- `version.json` mencatat versi `1.2.2` sementara `package.json` mencatat `1.4.1` (sinkronisasi versi belum selaras; `actions/update.ts` membaca `version.json`).
- `app/api/admin/restore/route.ts` tidak masuk `csrfExemptPrefixes` sehingga request `POST` butuh header CSRF valid.
