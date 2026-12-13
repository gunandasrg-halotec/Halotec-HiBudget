# Handover penutupan Sprint 3 → Sprint 4 — HiBudget

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code (Sprint 3)
**Untuk:** sesi yang menjalankan Sprint 4 (US-28 … US-34, US-61, US-62 — alur persetujuan)
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` (peta kode, aturan, jebakan — tetap
berlaku) dan `2026-12-12_handover-sprint-2-ke-sprint-3.md`.

---

## 1. Keadaan `main`

**Sprint 3 selesai dan seluruhnya ada di `main`.** Satu cerita satu PR, digabung dengan merge
commit setelah CI hijau.

| PR | Cerita | Isi utama |
| :-- | :-- | :-- |
| #25 | — | Perbandingan visual layar Sprint 2: angka dalam **juta rupiah satu desimal** (SRS-U07), cip kode, susunan Aturan Waktu Kas |
| #26 | US-21 | Tab HPP / Beban Operasional / Lain-lain; API-12 mengirim `induk` (akun induk `IS (Rp)`) |
| #27 | US-24 | "+ Tambah baris akun" dari COA yang belum dianggarkan |
| #28 | US-22 | Tab CAPEX; **`PATCH /annual/:year/capex`** (baru, belum bernomor di SRS); modal tambah aset bersama (`ModalTambahAset`) |
| #29 | US-23 | Tab Laba Rugi; **API-15** `GET /annual/:year/income-statement`, RUL-01…03 di `laba-rugi/hitung.ts` |
| #30 | US-27 | Penyesuaian setelah Berlaku ditandai di audit; diajukan/ditutup 409 untuk **semua** titik akhir nilai (termasuk pindah kategori proyek) |
| #31 | US-25 | **API-16** `POST /annual/:year/copy-from` (anggaran/realisasi tahun lalu), tombol + modal |
| #32 | US-26 | Mode presentasi Anggaran Tahunan (layar penuh, pemindah tab, Esc) |

Urutan dikerjakan **21 → 24 → 22 → 23 → 27 → 25 → 26** (P1 dulu, P2 terakhir).

Angka di `main`: 279 uji satuan (64 shared + 86 API + 129 web), **195 uji e2e** (19 berkas).
Seluruhnya hijau.

## 2. Peragaan akhir Sprint 3 (backlog)

"Menyusun anggaran 2027 penuh, Laba Rugi otomatis, mode presentasi": tujuh tab kecuali Kas
Tahunan (US-35, Sprint 5) sudah hidup; Laba Rugi dihitung dari baris anggaran; mode presentasi
dapat dibuka dari kepala halaman. Diuji e2e (`laba-rugi`, `capex`, `salin-anggaran`,
`penyesuaian-berlaku`) dan dibandingkan visual dengan mockup (Laba Rugi, CAPEX, presentasi).

## 3. Pertanyaan PO yang terbuka (pekerjaan tidak diblokir)

Baru di Sprint 3 — `issues/2026-12-13_pertanyaan-po-sprint-3.md`:

1. Salin dari realisasi: pendapatan masuk kategori **Berkontrak** (realisasi Jurnal tidak berkategori).
2. Label tombol "Salin dari tahun lalu" + pilihan sumber (mockup hanya "realisasi"; FR-12 minta dua).
3. Salinan menimpa seluruh baris laba rugi; CAPEX dan nilai proyek tidak disalin.
4. Pindah kategori proyek ikut terkunci saat dokumen diajukan/ditutup.
5. Akhiran audit "— penyesuaian setelah Berlaku (K-24)".
6. Sel CAPEX hanya AMF/Super User; `PATCH /annual/:year/capex` perlu nomor API di SRS.

Dari Sprint 2 masih terbuka: hak tahun anggaran, tambah proyek butuh akun, pilihan waktu kas,
ubah/hapus item aset, isian nilai proyek, serta butir 5–7 perbandingan visual Sprint 2.

## 4. Peta kode baru (Sprint 3)

- **shared** `uang.ts`: `formatJutaRp`, `isianJuta`, `rupiahDariJuta` (BigInt, tanpa galat
  pembulatan). Semua layar anggaran memakai juta satu desimal.
- **API**
  - `baris-anggaran/`: `kodeIndukAkun` (5-31100 → 5-30000; 8/9 → X-00000), `salin.service.ts`
    (API-16).
  - `laba-rugi/`: `hitung.ts` (fungsi murni + uji satuan), `laba-rugi.service.ts` (API-15).
  - `capex/`: `NilaiCapexController` (`PATCH /annual/:year/capex`).
  - `anggaran-tahunan/penyesuaian.ts`: `tandaBerlaku(status)` dan
    `pastikanDapatDisunting(dok, year)` — pakai di setiap titik akhir baru yang menulis nilai
    di luar `@ButuhKeadaan`.
- **Web** (`halaman/anggaran-tahunan/`): `TabBiaya`, `TabCapex`, `TabLabaRugi`, `TombolSalin`;
  `ModalTambahAset` di `halaman/`. `ISI_TAB` kini memetakan `lr/pend/hpp/opex/lain/capex`;
  hanya `kasy` masih placeholder (US-35). Tab menerima `pindahTab`.
  `useModePresentasi()` di `HalamanAnggaranTahunan.tsx`; CSS `.mode-presentasi` dan kelas
  `baris-aksi` (disembunyikan saat presentasi) di `index.css`.
- **Uji**: `uji-bantu.tsx` menirukan `ambilLabaRugi` (laba rugi kosong) karena tab Laba Rugi
  tampil lebih dulu; `labaRugiKosong()` tersedia untuk uji lain.

## 5. Catatan untuk Sprint 4 (persetujuan)

- Tombol **Ajukan / Setujui / Tutup / Buka kembali** belum ada di kepala Anggaran Tahunan;
  `dok.hak` (`ajukan`, `setujui`, `tutup`, `bukaKembali`) sudah dihitung di API (`ringkas`).
  Taruh di `aksi` KepalaLayar setelah "Salin dari tahun lalu", seperti mockup.
- Penguncian nilai sudah lengkap: `@ButuhKeadaan({dokumen:'anggaran_tahunan'})` pada baris,
  tambah akun, salin, CAPEX; `pastikanDapatDisunting` pada nilai/kategori proyek. Uji e2e
  `penyesuaian-berlaku` memeriksa semua titik akhir × {diajukan, ditutup} — perluas bila ada
  titik akhir penyuntingan baru.
- **Revisi versi** (versi 2 draf di samping versi 1 berlaku): semua layanan memakai "versi
  berlaku, selain itu terbaru" (`AnggaranTahunanService.dokumen`, `dokumenTahun`, pencari di
  `penjaga-keadaan-dokumen.ts`). Saat revisi masuk, ketiganya harus diarahkan ke versi draf
  untuk penyuntingan — ubah bersamaan.
- Laba Rugi dan salinan membaca dokumen yang sama; tidak perlu diubah untuk persetujuan.
- Indeks SQL mentah yang tidak ada di `schema.prisma` (lihat handover Sprint 2) masih berlaku.

## 6. Catatan lingkungan

Sama dengan handover sebelumnya: jalankan `dockerd` di latar bila `docker ps` gagal; Prisma
butuh `.env` akar dimuat (`set -a && . ../../.env && set +a` dari `apps/api`). CI menjalankan
e2e dengan Testcontainers dan butuh ±8 menit per PR.
