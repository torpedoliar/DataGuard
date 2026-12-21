import { getBrands } from "@/actions/brands";
import BrandTable from "@/components/admin/brand-table";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function BrandsPage() {
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

    const brands = await getBrands();

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <BrandTable brands={brands} showHeader />
        </div>
    );
}
