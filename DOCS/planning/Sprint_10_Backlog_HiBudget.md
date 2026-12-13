# Sprint 10 Backlog — HiBudget: Perbaikan Setelah Review

**Tanggal** : 2026-12-14 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` @ `be3b48f`
**Acuan** : PRD v1.0 rev. 11 (FR-44e, NFR-06) · SRS v1.0 rev. 12 (SRS-U09, SRS-U10, SRS-T06) · Mockup v1.0 rev. 2 · K-42, K-43
**Melanjutkan** : `Backlog_dan_Sprint_HiBudget_v1.0.md` (cara kerja dan Definition of Done tetap berlaku). `Backlog_Perbaikan_HiBudget.md` tetap berlaku terpisah

## Tujuan sprint
Pengguna dapat memeriksa kata sandi yang diketik, dan tidak ada lagi kode acuan dokumen di layar maupun berkas yang dibaca pengguna.

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-69 | Tampilkan/sembunyikan kata sandi | S | P1 | 1 |
| US-70 | Hapus cip kode acuan di kepala layar | S | P1 | 2 |
| US-71 | Hapus kode acuan di dalam teks layar (web) | M | P1 | 3 |
| US-72 | Hapus kode acuan pada pesan dari server dan berkas ekspor | M | P1 | 4 |

**Yang dimaksud kode acuan:** `FR-`, `NFR-`, `BR-`, `K-`, `RUL-`, `SRS-`, `US-`, `PB-`, `API-`, `ENT-`, `CALC-`, `Q-` diikuti nomor. Screenshot review memuat FR, BR, dan K, jadi cakupannya bukan hanya FR.

---

## US-69 — Tampilkan/sembunyikan kata sandi

**Sebagai** pengguna, **saya ingin** melihat atau menyembunyikan kata sandi yang saya ketik **agar** tidak salah ketik.

**Cakupan** (tiga isian)
- `apps/web/src/halaman/HalamanMasuk.tsx`: "Kata sandi".
- `apps/web/src/halaman/HalamanAktivasi.tsx`: "Kata sandi baru" dan isian pengulangannya. Layar ini dipakai untuk aktivasi akun dan setel ulang.

**Kriteria penerimaan**
1. Setiap isian punya tombol mata di sisi kanan; bawaannya tersembunyi.
2. Klik mengubah `type` antara `password` dan `text` tanpa mengubah nilai yang sudah diketik.
3. Tiap isian diatur sendiri-sendiri.
4. Tombol bertipe `button` (tidak mengirim borang), dapat dipakai dengan papan ketik, dan berlabel "Tampilkan kata sandi" / "Sembunyikan kata sandi".
5. `autoComplete`, `required`, dan validasi minimal panjang tetap seperti sekarang.
6. Setelah halaman dimuat ulang, isian kembali tersembunyi.

**Catatan teknis:** buat satu komponen bersama (mis. `IsianKataSandi` di `komponen/BidangIsian.tsx`) yang tetap bekerja di dalam `Bidang`.

**Uji:** tambahkan di `masuk.test.tsx` dan `aktivasi.test.tsx` (kriteria 1–4, untuk aktivasi dan setel ulang).

---

## US-70 — Hapus cip kode acuan di kepala layar

**Kriteria penerimaan**
1. Tidak ada cip kode di bawah judul pada layar mana pun.
2. Judul, keterangan, dan tombol aksi tetap; jarak di bawah kepala layar tetap rapi.

**Cakupan**
- `halaman/KepalaLayar.tsx`: hapus prop `kode` beserta rendernya.
- 13 layar pemakainya: Dasbor, Anggaran Tahunan, Anggaran Kas, Aturan Kas, Persetujuan, Anggaran vs Realisasi, Pendapatan, Laporan Kas Mingguan, Proyek, Aset CAPEX, Akun, Tahun Anggaran, Sinkronisasi.
- 2 layar yang membuat cip sendiri: `HalamanPengguna.tsx` dan `HalamanAudit.tsx`.

---

## US-71 — Hapus kode acuan di dalam teks layar (web)

**Kriteria penerimaan**
1. Tidak ada kode acuan pada keterangan, catatan, kaki tabel, petunjuk isian, label dialog, `title`/tooltip, dan toast.
2. Hanya kodenya yang dibuang; kalimat penjelas tetap utuh, tanpa sisa kurung kosong, koma ganda, atau spasi sebelum titik.
   - Contoh: "Ambang serapan (K-23): …" menjadi "Ambang serapan: …".
   - Contoh: "Alasan penolakan (wajib — BR-07)" menjadi "Alasan penolakan (wajib)".
3. Komentar kode dan nama uji **tidak** diubah; ketertelusuran di kode tetap diperlukan (`AGENTS.md` butir 4).

**Berkas yang diketahui terdampak** (di `apps/web/src/`)
- `halaman/`: AturanKas, AnggaranVsRealisasi, Pendapatan, Pengguna (termasuk teks hak peran Direktur), Akun, Persetujuan, TahunAnggaran, AsetCapex, LaporanKasMingguan, Sinkronisasi, Proyek, AnggaranKas, AnggaranTahunan.
- Subkomponen: `anggaran-kas/TombolTransisiKas`, `anggaran-kas/ModalBarisKasBulanan`, `anggaran-tahunan/{TabBiaya, TabCapex, TabLabaRugi, TabPendapatan, TabKasTahunan, TombolTransisi}`, `dasbor/{BagianKasStatus, BagianPendapatan}`, `sinkronisasi/{KartuPemetaanProduk, ModalImporCsv}`.

Daftar ini hasil pencarian teks; pastikan dengan pencarian ulang.

**Uji**
- Perbarui uji yang mencocokkan teks berkode (mis. `anggaran-tahunan.test.tsx`, `kotak-persetujuan.test.tsx`).
- Tambahkan satu uji penjaga yang gagal bila string atau teks JSX di `apps/web/src` (di luar komentar dan berkas uji) memuat pola kode acuan.

---

## US-72 — Hapus kode acuan pada pesan server dan berkas ekspor

Sebagian teks berkode di layar berasal dari server, jadi US-71 saja tidak cukup.

**Kriteria penerimaan**
1. Alasan realisasi kosong (Dasbor, Anggaran vs Realisasi, Pendapatan, Laporan Kas Mingguan, Sinkronisasi) tidak memuat kode.
2. Catatan kaki ekspor PDF/Excel tidak memuat kode.
3. Pesan galat dan validasi yang sampai ke pengguna tidak memuat kode.
4. Ringkasan Log Audit yang **baru** tidak memuat kode. Catatan lama tidak diubah.
5. Kode galat internal `ERR-01`…`ERR-06` di badan respons API tetap ada.

**Berkas yang diketahui terdampak**
- `packages/shared/src/realisasi.ts`
- `apps/api/src/`: `anggaran-kas/ekspor.ts`, `anggaran-kas/baris.service.ts`, `anggaran-tahunan/penyesuaian.ts`, `anggaran-tahunan/transisi.service.ts`, `baris-anggaran/baris-anggaran.service.ts`, `sinkronisasi/sinkronisasi.service.ts`, `laporan/kas-mingguan.service.ts`, `laporan/ekspor/susun.ts`, `impor/validasi.ts`, `auth/penyedia-akun-lokal.ts`, `auth/kata-sandi.ts`

Log server dan pesan konfigurasi untuk pengelola sistem (mis. `JWT_SECRET`, SMTP) boleh tetap.

**Uji:** perbarui uji yang mengharapkan kode, antara lain `realisasi.test.ts` (shared) dan e2e `dasbor`, `laporan-avr`, `laporan-kas-mingguan`, `laporan-pendapatan`, `realisasi-gerbang`, `realisasi-salinan`, `kas-mingguan-setelah-disetujui`.

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Satu cerita = satu PR; cabang `feat/US-xx-<ringkas>`; commit `US-xx: <perubahan>`.
- `CHANGELOG.md` diperbarui.
- Setiap layar di menu diperiksa untuk tiap tab dan dialog, dengan data terisi maupun kosong.

## Di luar cakupan
- Perubahan alur masuk, aturan kata sandi, dan basis data (tanpa migrasi).
- Lencana "Jurnal: tidak tersedia" dan peringatan "Belum ada tahun anggaran" pada screenshot (keadaan data, bukan bagian review ini).

## Acuan tampilan
Mockup v1.0 rev. 2: pilih **Layar → Masuk / Aktivasi akun / Setel ulang kata sandi** pada panel Demo untuk melihat tombol kata sandi. Kode acuan masih ada di sumber mockup untuk penelusuran, tetapi tidak ditampilkan.
