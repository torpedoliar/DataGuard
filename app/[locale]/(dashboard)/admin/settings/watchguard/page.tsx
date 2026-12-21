import { getWatchGuardSettings } from "@/actions/watchguard-settings";
import WatchGuardWizard from "@/components/admin/epdr/watchguard-wizard";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { EpdrTimeZoneProvider } from "@/components/admin/epdr/time-zone-provider";
import { getEpdrTimeZone } from "@/actions/epdr-time-zone";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

export const metadata = {
  title: "WatchGuard Connection",
};

export default async function WatchGuardSettingsPage() {
  const session = await verifySession();
  if (!session || session.role !== "superadmin") redirect("/admin/settings");
  const { getLocale } = await import("next-intl/server");
  setRequestLocale(await getLocale());
  const t = await getTranslations("Epdr");

  const data = await getWatchGuardSettings();
  // Cross-site superadmin page: personal display preference, otherwise UTC (no site zone applies).
  const zone = await getEpdrTimeZone();
  const personalTimeZone = "timeZone" in zone ? zone.timeZone : null;
  if ("message" in data) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-ops-muted">{data.message}</div>;
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl animate-enter flex-col gap-4 px-4 py-4 lg:px-6">
      <PageHeader eyebrow={`Global / Settings / ${t("settings.title")}`} title={t("settings.title")} description={t("settings.description")} />
      <EpdrTimeZoneProvider initialTimeZone={personalTimeZone}>
        <WatchGuardWizard initialData={data} />
      </EpdrTimeZoneProvider>
    </div>
  );
}