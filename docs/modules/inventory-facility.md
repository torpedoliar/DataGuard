# Inventory, Facility, Rack 2D & Network Ports

## Fungsi
Mengelola master data DC (brand, kategori, lokasi/ruang, grup perangkat, PIC, perangkat, aset fasilitas & konversi), layout rack 2D + drag-and-drop posisi U, tampilan/layout ruang, VLAN, dan port jaringan beserta impor Excel.

## File Inti
- `actions/master-data.ts` — CRUD kategori dan perangkat (`getCategories`, `getDevices`, `addDevice`, `updateDevice`, plus tipe info ketergantungan hapus perangkat).
- `actions/brands.ts`, `actions/locations.ts`, `actions/device-groups.ts` — CRUD brand, lokasi/ruang, grup perangkat & PIC.
- `actions/device-profile.ts`, `actions/device-drawer.ts`, `actions/facility-assets.ts` — profil/drawer detail perangkat dan `convertFacilityDevice`.
- `actions/rack-management.ts`, `actions/rack-layout.ts`, `actions/room-layout.ts`, `actions/room-appearance.ts` — CRUD rack (`reorderRacks`, `toggleRackAudit`), layout rack/site/fasilitas/profil, dan pengaturan tampilan ruang.
- `actions/network.ts` — CRUD VLAN, port perangkat (`bulkAddPorts`), template dan impor port (`importPortsFromFile`).
- `app/api/admin/rack/update-position/route.ts` — `POST` drag-and-drop posisi U perangkat (guard `requireActiveSiteAdminAction`).
- `lib/rack-validation.ts`, `lib/rack-filter.ts`, `lib/rack-order.ts`, `lib/rack-signals.ts`, `lib/room-layout.ts`, `lib/room-layout-data.ts`, `lib/room-appearance.ts`, `lib/faceplate.ts`, `lib/facility-asset.ts`, `lib/facility-conversion.ts`, `lib/facility-form.ts`, `lib/network-port-import.ts`, `lib/network-port-naming.ts`.
- Route & UI: `app/[locale]/(dashboard)/admin/brands/page.tsx`, `app/[locale]/(dashboard)/admin/categories/page.tsx`, `app/[locale]/(dashboard)/admin/locations/page.tsx`, `app/[locale]/(dashboard)/admin/device-groups/page.tsx`, `app/[locale]/(dashboard)/admin/devices/[id]/network/page.tsx`, `app/[locale]/(dashboard)/admin/rack/page.tsx`, `app/[locale]/(dashboard)/admin/rack-manage/page.tsx`, `app/[locale]/(dashboard)/admin/network/vlans/page.tsx`, `app/[locale]/dev/device-profile/page.tsx`, serta form/tabel terkait di `components/admin/`.

## Relasi
- Memanggil: `core-auth-platform` (`db`, `lib/action-auth.ts`, `lib/audit.ts`, `lib/upload.ts`), `rack3d` (mode 3D di halaman rack), `audit-checklist` (cek riwayat/ketergantungan perangkat).
- Dipanggil oleh: `rack3d` (konsumen utama data layout rack/ruang/faceplate), `audit-checklist`, `ncm-network-docs` (sinkronisasi port/perangkat), `siem` (enrichment aset dari `devices`), `compliance-threat-intel`.
- Tabel bersama: `categories`, `locations`, `racks`, `brands`, `device_groups`, `devices`, `device_pics`, `vlans`, `network_ports`.
- Kontrak API: `POST /api/admin/rack/update-position` memeriksa `devices.siteId`, `racks.siteId` (case-insensitive `lower(racks.name)`), kapasitas U (`rackPlacementExceedsCapacity`), dan tabrakan slot (`checkRackCollision`).

## Perintah Tes
- `npx vitest run actions/master-data.test.ts actions/locations.test.ts actions/device-groups.test.ts actions/device-profile.test.ts actions/device-drawer.test.ts actions/facility-assets.test.ts actions/rack-management.test.ts actions/rack-reorder.test.ts actions/room-layout.test.ts actions/room-appearance.test.ts actions/network.test.ts actions/network.import.test.ts actions/network-slot-bounds.test.ts app/api/admin/rack/update-position/route.test.ts lib/rack-validation.test.ts lib/rack-order.test.ts lib/rack-filter.test.ts lib/rack-signals.test.ts lib/room-layout.test.ts lib/room-appearance.test.ts lib/faceplate.test.ts lib/facility-asset.test.ts lib/facility-form.test.ts lib/network-port-import.test.ts lib/network-port-naming.test.ts`

## Jebakan
- Perubahan posisi rack di `app/api/admin/rack/update-position/route.ts` memerlukan header CSRF valid (tidak termasuk `csrfExemptPrefixes` di `middleware.ts`).
- `racks.name` dicocokkan case-insensitive terhadap `rackName` di API update-position; hindari mengasumsikan sensitivitas huruf besar/kecil.
- `app/[locale]/dev/device-profile/page.tsx` adalah halaman dev/fixture; aksesnya tidak tercantum di `protectedRoutes` `middleware.ts` (belum dipastikan apakah sengaja terbuka).
- `xlsx` dipasang dari file lokal `vendor/xlsx-0.20.3.tgz` (lihat `package.json`), jangan ganti ke versi npm sembarangan tanpa cek impor port/ekspor Excel.
