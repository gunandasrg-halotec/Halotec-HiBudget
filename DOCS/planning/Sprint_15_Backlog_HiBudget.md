# Sprint 15 Backlog — HiBudget: HPP per Proyek dan Realisasi per Proyek lewat Tag Jurnal

**Tanggal** : 2026-12-21 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` terbaru (jalankan `git pull` lebih dulu)
**Status** : **SIAP DIKERJAKAN** — US-92 … US-100. Seluruh keputusan sesi 20–21 Des 2026 sudah dituangkan (K-58, K-59, K-60); konfirmasi K1, K2, K5 memakai default bila tidak dijawab. Siklus Kas dan Laporan Berkala **tidak** masuk sprint ini (lihat Di luar cakupan).
**Acuan** : **Mockup v1.0 rev. 7** · PRD v1.0 rev. 21 (FR-03a, FR-07a, FR-37a, FR-55a, BR-11a) · SRS v1.0 rev. 21 (ENT-07, ENT-09a, ENT-15 `source`, ENT-29, RUL-35 … RUL-38, API-48, API-49, SRS-I07, RSK-11, RSK-12) · K-16, K-17, K-45, K-55, K-57, **K-58, K-59, K-60** · Sprint 14 (US-86)
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`; K-45 (tiap US satu commit, satu sprint satu PR)

## Latar belakang
Sprint 14 membuat **penjualan** disusun dari bawah ke atas: nilai proyek per bulan menjadi sumber rencana penjualan (K-55). **HPP belum.** Tab HPP masih diisi manual per akun COA 5-xxxxx × bulan, tanpa hubungan dengan proyek. Akibatnya HPP bersifat target top-down: menambah proyek bernilai miliaran tidak mengubah HPP sama sekali, laba kotor rencana tidak mencerminkan proyek yang didaftarkan, dan margin per proyek tidak dapat dilihat. Pemilik produk menetapkan (20 Des 2026): **HPP disusun per proyek saat proyek didaftarkan**, sama seperti nilai proyek.

## Keputusan pemilik produk (20–21 Des 2026; dicatat sebagai K-58 … K-60)
1. HPP direncanakan **per proyek × akun HPP (5-xxxxx) × bulan**, diisi saat proyek didaftarkan atau sesudahnya.
2. **HPP umum** (biaya yang tidak melekat ke satu proyek, mis. gaji tim produksi bersama) tetap **diisi manual** per akun × bulan pada tab HPP.
3. Rencana HPP di Laba Rugi dan Anggaran Kas = **HPP proyek (proyeksi) + HPP umum (manual)**.
4. Cakupan proyek sama dengan penjualan: **Carry Over, Berkontrak, Committed Work masuk; Leads tidak diproyeksikan** (K-55).
5. **Kode proyek wajib dan diketik pengguna** (K-59), disusun dari Client, Jenis proyek, Nama proyek, dan Tahun menjadi `#Client_Jenis_Nama_Tahun` (mis. `#JICT_Maintenance_JAGS_2027`), mengikuti pola 37 tag yang sudah dipakai Halotec di Jurnal, dengan **hanya garis bawah** sebagai pemisah (tanpa titik atau garis miring). Penomoran otomatis `P-27-01` tidak dipakai lagi.
6. **Kode itu dipakai sebagai tag transaksi di Mekari Jurnal** (K-60), sehingga penjualan dan HPP punya **realisasi per proyek** dan margin realisasi dapat dihitung. Tag menjadi cara utama pada transaksi baru; **pemetaan produk Jurnal (K-16) dipertahankan** untuk invoice lama. Tag lama di Jurnal **dirapikan tim finance** mengikuti kode baru.
7. Siklus Kas di Dasbor dan Laporan Berkala dibahas untuk Sprint 15 (lihat bagian C dan konfirmasi).

