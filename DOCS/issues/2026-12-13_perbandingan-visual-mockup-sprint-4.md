# Perbandingan visual layar Sprint 4 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-28 … US-34, US-62 (alur persetujuan: ajukan, Kotak Persetujuan, setujui/tolak,
  tutup, buka kembali, riwayat, lonceng; DoD perbandingan visual)
- **Status**: Ditutup untuk yang diperbaiki; butir 6–13 dicatat untuk PO.

Cara: API dan web dijalankan lokal dengan `db:seed` + `seed:jurnal` + `seed:dev`. Tahun 2027
dibuat lewat API (GAF Manajer), lalu Asisten Manajer Finance mengisi dua akun pendapatan
(Berkontrak + Committed) dan tiga akun HPP. Alur dijalankan penuh: ajukan (lewat UI) → setujui
tahap 1 (GAF Manajer) → setujui tahap 2 (Direktur) → tutup → buka kembali. Tiap layar ditangkap
pada 1440×1000 dan disandingkan dengan `P.tahunan`, `P.setuju`/`detail(s)`, `doReject`,
`closeAnnual`, `reopenAnnual`, dan `P.dasbor` mockup pada peran dan status yang sama (panel demo:
skenario A untuk draf/menunggu, skenario B untuk berlaku/ditutup). Tangkapan layar ada di
`sprint4-visual/` (pasangan `NN-app-…` / `NN-mock-…`; `00-sebelum-…` = sebelum perbaikan).

## Diperbaiki

1. **Kepala layar — tombol aksi (semua layar, terlihat jelas di Anggaran Tahunan).** Mockup
   `.acts` tidak menyusut dan rata kanan (`flex:0 0 auto; margin-left:auto`), sehingga
   "Ajukan untuk persetujuan" berada sebaris dengan tombol lain di kanan atas. Di aplikasi blok
   aksi ikut menyusut dan tombol utama turun ke baris kedua. `KepalaLayar` kini mengikuti `.ph`
   + `.acts`: jarak 16px, aksi tidak menyusut dan rata kanan; di bawah 1100px kepala dibungkus
   dan aksi pindah ke baris berikut (sama dengan media query mockup).
2. **Kotak Persetujuan — kepala kartu rincian.** Cip status kini di kanan kepala kartu, judul di
   kiri (mockup `.card>h3` `justify-content:space-between`); sebelumnya cip menempel pada judul.
3. **Kotak Persetujuan — KPI ringkasan** tampil polos tanpa bingkai kartu dan garis merah atas,
   nilai 20px, seperti `<div class="kpi">` di `detail(s)` (bukan `.kpi.card`). Ditambahkan
   properti `polos` pada komponen `Kpi`; KPI di layar lain tidak berubah.
4. **Kotak Persetujuan — tombol** "Buka dokumen / Tolak… / Setujui" dan catatan "Tidak ada
   tindakan yang menunggu Anda." kini rata kanan seperti `.acts` mockup.
5. **Kotak Persetujuan — lencana "menunggu Anda"** tidak lagi terpotong ke dua baris
   (`white-space:nowrap`); kedua kartu (Dokumen dan rincian) kini sama tinggi seperti grid mockup.
   Judul dialog (`Modal`: "Tolak dokumen", "Tutup Anggaran Tahunan 2027", "Buka kembali …") kini
   tebal 700 seperti `#modal h3` (sebelumnya 600).

Yang sudah sama dengan mockup (tidak diubah): cip "Menunggu GAF Manajer"/"Menunggu Direktur"
(kuning), "Berlaku" (hijau), "Ditutup" (arang); catatan terkunci "Tabel terkunci — menunggu
keputusan."; catatan Direktur "Menunggu tahap 1 (GAF Manajer)…"; lini masa "Riwayat & tahap"
(titik hijau/oranye bercincin/abu); dialog tolak, tutup, dan buka kembali (judul, label,
placeholder, keterangan, Batal/Tolak/Simpan); pesan dasbor "N dokumen menunggu persetujuan Anda.
Buka Kotak Persetujuan →"; lencana merah jumlah di menu Kotak Persetujuan.

## Dibiarkan (sudah diputuskan, tambahan yang disengaja, atau di luar Sprint 4)

6. **Lonceng notifikasi** di kepala halaman (US-62, FR-28) tidak ada di mockup `renderTop`.
   Mengikuti gaya kepala halaman, diletakkan sebelum blok pengguna. Pertanyaan PO: posisi ini
   disetujui, atau lonceng perlu ditambahkan ke mockup sebagai acuan?
7. **Riwayat keputusan** (US-34) di bawah "Riwayat & tahap" adalah tambahan atas `detail(s)`
   mockup, memakai gaya lini masa yang sama. Disengaja.
8. **Kepala Anggaran Tahunan tanpa "Impor Excel" dan "Ekspor"**, dan tombol salin berlabel
   "Salin dari tahun lalu" (mockup: "Salin dari realisasi tahun lalu", tampil untuk semua peran).
   Impor/ekspor belum masuk sprint; salin hanya untuk penyusun (US-25). Pertanyaan PO: label
   salin diseragamkan dengan mockup, atau tetap karena tombol menawarkan dua sumber
   (anggaran/realisasi)?
9. **Pilihan otomatis Direktur saat tidak ada yang menunggunya** (`04b-app-…`): daftar memuat
   Anggaran Tahunan 2026 (Berlaku, dari `seed:jurnal`) di atas 2027, sehingga yang terpilih
   adalah 2026, bukan dokumen 2027 yang sedang berjalan. Mockup hanya punya satu dokumen.
   Pertanyaan PO: bila tidak ada yang menunggu pengguna, pilih dokumen yang sedang dalam proses
   persetujuan atau tahun terbaru lebih dulu?
10. **Lini masa dokumen 2026 hasil `seed:jurnal`** menampilkan "Tahap 1/Tahap 2 — Belum" tetapi
    "Berlaku — Selesai" karena data contoh tidak punya catatan persetujuan. Hanya data
    pengembangan; dicatat agar tidak dikira cacat.
11. **Setelah 2027 ditutup, tahun aktif pindah ke 2026** bila 2026 masih Berlaku
    (`tahunAktif` memilih tahun terbaru yang belum ditutup; `11b-app-…`). Akibatnya Direktur
    tidak melihat "Buka kembali" 2027 di Anggaran Tahunan karena belum ada pemilih tahun. Untuk
    tangkapan `11`/`12`, 2026 ditutup lebih dulu. Ini perilaku, bukan visual. Pertanyaan PO: perlu
    pemilih tahun di kepala halaman, atau tahun yang baru ditutup tetap aktif sampai tahun
    berikut dibuat?
12. **Dasbor** masih kerangka (US-53): pesan persetujuan tampil di atas kartu "Layar ini belum
    dibangun", tanpa keterangan dan cip kode seperti `P.dasbor`. Akan sama setelah US-53.
13. Selisih kecil yang dibiarkan: padding baris daftar Dokumen (aplikasi 16px × 10px, mockup
    10px × 7px dengan garis pemisah kolom), sehingga judul dokumen lebih cepat terlipat; panel
    demo dan catatan demo "Catatan demo: …" hanya ada di mockup.
