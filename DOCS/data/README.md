# data/ — Dataset referensi

Folder ini memuat dua jenis berkas:

1. **Dataset kanonik** yang dirujuk PRD/SRS (mis. kategori anggaran, master, norma). Layanan yang
   memakainya menyalin file dari sini saat rilis dan memverifikasi field `version` di dalam file.
2. **Bahan sumber** dari klien/pemilik produk (mis. Excel anggaran) dan ekstraknya — dipakai sebagai
   referensi analisis, **bukan** seed. Jangan diubah; versi baru disimpan sebagai berkas baru.

## Dataset kanonik

| File | Versi | Entitas | Pemilik seed | Rujukan |
| :--- | :--- | :--- | :--- | :--- |
| — | — | — | — | — |

## Bahan sumber

| File | Isi | Dipakai untuk |
| :--- | :--- | :--- |
| `jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv` | Buku besar Jurnal 31/12/2025 (saldo awal) s.d. 30/11/2026; 10.537 baris, 117 akun, debit = kredit | Uji impor luring **[R2]**, verifikasi aturan turunan (SRS-T04) |
| `jurnal_balance_sheet_2026-11-30.csv` | Neraca per 30/11/2026 | Saldo kas awal, piutang/hutang, kontrol rekonsiliasi |
| `jurnal_aged_receivable_2026-11-30.csv` | Umur piutang per pelanggan, 6 pelanggan, total Rp 3,918 M (cocok dengan neraca) | Saldo piutang awal Anggaran Kas Tahunan (B1) |
| `jurnal_aged_payable_2026-11-30.csv` | Umur hutang — **kosong** per 30/11/2026 (hanya baris kepala) | Pembayaran kewajiban awal tahun (D1) |
| `jurnal_chart_of_accounts_2026-12-12.xlsx` | Daftar akun Jurnal, 197 akun, kolom NamaAkun · NomorAkun · Deskripsi · NomorKategori · NamaKategori · Total | Master akun (ENT-05), penanda akun belum dianggarkan |
| `Panduan_Ekspor_Jurnal.md` | Daftar ekspor CSV dari Mekari Jurnal (buku besar, neraca saldo, COA, umur piutang/hutang, dll.) beserta ketentuan periode dan kolom | Sinkronisasi luring **[R2]** (FR-36a, K-27) |
| `Financial Report s.d April_2026.xlsx` | Laporan keuangan PT Halotec Indonesia s.d April 2026: laba rugi (`IS (Rp)`, juga Euro), neraca, arus kas, piutang, utang, aset. Tab `IS (Rp)` = laba rugi Rp 01/01–30/04/2026 dengan hierarki akun 4-/5-/6-/8-/9- | Struktur anggaran tahunan (K-06) |
| `MONTHLY_BUDGET_CASH_2026_v32_2026-10-01_Closing-Sept-Draft-Okt.xlsx` | "Budget Kas" per bulan (Des 2025–Okt 2026, ada lembar revisi): saldo awal, penerimaan per invoice, pengeluaran per item, kolom proyeksi 4 minggu, realisasi dan tanggal, keterangan basis | Anggaran kas bulanan (M3) |

Aturan dataset kanonik: ubah isi → naikkan `version` di dalam file → perbarui tabel ini dan `CURRENT.md`
→ bila kontrak/versi yang dirujuk berubah, terbitkan revisi SRS.
