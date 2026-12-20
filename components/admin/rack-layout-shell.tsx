"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Server } from "lucide-react";
import type { RackData, RackDevice, RoomSettings } from "@/actions/rack-layout";
import RackLayout from "@/components/admin/rack-layout";
import RackFilterBar, { type RackView } from "@/components/admin/rack-filter-bar";
import DeviceDetailPanel from "@/components/admin/device-detail-panel";
import RackView3D from "@/components/rack3d/rack-view-3d";
import RoomLayoutEditor, { FloorPlacementPreview, type LayoutAsset } from "./room-layout-editor";
import EmptyState from "@/components/ui/empty-state";
import ActionButton from "@/components/ui/action-button";
import { facilityDimensions } from "@/lib/facility-asset";
import { RACK_W, RACK_D, rackHeight } from "@/components/rack3d/constants";
import { facilityLabel } from "@/lib/facility-asset";
import { applyRackFilters, applyRackFiltersForScene, EMPTY_FILTERS, hasActiveFilters, singleMatchId, type RackFilters } from "@/lib/rack-filter";

const VIEW_KEY = "rack-layout-view";

interface RackLayoutShellProps {
    initialDeviceId?: number | null;
    facilities?: RackDevice[];
    racks: RackData[];
    categories: { id: number; name: string; color: string | null }[];
    rooms: Record<number, RoomSettings>;
    canEditAppearance: boolean;
    siteName: string;
}

