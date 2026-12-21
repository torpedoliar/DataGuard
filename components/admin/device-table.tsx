"use client";

import { takeoutFromRack, toggleDeviceStatus } from "@/actions/master-data";
import ActionButton from "@/components/ui/action-button";
import DataToolbar from "@/components/ui/data-toolbar";
import IconButton from "@/components/ui/icon-button";
import {
  DataTable,
  DataTableBody,
  DataTableEmpty,
  DataTableFrame,
  DataTableHead,
} from "@/components/ui/data-table";
import StatusBadge from "@/components/ui/status-badge";
import PhotoModalTrigger from "@/components/report/photo-modal-trigger";
import { type UiTone } from "@/lib/ui/status";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Edit,
  Filter,
  Globe,
  MapPin,
  MonitorPlay,
  Network,
  PackageOpen,
  Phone,
  Power,
  QrCode,
  Search,
  Server,
  Shield,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { Fragment, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";
import clsx from "clsx";
import DeleteDeviceModal from "./delete-device-modal";
import EditDeviceForm from "./edit-device-form";
import PrintQRModal from "./print-qr-modal";
import FacilityConversionWizard from "./facility-conversion-wizard";
import { facilityLabel, type AssetType, type FacilitySpecs } from "@/lib/facility-asset";

type Device = {
  assetType?: AssetType;
  facilitySpecs?: FacilitySpecs | null;
  floorX?: number | null;
  floorZ?: number | null;
  floorRotation?: number | null;
  id: number;
  name: string;
  assetCode: string | null;
  brandId: number | null;
  brandName: string | null;
  brandLogo: string | null;
  categoryName: string | null;
  locationId: number | null;
  locationName: string | null;
  photoPath: string | null;
  rackName: string | null;
  rackPosition: number | null;
  uHeight: number | null;
  zone: string | null;
  categoryId: number;
  ipAddress: string | null;
  description: string | null;
  isActive: boolean | null;
  excludeChecklist?: boolean;
  isCritical?: boolean | null;
  isRackAuditable?: boolean | null;
};

type Brand = {
  id: number;
  name: string;
  logoPath: string | null;
  createdAt: Date | null;
};

type Location = {
  id: number;
  name: string;
};

type SortConfig = { key: keyof Device; direction: "asc" | "desc" } | null;

const fieldClass = "ops-input h-8 px-2.5 text-xs";

function hasValidIp(ip: string | null | undefined): ip is string {
  if (!ip) return false;
  const trimmed = ip.trim();
  return trimmed.length > 0 && trimmed !== "-" && trimmed !== "—";
}

function getActiveTone(isActive: boolean): UiTone {
  return isActive ? "success" : "danger";
}

type RackTheme = {
  headerBg: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  leftBorder: string;
  iconBg: string;
  iconText: string;
  pillBg: string;
  pillText: string;
  pillBorder: string;
  dotColor: string;
};

// Header netral untuk semua rack; pembeda hanya via warna token tema
// (left border + ikon + badge tint). Tidak ada hue mentah di sini.
const RACK_PALETTES: RackTheme[] = [
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-accent/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-accent/30",
    leftBorder: "border-l-ops-accent",
    iconBg: "bg-ops-accent/12",
    iconText: "text-ops-accent",
    pillBg: "bg-ops-accent/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-accent/30",
    dotColor: "bg-ops-accent",
  },
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-info/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-info/30",
    leftBorder: "border-l-ops-info",
    iconBg: "bg-ops-info/12",
    iconText: "text-ops-info",
    pillBg: "bg-ops-info/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-info/30",
    dotColor: "bg-ops-info",
  },
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-success/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-success/30",
    leftBorder: "border-l-ops-success",
    iconBg: "bg-ops-success/12",
    iconText: "text-ops-success",
    pillBg: "bg-ops-success/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-success/30",
    dotColor: "bg-ops-success",
  },
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-warning/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-warning/30",
    leftBorder: "border-l-ops-warning",
    iconBg: "bg-ops-warning/12",
    iconText: "text-ops-warning",
    pillBg: "bg-ops-warning/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-warning/30",
    dotColor: "bg-ops-warning",
  },
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-orange/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-orange/30",
    leftBorder: "border-l-ops-orange",
    iconBg: "bg-ops-orange/12",
    iconText: "text-ops-orange",
    pillBg: "bg-ops-orange/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-orange/30",
    dotColor: "bg-ops-orange",
  },
  {
    headerBg: "bg-ops-surface-raised border-y border-ops-border",
    badgeBg: "bg-ops-danger/12",
    badgeText: "text-ops-text",
    badgeBorder: "border-ops-danger/30",
    leftBorder: "border-l-ops-danger",
    iconBg: "bg-ops-danger/12",
    iconText: "text-ops-danger",
    pillBg: "bg-ops-danger/10",
    pillText: "text-ops-text",
    pillBorder: "border-ops-danger/30",
    dotColor: "bg-ops-danger",
  },
];

