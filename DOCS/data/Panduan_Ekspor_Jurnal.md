# Panduan Ekspor Mekari Jurnal untuk Impor Offline HiBudget

**Status** : Panduan kerja · **Tanggal** : 2026-12-12 · **Terkait** : PRD FR-36a, FR-36b, BR-27–BR-29, keputusan K-27

Dipakai saat akses MCP Jurnal tertutup. Semua berkas diekspor dalam format **CSV** (bukan PDF),
dari menu **Laporan** di Mekari Jurnal, lalu diserahkan ke HiBudget untuk diimpor.

## Ketentuan umum

| Hal | Ketentuan |
| :--- | :--- |
| Periode | **Kumulatif**: 1 Januari sampai akhir bulan terakhir yang sudah tutup buku. Jangan per bulan terpisah — impor ulang mengganti satu periode utuh (BR-28). |
| Format | CSV, pengodean UTF-8. Catat pemisah kolom (koma atau titik koma) dan pemisah desimal yang dipakai. |
| Mata uang | Rupiah. Bila ada transaksi valas, ekspor nilai dalam IDR. |
| Penamaan | `NN_nama_YYYY-MM_sd_YYYY-MM.csv`, contoh `01_buku_besar_2026-01_sd_2026-11.csv`. |
| Cakupan | Seluruh akun dan seluruh lokasi/tag. Jangan disaring per unit. |

## Daftar ekspor

### Inti — wajib

**1. Buku Besar (General Ledger)**
- Menu: Laporan → Buku Besar → pilih periode → Ekspor CSV
- Filter: semua akun, semua tag
- Kolom yang dibutuhkan: Tanggal · Nomor transaksi · Kode akun · Nama akun · Keterangan · Debit · Kredit · **Tag** · **Produk/Proyek** (bila tersedia) · Saldo
- Dipakai untuk: realisasi akrual per akun per bulan, mutasi kas dan bank, perolehan CAPEX, dasar laba rugi realisasi

**2. Neraca Saldo (Trial Balance) per akhir periode**
- Menu: Laporan → Neraca Saldo → tanggal akhir periode → Ekspor CSV
- Dipakai untuk: **kontrol rekonsiliasi**. Total tiap akun dari buku besar harus sama dengan neraca saldo; selisih berarti ekspor tidak lengkap. Juga sumber saldo awal kas/bank.

**3. Daftar Akun (Chart of Accounts)**
- Menu: Daftar Akun → Ekspor
- Kolom: Kode akun · Nama akun · Kategori/tipe akun · Status aktif
- Dipakai untuk: baris anggaran yang belum ada realisasinya tetap muncul (serapan 0) dan validasi akun saat impor

### Untuk fitur kas dan pendapatan — wajib

**4. Umur Piutang (Aged Receivables) per invoice, per akhir periode**
- Menu: Laporan → Umur Piutang → Ekspor CSV (rincian per invoice, bukan ringkasan per pelanggan)
- Kolom: Nomor invoice · Tanggal invoice · Jatuh tempo · Pelanggan · Nilai · Sisa belum dibayar · Umur
- Dipakai untuk: saldo piutang awal Anggaran Kas Tahunan (B1), invoice terbuka Anggaran Kas Mingguan, piutang terbuka di dasbor

**5. Umur Hutang (Aged Payables) per akhir periode**
- Menu: Laporan → Umur Hutang → Ekspor CSV
- Kolom: Nomor tagihan · Tanggal · Jatuh tempo · Pemasok · Nilai · Sisa belum dibayar
- Dipakai untuk: pembayaran kewajiban tahun lalu pada Anggaran Kas Tahunan (D1)

### Kondisional — hanya bila buku besar tidak membawa kolom Produk dan Tag

**6. Daftar Invoice Penjualan (Sales Invoice list)**
- Kolom: Nomor invoice · Tanggal · Pelanggan · Produk/Proyek · Akun pendapatan · Nilai · Status pembayaran
- Dipakai untuk: pendapatan basis invoice per kategori dan per proyek

**7. Penerimaan Pembayaran (Receive Payments)**
- Kolom: Tanggal · Nomor invoice yang dibayar · Pelanggan · Nilai · Rekening penerima
- Dipakai untuk: pendapatan basis kas diterima dan penagihan per invoice

### Pendukung

**8. Daftar Produk dan Kategori Produk**
- Dipakai untuk: menjaga master proyek HiBudget tetap sinkron dengan produk di Jurnal (K-16)

**9. Daftar Aset Tetap** *(opsional)*
- Dipakai untuk: mencocokkan realisasi CAPEX dengan item aset yang dianggarkan