## Konfirmasi (default dipakai bila tidak dijawab)
- **K1 (PRD Q-45) — Siapa mengisi HPP proyek?** **Default:** sama dengan nilai proyek: Asisten Manajer Finance, GAF Manajer, Direktur (kemampuan baru `ubah_hpp_proyek` dengan hak yang sama seperti `ubah_nilai_proyek`; SRS §6.2). HPP umum tetap pada hak isian anggaran yang ada.
- **K2 (PRD Q-46) — HPP yang sudah ada pada dokumen draf 2027.** **Default:** dipertahankan sebagai **HPP umum** (tidak dihapus). Alternatif: dikosongkan seperti US-91 karena data uji; pilih ini bila Anda ingin mulai bersih.
- **K3 (PRD Q-47) — Rumus Siklus Kas.** Mockup memakai tiga komponen: *biaya proyek → tagihan terbit* (hari), *tagihan → kas masuk* (hari), dikurangi *tempo bayar ke pemasok* (hari). Perlu dipastikan definisi dan sumber tiap komponen dari data Jurnal (invoice, pembayaran, hutang usaha, biaya proyek) sebelum dibangun. **Default:** B ditunda dan Sprint 15 hanya memuat bagian A.
- **K4 (PRD Q-48) — Laporan Berkala.** Mockup memiliki layar ini (FR-58 … FR-60 belum ada di PRD), tetapi membutuhkan **ekspor PDF Dasbor** yang belum ada (PRD celah 3) dan penjadwal surel. **Default:** dipisah ke Sprint 16, termasuk ekspor PDF Dasbor.
- **K5 — Margin proyek di layar mana?** **Default:** kolom "HPP" dan "Margin" pada tabel proyek di Proyek & Kategori, dan baris "Laba kotor rencana" pada tab Target Penjualan/HPP. Dasbor tidak berubah.

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-92 | Skema dan proyeksi HPP proyek | L | P1 | 1 |
| US-93 | Isian HPP proyek (dialog dan form Tambah proyek) | M | P1 | 2 |
| US-94 | Tab HPP: proyeksi hanya-baca dan HPP umum manual | M | P1 | 3 |
| US-95 | Margin per proyek dan laba kotor rencana | M | P1 | 4 |
| US-96 | Impor/ekspor Excel lembar HPP per proyek | M | P1 | 5 |
| US-97 | Kode proyek wajib sebagai tag Jurnal | M | P1 | 6 |
| US-98 | Sinkron tag Jurnal dan realisasi per proyek | L | P1 | 7 |
| US-99 | Margin realisasi per proyek di layar | M | P1 | 8 |
| US-100 | Isian angka berformat `#.###` di seluruh layar | S | P1 | 9 |

Urutan disengaja: US-92 menyiapkan data dan proyeksi sebelum layar (US-93 … US-95) dan impor (US-96). US-97 mengubah kode proyek sebelum sinkron tag (US-98) dan layar realisasi (US-99). US-100 menyentuh seluruh layar berisian angka, jadi dikerjakan terakhir agar tidak bentrok dengan perubahan layar di atasnya.

---

## A. HPP per proyek

## US-92 — Skema dan proyeksi HPP proyek

