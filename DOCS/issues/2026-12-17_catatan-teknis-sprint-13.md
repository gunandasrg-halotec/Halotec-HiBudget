# Catatan teknis dan pertanyaan untuk PO — Sprint 13

**Untuk** : Arsitek / Pemilik Produk · **Dari** : Claude Code (Sprint 13)
**Tanggal** : 2026-12-17
**Acuan** : K-50 … K-54 · PRD rev. 17 · SRS rev. 18 (SRS-I02, API-21)
**Status** : Terbuka
**Memblokir** : Tidak

## Kondisi sekarang

1. **Uji e2e lokal.** Delapan suite e2e (`audit`, `auth`, `kesehatan`, `pengguna`, `seed-jurnal`, `seed`,
   `setel-ulang`, `undangan`) bergantung pada Testcontainers/Docker atau `JWT_SECRET` dan gagal di
   kontainer sesi ini, sebelum maupun sesudah perubahan Sprint 13. Sisanya (361 lulus, 98 dilewati) lulus
   dengan PostgreSQL lokal (`E2E_PG_URL`). Perlu dijalankan di CI yang punya Docker.
2. **Impor CSV tanpa akun PPN keluaran.** PPN dibaca dari kredit akun `2-12100` pada transaksi Sales
   Invoice bernomor sama. CSV yang tidak memuat akun itu memberi peringatan `ppn_tak_terpisah` dan PPN
   dicatat 0 (serapan lalu memakai total invoice). SRS belum menyebut akun PPN keluaran mana yang baku.
3. **Nama lembar Excel.** Lembar "Pendapatan" diganti "Target Penjualan". Berkas lama dengan nama lama
   tetap dapat diimpor (alias `legacy-istilah-ok` pada uji penjaga istilah).
4. **Penarikan MCP.** `tax_amount` dibagi berbobot ke baris invoice agar jumlah baris tetap sama dengan
   total. Konektor hanya-baca; satu-satunya panggilan nyata adalah membaca satu invoice untuk memastikan
   nama field. Perbandingan sinkron pertama dengan CSV (mis. November 2026, RSK-01) belum dilakukan.
5. **Kas dan basis tanpa PPN.** Lihat butir 1 pada catatan perbandingan visual.

## Yang diharapkan dokumen

K-53/K-54: penjualan invoice termasuk PPN; serapan, varians, dan laba dari penjualan tanpa PPN. K-52: potret
piutang/hutang per 31 Desember.

## Usulan

- Tetapkan akun PPN keluaran baku di SRS (atau pemetaan akun per perusahaan) dan cara membedakan "tanpa PPN"
  dari "belum terisi" (mis. kolom nullable).
- Setelah merge: daftarkan secret `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN`, lalu jalankan sinkron pertama dan
  bandingkan dengan CSV.

## Keputusan
<diisi arsitek/pemilik produk>