const UNASSIGNED_THEME: RackTheme = {
  headerBg: "bg-ops-surface-raised border-y border-ops-border",
  badgeBg: "bg-ops-surface-raised",
  badgeText: "text-ops-muted",
  badgeBorder: "border-ops-border",
  leftBorder: "border-l-ops-border",
  iconBg: "bg-ops-surface-raised",
  iconText: "text-ops-muted",
  pillBg: "bg-ops-surface-raised",
  pillText: "text-ops-muted",
  pillBorder: "border-ops-border",
  dotColor: "bg-ops-muted",
};

function getRackTheme(rackName: string, fallbackIndex = 0): RackTheme {
  if (!rackName || rackName === "Unassigned / Direct Placement") return UNASSIGNED_THEME;
  let hash = 0;
  for (let i = 0; i < rackName.length; i++) {
    hash = (hash * 31 + rackName.charCodeAt(i)) >>> 0;
  }
  return RACK_PALETTES[(hash + fallbackIndex) % RACK_PALETTES.length];
}

export default function DeviceTable({
  devices,
  brands,
  locations,
  canConvert = false,
  conversionId: controlledConversionId,
  onConversionChange,
  selectedId = null,
  onSelectDevice,
}: {
  selectedId?: number | null;
  onSelectDevice?: (id: number) => void;
  canConvert?: boolean;
  conversionId?: number | null;
  onConversionChange?: (id: number | null) => void;
  devices: Device[];
  brands: Brand[];
  locations: Location[];
}) {
  const [internalConversionId, setInternalConversionId] = useState<number | null>(null);
  const conversionId = controlledConversionId !== undefined ? controlledConversionId : internalConversionId;
  const setConversionId = onConversionChange ?? setInternalConversionId;
  const [selectedAssetType, setSelectedAssetType] = useState("");
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [deletingDevice, setDeletingDevice] = useState<Device | null>(null);
  const [printingDevice, setPrintingDevice] = useState<Device | null>(null);
  const [manageDevice, setManageDevice] = useState<Device | null>(null);
  const [customPort, setCustomPort] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const closeManageDevice = () => { setManageDevice(null); setCustomPort(""); };
  useModalDismiss(closeManageDevice, manageDevice !== null);

  const [sortConfig, setSortConfig] = useState<SortConfig>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedRack, setSelectedRack] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [racksPerPage, setRacksPerPage] = useState(15);

  const handleDeleteSuccess = () => {
    setDeletingDevice(null);
    router.refresh();
  };

  const handleToggleStatus = (deviceId: number) => {
    startTransition(async () => {
      const result = await toggleDeviceStatus(deviceId);
      if (!result.success) {
        alert(result.message);
      } else {
        router.refresh();
      }
    });
  };

  const handleTakeout = (device: Device) => {
    if (!confirm(`Take out "${device.name}" from ${device.rackName} U${device.rackPosition}? This will clear its rack position.`)) return;
    startTransition(async () => {
      const result = await takeoutFromRack(device.id);
      if (!result.success) {
        alert(result.message);
      } else {
        router.refresh();
      }
    });
  };

  const handleSort = (key: keyof Device) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") direction = "desc";
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key: keyof Device) => {
    if (!sortConfig || sortConfig.key !== key) return <ArrowUpDown className="size-3.5 text-ops-muted" />;
    return sortConfig.direction === "asc"
      ? <ArrowUp className="size-3.5 text-ops-accent" />
      : <ArrowDown className="size-3.5 text-ops-accent" />;
  };

  const uniqueCategories = Array.from(new Set(devices.map((device) => device.categoryName).filter(Boolean))).sort() as string[];
  const uniqueBrands = Array.from(new Set(devices.map((device) => device.brandName).filter(Boolean))).sort() as string[];
  const uniqueRacks = Array.from(new Set(devices.map((device) => device.rackName).filter(Boolean))).sort() as string[];

  const filteredDevices = devices.filter((device) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery ||
      device.name.toLowerCase().includes(query) ||
      (device.assetCode && device.assetCode.toLowerCase().includes(query)) ||
      (device.ipAddress && device.ipAddress.toLowerCase().includes(query));
    const matchesCategory = !selectedCategory || device.categoryName === selectedCategory;
    const matchesBrand = !selectedBrand || device.brandName === selectedBrand;
    const matchesRack = !selectedRack || device.rackName === selectedRack;
    const matchesStatus = !selectedStatus ||
      (selectedStatus === "active" && device.isActive !== false) ||
      (selectedStatus === "inactive" && device.isActive === false);

    return matchesSearch && matchesCategory && matchesBrand && matchesRack && matchesStatus && (!selectedAssetType || (device.assetType ?? "standard") === selectedAssetType);
  });

  const sortedDevices = [...filteredDevices].sort((a, b) => {
    if (!sortConfig) return 0;
    const aValue = a[sortConfig.key];
    const bValue = b[sortConfig.key];
    if (aValue === null || aValue === undefined) return 1;
    if (bValue === null || bValue === undefined) return -1;
    if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const groups: Record<string, Device[]> = {};
  sortedDevices.forEach((device) => {
    const rackName = device.assetType === "pac" || device.assetType === "ups" ? `${device.locationName ?? "Unassigned"} / ${device.assetType === "pac" ? "Cooling" : "Power"}` : device.rackName || "Unassigned / Direct Placement";
    if (!groups[rackName]) groups[rackName] = [];
    groups[rackName].push(device);
  });

  const groupEntries = Object.entries(groups).sort((a, b) => {
    if (a[0] === "Unassigned / Direct Placement") return 1;
    if (b[0] === "Unassigned / Direct Placement") return -1;
    return a[0].localeCompare(b[0]);
  });

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedAssetType("");
    setSelectedCategory("");
    setSelectedBrand("");
    setSelectedRack("");
    setSelectedStatus("");
    setSortConfig(null);
    setCurrentPage(1);
  };

  const hasFilters = searchQuery || selectedCategory || selectedBrand || selectedRack || selectedStatus || selectedAssetType;

  const totalRacks = groupEntries.length;
  const totalPages = Math.ceil(totalRacks / racksPerPage);
  const startIndex = (currentPage - 1) * racksPerPage;
  const paginatedGroupEntries = groupEntries.slice(startIndex, startIndex + racksPerPage);

  if (selectedId !== null && onSelectDevice) return <section className="space-y-3"><input aria-label="Search device list" className="ops-input h-9 w-full px-3 text-sm" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} placeholder="Search devices…" /><select aria-label="Filter profile list category" value={selectedCategory} onChange={(e) => { setSelectedCategory(e.target.value); setCurrentPage(1); }} className="ops-input h-9 w-full px-3 text-sm"><option value="">All Categories</option>{uniqueCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select><select aria-label="Sort profile list" className="ops-input h-9 w-full px-3 text-sm" value={sortConfig ? `${String(sortConfig.key)}:${sortConfig.direction}` : ""} onChange={(event) => { const [key, direction] = event.target.value.split(":"); setSortConfig(key ? { key: key as keyof Device, direction: direction as "asc" | "desc" } : null); setCurrentPage(1); }}><option value="">Inventory order</option><option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option><option value="rackName:asc">Rack A–Z</option><option value="locationName:asc">Room A–Z</option></select><details><summary className="cursor-pointer text-xs text-ops-muted">More filters</summary><div className="mt-2 space-y-2"><select aria-label="Filter profile list brand" className="ops-input h-9 w-full px-3 text-sm" value={selectedBrand} onChange={(e) => { setSelectedBrand(e.target.value); setCurrentPage(1); }}><option value="">All Brands</option>{uniqueBrands.map((brand) => <option key={brand}>{brand}</option>)}</select><select aria-label="Filter profile list rack" className="ops-input h-9 w-full px-3 text-sm" value={selectedRack} onChange={(e) => { setSelectedRack(e.target.value); setCurrentPage(1); }}><option value="">All Racks</option>{uniqueRacks.map((rack) => <option key={rack}>{rack}</option>)}</select><select aria-label="Filter profile list status" className="ops-input h-9 w-full px-3 text-sm" value={selectedStatus} onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}><option value="">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select><select aria-label="Filter profile list asset type" className="ops-input h-9 w-full px-3 text-sm" value={selectedAssetType} onChange={(e) => { setSelectedAssetType(e.target.value); setCurrentPage(1); }}><option value="">All asset types</option><option value="standard">Standard</option><option value="pac">PAC</option><option value="ups">UPS</option></select></div></details>{hasFilters && <ActionButton variant="secondary" size="sm" onClick={resetFilters}>Reset filters</ActionButton>}<div className="max-h-[75vh] overflow-y-auto rounded-md border border-ops-border">{paginatedGroupEntries.flatMap(([, group]) => group).map((device) => <button type="button" key={device.id} aria-pressed={device.id === selectedId} onClick={() => onSelectDevice(device.id)} className={`block w-full border-b border-ops-border p-3 text-left ${device.id === selectedId ? "bg-ops-accent/10 border-l-2 border-l-ops-accent" : "bg-ops-surface hover:bg-ops-surface-raised"}`}><span className="block text-sm font-semibold text-ops-text">{device.name}</span><span className="block text-xs text-ops-muted">{device.categoryName} · {device.rackName ?? device.locationName ?? "Unplaced"}{device.isCritical ? " · Critical" : ""}{device.excludeChecklist ? " · Excluded" : ""}</span></button>)}</div>{totalPages > 1 && <div className="flex items-center justify-between gap-2"><ActionButton size="sm" variant="secondary" disabled={currentPage <= 1} onClick={() => setCurrentPage((p) => p - 1)}>Previous</ActionButton><span className="text-xs tabular-nums text-ops-muted">{currentPage}/{totalPages}</span><ActionButton size="sm" variant="secondary" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => p + 1)}>Next</ActionButton></div>}</section>;
  return (
    <div className="space-y-4">
      {devices.length > 0 && (
        <DataToolbar>
          <div className="flex w-full flex-col gap-2.5 xl:flex-row xl:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ops-muted" />
              <input
                type="text"
                placeholder="Search by device name, asset code, or IP address..."
                value={searchQuery}
                onChange={(event) => { setSearchQuery(event.target.value); setCurrentPage(1); }}
                className={`${fieldClass} w-full pl-8 pr-8`}
              />
              {searchQuery && (
                <IconButton
                  icon={<X aria-hidden="true" className="size-3.5" />}
                  label="Clear search"
                  onClick={() => { setSearchQuery(""); setCurrentPage(1); }}
                  className="absolute right-1 top-1/2 -translate-y-1/2"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 pr-0.5 text-xs font-medium text-ops-muted">
                <Filter className="size-3.5" />
                Filters
              </div>
              <select aria-label="Asset type" value={selectedAssetType} onChange={(event) => { setSelectedAssetType(event.target.value); setCurrentPage(1); }} className={`${fieldClass} min-w-28`}>
                <option value="">All Assets</option>
                <option value="standard">Standard</option>
                <option value="pac">PAC / Cooling</option>
                <option value="ups">UPS / Power</option>
              </select>
              <select value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); setCurrentPage(1); }} className={`${fieldClass} min-w-28`}>
                <option value="">All Categories</option>
                {uniqueCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
              <select value={selectedBrand} onChange={(event) => { setSelectedBrand(event.target.value); setCurrentPage(1); }} className={`${fieldClass} min-w-28`}>
                <option value="">All Brands</option>
                {uniqueBrands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
              </select>
              <select value={selectedRack} onChange={(event) => { setSelectedRack(event.target.value); setCurrentPage(1); }} className={`${fieldClass} min-w-28`}>
                <option value="">All Racks</option>
                {uniqueRacks.map((rack) => <option key={rack} value={rack}>{rack}</option>)}
              </select>
              <select value={selectedStatus} onChange={(event) => { setSelectedStatus(event.target.value); setCurrentPage(1); }} className={`${fieldClass} min-w-24`}>
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              {hasFilters && (
                <>
                  <ActionButton type="button" variant="ghost" size="sm" onClick={resetFilters} icon={<X className="size-3.5" />}>
                    Reset
                  </ActionButton>
                  <span className="px-1 font-mono text-xs tabular-nums text-ops-muted">
                    {filteredDevices.length}/{devices.length}
                  </span>
                </>
              )}
            </div>
          </div>
        </DataToolbar>
      )}

      <DataTableFrame>
        <DataTable>
          <DataTableHead>
            <tr>
              <SortableHead
                label="Device Name"
                onClick={() => handleSort("name")}
                icon={getSortIcon("name")}
                className="sticky left-0 z-20 min-w-[190px] max-w-[280px] border-r border-ops-border/60 bg-ops-surface-raised px-3 shadow-[3px_0_6px_rgba(0,0,0,0.08)]"
              />
              <SortableHead label="Asset Code" onClick={() => handleSort("assetCode")} icon={getSortIcon("assetCode")} className="whitespace-nowrap" />
              <SortableHead label="Brand" onClick={() => handleSort("brandName")} icon={getSortIcon("brandName")} />
              <SortableHead label="Category" onClick={() => handleSort("categoryName")} icon={getSortIcon("categoryName")} />
              <SortableHead label="Location" onClick={() => handleSort("locationName")} icon={getSortIcon("locationName")} />
              <SortableHead label="Rack" onClick={() => handleSort("rackName")} icon={getSortIcon("rackName")} className="whitespace-nowrap" />
              <SortableHead label="IP Address" onClick={() => handleSort("ipAddress")} icon={getSortIcon("ipAddress")} className="whitespace-nowrap" />
              <th className="whitespace-nowrap px-2.5 py-2 text-center text-[11px] font-medium text-ops-muted">Status</th>
              <th className="sticky right-0 z-20 whitespace-nowrap border-l border-ops-border/70 bg-ops-surface-raised px-2.5 py-2 text-right text-[11px] font-medium text-ops-muted shadow-[-4px_0_8px_rgba(0,0,0,0.12)]">Actions</th>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {sortedDevices.length === 0 ? (
              <DataTableEmpty
                colSpan={9}
                title={devices.length === 0 ? "No devices found" : "No devices match the current filters"}
                description={devices.length === 0 ? "Add a device above to start inventory management." : "Reset filters or adjust the search query."}
              />
            ) : (
            paginatedGroupEntries.map(([rackName, rackDevices], rackIndex) => {
                const theme = getRackTheme(rackName, startIndex + rackIndex);
                const rackLocation = rackDevices.find((d) => d.locationName)?.locationName;
                const rackZone = rackDevices.find((d) => d.zone)?.zone;
                const rackAuditable = rackDevices[0]?.isRackAuditable;
                const isUnassigned = !rackName || rackName === "Unassigned / Direct Placement";

                return (
                  <Fragment key={rackName}>
                    {rackIndex > 0 && (
                      <tr className="border-t-4 border-ops-bg bg-ops-bg select-none" aria-hidden="true">
                        <td colSpan={9} className="p-0 h-2 bg-ops-bg" />
                      </tr>
                    )}
                    <tr className={clsx("border-y transition-colors", theme.headerBg)}>
                      <td colSpan={9} className={clsx("px-3.5 py-1.5 border-l-4", theme.leftBorder)}>
                        <div className="sticky left-3 inline-flex max-w-full flex-wrap items-center gap-2">
                          <span className={clsx("flex size-6 shrink-0 items-center justify-center rounded border", theme.iconBg, theme.badgeBorder, theme.iconText)}>
                            {isUnassigned ? <PackageOpen className="size-3.5" /> : <Boxes className="size-3.5" />}
                          </span>
                          <span className={clsx("text-[12.5px] font-semibold tracking-[-0.01em]", theme.badgeText)}>
                            {rackName}
                          </span>
                          {rackLocation && !rackName.startsWith(`${rackLocation} /`) && (
                            <span className="inline-flex items-center gap-1 rounded border border-ops-border bg-ops-surface px-1.5 py-0.5 text-[11px] font-medium text-ops-text">
                              <MapPin className="size-3 text-ops-accent" />
                              {rackLocation}
                            </span>
                          )}
                          {rackZone && (
                            <span className="inline-flex items-center rounded border border-ops-border bg-ops-surface px-1.5 py-0.5 text-[11px] font-medium text-ops-text">
                              Zone {rackZone}
                            </span>
                          )}
                          {rackAuditable === false && (
                            <span className="rounded border border-ops-border bg-ops-surface-raised px-1.5 py-0.5 text-[10px] font-semibold text-ops-muted">
                              Non-Audit Rack
                            </span>
                          )}
                          <span className={clsx("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums", theme.badgeBg, theme.badgeBorder, theme.badgeText)}>
                            <Server className="size-3" />
                            {rackDevices.length} {rackDevices.length === 1 ? "device" : "devices"}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {rackDevices.map((device) => {
                      const isActive = device.isActive !== false;
                      const isInRack = !!device.rackName;
                      const showTakeout = !isActive && isInRack;
                      const validIp = hasValidIp(device.ipAddress);

                      return (
                        <tr key={device.id} className={clsx("group transition-colors", !isActive && "opacity-65")}>
                          <td className={clsx(
                            "sticky left-0 z-10 min-w-[190px] max-w-[280px] border-r border-ops-border/60 border-l-4 bg-ops-surface px-3 py-2 font-semibold text-ops-text shadow-[3px_0_6px_rgba(0,0,0,0.08)] transition-colors group-hover:bg-ops-surface-raised",
                            theme.leftBorder
                          )}>
                            <div className="flex min-w-0 items-center gap-1.5">
                              {!isActive && <span className="size-2 shrink-0 rounded-full bg-ops-danger" title="Inactive" />}
                              <button type="button" data-device-profile-id={device.id} onClick={() => onSelectDevice?.(device.id)} title={device.name} className={clsx("max-w-[200px] truncate text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ops-accent", !isActive && "text-ops-muted line-through")}>{device.name}</button>
                              {device.assetType && device.assetType !== "standard" && <span className="shrink-0 text-[10px] font-normal text-ops-muted">{facilityLabel(device.assetType, device.facilitySpecs)}</span>}
                              {device.excludeChecklist && (
                                <span className="shrink-0 rounded-full border border-ops-warning/30 bg-ops-warning/10 px-1.5 py-0.5 text-[10px] font-semibold text-ops-warning" title="Excluded from checklist audit — stays in rack layout">
                                  Excluded
                                </span>
                              )}
                              {device.isCritical && (
                                <span className="shrink-0 rounded-full border border-ops-danger/40 bg-ops-danger/15 px-1.5 py-0.5 text-[10px] font-bold text-ops-danger" title="Critical device — SIEM stamps critical_device on its events">
                                  Critical
                                </span>
                              )}
                              {device.isRackAuditable === false && (
                                <span className="shrink-0 rounded-full border border-ops-border bg-ops-surface-raised px-1.5 py-0.5 text-[10px] font-semibold text-ops-muted" title="Rack is excluded from audit">
                                  Non-Audit
                                </span>
                              )}
                              {device.photoPath && <PhotoModalTrigger photoPath={device.photoPath} deviceName={device.name} />}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2">
                            {device.assetCode ? (
                              <span className="rounded-md border border-ops-border bg-ops-surface-raised px-2 py-0.5 font-mono text-xs text-ops-muted">{device.assetCode}</span>
                            ) : (
                              <span className="text-ops-muted">-</span>
                            )}
                          </td>
                          <td className="max-w-[140px] px-2.5 py-2 text-xs text-ops-muted">
                            {device.brandLogo ? (
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="ops-logo-chip shrink-0">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={device.brandLogo} alt={device.brandName || "Brand"} className="h-3.5 w-auto max-w-[52px] object-contain" />
                                </span>
                                <span className="truncate" title={device.brandName || undefined}>{device.brandName}</span>
                              </div>
                            ) : device.brandName ? (
                              <span className="block truncate" title={device.brandName}>{device.brandName}</span>
                            ) : (
                              <span className="text-ops-muted">-</span>
                            )}
                          </td>
                          <td className="max-w-[130px] truncate px-2.5 py-2 text-xs text-ops-muted" title={device.categoryName || undefined}>{device.categoryName || "-"}</td>
                          <td className="max-w-[150px] truncate px-2.5 py-2 text-xs text-ops-muted" title={device.locationName || undefined}>{device.locationName || "-"}</td>
                          <td className="whitespace-nowrap px-2.5 py-2 text-xs text-ops-muted">
                            {device.rackName ? (
                              <div className="flex items-center gap-1.5">
                                <span className={clsx(
                                  "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold",
                                  theme.pillBg, theme.pillBorder, theme.pillText
                                )}>
                                  <span className={clsx("size-1.5 rounded-full shrink-0", theme.dotColor)} />
                                  <span>{device.rackName}</span>
                                  <span className="opacity-40 font-normal">•</span>
                                  <span>U{device.rackPosition ?? "-"}</span>
                                  {device.uHeight && device.uHeight > 1 && (
                                    <span className="text-[10px] opacity-75">({device.uHeight}U)</span>
                                  )}
                                </span>
                                {showTakeout && (
                                  <ActionButton
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleTakeout(device)}
                                    disabled={isPending}
                                    aria-label="Take out from rack"
                                    title="Take out from rack"
                                    className="!size-7 p-0"
                                  >
                                    <PackageOpen aria-hidden="true" className="size-3.5 text-ops-warning" />
                                  </ActionButton>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-ops-border bg-ops-surface-raised px-2 py-0.5 text-[11px] italic text-ops-muted">
                                {device.assetType === "pac" || device.assetType === "ups" ? device.floorX != null ? `Floor X ${device.floorX} / Z ${device.floorZ} m` : "Unplaced" : "Direct / No Rack"}
                              </span>
                            )}
                          </td>
                        <td className="whitespace-nowrap px-2.5 py-2">
                          {validIp ? (
                            <button
                              type="button"
                              onClick={() => setManageDevice(device)}
                              className="group/ip inline-flex items-center gap-1.5 rounded-md border border-ops-border bg-ops-surface-raised px-2 py-0.5 font-mono text-xs text-ops-muted transition-colors hover:border-ops-accent/50 hover:bg-ops-accent/10 hover:text-ops-accent focus:outline-none"
                              title="Click to manage device remotely"
                            >
                              <MonitorPlay className="size-3 shrink-0 text-ops-accent transition-transform group-hover/ip:scale-110" />
                              <span>{device.ipAddress}</span>
                            </button>
                          ) : (
                            <span className="text-ops-muted">-</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-2 text-center">
                          <button type="button" onClick={() => handleToggleStatus(device.id)} disabled={isPending} aria-label={`${isActive ? "Deactivate" : "Activate"} ${device.name}`} title={`Click to ${isActive ? "deactivate" : "activate"}`}>
                            <StatusBadge tone={getActiveTone(isActive)} dot>
                              <Power className="size-3" />
                              {isActive ? "Active" : "Inactive"}
                            </StatusBadge>
                          </button>
                        </td>
                        <td className="sticky right-0 z-10 whitespace-nowrap border-l border-ops-border/70 bg-ops-surface px-2.5 py-1.5 text-right shadow-[-4px_0_8px_rgba(0,0,0,0.12)] transition-colors group-hover:bg-ops-surface-raised">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            {canConvert && (!device.assetType || device.assetType === "standard") && <ActionButton type="button" variant="ghost" size="sm" onClick={() => setConversionId(device.id)}>Convert</ActionButton>}
                            {validIp && (
                              <ActionButton type="button" variant="ghost" size="icon" onClick={() => setManageDevice(device)} aria-label="Manage device remotely" title="Manage device remotely" className="!size-7 p-0">
                                <MonitorPlay aria-hidden="true" className="size-3.5 text-ops-accent" />
                              </ActionButton>
                            )}
                            <ActionButton href={`/admin/devices/${device.id}/network`} variant="ghost" size="icon" aria-label="Network ports" title="Network ports" className="!size-7 p-0">
                              <Network aria-hidden="true" className="size-3.5 text-ops-accent" />
                            </ActionButton>
                            <ActionButton type="button" variant="ghost" size="icon" onClick={() => setPrintingDevice(device)} aria-label="Print QR" title="Print QR" className="!size-7 p-0">
                              <QrCode aria-hidden="true" className="size-3.5" />
                            </ActionButton>
                            <ActionButton type="button" variant="ghost" size="icon" onClick={() => setEditingDevice(device)} aria-label="Edit" title="Edit" className="!size-7 p-0">
                              <Edit aria-hidden="true" className="size-3.5 text-ops-info" />
                            </ActionButton>
                            <ActionButton type="button" variant="danger" size="icon" onClick={() => setDeletingDevice(device)} aria-label="Delete" title="Delete" className="!size-7 p-0">
                              <Trash2 aria-hidden="true" className="size-3.5" />
                            </ActionButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })
            )}
          </DataTableBody>
        </DataTable>
      </DataTableFrame>

      {totalRacks > 0 && (
        <div className="ops-panel flex flex-col items-center justify-between gap-3 px-5 py-3 sm:flex-row">
          <div className="flex flex-wrap items-center gap-3 text-[13px] text-ops-muted">
            <div className="tabular-nums">
              Showing <span className="font-medium text-ops-text">{totalRacks === 0 ? 0 : startIndex + 1}</span> to{" "}
              <span className="font-medium text-ops-text">{Math.min(startIndex + racksPerPage, totalRacks)}</span> of{" "}
              <span className="font-medium text-ops-text">{totalRacks}</span> racks ({filteredDevices.length} devices)
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span>View:</span>
              <select
                value={racksPerPage}
                onChange={(e) => {
                  setRacksPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="ops-input h-8 px-2 text-xs"
              >
                <option value="5">5 racks</option>
                <option value="10">10 racks</option>
                <option value="15">15 racks</option>
                <option value="25">25 racks</option>
                <option value="50">50 racks</option>
                <option value="9999">All racks</option>
              </select>
            </div>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                icon={<ChevronLeft className="size-4" />}
              >
                Previous
              </ActionButton>
              <div className="px-2 text-sm font-medium text-ops-text">
                Page {currentPage} of {totalPages}
              </div>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="ml-1 size-4" />
              </ActionButton>
            </div>
          )}
        </div>
      )}

      {conversionId !== null && <FacilityConversionWizard devices={devices.filter((d) => !d.assetType || d.assetType === "standard").map((d) => ({ ...d, assetType: "standard" as const }))} locations={locations} initialDeviceId={conversionId || undefined} onClose={() => setConversionId(null)} />}
      {editingDevice && (
        <EditDeviceForm device={editingDevice} onClose={() => setEditingDevice(null)} brands={brands} locations={locations} />
      )}
      {deletingDevice && (
        <DeleteDeviceModal deviceId={deletingDevice.id} deviceName={deletingDevice.name} onClose={() => setDeletingDevice(null)} onSuccess={handleDeleteSuccess} />
      )}
      {printingDevice && (
        <PrintQRModal deviceId={printingDevice.id} deviceName={printingDevice.name} onClose={() => setPrintingDevice(null)} />
      )}
      {manageDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={closeManageDevice}>
          <div className="w-full max-w-sm overflow-hidden rounded-lg border border-ops-border bg-ops-surface shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-ops-border bg-ops-surface px-5 py-4">
              <div>
                <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ops-text">Manage device</h3>
                <p className="mt-0.5 text-xs text-ops-muted">{manageDevice.name} ({manageDevice.ipAddress})</p>
              </div>
              <ActionButton type="button" variant="ghost" size="icon" onClick={closeManageDevice} aria-label="Close" title="Close">
                <X aria-hidden="true" className="size-4" />
              </ActionButton>
            </div>
            <div className="space-y-4 p-5">
              <label>
                <span className="mb-1.5 block text-xs font-medium text-ops-muted">Custom port</span>
                <input
                  type="text"
                  placeholder="e.g. 8080 or 2222"
                  value={customPort}
                  onChange={(event) => setCustomPort(event.target.value)}
                  className={`${fieldClass} w-full`}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <RemoteLink href={`http://${manageDevice.ipAddress}${customPort ? `:${customPort}` : ""}`} icon={<Globe className="size-5" />} label="HTTP Web" />
                <RemoteLink href={`https://${manageDevice.ipAddress}${customPort ? `:${customPort}` : ""}`} icon={<Shield className="size-5" />} label="HTTPS Web" />
                <RemoteLink href={`ssh://${manageDevice.ipAddress}${customPort ? `:${customPort}` : ""}`} icon={<Terminal className="size-5" />} label="SSH Access" />
                <RemoteLink href={`telnet://${manageDevice.ipAddress}${customPort ? `:${customPort}` : ""}`} icon={<Phone className="size-5" />} label="Telnet" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SortableHead({
  label,
  onClick,
  icon,
  className,
}: {
  label: string;
  onClick: () => void;
  icon: ReactNode;
  className?: string;
}) {
  return (
    <th className={clsx("px-2.5 py-2 text-left text-[11px] font-medium text-ops-muted", className)}>
      <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 transition-colors hover:text-ops-text focus:outline-none">
        {label}
        {icon}
      </button>
    </th>
  );
}

function RemoteLink({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
      className="flex flex-col items-center justify-center gap-2 rounded-md border border-ops-border bg-ops-surface-raised p-4 text-ops-muted transition-colors hover:border-ops-accent/50 hover:text-ops-accent"
    >
      {icon}
      <span className="text-[11px] font-medium">{label}</span>
    </a>
  );
}