## Pemeriksaan sebelum diserahkan

1. Buka berkas buku besar, pastikan ada kolom **Tag** dan **Produk**. Bila tidak ada, ekspor berkas 6 dan 7.
2. Pastikan baris pertama berisi nama kolom.
3. Pastikan periode semua berkas sama dan konsisten.
4. Bandingkan total debit dan kredit buku besar — harus sama.

## Setelah berkas diterima

HiBudget akan: memetakan kolom, memvalidasi (debit=kredit, akun tidak dikenal, baris ganda, periode),
merekonsiliasi terhadap neraca saldo dan laporan laba rugi, lalu menerapkan realisasi untuk periode tersebut.
Impor hanya menulis data realisasi; anggaran tidak pernah diubah, dan HiBudget tidak pernah menulis ke Jurnal (K-03, BR-27).

## Hasil pemeriksaan berkas nyata (12 Des 2026)

Berkas contoh dari Jurnal HALOTEC sudah diterima dan diperiksa; salinannya ada di folder ini.

### Buku besar — kolom yang sebenarnya

`Nama Akun · Tanggal · Transaksi · Nomor · Keterangan · Debit · Kredit · Saldo · Tags`

| Temuan | Akibat untuk HiBudget |
| :--- | :--- |
| Kode akun **menyatu** dengan nama, bentuk `(1-11200) Bank Mandiri - Rupiah Account` | Pengurai memisahkan kode dari nama dengan pola `^\((\d-\d+)\)\s*(.*)$` |
| Tanggal `dd/mm/yyyy`; desimal titik; pemisah kolom koma; UTF-8 | Profil pemetaan baku dapat ditetapkan |
| **Saldo awal ikut terbawa** (102 baris `Saldo Awal` per akun, bertanggal 31/12/2025) | Saldo kas awal tahun dapat diambil langsung dari buku besar |
| **Debit = Kredit** (Rp 100.628.743.657,6) | Validasi keseimbangan dapat dijalankan apa adanya |
| **Tidak ada kolom Produk/Proyek** | Pendapatan **tidak dapat** dipecah per proyek dari buku besar saja → perlu ekspor **Daftar Invoice Penjualan** (berkas 6) |
| Kolom **Tags** ada tetapi terisi hanya ~9% baris dan isinya kebanyakan **nama orang** (`#Sholeh`, `#Syaikhu`), bercampur tag proyek (`#PGT-2026-AutoGate`) | Tag **tidak** dipakai sebagai dimensi anggaran (sudah sesuai K-29); juga tidak dapat diandalkan untuk memisahkan lokasi |
| Baris `Receive Payment` memuat **nomor invoice** pada kolom `Nomor` dan `Keterangan` (mis. `NO. HI.067/GA/INV/VIII/2025`) | **Pemisahan omzet (K-35) dapat dihitung dari buku besar**: tahun pada nomor invoice menentukan apakah pembayaran berasal dari invoice tahun lalu atau tahun berjalan |
| Akun pendapatan: `4-10000 Autogate System Sales`, `4-20000 BPA Sales`, `4-30000 Maintenance Sales`, `4-40000 Othes Sales` | Sama dengan struktur anggaran pendapatan pada mockup |

### Berkas pendukung

| Berkas | Temuan |
| :--- | :--- |
| Neraca 30/11/2026 | Memuat kas & bank per rekening, piutang, hutang pajak/BPJS, hutang lain, ekuitas |
| Umur piutang 30/11/2026 | 6 pelanggan, total Rp 3.918.015.371 — **cocok** dengan saldo `1-12100 Accounts Receivable` pada neraca (selisih Rp 2,69 karena pembulatan). Rincian per pelanggan dan ember umur, **belum per nomor invoice** |
| Umur hutang 30/11/2026 | **Kosong** — tidak ada hutang usaha terbuka. Kewajiban yang ada di neraca adalah pajak, BPJS, dan hutang lain, bukan tagihan pemasok |
| Daftar akun | 197 akun, hierarki ditandai dengan spasi pada `NamaAkun`; kolom `NomorKategori`/`NamaKategori` dapat dipakai sebagai kelompok |

### Yang masih perlu diekspor

1. **Daftar Invoice Penjualan** beserta produk/proyek dan pelanggan — satu-satunya jalan memecah pendapatan per proyek dan per kategori.
2. **Umur piutang dengan rincian per nomor invoice** (bukan hanya per pelanggan), untuk menjadwalkan penagihan B1 per invoice.
3. Bila ada, **Daftar Produk dan Kategori Produk**, agar master proyek HiBudget dapat dipetakan ke produk Jurnal (K-16).

