import BackupForm from "@/components/admin/backup-form";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = {
    title: "Backup & Restore",
    description: "Backup dan restore database serta uploads untuk migrasi server.",
};

export default async function BackupPage() {
    const session = await verifySession();
    if (!session || session.role !== "superadmin") {
        redirect("/admin");
    }

    return (
        <div className="mx-auto flex w-full max-w-4xl animate-enter flex-col gap-4 px-4 py-4 lg:px-6">
            <PageHeader
                eyebrow="Global / Backup & Restore"
                title="Backup & restore"
                description="Buat ZIP archive berisi pg_dump dan folder uploads, lalu restore ke server tujuan saat migrasi."
            />
            <BackupForm />
        </div>
    );
}
