# Isu Arsitek — Pengeluaran kas dari buku besar tidak sama dengan turunan saldo bank

**Untuk** : Arsitek / Pemilik produk · **Dari** : Claude Code (PB-03)
**Tanggal** : 2026-12-13
**Acuan** : SRS v1.0 rev. 10 RUL-32, K-41 · PRD FR-23b · Backlog Perbaikan PB-03
**Status** : Menunggu keputusan
**Memblokir** : Tidak — PB-03 dikirim memakai definisi RUL-32 apa adanya

## Kondisi sekarang
Kriteria PB-03 meminta jumlah pengeluaran empat minggu sama dengan pengeluaran bulan turunan
(saldo awal + penerimaan − saldo akhir), setelah pemindahan antarrekening dikeluarkan. Diuji pada
`DOCS/data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv`, kedua angka **tidak sama**:
pengeluaran menurut RUL-32 (kredit kas/bank tanpa pemindahan) lebih besar, per bulan Feb–Nov 2026
(Rp): turunan 669,7 jt / 3.887,8 jt / 2.769,7 jt / 1.164,0 jt / 2.154,2 jt / 2.574,8 jt / 923,0 jt
/ 4.006,3 jt / 1.903,9 jt / 2.131,6 jt; RUL-32 688,3 jt / 5.103,5 jt / 3.139,0 jt / 1.518,1 jt /
2.275,4 jt / 3.618,1 jt / 1.637,1 jt / 4.050,2 jt / 2.044,2 jt / 2.223,2 jt. Jumlah Feb–Nov:
turunan Rp 22,18 M, RUL-32 Rp 26,30 M (selisih Rp 4,11 M).

Sebabnya dua hal, keduanya di sisi turunan, bukan di RUL-32:
1. Turunan memakai penerimaan hanya dari `Receive Payment`. Setoran lain ke kas/bank (penyertaan
   modal, pinjaman karyawan/mitra, pembukaan kas diblokir, setoran `Bank Deposit` lain) dikurangkan
   secara diam-diam dari "pengeluaran". Contoh Maret 2026: Rp 1,24 M setoran selain pembayaran
   invoice, antara lain Rp 125 jt penyertaan modal MTI OCR dan Rp 63,4 jt pembukaan blokir.
2. `real_bank_balance` hanya memuat akun yang bertransaksi pada bulan itu; akun kas/bank yang tidak
   bergerak tidak ikut dijumlahkan, sehingga saldo awal/akhir turunan dapat kurang (selisih kecil
   pada Feb, Jun, Agu).

Yang terbukti tepat: saldo kas dan bank akhir periode = saldo awal + semua sisa debit − pengeluaran
RUL-32 (uji `src/jurnal/pengeluaran-kas.test.ts`, selisih Rp 0,00 pada buku besar nyata). Jadi
pengeluaran RUL-32 konsisten dengan buku besar; yang menyimpang adalah turunan lama.

## Yang diharapkan dokumen
RUL-32 / K-41: pengeluaran kas per minggu = mutasi kredit akun kas dan bank, tanpa pemindahan
antarrekening. Backlog PB-03 mengharapkan jumlah empat minggu = turunan.

## Usulan
Pertahankan RUL-32 apa adanya (dikirim di PB-03). Bila kriteria "sama dengan turunan" dipertahankan,
turunan perlu diganti: total pengeluaran bulan = jumlah empat minggu (sudah demikian di kode ketika
`real_cash_out` terisi); turunan lama hanya dipakai bila bulan belum memuat mutasi kas. Penerimaan
non-invoice (butir 1) layak dipertimbangkan sebagai baris "penerimaan lain" pada layar.

## Keputusan
<diisi arsitek/pemilik produk>
