import Link from "next/link";
import {
  DataTable,
  DataTableBody,
  DataTableEmpty,
  DataTableFrame,
  DataTableHead,
} from "@/components/ui/data-table";
import { OpsAreaChart, OpsHorizontalBarList } from "@/components/ui/ops-charts";
import StatusBadge from "@/components/ui/status-badge";
import { getIncidentSeverityTone } from "@/lib/ui/status";
import { formatWibDateTime } from "@/lib/ui/datetime";

export type SiemDashboardSnapshot = {
  capturedAt: string;
  raw24h: number;
  parsed24h: number;
  openFindings: number;
  criticalFindings: number;
  unmappedSources: number;
  pendingAlerts: number;
  failedAlerts: number;
};

export type SiemDashboardStats = {
  raw24h: number;
  parsed24h: number;
  openFindings: number;
  criticalFindings: number;
  unmappedSources: number;
  pendingAlerts: number;
  failedAlerts: number;
  topSources: {
    sourceIp: string;
    displayName: string | null;
    deviceId: number | null;
    eventCount: number;
  }[];
  latestFindings: {
    id: number;
    title: string;
    severity: "Low" | "Medium" | "High" | "Critical";
    status: "Open" | "Acknowledged" | "Resolved";
    lastSeenAt: Date;
    ruleName: string | null;
    sourceIp: string | null;
    deviceName: string | null;
  }[];
  timeseries: {
    "24h": SiemDashboardSnapshot[];
    "7d": SiemDashboardSnapshot[];
    "30d": SiemDashboardSnapshot[];
  };
};

export type TimeseriesSeries = {
  label: string;
  color: string;
  values: number[];
};

function formatDate(date: Date) {
  return formatWibDateTime(date);
}

function formatSnapshotLabel(iso: string, window: "24h" | "7d" | "30d"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (window === "24h") {
    return d.toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-GB", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short" });
}