**Kriteria penerimaan**
1. Tabel baru untuk **biaya proyek** (nama dipilih Claude Code; mis. `project_cost_line`, ENT-09a di SRS): `project_year_id`, `account_id` (akun bertipe `cogs`, 5-xxxxx, **kecuali kelompok 5-40000 (PPh 22/23)** yang selalu HPP umum), `month`, `amount` (Rupiah utuh, K-50, tanpa PPN). Migrasi dengan `down.sql`; tidak mengubah data lain.
2. Baris HPP dokumen tahunan (ENT-15, akun 5-xxxxx) menjadi gabungan dua sumber: **proyeksi** dari biaya proyek dan **HPP umum** manual. Proyeksi ditulis ulang **dari awal** dalam transaksi yang sama setiap kali biaya, kategori, atau status proyek berubah, memakai pola `apps/api/src/proyek/proyeksi.ts` (US-86). **Proyeksi tidak boleh menimpa HPP umum**; total per akun = proyeksi + umum. Cara memisahkan keduanya (SRS usulan: kolom `source` = `proyeksi` / `manual` pada `annual_budget_line`; atau pendekatan lain yang memenuhi butir ini) adalah keputusan Claude Code; tulis alasannya di PR.
3. Kategori yang diproyeksikan: Carry Over, Berkontrak, Committed Work. **Leads tidak diproyeksikan**; biayanya tetap tersimpan.
4. Memindahkan kategori proyek: biaya ikut pindah bulan demi bulan; ke atau dari Leads menambah atau menghapus dari proyeksi (sama seperti nilai proyek).
5. **Versi lama tetap seperti saat dibuat** (BR-02): hanya dokumen yang sedang dipakai (`dokumenTahun`) yang ditulis ulang; dokumen diajukan atau ditutup menolak (ERR-03).
6. Pembaca HPP (Laba Rugi RUL-01 … RUL-03, Anggaran Kas lewat aturan waktu RUL-05, Anggaran vs Realisasi, Dasbor, ekspor) **tidak berubah perilakunya**; yang berubah hanya sumbernya. Kas HPP tahunan mengikuti proyeksi otomatis.
7. Hak: lihat K1. Penegakan di API (`PATCH /projects/:id/cost`, API-48; `POST /projects` menerima `hpp` opsional; `GET /projects` mengembalikan HPP dan margin per proyek dan per kategori) dan kemampuan di `packages/shared`.

**Berkas yang diketahui terdampak:** `apps/api/prisma/schema.prisma` + migrasi baru, `apps/api/src/proyek/proyeksi.ts`, `proyek.service.ts`, `apps/api/src/baris-anggaran/baris-anggaran.service.ts`, `packages/shared` (hak), pembaca di `apps/api/src/laporan/` dan `kas-tahunan/`.

**Uji:** isi biaya → proyeksi berubah; HPP umum tidak tertimpa; pindah kategori termasuk dari/ke Leads; dokumen terkunci menolak; versi lama tidak berubah; Laba Rugi dan Anggaran Kas mengikuti; idempoten.

---

## US-93 — Isian HPP proyek (dialog dan form Tambah proyek)

