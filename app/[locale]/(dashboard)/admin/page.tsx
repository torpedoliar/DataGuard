import { getCategories, getDevices } from "@/actions/master-data";
import DeviceManagement from "@/components/admin/device-management";
import { verifySession } from "@/lib/session";
import { hasAdminAccess } from "@/lib/site-access";
import { redirect } from "next/navigation";

/**
 * Normalize one dashboard dataset so a single failing source (DB outage,
 * migration window) degrades to an empty list instead of a whole-page 500.
 * All four fetches run in parallel below via Promise.allSettled.
 */
function readSettled<T>(result: PromiseSettledResult<T[]>): T[] {
  if (result.status === "rejected") {
    console.error("Failed to load admin dashboard dataset, degrading to empty:", result.reason);
    return [];
  }
  return Array.isArray(result.value) ? result.value : [];
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ deviceId?: string }> }) {
  const { parseDeviceProfileId } = await import("@/lib/device-profile-url");
  const resolvedSearchParams = await searchParams;
  const initialDeviceId = parseDeviceProfileId(resolvedSearchParams.deviceId);
  const session = await verifySession();
  if (!session || !["admin", "superadmin"].includes(session.role)) redirect("/checklist");

  const [categoriesResult, devicesResult, brandsResult, locationsResult] = await Promise.allSettled([
    getCategories(),
    getDevices(),
    import("@/actions/brands").then((m) => m.getBrands()),
    import("@/actions/locations").then((m) => m.getLocations()),
  ]);
  const categories = readSettled(categoriesResult);
  const devices = readSettled(devicesResult);
  const brands = readSettled(brandsResult);
  const locations = readSettled(locationsResult);

  return (
    <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
      {resolvedSearchParams.deviceId && initialDeviceId === null && (
        <p role="alert" className="rounded border border-ops-warning/25 bg-ops-warning-soft px-3 py-2 text-xs text-ops-warning">
          Invalid device ID in URL.
        </p>
      )}
      <DeviceManagement
        devices={devices}
        categories={categories}
        brands={brands}
        locations={locations}
        canEdit={await hasAdminAccess()}
        siteName={session.activeSiteName ?? null}
      />
    </div>
  );
}
