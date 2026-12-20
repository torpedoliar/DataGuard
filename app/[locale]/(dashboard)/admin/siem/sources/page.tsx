import { getSiemSources } from "@/actions/siem-sources";
import SiemNav from "@/components/admin/siem-nav";
import SiemSourceTable from "@/components/admin/siem-source-table";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { Radio } from "lucide-react";
import { redirect } from "next/navigation";

export default async function SiemSourcesPage() {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  const data = await getSiemSources();

  return (
    <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Security / SIEM"
        title="SIEM source management"
        description="Map syslog sources to active-site devices and parser profiles."
      />
      <SiemNav />

      {"message" in data && data.message ? (
        <div className="rounded border border-ops-danger/25 bg-ops-danger-soft px-3 py-2.5 text-xs text-ops-danger">{data.message}</div>
      ) : data.sources.length === 0 ? (
        <EmptyState
          icon={<Radio className="size-5" />}
          title="No SIEM sources yet"
          description="Unknown syslog sources appear here after packets arrive and unknown-source handling is enabled. Add a source mapping once an unknown source is detected."
        />
      ) : (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ops-text">Known syslog sources</h2>
              <p className="mt-0.5 text-xs text-ops-muted">Unmapped sources will not create incidents until linked to a device.</p>
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-ops-muted">
              {data.sources.length.toLocaleString()} sources
            </span>
          </div>
          <SiemSourceTable sources={data.sources} devices={data.devices} />
        </section>
      )}
    </main>
  );
}
