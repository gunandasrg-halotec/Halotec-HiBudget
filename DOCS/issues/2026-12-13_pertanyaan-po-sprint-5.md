# Pertanyaan pemilik produk dan penyimpangan spesifikasi — Sprint 5 (anggaran kas tahunan)

- **Tanggal**: 2026-12-13
- **Cerita**: US-35 … US-41
- **Status**: Terbuka. Tidak ada yang memblokir; tiap butir sudah dikerjakan dengan pilihan di
  bawah dan dapat diubah bila PO memutuskan lain.

## A. Perlu keputusan PO

1. **Hitung ganda Januari (US-40 vs US-39).** RUL-05 mengambil akrual Desember tahun lalu untuk
   aturan `nxt_*` pada Januari (D2), sementara D1 menarik kewajiban akhir tahun lalu dari
   `ap_open`/neraca (BR-19). Bila keduanya terisi, kewajiban yang sama terhitung dua kali.
   Diimplementasikan sesuai SRS. Usul: pakai Desember lalu hanya bila D1 kosong, atau
   sebaliknya.
2. **Piutang awal memo (US-41): mockup vs SRS.** Mockup `cyTotals` memakai Σ jadwal B1; SRS
   RUL-11 memakai Σ `ar_open.outstanding`. Diikuti SRS (sisa yang belum dijadwalkan tetap
   terbawa). Urutan sumber: outstanding B1 hasil tarik → bawaan Desember tahun lalu → Σ jadwal
   B1. Bawaan tahun lalu dihitung satu tingkat (tanpa Y−2).
3. **Memo hutang hanya Desember** (= akrual Desember aturan `nxt_*`, termasuk CAPEX `nxt_*`),
   mengikuti mockup. SRS belum punya RUL-nya. Bawaan hutang tahun lalu hanya ditampilkan, tidak
   masuk D1 (sudah masuk Januari D2 lewat butir 1).
4. **Akun neraca untuk D1 (US-39).** Diambil akun daun bersaldo > 0: 2-12 PPN, 2-13 gaji
   terutang, 2-14 pajak, 2-15 BPJS, 2-17 biaya akrual, 2-18 hutang lain. 2-11 hutang usaha hanya
   bila umur hutang kosong; 2-16 pendapatan diterima di muka dan 2-2 jangka panjang tidak. PPN
   (masukan/keluaran) tidak dinetokan — perlu keputusan.
5. **Penarikan sebagian.** API-21 menarik piutang dan hutang sekaligus; bagian tanpa potret
   bernilai `null` (bukan galat). 422 hanya bila keduanya kosong. Potret yang dipakai: tanggal
   terbaru sebelum 1 Januari (data uji 30/11/2026, bukan 31/12).
6. **Tarik ulang** mempertahankan jadwal yang sudah diisi; bila sisa piutang/hutang turun,
   jadwal tidak dipotong otomatis — keterangan baris menampilkan "melebihi sisa X jt" dan API-19
   tetap menerima penurunan.
7. **Tingkat rincian B1** mengikuti kolom `granularity` data `ar_open` (per invoice atau per
   pelanggan), bukan pilihan pengguna. Umur hutang Jurnal juga hanya per pemasok (tanpa nomor
   tagihan dan jatuh tempo); judul kolom pemasok pada ekspor rusak ("Translation missing").
8. **Rencana invoice (US-37)**: nomor diisi pengguna (unik per dokumen, tanpa membedakan huruf),
   proyek opsional dari daftar proyek tahun & kategori sama, jadwal awal = bulan terbit (+1 bila
   aturan tagih `nxt_*`; aturan `nonkas` = tidak terjadwal). Mockup `addInv` membuat nomor
   otomatis dan memakai pola tertagih 55/35/10. Tidak ada ubah (PATCH) — hapus lalu tambah.
9. **Selisih RUL-12** = rencana − anggaran, nilai persis (bukan dibulatkan 0,1 jt).
10. **Akun di lebih dari satu aturan waktu kas** dihitung sekali pada aturan pertama menurut
    urutan (termasuk bila aturan itu `nonkas`) dan diperingatkan di D2. Aturan CAPEX `nonkas` →
    D3 nol; tanpa aturan CAPEX aktif → bulan perolehan.
11. **Label "Bunga bank (8-10000)"** menjumlah seluruh akun `8-1…`; perlu dirinci per akun bila
    ada lebih dari satu.
12. Penyimpangan tampilan dari mockup: lihat `2026-12-13_perbandingan-visual-mockup-sprint-5.md`
    butir 5–9 (tombol tarik Jurnal, "+ baris" B3, ✕ hapus, modal, peringatan RUL-06).

## B. Penyimpangan dari SRS (perlu disesuaikan di SRS oleh arsitek)

13. **Titik akhir tanpa nomor API**: `POST /annual/:year/cash/lines` dan
    `DELETE /annual/:year/cash/lines/:id` (baris manual B3/D4). API-19 hanya PATCH jadwal.
14. **API-18 membawa field tambahan**: `bolehIsi`, `saldoTerendah`, `bagian[].kelompok`
    (rekonsiliasi + `pilihanProyek` B2), `bagian[].peringatan`, `memo.bawaanTahunLalu`.
15. **ENT-33 `ap_open`** diberi `fiscal_year_id` (seperti `ar_open`) dan kendala salah satu dari
    `bill_number`/`account_id`/`supplier`.
16. **ENT-17** diberi `created_*/updated_*`; ENT-19 `planned_invoice` tanpa indeks unik nomor
    (dijaga aplikasi).
17. **Kode galat**: validasi dijawab 400 `ERR-01`, tanpa potret 422 `ERR-04` (pola kode yang
    ada); SRS §7.8 menulis ERR-01 = 401, validasi 422, dan ERR-05 (424) lebih cocok untuk
    "sumber tidak tersedia".