export default function SiemDashboard({ stats }: { stats: SiemDashboardStats }) {
  const ts = stats.timeseries ?? { "24h": [], "7d": [], "30d": [] };

  const telemetryCells = [
    { label: "Raw 24h", value: stats.raw24h, sub: "Syslog packets", dot: "bg-ops-info", href: "/admin/siem/syslog" },
    { label: "Parsed 24h", value: stats.parsed24h, sub: "Normalized events", dot: "bg-ops-success", href: "/admin/siem/events" },
    { label: "Open Findings", value: stats.openFindings, sub: "Active detections", dot: stats.openFindings > 0 ? "bg-ops-warning" : "bg-ops-success", href: "/admin/siem/findings" },
    { label: "Critical", value: stats.criticalFindings, sub: "Unresolved critical", dot: stats.criticalFindings > 0 ? "bg-ops-danger" : "bg-ops-success", href: "/admin/siem/findings?severity=Critical" },
    { label: "Unmapped", value: stats.unmappedSources, sub: "Sources need link", dot: stats.unmappedSources > 0 ? "bg-ops-warning" : "bg-ops-subtle", href: "/admin/siem/sources" },
    { label: "Pending Alerts", value: stats.pendingAlerts, sub: "Delivery queue", dot: "bg-ops-info", href: "/admin/siem/findings" },
    { label: "Failed Alerts", value: stats.failedAlerts, sub: "Delivery errors", dot: stats.failedAlerts > 0 ? "bg-ops-danger" : "bg-ops-subtle", href: "/admin/siem/findings" },
  ];

  return (
    <div className="space-y-4">
      {/* Flush 7-cell SIEM telemetry strip */}
      <section className="ops-panel grid grid-cols-2 divide-x divide-y divide-ops-border overflow-hidden sm:grid-cols-4 xl:grid-cols-7 xl:divide-y-0">
        {telemetryCells.map((cell) => (
          <Link key={cell.label} href={cell.href} className="group p-3.5 transition-colors hover:bg-ops-surface-raised/60">
            <div className="flex items-center gap-1.5">
              <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${cell.dot}`} />
              <span className="truncate text-[11px] font-medium uppercase tracking-[0.04em] text-ops-muted group-hover:text-ops-text">
                {cell.label}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-ops-text tabular-nums">
              {cell.value.toLocaleString("id-ID")}
            </p>
            <p className="mt-1.5 truncate text-[11px] text-ops-subtle">{cell.sub}</p>
          </Link>
        ))}
      </section>

      {/* Interactive Time-Series Charts */}
      <section className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <div className="ops-panel p-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ops-text">Event volume (24h)</h2>
              <p className="text-[11.5px] text-ops-muted">Raw packets vs normalized site events</p>
            </div>
            <span className="font-mono text-[10.5px] text-ops-subtle">{ts["24h"].length} pts</span>
          </div>
          <OpsAreaChart
            height={145}
            ariaLabel="Event volume 24h time-series"
            labels={ts["24h"].map((s) => formatSnapshotLabel(s.capturedAt, "24h"))}
            series={[
              { key: "raw", label: "Raw", color: "var(--color-ops-info)", values: ts["24h"].map((s) => s.raw24h) },
              { key: "parsed", label: "Parsed", color: "var(--color-ops-success)", values: ts["24h"].map((s) => s.parsed24h) },
            ]}
            emptyLabel="No 24h history yet — snapshots collect hourly."
          />
        </div>

        <div className="ops-panel p-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ops-text">Findings trend (7d)</h2>
              <p className="text-[11.5px] text-ops-muted">Open &amp; critical rule detections</p>
            </div>
            <span className="font-mono text-[10.5px] text-ops-subtle">{ts["7d"].length} pts</span>
          </div>
          <OpsAreaChart
            height={145}
            ariaLabel="Findings 7d time-series"
            labels={ts["7d"].map((s) => formatSnapshotLabel(s.capturedAt, "7d"))}
            series={[
              { key: "open", label: "Open", color: "var(--color-ops-warning)", values: ts["7d"].map((s) => s.openFindings) },
              { key: "critical", label: "Critical", color: "var(--color-ops-danger)", values: ts["7d"].map((s) => s.criticalFindings) },
            ]}
            emptyLabel="No 7d findings history yet."
          />
        </div>

        <div className="ops-panel p-4">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ops-text">Alert pipeline (30d)</h2>
              <p className="text-[11.5px] text-ops-muted">Pending vs failed Telegram alerts</p>
            </div>
            <span className="font-mono text-[10.5px] text-ops-subtle">{ts["30d"].length} pts</span>
          </div>
          <OpsAreaChart
            height={145}
            ariaLabel="Alerts 30d time-series"
            labels={ts["30d"].map((s) => formatSnapshotLabel(s.capturedAt, "30d"))}
            series={[
              { key: "pending", label: "Pending", color: "var(--color-ops-info)", values: ts["30d"].map((s) => s.pendingAlerts) },
              { key: "failed", label: "Failed", color: "var(--color-ops-danger)", values: ts["30d"].map((s) => s.failedAlerts) },
            ]}
            emptyLabel="No 30d alert history yet."
          />
        </div>
      </section>

      {/* Balanced 12-Col Breakdown: Top Sources + Latest Findings */}
      <section className="grid grid-cols-1 gap-3.5 xl:grid-cols-12">
        <div className="ops-panel p-4 xl:col-span-4">
          <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-ops-border pb-2.5">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ops-text">Top sources (24h)</h2>
              <p className="text-[11.5px] text-ops-muted">Volume rank by syslog emitter</p>
            </div>
            <Link href="/admin/siem/sources" className="text-xs font-medium text-ops-accent hover:underline">
              Manage →
            </Link>
          </div>
          <OpsHorizontalBarList
            items={stats.topSources.map((row) => ({
              key: row.sourceIp,
              label: row.displayName ?? "Unmapped source",
              sublabel: row.sourceIp,
              badge: row.deviceId ? undefined : "unmapped",
              value: row.eventCount,
              color: row.deviceId ? "var(--color-ops-info)" : "var(--color-ops-warning)",
              href: `/admin/siem/events?sourceIp=${encodeURIComponent(row.sourceIp)}`,
            }))}
            emptyLabel="Belum ada event dalam 24 jam terakhir."
          />
        </div>

        <div className="ops-panel overflow-hidden xl:col-span-8">
          <div className="flex items-baseline justify-between gap-2 border-b border-ops-border px-4 py-3">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ops-text">Latest findings</h2>
              <p className="text-[11.5px] text-ops-muted">Recent detections from active-site syslog events</p>
            </div>
            <Link href="/admin/siem/findings" className="text-xs font-medium text-ops-accent hover:underline">
              Open triage queue →
            </Link>
          </div>
          <DataTableFrame className="rounded-none border-0 shadow-none">
            <DataTable>
              <DataTableHead>
                <tr>
                  <th>Finding</th>
                  <th>Rule</th>
                  <th>Asset / Source</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th className="text-right">Last Seen</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {stats.latestFindings.length === 0 ? (
                  <DataTableEmpty colSpan={6} title="No SIEM findings" description="Rule worker findings appear here after parsed events match enabled rules." />
                ) : stats.latestFindings.map((finding) => (
                  <tr key={finding.id}>
                    <td>
                      <Link
                        href={`/admin/siem/findings?highlight=${finding.id}`}
                        className="flex items-center gap-1.5 font-medium text-ops-text hover:text-ops-accent"
                      >
                        <span className="font-mono text-xs text-ops-subtle">#{finding.id}</span>
                        <span className="max-w-[260px] truncate">{finding.title}</span>
                      </Link>
                    </td>
                    <td className="text-xs text-ops-muted">{finding.ruleName ?? "Unknown rule"}</td>
                    <td>
                      <div className="text-xs font-medium text-ops-text">{finding.deviceName ?? "Unmapped"}</div>
                      <div className="font-mono text-[11px] text-ops-subtle">{finding.sourceIp ?? "No source"}</div>
                    </td>
                    <td><StatusBadge tone={getIncidentSeverityTone(finding.severity)} dot>{finding.severity}</StatusBadge></td>
                    <td><StatusBadge tone={finding.status === "Resolved" ? "success" : finding.status === "Acknowledged" ? "warning" : "info"}>{finding.status}</StatusBadge></td>
                    <td className="whitespace-nowrap text-right font-mono text-xs tabular-nums text-ops-muted">{formatDate(finding.lastSeenAt)}</td>
                  </tr>
                ))}
              </DataTableBody>
            </DataTable>
          </DataTableFrame>
        </div>
      </section>
    </div>
  );
}
