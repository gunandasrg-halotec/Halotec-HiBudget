# Isu Arsitek — Temuan pada berkas ekspor Jurnal yang dipakai US-68

**Untuk** : Arsitek / Pemilik Produk · **Dari** : sesi coding (Claude Code)
**Tanggal** : 2026-12-12
**Acuan** : Backlog US-68 · SRS v1.0 §4.7 (`ENT-05`, `ENT-27`…`ENT-32`, `SRS-T04`) · K-29 · RSK-02
**Status** : Terbuka
**Memblokir** : Tidak — US-68 selesai dengan asumsi di bawah.

## Kondisi sekarang

Pengurai buku besar (`apps/api/src/jurnal/pengurai-buku-besar.ts`) membaca
`DOCS/data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv` — 10.537 baris, seluruhnya
terurai — dan dicocokkan dengan neraca serta umur piutang per 30/11/2026. Hasilnya:

1. **Total buku besar Rp 100.628.743.657,65.** Debit dan kredit sama persis (penjumlahan
   Decimal, tanpa aritmetika `number`). Backlog dan SRS-T04 menyebut
   Rp 100.628.743.657,6 — angka yang sama, dipangkas pada satu desimal.
2. **Saldo per akun cocok seluruhnya.** 37 akun yang ada di buku besar sekaligus di neraca
   bersaldo identik, termasuk seluruh rekening kas/bank dan piutang usaha
   (Rp 3.918.015.373,69). Syaratnya: saldo kewajiban, ekuitas, dan pendapatan dihitung
   `kredit − debit`, sedangkan aset dan beban `debit − kredit`.
3. **Baris kelompok pada neraca bukan penjumlahan baris anaknya.** Baris `1-11000 Cash & Bank`
   bernilai Rp 804.549.535,35 sedangkan jumlah seluruh rekening kas/bank
   Rp 809.601.174,35 — selisih Rp 5.051.639,00. Karena itu rekonsiliasi dilakukan per akun,
   bukan terhadap baris kelompok.
4. **Umur piutang selisih Rp 2,11.** Total enam pelanggan Rp 3.918.015.371,58 vs piutang usaha
   Rp 3.918.015.373,69. Toleransi rekonsiliasi dipasang Rp 5.
5. **Tidak ada kolom pelanggan pada ekspor buku besar.** Invoice penjualan terbaca dari sisi
   debit akun `1-12100` (nomor, tanggal, jumlah), tetapi nama pelanggan tidak tersedia; kolom
   `real_invoice.customer` dibiarkan kosong sampai ekspor daftar invoice tersedia (RSK-02).
6. **±10% baris `Receive Payment` tidak membawa tahun pada nomor invoice.** Dasar pemisahan
   omzet tahun berjalan vs tahun lalu (RUL-27, K-35) perlu cadangan: tahun terbit dari
   salinan invoice bila nomornya ada di `real_invoice`.
7. **Kolom Tags memang tidak dapat dipakai** (K-29) — isinya nama orang dan kode proyek
   bebas. Tidak ada satu pun turunan data yang dibangun di atasnya.

Cara verifikasi: `pnpm -F api test` (uji `src/jurnal/rekonsiliasi.test.ts`) dan `pnpm seed:jurnal`,
yang mencetak laporan rekonsiliasi sebelum menulis apa pun.

## Yang diharapkan dokumen

Backlog US-68: "total debit sama dengan total kredit (Rp 100.628.743.657,6); saldo kas dan
piutang cocok dengan `jurnal_balance_sheet_2026-11-30.csv`; piutang per pelanggan cocok
dengan `jurnal_aged_receivable_2026-11-30.csv`".

## Usulan

- Angka acuan di backlog/SRS ditulis utuh: **Rp 100.628.743.657,65**.
- Toleransi rekonsiliasi antarberkas ekspor ditetapkan **Rp 5** dan dicantumkan di SRS-T04.
- Rekonsiliasi neraca dinyatakan **per akun**, bukan terhadap baris kelompok.
- `real_invoice.customer` tetap kosong sampai sumber daftar invoice (MCP `sales_invoices_list`)
  dipakai pada R1/R2 — ini juga menentukan apakah FR-14e dapat naik dari granularitas
  `customer` ke `invoice`.

## Keputusan

<diisi arsitek/pemilik produk>
