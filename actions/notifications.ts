"use server";

import { and, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  checklistEntries,
  checklistItems,
  checklistRevisions,
  devices,
  emailAlerts,
  epdrDetections,
  epdrLocalApprovals,
  incidents,
  notificationReads,
  siemFindings,
  watchguardConnections,
} from "@/db/schema";
import { requireActiveSiteAction } from "@/lib/action-auth";
import { hasAdminAccess } from "@/lib/site-access";

export type NotificationGroup = "action" | "audit" | "system";
export type NotificationSeverity = "danger" | "warning" | "info" | "neutral";

export type NotificationItem = {
  key: string;
  group: NotificationGroup;
  title: string;
  description: string;
  categoryLabel: string;
  actionLabel: string;
  href: string;
  createdAt: string;
  severity: NotificationSeverity;
  isRead: boolean;
};

export type NotificationFeedResult = {
  items: NotificationItem[];
  counts: {
    all: number;
    unread: number;
    action: number;
    audit: number;
    system: number;
  };
};

const EMPTY_FEED: NotificationFeedResult = {
  items: [],
  counts: { all: 0, unread: 0, action: 0, audit: 0, system: 0 },
};

export async function getNotifications(): Promise<NotificationFeedResult> {
  const auth = await requireActiveSiteAction();
  if (!auth.ok) return EMPTY_FEED;

  const siteId = auth.activeSiteId;
  const userId = auth.session.userId;
  const isAdmin = await hasAdminAccess();
  const todayIso = new Date().toISOString().split("T")[0];
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const rawItems: Omit<NotificationItem, "isRead">[] = [];

  // 1. Open / Critical / Overdue Incidents (Perlu Tindakan)
  try {
    const openIncidents = await db
      .select({
        id: incidents.id,
        title: incidents.title,
        severity: incidents.severity,
        status: incidents.status,
        dueDate: incidents.dueDate,
        createdAt: incidents.createdAt,
        deviceName: devices.name,
      })
      .from(incidents)
      .leftJoin(devices, eq(incidents.deviceId, devices.id))
      .where(and(eq(incidents.siteId, siteId), ne(incidents.status, "Verified")))
      .orderBy(desc(incidents.createdAt))
      .limit(15);

    const now = Date.now();
    for (const inc of openIncidents) {
      const overdue = Boolean(inc.dueDate && inc.dueDate.getTime() < now);
      const isUrgent = inc.severity === "Critical" || overdue;
      rawItems.push({
        key: `incident:${inc.id}:${inc.status}`,
        group: "action",
        title: inc.title,
        description: `${inc.deviceName ? `${inc.deviceName} · ` : ""}${inc.severity} · ${inc.status}${overdue ? " · Overdue" : ""}`,
        categoryLabel: overdue ? "Overdue Incident" : `Incident ${inc.severity}`,
        actionLabel: "Buka Incident",
        href: `/admin/incidents/${inc.id}`,
        createdAt: (inc.createdAt ?? new Date()).toISOString(),
        severity: isUrgent ? "danger" : "warning",
      });
    }
  } catch { /* ignore */ }

  // 2. Admin-only security signals: EPDR Approvals, EPDR Threats, SIEM Findings
  if (isAdmin) {
    try {
      const pendingApprovals = await db
        .select({
          id: epdrLocalApprovals.id,
          actionIntent: epdrLocalApprovals.actionIntent,
          createdAt: epdrLocalApprovals.createdAt,
        })
        .from(epdrLocalApprovals)
        .where(and(eq(epdrLocalApprovals.siteId, siteId), eq(epdrLocalApprovals.status, "pending")))
        .orderBy(desc(epdrLocalApprovals.createdAt))
        .limit(5);

      for (const ap of pendingApprovals) {
        rawItems.push({
          key: `epdr-approval:${ap.id}`,
          group: "action",
          title: `Approval EPDR: ${ap.actionIntent}`,
          description: "Permintaan aksi respons Endpoint Security menunggu persetujuan admin.",
          categoryLabel: "EPDR Approval",
          actionLabel: "Buka Approval",
          href: "/admin/epdr/approvals",
          createdAt: ap.createdAt.toISOString(),
          severity: "warning",
        });
      }
    } catch { /* ignore */ }

    try {
      const recentThreats = await db
        .select({
          id: epdrDetections.id,
          threatName: epdrDetections.threatName,
          category: epdrDetections.category,
          severity: epdrDetections.severity,
          detectedAt: epdrDetections.detectedAt,
        })
        .from(epdrDetections)
        .where(and(
          eq(epdrDetections.siteId, siteId),
          isNull(epdrDetections.ignoredReason),
          inArray(epdrDetections.severity, ["High", "Critical", "high", "critical"]),
          gte(epdrDetections.detectedAt, sevenDaysAgo),
        ))
        .orderBy(desc(epdrDetections.detectedAt))
        .limit(5);

      for (const threat of recentThreats) {
        rawItems.push({
          key: `epdr-threat:${threat.id}`,
          group: "action",
          title: threat.threatName || `EPDR Threat (${threat.category})`,
          description: `Deteksi keamanan ${threat.severity} pada Endpoint Security.`,
          categoryLabel: "EPDR Threat",
          actionLabel: "Buka Threat",
          href: "/admin/epdr/threats",
          createdAt: threat.detectedAt.toISOString(),
          severity: "danger",
        });
      }
    } catch { /* ignore */ }

    try {
      const openFindings = await db
        .select({
          id: siemFindings.id,
          title: siemFindings.title,
          severity: siemFindings.severity,
          lastSeenAt: siemFindings.lastSeenAt,
        })
        .from(siemFindings)
        .where(and(
          eq(siemFindings.siteId, siteId),
          eq(siemFindings.status, "Open"),
          inArray(siemFindings.severity, ["High", "Critical"]),
        ))
        .orderBy(desc(siemFindings.lastSeenAt))
        .limit(5);

      for (const finding of openFindings) {
        rawItems.push({
          key: `siem-finding:${finding.id}`,
          group: "action",
          title: finding.title,
          description: `Temuan SIEM ${finding.severity} masih berstatus Open.`,
          categoryLabel: "SIEM Finding",
          actionLabel: "Buka SIEM",
          href: "/admin/siem/findings",
          createdAt: finding.lastSeenAt.toISOString(),
          severity: finding.severity === "Critical" ? "danger" : "warning",
        });
      }
    } catch { /* ignore */ }
  }

  // 3. Audit & Jadwal: Today's incomplete audit + recent backdated audit revisions
  try {
    const [totalDevRes, todayCheckedRes] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` })
        .from(devices)
        .where(and(eq(devices.siteId, siteId), eq(devices.excludeChecklist, false))),
      db.select({ count: sql<number>`count(DISTINCT ${checklistItems.deviceId})::int` })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(and(eq(checklistEntries.siteId, siteId), eq(checklistEntries.checkDate, todayIso))),
    ]);
    const totalDevices = Number(totalDevRes[0]?.count ?? 0);
    const checkedToday = Number(todayCheckedRes[0]?.count ?? 0);
    if (totalDevices > 0 && checkedToday < totalDevices) {
      const remaining = totalDevices - checkedToday;
      rawItems.push({
        key: `audit-incomplete:${siteId}:${todayIso}:${remaining}`,
        group: "audit",
        title: `Audit hari ini belum selesai (${checkedToday}/${totalDevices})`,
        description: `Masih ada ${remaining} perangkat yang belum diperiksa untuk tanggal ${todayIso}.`,
        categoryLabel: "Audit Harian",
        actionLabel: "Lanjutkan Audit",
        href: "/audit/new",
        createdAt: new Date().toISOString(),
        severity: "info",
      });
    }
  } catch { /* ignore */ }

  try {
    const recentBackdates = await db
      .select({
        id: checklistRevisions.id,
        checkDate: checklistRevisions.checkDate,
        editedByUsername: checklistRevisions.editedByUsername,
        reason: checklistRevisions.reason,
        createdAt: checklistRevisions.createdAt,
      })
      .from(checklistRevisions)
      .where(and(
        eq(checklistRevisions.siteId, siteId),
        eq(checklistRevisions.isBackdated, true),
        gte(checklistRevisions.createdAt, sevenDaysAgo),
      ))
      .orderBy(desc(checklistRevisions.createdAt))
      .limit(5);

    for (const rev of recentBackdates) {
      rawItems.push({
        key: `backdate-rev:${rev.id}`,
        group: "audit",
        title: `Audit Backdate (${rev.checkDate})`,
        description: `Diverifikasi oleh ${rev.editedByUsername}${rev.reason ? ` — ${rev.reason}` : ""}`,
        categoryLabel: "Backdate Audit",
        actionLabel: "Buka Report",
        href: "/report",
        createdAt: rev.createdAt.toISOString(),
        severity: "warning",
      });
    }
  } catch { /* ignore if migration 0089 not applied yet */ }

  // 4. Sistem & Info: WatchGuard EPDR connection problem + failed email alerts
  if (isAdmin) {
    try {
      const [conn] = await db
        .select({
          id: watchguardConnections.id,
          enabled: watchguardConnections.enabled,
          lastSyncError: watchguardConnections.lastSyncError,
          lastEndpointSyncAt: watchguardConnections.lastEndpointSyncAt,
          updatedAt: watchguardConnections.updatedAt,
        })
        .from(watchguardConnections)
        .where(eq(watchguardConnections.siteId, siteId))
        .limit(1);

      if (conn?.enabled && conn.lastSyncError) {
        rawItems.push({
          key: `epdr-sync-error:${conn.id}:${conn.updatedAt?.toISOString() ?? "err"}`,
          group: "system",
          title: "Koneksi WatchGuard EPDR bermasalah",
          description: "Sinkronisasi terakhir gagal atau belum lengkap. Periksa koneksi Endpoint Security.",
          categoryLabel: "Endpoint Security",
          actionLabel: "Cek Koneksi",
          href: "/admin/epdr",
          createdAt: (conn.updatedAt ?? new Date()).toISOString(),
          severity: "danger",
        });
      }
    } catch { /* ignore */ }

    try {
      const failedEmails = await db
        .select({
          id: emailAlerts.id,
          subject: emailAlerts.subject,
          recipientName: emailAlerts.recipientName,
          createdAt: emailAlerts.createdAt,
        })
        .from(emailAlerts)
        .where(and(
          eq(emailAlerts.siteId, siteId),
          eq(emailAlerts.status, "failed"),
          gte(emailAlerts.createdAt, sevenDaysAgo),
        ))
        .orderBy(desc(emailAlerts.createdAt))
        .limit(5);

      for (const mail of failedEmails) {
        rawItems.push({
          key: `email-failed:${mail.id}`,
          group: "system",
          title: `Gagal kirim email: ${mail.recipientName || "PIC"}`,
          description: mail.subject,
          categoryLabel: "Email Alert",
          actionLabel: "Buka Email Log",
          href: "/admin/email-log",
          createdAt: (mail.createdAt ?? new Date()).toISOString(),
          severity: "neutral",
        });
      }
    } catch { /* ignore */ }
  }

  // Sort newest first within each group / overall
  rawItems.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Load persisted read state
  const keys = rawItems.map((item) => item.key);
  let readSet = new Set<string>();
  if (keys.length > 0) {
    try {
      const readRows = await db
        .select({ key: notificationReads.notificationKey })
        .from(notificationReads)
        .where(and(eq(notificationReads.userId, userId), inArray(notificationReads.notificationKey, keys)));
      readSet = new Set(readRows.map((r) => r.key));
    } catch { /* ignore if migration 0089 not applied yet */ }
  }

  const items: NotificationItem[] = rawItems.map((item) => ({
    ...item,
    isRead: readSet.has(item.key),
  }));

  return {
    items,
    counts: {
      all: items.length,
      unread: items.filter((i) => !i.isRead).length,
      action: items.filter((i) => i.group === "action").length,
      audit: items.filter((i) => i.group === "audit").length,
      system: items.filter((i) => i.group === "system").length,
    },
  };
}

export async function markNotificationRead(key: string): Promise<{ ok: boolean }> {
  const auth = await requireActiveSiteAction();
  if (!auth.ok || !key.trim()) return { ok: false };
  try {
    await db
      .insert(notificationReads)
      .values({ userId: auth.session.userId, notificationKey: key.slice(0, 160), readAt: new Date() })
      .onConflictDoUpdate({
        target: [notificationReads.userId, notificationReads.notificationKey],
        set: { readAt: new Date() },
      });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function markAllNotificationsRead(keys: string[]): Promise<{ ok: boolean }> {
  const auth = await requireActiveSiteAction();
  if (!auth.ok || keys.length === 0) return { ok: false };
  const cleanKeys = [...new Set(keys.map((k) => k.trim().slice(0, 160)).filter(Boolean))].slice(0, 100);
  if (cleanKeys.length === 0) return { ok: true };
  try {
    const now = new Date();
    await db
      .insert(notificationReads)
      .values(cleanKeys.map((key) => ({ userId: auth.session.userId, notificationKey: key, readAt: now })))
      .onConflictDoNothing();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
