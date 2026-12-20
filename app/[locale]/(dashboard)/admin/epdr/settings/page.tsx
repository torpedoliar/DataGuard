import Link from "next/link";
import { getAssignableIncidentUsers } from "@/actions/incidents";
import { getEpdrSettings } from "@/actions/epdr-settings";
import PageHeader from "@/components/ui/page-header";
import EpdrNav from "@/components/admin/epdr/epdr-nav";
import EpdrDetectionForm from "@/components/admin/epdr/epdr-detection-form";
import NotificationSettings from "@/components/admin/epdr/notification-settings";
import WriteEnablementPanel from "@/components/admin/epdr/write-enablement-panel";
import { verifySession } from "@/lib/session";
import { hasAdminAccess } from "@/lib/site-access";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

export const metadata = {
  title: "EPDR settings | DataGuard",
};

export default async function EpdrSettingsPage() {
  const session = await verifySession();
  if (!session) redirect("/login");
  if (!session.activeSiteId) redirect("/select-site");
  if (!await hasAdminAccess()) redirect("/admin/epdr");
  const { getLocale } = await import("next-intl/server");
  setRequestLocale(await getLocale());
  const t = await getTranslations("Epdr");
  const ux = await getTranslations("Epdr.settingsUx");

  const data = await getEpdrSettings();
  if ("message" in data) {
    return <main className="mx-auto max-w-3xl px-4 py-16 text-sm text-ops-muted">{data.message}</main>;
  }

  const assignees = await getAssignableIncidentUsers();

  return (
    <main className="mx-auto flex w-full max-w-[1600px] animate-enter flex-col gap-6 px-4 py-6 lg:px-8">
      <PageHeader eyebrow={t("eyebrow")} title={ux("title")} description={t("detection.description")} />

      <EpdrNav isAdmin />
      <nav aria-label={ux("sections")} className="flex flex-wrap gap-1 rounded-lg border border-ops-border bg-ops-surface-raised p-1">
        {["connection", "detection", "execution", "notifications", "advanced"].map((section) => (
          <a key={section} href={`#settings-${section}`} className="rounded-md px-4 py-2 text-sm text-ops-muted hover:bg-ops-surface hover:text-ops-text">
            {ux(`sectionsNav.${section}` as never)}
          </a>
        ))}
      </nav>
      <section id="settings-connection" className="ops-panel scroll-mt-6 p-5">
        <h2 className="font-semibold text-ops-text">{ux("sectionsNav.connection")}</h2>
        <p className="mt-2 text-sm text-ops-muted">{ux("connectionHint")}</p>
        <Link href="/admin/settings/watchguard" className="mt-3 inline-block text-sm text-ops-accent underline">
          {ux("connectionLink")}
        </Link>
      </section>

      <EpdrDetectionForm
        data={data}
        assignees={assignees}
        executionPanel={
          <section id="provider-execution" className="ops-panel scroll-mt-6 p-5">
            <h2 className="text-[15px] font-semibold text-ops-text">{t("detection.executionTitle")}</h2>
            <p className="mt-1 text-[13px] text-ops-muted">{t("detection.executionHint")}</p>
            <div className="mt-4">
              <WriteEnablementPanel />
            </div>
          </section>
        }
      />

      <section id="settings-notifications" className="scroll-mt-6">
        <NotificationSettings />
      </section>
    </main>
  );
}
