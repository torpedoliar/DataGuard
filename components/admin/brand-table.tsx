"use client";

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
import { Modal } from "@/components/ui/modal";
import PageHeader from "@/components/ui/page-header";
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Plus, Search, Tag, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import AddBrandForm from "./add-brand-form";
import DeleteBrandModal from "./delete-brand-modal";
import EditBrandForm from "./edit-brand-form";

type Brand = {
  id: number;
  name: string;
  logoPath: string | null;
  createdAt: Date | null;
};

type SortKey = "name" | "createdAt";
type SortDir = "asc" | "desc";

const fieldClass = "ops-input h-8 px-2.5 text-xs";

export default function BrandTable({ brands, showHeader = false }: { brands: Brand[]; showHeader?: boolean }) {
  const [, startTransition] = useTransition();
  const [addingBrand, setAddingBrand] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [deletingBrand, setDeletingBrand] = useState<Brand | null>(null);
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleDeleteSuccess = () => {
    setDeletingBrand(null);
    startTransition(() => { router.refresh(); });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const renderSortIcon = (column: SortKey) => {
    if (sortKey !== column) return <ArrowUpDown aria-hidden="true" className="size-3.5 text-ops-muted" />;
    return sortDir === "asc"
      ? <ArrowUp aria-hidden="true" className="size-3.5 text-ops-accent" />
      : <ArrowDown aria-hidden="true" className="size-3.5 text-ops-accent" />;
  };

  const filtered = useMemo(() => {
    let data = brands;
    if (search.trim()) {
      const query = search.toLowerCase();
      data = data.filter((brand) => brand.name.toLowerCase().includes(query));
    }
    data = [...data].sort((a, b) => {
      const compare = sortKey === "name"
        ? a.name.localeCompare(b.name)
        : (a.createdAt?.getTime() || 0) - (b.createdAt?.getTime() || 0);
      return sortDir === "asc" ? compare : -compare;
    });
    return data;
  }, [brands, search, sortKey, sortDir]);

  return (
    <div className="space-y-3.5">
      {showHeader && (
        <PageHeader
          eyebrow="Records / Brands"
          title="Brand management"
          description="Manage hardware brands and their logos."
          actions={
            <>
              <span className="inline-flex h-8 items-center gap-1.5 rounded border border-ops-border bg-ops-surface px-2.5 text-xs text-ops-muted">
                <Tag aria-hidden="true" className="size-3.5 text-ops-subtle" />
                <span className="font-mono font-semibold tabular-nums text-ops-text">{brands.length}</span>
                <span>brands</span>
              </span>
              <ActionButton type="button" size="sm" icon={<Plus aria-hidden="true" className="size-3.5" />} onClick={() => setAddingBrand(true)}>
                Add Brand
              </ActionButton>
            </>
          }
        />
      )}
      <DataToolbar>
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ops-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search brands..."
              aria-label="Search brands"
              className={`${fieldClass} w-full pl-9 pr-8`}
            />
            {search && (
              <IconButton
                icon={<X aria-hidden="true" className="size-3.5" />}
                label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              />
            )}
          </div>
          <span className="text-xs font-medium tabular-nums text-ops-muted">{filtered.length} of {brands.length} brands</span>
        </div>
      </DataToolbar>

      <DataTableFrame>
        <DataTable>
          <DataTableHead>
            <tr>
              <th className="px-5 py-3 text-left">
                <button type="button" onClick={() => handleSort("name")} className="inline-flex items-center gap-1.5 transition-colors hover:text-ops-text">
                  Brand Name {renderSortIcon("name")}
                </button>
              </th>
              <th className="px-5 py-3 text-left">Logo</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {filtered.length === 0 ? (
              <DataTableEmpty colSpan={3} title={search ? "No brands match your search" : "No brands defined yet"} description="Use Add Brand to register a hardware vendor." />
            ) : (
              filtered.map((brand) => (
                <tr key={brand.id}>
                  <td className="whitespace-nowrap px-5 py-3 font-semibold text-ops-text">{brand.name}</td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {brand.logoPath ? (
                      <span className="ops-logo-chip h-7 w-20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={brand.logoPath} alt={brand.name} className="max-h-5 max-w-[68px] object-contain" />
                      </span>
                    ) : (
                      <span className="text-xs italic text-ops-muted">No logo</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <ActionButton type="button" variant="ghost" size="icon" onClick={() => setEditingBrand(brand)} aria-label="Edit" title="Edit">
                        <Edit aria-hidden="true" className="size-4 text-ops-info" />
                      </ActionButton>
                      <ActionButton type="button" variant="danger" size="icon" onClick={() => setDeletingBrand(brand)} aria-label="Delete" title="Delete">
                        <Trash2 aria-hidden="true" className="size-4" />
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </DataTableBody>
        </DataTable>
      </DataTableFrame>

      {addingBrand && (
        <Modal
          open={addingBrand}
          onClose={() => setAddingBrand(false)}
          title="Create new brand"
          panelClassName="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-ops-border bg-ops-surface shadow-[var(--shadow-overlay)]"
        >
          <AddBrandForm inModal onSuccess={() => setAddingBrand(false)} />
        </Modal>
      )}
      {editingBrand && <EditBrandForm brand={editingBrand} onClose={() => setEditingBrand(null)} />}
      {deletingBrand && <DeleteBrandModal brandId={deletingBrand.id} brandName={deletingBrand.name} onClose={() => setDeletingBrand(null)} onSuccess={handleDeleteSuccess} />}
    </div>
  );
}
