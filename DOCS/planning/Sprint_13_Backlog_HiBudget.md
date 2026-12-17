# Sprint 13 Backlog — HiBudget: Istilah Penjualan, Angka Utuh, dan PPN

**Tanggal** : 2026-12-17 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` @ `f880b8b` (catat hash terbaru di deskripsi PR bila berbeda)
**Acuan** : PRD v1.0 rev. 17 (FR-02a, FR-32, FR-35a, FR-47, FR-55, BR-12, BR-16, BR-30, NFR-07) · SRS v1.0 rev. 18 (SRS-U07, SRS-I02, ENT-28, RUL-20, RUL-22 … RUL-24, RUL-27) · Mockup v1.0 rev. 4 (hanya bagian yang berlaku, lihat "Di luar cakupan") · K-50, K-51, K-52, K-53, K-54
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`; K-45 (tiap US satu commit, satu sprint satu PR)

## Tujuan sprint
Aplikasi memakai bahasa penjualan yang sama dengan pemilik produk — **Target Penjualan**, **Penjualan**, **Penerimaan Kas** — menampilkan seluruh uang dalam Rupiah utuh, dan menghitung serapan penjualan dari nilai tanpa PPN.

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-79 | Istilah Target Penjualan, Penjualan, Penerimaan Kas di seluruh layar, ekspor, dan pesan | M | P1 | 1 |
| US-80 | Angka uang ditampilkan utuh dalam Rupiah | L | P1 | 2 |
| US-81 | Penjualan termasuk PPN; serapan, varians, dan laba dari penjualan tanpa PPN | L | P1 | 3 |
| US-82 | Potret piutang dan hutang per 31 Desember dengan peringatan | M | P2 | 4 |

Urutan di atas disengaja: US-79 dan US-80 mengubah teks dan format di banyak berkas, sehingga dikerjakan lebih dulu agar uji US-81 dan US-82 ditulis dengan istilah dan format akhir.

---

## US-79 — Istilah baru di seluruh layar, ekspor, dan pesan (K-51)

**Sebagai** pemilik produk, **saya ingin** istilah di aplikasi sama dengan istilah penjualan saya **agar** tidak ada kerancuan antara pendapatan dan omzet.

**Pemetaan istilah (tampilan saja)**

| Lama | Baru |
| :--- | :--- |
| Anggaran Pendapatan, anggaran pendapatan | **Target Penjualan**, target penjualan |
| Pendapatan (basis invoice, akrual), "Pendapatan diakui" | **Penjualan** |
| Omzet, "Kas diterima (omzet)" | **Penerimaan Kas** |
| Kategori pendapatan, akun pendapatan | Kategori penjualan, akun penjualan |
| Menu/layar "Pendapatan: Invoice vs Kas" | **Penjualan: Invoice vs Penerimaan Kas** |
| Menu/layar "Proyek & Kategori Pendapatan" | **Proyek & Kategori Penjualan** |
| Tab "Pendapatan" pada Anggaran Tahunan | **Target Penjualan** |
| Baris laba rugi "PENDAPATAN (4-00000)", "TOTAL PENDAPATAN" | "PENJUALAN (4-00000)", "TOTAL PENJUALAN" |

**Tetap tidak diubah:** "Pendapatan Lain" dan "Pendapatan & Beban Lain" (akun 8/9), "Harga Pokok Penjualan", nama tabel, kolom, tipe, rute, dan kode (`revenue`, `real_invoice`, `real_payment`, `#/pendapatan` bila ada). Hanya teks yang dibaca pengguna yang berubah.

**Kriteria penerimaan**
1. Menu samping, judul dan keterangan layar, tab, kolom tabel, label KPI dan grafik, legenda, tooltip, dialog, toast, dan teks kosong memakai istilah baru. Acuannya mockup rev. 4.
2. Ekspor PDF/Excel (Anggaran Tahunan, Anggaran Kas, Anggaran vs Realisasi, Penjualan, Laporan Kas Mingguan), catatan kaki, dan pesan dari server (alasan realisasi kosong, galat, validasi, ringkasan Log Audit **baru**) memakai istilah baru. Catatan audit lama tidak diubah.
3. Tidak ada penggantian buta: kalimat tetap bermakna (mis. "Penjualannya sudah diakui tahun lalu, jadi tidak masuk target penjualan tahun ini — tetapi termasuk penerimaan kas").
4. Komentar kode dan nama uji boleh tetap. Uji yang mencocokkan teks lama diperbarui.
5. Tambahkan uji penjaga (mengikuti pola `tanpa-kode-acuan.test.ts`) yang gagal bila teks di `apps/web/src` dan pesan server memuat "omzet", "Anggaran Pendapatan", atau "Pendapatan" selain "Pendapatan Lain".

