# Core, Auth & Platform

## Fungsi
Menyediakan autentikasi sesi, CSRF, rate-limit login, RBAC multi-site (`superadmin`/`admin`/`staff`), routing i18n (`id`/`en`, `as-needed`), koneksi DB lazy singleton, logging audit, enkripsi string, validasi upload, health/metrics endpoint, dan shell UI bersama.

## File Inti
- `middleware.ts` — `runtime = "nodejs"`; rewrite `/uploads/*` → `/api/uploads/*`; CSRF gate untuk API mutasi (kecuali `csrfExemptPrefixes`: `/api/health`, `/api/metrics`, `/api/siem-ingest`, `/api/ncm/ingest`, `/api/ncm/devices`); i18n `next-intl` dulu baru cek sesi & `activeSiteId`; rate limit `POST /login` (5/menit/IP in-memory).
- `db/index.ts`, `db/schema.ts` — Proxy lazy singleton `db` (`DB_POOL_MAX` 1–50, default 10) dan 80 tabel `pgTable(...)`.
- `lib/env.ts`, `lib/env-dev.ts`, `lib/database-url.ts` — validasi env Zod; `buildDatabaseUrl` dari `DATABASE_URL` atau `DB_HOST`/`DB_USER`/`DB_PASSWORD`/`DB_NAME`.
- `lib/session.ts`, `lib/session-token.ts`, `lib/session-auth.ts` — JWT HS256 (`7d`), validasi fail-closed ke DB (user aktif, role, fingerprint password).
- `lib/action-auth.ts`, `lib/permissions.ts`, `lib/site-access.ts`, `lib/cron-auth.ts` — guard Server Action (`requireSuperadminAction`, `requireActiveSiteAction`, `requireActiveSiteAdminAction`) dan Bearer `CRON_SECRET` fail-closed.
- `lib/csrf.ts`, `lib/csrf-token.ts`, `lib/rate-limit.ts`, `lib/crypto.ts`, `lib/audit.ts`, `lib/upload.ts`, `lib/base-origin.ts`, `lib/db-errors.ts` — util keamanan, enkripsi, audit trail, dan validasi file upload (magic bytes).
- `i18n/routing.ts`, `i18n/request.ts`, `messages/id.json`, `messages/en.json` — konfigurasi lokal (`defaultLocale: "id"`).
- `actions/auth.ts`, `actions/users.ts`, `actions/sites.ts`, `actions/settings.ts`, `actions/migrate-multisite.ts` — mutasi akun, site, pengaturan global.
- `app/api/health/route.ts`, `app/api/metrics/route.ts`, `app/api/uploads/[...path]/route.ts`, `app/uploads/[...path]/route.ts` — probe publik, metrik admin, penyajian upload.
- `lib/ui/navigation.ts`, `lib/ui/datetime.ts`, `lib/ui/status.ts`, `components/ui/`, `components/auth/login-form.tsx`, `components/profile/profile-form.tsx`, `components/mobile/` — navigasi berbasis role (`getAppNavigation`) dan komponen bersama.
- `next.config.ts`, `vitest.config.ts`, `drizzle.config.ts`, `tsconfig.json` — config build (`standalone`), test (`server-only` stub), Drizzle.

## Relasi
- Dipanggil oleh: seluruh modul fitur (guard `lib/action-auth.ts`, `db`, `lib/audit.ts`, `lib/crypto.ts`, `lib/upload.ts`, `lib/cron-auth.ts`, `components/ui/`).
- Memanggil: `lib/ui/navigation.ts` / layout menautkan rute modul lain; `lib/metrics.ts` merangkum metrik SIEM, EPDR, dan backup.
- Tabel bersama: `sites`, `site_telegram_chat_ids`, `site_webhook_urls`, `site_email_addresses`, `users`, `user_sites`, `global_settings`, `audit_logs`, `notification_reads`.
- Kontrak lintas modul: `requireActiveSiteAction()` / `requireActiveSiteAdminAction()` menjamin `activeSiteId: number`; `requireSuperadminAction()` mengizinkan `activeSiteId: number | null`.

## Perintah Tes
- `npx vitest run lib/session-auth.test.ts lib/session-token.test.ts lib/permissions.test.ts lib/csrf.test.ts lib/cron-auth.test.ts lib/crypto.test.ts lib/audit.test.ts lib/env.test.ts lib/upload.test.ts lib/i18n-messages.test.ts lib/rate-limit.test.ts actions/auth.test.ts actions/read-actions-auth.test.ts`

## Jebakan
- `db:generate` dan `db:push` dihapus dari `package.json`: snapshot `drizzle/meta/0023_snapshot.json` tertinggal dari jurnal `0024`–`0089` (dan `0016_si_partitioned.down.sql` tidak dijurnal). Semua perubahan skema wajib SQL manual di `drizzle/` + entri `drizzle/meta/_journal.json`.
- `app/api/metrics/route.ts` memakai `requireSuperadminAction()` (401 jika tidak login), bukan endpoint scrape publik.
- `app/api/health/route.ts` membuat `Pool({ max: 1 })` sendiri (tidak lewat `db/index.ts`).
- `middleware.ts` memasukkan `/api/siem-ingest` di `csrfExemptPrefixes`, padahal route handler-nya tidak ada di `app/api/`.
- Rate-limit `POST /login` bersifat per-process memory; multi-worker butuh store bersama (belum ada; lockout 5 gagal/15 menit jadi cadangan).
- `lib/env.ts` melempar error di `NODE_ENV=production` jika `SESSION_SECRET` kosong/default atau `AI_KEY_ENCRYPTION_SECRET` kosong.
- `vitest.config.ts` me-mock `server-only` ke file kosong; tes tidak otomatis membuktikan boundary SSR Next.js.
