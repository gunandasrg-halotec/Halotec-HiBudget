# Perbandingan visual layar Sprint 13 dengan mockup rev. 4

- **Tanggal**: 2026-12-17
- **Cerita**: US-79 (istilah), US-80 (angka Rupiah utuh), US-81 (PPN), US-82 (catatan potret 31 Desember)
- **Status**: Terbuka — perbandingan tangkapan layar belum dilakukan (lihat "Batas verifikasi")

## Batas verifikasi

Sesi ini berjalan di kontainer tanpa Docker dan tanpa data realisasi Jurnal, sehingga layar tidak
dijalankan di peramban dan **tidak ada tangkapan layar** yang dibandingkan dengan mockup. Perbandingan
dilakukan pada teks dan struktur: judul, label baris, urutan baris, dan catatan pada `DOCS/design/mockup/index.html`
dibaca lalu disamakan dengan komponen, dan hasilnya dikunci oleh uji web (`pendapatan.test.tsx`,
`dasbor.test.tsx`, `anggaran-vs-realisasi.test.tsx`, `tab-kas-tahunan-piutang.test.tsx`). Mohon UAT atau
sesi berikutnya menjalankan perbandingan visual 1440 px untuk Dasbor, Penjualan, Anggaran vs Realisasi,
dan tab Kas Tahunan.

## Sama dengan mockup (menurut teks/struktur)

- Dasbor, kartu Penjualan: "x% dari target (penjualan tanpa PPN Y) · PPN Z"; laba kotor memakai penjualan tanpa PPN.
- Layar Penjualan: per kategori ada baris Anggaran, "Realisasi berdasarkan invoice (termasuk PPN)", "Penjualan tanpa PPN (dasar serapan)" dengan persen terhadap target; total memuat baris PPN dan penjualan tanpa PPN.
- Anggaran vs Realisasi: "PENJUALAN (basis akrual / invoice, tanpa PPN)", "TOTAL PENJUALAN (tanpa PPN)", baris memo "Memo: PPN atas penjualan" dan "Memo: penjualan termasuk PPN (total invoice)".
- Angka uang utuh bertitik ribuan di tabel, grafik, isian, dan ekspor.

## Berbeda / belum pasti

1. Baris kas pada layar Penjualan menampilkan persen kas yang dikonversi ke basis tanpa PPN memakai porsi
   PPN invoice kategori yang sama (kas tidak memuat rincian pajak). Ini pendekatan; mockup tidak
   menjelaskan rumusnya. Perlu keputusan PO bila ingin cara lain.
2. Bulan yang punya invoice tetapi PPN-nya nol ditandai "PPN belum terisi" karena kolom bawaan 0
   tidak membedakan "tanpa PPN" dari "belum terisi". Mockup tidak punya keadaan ini.
3. Kartu Siklus Kas di Dasbor dan layar Laporan Berkala (USULAN di mockup rev. 4) tidak dibangun, sesuai batas Sprint 13.
