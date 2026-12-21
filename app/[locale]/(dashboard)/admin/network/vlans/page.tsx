import { getVlans } from "@/actions/network";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import VlanTable from "@/components/admin/vlan-table";

export default async function VlansPage() {
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

    const vlans = await getVlans();

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <VlanTable vlans={vlans} showHeader />
        </div>
    );
}