**Kriteria penerimaan**
1. Di Proyek & Kategori, tiap proyek punya aksi **HPP** (pada kolom HPP proyek) yang membuka dialog: tabel **akun HPP × dua belas bulan** (seluruh akun HPP 5-xxxxx kecuali kelompok 5-40000; yang tidak diisi tetap 0) dengan total per akun, seperti Mockup rev. 7; memakai komponen isian yang sama dengan dialog nilai proyek.
2. Form **Tambah proyek** memakai satu tabel **Rencana proyek per bulan** (Mockup rev. 7): baris pertama **nilai proyek**, lalu **satu baris per akun HPP** dengan tombol **+ Tambah akun HPP** dan tombol hapus per baris, diikuti baris **Total HPP proyek** dan **Margin rencana** yang dihitung ulang saat diketik. Satu proyek boleh memakai beberapa akun HPP sekaligus; akun yang sama pada dua baris dijumlahkan. Seluruh bagian ini opsional (kosong = 0).
3. Dialog tidak boleh menuntut penggulungan vertikal pada layar 1280 px untuk tiga akun HPP: dua belas bulan tampil dalam satu baris per akun (Mockup rev. 7).
4. Isian disembunyikan atau hanya-baca bagi peran tanpa hak (K1) dan saat dokumen terkunci, dengan penjelasan di layar (SRS-U05).
5. Perubahan tercatat di Log Audit (proyek, akun, total lama → baru; ringkasan baru, catatan lama tidak diubah).
6. Istilah: **"HPP proyek"** untuk biaya per proyek, **"HPP umum"** untuk yang manual; tanpa kode acuan di layar (K-42).

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/HalamanProyek.tsx` dan komponen dialog nilai, `proyek.test.tsx`, `apps/api/src/proyek/dto.ts` (`DtoTambahProyek`).

**Uji:** isi dengan dan tanpa HPP; akun non-HPP ditolak; peran tanpa hak; terkunci.

---

## US-94 — Tab HPP: proyeksi hanya-baca dan HPP umum manual

**Kriteria penerimaan**
1. Tab HPP (Mockup rev. 7) memuat **kartu ringkasan** (rencana penjualan tanpa Leads, HPP proyek, HPP umum, total HPP, laba kotor rencana, dengan persen terhadap rencana penjualan) lalu dua bagian: **HPP proyek** (per kategori lalu per proyek lalu akun, per bulan dan total, **hanya-baca**, dapat dibuka dan dilipat dengan `aria-expanded`, awal terlipat, tautan "Ubah di Proyek & Kategori") dan **HPP umum** (isian manual per akun × bulan seperti sekarang, dengan "Tambah baris akun" dan aturan cakupan Staff Finance, FR-05a).
2. Baris total HPP = proyek + umum; subtotal mengikuti hierarki `IS (Rp)`.
3. Proyek Leads ditampilkan dengan penanda "di luar rencana".
4. Keadaan kosong: kategori tanpa proyek tampil 0 dengan tautan "+ Tambah proyek"; HPP umum kosong tetap dapat diisi.
5. Perilaku terkunci sama dengan tab lain (diajukan/ditutup, SRS-U05).

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/anggaran-tahunan/TabBiaya.tsx` dan berkas induk tab, `anggaran-tahunan.test.tsx`.

**Uji:** buka/lipat; hanya-baca; isian umum tersimpan; terkunci; Leads; kosong.

---

## US-95 — Margin per proyek dan laba kotor rencana

**Kriteria penerimaan**
1. Tabel proyek di Proyek & Kategori memiliki kolom **Nilai proyek**, **HPP proyek**, **Margin (Rp)**, dan **Margin (%)** = (nilai proyek − HPP proyek) ÷ nilai proyek; pembagi nol tampil "—". Baris total per kategori dan keseluruhan.
2. Tabel ringkasan kategori menambah kolom HPP proyek dan Margin.
3. Laba kotor rencana pada Laba Rugi tetap = penjualan rencana − HPP (proyek + umum), tanpa PPN (K-54); tidak ada perubahan rumus, hanya sumber.
4. Proyek tanpa HPP diisi tampil "HPP belum diisi", bukan margin 100%.
5. Margin tidak dihitung untuk **realisasi** per proyek: realisasi HPP dari Jurnal belum dapat dipecah per proyek (RSK-02). Di luar cakupan.

**Berkas yang diketahui terdampak:** `HalamanProyek.tsx`, `proyek.service.ts` (`RingkasanKategori`), `packages/shared` (rumus margin bersama).

**Uji:** unit margin (nol, negatif, belum diisi); layar Proyek & Kategori; kategori Leads.

---

## US-96 — Impor/ekspor Excel lembar HPP per proyek

**Kriteria penerimaan**
1. Lembar HPP pada berkas ekspor/impor dipecah: **HPP proyek** (Kode Proyek · Kode Akun · Nama Akun · Nama Proyek · Januari–Desember · Total) dan **HPP umum** (format lembar HPP sekarang). Lembar Penjualan, Beban Operasional, Lain-lain tidak berubah.
2. Mengikuti aturan K-57: baris tanpa Kode Proyek, kode tak dikenal, atau akun bukan HPP menolak **seluruh lembar HPP proyek**; semua baris bermasalah dilaporkan sekaligus (lembar, nomor baris, sebab); tidak ada simpanan sebagian.
3. Impor menulis biaya proyek lalu memperbarui proyeksi (US-92) dalam satu transaksi; Log Audit per proyek.
4. Ekspor lalu impor kembali tidak mengubah angka. Berkas lama tanpa lembar HPP proyek tetap terbaca (lembar HPP lama = HPP umum).
5. Hak mengimpor HPP proyek mengikuti K1; HPP umum mengikuti hak isian anggaran yang ada.