export default function RackLayoutShell({ racks, facilities = [], initialDeviceId = null, categories, rooms, canEditAppearance, siteName }: RackLayoutShellProps) {
    const [layoutRoom, setLayoutRoom] = useState<number | null>(null);
    const [layoutPick, setLayoutPick] = useState<string>("");
    const layoutRoomId = rooms[Number(layoutPick)] ? Number(layoutPick) : Number(Object.keys(rooms)[0]) || null;
    const [filters, setFilters] = useState<RackFilters>(EMPTY_FILTERS);
    const [selected, setSelected] = useState<RackDevice | null>(() => [...racks.flatMap((r) => r.devices), ...facilities].find((d) => d.id === initialDeviceId) ?? null);
    const [view, setView] = useState<RackView>("2d");
    const [noWebgl, setNoWebgl] = useState(false);
    const filtered = useMemo(() => applyRackFilters(racks, filters), [racks, filters]);
    const sceneRacks = useMemo(() => applyRackFiltersForScene(racks, filters), [racks, filters]);
    const allDevices = useMemo(() => [...racks.flatMap((r) => r.devices), ...facilities], [racks, facilities]);
    const filteredFacilities = facilities.filter((d) => (!filters.search || `${d.name} ${d.brandName ?? ""}`.toLowerCase().includes(filters.search.toLowerCase())) && (!filters.category || d.categoryName === filters.category) && (!filters.status || d.status === filters.status) && (!filters.location || d.locationName === filters.location) && (!filters.zone || d.zone === filters.zone));
    // Drawer connection click: select the peer if it is racked on this site.
    const selectPeer = useCallback((id: number) => {
        const peer = allDevices.find((d) => d.id === id);
        if (peer) setSelected(peer);
        return !!peer;
    }, [allDevices]);

    useEffect(() => {
        try {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot restore of the last chosen view after hydration (SSR always renders 2D)
            if (localStorage.getItem(VIEW_KEY) === "3d") setView("3d");
        } catch { /* storage blocked */ }
    }, []);

    const changeView = (v: RackView) => {
        setView(v);
        try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage blocked */ }
    };
    const onWebglUnavailable = useCallback(() => {
        setNoWebgl(true);
        setView("2d");
    }, []);

    if (racks.length === 0 && facilities.length === 0 && Object.keys(rooms).length === 0) {
        return (
            <EmptyState
                icon={<Server />}
                title="No rack data available"
                description="Add devices with rack positions to see the layout."
            />
        );
    }

    const roomControls = canEditAppearance && Object.keys(rooms).length > 0 ? (
        <div className="flex shrink-0 items-center gap-1.5">
            <select
                aria-label="Ruangan untuk pengaturan layout"
                value={layoutRoomId ?? ""}
                onChange={(event) => setLayoutPick(event.target.value)}
                className="ops-input h-8 max-w-[160px] px-2 text-xs"
            >
                {Object.entries(rooms)
                    .sort(([, a], [, b]) => (a.name ?? "").localeCompare(b.name ?? ""))
                    .map(([id, room]) => (
                        <option key={id} value={id}>{room.name ?? `Room ${id}`}</option>
                    ))}
            </select>
            <ActionButton type="button" variant="secondary" size="sm" disabled={layoutRoomId === null} onClick={() => setLayoutRoom(layoutRoomId)}>
                Atur layout
            </ActionButton>
        </div>
    ) : null;

    return (
        <div className="space-y-2.5">
            {layoutRoom !== null && <RoomLayoutEditor roomId={layoutRoom} onClose={() => setLayoutRoom(null)} />}
            <RackFilterBar
                facilities={facilities}
                racks={racks}
                categories={categories}
                filters={filters}
                onChange={setFilters}
                view={view}
                onViewChange={changeView}
                disable3d={noWebgl}
                extraActions={roomControls}
            />

            <div className="ops-panel flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {categories.map((cat) => (
                        <div key={cat.id} className="flex items-center gap-1.5">
                            <span className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: cat.color || "#3b82f6" }} />
                            <span className="text-[11px] text-ops-muted">{cat.name}</span>
                        </div>
                    ))}
                </div>
                {filteredFacilities.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-ops-border/60 pt-1.5 xl:border-t-0 xl:pt-0">
                        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-ops-subtle">
                            Cooling / Power:
                        </span>
                        {filteredFacilities.map((d) => (
                            <button
                                key={d.id}
                                type="button"
                                onClick={() => setSelected(d)}
                                title={`${facilityLabel(d.assetType!, d.facilitySpecs)} · ${d.locationName ?? "Unassigned"} · ${d.floorX == null ? "Unplaced" : `X ${d.floorX} / Z ${d.floorZ} m`}`}
                                className="inline-flex h-6 items-center gap-1.5 rounded border border-ops-border bg-ops-surface-raised px-2 text-[11px] font-medium text-ops-text transition-colors hover:border-ops-border-strong hover:bg-ops-surface"
                            >
                                <span>{d.name}</span>
                                <span className="font-mono text-[10px] text-ops-subtle">
                                    {d.floorX == null ? "unplaced" : `${d.floorX}/${d.floorZ}m`}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {noWebgl && (
                <p className="rounded border border-ops-warning/25 bg-ops-warning-soft px-3 py-2 text-xs text-ops-warning">
                    3D view needs WebGL, which this browser does not provide. Showing the 2D layout.
                </p>
            )}
            {view !== "3d" && Object.entries(rooms).filter(([, room]) => room.layoutMode === "manual").map(([id, room]) => {
                const assets: LayoutAsset[] = [...racks.filter((r) => r.locationId === Number(id)).map((r) => ({ key: `rack:${r.id}`, name: r.name, kind: "rack" as const, x: r.floorX ?? null, z: r.floorZ ?? null, rotation: r.floorRotation ?? null, width: RACK_W, depth: RACK_D, height: rackHeight(r.totalU), estimated: true })), ...facilities.filter((d) => d.locationId === Number(id)).map((d) => ({ key: `device:${d.id}`, name: d.name, kind: d.assetType ?? "standard", x: d.floorX ?? null, z: d.floorZ ?? null, rotation: d.floorRotation ?? null, ...facilityDimensions({ assetType: d.assetType!, facilitySpecs: d.facilitySpecs ?? null }) }))];
                return <section key={id} className="ops-panel p-4"><h2 className="mb-2 text-[15px] font-semibold tracking-[-0.01em] text-ops-text">Denah · {room.name ?? id}</h2><FloorPlacementPreview assets={assets} width={room.roomWidthM ?? 10} depth={room.roomDepthM ?? 8} floorPlanPath={room.floorPlanPath} /></section>;
            })}
            {view !== "3d" && (
                <DeviceDetailPanel device={selected} onClose={() => setSelected(null)} onSelectPeer={selectPeer} />
            )}

            {view === "3d" ? (
                <RackView3D
                    facilities={facilities.map((device) => ({ ...device, isMuted: !filteredFacilities.some((d) => d.id === device.id) }))}
                    racks={sceneRacks}
                    locationFilter={filters.location || null}
                    rooms={rooms}
                    canEditAppearance={canEditAppearance}
                    siteName={siteName}
                    selectedDeviceId={selected?.id ?? null}
                    autoFocusDeviceId={hasActiveFilters(filters) && filteredFacilities.length === 1 && filtered.flatMap((r) => r.devices.filter((d) => !d.isMuted)).length === 0 ? filteredFacilities[0].id : filteredFacilities.length === 0 ? singleMatchId(filtered, filters) : null}
                    onSelectDevice={setSelected}
                    onSelectPeer={selectPeer}
                    onWebglUnavailable={onWebglUnavailable}
                />
            ) : (
                <div className="overflow-x-auto">
                    <RackLayout
                        racks={filtered}
                        hasFilters={hasActiveFilters(filters)}
                        onResetFilters={() => setFilters(EMPTY_FILTERS)}
                        onSelectDevice={setSelected}
                    />
                </div>
            )}
        </div>
    );
}
