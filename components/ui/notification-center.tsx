"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  ClipboardCheck,
  Info,
  Loader2,
  Search,
  ShieldAlert,
  X,
  Zap,
} from "lucide-react";
import clsx from "clsx";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationFeedResult,
  type NotificationGroup,
  type NotificationItem,
} from "@/actions/notifications";

type FilterTab = "all" | NotificationGroup;

function formatRelativeTime(iso: string): string {
  const diffSec = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
  if (abs < 60) return "baru saja";
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  return rtf.format(Math.round(diffSec / 86400), "day");
}

const GROUP_META: Record<NotificationGroup, { heading: string; tab: string; summary: string; accent: string }> = {
  action: {
    heading: "PERLU TINDAKAN",
    tab: "Tindakan",
    summary: "perlu tindakan",
    accent: "text-ops-orange",
  },
  audit: {
    heading: "AUDIT & JADWAL",
    tab: "Audit",
    summary: "audit & jadwal",
    accent: "text-ops-info",
  },
  system: {
    heading: "SISTEM & INFO",
    tab: "Sistem",
    summary: "sistem & info",
    accent: "text-ops-muted",
  },
};

function GroupIcon({ group, severity }: { group: NotificationGroup; severity: NotificationItem["severity"] }) {
  if (group === "action") {
    return severity === "danger" ? <ShieldAlert className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />;
  }
  if (group === "audit") return <ClipboardCheck className="size-4" aria-hidden />;
  return <Info className="size-4" aria-hidden />;
}

