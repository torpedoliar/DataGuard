import { getDashboardStats } from "@/actions/dashboard";
import ActionButton from "@/components/ui/action-button";
import { OpsAreaChart, OpsSparkline } from "@/components/ui/ops-charts";
import StatusBadge from "@/components/ui/status-badge";
import {
  getChecklistStatusTone,
  getIncidentSeverityTone,
  getIncidentStatusTone,
} from "@/lib/ui/status";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { UiTone } from "@/lib/ui/status";
import {
  Activity,
  ArrowUpRight,
  ClipboardCheck,
  Grid3X3,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { OfflineBanner } from "@/components/mobile/offline-banner";
import { BottomNav } from "@/components/mobile/bottom-nav";

export default async function ChecklistPage() {
  const session = await verifySession();
  if (!session) redirect("/login");

  const stats = await getDashboardStats();
  const todayIso = new Date().toISOString().split('T')[0];
  const totalDevices = stats.totalDevices;
  const totalChecked = stats.checkedToday;
  const remainingToday = Math.max(totalDevices - totalChecked, 0);
  const activeCategoryCount = stats.categoryStats.filter((c) => c.total > 0).length;
  const incidentPressure = stats.incidentStats.critical + stats.incidentStats.overdue;

  return (
    <>
      <OfflineBanner />
      <main className="mx-auto flex w-full max-w-[1920px] flex-col gap-4 px-4 py-4 pb-24 md:pb-8 lg:px-6" suppressHydrationWarning>
      {/* Compact Header */}
      <section className="flex animate-enter flex-col gap-2.5 border-b border-ops-border/70 pb-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-ops-text sm:text-[20px]">
            Operations overview
          </h1>
          <p className="mt-0.5 max-w-2xl text-[12.5px] text-ops-muted">
            Audit completion, incident pressure, and recent device activity for the active site.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ActionButton href="/audit/scan" variant="secondary" size="sm" icon={<QrCode />}>
            Scan QR
          </ActionButton>
          <ActionButton href="/grid" variant="secondary" size="sm" icon={<Grid3X3 />}>
            Audit grid
          </ActionButton>
          <ActionButton href="/audit/new" size="sm" icon={<ClipboardCheck />}>
            {stats.overallCompletion > 0 ? "Continue audit" : "Start audit"}
          </ActionButton>
        </div>
      </section>

      {/* Flush 5-Cell High-Density KPI Metric Strip */}
      <section className="ops-panel animate-enter grid grid-cols-1 divide-y divide-ops-border overflow-hidden sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="flex flex-col justify-between p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ops-muted">Today&apos;s audit</span>
            <StatusBadge tone={stats.overallCompletion >= 90 ? "success" : "accent"} dot>
              {stats.overallCompletion}%
            </StatusBadge>
          </div>
          <div className="mt-2 flex items-baseline gap-1 font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-ops-text tabular-nums">
            <span>{totalChecked}</span>
            <span className="text-sm font-normal text-ops-subtle">/ {totalDevices}</span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ops-surface-raised">
            <div
              className="h-full rounded-full bg-ops-accent transition-[width] duration-700 ease-out"
              style={{ width: `${Math.min(stats.overallCompletion, 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] tabular-nums text-ops-muted">
            {remainingToday} remaining · {activeCategoryCount} {activeCategoryCount === 1 ? "category" : "categories"}
          </p>
        </div>
        <KpiCard
          index={0}
          href="/grid"
          label="Checked today"
          value={totalChecked}
          description={`of ${totalDevices} total devices`}
          tone={stats.overallCompletion >= 90 ? "success" : "accent"}
          badge={stats.overallCompletion >= 90 ? "On track" : "In progress"}
          sparkline={stats.dailyCompletion.map((d) => d.checked)}
        />
        <KpiCard
          index={1}
          href="/admin/incidents?active=true"
          label="Open incidents"
          value={stats.incidentStats.open}
          description={`${stats.incidentStats.critical} critical, ${stats.incidentStats.overdue} overdue`}
          tone={stats.incidentStats.open > 0 ? "info" : "success"}
          badge={stats.incidentStats.open > 0 ? "Attention" : "Clear"}
          sparkline={stats.incidentTrend.map((d) => d.total)}
        />
        <KpiCard
          index={2}
          href="/admin/incidents?pressure=true"
          label="Critical pressure"
          value={incidentPressure}
          description="critical + overdue incidents"
          tone={incidentPressure > 0 ? "danger" : "success"}
          badge={incidentPressure > 0 ? "Action" : "Stable"}
          sparkline={stats.incidentTrend.map((d) => d.Critical)}
        />
        <KpiCard
          index={3}
          href="/admin"
          label="Total devices"
          value={totalDevices}
          description="registered in active site"
          tone="neutral"
          badge="Registered"
        />
      </section>

      {/* Analytics */}
      <section className="grid grid-cols-1 gap-3.5 xl:grid-cols-3">
        <div className="ops-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Audit progress</h3>
              <p className="mt-0.5 text-xs text-ops-muted">Device coverage over the last 7 days</p>
            </div>
            <StatusBadge tone={stats.overallCompletion >= 90 ? "success" : "accent"} className="font-mono">
              {stats.overallCompletion}% today
            </StatusBadge>
          </div>
          <OpsAreaChart
            unit="percent"
            yMaxOverride={100}
            height={148}
            showLegend={false}
            ariaLabel="Audit progress over last 7 days"
            labels={stats.dailyCompletion.map((d) => formatShortDate(d.date))}
            series={[
              {
                key: "coverage",
                label: "Coverage",
                color: "var(--color-ops-accent)",
                values: stats.dailyCompletion.map((d) => d.percentage),
              },
            ]}
          />
        </div>

        <div className="ops-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Incident pressure</h3>
              <p className="mt-0.5 text-xs text-ops-muted">New incidents by severity over the last 7 days</p>
            </div>
            <StatusBadge tone={incidentPressure > 0 ? "danger" : "success"} className="font-mono">
              {incidentPressure} active
            </StatusBadge>
          </div>
          <OpsAreaChart
            height={148}
            ariaLabel="Incident pressure by severity over last 7 days"
            labels={stats.incidentTrend.map((d) => formatShortDate(d.date))}
            series={[
              { key: "Critical", label: "Critical", color: "var(--color-ops-danger)", values: stats.incidentTrend.map((d) => d.Critical) },
              { key: "High", label: "High", color: "var(--color-ops-orange)", values: stats.incidentTrend.map((d) => d.High) },
              { key: "Medium", label: "Medium", color: "var(--color-ops-warning)", values: stats.incidentTrend.map((d) => d.Medium) },
            ]}
          />
        </div>

        <div className="ops-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Recent activity</h3>
              <p className="mt-0.5 text-xs text-ops-muted">Latest checklist entries</p>
            </div>
            <Activity className="size-4 text-ops-subtle" />
          </div>
          <div className="max-h-[320px] overflow-y-auto pr-1">
            {stats.recentActivities.length === 0 ? (
              <div className="rounded-lg border border-dashed border-ops-border px-6 py-10 text-center text-sm text-ops-muted">
                No activity recorded.
              </div>
            ) : (
              <div className="space-y-0">
                {stats.recentActivities.map((activity, idx, arr) => (
                  <div key={activity.id} className="flex gap-3">
                    <div className="flex flex-col items-center pt-1.5">
                      <span className="size-2 rounded-full border-2 border-ops-accent bg-ops-surface" />
                      {idx !== arr.length - 1 && <span className="mt-1.5 h-full w-px bg-ops-border" />}
                    </div>
                    <div className="min-w-0 flex-1 pb-5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-medium text-ops-text">{activity.device}</p>
                        <span className="shrink-0 text-xs tabular-nums text-ops-subtle">
                          {activity.date === todayIso ? activity.time : formatShortDate(activity.date)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ops-muted">
                        {activity.user} · {activity.category}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusBadge tone={getChecklistStatusTone(activity.status)} dot>
                          {activity.status === "OK" ? "Healthy" : activity.status}
                        </StatusBadge>
                        {activity.remarks && (
                          <span className="truncate text-xs text-ops-muted">{activity.remarks}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Operations */}
      <section className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
        <div className="ops-panel p-4">
          <div className="mb-3">
            <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Progress by category</h3>
            <p className="mt-0.5 text-xs text-ops-muted">Category completion for today</p>
          </div>
          <div className="space-y-2.5">
            {stats.categoryStats.map((category) => (
              <CategoryRow key={category.id} category={category} />
            ))}
            {stats.categoryStats.length === 0 && (
              <div className="rounded border border-dashed border-ops-border px-4 py-8 text-center text-xs text-ops-muted">
                No categories configured for this site.
              </div>
            )}
          </div>
        </div>

        <div className="ops-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Recent incidents</h3>
              <p className="mt-0.5 text-xs text-ops-muted">Open issues needing attention</p>
            </div>
            <ShieldAlert className="size-4 text-ops-subtle" />
          </div>
          {stats.recentIncidents.length === 0 ? (
            <div className="rounded border border-dashed border-ops-border px-4 py-8 text-center text-xs text-ops-muted">
              No open incidents.
            </div>
          ) : (
            <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse">
              <thead className="bg-transparent">
                <tr className="border-b border-ops-border text-left text-[11px] uppercase tracking-[0.04em] text-ops-subtle">
                  <th className="pb-2 font-medium">Title</th>
                  <th className="pb-2 font-medium">Severity</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ops-border bg-transparent">
                {stats.recentIncidents.map((incident) => (
                  <tr key={incident.id}>
                    <td className="py-2 text-[12.5px] font-medium text-ops-text">
                      <Link
                        href={`/admin/incidents/${incident.id}`}
                        className="block max-w-[240px] truncate transition-colors hover:text-ops-accent"
                      >
                        {incident.title}
                      </Link>
                    </td>
                    <td className="py-2">
                      <StatusBadge tone={getIncidentSeverityTone(incident.severity)}>{incident.severity}</StatusBadge>
                    </td>
                    <td className="py-2">
                      <StatusBadge tone={getIncidentStatusTone(incident.status)}>{incident.status}</StatusBadge>
                    </td>
                    <td className="py-2 text-right font-mono text-[11.5px] tabular-nums text-ops-muted">{formatDateTime(incident.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </section>

    </main>
    <BottomNav />
    </>
  );
}

function formatShortDate(date: string) {
  const d = new Date(`${date}T00:00:00`);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function formatDateTime(value: Date | string | null) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function KpiCard({
  index,
  href,
  label,
  value,
  description,
  tone,
  badge,
  sparkline,
}: {
  index: number;
  href?: string;
  label: string;
  value: ReactNode;
  description: string;
  tone: UiTone;
  badge: string;
  sparkline?: number[];
}) {
  const sparkColor =
    tone === "success"
      ? "var(--color-ops-success)"
      : tone === "danger"
        ? "var(--color-ops-danger)"
        : tone === "warning"
          ? "var(--color-ops-warning)"
          : tone === "info"
            ? "var(--color-ops-info)"
            : "var(--color-ops-accent)";
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="inline-flex items-center gap-1 text-[11.5px] font-medium uppercase tracking-[0.04em] text-ops-muted transition-colors group-hover:text-ops-text">
          {label}
          {href && <ArrowUpRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />}
        </p>
        <StatusBadge tone={tone} dot>{badge}</StatusBadge>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-ops-text tabular-nums">{value}</p>
          <p className="mt-1.5 text-[11px] text-ops-muted">{description}</p>
        </div>
        {sparkline && sparkline.length > 1 && (
          <div className="w-20 shrink-0">
            <OpsSparkline data={sparkline} color={sparkColor} height={28} />
          </div>
        )}
      </div>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group flex flex-col justify-between p-3.5 transition-colors hover:bg-ops-surface-raised/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-accent/40"
        style={{ "--i": index } as CSSProperties}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="flex flex-col justify-between p-3.5" style={{ "--i": index } as CSSProperties}>
      {content}
    </div>
  );
}

function CategoryRow({ category }: { category: { id: number; name: string; total: number; checked: number; percentage: number } }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="truncate font-medium text-ops-text">{category.name}</span>
        <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-ops-muted">
          {category.checked}/{category.total} <span className="ml-1 font-semibold text-ops-text">{category.percentage}%</span>
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-ops-surface-raised">
        <div
          className="h-full rounded-full bg-ops-accent transition-[width] duration-700 ease-out"
          style={{ width: `${Math.min(category.percentage, 100)}%` }}
        />
      </div>
    </div>
  );
}
