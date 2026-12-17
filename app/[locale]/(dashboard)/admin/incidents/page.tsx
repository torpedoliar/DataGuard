import { getIncidentStats, getIncidents, type IncidentListFilters } from "@/actions/incidents";
import IncidentTable from "@/components/admin/incident-table";
import ActionButton from "@/components/ui/action-button";
import DataToolbar from "@/components/ui/data-toolbar";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import StatsCard from "@/components/ui/stats-card";
import { incidentSeverities, incidentStatuses, type IncidentSeverity, type IncidentStatus } from "@/lib/incidents";
import { verifySession } from "@/lib/session";
import { AlertTriangle, CalendarClock, CircleAlert, Filter, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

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
  const t = await getTranslations("Incidents");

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
    <main className="mx-auto flex w-full max-w-[1600px] animate-enter flex-col gap-5 px-4 py-6 lg:px-8">
      <PageHeader
        eyebrow="Resolve / Incidents"
        title="Incident center"
        description="Assigned remediation queue for checklist Warning and Error items."
      />

      <section className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Open" value={stats.open} tone="info" icon={<CircleAlert />} />
        <StatsCard label="Critical" value={stats.critical} tone="danger" icon={<ShieldAlert />} />
        <StatsCard label="Due today" value={stats.dueToday} tone="warning" icon={<CalendarClock />} />
        <StatsCard label="Overdue" value={stats.overdue} tone="orange" icon={<AlertTriangle />} />
      </section>

      <DataToolbar>
        <form className="flex w-full flex-wrap items-center gap-2" action="/admin/incidents">
          <div className="flex items-center gap-2 text-[13px] font-medium text-ops-muted">
            <Filter className="size-4" aria-hidden />
            Filters
          </div>
          <select name="status" defaultValue={filters.status ?? ""} className="ops-input h-9 min-w-36 px-3 text-sm">
            <option value="">All status</option>
            {incidentStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          <select name="severity" defaultValue={filters.severity ?? ""} className="ops-input h-9 min-w-36 px-3 text-sm">
            <option value="">All severity</option>
            {incidentSeverities.map((severity) => <option key={severity} value={severity}>{severity}</option>)}
          </select>
          <select name="due" defaultValue={filters.due ?? ""} className="ops-input h-9 min-w-36 px-3 text-sm">
            <option value="">Any due date</option>
            <option value="today">Due today</option>
            <option value="overdue">Overdue</option>
          </select>
          <ActionButton type="submit" size="sm">
            Filter
          </ActionButton>
          {filters.pressure && (
            <span className="inline-flex h-8 items-center rounded-md border border-ops-danger/25 bg-ops-danger-soft px-2.5 text-xs font-medium text-ops-danger">
              Critical + Overdue
            </span>
          )}
          {filters.active && !filters.status && (
            <span className="inline-flex h-8 items-center rounded-md border border-ops-info/25 bg-ops-info-soft px-2.5 text-xs font-medium text-ops-info">
              Active (Unverified)
            </span>
          )}
          {(filters.status || filters.severity || filters.due || filters.active || filters.pressure) && (
            <ActionButton href="/admin/incidents" variant="ghost" size="sm">
              Reset
            </ActionButton>
          )}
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
