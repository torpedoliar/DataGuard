import { getUsers } from "@/actions/users";
import { getSites } from "@/actions/sites";
import UserTable from "@/components/admin/user-table";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function UsersPage() {
    const session = await verifySession();
    if (!session || session.role !== "superadmin") redirect("/checklist");

    const users = await getUsers();
    const sites = await getSites();

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <UserTable users={users} currentUserId={session.userId} sites={sites} showHeader />
        </div>
    );
}