**Berkas yang diketahui terdampak:** `apps/api/src/baris-anggaran/excel.ts`, `excel.service.ts`, uji impor/ekspor.

**Uji:** berkas sah, kode proyek tidak dikenal, akun bukan HPP, round trip, berkas lama, peran tanpa hak.

---

## B. Kode proyek dan realisasi per proyek lewat tag Jurnal

## US-97 — Kode proyek wajib sebagai tag Jurnal (K-59)

**Kriteria penerimaan**
1. `project.code` menjadi **wajib dan unik**, diketik pengguna lewat empat isian pada form Tambah proyek: **Nama client**, **Jenis proyek** (Autogate, BPA, Maintenance, M2M, Lainnya), **Nama proyek**, **Tahun**. Sistem menyusun kode `#Client_Jenis_Nama_Tahun`, menormalkan: tiap bagian dibersihkan menjadi huruf dan angka saja (spasi, titik, dan tanda baca lain dibuang: `PT. Semen Padang` → `PTSemenPadang`), lalu disambung dengan `_`; bagian kosong dilewati, dan menampilkannya hanya-baca sebelum disimpan (Mockup rev. 7).
2. Kode ganda ditolak (huruf besar-kecil diabaikan) dengan pesan yang menyebut kode bentrok. Kode **tidak dapat diubah** setelah proyek punya transaksi bertag; sebelum itu boleh diubah dan perubahan dicatat di Log Audit.
3. **Jenis proyek** menentukan akun penjualan proyek (`revenue_account_id`); pemetaan jenis → akun disimpan sebagai konfigurasi, bukan ditanam di kode.
4. Skema: kolom `client` dan `project_type` pada ENT-07, migrasi dengan `down.sql`. **Proyek yang sudah ada** (kode `P-27-xx` dari data uji) diberi kode baru lewat skrip satu kali atau dikosongkan bersama data uji — pilihan Claude Code, ditulis alasannya di PR; data uji, tidak perlu arsip.
5. Kolom kode di layar Proyek & Kategori berjudul **"Kode proyek (tag Jurnal)"** dan menampung kode panjang tanpa merusak tata letak.
6. Hak membuat proyek tetap `kelola_master` (Q-44 belum berubah).

**Berkas yang diketahui terdampak:** `apps/api/prisma/schema.prisma` + migrasi, `apps/api/src/proyek/proyek.service.ts`, `dto.ts`, `apps/web/src/halaman/HalamanProyek.tsx`, `packages/shared` (penyusun dan penormal kode, dipakai API dan web).

**Uji:** penyusunan kode dari empat isian (nama klien lebih dari satu kata dan bertanda baca, nama proyek berawalan jenis proyek, bagian kosong), kode ganda, kode terkunci setelah ada transaksi bertag, jenis proyek menentukan akun.

---

## US-98 — Sinkron tag Jurnal dan realisasi per proyek (K-60)

