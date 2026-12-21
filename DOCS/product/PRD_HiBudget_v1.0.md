# PRD — HiBudget v1.0

**Pemilik produk** : Direktur PT Halotec Indonesia (Gunanda Siregar) — menyetujui PRD (K-36) · **Status** : BERLAKU — dasar implementasi
**Tanggal** : 2026-12-21 (rev. 21) · **Penyusun** : Arsitek (sesi perencanaan)
**Selaras dengan** : Mockup v1.0 (`design/mockup/index.html`) — mockup adalah acuan utama (K-01)
**Turunan** : SRS HiBudget v1.0 (`specs/SRS_HiBudget_v1.0.md`)
**Menggantikan** : PRD v0.1 DRAFT rev. 6 (`archive/product/PRD_HiBudget_v0.1.md`)

> **[Asumsi]** = usulan arsitek, perlu dikonfirmasi. **[Terbuka]** = belum diputuskan, tercatat di §11.
> **[R2]** = disepakati tetapi **ditunda** ke rilis berikutnya, tidak termasuk lingkup rilis pertama.
> Nomor versi tidak dinaikkan tanpa instruksi pemilik produk (K-02).
>
> **Keadaan terbangun (rev. 9).** Seluruh cerita backlog v1.0 (US-01 … US-68, sembilan sprint) sudah dibangun,
> digabung ke `main` lewat 54 PR, dan diterapkan ke produksi <https://hibudget.halotec.my.id> pada
> 13 Desember 2026 — R1 maupun R2. Rev. 9 menyelaraskan dokumen ini dengan yang benar-benar berjalan,
> berdasarkan `handover/2026-12-13_catatan-arsitek-sprint-1-9.md`. Kebutuhan yang **belum terpenuhi
> sepenuhnya** ditandai **[Celah]**, dan pertanyaan yang muncul selama pembangunan ada di §11.
> Aplikasi belum melewati UAT dengan pengguna sungguhan.
>
> **Keadaan terbangun (rev. 18).** Sprint 10–13 juga selesai dan diterapkan ke produksi (Sprint 13 lewat PR #68, 18 Des 2026): istilah Target Penjualan / Penjualan / Penerimaan Kas (K-51), angka Rupiah utuh (K-50, NFR-07), penjualan termasuk PPN dengan serapan, varians, dan laba dari penjualan tanpa PPN (K-53, K-54, FR-32), serta peringatan potret 31 Desember (K-52, FR-35a). Dasarnya `handover/2026-12-17_handover-sprint-13.md`. Perbandingan visual dengan mockup rev. 5 dan sinkron pertama MCP lawan CSV belum dilakukan.
>
> **Keadaan terbangun (rev. 19).** Sprint 14 (US-83 … US-91) juga selesai dan digabung ke `main` (19–20 Des 2026): **Target Penjualan satu nilai per tahun dari Direktur**, terpisah dari **nilai proyek**; rencana penjualan bulanan Laba Rugi dan Anggaran Kas diproyeksikan dari nilai proyek (K-55); pencapaian bertingkat, serapan tahunan, invoice terhadap nilai proyek, dan Penerimaan Kas tiga angka (K-56); "Salin dari tahun lalu" dihapus dan impor Excel penjualan per proyek (K-57). Dasarnya `issues/2026-12-19_catatan-teknis-sprint-14.md` dan `CHANGELOG.md`. Perbandingan visual dengan mockup rev. 6 belum dilakukan; skrip pengosongan data penjualan lama (US-91) belum dijalankan di produksi.
>
> **Usulan Sprint 15 (rev. 20, belum terbangun).** HPP disusun per proyek (K-58): FR-07a, FR-04a, FR-06a, FR-13, FR-14a, BR-11a, BR-15 diberi tanda *usulan Sprint 15* dan diselaraskan dengan Mockup rev. 7. Status naik menjadi terbangun setelah Sprint 15 selesai. **Rev. 21** menambahkan K-59 dan K-60: kode proyek wajib yang dipakai sebagai **tag transaksi Jurnal** (FR-03a) dan **realisasi penjualan serta HPP per proyek** dari tag (FR-55a, FR-37a), sehingga margin realisasi per proyek dapat dihitung.

### Lingkup rilis

| Rilis | Isi |
| :--- | :--- |
| **R1** (rilis pertama) | Seluruh kebutuhan dalam dokumen ini kecuali yang ditandai **[R2]**. |
| **R2** *(sudah diterapkan 13 Des 2026)* | Sinkronisasi luring lewat impor CSV buku besar (FR-36a, FR-36b) — **ditunda** sampai contoh berkas ekspor Mekari Jurnal diterima dan format kolomnya dipastikan; impor/ekspor Excel anggaran tahunan (FR-13); notifikasi WhatsApp (FR-28). |

## 1. Ringkasan

HiBudget adalah aplikasi web internal HALOTEC untuk **menyusun, menyetujui, dan mengendalikan**:

1. **Anggaran tahunan** perusahaan berbasis akrual, berstruktur laporan laba rugi (`IS (Rp)`) ditambah komponen **CAPEX**;
2. **Anggaran kas tahunan** per bulan, yang memperhitungkan penerimaan dan pembayaran lintas tahun buku;
3. **Anggaran kas bulanan, dipecah per minggu** (penerimaan dan pengeluaran) yang **diturunkan dari anggaran kas tahunan** dan dapat ditambah manual.

Seluruh **realisasi bersumber dari Mekari Jurnal** (lewat MCP). Penjualan direalisasikan dalam dua pandangan:
**berdasarkan invoice (akrual)** dan **berdasarkan penerimaan kas**.

**Masalah yang diselesaikan.** Saat ini belum ada anggaran tahunan yang menjadi dasar anggaran kas bulanan maupun
pengukuran realisasi. Anggaran kas bulanan disusun terpisah di Excel (satu lembar per bulan) tanpa rujukan ke
anggaran tahunan.

## 2. Tujuan dan non-tujuan

**Tujuan**
- G-01 Satu anggaran tahunan akrual per akun per bulan, sebagai dasar semua pengendalian.
- G-02 Anggaran kas bulanan yang **berasal dari** anggaran kas tahunan, bukan disusun terpisah.
- G-06 Anggaran kas tahunan yang memisahkan **penjualan (akrual)** dari **penerimaan kas**, termasuk penerimaan atas invoice tahun-tahun sebelumnya.
- G-03 Persetujuan tercatat: tahunan berjenjang; kas paralel.
- G-04 Anggaran vs realisasi dari Mekari Jurnal: serapan dan varians, penjualan dua basis (invoice & kas).
- G-05 Penjualan dianggarkan menurut kategori kepastian (Carry Over / Berkontrak / Committed Work / Leads).

**Non-tujuan (v1.0)**
- NG-01 Bukan pembukuan; HiBudget tidak menulis ke Mekari Jurnal.
- NG-02 Bukan produk multi-klien; pengguna internal HALOTEC.
- NG-03 Target penjualan tidak dirinci per proyek; cukup per kategori × akun (K-09). Master proyek hanya untuk memetakan proyek ke kategori penjualan.
- NG-04 Tidak memproyeksikan neraca (BS) dan laporan arus kas (CFS) formal **[Asumsi]**.

## 3. Pengguna dan peran

| Kode | Peran | Peran dalam alur | Kewenangan lain |
| :--- | :--- | :--- | :--- |
| R-01 | Direktur — **Super User** (K-31) | Penyetuju akhir anggaran tahunan; penyetuju anggaran kas (paralel) | **Seluruh menu dan seluruh tindakan**: menyusun dan mengajukan, mengelola master dan aturan waktu kas, mengelola pengguna dan peran, memicu sinkronisasi, menutup dokumen, dan **satu-satunya peran yang dapat membuka kembali** dokumen yang sudah ditutup (K-20, K-24). Urutan persetujuan tetap berlaku: Direktur tidak dapat menggantikan keputusan tahap GAF Manajer |
| R-02 | GAF Manajer (sebelumnya disebut Manajer Keuangan; penanda tangan lembar anggaran kas — K-22) | Penyetuju tahap 1 anggaran tahunan; penyetuju anggaran kas (paralel) | Mengelola periode, memicu sinkron, menutup anggaran kas (K-20) |
| R-03 | Asisten Manajer Finance | **Penyusun** anggaran tahunan dan anggaran kas; tidak terikat unit (lintas unit) | Mengajukan |
| R-04 | Asisten Manajer Accounting | Tidak terikat unit (lintas unit); tidak menyusun maupun menyetujui; melihat anggaran dan laporan **[Asumsi]** | — |
| R-05 | Staff Finance Medan | **Hanya membuat (mengisi) anggaran**; tidak ada input realisasi (K-14); hanya akun/lokasi miliknya (K-15) | — |
| R-06 | Staff Finance Jakarta | **Hanya membuat (mengisi) anggaran**; tidak ada input realisasi (K-14); hanya akun/lokasi miliknya (K-15) | — |
| R-07 | Admin | Pengguna, peran, konfigurasi integrasi | Tidak menyetujui |

## 4. Alur persetujuan (diputuskan, K-04)

| Dokumen | Penyusun | Alur |
| :--- | :--- | :--- |
| Anggaran tahunan | Asisten Manajer Finance | Asisten Manajer Finance → **GAF Manajer** → **Direktur** (berjenjang, berurutan) |
| Anggaran kas bulanan | Asisten Manajer Finance | Asisten Manajer Finance → **GAF Manajer ‖ Direktur** (disetujui bersamaan/paralel) |

Paralel = dokumen terbuka bagi GAF Manajer dan Direktur sekaligus, tanpa urutan. **Status Disetujui (approved) setelah kedua penyetuju menyetujui** (K-12). Penolakan salah satu mengembalikan ke penyusun dengan alasan.

## 5. Ruang lingkup v1.0

| Modul | Cakupan |
| :--- | :--- |
| M1 Master & periode | Tahun anggaran; daftar akun (COA) dari Mekari Jurnal; master proyek dan kategori penjualan; daftar item aset CAPEX; aturan waktu kas |
| M2 Anggaran tahunan | Struktur `IS (Rp)` + CAPEX; per akun × bulan; penjualan per kategori; **anggaran kas tahunan** |
| M3 Anggaran kas bulanan | Diturunkan dari anggaran kas tahunan (M2) + tambahan manual; saldo awal/akhir; penerimaan dan pengeluaran |
| M4 Persetujuan | Dua alur (§4), riwayat, versi/revisi |
| M5 Realisasi | Tarik dari Mekari Jurnal via MCP: akrual, invoice, penerimaan kas, CAPEX |
| M6 Dasbor & laporan | Anggaran vs realisasi, varians, serapan, penjualan dua basis, kas |
| M7 Pengguna & peran | Login, peran, cakupan akses |

### Peta layar (mengikuti mockup)

Menu dan hak akses di bawah mengikuti mockup. Kode peran: Dir = Direktur, MK = GAF Manajer, AMF = Asisten Manajer Finance, AMA = Asisten Manajer Accounting, SM/SJ = Staff Finance Medan/Jakarta, Adm = Admin. Hak akses AMA bersifat **[Asumsi]** (hanya melihat).

| Grup menu | Layar | Modul | Peran yang melihat | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| Akses (tanpa menu) | Masuk; Lupa kata sandi; Aktivasi akun; Setel ulang kata sandi; Tautan tidak berlaku | M7 | Semua pengguna | Tata letak dua panel (FR-44f); isian kata sandi dapat ditampilkan atau disembunyikan (FR-44e); syarat kata sandi ditandai langsung (FR-44g) |
| Beranda | Dasbor | M6 | Dir, MK, AMF, AMA, SM, SJ, Adm | Spesifikasi di §7 M6 (FR-46–FR-57) |
| Penganggaran | Anggaran Tahunan | M2 | Dir, MK, AMF, AMA, SM, SJ | Tujuh tab: Laba Rugi, Kas Tahunan, Penjualan, HPP, Beban Operasional, Lain-lain, CAPEX |
| Penganggaran | Anggaran Kas Mingguan | M3 | Dir, MK, AMF, AMA, SM, SJ | Satu dokumen per bulan, kolom per minggu |
| Penganggaran | Aturan Waktu Kas | M3 | Dir, MK, AMF, AMA | Dipelihara AMF (K-13) |
| Persetujuan | Kotak Persetujuan | M4 | Dir, MK, AMF, AMA | Dokumen menunggu keputusan pengguna terpilih otomatis |
| Realisasi (dari Jurnal) | Anggaran vs Realisasi | M6 | Dir, MK, AMF, AMA | Per akun, filter periode, kelompok dapat dibuka |
| Realisasi (dari Jurnal) | Penjualan: Invoice vs Penerimaan Kas | M6 | Dir, MK, AMF, AMA | Per kategori dan per proyek |
| Realisasi (dari Jurnal) | Laporan Kas Mingguan | M6 | Dir, MK, AMF, AMA | Proyeksi vs realisasi per minggu |
| Master Data | Proyek & Kategori | M1 | Dir, MK, AMF, AMA | Pemetaan proyek ke kategori penjualan |
| Master Data | Item Aset CAPEX | M1 | Dir, MK, AMF, AMA | Item ditambah oleh AMF |
| Master Data | Daftar Akun (COA) | M1 | Dir, MK, AMF, AMA, Adm | Hanya-baca; diperbarui lewat impor ekspor Daftar Akun dari Jurnal (FR-02a) — tombol hanya untuk Dir, MK, AMF, Adm |
| Master Data | Tahun Anggaran | M1 | MK, Adm | Siklus hidup tahun anggaran |
| Sistem | Sinkronisasi Jurnal | M5 | MK, AMF, Adm | Status MCP dan sinkron manual |
| Sistem | Pengguna & Peran | M7 | Adm | — |
| Sistem | Log Audit | M7 | MK, Adm | — |

Panel **Demo** pada mockup (pilihan skenario "dengan realisasi" / "tanpa realisasi", pergantian peran, saklar MCP) hanya alat peraga untuk review dan **bukan fitur produk**.

## 6. Struktur anggaran tahunan (K-06)

Mengacu pada tab **`IS (Rp)`** pada `data/Financial Report s.d April_2026.xlsx`. Kelompok utama (kode akun Mekari Jurnal):

| Kelompok | Kode | Isi (ringkas) |
| :--- | :--- | :--- |
| Penjualan | 4-xxxxx | Autogate System Sales, BPA Sales, Maintenance Sales, Others Sales, Currency Gain/Loss |
| Harga Pokok Penjualan | 5-xxxxx | Purchasing (software, hardware, sertifikasi, material), Freight In, Gaji per unit usaha dan lokasi (BPA, PRD, M2MPD, BPSD, M2MSD, SM), PPh 22/23, Biaya Proyek, RnD, Biaya Maintenance |
| Beban Operasional | 6-xxxxx | Marketing, Perjalanan, Tenaga Kerja, GAF (gaji BOD & GAF, bank, hukum/konsultan, penyusutan, amortisasi), Kantor Medan, Kantor Jakarta |
| Pendapatan Lain | 8-xxxxx | Bunga, laba/rugi jual aset, selisih kurs |
| Beban Lain | 9-xxxxx | Denda & bunga, donasi, PPh Badan |
| **CAPEX (baru)** | — | Anggaran pembelian/perolehan per item aset dan bulan; **tanpa penyusutan** (dihitung di Jurnal, K-10) |

Aturan: hierarki dan kode akun **mengikuti COA di Mekari Jurnal**; HiBudget tidak membuat akun sendiri (BR-04).
CAPEX tidak ada di COA laba rugi sehingga dimodelkan sebagai kelompok tambahan di HiBudget.

## 7. Kebutuhan fungsional

### M1 Master & periode
- FR-01 Tahun anggaran dengan status: Penyusunan, Diajukan, Berlaku, Ditutup.
- FR-02 Daftar akun (COA) dibaca dari Mekari Jurnal; akun ditandai jenis (penjualan, biaya, lain, CAPEX). Saat sambungan MCP Jurnal terisi, daftar akun ditarik lewat sinkronisasi; selain itu daftar diperbarui lewat FR-02a.
- FR-02a **Impor COA dari Jurnal** (K-46). Di layar Daftar Akun, Asisten Manajer Finance, GAF Manajer, Admin, dan Super User dapat mengunggah berkas Excel **ekspor Daftar Akun** dari Mekari Jurnal. Alurnya dua langkah: **pratinjau** (akun baru, akun berubah, akun tetap, dan akun yang ada di HiBudget tetapi tidak ada di berkas), lalu **terapkan**. Impor hanya **menambah dan memperbarui** akun beserta kelompoknya; tidak menghapus akun dan tidak mengubah lokasi akun yang sudah ada (FR-05a). Akun baru diberi lokasi tebakan dari namanya (Medan, Jakarta, atau Bersama) yang dapat diubah kemudian. Baris tanpa indentasi yang tidak punya anak dan bukan induk menurut pola kode diperlakukan sebagai akun rinci yang dapat dianggarkan, bukan kelompok. Hasil impor tercatat di log audit. Impor ini tetap hanya membaca berkas ekspor: COA tetap salinan Jurnal dan HiBudget tidak menulis ke Jurnal (BR-04). Akun yang tidak lagi ada di ekspor **dibiarkan aktif** dan hanya disebut di pratinjau; tidak ada penonaktifan otomatis (K-47).
- FR-03 **Master proyek di HiBudget** (K-09, K-16): di Jurnal, proyek dimasukkan sebagai **produk** dan dikelompokkan dalam **kategori produk**. Tiap proyek di HiBudget ditautkan ke produk di Jurnal (bila sudah ada) dan ditetapkan ke **satu kategori penjualan (Carry Over / Berkontrak / Committed Work) per tahun anggaran**. Kategori produk di Jurnal tidak sama dengan tiga kategori ini, sehingga pemetaan dilakukan di HiBudget. Proyek Committed Work yang belum ada di Jurnal dibuat tanpa tautan, ditautkan setelah kontrak/invoice terbit.
- FR-03a **Kode proyek dan tag Jurnal** *(usulan Sprint 15, K-59)*. Setiap proyek punya **kode wajib dan unik** yang diketik pengguna saat proyek didaftarkan, disusun dari **Client, Jenis proyek, Nama proyek, dan Tahun** menjadi `#Client_Jenis_Nama_Tahun` (mis. `#JICT_Maintenance_JAGS_2027`), mengikuti pola tag yang sudah dipakai Halotec di Jurnal. Sistem menyusun kode dari keempat isian itu, menormalkannya: **tiap bagian digabung tanpa spasi dan tanda baca** (`PT. Semen Padang` → `PTSemenPadang`, `Terminal 3` → `Terminal3`), lalu keempat bagian disambung dengan **garis bawah** — satu-satunya pemisah, mis. `#PTSemenPadang_Autogate_Terminal3_2027`, dan menolak kode yang sudah dipakai. **Jenis proyek** juga menentukan akun penjualan proyek. Kode dipakai sebagai **tag transaksi di Mekari Jurnal** (FR-37a) dan tidak diubah setelah dipakai di sana; penomoran otomatis gaya `P-27-01` tidak dipakai lagi.
- FR-04 Master **kategori penjualan** terdiri dari empat (K-07, K-26): Carry Over, Berkontrak (Contracted Work), Committed Work, dan **Leads**.
- FR-04a **Nilai proyek melekat pada proyek dan ikut berpindah** (K-26, K-55). Tiap proyek memiliki akun penjualan dan **nilai proyek** per bulan (tanpa PPN; bukan realisasi Jurnal). Bila kategori proyek diubah — misalnya **Leads → Berkontrak** atau **Committed Work → Berkontrak** — nilai proyek dipindahkan dari kategori lama ke kategori baru pada akun yang sama, bulan per bulan; perpindahan dicatat di log audit. Nilai proyek **terpisah dari Target Penjualan** (FR-08): tidak ada lagi "anggaran kategori" atau bagian "belum dirinci per proyek"; kekurangan atau kelebihan terhadap target terlihat pada blok pencapaian (FR-08a). Pada v1.0 **probabilitas menang tidak dicatat** (K-26): yang didaftarkan adalah nilai penuh proyek. Tiap proyek juga memiliki **HPP proyek** per akun HPP dan bulan (FR-07a, *usulan Sprint 15*) yang ikut berpindah bersama nilai proyek. Nilai proyek diisi oleh **Asisten Manajer Finance, GAF Manajer, dan Direktur**; form **Tambah proyek** memuat dua belas bulan nilai yang opsional (kosong = 0). Kolom di layar Proyek & Kategori disebut **"Nilai proyek"** (K-57).
- FR-05 **Anggaran tidak memakai dimensi tag atau pusat biaya tambahan** (K-29, menutup Q-02). Pusat biaya sudah melekat pada **kode akun** di COA Jurnal — misalnya beban operasional Kantor Medan dan Kantor Jakarta, serta gaji per unit usaha pada HPP — sehingga satu akun sudah menunjuk satu pusat biaya. Dimensi tag dari Jurnal tetap tersedia pada data realisasi untuk penelusuran, tetapi bukan dimensi anggaran.
- FR-05a **Pemetaan akun → lokasi** dipelihara di HiBudget untuk menegakkan cakupan Staff Finance (K-15): tiap akun bernilai `Medan`, `Jakarta`, atau `Bersama`. Akun `Bersama` (mis. pembelian, marketing) hanya dapat diisi Asisten Manajer Finance. Pemetaan ini ditampilkan pada layar Daftar Akun (COA).

### M2 Anggaran tahunan
- FR-06 Penyusun mengisi nilai per **akun × bulan (Jan–Des)**; total tahunan otomatis; subtotal dan total mengikuti hierarki `IS (Rp)`.
- FR-06a **Menambah baris anggaran.** Baris pada tab HPP, Beban Operasional, dan Lain-lain selalu berupa **akun yang sudah ada di COA Mekari Jurnal**. Penyusun dapat menambah baris lewat tombol **Tambah baris akun** (memilih akun COA yang belum dianggarkan); akun penjualan **tidak** ditambah di sini (mengikuti proyek, FR-04a); pada tab HPP, baris **Tambah baris akun** hanya untuk **HPP umum**, sedangkan biaya proyek diisi per proyek (FR-07a, *usulan Sprint 15*;  tombol "+ Tambah akun penjualan" dihapus); HiBudget tidak membuat atau mengubah akun (BR-04). Bila akun belum ada di Jurnal, akun dibuat di Jurnal lalu ditarik lewat Sinkronisasi Jurnal. Layar Daftar Akun (COA) menandai akun yang **belum dianggarkan**. Baris yang ditambahkan dimulai bernilai nol dan diisi per bulan. Pada tab CAPEX baris berupa **item aset** yang ditambahkan langsung di HiBudget (FR-09); pada tab Kas Tahunan baris manual dapat ditambahkan pada rencana invoice (B2) dan pajak & setoran lain (D4).
- FR-07 Tampilan hasil memuat laba kotor, laba operasional, laba sebelum pajak, laba bersih seperti `IS (Rp)`.
- FR-07a **HPP per proyek** *(usulan Sprint 15, K-58)*. HPP disusun **per proyek × akun HPP (5-xxxxx) × bulan** (tanpa PPN) oleh pengguna yang berhak mengubah nilai proyek (usulan: Asisten Manajer Finance, GAF Manajer, Direktur; Q-45), lewat dialog **HPP proyek** di Proyek & Kategori atau bagian opsional pada form **Tambah proyek**. Baris HPP dokumen tahunan adalah gabungan **proyeksi HPP proyek** (Carry Over, Berkontrak, Committed Work; **Leads tidak diproyeksikan**) dan **HPP umum** yang diisi manual per akun × bulan; proyeksi ditulis ulang setiap biaya, kategori, atau akun proyek berubah dan **tidak menimpa HPP umum**. Tab HPP memuat ringkasan (rencana penjualan, HPP proyek, HPP umum, total HPP, laba kotor rencana), rincian HPP proyek hanya-baca per kategori → proyek → akun, dan HPP umum yang dapat diisi. **Margin per proyek** = nilai proyek − HPP proyek (Rp dan %) tampil di Proyek & Kategori; proyek tanpa HPP tampil "HPP belum diisi". Dokumen yang diajukan atau ditutup, dan versi lama, tidak berubah. **Realisasi HPP per proyek** diperoleh dari tag Jurnal (FR-37a, FR-55a).
- FR-08 **Target Penjualan** adalah **satu nilai per tahun anggaran**, tanpa PPN, diisi **Direktur** saja dan melekat pada dokumen Anggaran Tahunan (ikut status, pengajuan, persetujuan, penguncian); tidak dipecah per bulan atau kategori (K-55). Target kosong tampil "Target belum diisi" dan perbandingan yang bergantung padanya tampil "—". **Rencana penjualan bulanan** (akun penjualan × kategori × bulan) adalah **proyeksi hanya-baca** dari nilai proyek (FR-04a), ditulis ulang setiap nilai, kategori, atau akun proyek berubah; Leads tidak diproyeksikan. Dokumen yang diajukan atau ditutup, dan versi lama, tidak berubah.
- FR-08a **Pencapaian bertingkat** (K-56): nilai proyek terhadap Target Penjualan ditampilkan dalam Rp, persen, dan sisa pada tiga tingkat — (a) Carry Over + Berkontrak, (b) ditambah Committed Work (**angka utama**), (c) ditambah Leads (**"potensi"**, tidak dipakai di angka lain). Tampil di tab Target Penjualan, layar Proyek & Kategori, dan Dasbor.
- FR-09 Anggaran **CAPEX** dikelompokkan **per item aset**; item aset **ditambah langsung di HiBudget** (K-10) dan dianggarkan per bulan perolehan. Hanya anggaran pembelian/perolehan; **penyusutan tidak dihitung di HiBudget** karena sudah dihitung di Jurnal.
- FR-10 Keterangan/dasar perhitungan per baris.
- FR-11 Versi anggaran per tahun; hanya satu versi Berlaku.
- ~~FR-12~~ *Dihapus (K-57, Sprint 14).* Penyalinan anggaran atau realisasi tahun lalu sebagai titik awal tidak ada lagi; catatan Log Audit lama tetap terbaca.
- FR-13 **Impor/ekspor Excel** *(terbangun)*: lembar penjualan per **proyek** (kolom Kode Proyek, kode akun, nama akun, kategori, nama proyek, Januari–Desember, total) memuat **nilai proyek**; impor menulis nilai proyek lalu memperbarui proyeksi (FR-08) dalam satu transaksi. Baris tanpa Kode Proyek, kode tak dikenal, atau kategori berbeda dari kategori proyek menolak **seluruh lembar penjualan** dan semua baris bermasalah dilaporkan sekaligus (K-57). Lembar HPP, Beban Operasional, dan Lain-lain tidak berubah *(usulan Sprint 15: lembar HPP dipecah menjadi **HPP proyek** per Kode Proyek dengan aturan tolak-seluruh-lembar yang sama, dan **HPP umum** seperti lembar HPP sekarang)*. Target Penjualan tidak ada di berkas. Hak mengimpor lembar penjualan mengikuti hak mengubah nilai proyek.
- FR-14 Validasi: nilai tidak negatif (kecuali akun yang memang bernilai negatif), akun aktif, terkunci setelah diajukan.
- FR-14a Layar Anggaran Tahunan terbagi tujuh tab, berurutan: **Laba Rugi** (tab pertama, terbuka saat layar dibuka), **Kas Tahunan**, **Target Penjualan** (kartu target dari Direktur, pencapaian bertingkat, dan rincian rencana penjualan per kategori lalu per proyek, hanya-baca; FR-08), **HPP**, **Beban Operasional**, **Lain-lain** (akun 8- dan 9-), dan **CAPEX** (per item aset). Nilai anggaran akrual diisi pada tab HPP (hanya HPP umum), Beban Operasional, Lain-lain, dan CAPEX; tab **Target Penjualan** hanya menerima satu nilai target (Direktur) dan menampilkan rencana penjualan dari nilai proyek; tab **HPP** menampilkan HPP proyek (proyeksi hanya-baca) dan HPP umum yang diisi manual *(usulan Sprint 15, FR-07a)*; tab Laba Rugi hanya menampilkan hasil (hanya-baca).
- FR-14b Tab **Laba Rugi** memakai susunan laporan laba rugi `IS (Rp)` yang sama dengan layar Anggaran vs Realisasi: kolom kode akun dan nama akun, baris kepala bagian (Penjualan 4-, Harga Pokok Penjualan 5-, Beban Operasional 6-, Pendapatan & Beban Lain 8/9-), kelompok akun yang dapat dibuka/ditutup untuk melihat akun di bawahnya, subtotal per bagian, serta baris hasil **Laba (Rugi) Kotor**, **Laba (Rugi) Operasional**, dan **Laba (Rugi) Sebelum Pajak**. Kolom nilai: Januari–Desember dan Total tahun. CAPEX ditampilkan sebagai baris memo di luar laba rugi. Nilai negatif ditandai warna.
- FR-14c **Mode presentasi** (tersedia pada layar Anggaran Tahunan dan Anggaran vs Realisasi): tombol membuka tabel pada satu layar penuh tanpa menu dan kepala halaman, menyisakan baris alat berisi judul, versi, status, dan pemindah tab. Ditutup dengan tombol keluar atau tombol Esc.
- FR-14d **Anggaran kas tahunan** (tab Kas Tahunan, K-18) disusun per bulan Januari–Desember dengan susunan: saldo awal kas, penerimaan kas, total kas tersedia, pengeluaran kas, surplus (defisit) kas, saldo akhir kas, dan bagian memo bawaan ke tahun berikutnya. Dokumen ini bagian dari anggaran tahunan: disusun Asisten Manajer Finance dan disetujui dalam satu alur yang sama (§4).
- FR-14e **Penerimaan kas** terdiri dari tiga bagian: (1) **penagihan piutang awal tahun** — piutang terbuka per 31 Desember tahun sebelumnya ditarik dari Jurnal, **per nomor invoice bila tersedia** dan **per pelanggan bila laporan umur piutang hanya menyediakan tingkat itu**, lalu tiap baris dijadwalkan ke bulan perkiraan pembayaran oleh Asisten Manajer Finance; (2) **penagihan invoice tahun berjalan — per invoice** (K-19): daftar rencana invoice 2027 dengan nomor, proyek, nilai, dan bulan terbit; jadwal penerimaan kas tiap invoice diisi per bulan oleh Asisten Manajer Finance. Invoice dikelompokkan per kategori penjualan, dan tiap kategori menunjukkan perbandingan **target penjualan** dengan **total nilai invoice yang direncanakan** beserta selisihnya; (3) **penerimaan lain** — bunga bank dari anggaran tahunan dan baris manual (penjualan aset, pinjaman, setoran modal).
- FR-14f **Pengeluaran kas** terdiri dari: (1) **pembayaran hutang dan kewajiban awal tahun** — hutang usaha terbuka dari laporan umur hutang, **ditambah saldo kewajiban dari neraca** (pajak penghasilan, BPJS, hutang lain) karena laporan umur hutang dapat kosong sementara kewajiban tetap ada, lalu dijadwalkan per bulan. **(K-38)** Potret kewajiban diambil **per 31 Desember setelah tutup buku**; bila yang tersedia bertanggal lebih awal, layar memperingatkan bahwa akrual Desember belum tercakup. Untuk setiap akun yang punya saldo pada potret ini, nilai **Januari** pada pengeluaran biaya (butir 2) **dinolkan** agar kewajiban yang sama tidak terhitung dua kali; (2) **pembayaran biaya tahun berjalan** — dihitung otomatis dari anggaran tahunan akrual lewat Aturan Waktu Kas, dengan akun non-kas (penyusutan) dikecualikan; (3) **CAPEX**; (4) **pajak dan setoran lain** — baris manual, misalnya setoran PPN masa. **BPJS dan PPh 21 tidak dibuat baris tersendiri** karena sudah termasuk pada akun gaji di anggaran akrual (K-19); hal yang sama berlaku pada anggaran kas mingguan.
- FR-14g **Memo bawaan ke tahun berikutnya**: piutang akhir bulan (= piutang awal + invoice tahun berjalan − penagihan) dan hutang/kewajiban akhir tahun yang dibayar tahun berikutnya. Nilai akhir tahun menjadi saldo awal anggaran kas tahun anggaran berikutnya.
- FR-14h Anggaran Kas Mingguan (M3) **diturunkan dari anggaran kas tahunan**: nilai bulan yang bersangkutan menjadi titik awal penyusunan, dan selisihnya ditandai (BR-13).
- FR-14j **Siklus status anggaran tahunan disamakan dengan anggaran kas mingguan** (K-24): **Draf** → **Diajukan** (menunggu GAF Manajer lalu Direktur, terkunci sementara) → **Berlaku** → **Ditutup**, dengan kemungkinan **dibuka kembali** menjadi Berlaku.
  - *Berlaku*: dokumen **tetap dapat disunting** oleh Asisten Manajer Finance (dan Staff Finance pada akun/lokasinya); setiap perubahan tercatat di log audit tanpa persetujuan ulang. Realisasi akrual dari Jurnal baru ditarik pada status ini.
  - *Ditutup*: anggaran tahunan dan perbandingan realisasinya final dan terkunci. Ditutup oleh **GAF Manajer atau Direktur** (salah satu cukup); **hanya Direktur** yang dapat membuka kembali, dengan alasan yang wajib diisi.
- FR-14i **Keadaan pengisian terlihat jelas di layar.** Saat dokumen masih draf dan pengguna berhak mengisi, layar menampilkan keterangan singkat cara pengisian; saat dokumen sudah diajukan atau berlaku, layar menjelaskan bahwa tabel terkunci beserta sebabnya (BR-02). Pada tab Kas Tahunan, kelompok baris yang dapat diisi (B1, B2 beserta kategorinya, D1, dan D4) terbuka secara bawaan sehingga sel isian langsung terlihat, dan tiap baris menampilkan sumbernya: ANGGARAN (dihitung dari anggaran tahunan), JURNAL (dari Mekari Jurnal), atau MANUAL (diisi penyusun).

### M3 Anggaran kas bulanan
- FR-15 Satu anggaran kas per **bulan**, berisi: saldo awal, penerimaan, total kas tersedia, pengeluaran, saldo akhir
  (mengikuti lembar `Okt 2026` pada `MONTHLY_BUDGET_CASH_2026_v32…xlsx`).
- FR-16 Saldo awal = saldo aktual seluruh rekening bank pada akhir bulan sebelumnya (diinput/ditarik); saldo akhir =
  saldo awal + penerimaan − pengeluaran.
- FR-17 **Baris pengeluaran diturunkan dari anggaran kas tahunan** (yang berasal dari anggaran tahunan akrual) memakai **aturan waktu kas** per akun (mis. gaji
  dibayar akhir bulan berjalan; BPJS dan PPN dibayar bulan berikutnya). Tabel aturan ini ditetapkan dan dipelihara oleh **Asisten Manajer Finance** (K-13).
- FR-17a **Aturan waktu kas dapat dikelola** (K-25): Asisten Manajer Finance dapat **menambah** aturan (uraian, akun atau kelompok akun yang dicakup — boleh lebih dari satu, dan aturan waktu bayar), **mengubah** aturan waktunya, dan **menghapus** aturan. Penghapusan memberi peringatan berapa akun yang akan kehilangan jadwal pembayarannya. Layar menampilkan **daftar akun biaya yang belum tercakup aturan**, karena nilainya tidak akan muncul di anggaran kas; bila ada akun yang tercakup lebih dari satu aturan, sistem memperingatkan agar tidak terhitung dua kali. Aturan penagihan penjualan tetap tiga kategori (FR-18). Perubahan tercatat di log audit (FR-45).
- FR-18 **Baris penerimaan** diturunkan dari target penjualan dan **invoice terbuka (piutang)** di Mekari Jurnal
  per tanggal jatuh tempo/estimasi bayar; baris dapat berupa per invoice.
- FR-19 **Baris manual** dapat ditambah di penerimaan maupun pengeluaran; setiap baris punya **keterangan dasar**
  (mis. "Basis Sep", "Tetap", "Est.") dan tertaut ke akun anggaran bila ada.
- FR-20 Anggaran kas bulanan **dipecah per minggu** (K-11): minggu 1 (tgl 1–7), minggu 2 (8–14), minggu 3 (15–21),
  minggu 4 (22–akhir bulan). Setiap baris dijadwalkan ke satu atau beberapa minggu; total bulan = jumlah minggu.
  Realisasi per minggu menurut tanggal transaksi di Jurnal **[Asumsi]**; saldo akhir minggu menjadi saldo awal minggu berikutnya.
- FR-21 Baris pengeluaran yang tidak berasal dari anggaran tahunan ditandai dan dilaporkan sebagai **di luar anggaran**.
- FR-22 Perubahan anggaran kas dalam bulan berjalan dilakukan langsung pada dokumen yang sudah Disetujui (FR-23a) dan tercatat di log audit; penandaan versi seperti pada lembar contoh (`Jul 2026 (Rev)`, `Sept 2026-1`, `Sept 2026-2`) terbentuk saat dokumen ditutup (K-21).
- FR-23 Lembar anggaran kas dapat dicetak/diekspor dengan kolom tanda tangan **GAF Manajer** (K-22).
- FR-23a **Siklus status anggaran kas mingguan** (K-20): **Draf** → **Diajukan** → **Disetujui** → **Ditutup**, dengan kemungkinan **dibuka kembali** menjadi Disetujui.
  - *Draf*: disusun Asisten Manajer Finance; dapat disunting; realisasi belum ditarik.
  - *Diajukan*: terkunci sementara menunggu keputusan GAF Manajer dan Direktur (BR-02).
  - *Disetujui*: **tetap dapat disunting** oleh Asisten Manajer Finance karena anggaran kas bersifat dinamis; setiap perubahan dicatat di log audit; perubahan ini **tidak memerlukan persetujuan ulang** (K-21). Peran yang menyunting setelah Disetujui tetap **Asisten Manajer Finance** (K-21).
  - *Ditutup*: anggaran dan perbandingan realisasi bulan itu final dan terkunci.
- FR-23b **[Celah]** **Realisasi kas hanya mengalir untuk dokumen yang sudah Disetujui atau Ditutup** (K-20). *Keadaan terbangun:* penerimaan per minggu, saldo awal dan akhir dari saldo bank, dan **pengeluaran per minggu 1–4** sudah tampil; yang terakhir dihitung dari mutasi kredit akun kas dan bank di buku besar dengan pemindahan antarrekening dikeluarkan (K-41, RUL-32, PB-03). Total pengeluaran bulan sama dengan jumlah empat minggu bila bulan itu memuat mutasi kas; selain itu dipakai turunan lama. Jumlah ini **lebih besar** dari turunan lama pada buku besar nyata (selisih Rp 4,11 M untuk Februari–November 2026) karena turunan lama mengurangkan setoran non-invoice (penyertaan modal, pembukaan blokir) dari "pengeluaran" (K-49). Realisasi **per baris anggaran** tetap "—" dan menyusul saat Jurnal dapat memberi lawan akun tiap pembayaran. Selama dokumen berstatus Draf atau Diajukan, layar anggaran kas, Laporan Kas Mingguan, dan dasbor menampilkan proyeksi saja beserta keterangan sebabnya.
- FR-23c **Menutup dan membuka kembali**: dokumen berstatus Disetujui dapat ditutup oleh **GAF Manajer atau Direktur** (salah satu sudah cukup, tidak harus keduanya seperti pada persetujuan — K-21), dengan catatan penutupan opsional. Dokumen berstatus Ditutup hanya dapat dibuka kembali oleh **Direktur**, dengan alasan yang wajib diisi; dokumen kembali ke status Disetujui. Keduanya tercatat di log audit (FR-45).

### M4 Persetujuan
- FR-24 Anggaran tahunan: pengajuan → GAF Manajer → Direktur, berurutan (§4).
- FR-25 Anggaran kas: pengajuan → GAF Manajer dan Direktur secara paralel (§4); status Disetujui bila keduanya menyetujui (K-12).
- FR-26 Penolakan wajib beralasan dan mengembalikan ke Penyusun; riwayat tidak dapat diubah.
- FR-27 Dokumen yang diajukan terkunci sampai diputuskan.
- FR-28 **[Celah]** **Notifikasi saat status dokumen berubah** (K-32): dikirim lewat **surel** pada R1. *Keadaan terbangun:* surel dikirim langsung setelah transaksi **tanpa percobaan ulang** — bila gagal, notifikasi ditandai gagal dan lonceng dalam aplikasi menjadi jalur cadangan. Pengingat dikirim sekali per dokumen per penyetuju setelah dua hari kerja, tanpa pengulangan dan **tanpa mengenali hari libur nasional**. WhatsApp tetap ditunda — pengajuan ke penyetuju, keputusan setuju/tolak ke penyusun, pengingat dokumen yang menunggu lebih dari 2 hari kerja, serta pemberitahuan penutupan dan pembukaan kembali. Notifikasi dalam aplikasi (lonceng) menyertai surel. Saluran **WhatsApp ditambahkan kemudian** **[R2]**, memakai antarmuka pengirim yang sama sehingga tidak mengubah modul lain.
- FR-29 Perubahan pada dokumen berstatus Berlaku dilakukan langsung oleh penyusun dan tercatat di log audit, tanpa persetujuan ulang, sampai dokumen Ditutup (K-24).

### M5 Realisasi dari Mekari Jurnal
- FR-30 Semua data realisasi dan daftar akun diambil **hanya lewat MCP tool domain bernama** (K-03).
- FR-31 Realisasi **akrual** per akun per bulan (laba rugi) untuk membandingkan dengan M2.
- FR-32 Realisasi **penjualan berdasarkan invoice**: nilai invoice penjualan per bulan terbit, per akun/proyek/kategori. Nilai penjualan adalah **total invoice termasuk PPN**, sama dengan dasar penerimaan kas dan piutang sehingga ketiganya sinkron; **Target Penjualan disusun tanpa PPN** (K-53). Porsi PPN tiap invoice tetap disimpan dan ditampilkan sebagai baris terpisah. **Serapan, varians, dan laba memakai penjualan tanpa PPN** (nilai invoice dikurangi PPN) terhadap Target Penjualan (K-54); total invoice termasuk PPN dipakai untuk piutang dan perbandingan dengan Penerimaan Kas.
- FR-33 Realisasi **penjualan berdasarkan penerimaan kas**: pembayaran piutang yang diterima per bulan.
- FR-34 Realisasi **kas** (penerimaan dan pengeluaran, saldo bank) untuk membandingkan dengan M3, ditautkan ke baris anggaran kas.
- FR-35a Daftar **piutang dan hutang terbuka (aging)** per akhir tahun ditarik dari Jurnal sebagai dasar penerimaan dan pembayaran awal tahun pada anggaran kas tahunan (FR-14e, FR-14f). **Potret piutang dan hutang diambil per 31 Desember setelah tutup buku** (K-52); jalur MCP hanya mengembalikan posisi terbuka saat ditarik. Penarikan sebelum tanggal itu tetap diizinkan tetapi layar dan jawaban API memuat **peringatan** "posisi per tanggal tarik, bukan 31 Desember", sama dengan peringatan potret kewajiban (K-38).
- FR-35 Realisasi **CAPEX** (perolehan aset) dari data aset tetap di Jurnal.
- FR-36 Sinkron terjadwal dan manual; menampilkan waktu sinkron dan status; data realisasi hanya-baca.
- FR-36a **[R2]** **Impor CSV buku besar sebagai jalur cadangan** (K-27). Bila akses MCP Jurnal tertutup atau terganggu, realisasi dapat diisi dari berkas **CSV buku besar** yang diekspor dari Mekari Jurnal, dengan alur: (1) ekspor buku besar seluruh akun untuk periode tertentu dari Jurnal; (2) unggah berkas ke HiBudget, yang menyimpannya sebagai lampiran impor beserta pengunggah dan waktunya; (3) **pemetaan kolom** (Tanggal, No. Transaksi, Kode Akun, Nama Akun, Keterangan, Debit, Kredit, Produk/Proyek, Tag/Lokasi) yang dapat disesuaikan bila format ekspor berubah; (4) **pratinjau dan validasi**: keseimbangan debit–kredit, periode tercakup, akun tidak dikenal, dan baris ganda; (5) **terapkan**. Dari buku besar dihitung realisasi akrual per akun, penjualan basis invoice (akun 4-xxxxx), penerimaan kas (mutasi akun kas/bank), saldo bank, dan perolehan CAPEX. Impor dilakukan oleh GAF Manajer, Asisten Manajer Finance, atau Admin, dan tercatat di log audit beserta riwayat impor.
- FR-36b **[R2]** **Penandaan sumber data**: setiap layar realisasi menampilkan sumber data yang sedang dipakai — **MCP Jurnal** atau **Impor CSV** — beserta periode dan waktu pembaruannya. Begitu MCP tersedia kembali, sinkronisasi otomatis mengambil alih dan hasil impor menjadi riwayat.
- FR-37 Bila MCP belum tersedia, modul ini nonaktif dan fitur lain tetap berjalan. *Keadaan terbangun (Sprint 12):* MCP Jurnal sudah terbit sebagai connector **mekari-halotec** (hanya-baca) dan `JurnalGatewayMcp` terisi (US-76 … US-78). **MCP dianggap tersedia hanya bila alamat dan token terpasang di server**; bila salah satunya kosong, atau token ditolak, atau server tak terjangkau, layar menampilkan mode cadangan seperti sebelumnya dan impor CSV (FR-36a) tetap menjadi jalur pengisian. Pesan di layar memakai bahasa pengguna — tanpa nama variabel, alamat, token, maupun kode acuan (K-42). Saat tersedia, lencana sumber menampilkan "MCP tersedia — sinkron otomatis" dan tombol "Sinkronkan sekarang" aktif. Hasil sinkron pertama dibandingkan dengan potret CSV satu bulan sebelum dipercaya (lihat catatan di SRS-I02).
- FR-37a **Tag proyek pada sinkronisasi** *(usulan Sprint 15, K-60)*. Sinkronisasi membaca **tag transaksi Jurnal** pada invoice penjualan dan transaksi biaya, lalu mencocokkannya dengan kode proyek (FR-03a). Tag menjadi **cara utama** mengenali proyek pada transaksi baru; **pemetaan produk (FR-03, K-16) dipertahankan** untuk invoice lama dan sebagai cadangan bila tag kosong. Layar Sinkronisasi menampilkan daftar tag beserta jumlah transaksi penjualan dan biayanya, menandai tag yang **belum terdaftar** sebagai kode proyek (tag lama yang belum dirapikan, atau tag bukan proyek seperti nama PIC), dan **tidak menghentikan** sinkronisasi karenanya. Transaksi tanpa tag tetap tersimpan dan dihitung pada total, tetapi tidak muncul pada rincian per proyek.

### M6 Dasbor & laporan
- FR-38 Anggaran vs realisasi per akun × bulan; serapan (%) dan varians (nilai, %).
- FR-39 Laporan penjualan: anggaran per kategori vs realisasi invoice vs realisasi kas, per bulan.
- FR-40 Laporan kas: proyeksi vs realisasi, saldo akhir, pengeluaran di luar anggaran.
- FR-41 Laporan laba rugi anggaran dan realisasi berdampingan (format `IS (Rp)`).
- FR-42 Ekspor Excel dan PDF.
- FR-43 **Ambang serapan** (K-23): serapan **di bawah 70% ditandai merah**, **70%–90% kuning**, dan **di atas 90% hijau**. Pembanding mengikuti **periode yang dipilih** pada dasbor (FR-57) atau rentang bulan pada layar Anggaran vs Realisasi. **Peringatan** ditampilkan bila serapan **di bawah 50%**. Tidak ada pagu yang memblokir: HiBudget hanya menandai, karena pengeluaran terjadi di Mekari Jurnal dan HiBudget hanya membaca realisasi (BR-04, BR-26).
- FR-46 **Dasbor** terdiri dari empat bagian berurutan: (1) Penjualan, (2) Biaya dan laba — HPP terpisah dari operasional, (3) Kas dan CAPEX, (4) Status dokumen. Seluruh isi dasbor (kecuali Status dokumen) mengikuti **filter periode** (FR-57).
- FR-47 Bagian **Penjualan**: empat indikator — (1) **Target Penjualan** tahun anggaran (satu nilai dari Direktur) beserta status dokumen dan **blok pencapaian bertingkat** (FR-08a) — bila target kosong tampil "Target belum diisi"; (2) **Penjualan** = realisasi akrual, yaitu invoice yang **terbit** pada periode berjalan; (3) **Penerimaan Kas** = seluruh kas yang diterima pada periode, ditampilkan sebagai **tiga angka**: dari **invoice terbit tahun berjalan**, dari **invoice terbit tahun lalu**, dan **total** (K-35, K-56); (4) **piutang terbuka** akhir periode. Grafik batang per bulan memuat empat deret: rencana penjualan (nilai proyek), penjualan (invoice terbit), kas dari invoice tahun ini, dan kas dari invoice tahun lalu. Kartu per kategori penjualan (Carry Over / Berkontrak / Committed Work) menampilkan **rencana penjualan (nilai proyek)** periode, invoice, dan kas; persentase penyerapan hanya terhadap Target Penjualan tahunan (K-56), bukan per kategori; dengan tautan ke layar Penjualan: Invoice vs Penerimaan Kas.
- FR-48 Bagian **Biaya dan laba** memisahkan **HPP (biaya proyek, akun 5-xxxxx)** dari **Beban Operasional (akun 6-xxxxx)** (K-17). Masing-masing punya indikator realisasi dengan anggaran dan serapan, grafik anggaran vs realisasi per bulan, dan tabel **per kelompok akun** (anggaran, realisasi, serapan). Kelompok HPP: Purchasing, Freight In, Wages and Salaries, Income Tax (PPh 22/23), Project Expenses, Maintenance Expenses. Kelompok operasional: Marketing, Traveling, Employment, GAF, Medan Office, Jakarta Office.
- FR-49 Dasbor menampilkan **laba kotor** (penjualan invoice − realisasi HPP) dan **laba operasional** (laba kotor − realisasi beban operasional) beserta anggarannya, serta rasio HPP dan beban operasional terhadap penjualan; nilai negatif diberi penanda.
- FR-50 Bagian **Kas dan CAPEX**: grafik saldo kas akhir bulan proyeksi (anggaran kas) vs realisasi (saldo bank di Jurnal), indikator saldo kas terakhir beserta selisih terhadap proyeksi, dan indikator CAPEX (anggaran vs perolehan aktual dari Jurnal).
- FR-51 Bagian **Status dokumen** (tidak terpengaruh filter periode): status Anggaran Tahunan dan setiap Anggaran Kas bulanan (Draf, Diajukan, Disetujui, dst.).
- FR-52 **Pesan kontekstual menurut peran** di atas dasbor: penyetuju melihat jumlah dokumen yang menunggu persetujuannya dengan tautan ke Kotak Persetujuan; Asisten Manajer Finance melihat dokumen yang masih draf; Staff Finance melihat cakupan akun/lokasinya dan pengingat bahwa realisasi tidak diinput di HiBudget.
- FR-53 **Keadaan tanpa data**: bila realisasi belum ada (anggaran masih penyusunan) atau MCP Jurnal tidak tersedia, dasbor tetap menampilkan anggaran periode, kolom realisasi bertanda "—", disertai pemberitahuan; tidak ada angka realisasi yang digambar (FR-37).
- FR-57 **Filter periode dasbor** berlaku serempak untuk semua bagian dan grafik. Pilihan: **1 Tahun** (bawaan), Kwartal 1–4, Semester 1, Semester 2. Periode aktif selalu tertulis pada judul dasbor dan penanda di bawah judul. Anggaran dijumlahkan untuk seluruh bulan dalam periode; realisasi hanya untuk bulan yang datanya sudah tersedia dari Jurnal, dan serapan/persentase dihitung terhadap anggaran periode penuh (khusus penjualan: serapan year-to-date terhadap Target Penjualan tahunan, K-56). Bila periode hanya sebagian terealisasi, atau belum ada realisasi sama sekali, dasbor memberi pemberitahuan dan menampilkan "—" pada angka realisasi. Piutang terbuka dihitung sampai akhir periode; saldo kas menunjukkan bulan terakhir yang terealisasi dalam periode.
- FR-54 Layar **Anggaran vs Realisasi**: tabel per akun dengan filter periode (bulan awal–akhir), kelompok akun dapat dibuka/ditutup, kolom anggaran, realisasi, varians, serapan; ditutup dengan Laba (Rugi) Operasional. Layar ini juga memiliki **mode presentasi** seperti Anggaran Tahunan (FR-14c): tabel satu layar penuh tanpa menu, dengan pemilih periode dan tombol keluar pada baris alat.
- FR-55 Layar **Penjualan: Invoice vs Penerimaan Kas**: per kategori — rencana penjualan (nilai proyek), invoice, kas, piutang akhir periode (invoice − kas) per bulan; ditutup bagian **Penerimaan Kas** yang memisahkan pembayaran invoice tahun lalu dan pembayaran invoice tahun ini, total penerimaan kas, dan penjualan (invoice terbit tahun ini) sebagai pembanding (K-35, K-51); grafik total; tabel rincian per proyek (dari produk Jurnal) dengan invoice dan kas, serta **invoice terhadap nilai proyek** (Σ invoice tanpa PPN ÷ nilai proyek) per proyek dan per kategori untuk proyek yang tertaut ke Jurnal; proyek belum tertaut tampil "belum tertaut ke Jurnal" (K-56). Penerimaan Kas tiga angka seperti FR-47.
- FR-55a **Realisasi dan margin per proyek** *(usulan Sprint 15, K-60)*. Dari tag proyek, laporan Penjualan dan layar Proyek & Kategori menampilkan per proyek: **nilai proyek, invoice tanpa PPN, HPP rencana, HPP realisasi, margin rencana, dan margin realisasi** (= invoice tanpa PPN − HPP realisasi; persen terhadap invoice). Proyek yang belum punya transaksi bertag tampil "belum ada transaksi bertag"; pembagi nol tampil "—".
- FR-56 Layar **Laporan Kas Mingguan**: pilih bulan, lalu tampilkan **baris yang sama dengan lembar Anggaran Kas Mingguan** (saldo awal, tiap baris penerimaan dan pengeluaran beserta sumbernya — ANGGARAN, JURNAL, atau MANUAL — total kas tersedia, total penerimaan, total pengeluaran, dan saldo akhir). Untuk setiap minggu dan untuk total bulan ditampilkan tiga kolom: **Proyeksi** (anggaran kas yang disetujui), **Realisasi** (dari Jurnal menurut tanggal transaksi), dan **Selisih**. Selisih diberi warna menurut arahnya: pada penerimaan, realisasi di bawah proyeksi ditandai merah; pada pengeluaran, realisasi di atas proyeksi ditandai merah. Layar dilengkapi grafik saldo akhir mingguan, ringkasan bulan, dan **mode presentasi** (FR-14c).

### M7 Pengguna & peran
- FR-44 Login memakai **akun lokal** HiBudget: surel dan kata sandi (K-37). SSO tidak termasuk lingkup v1.0. Akses ditentukan oleh **dua hal**: **peran** (§3) dan **cakupan** (K-30).
- FR-44a **Cakupan pengguna** (K-30): setiap pengguna wajib memiliki satu cakupan — **Semua unit**, **Kantor Medan**, atau **Kantor Jakarta** — yang disimpan pada pengguna, bukan diturunkan dari perannya. Peran menentukan tindakan yang boleh dilakukan; cakupan menentukan akun mana yang boleh disentuh. Pengguna bercakupan kantor hanya dapat mengisi akun berlokasi sama; **akun bersama** (pembelian, marketing, GAF) hanya dapat diisi pengguna bercakupan Semua unit (FR-05a). Cakupan ditetapkan dan diubah oleh Admin atau Direktur, dan perubahannya tercatat di log audit.
- FR-44b **Administrasi pengguna**: menambah pengguna (nama, surel, peran, cakupan), mengubah peran dan cakupan, serta menonaktifkan dan mengaktifkan kembali pengguna. Surel harus sah dan belum terdaftar. Layar memperingatkan bila ada **peran tanpa pengguna aktif**, karena dokumen tidak dapat berjalan bila peran penyusun atau penyetuju kosong.
- FR-44d **Kata sandi tidak ditetapkan Admin.** Pengguna baru berstatus **Menunggu aktivasi** dan menerima **tautan undangan** lewat surel; pengguna sendiri menetapkan kata sandinya saat aktivasi, sehingga Admin tidak pernah mengetahui kata sandi siapa pun. Tautan berlaku 72 jam dan dapat dikirim ulang. Untuk pengguna aktif tersedia **Setel ulang kata sandi** yang mengirim tautan, bukan kata sandi. Syarat kata sandi dan penyimpanannya ditetapkan di SRS (SRS-S01).
- FR-44e **Lihat/sembunyikan kata sandi** (K-43): setiap isian kata sandi — layar Masuk, Aktivasi akun, dan Setel ulang kata sandi (termasuk isian pengulangan) — memiliki tombol untuk menampilkan atau menyembunyikan yang diketik. Bawaannya tersembunyi; tiap isian diatur sendiri; menekan tombol tidak mengubah isinya.
- FR-44f **Tampilan layar akses** (K-44): kelima layar akses memakai tata letak yang sama. **Panel merek** berlatar gelap dengan motif jalur sirkuit, tulisan HiBudget, judul **"Rencanakan, Pantau, Kendalikan."**, kalimat "Perencanaan dan pengendalian anggaran PT Halotec Indonesia, terhubung dengan Mekari Jurnal.", dan nama perusahaan. **Panel isian** berlatar terang dengan logo HALOTEC, judul layar, dan borang. Di layar sempit (≤ 900 px) panel merek menjadi pita ringkas di atas borang: hanya tulisan HiBudget dan judul.
- FR-44g **Syarat kata sandi ditandai langsung** (K-44): pada Aktivasi akun dan Setel ulang ditampilkan dua syarat — **Minimal 12 karakter** dan **Kedua kata sandi sama** — yang berubah hijau begitu terpenuhi. Tombol simpan tampak redup sampai keduanya terpenuhi; bila ditekan lebih dulu, syarat yang belum terpenuhi disebutkan. Tombol pada Aktivasi berlabel **Simpan dan aktifkan**, pada Setel ulang **Simpan kata sandi**.
- FR-44c **Direktur adalah Super User** (K-31): seluruh menu dan seluruh tindakan terbuka baginya, termasuk menyusun anggaran, mengelola master dan pengguna, serta memicu sinkronisasi. Urutan persetujuan tetap ditegakkan: Direktur tidak dapat menyetujui tahap yang menjadi kewenangan GAF Manajer.
- FR-45 Log audit atas perubahan anggaran, persetujuan, dan sinkron.

## 8. Target penjualan: empat kategori (K-07, K-26)

| Kategori | Definisi | Contoh |
| :--- | :--- | :--- |
| **Carry Over** | Penjualan tahun anggaran yang berasal dari proyek **tahun-tahun sebelumnya**, bisa lebih dari satu tahun ke belakang | Proyek mulai 2024, masih menghasilkan penjualan di 2026 |
| **Proyek Tahun Ini — Berkontrak** | Proyek tahun berjalan yang **sudah ada kontrak** | Kontrak sudah ditandatangani |
| **Proyek Tahun Ini — Committed Work** | Proyek tahun berjalan yang **belum berkontrak tetapi hampir pasti diperoleh** (mis. kelanjutan pekerjaan pelanggan lama) | Pekerjaan maintenance yang mulai semester 2 |
| **Leads** | Peluang yang **masih dalam proses penjualan** (tender, penawaran, prospek). Berbeda dari Committed Work: keyakinannya lebih rendah dan bergantung hasil proses penjualan | Tender autogate terminal baru |

Istilah resmi (disetujui pemilik produk, K-33): **"Contracted Work" (Pekerjaan Berkontrak)** berpasangan dengan **"Committed Work" (Pekerjaan Komit)**, serta **"Leads"** untuk peluang yang masih dalam proses penjualan.
- BR-09 Satu proyek hanya masuk satu kategori pada satu waktu.
- BR-10 Leads atau Committed Work yang akhirnya berkontrak **dipindahkan** ke Berkontrak dengan jejak di log audit; nilai proyeknya ikut berpindah antarkategori (K-26, K-55). Leads yang kalah tender dipindahkan keluar atau nilainya diturunkan oleh penyusun.
- BR-11 Rencana penjualan bulanan = Σ nilai proyek Carry Over + Berkontrak + Committed Work (**Leads tidak diproyeksikan**, K-55). **Target Penjualan** adalah angka tersendiri dari Direktur; selisihnya terhadap nilai proyek terdaftar ditampilkan sebagai pencapaian (FR-08a), bukan dibagi ke kategori.
- BR-11a *(usulan Sprint 15, K-58)* Rencana HPP bulanan = Σ HPP proyek Carry Over + Berkontrak + Committed Work (**Leads tidak diproyeksikan**) **+ HPP umum** (manual). Laba kotor rencana = rencana penjualan − rencana HPP. Margin proyek = nilai proyek − HPP proyek; pembagi nol tampil "—".

## 9. Aturan bisnis

- BR-01 Satu tahun anggaran punya tepat satu versi Berlaku.
- BR-02 Dokumen yang sudah diajukan tidak dapat disunting sampai ditolak atau dibuka kembali.
- BR-03 Basis anggaran tahunan **akrual** (sesuai sistem akuntansi HALOTEC); basis anggaran kas **kas**.
- BR-04 Daftar akun dan seluruh realisasi bersumber dari Mekari Jurnal dan tidak dapat diubah di HiBudget. Memperbarui salinan COA dari berkas ekspor Jurnal (FR-02a) tidak melanggar aturan ini.
- BR-05 Penjualan direalisasikan dalam dua basis yang selalu ditampilkan berdampingan: **invoice** dan **penerimaan kas**.
- BR-06 Saldo akhir kas = saldo awal + penerimaan − pengeluaran.
- BR-07 Penolakan wajib alasan.
- BR-08 **Mata uang tunggal: Rupiah** (K-34). Laporan keuangan HALOTEC juga tersedia dalam Euro, tetapi HiBudget tidak menganggarkan maupun melaporkan dalam Euro; tidak ada konversi kurs di dalam aplikasi.
- BR-12 Serapan = realisasi ÷ anggaran; **serapan penjualan = penjualan tanpa PPN year-to-date ÷ Target Penjualan tahunan** (K-56), sedangkan varians penjualan bulanan dibandingkan dengan rencana proyek bulan itu; varians biaya = anggaran − realisasi; varians penjualan = realisasi − anggaran **[Asumsi]**. Untuk penjualan, realisasi yang dipakai adalah **penjualan tanpa PPN** (K-54).
- BR-12a **Tampilan angka.** Seluruh nilai Rupiah ditulis **utuh tanpa pembulatan ke ribuan atau juta** (K-50) dan diberi **pemisah ribuan titik** dengan pola `#.###` (mis. `250.000.000`), termasuk **saat diketik pada isian angka**: isian memformat sendiri sambil diketik dan menerima angka berformat saat disimpan. Isian kosong berarti nol.
- BR-14 **Tidak ada input realisasi di HiBudget** (K-14). Seluruh realisasi (biaya, penjualan, kas, CAPEX) datang dari Jurnal; HiBudget hanya menerima input anggaran tahunan dan anggaran kas.
- BR-15 **HPP** = akun kelompok 5-xxxxx; **Beban Operasional** = akun kelompok 6-xxxxx (K-17). Keduanya ditampilkan dan dianalisis terpisah di dasbor. Anggaran HPP = HPP proyek + HPP umum (BR-11a).
- BR-16 Laba kotor realisasi = penjualan realisasi **basis invoice tanpa PPN** (K-54) − realisasi HPP; laba operasional = laba kotor − realisasi beban operasional (basis akrual). Penerimaan kas tidak dipakai untuk laba.
- BR-17 Piutang terbuka = piutang awal tahun + invoice yang terbit − seluruh kas diterima (kedua komponen), bersumber dari Jurnal.
- BR-30a Pemisahan penerimaan kas dihitung dari **tahun pada invoice yang dilunasi**: tiap penerimaan pembayaran di Jurnal menunjuk nomor invoice, sehingga pembayaran atas invoice tahun-tahun sebelumnya dapat dipisahkan dari pembayaran atas invoice tahun berjalan.
- BR-30 **Penjualan dan penerimaan kas adalah dua ukuran berbeda** (K-35, K-51). Istilah "pendapatan" dan "omzet" tidak dipakai lagi pada layar untuk kedua ukuran ini; "Target Penjualan" menggantikan "Anggaran Pendapatan". "Pendapatan Lain" (akun 8-xxxxx) tetap karena bukan penjualan. **Penjualan** = nilai invoice yang terbit pada tahun berjalan (akrual, akun 4-xxxxx). **Penerimaan Kas** = seluruh kas yang diterima pada tahun berjalan, berasal dari dua sumber: pembayaran invoice tahun-tahun sebelumnya (penjualannya sudah diakui tahun terbit) dan pembayaran invoice tahun berjalan. Pembayaran invoice tahun berjalan **tidak sama dengan** total invoice tahun berjalan, karena sebagian baru dibayar tahun berikutnya. Keduanya ditampilkan berdampingan dan tidak pernah dijumlahkan.
- BR-18 Penerimaan kas suatu tahun anggaran berasal dari **dua sumber**: pembayaran invoice yang terbit pada tahun-tahun sebelumnya (penjualannya sudah diakui pada tahun terbit) dan pembayaran invoice yang terbit pada tahun berjalan. Anggaran kas tahunan **tidak dapat diturunkan hanya** dari target penjualan tahun berjalan.
- BR-19 Hal yang sama berlaku pada pengeluaran: kewajiban akhir tahun sebelumnya dibayar pada tahun berjalan, dan kewajiban akhir tahun berjalan dibayar pada tahun berikutnya.
- BR-20 Saldo piutang dan hutang akhir tahun pada anggaran kas tahunan menjadi saldo awal tahun anggaran berikutnya.
- BR-21 Anggaran kas mingguan bersifat dinamis: status Disetujui tidak mengunci dokumen; yang mengunci adalah status Ditutup (K-20).
- BR-22 Realisasi kas suatu bulan hanya ditarik dari Jurnal bila dokumen anggaran kas bulan itu berstatus Disetujui atau Ditutup.
- BR-23 Hanya Direktur yang dapat membuka kembali anggaran kas yang sudah ditutup; alasan wajib dicatat.
- BR-24 Anggaran tahunan mengikuti aturan yang sama dengan anggaran kas: status Berlaku tidak mengunci dokumen; yang mengunci adalah status Ditutup, dan hanya Direktur yang dapat membuka kembali (K-24).
- BR-25 Realisasi akrual suatu tahun anggaran hanya ditarik dari Jurnal bila dokumen anggaran tahunan berstatus Berlaku atau Ditutup.
- BR-26 HiBudget tidak dapat memblokir pengeluaran yang melebihi anggaran; pengendalian pagu, bila diperlukan, dilakukan di luar HiBudget (proses persetujuan pembelian atau Mekari Jurnal). HiBudget menandai dan melaporkan (K-23).
- BR-27 Impor CSV hanya menulis **data realisasi**; anggaran tidak pernah diubah oleh impor, dan HiBudget tetap tidak pernah menulis ke Jurnal (K-03, BR-14).
- BR-28 Impor ulang untuk periode yang sama **mengganti** realisasi periode tersebut, bukan menambahkannya, sehingga impor berulang tidak menggandakan angka.
- BR-29 Buku besar tidak memuat **daftar piutang terbuka per invoice**. Selama mode cadangan, saldo piutang awal pada anggaran kas tahunan diisi manual atau dari ekspor *Aged Receivables* terpisah, dan layar menandai keterbatasan ini.
- BR-13 Baris anggaran kas dari anggaran tahunan tidak boleh melebihi nilai anggaran tahunan akun tersebut tanpa penanda "di luar anggaran" **[Asumsi]**.

## 10. Integrasi dan kebutuhan non-fungsional

| Sistem | Arah | Cara | Status |
| :--- | :--- | :--- | :--- |
| Mekari Jurnal (milik HALOTEC) | Baca: akun, laba rugi, invoice, penerimaan, kas/bank, aset tetap | MCP tool domain bernama | MCP **sedang dikembangkan**; pemilik produk akan memberi kabar |

Tool MCP didefinisikan di SRS setelah MCP tersedia. Keharusan data dari Jurnal: daftar piutang dan hutang terbuka (aging) per akhir tahun, tag/pusat biaya (Q-05 terjawab: tersedia),
produk dan kategori produk pada baris invoice (dasar tautan ke master proyek HiBudget, K-16).

- NFR-01 Antarmuka Bahasa Indonesia; format angka/tanggal Indonesia.
- NFR-02 Puluhan pengguna **[Asumsi]**.
- NFR-03 Audit lengkap perubahan data dan keputusan.
- NFR-04 Data keuangan hanya untuk pengguna berwenang; rahasia tidak disimpan di repo.
- NFR-05 Selaras dokumen: mockup → PRD → SRS (K-01); teknologi ditetapkan di SRS.
- NFR-07 **Angka uang ditampilkan utuh** (K-50): seluruh nilai Rupiah di layar, ekspor, dan grafik ditulis penuh dengan pemisah ribuan titik (mis. `29.700.800.000`), tanpa singkatan juta ("jt") atau miliar ("M") dan tanpa pembulatan tampilan. Sumbu grafik dan isian angka mengikuti aturan yang sama; isian menerima Rupiah penuh.
- NFR-06 **Tanpa kode acuan bagi pengguna** (K-42): kode dokumen (`FR-`, `NFR-`, `BR-`, `K-`, `RUL-`, `SRS-`, `US-`, `PB-`, `Q-`, dan sejenisnya) tidak muncul pada layar, pesan, notifikasi, maupun berkas ekspor. Penelusuran tetap ada di dokumen, kode sumber, dan commit.

## 11. Pertanyaan terbuka

Pertanyaan rancangan awal **Q-01 … Q-22 seluruhnya tertutup** dan tercatat sebagai keputusan K-01 … K-37.
Pembangunan Sprint 1–9 memunculkan pertanyaan baru. Tidak ada yang memblokir — semuanya dikerjakan dengan
asumsi tertulis yang tercatat di `issues/2026-12-1x_pertanyaan-po-sprint-N.md`.

**Q-23 … Q-26 sudah diputuskan pemilik produk pada 13 Desember 2026** dan menjadi K-38 … K-41; rinciannya
ada di `decisions/2026-12-13_Keputusan_Tertunda_Q23-Q26.md`. Pekerjaan yang timbul dari K-38, K-39, dan K-41
tercatat sebagai cerita perbaikan di `planning/Backlog_Perbaikan_HiBudget.md`. Sisanya di bawah masih terbuka.

| No | Pertanyaan | Perilaku sekarang | Asal |
| :--- | :--- | :--- | :--- |
| ~~Q-23~~ | **Hitung ganda Januari.** | **Ditutup (K-38)**: saldo neraca menang — nilai Januari pada D2 dinolkan untuk akun yang punya saldo di D1; potret wajib per 31 Desember setelah tutup buku | Sprint 5, 6 |
| ~~Q-24~~ | **Prioritas sumber realisasi.** | **Ditutup (K-39)**: sinkron dan impor hanya mengganti bulan yang benar-benar dikembalikan sumbernya; bulan lain tidak pernah dikosongkan | Sprint 7, 9 |
| ~~Q-25~~ | **Cakupan hak lihat Dasbor.** | **Ditutup (K-40)**: dipertahankan terbuka — seluruh pengguna yang boleh melihat anggaran melihat angka perusahaan; pembatasan cakupan tetap berlaku untuk penyuntingan. Tanpa perubahan kode | Sprint 4, 8 |
| ~~Q-26~~ | **Realisasi kas mingguan per baris dan per minggu.** | **Ditutup (K-41)**: bertahap — pengeluaran **per minggu** dihitung dari mutasi akun kas/bank di buku besar; rincian **per baris** menunggu MCP | Sprint 8 |
| **Q-27** | **Pembangkitan ulang baris kas mingguan menimpa sel turunan yang sudah disunting pengguna.** Haruskah sel yang sudah disunting dipertahankan? | Ditimpa | Sprint 6 |
| **Q-28** | **Akun neraca pembentuk D1**: PPN tidak dinetokan, dan akun `2-11` dipakai hanya bila umur hutang kosong. Satu proyek juga hanya boleh dipetakan ke satu produk Jurnal. | Sesuai asumsi di atas | Sprint 5, 7 |
| **Q-29** | **Perlakuan impor CSV**: baris identik hanya diperingatkan (berkas nyata memuat 15 baris identik yang sah), akun baru dibuat otomatis, dan periode ditimpa utuh termasuk bulan awal/akhir yang tidak genap. | Sesuai asumsi di atas | Sprint 9 |
| Q-30 | **Rekonsiliasi buku besar terhadap neraca saldo** saat impor (SRS-I08) belum dikerjakan. | Belum ada | Sprint 9 |
| ~~Q-31~~ | **Nama tool domain MCP Jurnal** (SRS-I02). | **Ditutup (Sprint 12)**: pemetaan metode → tool connector mekari-halotec ditetapkan di SRS-I02 | Sprint 7 |
| Q-32 | **Temuan berkas ekspor Jurnal** (tujuh butir: total buku besar terpotong, toleransi rekonsiliasi Rp 5, tanda saldo kewajiban, ±10% penerimaan tanpa tahun pada nomor invoice). Empat usulannya mengubah backlog atau SRS. | Diasumsikan dan dicatat di PR | Sprint 1 |
| Q-33 | **Rapian kecil**: lonceng notifikasi belum ada di mockup, tombol dialog tutup berlabel "Simpan", pemilih tahun belum ada. | Mockup rev. 1 menutup dua yang pertama; pemilih tahun sudah dibangun (PB-04) | Sprint 4, 8 |
| ~~Q-34~~ | **Akun yang tidak lagi ada di ekspor Daftar Akun Jurnal.** | **Ditutup (K-47)**: tidak dinonaktifkan, dibiarkan seperti sekarang | Impor COA, 15 Des |
| ~~Q-35~~ | **Invoice pada realisasi memakai total termasuk PPN.** | **Ditutup (K-53)**: Target Penjualan tanpa PPN; Penjualan (invoice) **termasuk PPN** agar sinkron dengan Penerimaan Kas. Tanpa perubahan kode pada pengambilan invoice | Sprint 12 |
| ~~Q-36~~ | **Umur piutang dan hutang dari MCP memakai posisi saat sinkron**, bukan posisi pada tanggal potret. | **Ditutup (K-52)**: potret hanya setelah tutup buku 31 Desember; penarikan lebih awal diberi peringatan | Sprint 12 |
| ~~Q-37~~ | **Pengeluaran kas menurut buku besar tidak sama dengan turunan saldo bank.** | **Ditutup (K-49)**: turunan lama **tidak dihapus**; RUL-32 dipakai apa adanya dan turunan lama tetap untuk bulan tanpa mutasi kas. Baris "penerimaan lain" tidak ditambahkan | PB-03, 13 Des |
| ~~Q-38~~ | **Akibat K-48 pada sisi kas.** Penerimaan pembayaran dari pelanggan mencakup PPN, sehingga penerimaan kas (kas diterima), penagihan, dan piutang tidak lagi sebanding dengan penjualan tanpa PPN. Bagaimana PPN diperlakukan pada penerimaan kas, rencana invoice, dan piutang awal tahun? | **Ditutup (K-53)**: Penjualan, Penerimaan Kas, penagihan, dan piutang semuanya **termasuk PPN**; hanya Target Penjualan tanpa PPN | K-48 |
| Q-40 | **Akun PPN keluaran baku.** Impor CSV membaca PPN dari kredit akun `2-12100`; belum ditetapkan apakah itu akun baku atau perlu pemetaan akun per perusahaan. CSV tanpa akun itu memberi peringatan dan PPN dicatat 0. | Memakai `2-12100` (SRS-I02, RUL-20) | Sprint 13 |
| Q-41 | **Membedakan "tanpa PPN" dari "belum terisi".** Kolom `tax_amount` bawaan 0, sehingga bulan yang punya invoice dengan Σ PPN = 0 ditandai "PPN belum terisi" lewat heuristik. Perlukah kolom dapat bernilai kosong? | Heuristik; layar memberi keterangan tanpa memblokir | Sprint 13 |
| Q-42 | **Persen Penerimaan Kas terhadap target pada basis tanpa PPN.** Kas tidak memuat rincian pajak; aplikasi mengonversinya dengan porsi PPN invoice kategori yang sama. Mockup tidak menjelaskan rumusnya. | Pendekatan porsi PPN invoice kategori | Sprint 13 |
| Q-49 | **Jurnal menerima tanda apa saja pada nama tag?** Pola `#Client_Jenis_Nama_Tahun` mengikuti tag yang ada, tetapi batas panjang dan karakter yang diterima Jurnal belum diuji. | Normalisasi FR-03a | Sprint 15 |
| Q-50 | **Tag pada transaksi biaya (HPP).** Perlu dipastikan tim finance memberi tag proyek pada jurnal biaya, bukan hanya invoice penjualan; tanpa itu HPP realisasi per proyek tetap kosong. | Dilaporkan di layar Sinkronisasi | Sprint 15 |
| Q-45 | **Siapa mengisi HPP proyek?** Usulan: sama dengan nilai proyek (Asisten Manajer Finance, GAF Manajer, Direktur). | Usulan di FR-07a | Sprint 15 |
| Q-46 | **HPP yang sudah ada pada dokumen draf 2027.** Usulan: dipertahankan sebagai HPP umum; alternatif: dikosongkan (data uji). Pemecahan 70/30 di mockup hanya ilustrasi. | Dipertahankan | Sprint 15 |
| Q-47 | **Rumus Siklus Kas.** Mockup memakai tiga komponen (biaya → tagihan, tagihan → kas, tempo bayar pemasok); definisi dan sumber data dari Jurnal belum ditetapkan. | Siklus Kas belum dibangun | Sprint 15 |
| Q-48 | **Laporan Berkala (FR-58 … FR-60 hanya ada di mockup)** membutuhkan ekspor PDF Dasbor dan penjadwal surel. Usulan: Sprint 16; FR-nya ditulis ke PRD saat disetujui. | Ditunda | Sprint 15 |
| Q-43 | **Nama lembar Excel penjualan.** Lembar masih bernama "Target Penjualan" padahal isinya kini nilai proyek per proyek (mengganti nama merusak berkas lama). Usul Claude Code: ganti menjadi "Nilai Proyek" pada sprint berikutnya. | Nama lama dipertahankan | Sprint 14 |
| Q-44 | **Hak menambah proyek.** Menambah proyek tetap `kelola_master` (hanya Asisten Manajer Finance), sedangkan GAF Manajer dan Direktur dapat mengubah nilai proyek tetapi tidak menambah proyek. Perlukah hak menambah proyek disamakan? | Tidak diubah | Sprint 14 |
| ~~Q-39~~ | **Target Penjualan (tanpa PPN) dibandingkan dengan Penjualan (termasuk PPN).** | **Ditutup (K-54)**: opsi (a) — serapan dan varians dihitung dari penjualan tanpa PPN; layar tetap menampilkan penjualan termasuk PPN beserta baris PPN | K-53 |

### Celah yang diketahui, di luar pertanyaan di atas

1. **Revisi versi dokumen tahunan** (versi 2 di samping versi 1 Berlaku) belum punya alur; kode memakai pola "versi berlaku, selain itu terbaru" di tiga tempat yang harus diubah bersamaan.
2. **Impor/ekspor Excel** baru mencakup empat tab isian; CAPEX dan Kas Tahunan belum, dan impor tidak membuat akun baru di COA.
3. **Ekspor PDF sederhana**: A4 lanskap, tanpa logo dan tanpa nama penanda tangan; Dasbor belum punya ekspor.
4. **Kesiapan operasi belum lengkap**: belum ada cadangan terjadwal, pemantauan, maupun pembatasan laju pada layar masuk dan lupa kata sandi (SRS-O09).
5. **UAT dengan pengguna sungguhan belum dilakukan**; peragaan baru lewat uji otomatis dan data uji dari ekspor Jurnal 30 November 2026.
6. **Target Penjualan belum ikut tersalin ke versi dokumen baru**: kode belum punya alur versi baru; kolom `sales_target` melekat pada baris dokumen dan harus disalin bila alur itu dibuat (digabung dengan butir 1).
7. **Skrip pengosongan data penjualan lama (US-91) dijalankan manual** (`pnpm -F api db:kosongkan-penjualan -- --tulis`) dan tidak otomatis saat deploy; sampai dijalankan, dokumen draf 2027 masih memuat baris penjualan model lama.

## 12. Sumber data yang diterima

| Berkas | Dipakai untuk |
| :--- | :--- |
| `data/Financial Report s.d April_2026.xlsx` (tab `IS (Rp)`) | Struktur anggaran tahunan (§6) |
| `data/MONTHLY_BUDGET_CASH_2026_v32_2026-10-01_Closing-Sept-Draft-Okt.xlsx` | Contoh anggaran dan realisasi kas bulanan (M3) |
| `data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv` | Buku besar nyata (31/12/2025 saldo awal s.d. 30/11/2026): data uji realisasi, verifikasi aturan turunan, dan dasar pemetaan kolom impor luring **[R2]** |
| `data/jurnal_balance_sheet_2026-11-30.csv` | Neraca: saldo kas awal, piutang, dan **saldo kewajiban** (pajak, BPJS, hutang lain) |
| `data/jurnal_aged_receivable_2026-11-30.csv` | Umur piutang per pelanggan (6 pelanggan, cocok dengan neraca) |
| `data/jurnal_aged_payable_2026-11-30.csv` | Umur hutang — kosong per 30/11/2026 (tidak ada hutang usaha terbuka) |
| `data/jurnal_chart_of_accounts_2026-12-12.xlsx` | Daftar akun nyata (197 akun) beserta kategori: data awal master akun |

Hasil pemeriksaan kolom dan temuannya dicatat di `data/Panduan_Ekspor_Jurnal.md`. Tiga ekspor masih ditunggu:
daftar invoice penjualan beserta produk, umur piutang per nomor invoice, serta daftar produk dan kategori produk.

## Riwayat dokumen

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 0.1 DRAFT | 2026-12-12 | Draf pertama. |
| 0.1 DRAFT (rev. 2) | 2026-12-12 | Menyerap jawaban pemilik produk: 7 peran; alur persetujuan tahunan (berjenjang) dan kas (paralel); kas diturunkan dari anggaran tahunan + manual; basis akrual; pendapatan dua basis (invoice & kas); tiga kategori pendapatan; struktur `IS (Rp)` + CAPEX; contoh anggaran kas. Pertanyaan terbuka disusun ulang. |
| 0.1 DRAFT (rev. 3) | 2026-12-12 | Anggaran kas dipecah mingguan (K-11); anggaran pendapatan per kategori × akun tanpa master proyek (K-09); CAPEX per item aset yang ditambah di HiBudget (K-10); peran diubah menjadi Asisten Manajer Finance / Accounting, lintas unit. |
| 0.1 DRAFT (rev. 4) | 2026-12-12 | Master proyek dipertahankan (memetakan proyek ke kategori pendapatan); status kas Disetujui bila kedua penyetuju menyetujui (K-12); CAPEX tanpa penyusutan; aturan waktu kas dipelihara Asisten Manajer Finance (K-13); tidak ada input realisasi di HiBudget, staf hanya mengisi anggaran (K-14). |
| 0.1 DRAFT (rev. 5) | 2026-12-12 | Staff Finance hanya mengisi akun/lokasi miliknya (K-15); proyek di Jurnal = produk, dikelompokkan sebagai kategori produk, ditautkan ke master proyek HiBudget (K-16). Q-13 dan Q-16 ditutup. |
| 0.1 DRAFT (rev. 6) | 2026-12-12 | Jalur cadangan impor CSV buku besar saat MCP Jurnal tidak tersedia (FR-36a, FR-36b, BR-27–BR-29, K-27). Kategori pendapatan keempat **Leads** ditambahkan, terpisah dari Committed Work, tanpa pencatatan probabilitas; nilai anggaran melekat pada proyek dan ikut berpindah saat kategori diubah (FR-04, FR-04a, BR-10, BR-11, K-26). Laporan Kas Mingguan dirinci per baris seperti lembar anggaran kas, dengan kolom proyeksi, realisasi, dan selisih per minggu (FR-56). Mode presentasi juga pada layar Anggaran vs Realisasi dan Laporan Kas Mingguan (FR-14c, FR-54). Aturan waktu kas dapat ditambah dan dihapus, dengan penanda akun yang belum tercakup (FR-17a, K-25). Ambang serapan ditetapkan (K-23, menutup Q-07) dan siklus status anggaran tahunan disamakan dengan anggaran kas (K-24, menutup Q-06). Peran Manajer Keuangan diganti nama menjadi GAF Manajer, sama dengan penanda tangan lembar anggaran kas (K-22, menutup Q-18). K-21 menutup asumsi siklus kas (tanpa persetujuan ulang, penutupan oleh salah satu penyetuju, penyunting tetap Asisten Manajer Finance). Siklus status anggaran kas mingguan: Disetujui tetap dinamis, Ditutup mengunci, hanya Direktur dapat membuka kembali (FR-23a–FR-23c, BR-21–BR-23, K-20). Review layar Anggaran Tahunan selesai: tujuh tab dengan Laba Rugi di depan dan mode presentasi (FR-14a–FR-14c), keadaan pengisian dan keterangan sumber baris (FR-14i), menambah baris anggaran dari COA Jurnal (FR-06a). Anggaran kas tahunan sebagai tab pada Anggaran Tahunan (FR-14d–FR-14h, BR-18–BR-20, K-18); penagihan invoice tahun berjalan dirinci per invoice dan BPJS/PPh 21 hanya pada akun gaji (K-19). Filter periode dasbor (FR-57). Anggaran Tahunan: tab Laba Rugi menjadi tab pertama dengan susunan `IS (Rp)` seperti Anggaran vs Realisasi, dan mode presentasi (FR-14a–FR-14c). Menyelaraskan PRD dengan mockup: peta layar dan hak akses menu; spesifikasi Dasbor (FR-46–FR-57) termasuk pemisahan HPP dan Beban Operasional (K-17), laba kotor dan laba operasional; layar Anggaran vs Realisasi, Pendapatan Invoice vs Kas, Laporan Kas Mingguan (FR-54–FR-56); tab Anggaran Tahunan (FR-14a); BR-15–BR-17. |
| 1.0 (rev. 10) | 2026-12-13 | Q-23 … Q-26 ditutup oleh keputusan pemilik produk (K-38 … K-41); FR-14f dan FR-23b disesuaikan; cerita perbaikan dicatat di `planning/Backlog_Perbaikan_HiBudget.md`. |
| 1.0 (rev. 11) | 2026-12-14 | Perbaikan setelah review (Sprint 10): layar Masuk/Aktivasi/Setel ulang masuk peta layar; lihat/sembunyikan kata sandi (FR-44e, K-43); kode acuan tidak ditampilkan kepada pengguna (NFR-06, K-42); selaras Mockup v1.0 rev. 2. |
| 1.0 (rev. 21) | 2026-12-21 | **Usulan Sprint 15 lanjutan** (termasuk BR-12a: isian angka berformat `#.###`) (K-59, K-60): FR-03a (kode proyek wajib = tag Jurnal `#Client_Jenis_Nama_Tahun`), FR-37a (sinkron tag), FR-55a (realisasi dan margin per proyek), FR-07a disesuaikan; Q-49 dan Q-50. Selaras Mockup v1.0 rev. 7. |
| 1.0 (rev. 20) | 2026-12-21 | **Usulan Sprint 15 — HPP per proyek** (K-58): FR-07a (baru), FR-04a, FR-06a, FR-13, FR-14a, BR-11a (baru), BR-15; Q-45 … Q-48. Selaras Mockup v1.0 rev. 7 dan SRS v1.0 rev. 21. |
| 1.0 (rev. 19) | 2026-12-20 | **Penyelarasan dengan Sprint 14 terbangun** (K-55 … K-57): FR-04a, FR-08, FR-08a (baru), FR-12 (dihapus), FR-13, FR-14a, FR-06a, FR-47, FR-55, FR-57, BR-10 … BR-12; celah 6–7; Q-43 dan Q-44 ditambahkan dari catatan teknis Sprint 14. Selaras Mockup v1.0 rev. 6 dan SRS v1.0 rev. 20. |
| 1.0 (rev. 18) | 2026-12-18 | **Penyelarasan dengan Sprint 13 terbangun** (kepala dokumen); Q-40 … Q-42 ditambahkan dari catatan teknis Sprint 13 (akun PPN keluaran, "tanpa PPN" vs "belum terisi", persen kas tanpa PPN). Selaras Mockup v1.0 rev. 5 dan SRS v1.0 rev. 19. |
| 1.0 (rev. 17) | 2026-12-17 | Q-39 ditutup (K-54): serapan, varians, dan laba dihitung dari penjualan tanpa PPN terhadap Target Penjualan; layar menampilkan penjualan termasuk PPN dengan baris PPN terpisah (FR-32). Selaras Mockup v1.0 rev. 4. |
| 1.0 (rev. 16) | 2026-12-17 | PPN (K-53, menggantikan K-48): Target Penjualan tanpa PPN, Penjualan (invoice) termasuk PPN agar sinkron dengan Penerimaan Kas; FR-32; Q-35 dan Q-38 ditutup, Q-39 ditambahkan (kesebandingan target vs penjualan). Selaras Mockup v1.0 rev. 4. |
| 1.0 (rev. 15) | 2026-12-17 | Istilah diseragamkan (K-51): Anggaran Pendapatan → **Target Penjualan**, Pendapatan → **Penjualan** (invoice terbit tahun berjalan), Omzet → **Penerimaan Kas**; "Pendapatan Lain" tetap. Layar, menu, FR-47, FR-55, BR-30, dan kategori disesuaikan. Q-36 ditutup (K-52): potret piutang dan hutang per 31 Desember (FR-35a). Selaras Mockup v1.0 rev. 4. |
| 1.0 (rev. 14) | 2026-12-17 | Keputusan pemilik produk 17 Des: Q-34 dan Q-35 dan Q-37 ditutup (K-47, K-48, K-49); pendapatan dibandingkan tanpa PPN (FR-32); angka uang ditampilkan utuh (NFR-07, K-50); Q-38 ditambahkan; selaras Mockup v1.0 rev. 4. |
| 1.0 (rev. 13) | 2026-12-17 | Penyelarasan dengan catatan Claude Code sesudah rev. 12: impor COA dari berkas ekspor Jurnal (FR-02a, K-46, BR-04 dipertegas); FR-37 diperbarui karena MCP Jurnal terbit (Sprint 12, connector mekari-halotec); FR-23b diperbarui karena pengeluaran kas per minggu terbangun (PB-03); Q-31 ditutup; Q-34 … Q-37 ditambahkan; selaras Mockup v1.0 rev. 4. |
| 1.0 (rev. 12) | 2026-12-14 | Desain baru layar akses: tata letak dua panel (FR-44f) dan syarat kata sandi yang ditandai langsung (FR-44g), K-44; peta layar ditambah Lupa kata sandi dan Tautan tidak berlaku; selaras Mockup v1.0 rev. 3. |
| 1.0 (rev. 9) | 2026-12-13 | **Penyelarasan dengan keadaan terbangun Sprint 1–9 (R1 dan R2 sudah di produksi).** Catatan keadaan terbangun pada kepala dokumen; FR-23b, FR-28, dan FR-37 ditandai **[Celah]** beserta keadaan nyatanya; §11 ditulis ulang: Q-23 … Q-33 dari pembangunan, ditambah lima celah yang diketahui. |
| 1.0 (rev. 8) | 2026-12-12 | Penyesuaian setelah berkas ekspor nyata diterima: sumber data §12 dilengkapi; piutang awal boleh per pelanggan bila ekspor tidak menyediakan per invoice (FR-14e); kewajiban awal tahun juga bersumber dari neraca karena umur hutang dapat kosong (FR-14f); pemisahan omzet dihitung dari nomor invoice pada penerimaan (BR-30a). |
| 1.0 (rev. 7) | 2026-12-12 | Mockup dinaikkan ke v1.0 atas instruksi pemilik produk; rujukan di dokumen disesuaikan. |
| 1.0 (rev. 6) | 2026-12-12 | Q-01 dan Q-09 ditutup: PRD disetujui Direktur sebagai pemilik produk (K-36); autentikasi memakai akun lokal, tanpa SSO pada v1.0 (FR-44, K-37). Tidak ada lagi pertanyaan terbuka. |
| 1.0 (rev. 5) | 2026-12-12 | Q-20 ditutup: pendapatan dan omzet dibedakan tegas; realisasi kas dipecah menjadi pembayaran invoice tahun lalu dan tahun ini pada Dasbor dan layar Pendapatan (FR-47, FR-55, BR-17, BR-30, K-35). |
| 1.0 (rev. 4) | 2026-12-12 | Q-08 ditutup: notifikasi lewat surel pada R1, WhatsApp pada R2 (FR-28, K-32). Q-14 ditutup: istilah Contracted Work dan Committed Work disetujui (K-33). Q-19 ditutup: mata uang tunggal Rupiah (BR-08, K-34). |
| 1.0 (rev. 3) | 2026-12-12 | Alur undangan dan aktivasi pengguna ditegaskan: kata sandi tidak ditetapkan Admin, melainkan ditetapkan pengguna lewat tautan undangan (FR-44d). |
| 1.0 (rev. 2) | 2026-12-12 | Setiap pengguna wajib bercakupan Semua unit / Kantor Medan / Kantor Jakarta, terpisah dari perannya (FR-44a, K-30); administrasi pengguna dirinci (FR-44b); Direktur ditetapkan sebagai Super User (FR-44c, K-31). |
| 1.0 (rev. 1) | 2026-12-12 | Q-02 ditutup: anggaran tanpa dimensi tag; pusat biaya melekat pada akun COA, dan pemetaan akun → lokasi dipelihara untuk cakupan Staff Finance (FR-05, FR-05a, K-29). |
| **1.0** | 2026-12-12 | **Versi berlaku pertama**, atas instruksi pemilik produk. Isi sama dengan v0.1 rev. 6 yang sudah selaras dengan mockup, ditambah: penandaan lingkup rilis R1/R2; sinkronisasi luring impor CSV (FR-36a, FR-36b) dan impor/ekspor Excel (FR-13) ditandai **[R2]** dan ditunda sampai contoh berkas ekspor Jurnal diterima. Menjadi acuan SRS v1.0. |
