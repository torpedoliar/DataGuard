# Incidents & Notifications

## Fungsi
Mengelola siklus hidup insiden (SLA due date, penugasan, update, transisi status, pembuatan insiden otomatis dari checklist/SIEM/NCM/EPDR), feed notifikasi lintas modul (status baca per user), log email alert, pengiriman Telegram/email, serta eskalasi insiden overdue.

## File Inti
- `actions/incidents.ts` — `getIncidentStats`, `getIncidents`, `getIncidentDetail`, `getAssignableIncidentUsers`, `createIncidentsForChecklistItems`, `assignIncident`, `addIncidentUpdate`, `changeIncidentStatus`.
- `lib/incidents.ts` — tipe status/severity (`Open`, `In Progress`, `Resolved`, `Verified`; `Low`, `Medium`, `High`, `Critical`), `calculateIncidentDueDate`, `canTransitionIncidentStatus`, kategori/aksi resolusi.
- `actions/notifications.ts` — `getNotifications`, `markNotificationRead`, `markAllNotificationsRead` (grup `"action" | "audit" | "system"`).
- `actions/email-log.ts` — `getEmailAlerts` dari tabel `email_alerts`.
- `lib/email.ts` — resolusi penerima PIC (`resolveChecklistPicRecipients`), template subjek/isi email.
- `lib/telegram.ts` — `getTelegramBotToken`, `escapeTelegramHtml`, `renderTelegramTemplate`, `sendTelegramAlert` (`TELEGRAM_FETCH_TIMEOUT_MS = 10_000`).
- `lib/notification-url.ts` — `resolveNotificationBaseUrl`, `rememberNotificationBaseUrl` (memakai `APP_URL` atau fallback host login).
- `scripts/notify-overdue-incidents.ts`, `scripts/notify-overdue-loop.ts` — worker eskalasi insiden melewati tenggat (`npm run incidents:notify-overdue`, `npm run incidents:notify-overdue:loop`).
- Route & UI: `app/[locale]/(dashboard)/admin/incidents/page.tsx`, `app/[locale]/(dashboard)/admin/incidents/[id]/page.tsx`, `app/[locale]/(dashboard)/admin/email-log/page.tsx`, `components/admin/incident-table.tsx`, `components/admin/incident-detail.tsx`, `components/admin/incident-assignment-form.tsx`, `components/admin/incident-status-form.tsx`, `components/admin/incident-update-form.tsx`, `components/admin/email-log-client.tsx`, `components/admin/site-telegram-chats.tsx`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/action-auth.ts`, `lib/audit.ts`, `lib/env.ts`).
- Dipanggil oleh: `audit-checklist` (`createIncidentsForChecklistItems`), `ncm-network-docs` (auto-incident heartbeat offline/drift), `siem` (buat insiden dari finding + util Telegram/email), `watchguard-epdr` (handoff insiden).
- Tabel bersama: `incidents`, `incident_updates`, `email_alerts`, `notification_reads`, `site_telegram_chat_ids`, `site_email_addresses`, `site_webhook_urls`.
- Kontrak bersama: SLA `calculateIncidentDueDate` = Critical `+4 jam`, High `+1 hari`, Medium `+3 hari`, Low `+7 hari`.

## Perintah Tes
- `npx vitest run lib/incidents.test.ts lib/email.test.ts lib/telegram.test.ts lib/notification-url.test.ts actions/notifications.test.ts`

## Jebakan
- `canTransitionIncidentStatus` di `lib/incidents.ts` menolak transisi ke `Resolved`/`Verified` jika `resolutionProvided` tidak true; admin di status `Verified` hanya boleh mengembalikan ke `Open`.
- `lib/telegram.ts` mengirim HTML (`escapeTelegramHtml`); input mentah yang tidak di-escape dapat memutus pengiriman Telegram atau menimbulkan injeksi markup.
- `scripts/notify-overdue-loop.ts` berjalan sebagai service terpisah `incidents-overdue-notify` di `docker-compose.yml`; token Telegram diambil dari env `TELEGRAM_BOT_TOKEN` atau fallback DB.
- `lib/notification-url.ts` bergantung pada `APP_URL` jika operator tidak ingin fallback ke host login yang tersimpan.
