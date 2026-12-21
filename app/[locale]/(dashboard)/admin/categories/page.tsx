import { getCategories } from "@/actions/master-data";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import CategoryTable from "@/components/admin/category-table";

export default async function CategoriesPage() {
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

    const categories = await getCategories();

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <CategoryTable categories={categories} showHeader />
        </div>
    );
}
