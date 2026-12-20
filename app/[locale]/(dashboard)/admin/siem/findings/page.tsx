import { getAssignableIncidentUsers } from "@/actions/incidents";
import { getSiemFindings, type SiemFindingListFilters } from "@/actions/siem-findings";
import SiemFindingTable from "@/components/admin/siem-finding-table";
import SiemNav from "@/components/admin/siem-nav";
import ActionButton from "@/components/ui/action-button";
import DataToolbar from "@/components/ui/data-toolbar";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import { siemFindingStatuses } from "@/lib/siem/types";
import { verifySession } from "@/lib/session";
import { incidentSeverities } from "@/lib/incidents";
import { Filter, ShieldAlert, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { OfflineBanner } from "@/components/mobile/offline-banner";
import { BottomNav } from "@/components/mobile/bottom-nav";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseFilters(params: { [key: string]: string | string[] | undefined }): SiemFindingListFilters {
  const status = firstParam(params.status);
  const severity = firstParam(params.severity);
  return {
    status: status && siemFindingStatuses.includes(status as NonNullable<SiemFindingListFilters["status"]>) ? status as SiemFindingListFilters["status"] : undefined,
    severity: severity && incidentSeverities.includes(severity as NonNullable<SiemFindingListFilters["severity"]>) ? severity as SiemFindingListFilters["severity"] : undefined,
  };
}

export default async function SiemFindingsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  const params = await searchParams;
  const filters = parseFilters(params);
  // Telegram alert deep links use ?highlight=<id> to scroll to and highlight
  // the specific finding row (the SIEM has no per-finding detail page), and
  // ?site=<id> to open the finding's own site when it differs from the
  // operator's active one (validated against session access in the action).
  const highlightParam = firstParam(params.highlight);
  const highlightId = highlightParam ? Number(highlightParam) || undefined : undefined;
  const siteParam = firstParam(params.site);
  const siteOverride = siteParam ? Number(siteParam) || undefined : undefined;
  const [data, assignableUsers] = await Promise.all([
    getSiemFindings(filters, siteOverride),
    getAssignableIncidentUsers(),
  ]);

  const findings = data.findings;
  const openCount = findings.filter((f) => f.status === "Open").length;
  const criticalHighCount = findings.filter(
    (f) => (f.severity === "Critical" || f.severity === "High") && f.status !== "Resolved",
  ).length;
  const escalatedCount = findings.filter((f) => f.createdIncidentId !== null).length;
  const unmappedCount = findings.filter((f) => f.deviceId === null).length;

  return (
    <>
      <OfflineBanner />
      <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 pb-20 lg:px-6">
        <PageHeader
          eyebrow="Security / SIEM"
          title="SIEM findings & incidents"
          description="Rule-engine detections from parsed syslog events. Escalate mapped findings into remediation incidents."
          actions={<ActionButton href="/admin/incidents" variant="secondary" size="sm">Incident Center</ActionButton>}
        />
        <SiemNav />

        {/* Flush 4-cell summary strip */}
        {!data.message && (
          <section className="ops-panel grid grid-cols-2 divide-x divide-y divide-ops-border overflow-hidden lg:grid-cols-4 lg:divide-y-0">
            {[
              { label: "Open Findings", value: openCount, dot: openCount > 0 ? "bg-ops-info" : "bg-ops-success" },
              { label: "Critical & High", value: criticalHighCount, dot: criticalHighCount > 0 ? "bg-ops-danger" : "bg-ops-success" },
              { label: "Linked Incidents", value: escalatedCount, dot: "bg-ops-accent" },
              { label: "Unmapped Sources", value: unmappedCount, dot: unmappedCount > 0 ? "bg-ops-warning" : "bg-ops-subtle" },
            ].map((item) => (
              <div key={item.label} className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span aria-hidden className={`size-1.5 rounded-full ${item.dot}`} />
                  <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-ops-muted">{item.label}</span>
                </div>
                <p className="mt-1.5 font-mono text-[22px] font-semibold leading-none tracking-[-0.02em] text-ops-text tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </section>
        )}

        <DataToolbar>
          <form className="flex w-full flex-wrap items-center gap-2" action="/admin/siem/findings">
            <div className="flex items-center gap-1.5 text-xs font-medium text-ops-muted">
              <Filter className="size-3.5" />
              Filters
            </div>
            <select name="status" defaultValue={filters.status ?? ""} className="ops-input h-8 min-w-36 px-2.5 text-xs">
              <option value="">All status</option>
              {siemFindingStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <select name="severity" defaultValue={filters.severity ?? ""} className="ops-input h-8 min-w-36 px-2.5 text-xs">
              <option value="">All severity</option>
              {incidentSeverities.map((severity) => <option key={severity} value={severity}>{severity}</option>)}
            </select>
            <ActionButton type="submit" size="sm" icon={<ShieldAlert className="size-3.5" />}>Filter</ActionButton>
            {(filters.status || filters.severity) && <ActionButton href="/admin/siem/findings" variant="ghost" size="sm">Reset</ActionButton>}
            <span className="ml-auto font-mono text-[11px] tabular-nums text-ops-subtle">
              {findings.length} {findings.length === 1 ? "finding" : "findings"}
            </span>
          </form>
        </DataToolbar>

        {"message" in data && data.message ? (
          <div className="rounded border border-ops-danger/25 bg-ops-danger-soft px-3 py-2.5 text-xs text-ops-danger">{data.message}</div>
        ) : findings.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="size-5" />}
            title="No SIEM findings"
            description="Rule worker findings appear here after parsed events match enabled rules. Adjust filters or check rule status."
            action={
              filters.status || filters.severity ? (
                <ActionButton href="/admin/siem/findings" variant="secondary" size="sm">
                  Reset filters
                </ActionButton>
              ) : undefined
            }
          />
        ) : (
          <SiemFindingTable findings={findings} users={assignableUsers} highlightId={highlightId} />
        )}
      </main>
    <BottomNav />
    </>
  );
}