export default function NotificationCenter({
  username,
  activeSiteId,
  label = "Notifications",
}: {
  username: string;
  activeSiteId: number | null;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feed, setFeed] = useState<NotificationFeedResult>({
    items: [],
    counts: { all: 0, unread: 0, action: 0, audit: 0, system: 0 },
  });
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const loadFeed = useCallback(async (showSpinner = false) => {
    if (!activeSiteId) return;
    if (showSpinner) setLoading(true);
    try {
      const data = await getNotifications();
      setFeed(data);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [activeSiteId]);

  useEffect(() => {
    void loadFeed(false);
    const interval = setInterval(() => {
      void loadFeed(false);
    }, 60_000);
    return () => clearInterval(interval);
  }, [loadFeed]);

  useEffect(() => {
    if (!open) return;
    void loadFeed(feed.items.length === 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, loadFeed, feed.items.length]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return feed.items.filter((item) => {
      if (activeTab !== "all" && item.group !== activeTab) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [feed.items, activeTab, query]);

  const groupedSections = useMemo(() => {
    const order: NotificationGroup[] = activeTab === "all" ? ["action", "audit", "system"] : [activeTab];
    return order
      .map((group) => ({
        group,
        items: filteredItems.filter((item) => item.group === group),
      }))
      .filter((section) => section.items.length > 0);
  }, [filteredItems, activeTab]);

  const handleItemClick = (item: NotificationItem) => {
    if (!item.isRead) {
      setFeed((prev) => ({
        items: prev.items.map((entry) => (entry.key === item.key ? { ...entry, isRead: true } : entry)),
        counts: { ...prev.counts, unread: Math.max(prev.counts.unread - 1, 0) },
      }));
      void markNotificationRead(item.key);
    }
    setOpen(false);
    router.push(item.href);
  };

  const handleMarkAllRead = () => {
    const unreadKeys = feed.items.filter((i) => !i.isRead).map((i) => i.key);
    if (unreadKeys.length === 0) return;
    setFeed((prev) => ({
      items: prev.items.map((entry) => ({ ...entry, isRead: true })),
      counts: { ...prev.counts, unread: 0 },
    }));
    void markAllNotificationsRead(unreadKeys);
  };

  const unreadBadge = feed.counts.unread > 99 ? "99+" : String(feed.counts.unread);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className="relative flex size-9 items-center justify-center rounded-md text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text"
      >
        <Bell className="size-4" aria-hidden />
        {feed.counts.unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-ops-danger px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums">
            {unreadBadge}
          </span>
        )}
      </button>

      {open && (
        <>
          <div role="presentation" className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="Notifikasi"
            className="absolute right-0 top-full z-50 mt-2 w-[420px] max-w-[calc(100vw-1.5rem)] origin-top-right animate-scale-in overflow-hidden rounded-xl border border-ops-border bg-ops-surface shadow-[var(--shadow-overlay)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-ops-border px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-ops-warning/30 bg-ops-warning-soft text-ops-warning">
                  <Bell className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold leading-tight text-ops-text">Notifikasi</h2>
                  <p className="mt-0.5 truncate text-xs text-ops-muted">
                    {username} · {feed.counts.unread} belum dibaca
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((v) => !v);
                    if (searchOpen) setQuery("");
                  }}
                  aria-label="Cari notifikasi"
                  title="Cari notifikasi"
                  className={clsx(
                    "flex size-8 items-center justify-center rounded-lg border transition-colors",
                    searchOpen
                      ? "border-ops-accent bg-ops-accent-soft text-ops-accent"
                      : "border-ops-border bg-ops-surface text-ops-muted hover:bg-ops-surface-raised hover:text-ops-text",
                  )}
                >
                  <Search className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={feed.counts.unread === 0}
                  aria-label="Tandai semua sudah dibaca"
                  title="Tandai semua sudah dibaca"
                  className="flex size-8 items-center justify-center rounded-lg border border-ops-border bg-ops-surface text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text disabled:opacity-40"
                >
                  <CheckCheck className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            {searchOpen && (
              <div className="border-b border-ops-border bg-ops-surface-raised/40 px-4 py-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ops-subtle" aria-hidden />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari incident, audit, EPDR, SIEM..."
                    autoFocus
                    className="ops-input h-8 w-full pl-8 pr-7 text-xs"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-ops-subtle hover:text-ops-text"
                      aria-label="Bersihkan pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Summary stat pills */}
            <div className="grid grid-cols-3 gap-2 px-4 pt-3">
              <button
                type="button"
                onClick={() => setActiveTab("action")}
                className={clsx(
                  "flex items-baseline gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                  activeTab === "action"
                    ? "border-ops-orange/50 bg-ops-warning-soft/60"
                    : "border-ops-border bg-ops-surface-raised/40 hover:border-ops-border-strong",
                )}
              >
                <span className="text-sm font-bold tabular-nums text-ops-orange">{feed.counts.action}</span>
                <span className="truncate text-[11px] text-ops-muted">perlu tindakan</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("audit")}
                className={clsx(
                  "flex items-baseline gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                  activeTab === "audit"
                    ? "border-ops-info/50 bg-ops-info-soft/60"
                    : "border-ops-border bg-ops-surface-raised/40 hover:border-ops-border-strong",
                )}
              >
                <span className="text-sm font-bold tabular-nums text-ops-info">{feed.counts.audit}</span>
                <span className="truncate text-[11px] text-ops-muted">audit &amp; jadwal</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("system")}
                className={clsx(
                  "flex items-baseline gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                  activeTab === "system"
                    ? "border-ops-border-strong bg-ops-surface-raised"
                    : "border-ops-border bg-ops-surface-raised/40 hover:border-ops-border-strong",
                )}
              >
                <span className="text-sm font-bold tabular-nums text-ops-text">{feed.counts.system}</span>
                <span className="truncate text-[11px] text-ops-muted">sistem &amp; info</span>
              </button>
            </div>

            {/* Filter tabs */}
            <div className="px-4 pt-2.5">
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-ops-surface-raised p-1">
                {([
                  { id: "all", label: "Semua", count: feed.counts.all },
                  { id: "action", label: "Tindakan", count: feed.counts.action },
                  { id: "audit", label: "Audit", count: feed.counts.audit },
                  { id: "system", label: "Sistem", count: feed.counts.system },
                ] as const).map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={clsx(
                        "flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
                        selected
                          ? "bg-ops-surface text-ops-text shadow-xs"
                          : "text-ops-muted hover:text-ops-text",
                      )}
                    >
                      <span>{tab.label}</span>
                      <span className="text-[11px] tabular-nums text-ops-subtle">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notification list */}
            <div className="max-h-[400px] overflow-y-auto px-4 py-3">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-ops-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Memuat notifikasi...
                </div>
              ) : groupedSections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-ops-border px-4 py-10 text-center">
                  <p className="text-sm font-medium text-ops-text">Tidak ada notifikasi</p>
                  <p className="mt-1 text-xs text-ops-muted">Semua operasional site aktif dalam kondisi baik.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedSections.map((section) => {
                    const meta = GROUP_META[section.group];
                    return (
                      <div key={section.group} className="space-y-2">
                        <div className={clsx("flex items-center gap-1.5 text-[11px] font-bold tracking-wider", meta.accent)}>
                          {section.group === "action" && <Zap className="size-3.5" aria-hidden />}
                          <span>{meta.heading}</span>
                        </div>
                        <div className="space-y-2">
                          {section.items.map((item) => (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => handleItemClick(item)}
                              className={clsx(
                                "group flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                                item.group === "action" && !item.isRead
                                  ? "border-ops-warning/40 bg-ops-warning-soft/35 hover:border-ops-warning/70 hover:bg-ops-warning-soft/55"
                                  : !item.isRead
                                    ? "border-ops-border-strong bg-ops-surface-raised/60 hover:border-ops-accent/40"
                                    : "border-ops-border bg-ops-surface hover:border-ops-border-strong hover:bg-ops-surface-raised/40",
                              )}
                            >
                              <div className="relative mt-0.5 flex shrink-0 items-center">
                                {!item.isRead && (
                                  <span className="mr-1.5 size-2 rounded-full bg-ops-info" aria-label="Belum dibaca" />
                                )}
                                <span
                                  className={clsx(
                                    "flex size-9 items-center justify-center rounded-lg border",
                                    item.severity === "danger"
                                      ? "border-ops-danger/30 bg-ops-danger-soft text-ops-danger"
                                      : item.severity === "warning"
                                        ? "border-ops-warning/30 bg-ops-warning-soft text-ops-warning"
                                        : item.severity === "info"
                                          ? "border-ops-info/30 bg-ops-info-soft text-ops-info"
                                          : "border-ops-border bg-ops-surface-raised text-ops-muted",
                                  )}
                                >
                                  <GroupIcon group={item.group} severity={item.severity} />
                                </span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="truncate text-[13px] font-semibold text-ops-text">{item.title}</p>
                                  <span className="shrink-0 text-[11px] tabular-nums text-ops-subtle">
                                    {formatRelativeTime(item.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ops-muted">
                                  {item.description}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={clsx(
                                      "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                      item.severity === "danger"
                                        ? "border-ops-danger/30 bg-ops-danger-soft text-ops-danger"
                                        : item.severity === "warning"
                                          ? "border-ops-warning/30 bg-ops-warning-soft text-ops-warning"
                                          : item.severity === "info"
                                            ? "border-ops-info/30 bg-ops-info-soft text-ops-info"
                                            : "border-ops-border bg-ops-surface-raised text-ops-muted",
                                    )}
                                  >
                                    {item.categoryLabel}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded-md bg-ops-surface-raised px-2 py-0.5 text-[11px] font-medium text-ops-text transition-colors group-hover:bg-ops-accent-soft group-hover:text-ops-accent">
                                    <ArrowRight className="size-3" aria-hidden />
                                    {item.actionLabel}
                                  </span>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
