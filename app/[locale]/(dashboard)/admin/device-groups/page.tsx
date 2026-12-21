import { getDeviceGroups } from "@/actions/device-groups";
import DeviceGroupsClient from "@/components/admin/device-groups-client";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DeviceGroupsPage() {
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

  // Activate the next-intl request locale so getTranslations below resolves
  // messages for the current /<locale>/admin/device-groups URL.
  const { getLocale } = await import("next-intl/server");
  const locale = await getLocale();
  setRequestLocale(locale);

  const t = await getTranslations("DeviceGroups");

  const groups = await getDeviceGroups();

  return (
    <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow={t("pageEyebrow")}
        title={t("pageTitle")}
        description={t("pageDescription")}
        actions={
          <div className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs tabular-nums text-ops-muted">
            <Users className="size-3.5 text-ops-accent" />
            {t("groupCount", { count: groups.length })}
          </div>
        }
      />
      <DeviceGroupsClient initialGroups={groups} />
    </div>
  );
}
