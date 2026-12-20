import { getIncidentStats, getIncidents, type IncidentListFilters } from "@/actions/incidents";
import IncidentTable from "@/components/admin/incident-table";
import ActionButton from "@/components/ui/action-button";
import DataToolbar from "@/components/ui/data-toolbar";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import { incidentSeverities, incidentStatuses, type IncidentSeverity, type IncidentStatus } from "@/lib/incidents";
import { verifySession } from "@/lib/session";
import { Filter, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

function parseStatus(value: string | string[] | undefined): IncidentStatus | undefined {
  return typeof value === "string" && incidentStatuses.includes(value as IncidentStatus)
    ? value as IncidentStatus
    : undefined;
}

function parseSeverity(value: string | string[] | undefined): IncidentSeverity | undefined {
  return typeof value === "string" && incidentSeverities.includes(value as IncidentSeverity)
    ? value as IncidentSeverity
    : undefined;
}

function parseDue(value: string | string[] | undefined): IncidentListFilters["due"] {
  return value === "overdue" || value === "today" ? value : undefined;
}

function parseFlag(value: string | string[] | undefined): boolean | undefined {
  return value === "true" || value === "1" ? true : undefined;
}

export default async function IncidentListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await verifySession();
  if (!session) redirect("/login");
  if (!session.activeSiteId) redirect("/select-site");

  // Activate the next-intl request locale for this server component.
  const { getLocale } = await import("next-intl/server");
  const locale = await getLocale();
  setRequestLocale(locale);

  const params = await searchParams;
  const filters: IncidentListFilters = {
    status: parseStatus(params.status),
    severity: parseSeverity(params.severity),
    due: parseDue(params.due),
    active: parseFlag(params.active),
    pressure: parseFlag(params.pressure),
  };

  const [stats, rows] = await Promise.all([
    getIncidentStats(),
    getIncidents(filters),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Resolve / Incidents"
        title="Incident center"
        description="Assigned remediation queue for checklist Warning and Error items."
      />

      <section className="ops-panel grid grid-cols-2 divide-x divide-y divide-ops-border overflow-hidden lg:grid-cols-4 lg:divide-y-0">
        {[
          { label: "Open", value: stats.open, dot: "bg-ops-info" },
          { label: "Critical", value: stats.critical, dot: "bg-ops-danger" },
          { label: "Due today", value: stats.dueToday, dot: "bg-ops-warning" },
          { label: "Overdue", value: stats.overdue, dot: "bg-ops-orange" },
        ].map((item) => (
          <div key={item.label} className="px-4 py-3">
            <div className="flex items-center gap-1.5">
              <span aria-hidden className={`size-1.5 rounded-full ${item.dot}`} />
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ops-muted">{item.label}</span>
            </div>
            <p className="mt-1.5 font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-ops-text tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <DataToolbar>
        <form className="flex w-full flex-wrap items-center gap-2" action="/admin/incidents">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ops-muted">
            <Filter className="size-3.5" aria-hidden />
            Filters
          </div>
          <select name="status" defaultValue={filters.status ?? ""} className="ops-input h-8 min-w-32 px-2.5 text-xs">
            <option value="">All status</option>
            {incidentStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          <select name="severity" defaultValue={filters.severity ?? ""} className="ops-input h-8 min-w-32 px-2.5 text-xs">
            <option value="">All severity</option>
            {incidentSeverities.map((severity) => <option key={severity} value={severity}>{severity}</option>)}
          </select>
          <select name="due" defaultValue={filters.due ?? ""} className="ops-input h-8 min-w-32 px-2.5 text-xs">
            <option value="">Any due date</option>
            <option value="today">Due today</option>
            <option value="overdue">Overdue</option>
          </select>
          <ActionButton type="submit" size="sm">
            Filter
          </ActionButton>
          {filters.pressure && (
            <span className="inline-flex h-7 items-center rounded border border-ops-danger/25 bg-ops-danger-soft px-2 text-xs font-medium text-ops-danger">
              Critical + Overdue
            </span>
          )}
          {filters.active && !filters.status && (
            <span className="inline-flex h-7 items-center rounded border border-ops-info/25 bg-ops-info-soft px-2 text-xs font-medium text-ops-info">
              Active (Unverified)
            </span>
          )}
          {(filters.status || filters.severity || filters.due || filters.active || filters.pressure) && (
            <ActionButton href="/admin/incidents" variant="ghost" size="sm">
              Reset
            </ActionButton>
          )}
          <span className="ml-auto font-mono text-[11px] tabular-nums text-ops-subtle">
            {rows.length} {rows.length === 1 ? "incident" : "incidents"}
          </span>
        </form>
      </DataToolbar>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="size-5" />}
          title="No incidents to resolve"
          description="Checklist Warning and Error items create incidents here. Adjust filters or wait for new violations to appear."
          action={
            filters.status || filters.severity || filters.due ? (
              <ActionButton href="/admin/incidents" variant="secondary" size="sm">
                Reset filters
              </ActionButton>
            ) : undefined
          }
        />
      ) : (
        <IncidentTable incidents={rows} />
      )}
    </main>
  );
}
