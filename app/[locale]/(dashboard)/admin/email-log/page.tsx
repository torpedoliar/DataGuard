import { getEmailAlerts } from "@/actions/email-log";
import EmailLogClient from "@/components/admin/email-log-client";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";

export const metadata = {
    title: "Email Log"
};

export default async function EmailLogPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
    const session = await verifySession();
    if (!session || !["admin", "superadmin"].includes(session.role)) {
        redirect("/checklist");
    }

    const params = await searchParams;
    const page = Math.max(1, parseInt(params.page || "1"));
    const search = params.search || "";
    const statusFilter = params.status || "";
    const limit = 50;
    const offset = (page - 1) * limit;

    const { logs, total } = await getEmailAlerts({ limit, offset, status: statusFilter, search });
    const totalPages = Math.ceil(total / limit);

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <PageHeader
                eyebrow="Records / Email Log"
                title="Email log"
                description="History of PIC alert emails sent when a field audit reports devices NOT OK."
                actions={
                    <div className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs tabular-nums text-ops-muted">
                        <Mail aria-hidden="true" className="size-3.5 text-ops-accent" />
                        <span className="font-mono font-semibold text-ops-text">{total}</span> emails
                    </div>
                }
            />
            <EmailLogClient
                logs={logs}
                total={total}
                page={page}
                totalPages={totalPages}
                search={search}
                statusFilter={statusFilter}
            />
        </div>
    );
}