**Kriteria penerimaan**
1. Sinkronisasi membaca **tag transaksi Jurnal** (SRS-I07: `transaction_tag_tags`, `transaction_tag_get_taggings`) untuk **invoice penjualan dan transaksi biaya**, lalu menyimpannya sebagai ENT-29 (`project_actual`) per proyek × bulan × jenis (`invoice`, `cost`) × akun, dengan nilai tanpa PPN untuk invoice (K-54).
2. Pencocokan tag ke `project.code` **sama persis**, huruf besar-kecil diabaikan (RUL-37). Tag yang tidak cocok — tag lama yang belum dirapikan, tag bukan proyek seperti `#Anton` — **dilaporkan** dan tidak menghentikan sinkronisasi. Transaksi tanpa tag tetap tersimpan dan terhitung pada total realisasi, tetapi tidak masuk rincian per proyek.
3. Satu transaksi dengan beberapa tag proyek dihitung pada tag proyek pertama yang dikenal dan dilaporkan sebagai temuan.
4. **Pemetaan produk Jurnal (K-16) dipertahankan** sebagai cadangan: invoice tanpa tag tetap dapat dikenali lewat produk seperti sekarang; invoice yang punya keduanya memakai tag.
5. Layar **Sinkronisasi Jurnal** menampilkan kartu **Tag proyek di Jurnal**: tag, proyek HiBudget, jumlah transaksi penjualan, jumlah transaksi biaya, dan penanda tag yang belum terdaftar (Mockup rev. 7). Jalur impor CSV tidak memuat tag; keadaan itu dinyatakan di layar.
6. Sinkronisasi idempoten: menjalankan ulang periode yang sama menimpa, bukan menambah.

**Berkas yang diketahui terdampak:** `apps/api/src/sinkron/*` (klien MCP Mekari, pemetaan), `apps/api/prisma/schema.prisma` + migrasi (ENT-29), `apps/api/src/laporan/*`, `apps/web/src/halaman/HalamanSinkron.tsx`.

**Uji:** tag cocok, tag tidak dikenal, tag bukan proyek, transaksi tanpa tag, transaksi bertag ganda, idempotensi, jalur CSV tanpa tag, MCP tidak tersedia.

---

## US-99 — Margin realisasi per proyek di layar

**Kriteria penerimaan**
1. Layar **Proyek & Kategori** dan laporan **Penjualan** menampilkan per proyek: nilai proyek, invoice tanpa PPN, HPP rencana, **HPP realisasi**, margin rencana, dan **margin realisasi** (RUL-38), beserta ringkasan per kategori.
2. Proyek tanpa transaksi bertag tampil "belum ada transaksi bertag"; pembagi nol tampil "—"; tidak ada margin 100% palsu.
3. Dasbor tidak berubah pada sprint ini (K5).
4. Ekspor PDF dan Excel laporan Penjualan memuat kolom baru.

**Berkas yang diketahui terdampak:** `apps/api/src/laporan/pendapatan/hitung.ts`, `pendapatan.service.ts`, `apps/api/src/proyek/proyek.service.ts`, `ekspor/susun.ts`, `apps/web/src/halaman/` (Proyek & Kategori, laporan Penjualan), `packages/shared` (rumus margin).

**Uji:** unit margin realisasi (tanpa transaksi, invoice tanpa biaya, biaya melebihi invoice), e2e layar, ekspor.

---

## C. Antarmuka

## US-100 — Isian angka berformat `#.###` di seluruh layar

**Kriteria penerimaan**
1. Setiap isian nilai Rupiah memformat isinya menjadi `#.###` **sambil diketik** (pemisah ribuan titik, gaya `id-ID`), menjaga posisi kursor, dan mengabaikan karakter selain angka (SRS-U07a, BR-12a). Isian kosong berarti nol.
2. Berlaku di semua layar berisian angka: Anggaran Tahunan (HPP umum, Beban Operasional, Lain-lain, CAPEX, Kas Tahunan), Anggaran Kas Mingguan, dialog **Nilai proyek**, **HPP proyek**, **Tambah proyek**, **Target Penjualan**, dan dialog baris manual (rencana invoice, pajak/setoran, item aset).
3. Nilai dibaca kembali dengan membuang pemisah sebelum disimpan; menyimpan lalu memuat ulang tidak mengubah angka.
4. Satu komponen isian dipakai bersama (`packages/shared` atau komponen web), bukan penanganan terpisah per layar.
5. Tampilan hanya-baca tetap memakai format yang sama (K-50).

