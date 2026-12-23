# SIEM (Syslog, Parser, Rules, Alerts, AI & SOAR)

## Fungsi
Menjalankan pipeline keamanan log end-to-end: penerima syslog (UDP/TCP/TLS), parsing & normalisasi multi-vendor, enrichment sumber/aset, evaluasi rule & IOC, manajemen temuan & komentar analis, alert (Telegram/webhook/email), antrean analisis AI, aksi respons SOAR bertingkat persetujuan, snapshot dashboard, partisi mingguan, dan retensi data.

## Aturan Wajib SIEM (dipindah dari GEMINI.md)
- **Pemisahan worker**: `scripts/syslog-receiver.ts` adalah proses standalone, bukan route Next.js; jalur receiver tetap ringan (terima paket + batch insert DB).
- **Immutabilitas data**: log mentah disimpan terpisah di `syslog_events_raw` (immutable), terpisah dari event terparse di `syslog_events`.
- **Pipeline berlapis**: pisahkan tegas parsing → normalisasi → enrichment → rule analysis.
- **Keamanan & redaksi**: sanitasi/escape log mentah sebelum render UI; wajib redaksi secret (`lib/siem/redaction.ts`) sebelum alerting atau analisis AI.
- **Standar tes**: pendekatan TDD untuk fitur/fase SIEM (tulis tes dulu); setiap finding wajib terhubung ke ID sample event (`siem_evidence_events`).

## File Inti
- Pipeline: `lib/siem/receiver.ts`, `lib/siem/syslog-parser.ts`, `lib/siem/process-raw-event.ts`, `lib/siem/normalizers/` (10 vendor: `checkpoint`, `cisco`, `fortigate`, `generic`, `juniper`, `linux`, `mikrotik`, `paloalto`, `watchguard`, `types`), `lib/siem/source-enrichment.ts`, `lib/siem/redaction.ts`.
- Rule & IOC: `lib/siem/rule-engine.ts`, `lib/siem/rule-runner.ts`, `lib/siem/default-rules.ts`, `lib/siem/attack-tactics.ts`, `lib/siem/coverage-reference.ts`, `lib/siem/evidence.ts`, `lib/siem/human-analysis.ts`.
- Alert, AI, Snapshot, Retensi: `lib/siem/alerts.ts`, `lib/siem/ai-analysis.ts`, `lib/siem/ai-queue.ts`, `lib/siem/snapshots.ts`, `lib/siem/partitioning.ts`, `lib/siem/retention.ts`.
- Server Actions: `actions/siem-dashboard.ts`, `actions/siem-syslog.ts`, `actions/siem-events.ts`, `actions/siem-sources.ts`, `actions/siem-iocs.ts`, `actions/siem-findings.ts`, `actions/siem-finding-case.ts`, `actions/siem-response-actions.ts`, `actions/siem-ai.ts`, `actions/siem-settings.ts`.
- Worker (`docker-compose.yml` & `package.json`): `scripts/syslog-receiver.ts` (`syslog:receiver`), `scripts/siem-parser-worker.ts` (`siem:parser`), `scripts/siem-rule-worker.ts` (`siem:rules`), `scripts/siem-alert-worker.ts` (`siem:alerts`), `scripts/siem-ai-worker.ts` (`siem:ai`), `scripts/siem-snapshot-worker.ts` (`siem:snapshot`), `scripts/siem-response-worker.ts` (`siem:response`), `scripts/siem-retention-worker.ts` (`siem:retention`, `siem:retention:run-once`).
- Cron & Util: `app/api/cron/siem-retention/route.ts`, `scripts/siem-partition-migrate.ts`, `scripts/siem-purge-old-data.ts`, `scripts/healthcheck-syslog-receiver.ts`, `scripts/healthcheck-siem-parser.ts`, `scripts/healthcheck-siem-alerts.ts`.
- Route & UI: `app/[locale]/(dashboard)/admin/siem/page.tsx` (+ `events/`, `findings/`, `iocs/`, `rules/`, `sources/`, `syslog/`) dan komponen `siem-*.tsx` di `components/admin/`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/action-auth.ts`, `lib/crypto.ts`, `lib/audit.ts`, `lib/cron-auth.ts`), `incidents-notifications` (`createIncidentFromSiemFinding`, `lib/telegram.ts`).
- Dipanggil oleh: `core-auth-platform` (`lib/metrics.ts`, navigasi admin).
- Tabel bersama: `syslog_sources`, `syslog_events_raw`, `syslog_events`, `siem_rules`, `siem_iocs`, `siem_seen_state`, `siem_findings`, `siem_finding_comments`, `siem_response_actions`, `siem_alerts`, `siem_ai_jobs`, `siem_settings`, `siem_events_quarantine`, `siem_dashboard_snapshots`, `siem_evidence_events`.

## Perintah Tes
- `npx vitest run lib/siem actions/siem-ai.test.ts actions/siem-events.test.ts actions/siem-iocs.test.ts`

## Jebakan
- `actions/siem-response-actions.ts` menegakkan two-person rule (`action.requestedById === auth.session.userId` ditolak); `scripts/siem-response-worker.ts` hanya mengeksekusi baris berstatus `"approved"` (POST ke `webhookUrl`, timeout 15s).
- `aiApiKey` di `siem_settings` dienkripsi at rest (`decryptIfEncrypted` di `lib/siem/ai-queue.ts`); override env lewat `SIEM_AI_ENDPOINT_URL` dan `SIEM_AI_API_KEY`.
- `DEFAULT_SIEM_RETENTION_DAYS` (`lib/siem/retention.ts`): raw 90, events 180, findings 365, alerts 365 hari; partisi mingguan berbasis Senin UTC (`lib/siem/partitioning.ts`).
- `scripts/syslog-receiver.ts` mendukung transport UDP, TCP, dan TLS (bukan hanya UDP 514), dan menulis health file JSON (`/tmp/dccheck-syslog-receiver.health.json`).
- `syslog_events_raw` dan `syslog_events` sangat bergantung pada skema partisi (`scripts/siem-partition-migrate.ts`); lihat juga `docs/operator-guide-siem-coverage-sources.md`.
