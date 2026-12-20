import { getSiemRules, getSiemTemplateCatalog } from "@/actions/siem-settings";
import SiemNav from "@/components/admin/siem-nav";
import SiemRulesForm, { type SiemRuleRow } from "@/components/admin/siem-rules-form";
import SiemTemplateCatalog from "@/components/admin/siem-template-catalog";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function SiemRulesPage() {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  const [data, catalog] = await Promise.all([
    getSiemRules(),
    getSiemTemplateCatalog(),
  ]);

  if ("message" in data) {
    return (
      <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
        <PageHeader eyebrow="Security / SIEM" title="SIEM rules" description="Atur rule mana yang aktif dan mana yang mengirim alert ke Telegram." />
        <SiemNav />
        <div className="rounded border border-ops-danger/25 bg-ops-danger-soft px-3 py-2.5 text-xs text-ops-danger">{data.message}</div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader eyebrow="Security / SIEM" title="SIEM rules" description="Atur rule mana yang aktif dan mana yang mengirim alert ke Telegram." />
      <SiemNav />
      {"message" in catalog ? null : (
        <SiemTemplateCatalog available={catalog.available} locked={catalog.needsDataSources} />
      )}
      <SiemRulesForm rules={data.rules as SiemRuleRow[]} alertMinSeverity={data.alertMinSeverity} />
    </main>
  );
}
