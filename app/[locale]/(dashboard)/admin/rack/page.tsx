import { getSiteLayout, getRackStats, getRoomSettings } from "@/actions/rack-layout";
import RackLayoutShell from "@/components/admin/rack-layout-shell";
import PageHeader from "@/components/ui/page-header";
import ActionButton from "@/components/ui/action-button";
import { verifySession } from "@/lib/session";
import { hasAdminAccess } from "@/lib/site-access";
import { redirect } from "next/navigation";
import { Network, PieChart, Server } from "lucide-react";
import { OfflineBanner } from "@/components/mobile/offline-banner";
import { BottomNav } from "@/components/mobile/bottom-nav";

export default async function RackPage({ searchParams }: { searchParams: Promise<{ deviceId?: string }> }) {
    const query = await searchParams;
    const initialDeviceId = query.deviceId && /^[1-9]\d*$/.test(query.deviceId) && Number.isSafeInteger(Number(query.deviceId)) ? Number(query.deviceId) : null;
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

    const { racks, facilities } = await getSiteLayout();
    const stats = await getRackStats();
    const rooms = await getRoomSettings();
    const canEditAppearance = await hasAdminAccess();
    const { getCategories } = await import("@/actions/master-data");
    const categories = await getCategories();

    const kpis: { label: string; value: number; dot: string }[] = stats ? [
        { label: "devices", value: stats.totalDevices, dot: "bg-ops-info" },
        { label: "in rack", value: stats.devicesWithRack, dot: "bg-ops-success" },
        { label: "zones", value: stats.devicesByZone.length, dot: "bg-ops-accent" },
    ] : [];

    return (
        <>
        <OfflineBanner />
        <main className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3 px-4 py-4 pb-20 lg:px-6">
            <PageHeader
                eyebrow="Admin / Infrastructure"
                title="Rack layout"
                description={session.activeSiteName ? `Visual overview of device positions in ${session.activeSiteName}.` : "Visual overview of device positions in racks."}
                actions={
                    <div className="flex flex-wrap items-center gap-1.5">
                        {kpis.map((kpi) => (
                            <span
                                key={kpi.label}
                                className="inline-flex h-7 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs text-ops-muted"
                            >
                                <span aria-hidden className={`size-1.5 rounded-full ${kpi.dot}`} />
                                <span className="font-mono font-semibold tabular-nums text-ops-text">{kpi.value}</span>
                                <span>{kpi.label}</span>
                            </span>
                        ))}
                        <ActionButton href="/admin" variant="secondary" size="sm" icon={<Server className="size-3.5" />}>
                            Manage devices
                        </ActionButton>
                    </div>
                }
            />

            {/* Rack layout visualization */}
            <RackLayoutShell initialDeviceId={initialDeviceId} facilities={facilities} racks={racks} categories={categories} rooms={rooms} canEditAppearance={canEditAppearance} siteName={session.activeSiteName ?? ""} />
        </main>
        <BottomNav />
        </>
    );
}
