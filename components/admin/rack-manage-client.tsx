"use client";

import { getRacks } from "@/actions/rack-management";
import AddRackForm from "@/components/admin/add-rack-form";
import RackTable from "@/components/admin/rack-table";
import EditRackForm from "@/components/admin/edit-rack-form";
import ActionButton from "@/components/ui/action-button";
import { Modal } from "@/components/ui/modal";
import PageHeader from "@/components/ui/page-header";
import { Plus, Server, LayoutGrid, Shapes } from "lucide-react";
import { useState, useEffect } from "react";

type Rack = {
    id: number;
    name: string;
    zone: string | null;
    totalU: number | null;
    locationId: number | null;
    locationName: string | null;
    isAuditable?: boolean | null;
    floorRow?: string | null;
    floorSlot?: number | null;
    facing?: string | null;
};

type Location = {
    id: number;
    name: string;
};

export default function RackManageClient() {
    const [racks, setRacks] = useState<Rack[]>([]);
    const [locations, setLocations] = useState<Location[]>([]);
    const [editingRack, setEditingRack] = useState<Rack | null>(null);
    const [addingRack, setAddingRack] = useState(false);

    useEffect(() => {
        getRacks().then(setRacks);
        import("@/actions/locations").then(m => m.getLocations().then(setLocations));
    }, []);

    const zones = new Set(racks.map(r => r.zone).filter(Boolean)).size;
    const totalU = racks.reduce((sum, r) => sum + (r.totalU || 42), 0);

    return (
        <div className="mx-auto flex w-full max-w-[1920px] animate-enter flex-col gap-3.5 px-4 py-4 lg:px-6">
            <PageHeader
                eyebrow="Infrastructure / Racks"
                title="Rack management"
                description="Define capacity, room placement, and audit scope per rack."
                actions={
                    <>
                        <span className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs text-ops-muted">
                            <Server aria-hidden="true" className="size-3.5 text-ops-subtle" />
                            <span className="font-mono font-semibold tabular-nums text-ops-text">{racks.length}</span>
                            <span>racks</span>
                        </span>
                        <span className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs text-ops-muted">
                            <LayoutGrid aria-hidden="true" className="size-3.5 text-ops-subtle" />
                            <span className="font-mono font-semibold tabular-nums text-ops-text">{totalU}U</span>
                        </span>
                        <span className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs text-ops-muted">
                            <Shapes aria-hidden="true" className="size-3.5 text-ops-subtle" />
                            <span className="font-mono font-semibold tabular-nums text-ops-text">{zones}</span>
                            <span>zones</span>
                        </span>
                        <ActionButton type="button" size="sm" icon={<Plus aria-hidden="true" className="size-3.5" />} onClick={() => setAddingRack(true)}>
                            Add Rack
                        </ActionButton>
                    </>
                }
            />

            <RackTable
                racks={racks}
                onEdit={setEditingRack}
                onDeleteSuccess={() => getRacks().then(setRacks)}
            />

            <Modal
                open={addingRack}
                onClose={() => setAddingRack(false)}
                title="Add new rack"
                panelClassName="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-ops-border bg-ops-surface shadow-[var(--shadow-overlay)]"
            >
                <AddRackForm
                    inModal
                    locations={locations}
                    onSuccess={() => {
                        setAddingRack(false);
                        getRacks().then(setRacks);
                    }}
                />
            </Modal>

            {editingRack && (
                <EditRackForm
                    rack={editingRack}
                    locations={locations}
                    onClose={() => {
                        setEditingRack(null);
                        getRacks().then(setRacks);
                    }}
                />
            )}
        </div>
    );
}
