# Perbandingan visual layar Sprint 9 dengan mockup v1.0

- **Tanggal**: 2026-12-13
- **Cerita**: US-64/65/66 (impor CSV buku besar, penanda sumber), US-67 (impor/ekspor Excel anggaran tahunan)
- **Status**: Ditutup untuk yang diperbaiki; butir PO dicatat.

Cara: API (`JURNAL_SUMBER=mcp`, sehingga MCP "tidak tersedia") dan web dijalankan lokal (`db:seed`, `seed:jurnal`, `seed:dev`); tahun 2026 dibuat Berlaku dengan kas Jan–Nov Disetujui; berkas `DOCS/data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv` diunggah apa adanya lewat layar Sinkronisasi sebagai GAF Manajer pada 1440 px (berkas proyek `sprint9-visual/`). Pembanding: mockup dengan `S.mcp=false` dan `S.csv` terisi (`mockup-sinkronisasi-csv.png`). Layar Excel (kepala Anggaran Tahunan) dicakup uji web `excel-anggaran.test.tsx` dan e2e `anggaran-excel.e2e-spec.ts`; tidak ditangkap karena basis data pengembangan tidak punya tahun 2027.

## Sama dengan mockup

- Sinkronisasi dalam mode cadangan: tiga kartu (Sumber data "Impor CSV" berwarna merek, Pembaruan terakhir, Periode tercakup), catatan "Mode cadangan aktif…", tabel "Data yang dipakai HiBudget", kartu langkah 1–5 pola impor, kartu "Riwayat impor" (Waktu, Berkas, Periode, Baris, Oleh, Hasil "Berhasil · 0 galat").
- Lencana bilah atas "Jurnal: impor CSV <tanggal>" (kuning) dan catatan penanda sumber pada Anggaran vs Realisasi, Pendapatan, Laporan Kas Mingguan, dan Dasbor (mockup `mcpDown`).
- Tombol "Impor CSV buku besar" menjadi tombol utama (merah) saat MCP tidak tersedia; langkah impor: unggah → pemetaan kolom → pratinjau/validasi → terapkan, dengan peringatan "mengganti, bukan menambahkan".

## Diperbaiki

- Modal impor: kolom kanan pemetaan melebar keluar dialog karena tabel contoh baris; grid diberi `minmax(0,1fr)` dan bagian pemetaan dilipat (`details`) bila pemetaan sudah dikenali.
- Kartu "Pembaruan terakhir"/"Periode" pada mode CSV memuat berkas, pengimpor, dan jumlah baris seperti mockup.

## Berbeda, dicatat untuk PO

1. **Mockup memilih periode lewat pilihan "Januari/Jan–Feb/Jan–Mar 2027"**; di aplikasi periode terdeteksi dari tanggal transaksi dan dapat disempitkan lewat pilihan bulan awal/akhir.
2. **Mockup memetakan kolom Jurnal berbahasa Inggris** (`Date`, `Account Code`, …); berkas ekspor nyata berkepala `Nama Akun, Tanggal, Transaksi, Nomor, Keterangan, Debit, Kredit, Saldo, Tags`. Pemetaan baku mengikuti berkas nyata dan dapat diubah/disimpan sebagai profil.
3. **Kolom ketiga "Terakhir / sumber"** pada tabel "Data yang dipakai HiBudget" (mockup) diganti kolom "Tersimpan" (jumlah baris) yang sudah dipakai sejak Sprint 7; catatan keterbatasan piutang per invoice (BR-29) tetap tampil di bawah tabel.
4. Pada mockup tombol "Sinkronkan sekarang" hilang saat MCP mati; di aplikasi tombol tetap ada dan nonaktif.
5. Modal impor lebih lebar (860 px) daripada modal mockup (520 px) karena memuat pemetaan dan pratinjau; mockup hanya menampilkan ringkasan.
