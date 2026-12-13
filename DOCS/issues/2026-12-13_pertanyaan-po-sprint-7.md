# Isu Arsitek — Pertanyaan PO dari Sprint 7 (realisasi dari Jurnal)

**Untuk** : Arsitek / Pemilik produk · **Dari** : sesi Claude Code Sprint 7
**Tanggal** : 2026-12-13
**Acuan** : PRD v1.0 FR-30…FR-37, BR-22, BR-25, BR-28 · SRS v1.0 SRS-I01…SRS-I06, RUL-25, RUL-27, ENT-25, ENT-27…ENT-33, API-32, API-33
**Status** : Terbuka — tidak memblokir; semua dikerjakan dengan asumsi di bawah
**Memblokir** : Tidak

## Kondisi sekarang

1. **MCP Jurnal belum terbit.** `JurnalGateway` punya dua implementasi: tiruan (data contoh 2027,
   bawaan di luar produksi) dan klien MCP yang selalu melapor "tidak tersedia" (bawaan di
   produksi). Nama tool domain belum ditetapkan (SRS-I02), sehingga `JurnalGatewayMcp` belum
   memanggil apa pun. Di produksi layar Sinkronisasi menampilkan keadaan nonaktif (FR-37).
2. **Sinkron mengganti isi periode, termasuk data sumber lain.** Sinkron (`source=mcp`) menghapus
   lalu menulis ulang `real_*` untuk tahun berlaku/ditutup, bulan 1 sampai bulan berjalan
   (SRS-I04, BR-28), tanpa membedakan data dari `seed:jurnal` (`source=csv`). Di basis data
   pengembangan, sinkron dengan tiruan **mengosongkan realisasi 2026 hasil seed** karena tiruan
   hanya memuat 2027. Sebaiknya jalur impor CSV (R2) menyimpan sumbernya dan sinkron MCP tidak
   menimpa periode yang berasal dari impor; belum diputuskan.
3. **Gerbang kas per bulan menahan penarikan, bukan hanya tampilan.** RUL-25 berbunyi "ditampilkan".
   Penarikan penerimaan dan saldo bank hanya untuk bulan kas Disetujui/Ditutup; akrual, invoice,
   dan CAPEX untuk tahun Berlaku/Ditutup. Bulan kas yang baru Disetujui setelah sinkron
   terakhir baru terisi pada sinkron berikutnya (paling lama keesokan 06:00, atau manual).
   Alternatifnya memicu sinkron otomatis saat dokumen kas disetujui.
4. **Invoice tahun anggaran** dipilih menurut tanggal terbit dalam tahun itu; pembayaran atas
   invoice tahun lalu dipisah lewat nomor invoice (RUL-27) dan tetap ada di `real_payment`.
   Penerimaan untuk tahun anggaran yang bukan Berlaku/Ditutup tidak ditarik, sehingga omzet
   tahun lalu hanya terhitung bila tahun anggaran tahun berjalan sudah Berlaku.
5. **Pemetaan produk → proyek** memakai `Proyek.jurnalProductId`; proyek lama yang hanya
   punya nama produk (US-15) dicocokkan lewat nama tanpa membedakan huruf besar/kecil sampai
   id-nya dipetakan. Satu produk hanya boleh bertaut ke satu proyek; seorang proyek hanya satu
   produk (kolom tunggal). Bila satu proyek perlu beberapa produk Jurnal, perlu tabel pemetaan
   tersendiri.
6. **Umur piutang/hutang dari Jurnal** menjadi potret per invoice/tagihan bertanggal hari
   sinkron; `ar_open`/`ap_open` hasil `seed:jurnal` (per pelanggan) tetap ada. Potret terbaru
   sebelum 1 Januari tahun anggaran yang dipakai kas tahunan (API-21).
7. **Hak lihat layar Sinkronisasi** memakai `picu_sinkronisasi` (GAF Manajer, Asisten Manajer
   Finance, Admin; Direktur sebagai Super User) untuk status maupun pemicu. Mockup `NAV` memuat
   Direktur, GAF Manajer, Asisten Manajer Finance, dan Admin; tidak ada hak "lihat saja".
8. **Kolom realisasi pada Anggaran Kas Mingguan** (FR-23b) belum ditambahkan; gerbang tersedia
   lewat `GET /realization/:year/gate`. Menunggu Laporan Kas Mingguan (Sprint 8, US-59).
9. **Kolom baru** di luar SRS: `real_invoice.paid_amount/account_id/jurnal_product_*`,
   `sync_run.trigger/triggered_by`. ENT-31 `real_capex` dibuat tanpa pengisi `capex_item_id`
   selain kecocokan nama aset dengan item CAPEX. Mohon SRS disesuaikan.

## Yang diharapkan dokumen

SRS-I03 pekerjaan pg-boss harian 06:00 WIB dan manual; SRS-I04 ganti-isi periode; SRS-I05
kegagalan tidak merusak data lama; SRS-I06 invoice tanpa pemetaan tetap tersimpan; RUL-25
gerbang realisasi; RUL-27 nomor invoice pada penerimaan. Butir di atas adalah celah yang tidak
dijawab dokumen.
