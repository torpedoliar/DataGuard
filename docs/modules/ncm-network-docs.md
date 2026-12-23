# NCM & Network Docs

## Fungsi
Mengintegrasikan Network Configuration Management (NCM / DataGuard NCM): pengaturan koneksi & webhook per site, ingest event bertanda tangan HMAC, endpoint inventaris perangkat untuk NCM, monitoring heartbeat switch dengan auto-incident, tampilan fleet/drift, serta sinkronisasi dokumentasi jaringan eksternal (switch & port).

## File Inti
- `actions/ncm.ts` — CRUD switch NCM, rotasi kredensial, jadwal, trigger backup, baseline, keputusan review (`decideNcmReview`).
- `actions/ncm-settings.ts`, `actions/ncm-fleet-badge.ts` — konfigurasi koneksi/webhook per site, uji koneksi, badge status fleet.
- `app/api/ncm/ingest/route.ts` — `POST` webhook event masuk (bebas CSRF di `middleware.ts`, auth HMAC `X-NCM-Signature: sha256=<hex>`).
- `app/api/ncm/devices/route.ts` — `GET` daftar perangkat untuk NCM (bebas CSRF, auth `X-API-Key`, `X-NCM-Secret`, atau `Authorization: Bearer <key>`).
- `app/api/cron/ncm-heartbeat/route.ts` — `GET` pemicu eksternal heartbeat (auth `CRON_SECRET` lewat `lib/cron-auth.ts`).
- `lib/ncm.ts`, `lib/ncm-ingest.ts`, `lib/ncm-heartbeat.ts`, `lib/ncm-fleet.ts`, `lib/ncm-setup.ts` — klien API (`NCM_TIMEOUT_MS = 10_000`), verifikasi HMAC `timingSafeEqual`, ambang offline (`NCM_OFFLINE_THRESHOLD = 3`), query fleet/drift.
- `actions/network-docs.ts`, `actions/network-doc-settings.ts`, `lib/network-doc.ts` — sinkronisasi Network Docs (`NETWORK_DOC_TIMEOUT_MS = 10_000`, advisory lock `NETWORK_DOC_SYNC_LOCK_ID = 0x6e646f63`).
- `scripts/ncm-heartbeat-worker.ts`, `scripts/network-doc-worker.ts` — worker (`npm run ncm:heartbeat`, `npm run ncm:heartbeat:run-once`, `npm run network-doc:sync`, `npm run network-doc:sync:loop`).
- Route & UI: `app/[locale]/(dashboard)/admin/ncm/page.tsx`, `app/[locale]/(dashboard)/admin/ncm/fleet/page.tsx`, `app/[locale]/(dashboard)/admin/ncm/history/page.tsx`, `app/[locale]/(dashboard)/admin/network-docs/page.tsx`, `components/admin/ncm-*.tsx`, `components/admin/network-doc-settings-form.tsx`, `components/admin/network-docs-button.tsx`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/action-auth.ts`, `lib/crypto.ts`, `lib/rate-limit.ts`, `lib/cron-auth.ts`), `incidents-notifications` (insiden offline/drift + Telegram), `inventory-facility` (perangkat & port jaringan).
- Dipanggil oleh: `core-auth-platform` (badge nav NCM fleet / tautan pengaturan).
- Tabel bersama: `ncm_settings`, `network_doc_settings`, `devices`, `network_ports`, `incidents`, `incident_updates`, `site_telegram_chat_ids`.

## Perintah Tes
- `npx vitest run actions/ncm.test.ts actions/ncm-settings.test.ts lib/ncm.test.ts lib/ncm-ingest.test.ts lib/ncm-heartbeat.test.ts lib/ncm-fleet.test.ts lib/ncm-setup.test.ts lib/network-doc.test.ts`

## Jebakan
- `app/api/ncm/ingest/route.ts` mengenali site dengan mencoba dekripsi/verifikasi HMAC terhadap setiap secret di `ncm_settings` (aman karena jumlah site kecil; tidak ada kolom routing tambahan).
- `app/api/ncm/devices/route.ts` menerima secret dari `X-API-Key`, `X-NCM-Secret`, atau Bearer; cocokkan dengan `adminApiKey` atau `webhookSecret` yang didekripsi.
- `lib/network-doc.ts` membaca fallback dari `ncm_settings` jika diperlukan dan menggunakan Postgres advisory lock `NETWORK_DOC_SYNC_LOCK_ID` agar sinkronisasi tidak bertabrakan antar proses.
- `scripts/ncm-heartbeat-worker.ts` tidak terdaftar di `docker-compose.yml` (berbeda dari `network-doc-sync` yang terdaftar); gunakan `app/api/cron/ncm-heartbeat/route.ts` atau jalankan worker terpisah.
- Panduan operasional NCM ada di `docs/runbook-ncm-dg.md` (jangan dianggap kode aktual tanpa cek file ini).
