import { getSiemCoverageMatrix, getSiemDashboardStats } from "@/actions/siem-dashboard";
import SiemDashboard from "@/components/admin/siem-dashboard";
import SiemCoverageMatrixPanel from "@/components/admin/siem-coverage-matrix";
import SiemNav from "@/components/admin/siem-nav";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function SiemPage() {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  const [data, coverage] = await Promise.all([
    getSiemDashboardStats(),
    getSiemCoverageMatrix(),
  ]);

  if ("message" in data) {
    return (
      <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
        <PageHeader
          eyebrow="Security / SIEM"
          title="SIEM dashboard"
          description="Syslog ingestion, event parsing, rule findings, source mapping, and alert delivery for the active site."
        />
        <SiemNav />
        <div className="rounded border border-ops-danger/25 bg-ops-danger-soft px-3 py-2.5 text-xs text-ops-danger">{data.message}</div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Security / SIEM"
        title="SIEM dashboard"
        description="Syslog ingestion, event parsing, rule findings, source mapping, and alert delivery for the active site."
      />
      <SiemNav />

      <SiemDashboard stats={data} />
      {"message" in coverage
        ? null
        : <SiemCoverageMatrixPanel matrix={coverage} />}
    </main>
  );
}
