# WatchGuard & EPDR

## Fungsi
Integrasi WatchGuard Cloud / EPDR (ThreatSync & Endpoint Security): autentikasi OAuth & guard pemisah read/write, sinkronisasi endpoint/unmanaged/deteksi, evaluasi rule & exclusions, playbook lokal & provider, alur persetujuan dan eksekusi aksi respons dengan kill switch/cooldown/cap, handoff insiden, notifikasi lokal, dan retensi eksekusi.

## File Inti
- Klien WatchGuard (`lib/watchguard/`): `auth.ts` (cache token OAuth), `regions.ts`, `connection.ts` (resolusi kredensial `ro`/`rw`), `client.ts` (read client), `guard.ts` (`READ_ONLY_BLOCKED`), `write-client.ts`, `write-guard.ts` (allowlist host), `errors.ts` (`redactWatchGuard`), `schemas.ts`, `types.ts`.
- Core EPDR (`lib/epdr/`): `worker-pass.ts`, `sync.ts`, `sync-refresh.ts`, `read-sync-queue.ts`, `detect-ingest.ts`, `detections.ts`, `detection-evidence.ts`, `detection-attachment.ts`, `correlation.ts`, `posture.ts`, `health.ts`, `policy.ts`, `approval-policy.ts`, `response-policy.ts`, `local-response-policy.ts`, `local-playbook-engine.ts`, `operational-playbooks.ts`, `playbooks.ts`, `playbook-config.ts`, `playbook-version.ts`, `execution-engine.ts`, `execution-store.ts`, `execution-dispatch.ts`, `execution-reconcile.ts`, `execution-policy.ts`, `execution-payload.ts`, `execution-request.ts`, `execution-jobs.ts`, `execution-capability.ts`, `dispatcher.ts`, `capabilities.ts`, `local-capabilities.ts`, `write-activation.ts`, `incident-handoff.ts`, `local-notification-outbox.ts`, `local-notification-schedule.ts`, `retention.ts`, `display-time-zone.ts`.
- Server Actions: `actions/watchguard-settings.ts` serta `actions/epdr-*.ts` (endpoints, overview, threats, read-sync, rules, playbooks, local-playbooks, operational-playbooks, playbook-history, local-approvals, executions, execution-health, responses, provider-targets, incident-handoff, notifications, operations, settings, write-settings, time-zone).
- Worker & CLI: `scripts/watchguard-worker.ts` (`watchguard:worker`, `watchguard:worker:run-once`), `scripts/healthcheck-watchguard.ts` (`watchguard:healthcheck`), `scripts/epdr-retention-worker.ts` (`epdr:retention`, `epdr:retention:run-once`), `scripts/epdr-enable-writes.ts` (`epdr:enable-writes`), `scripts/epdr-postgres-check.ts`, `scripts/epdr-postgres-integration.ts`.
- Cron, Route & UI: `app/api/cron/epdr-retention/route.ts`, `app/[locale]/(dashboard)/admin/epdr/layout.tsx`, `app/[locale]/(dashboard)/admin/epdr/page.tsx` (+ `endpoints/`, `threats/`, `playbooks/`, `approvals/`, `activity/`, `settings/`), `app/[locale]/(dashboard)/admin/settings/watchguard/page.tsx`, `components/admin/epdr/`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/session.ts`, `lib/site-access.ts`, `lib/action-auth.ts`, `lib/crypto.ts`, `lib/audit.ts`, `lib/cron-auth.ts`), `incidents-notifications` (handoff insiden).
- Dipanggil oleh: `core-auth-platform` (`lib/metrics.ts`, navigasi admin).
- Tabel bersama (36 tabel di `db/schema.ts`): `watchguard_connections`, `watchguard_global_settings`, `epdr_site_settings`, `epdr_endpoints`, `epdr_unmanaged_devices`, `epdr_detections`, `epdr_detection_read_evidence`, `epdr_sync_runs`, `epdr_read_sync_requests`, `epdr_provider_incidents`, `epdr_provider_incident_targets`, `epdr_rules`, `epdr_rule_evaluations`, `epdr_playbook_versions`, `epdr_playbook_runs`, `epdr_local_playbook_runs`, `epdr_local_playbook_steps`, `epdr_local_approvals`, `epdr_local_notification_policies`, `epdr_local_notification_outbox`, `epdr_local_notifications`, `epdr_local_notification_audit`, `epdr_actions`, `epdr_action_incident_links`, `epdr_attempts`, `epdr_attempt_events`, `epdr_workflows`, `epdr_worker_heartbeats`, `epdr_provider_sync_outbox`, `epdr_response_bindings`, `epdr_response_recommendations`, `epdr_response_request_links`, `epdr_incident_handoffs`, `epdr_exclusions`, `epdr_campaigns`, `epdr_health_cases`.

## Perintah Tes
- `npx vitest run lib/watchguard lib/epdr actions/epdr-executions.test.ts scripts/watchguard-worker.test.ts scripts/watchguard-deployment.test.ts`
- Integrasi PostgreSQL terisolasi: `npm run test:epdr:postgres` dan `npm run test:epdr:postgres:integration`

## Jebakan
- `lib/watchguard/guard.ts` memblokir semua metode selain GET terizinkan dan satu POST (`/oauth/token`) dengan `WATCHGUARD_READ_ONLY_BLOCKED` sebelum koneksi dibuka; jalur tulis wajib melalui `lib/watchguard/write-client.ts` dan `lib/watchguard/write-guard.ts` (`host_not_allowlisted`).
- `scripts/epdr-enable-writes.ts` default dry-run, hanya memperlebar allowlist (tidak pernah menghapus aksi), tidak menyentuh kill switch, dan butuh `--confirm`; setiap eksekusi tetap tunduk pada `EXECUTABLE_ACTION_TYPES`, kill switch global/site, approval site-admin, cooldown, dan cap per jam.
- `lib/epdr/execution-engine.ts` mengunci ownership dengan transaksi `claim` yang commit baris attempt sebelum `send` berjalan.
- `DEFAULT_ATTEMPT_RETENTION_DAYS = 90` dan `DEFAULT_RESULT_RETENTION_DAYS = 180` di `lib/epdr/retention.ts`; `watchguard-worker` dan `epdr-retention` terdaftar sebagai service di `docker-compose.yml`.
- Panduan operasional tersedia di `docs/runbook-watchguard-epdr.md` (rujuk kode sebagai sumber kebenaran).
