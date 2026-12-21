import { getLocations } from "@/actions/locations";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import LocationTable from "@/components/admin/location-table";
import { hasAdminAccess } from "@/lib/site-access";

export default async function LocationsPage() {
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

    const locations = await getLocations();
    const canEditLayout = await hasAdminAccess();

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <LocationTable locations={locations} canEditLayout={canEditLayout} showHeader />
        </div>
    );
}
