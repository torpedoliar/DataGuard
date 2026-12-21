"use client";

import { deleteRack } from "@/actions/rack-management";
import ActionButton from "@/components/ui/action-button";
import DataToolbar from "@/components/ui/data-toolbar";
import {
  DataTable,
  DataTableBody,
  DataTableEmpty,
  DataTableFrame,
  DataTableHead,
} from "@/components/ui/data-table";
import StatusBadge from "@/components/ui/status-badge";
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Search, Server, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

type Rack = {
  id: number;
  name: string;
  zone: string | null;
  totalU: number | null;
  locationId: number | null;
  locationName: string | null;
  deviceCount?: number;
  isAuditable?: boolean | null;
};

interface RackTableProps {
  racks: Rack[];
  onEdit: (rack: Rack) => void;
  onDeleteSuccess?: () => void;
}

type SortKey = "name" | "zone" | "locationName";
type SortDir = "asc" | "desc";

export default function RackTable({ racks, onEdit, onDeleteSuccess }: RackTableProps) {
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [auditFilter, setAuditFilter] = useState<"all" | "audited" | "skipped">("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const router = useRouter();

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown aria-hidden="true" className="size-3.5 text-ops-muted" />;
    return sortDir === "asc"
      ? <ArrowUp aria-hidden="true" className="size-3.5 text-ops-accent" />
      : <ArrowDown aria-hidden="true" className="size-3.5 text-ops-accent" />;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = racks.filter((rack) => {
      const matchSearch = !q ||
        rack.name.toLowerCase().includes(q) ||
        (rack.zone || "").toLowerCase().includes(q) ||
        (rack.locationName || "").toLowerCase().includes(q);
      const matchAudit = auditFilter === "all" ||
        (auditFilter === "audited" && Boolean(rack.isAuditable)) ||
        (auditFilter === "skipped" && !rack.isAuditable);
      return matchSearch && matchAudit;
    });
    return [...list].sort((a, b) => {
      const cmp = (a[sortKey] || "").localeCompare(b[sortKey] || "");
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [racks, search, auditFilter, sortKey, sortDir]);

  const hasFilters = Boolean(search.trim()) || auditFilter !== "all";

  const handleDelete = (id: number, name: string) => {
    if (confirm(`Are you sure you want to delete rack "${name}"?`)) {
      setDeletingId(id);
      startTransition(async () => {
        await deleteRack(id);
        setDeletingId(null);
        router.refresh();
        onDeleteSuccess?.();
      });
    }
  };

  return (
    <div className="space-y-3">
      <DataToolbar>
        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ops-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search racks, zones, or locations..."
                aria-label="Search racks"
                className="ops-input h-8 w-full pl-8 pr-8 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-ops-muted hover:text-ops-text"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value as "all" | "audited" | "skipped")}
              aria-label="Filter audit scope"
              className="ops-input h-8 px-2.5 text-xs"
            >
              <option value="all">All Audit Scopes</option>
              <option value="audited">On Audit</option>
              <option value="skipped">Skipped</option>
            </select>
            {hasFilters && (
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                icon={<X aria-hidden="true" className="size-3.5" />}
                onClick={() => { setSearch(""); setAuditFilter("all"); }}
              >
                Reset
              </ActionButton>
            )}
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-ops-muted">
            {filtered.length} of {racks.length} racks
          </span>
        </div>
      </DataToolbar>

      <DataTableFrame>
        <DataTable>
          <DataTableHead>
            <tr>
              <th className="px-4 text-left">
                <button type="button" onClick={() => handleSort("name")} className="inline-flex items-center gap-1.5 transition-colors hover:text-ops-text">
                  Rack Name {renderSortIcon("name")}
                </button>
              </th>
              <th className="px-4 text-left">
                <button type="button" onClick={() => handleSort("zone")} className="inline-flex items-center gap-1.5 transition-colors hover:text-ops-text">
                  Zone {renderSortIcon("zone")}
                </button>
              </th>
              <th className="px-4 text-left">Capacity</th>
              <th className="px-4 text-left">
                <button type="button" onClick={() => handleSort("locationName")} className="inline-flex items-center gap-1.5 transition-colors hover:text-ops-text">
                  Location {renderSortIcon("locationName")}
                </button>
              </th>
              <th className="px-4 text-left">Audit</th>
              <th className="px-4 text-right">Actions</th>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {filtered.length === 0 ? (
              <DataTableEmpty
                colSpan={6}
                title={hasFilters ? "No racks match your filters" : "No racks defined"}
                description={hasFilters ? "Adjust your search or reset filters." : "Use Add Rack to start placing devices."}
              />
            ) : (
              filtered.map((rack) => (
              <tr key={rack.id} className="transition-colors">
                <td className="whitespace-nowrap px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-md bg-ops-accent/12 text-ops-accent">
                      <Server className="size-4" />
                    </div>
                    <span className="text-sm font-semibold text-ops-text">{rack.name}</span>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-[13px] text-ops-muted">{rack.zone || "-"}</td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <StatusBadge tone="info"><span className="tabular-nums">{rack.totalU || 42}U</span></StatusBadge>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-[13px] text-ops-muted">{rack.locationName || "-"}</td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  {rack.isAuditable ? (
                    <StatusBadge tone="success">On Audit</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Skipped</StatusBadge>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <ActionButton type="button" variant="ghost" size="icon" onClick={() => onEdit(rack)} title="Edit rack">
                      <Edit className="size-4 text-ops-info" />
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="danger"
                      size="icon"
                      onClick={() => handleDelete(rack.id, rack.name)}
                      disabled={isPending && deletingId === rack.id}
                      title="Delete rack"
                    >
                      <Trash2 className="size-4" />
                    </ActionButton>
                  </div>
                </td>
              </tr>
              ))
            )}
          </DataTableBody>
        </DataTable>
      </DataTableFrame>
    </div>
  );
}