**Berkas yang diketahui terdampak:** komponen isian angka di `apps/web/src/komponen/`, layar Anggaran Tahunan, Anggaran Kas, Proyek & Kategori, dan dialog terkait.

**Uji:** mengetik dari kosong, menyisipkan angka di tengah, menempel teks berformat, nilai nol, nilai besar (belasan miliar), dan simpan–muat ulang.

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Setiap US di-commit terpisah (`US-xx: <perubahan>`). Seluruh sprint memakai satu cabang dan satu PR (K-45).
- `CHANGELOG.md` diperbarui.
- Layar Proyek & Kategori (termasuk dialog Tambah proyek, Nilai proyek, HPP proyek), tab HPP, tab Target Penjualan, Laba Rugi, Anggaran Kas, dan Sinkronisasi Jurnal diperiksa pada keadaan terisi dan kosong, tahun draf dan terkunci, desktop dan ponsel, dan dibandingkan dengan **Mockup rev. 7** pada lebar 1440 px.
- Penyimpangan dari SRS dan mockup ditulis di `DOCS/issues/` (sesi Claude Code tidak menyunting SRS).

## Di luar cakupan
- Memberi tag pada transaksi **di dalam Jurnal** (HiBudget tidak pernah menulis ke Jurnal, BR-04): tag dibuat dan dirapikan tim finance di Jurnal.
- Realisasi per proyek dari **impor CSV buku besar** (CSV tidak memuat tag); jalur CSV tetap seperti sekarang.
- **Siklus Kas** (kartu Dasbor dan tren): rumus dan sumber datanya belum ditetapkan (K3, PRD Q-47). Rancangan awal ada di mockup; dinaikkan menjadi cerita setelah arsitek menulis FR/RUL-nya.
- **Laporan Berkala** dan ekspor PDF Dasbor (usulan Sprint 16, K4, PRD Q-48).
- Alur versi baru dokumen tahunan (PRD celah 1 dan 6), pergantian nama lembar Excel (Q-43), hak menambah proyek (Q-44).
- Beban Operasional, Lain-lain, dan CAPEX tidak dikaitkan ke proyek.

## Catatan untuk arsitek
- **Mockup rev. 7 sudah diperbarui**: HPP per proyek (tab HPP, dialog "HPP proyek", kolom HPP/Margin di Proyek & Kategori), form Tambah proyek dengan kode proyek `#Client_Jenis_Nama_Tahun` dan beberapa akun HPP sekaligus, serta kartu **Tag proyek di Jurnal** di layar Sinkronisasi. Angka mockup (pemecahan 70% proyek / 30% HPP umum) hanya ilustrasi (Q-46). Perbedaan saat membangun dicatat di `DOCS/issues/`.
- PRD rev. 20 dan SRS rev. 21 memuat FR-07a, BR-11a, ENT-09a, RUL-35/36, API-48 dengan tanda *usulan Sprint 15*; tanda dilepas setelah sprint selesai. Keputusan: K-58 (melengkapi K-17 dan K-55).
- Siklus Kas menunggu K3; arsitek menulis FR/RUL-nya ke PRD dan SRS sebelum dijadikan cerita di sprint berikutnya.
- **Temuan 21 Des 2026:** Jurnal Halotec sudah memuat 37 tag transaksi dengan pola `#Nama_Bagian.Tahun` (mis. `#Autogate_Grobogan.2026`, `#ILCS_Autogate_Peremajaan.TO3_2025`) dan beberapa tag bukan proyek (nama PIC). Kode proyek mengikuti pola itu (K-59); tag lama dirapikan tim finance. Batas karakter nama tag di Jurnal belum diuji (Q-49), dan disiplin memberi tag pada **jurnal biaya** menentukan terisinya HPP realisasi (Q-50, RSK-12).

## Templat perintah (K-45)

```
Kerjakan Sprint 15 di DOCS/planning/Sprint_15_Backlog_HiBudget.md (US-92 sampai US-100). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```
