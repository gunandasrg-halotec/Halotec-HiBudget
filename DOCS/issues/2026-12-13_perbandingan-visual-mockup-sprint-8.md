# Perbandingan visual layar Sprint 8 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-53/54/55 (Dasbor), US-56 (ambang serapan), US-57 (Anggaran vs Realisasi), US-58 (Pendapatan), US-59 (Laporan Kas Mingguan), US-60 (tombol Ekspor)
- **Status**: Ditutup untuk yang diperbaiki; butir PO dicatat.

Cara: API dan web dijalankan lokal (`db:seed`, `seed:jurnal`, `seed:dev`). Tahun 2027 dibuat, anggarannya disalin dari realisasi 2026, statusnya Berlaku; kas Jan Ditutup, Feb Disetujui, Mar Diajukan (dokumen Jan–Mar dibangkitkan dari kas tahunan); realisasi ditarik dari tiruan dengan tanggal 5 Apr 2027 (`SalinanRealisasiService.tarik`). Layar ditangkap sebagai GAF Manajer pada 1440 px (berkas proyek `sprint8-visual/01…04`). Pembanding: mockup dibuka dengan peran GAF Manajer dan skenario "Dengan realisasi". Angka tidak dibandingkan (mockup memakai data ilustrasi; data tiruan 2027 hanya berisi sedikit invoice/kas dan 2026 dipakai sebagai anggaran), hanya struktur, label, dan keadaan.

## Sama dengan mockup

- Dasbor: judul + kalimat periode + cip FR; pemilih Periode (1 Tahun, Kw1–4, Sem1–2) dengan cip periode aktif; catatan "Periode berjalan: realisasi baru tersedia Jan–Mar 2027 (dari 12 bulan)…"; urutan bagian Pendapatan → Biaya dan laba → Kas dan CAPEX → Status dokumen; empat KPI Pendapatan, grafik per bulan, kartu "Per kategori"; HPP dan Beban operasional terpisah dengan tabel per kelompok akun dan cip "serapan rendah".
- Anggaran vs Realisasi: judul, tiga cip FR, pemilih bulan awal s.d. akhir, kolom Kode/Akun/Anggaran/Realisasi/Varians/Serapan, kepala bagian gelap, kelompok dengan panah buka-tutup, catatan ambang K-23 di bawah tabel, tombol Mode presentasi.
- Pendapatan: judul "Pendapatan: Invoice vs Penerimaan Kas", blok per kategori (Anggaran, invoice, penerimaan kas, piutang akhir), bagian Omzet dengan tahun lalu/tahun ini/total omzet/pendapatan diakui.
- Laporan Kas Mingguan: tab 12 bulan, kolom Uraian/Sumber, tiga sub-kolom Proy./Real./Sel. per minggu, bagian A–E, cip sumber ANGGARAN, grafik saldo akhir mingguan, tabel ringkasan bulan.

## Diperbaiki

Tangkapan diambil sebelum perbaikan berikut (satu commit):

- Pendapatan: kartu grafik "Total: anggaran, invoice, kas" dipindah ke bawah tabel selebar penuh (sebelumnya kolom sempit yang melebarkan halaman).
- Laporan Kas Mingguan: kolom Sumber hanya cip (keterangan menjadi `title`), sehingga baris tidak membungkus tiga baris dan Mg 4 / Total bulan terlihat.
- Laporan Kas Mingguan: `#/lapkas?bulan=N` kini dihormati.
- Pendapatan: baris berlatar merah muda pada tangkapan hanyalah sorot baris saat ditunjuk (hover) mockup tabel — bukan penanda peringatan; tidak diubah.

## Berbeda, dicatat untuk PO

1. **Realisasi per baris kas mingguan** hampir seluruhnya "—": data `real_*` tidak memuat transaksi per baris/minggu; hanya penerimaan per minggu (dari `real_payment`), saldo bank, dan total pengeluaran bulan. Mockup mengisi semua sel.
2. **Pendapatan memakai 12 kolom bulan**, mockup hanya bulan terealisasi (Jan–Mar). Bulan belum terealisasi tampil "—".
3. **Baris "Belum terpetakan ke proyek"** (kartu Dasbor, blok Pendapatan, tabel rincian per proyek) tidak ada di mockup; ditambahkan agar invoice tanpa pemetaan tetap terlihat (RSK-03).
4. **Kelompok akun HPP/Operasional** mengikuti `account_group` hasil impor Jurnal (mis. "MARKETING Salaries", "BPAD Salaries" di bawah HPP), bukan daftar kelompok tetap mockup (Purchasing, Freight In, …).
5. **Kolom "Total bulan" tidak tampak penuh** pada Laporan Kas Mingguan di 1440 px (lihat temuan 2); mockup menampilkannya.
6. **Pemilih tahun** tidak ada pada Dasbor/laporan (tahun aktif saja), sama dengan mockup yang tetap 2027.
7. Kas bulan dengan realisasi tetapi gerbang kas belum terbuka (Mar Diajukan): omzet/saldo bank "—" sementara pendapatan akrual tampil (mockup memperlakukan keduanya sama).
8. Chip "Jurnal: sinkron …" bilah atas kini menampilkan tanggal sinkron terakhir, tetapi masih dari kesiapan API Sprint 1, bukan `GET /sync/status` (butir Sprint 7 belum diputuskan).

## Dicatat, tidak diubah

- Grafik Kas dan CAPEX Dasbor: skala menyertakan nilai negatif; angka ekstrem hanya akibat data pengembangan (anggaran kas tahunan hasil salin 2026).
- Tangkapan layar penuh Anggaran vs Realisasi terpotong karena tata letak menggulir di dalam wadah; bagian Beban Operasional dan Laba (Rugi) Operasional dicakup uji web `anggaran-vs-realisasi.test.tsx`.
