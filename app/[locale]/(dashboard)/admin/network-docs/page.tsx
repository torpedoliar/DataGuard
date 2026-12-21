import { redirect } from "next/navigation";
import { verifySession } from "@/lib/session";
import NetworkDocsButton from "@/components/admin/network-docs-button";
import PageHeader from "@/components/ui/page-header";

export default async function NetworkDocsPage() {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");
  if (!session.activeSiteId) redirect("/select-site");

  return (
    <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Network / Network Docs"
        title="Network docs"
        description="Sinkronkan perangkat switch, tabel VLAN, dan konfigurasi port dari aplikasi Dokumentasi Jaringan (network-doc API). Switch dicocokkan dengan device berdasarkan IP, lalu nama. Field yang tidak tersedia di API (cabling, MAC, speed) tidak disentuh. Catatan: jumlah port faceplate mengikuti dokumen — layout yang diatur manual di halaman Network device akan ditimpa saat sinkron."
      />
      <NetworkDocsButton />
    </div>
  );
}