**Uji:** perbarui uji web dan e2e yang mencocokkan teks; periksa setiap menu, tab, dan dialog pada data terisi maupun kosong.

---

## US-80 — Angka uang ditampilkan utuh (K-50, SRS-U07, NFR-07)

**Sebagai** pengguna, **saya ingin** melihat angka uang secara utuh **agar** tidak perlu menerjemahkan singkatan juta atau miliar.

**Kriteria penerimaan**
1. Semua nilai Rupiah di layar ditulis penuh dengan pemisah ribuan titik (mis. `29.700.800.000`), tanpa "jt", "M", atau "juta", dan tanpa pembulatan ke juta. Sen ditampilkan hanya bila bukan nol.
2. Berlaku pada tabel, kartu KPI, sumbu dan label grafik, tooltip, ekspor PDF/Excel, toast, dan pesan.
3. Isian angka (anggaran tahunan, kas tahunan dan mingguan, CAPEX, rencana invoice, baris manual) menerima dan menampilkan **Rupiah penuh**; penyimpanan tetap dua desimal rupiah penuh (SRS-A06). Sel yang tidak diubah tidak dikirim ulang.
4. Pembantu `formatJutaRp`, `isianJuta`, dan `rupiahDariJuta` di `packages/shared/src/uang.ts` diganti pembantu Rupiah penuh; semua pemakainya diperbarui. Label "Rp juta" dan "(juta)" dihapus.
5. Lebar kolom, isian, dan sumbu grafik disesuaikan untuk angka hingga 14 digit tanpa teks terpotong; tabel lebar menggulir mendatar di dalam wadahnya (bukan halaman).
6. Angka bukan uang (hari, persen, jumlah baris) tidak berubah.

**Uji:** uji pembantu format di `packages/shared`; uji komponen untuk isian dan sel; perbarui uji web yang mencocokkan format juta.

---

## US-81 — Penjualan termasuk PPN; serapan, varians, dan laba tanpa PPN (K-53, K-54)

**Sebagai** staf keuangan, **saya ingin** penjualan sinkron dengan penerimaan kas dan piutang, tetapi serapan terhadap target dihitung tanpa PPN **agar** persentasenya jujur.

**Aturan**
- Target Penjualan disusun **tanpa PPN**.
- Penjualan = total invoice **termasuk PPN** (`real_invoice.amount`); porsi PPN disimpan di `real_invoice.tax_amount`; penjualan tanpa PPN = `amount − tax_amount`.
- Serapan, varians, dan laba (RUL-22 … RUL-24, BR-12, BR-16) memakai **penjualan tanpa PPN**. Piutang (RUL-21) dan perbandingan dengan Penerimaan Kas memakai total invoice termasuk PPN.

**Kriteria penerimaan**
1. Migrasi menambah `real_invoice.tax_amount` (Decimal, bawaan 0); hanya menambah kolom, aman atas data yang ada. Baris lama diisi saat sinkron atau impor berikutnya untuk bulan yang diterima (SRS-I12); layar memberi keterangan bila `tax_amount` belum terisi untuk suatu bulan.
2. `JurnalGatewayMcp.invoicePenjualan` mengisi `tax_amount` dari pajak pada detail invoice connector; `amount` tetap total invoice.
3. Impor CSV buku besar memisahkan PPN keluaran dari debit piutang usaha pada transaksi invoice yang sama bila akun PPN keluaran ada di berkas; bila tidak dapat dipisahkan, `tax_amount` kosong dan layar memberi peringatan, tanpa memblokir.
4. Dasbor (kartu Penjualan, Laba kotor, Laba operasional), Anggaran vs Realisasi, Penjualan: Invoice vs Penerimaan Kas, dan Laporan menampilkan penjualan termasuk PPN, **baris PPN terpisah**, dan serapan dari penjualan tanpa PPN. Acuan tampilan: mockup rev. 4 (kartu Dasbor, baris memo pada Anggaran vs Realisasi, baris "Penjualan tanpa PPN (dasar serapan)").
5. Serapan Penerimaan Kas terhadap target juga memakai nilai tanpa PPN, seperti mockup.
6. Tab Target Penjualan dan layar Penjualan memuat keterangan "target tanpa PPN; serapan dihitung dari penjualan tanpa PPN".
7. Ekspor PDF/Excel mengikuti aturan yang sama.

