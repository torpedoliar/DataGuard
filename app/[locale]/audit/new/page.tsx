import { getCategories, getDevices } from "@/actions/master-data";
import { getRacks } from "@/actions/rack-management";
import { getLocations } from "@/actions/locations";
import { getSettings } from "@/actions/settings";
import ChecklistForm from "@/components/checklist/checklist-form";
import ActionButton from "@/components/ui/action-button";
import AppLogo from "@/components/ui/app-logo";
import PageHeader from "@/components/ui/page-header";
import { verifySession } from "@/lib/session";
import { db } from "@/db";
import { checklistEntries } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { ArrowLeft, QrCode } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function NewAuditPage(props: { searchParams: Promise<{ deviceId?: string }> }) {
  const searchParams = await props.searchParams;
  const prefillDeviceId = searchParams?.deviceId ? parseInt(searchParams.deviceId, 10) : undefined;

  const session = await verifySession();
  if (!session) redirect("/login");

  const categories = await getCategories();
  // getRacks returns every rack; audit tabs only cover auditable racks.
  const racks = (await getRacks()).filter((rack) => rack.isAuditable);
  const auditableRackNames = new Set(racks.map((r) => r.name.toLowerCase()));
  // getDevices() returns the full inventory (admin list + edit-reports need
  // every device to manage flags); the AUDIT form filters out
  // excludeChecklist and devices in non-auditable racks.
  const devices = (await getDevices()).filter(
    (device) =>
      !device.excludeChecklist &&
      (!device.rackName || auditableRackNames.has(device.rackName.toLowerCase())),
  );
  // Rooms with a temperature check: all active site locations unless explicitly excluded.
  // Defaults to 27°C threshold if not specified in database.
  const measuredLocations = (await getLocations())
    .filter((loc) => !loc.excludeTempCheck)
    .map(({ id, name, tempC, tempThresholdC }) => ({
      id,
      name,
      tempC,
      tempThresholdC: tempThresholdC ?? 27,
    }));

  const formattedDevices = devices.map((device) => ({
    ...device,
    categoryId: device.categoryId || 0,
  }));

  const today = new Date();
  const todayIso = today.toISOString().split("T")[0];
  const formattedDate = today.toLocaleDateString("en-GB", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const existingTodayEntry = session.activeSiteId
    ? await db.select({
        id: checklistEntries.id,
        checkDate: checklistEntries.checkDate,
        checkTime: checklistEntries.checkTime,
        shift: checklistEntries.shift,
        checker: sql<string>`(select username from users where id = ${checklistEntries.userId})`,
      })
      .from(checklistEntries)
      .where(and(
        eq(checklistEntries.siteId, session.activeSiteId),
        eq(checklistEntries.checkDate, todayIso),
      ))
      .then((res) => res[0] ?? null)
    : null;

  const appSettings = await getSettings();

  return (
    <div className="min-h-dvh bg-ops-bg text-ops-text">
      <div className="border-b border-ops-border bg-ops-surface px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3">
          <Link href="/checklist" className="inline-flex min-w-0 items-center gap-2" title={appSettings.appName}>
            <AppLogo logoPath={appSettings.logoPath} appName={appSettings.appName} size="sm" />
            <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-ops-text">{appSettings.appName}</span>
          </Link>
          {session.activeSiteName && (
            <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-ops-border bg-ops-surface-raised px-2 text-xs font-medium text-ops-muted">
              <span className="size-1.5 rounded-full bg-ops-success" aria-hidden />
              <span className="max-w-[160px] truncate">{session.activeSiteName}</span>
            </span>
          )}
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 py-4 lg:px-6">
      <PageHeader
        eyebrow="Operate / Field Audit"
        title="New Audit Entry"
        description={`Field-first checklist for ${formattedDate}. Large status controls are optimized for rack-side entry.`}
        actions={
          <>
            <ActionButton href="/checklist" variant="secondary" icon={<ArrowLeft className="size-4" />}>
              Dashboard
            </ActionButton>
            <ActionButton href="/audit/scan" variant="secondary" icon={<QrCode className="size-4" />}>
              Scan QR
            </ActionButton>
          </>
        }
      />

      <ChecklistForm
        categories={categories}
        devices={formattedDevices}
        racks={racks.map(({ id, name, zone }) => ({ id, name, zone }))}
        measuredLocations={measuredLocations}
        prefillDeviceId={prefillDeviceId}
        existingTodayEntry={existingTodayEntry}
      />
      </main>
    </div>
  );
}
