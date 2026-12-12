# Handover penutupan Sprint 2 → Sprint 3 — HiBudget

**Tanggal:** 2026-12-12
**Dari:** sesi Claude Code (Sprint 2)
**Untuk:** sesi yang menjalankan Sprint 3 (US-21 … US-27)
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` (peta kode, aturan, jebakan — tetap
berlaku) dan `2026-12-12_handover-sprint-1-ke-sprint-2.md`.

---

## 1. Keadaan `main`

**Sprint 2 selesai dan seluruhnya ada di `main`.** Satu cerita satu PR, digabung dengan merge
commit setelah CI hijau.

| PR | Cerita | Isi utama |
| :-- | :-- | :-- |
| #15 | — | Handover Sprint 1 → Sprint 2 |
| #16 | US-13 | Tahun anggaran & saldo kas awal (`/fiscal-years`), tahun aktif di bilah atas |
| #17 | US-14 | Daftar Akun, lokasi akun (`PATCH /accounts/:id/location`); **menutup uji negatif cakupan US-10 lewat HTTP** |
| #18 | US-15 | Master proyek & kategori (ENT-07, ENT-08, `/projects`) |
| #19 | US-18 | Aturan waktu kas (ENT-11…13, `/cash-rules`, `/revenue-collection-rules`), aturan bawaan mockup di `seed:jurnal` |
| #20 | US-19 | Dokumen anggaran tahunan ENT-14, `GET /annual/:year`, kerangka layar tujuh tab |
| #21 | US-17 | Item aset CAPEX ENT-10/ENT-16, `/capex-items`, layar Item Aset CAPEX |
| #22 | US-20 | ENT-15 `annual_budget_line`, API-12…14, tab Pendapatan |
| #23 | US-16 | ENT-09 nilai proyek, pindah kategori memindahkan nilai, ringkasan kategori |

Urutan dikerjakan **18 → 19 → 17 → 20 → 16** (bukan urutan nomor) karena US-17 butuh dokumen
tahunan (ENT-16) dan US-16 butuh baris pendapatan (ENT-15) untuk memindahkan nilai.

Angka di `main`: 247 uji satuan (61 shared + 80 API + 106 web), **178 uji e2e** (16 berkas).
Seluruhnya hijau.

## 2. Peragaan akhir Sprint 2 (backlog)

"Membuat tahun 2027, mengisi tab Pendapatan, memindahkan proyek antarkategori" — ketiganya
diuji e2e: `tahun-anggaran`, `baris-anggaran`, `anggaran-proyek`.

## 3. Pertanyaan PO yang terbuka (pekerjaan tidak diblokir)

| Berkas | Inti |
| :-- | :-- |
| `issues/2026-12-12_hak-tahun-anggaran.md` | Hak kelola tahun dari mockup (GAF, Admin, Super User), tidak ada di SRS §6.2 |
| `issues/2026-12-12_tambah-proyek-butuh-akun.md` | Modal tambah proyek meminta akun pendapatan |
| `issues/2026-12-12_pilihan-waktu-kas.md` | Sebelas pilihan waktu kas mengikuti mockup, bukan RUL-04 |
| `issues/2026-12-12_item-aset-capex-ubah-hapus.md` | Tindakan Ubah/Hapus di luar mockup, kategori aset tetap, aturan hapus |
| `issues/2026-12-12_isian-nilai-anggaran-proyek.md` | Mockup tidak punya isian nilai proyek; `PATCH /projects/:id/budget` ditambahkan |

## 4. Peta kode baru (Sprint 2)

- **shared**: `tahun.ts`, `akun.ts`, `proyek.ts`, `waktu-kas.ts`, `anggaran-tahunan.ts`
  (`hakAnggaranTahunan`, `bolehSuntingBaris`, `penyusunUtama`), `capex.ts`.
- **API** (`apps/api/src`): `tahun-anggaran/`, `akun/` (`AkunTeranggarkan` kini terisi),
  `proyek/` (`nilai-proyek.ts`: `dokumenTahun`, `tambahNilaiPendapatan`), `aturan-kas/`,
  `anggaran-tahunan/`, `capex/`, `baris-anggaran/` (API-12…14, generik untuk semua tab).
- **Uji e2e**: `test/bantu-e2e.ts` (`siapkanLingkungan`, `masukSebagai(l, peran, cakupan)`,
  `minta(l, kuki)`). Tahun yang dibuat langsung lewat Prisma di uji **harus** diberi baris
  `anggaranTahunan` sendiri; lewat `POST /fiscal-years` dokumen v1 dibuat otomatis.
- **Web**: `halaman/HalamanAnggaranTahunan.tsx` memetakan tab ke isi lewat `ISI_TAB`
  (`pend` → `anggaran-tahunan/TabPendapatan.tsx`). Sel bulanan bersama di
  `anggaran-tahunan/sel.tsx` (`SelIsian`, `SelBulan`, `angka`, `jumlahkan`); kelas CSS
  `.lekat1/.lekat2/td.sel/tr.kunci` di `index.css`. `komponen/TombolTautan.tsx` untuk tindakan
  baris tabel.

## 5. Catatan untuk Sprint 3

- **US-21 (HPP/Beban/Lain)**: API-12/13/14 sudah menerima `tab=hpp|opex|lain` dan menegakkan
  cakupan staf per akun (`bolehSuntingBaris`). Yang kurang: tab web dengan kelompok yang dapat
  dibuka (pakai `baris.kelompok`) dan tombol "+ Tambah baris akun" (`tambahAkunAnggaran`).
- **US-22 (tab CAPEX)**: nilai per item × bulan ada di `capex_line`; belum ada titik akhir
  penyuntingan sel CAPEX. Hanya penyusun utama (mockup `capexTab`).
- **US-23 (Laba Rugi)**: susun dari `annual_budget_line` per bagian; CAPEX sebagai memo.
- **US-24**: API-14 sudah ada; `GET /accounts?unbudgeted=true` sudah benar terhadap dokumen
  tahun aktif.
- **Migrasi**: dua jenis indeks dibuat lewat SQL mentah dan tidak tercatat di
  `schema.prisma` — `annual_budget_satu_berlaku_per_tahun` (US-19) dan dua indeks unik parsial
  `annual_budget_line_unik_*` (US-20). Prisma 6 tidak mencoba menghapusnya (sudah diperiksa
  dengan `prisma migrate diff`), tetapi tetap periksa SQL hasil `migrate dev --create-only`.
- **Dokumen yang dipakai**: semua layanan memakai "versi berlaku, selain itu versi terbaru".
  Revisi (versi 2 draf di samping versi 1 berlaku) datang di Sprint 4; saat itu penyuntingan
  semestinya diarahkan ke versi draf.
- **Perbandingan visual** layar Sprint 2 dengan mockup belum dilakukan lewat tangkapan layar;
  layar dibangun mengikuti struktur `P.*` mockup dan diuji dengan Testing Library. Lakukan
  bersama layar Sprint 3.

## 6. Catatan lingkungan

Sama dengan handover sebelumnya: jalankan `dockerd` di latar bila `docker ps` gagal; Prisma
butuh `.env` akar dimuat (`set -a && . ../../.env && set +a` dari `apps/api`).
