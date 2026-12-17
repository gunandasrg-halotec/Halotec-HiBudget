# Temuan awal Sprint 12 — connector mekari-halotec

Tanggal: 2026-12-16 · Acuan kode: `main` @ `9e22b06` · Sprint 12 (US-76 … US-78)

Pembacaan ini hanya memakai tool baca pada connector. Tidak ada tulisan ke Jurnal. Uji otomatis
tidak memanggil server produksi; contoh respons disimpan sebagai fixture tanpa data pelanggan.

## Temuan

1. `JurnalGatewayMcp` masih selalu melempar `JurnalTidakTersedia`, dan pesannya menyebut `JURNAL_MCP_URL`
   (nama yang berlaku `MCP_JURNAL_URL`). `deploy.yml` belum menulis `MCP_JURNAL_URL` / `MCP_JURNAL_TOKEN`.
2. Server MCP tidak membuka paginasi otomatis: satu panggilan = satu halaman. Daftar bertipe halaman
   (`sales_invoices_list`, `receive_payments_list`, `products_list`, aset) memakai `page` + `page_size`
   (maks. 100) dan mengembalikan `total_pages`.
3. `profit_loss_list` ditolak validasi skema connector bila `period` dan `compare_type` tidak diisi
   (bawaan `null`), dan tidak memberi rincian per akun per bulan yang cocok dengan `RealisasiBulanan`.
   `bank_summary_bank_summary` menjawab 401 ("tidak memiliki wewenang") untuk kredensial Mekari saat ini.
4. `general_ledger_get_api_v1_general_ledger` tanpa `account_id`, per bulan, mengembalikan seluruh akun
   yang bergerak pada bulan itu. Kolomnya sama dengan ekspor CSV buku besar (tanggal `dd/mm/yyyy`,
   jenis transaksi, nomor, debit/kredit mentah, saldo, tag). Akun yang tidak bergerak tidak muncul.
5. Detail invoice penjualan sudah memuat baris dan produk. `sell_acc_id` pada baris tidak selalu ada,
   sehingga akun pendapatan diambil dari `products_list` (`sell_account.number`).
6. Aging dari connector hanya per pelanggan, sedangkan `PiutangInvoice` dan `HutangTagihan` per dokumen.
   Per dokumen disusun dari invoice yang `remaining` > 0.
7. `purchase_invoices_list` belum bisa dicontohkan: saat ini tidak ada hutang terbuka di Jurnal
   (aging hutang kosong). Pemetaan hutang disusun dari kemiripan dengan invoice penjualan dan dijaga
   fixture buatan; perlu dikonfirmasi pada data hutang nyata pertama.

## Perbandingan dengan potret CSV (November 2026, hanya baca)

| Data | Hasil connector | Potret CSV di repo | Selisih |
| :--- | :--- | :--- | :--- |
| Buku besar (akun yang bergerak) | 77 akun, 729 baris | 77 akun, 729 baris | tidak ada; debit dan kredit tiap akun sama |
| Invoice penjualan | 16 invoice | 16 invoice | tidak ada; nomor dan jumlah sama |
| Penerimaan pembayaran | 8 penerimaan | 8 penerimaan | tidak ada; total sama |

Hasil ini dari pemanggilan langsung bacaan connector oleh sesi pengembang, bukan dari uji otomatis.
Perbandingan potret produksi (`realisasi_*` di basis data server) belum dapat dilakukan dari sesi ini
karena tidak ada akses ke server; lakukan setelah sinkron pertama (lihat catatan di PR).

## Pemetaan akhir metode → tool

| Metode | Tool |
| :--- | :--- |
| `periksaKetersediaan` | `companies_active` |
| `daftarAkun` | `accounts_list` (`include_archive=false`, hanya akun non-induk) |
| `labaRugiBulanan`, `saldoBank`, `pengeluaranKas` | `general_ledger_get_api_v1_general_ledger` per bulan, diproses dengan aturan yang sama seperti impor CSV (`akunLabaRugi`, `bersaldoKredit`, RUL-32) |
| `invoicePenjualan` | `sales_invoices_list` + `products_list` |
| `penerimaanPembayaran` | `receive_payments_list` (satu baris per catatan alokasi invoice) |
| `perolehanAset` | `asset_asset_managements` (disaring tanggal di sisi HiBudget) |
| `umurPiutang` | `sales_invoices_list` (sisa > 0) |
| `umurHutang` | `purchase_invoices_list` (sisa > 0) |
| `daftarProduk` | `products_list` |

## Keputusan pemilik produk (2026-12-17)

- **Basis PPN pendapatan invoice: TANPA PPN.** Realisasi invoice yang dibandingkan dengan anggaran
  memakai nilai sebelum pajak (`subtotal` − diskon invoice). Diterapkan pada jalur MCP
  (`petakanInvoice`); `terbayar` mengikuti porsi tanpa-PPN yang sama sehingga rasio lunas tidak berubah.
  Penerimaan kas (basis kas) dan umur piutang tetap memakai jumlah yang benar-benar ditagih/diterima,
  termasuk PPN.
- **Celah yang tersisa:** jalur impor CSV buku besar masih mengisi jumlah invoice dari debit piutang
  usaha, yaitu termasuk PPN. Sinkron MCP dan impor CSV untuk bulan yang sama akan menghasilkan dasar
  yang berbeda sampai pembaca CSV diubah (kemungkinan memakai kredit akun pendapatan 4-xxxxx per nomor
  transaksi). Belum dikerjakan; tunggu arahan pemilik produk.
- Aging per dokumen memakai posisi terbuka saat sinkron, bukan posisi pada tanggal potret yang lampau.
