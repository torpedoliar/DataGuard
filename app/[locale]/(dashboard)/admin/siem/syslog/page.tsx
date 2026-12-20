import { getSiemSyslogData, type SiemSyslogFilters } from "@/actions/siem-syslog";
import { getQuarantinedEventsCount } from "@/actions/siem-events";
import SiemNav from "@/components/admin/siem-nav";
import SiemSyslogTable from "@/components/admin/siem-syslog-table";
import SiemPruneForm from "@/components/admin/siem-prune-form";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { Archive } from "lucide-react";
import { redirect } from "next/navigation";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseFilters(params: { [key: string]: string | string[] | undefined }): SiemSyslogFilters {
  const deviceId = firstParam(params.deviceId);
  const severity = firstParam(params.severity);
  const facility = firstParam(params.facility);
  const page = firstParam(params.page);

  return {
    page: page ? Number(page) : 1,
    q: firstParam(params.q),
    deviceId: deviceId ? Number(deviceId) : undefined,
    sourceIp: firstParam(params.sourceIp),
    severity: severity ? Number(severity) : undefined,
    facility: facility ? Number(facility) : undefined,
    start: firstParam(params.start),
    end: firstParam(params.end),
  };
}

export default async function SiemSyslogPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  const params = await searchParams;
  const data = await getSiemSyslogData(parseFilters(params));
  const quarantineStatus = await getQuarantinedEventsCount();
  const quarantineCount = quarantineStatus.ok ? quarantineStatus.count ?? 0 : 0;

  return (
    <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Security / SIEM"
        title="Device syslog messages"
        description="View parsed syslog messages, severity, facility, source IP, and device mapping for active-site devices."
        actions={
          <div
            className="inline-flex h-7 items-center gap-1.5 rounded border border-ops-warning/25 bg-ops-warning-soft px-2.5 text-xs text-ops-warning"
            title="Orphan syslog events quarantined for forensics (>24h old). Auto-purged after quarantine retention period."
          >
            <Archive className="size-3.5" />
            <span className="font-medium">Quarantined:</span>
            <span className="font-mono tabular-nums">{quarantineCount.toLocaleString()}</span>
          </div>
        }
      />
      <SiemNav />

      {"message" in data && data.message ? (
        <div className="rounded border border-ops-danger/25 bg-ops-danger-soft px-3 py-2.5 text-xs text-ops-danger">{data.message}</div>
      ) : (
        <SiemSyslogTable data={data} />
      )}

      {session.role === "superadmin" && <SiemPruneForm />}
    </main>
  );
}