**Uji:** uji hitung per baris dengan angka tetap (mis. invoice Rp 111.000.000 dengan PPN Rp 11.000.000 terhadap target Rp 100.000.000 → serapan 100%, bukan 111%); uji pemetaan MCP dengan fixture yang memuat pajak; uji impor CSV dengan dan tanpa akun PPN keluaran; e2e laporan. E2e tidak boleh memanggil server produksi.

---

## US-82 — Potret piutang dan hutang per 31 Desember dengan peringatan (K-52, FR-35a)

**Kriteria penerimaan**
1. Penarikan piutang dan hutang awal tahun (API-21) menyimpan `snapshot_date` dan menjawab **peringatan** `potret_belum_31_desember` bila tanggal potret lebih awal dari 31 Desember tahun sebelumnya. Perhitungan tetap berjalan.
2. Jalur MCP memakai posisi terbuka saat ditarik dan mencatat tanggalnya sebagai `snapshot_date`; aging per dokumen disusun dari invoice yang sisanya lebih dari nol.
3. Tab Kas Tahunan menampilkan catatan: "Posisi per tanggal tarik, bukan 31 Desember — tarik ulang setelah tutup buku." Teks di layar tanpa kode acuan (K-42). Peringatan yang sudah ada untuk potret kewajiban (K-38) memakai gaya yang sama.
4. Setelah penarikan ulang pada atau sesudah 31 Desember, peringatan hilang.

**Uji:** uji API untuk potret 30 November dan 31 Desember; uji web untuk catatan.

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Setiap US di-commit terpisah (`US-xx: <perubahan>`). Seluruh sprint memakai satu cabang dan satu PR, sehingga hanya ada satu kali merge (K-45).
- `CHANGELOG.md` diperbarui.
- Setiap layar di menu diperiksa untuk tiap tab dan dialog, dengan data terisi maupun kosong, pada lebar desktop dan ponsel, dibandingkan dengan mockup rev. 4.
- Penyimpangan dari PRD, SRS, atau mockup ditulis di `DOCS/issues/` (sesi Claude Code tidak menyunting dokumen desain).

## Di luar cakupan
- Kartu dan grafik **Siklus Kas** di Dasbor serta layar **Laporan Berkala** pada mockup rev. 4 — masih **usulan** menunggu persetujuan pemilik produk; jangan dibangun.
- Penggantian nama tabel, kolom, tipe, atau rute; perubahan skema selain `real_invoice.tax_amount`.
- Perlakuan PPN pada rencana invoice dan anggaran kas tahunan (rencana invoice dan penerimaan kas dianggap termasuk PPN seperti sekarang; perubahan hanya bila diputuskan kelak).
- Menulis ke Mekari (BR-14) atau mengubah repo `mcp-mekari-halotec`.
- Backlog perbaikan PB-05 … PB-11 dan pertanyaan Q-27 … Q-33.

## Catatan untuk arsitek dan pengelola
- Sebelum sinkron pertama dari connector: *repository secrets* `MCP_JURNAL_URL` dan `MCP_JURNAL_TOKEN` didaftarkan, lalu hasil satu bulan (mis. November 2026) dibandingkan dengan potret CSV dan selisihnya dicatat di `DOCS/issues/` (RSK-01).
- Pemetaan hutang dari connector baru dapat dipastikan pada data hutang nyata pertama.
- Tarif PPN pada mockup (11%) hanya ilustrasi; aplikasi memakai nilai pajak dari Jurnal.

## Templat perintah (K-45)

```
Kerjakan Sprint 13 di DOCS/planning/Sprint_13_Backlog_HiBudget.md (US-79 sampai US-82). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```
