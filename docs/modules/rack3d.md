# Rack 3D Visualization

## Fungsi
Merender visualisasi 3D interaktif untuk ruang data center, kabinet rack, perangkat, aset fasilitas (UPS/PAC), faceplate/hologram, kabel, pencahayaan, navigasi keyboard/kamera, dan panel tampilan berbasis Three.js / React Three Fiber.

## File Inti
- `components/rack3d/rack-view-3d.tsx` — entry wrapper client; me-load `components/rack3d/rack-scene.tsx` lewat `next/dynamic(..., { ssr: false })` dan menangani callback `onWebglUnavailable`.
- `components/rack3d/rack-scene.tsx` — scene utama R3F/Three.js, pencahayaan, postprocessing, dan integrasi objek ruang/rack.
- `components/rack3d/rack-cabinet.tsx`, `components/rack3d/rack-device.tsx`, `components/rack3d/device-model.tsx`, `components/rack3d/facility-model.tsx`, `components/rack3d/ups-model.tsx`, `components/rack3d/pac-model.tsx`, `components/rack3d/room.tsx` — geometri 3D.
- `components/rack3d/device-hologram.tsx`, `components/rack3d/facility-hologram.tsx`, `components/rack3d/device-card-panel.tsx`, `components/rack3d/peer-rack-card.tsx`, `components/rack3d/peer-rack-mini.tsx`, `components/rack3d/cables.tsx`, `components/rack3d/cable-route.ts` — overlay/hologram, kartu peer, dan routing kabel.
- `components/rack3d/layout.ts`, `components/rack3d/constants.ts`, `components/rack3d/materials.ts`, `components/rack3d/textures.ts`, `components/rack3d/quality.ts`, `components/rack3d/room-camera.ts`, `components/rack3d/keyboard-navigation.ts`, `components/rack3d/appearance-panel.tsx`, `components/rack3d/screenshot.ts` — perhitungan layout, kualitas render, kamera, kontrol, dan capture.
- `app/[locale]/dev/rack3d/page.tsx` — sandbox pengembangan 3D.

## Inspeksi dan performa
- Pilih rack untuk membuka **Rear view**. Kamera dan lampu mengikuti rotasi rack. **Front view** mengembalikan inspeksi depan. **X-Ray** membuka penutup rack yang difokuskan atau seluruh ruangan jika belum ada fokus.
- `hardware-profile.ts` mengenali keluarga produk dari nama perangkat (misalnya Nutanix G5/G8, x930, RS818, WatchGuard, Dahua, QNAP, Oracle ZFS) sebelum memakai merek dan kategori. Beberapa nama dan merek inventaris bisa berbeda. Profil hanya memengaruhi tampilan. Jumlah U dan port terdokumentasi tetap diutamakan. Warna, bay, port generik, PDU dan PSU bersifat ilustratif.
- `textures.ts` menyimpan tekstur panel berdasarkan keluarga produk. Pencahayaan memakai pantulan plafon, peta cahaya lantai, dan bayangan kontak. Hindari kunci cache berdasarkan nama perangkat bebas.
- `rackDetail` memilih detail per kabinet berdasarkan jarak, preset, dan kepadatan. Gunakan Model preview di fixture development untuk membandingkan tampilan keluarga perangkat.
- `cables.tsx` memakai dua bentuk kabel yang diinterpolasi GPU ketika perangkat bergeser. Jalur di `cable-route.ts` mengikuti rotasi kabinet dan pengarah samping.
- Auto mengukur FPS saat kamera bergerak dan menyesuaikan resolusi. Di atas 80 perangkat, Auto membatasi kualitas ke Medium atau lebih rendah. Semua preset menggabungkan perangkat biasa yang jauh dengan instancing. Fokus, perangkat kritis, dan indikator insiden tetap dirender terpisah.
- Untuk memeriksa performa, buka `/en/dev/rack3d` di server development, pilih Auto dan Dense fixture (8 rack × 30 perangkat). Coba X-Ray, pilih perangkat, lalu ganti sisi kamera. Periksa juga transisi kembali ke Small fixture.

## Relasi
- Memanggil: `inventory-facility` (`actions/rack-layout.ts`, `actions/room-layout.ts`, `actions/room-appearance.ts`, `actions/device-drawer.ts`, `lib/room-layout.ts`, `lib/rack-*.ts`, `lib/faceplate.ts`), `core-auth-platform`, `audit-checklist` (1 impor lintas modul; belum dipastikan detailnya).
- Dipanggil oleh: `inventory-facility` (halaman `app/[locale]/(dashboard)/admin/rack/page.tsx` via komponen rack shell) dan `core-auth-platform` (1 impor).
- Kontrak bersama: menerima struktur `RackData`, daftar fasilitas, filter lokasi, dan `RoomSettings` dari `actions/rack-layout.ts`. Tidak memiliki tabel DB sendiri.

## Perintah Tes
- `npx vitest run components/rack3d`

## Jebakan
- `rack-scene.tsx` wajib dimuat dengan `dynamic(..., { ssr: false })` di `components/rack3d/rack-view-3d.tsx` karena bergantung pada WebGL/browser API; jangan impor langsung dari Server Component.
- `app/[locale]/dev/rack3d/page.tsx` tidak ada di `protectedRoutes` `middleware.ts` (belum dipastikan apakah sengaja terbuka untuk dev/fixture).
- Banyak test unit colocated di `components/rack3d/` (logika pure TS seperti `cable-route.ts`, `layout.ts`, `keyboard-navigation.ts`, `hologram-offset.ts`, `pointer-ndc.ts`, `port-face.ts`); environment Vitest adalah `node`, bukan DOM/WebGL.
- Fitur backlog 3D tercatat di `docs/rack3d-backlog.md` (jangan dianggap sudah terimplementasi tanpa cek kode).
