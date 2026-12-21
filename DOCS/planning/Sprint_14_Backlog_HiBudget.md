# Sprint 14 Backlog — HiBudget: Target Penjualan, Nilai Proyek, dan Pencapaian

**Tanggal** : 2026-12-19 (revisi 16:15) · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` terbaru (jalankan `git pull` lebih dulu)
**Status** : **SELESAI** — US-83 … US-91 dibangun dan digabung ke `main` (19–20 Des 2026). Tindak lanjut manual di bagian "Hasil pembangunan". Menggantikan versi PR #69 yang memakai model "nilai proyek = sumber target".
**Acuan** : PRD v1.0 rev. 18 (kini rev. 19) (FR-04a, FR-08, FR-12, FR-13, BR-11) · SRS v1.0 rev. 19 (kini rev. 20) (API-07, API-16, API-18, ENT-09, ENT-15, RUL-01, RUL-12, RUL-22, RUL-26, RUL-27) · K-26, K-35, K-51, K-53, K-54 · Sprint 13 (US-79)
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`; K-45 (tiap US satu commit, satu sprint satu PR)

## Latar belakang
Model lama mencampur dua hal: target penjualan per kategori per bulan di tab Target Penjualan, dan nilai proyek sebagai "rincian" target itu. Akibatnya nilai proyek bisa melebihi target (P-27-04, Committed Work 21,5 miliar, target 0, selisih −21,5 miliar), proyek baru tidak punya tempat mengisi nilai, dan target tidak dapat dipakai untuk menilai apakah proyek yang terdaftar sudah cukup.

## Model baru (tiga hal terpisah)
| Hal | Arti | Sumber | Bentuk |
| :--- | :--- | :--- | :--- |
| **Target Penjualan** | Penjualan yang ingin dicapai pada tahun itu | Direktur mengisi | **Satu nilai per tahun**, tanpa PPN, tidak dipecah per bulan atau kategori |
| **Nilai proyek** | Nilai penjualan proyek yang didaftarkan (kontrak atau perkiraan). **Tidak ada di Jurnal**, bahkan untuk proyek berkontrak | Pengguna mengisi per proyek per bulan | Per proyek × bulan, berkategori Carry Over / Berkontrak / Committed Work / Leads |
| **Realisasi** | Invoice dan penerimaan kas sebenarnya | Mekari Jurnal | Per bulan; proyek dikenali lewat produk Jurnal (K-16) |

Pertanyaan yang dijawab layar: apakah nilai proyek yang terdaftar sudah mencapai target, seberapa jauh invoice menyerap nilai proyek, dan berapa kas yang diterima.

## Tujuan sprint
Target Penjualan menjadi satu angka dari Direktur; rencana bulanan Laba Rugi dan Anggaran Kas diambil dari nilai proyek; layar menunjukkan pencapaian nilai proyek terhadap target, invoice terhadap nilai proyek, dan tiga angka Penerimaan Kas.

## Keputusan pemilik produk (19 Des 2026)
1. Target Penjualan **satu nilai per tahun**, diisi **Direktur**, tidak dipecah per bulan maupun kategori. Tanpa PPN (K-53).
2. Target tetap bagian dokumen Anggaran Tahunan (ikut versi, pengajuan, persetujuan, dan penguncian).
3. Nilai proyek terpisah dari target dan **bukan realisasi Jurnal**. Jurnal hanya memuat invoice atas proyek.
4. Rencana penjualan bulanan di **Laba Rugi dan Anggaran Kas** diambil dari nilai bulanan proyek. Penjualan yang belum punya proyek tidak masuk Laba Rugi; hanya terlihat sebagai selisih terhadap target.
5. Pencapaian nilai proyek terhadap target tampil **bertingkat**: (a) Carry Over + Berkontrak, (b) ditambah Committed Work, (c) ditambah Leads. **Leads tidak dihitung** sebagai pencapaian (tingkat c hanya informasi); Committed Work dihitung.
6. Serapan menjadi **penjualan tanpa PPN year-to-date ÷ target tahunan**. Varians bulanan dibandingkan dengan rencana proyek bulan itu.
7. Tambahan layar: (a) serapan nilai proyek terdaftar terhadap target, (b) nilai invoice terhadap nilai proyek, (c) **Penerimaan Kas tiga angka**: dari invoice terbit tahun berjalan, dari invoice terbit tahun lalu, dan total.
8. "Salin dari tahun lalu" **dihapus** (juga penyalinan baris HPP dan beban). Impor Excel **dipertahankan**.
9. Hak mengubah **nilai proyek**: Asisten Manajer Finance, Manager GAF, Direktur. Hak mengisi **target**: Direktur saja.
10. Istilah di Proyek & Kategori: kolom nilai disebut **"Nilai proyek"**; "Target penjualan" hanya untuk angka dari Direktur; "Penjualan" tanpa "Target" tetap berarti realisasi (K-51).
11. Tombol "+ Tambah akun penjualan" dihapus; akun mengikuti proyek. Form Tambah proyek punya dua belas bulan opsional untuk nilai proyek.
12. Versi dokumen lama **tetap seperti saat dibuat**; perubahan nilai proyek hanya memperbarui dokumen yang sedang dipakai.
13. Impor Excel lembar penjualan: baris tidak sah atau kategori berbeda dari kategori proyek menolak **seluruh lembar**.
14. Pengosongan data penjualan lama hanya untuk dokumen draf (2027), tanpa arsip: sistem belum live dan datanya data uji. Diterapkan sekarang, sekaligus, satu PR.
15. **Invoice terhadap nilai proyek** dihitung untuk proyek yang tertaut produk Jurnal (Carry Over dan Berkontrak). Committed Work dan Leads tampil "belum tertaut ke Jurnal" karena belum punya invoice.
16. **Leads tidak masuk** rencana penjualan Laba Rugi dan Anggaran Kas; Carry Over, Berkontrak, dan Committed Work masuk.
17. Pencapaian tingkat (b) (dengan Committed Work) adalah angka utama; tingkat (c) (dengan Leads) tampil sebagai "potensi" tanpa memengaruhi angka lain.

## Asumsi
Nilai proyek dianggap **tanpa PPN** agar dapat dibandingkan langsung dengan target dan dengan penjualan tanpa PPN (K-54).

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-83 | Hapus "Salin dari tahun lalu" | S | P1 | 1 |
| US-84 | Istilah "Nilai proyek" di halaman Proyek & Kategori | S | P1 | 2 |
| US-85 | Target Penjualan satu nilai per tahun (Direktur) | M | P1 | 3 |
| US-86 | Rencana penjualan bulanan bersumber dari nilai proyek | L | P1 | 4 |
| US-87 | Tab Target Penjualan baru | M | P1 | 5 |
| US-88 | Pencapaian, serapan, invoice terhadap proyek, dan tiga angka Penerimaan Kas | L | P1 | 6 |
| US-89 | Form Tambah proyek dan ringkasan kategori | M | P1 | 7 |
| US-90 | Impor Excel lembar penjualan per proyek | M | P1 | 8 |
| US-91 | Pengosongan data penjualan lama | S | P1 | 9 |

Urutan disengaja: US-83 dan US-84 mengganti teks lebih dulu; US-85 dan US-86 menyiapkan data sebelum layar (US-87 … US-89) dan impor (US-90); US-91 dijalankan terakhir setelah sumber baru siap.

---

## US-83 — Hapus "Salin dari tahun lalu"

**Kriteria penerimaan**
1. Tombol salin dari anggaran atau realisasi tahun lalu tidak ada di layar mana pun.
2. `POST /annual/:year/copy-from` (API-16) dihapus beserta DTO dan layanannya; permintaan ke rute itu menjawab 404.
3. Catatan Log Audit lama tentang salinan tetap terbaca dan tidak diubah.
4. Konstanta dan teks yang hanya dipakai fitur ini (mis. `KATEGORI_REALISASI`) dihapus bila tidak ada pemakai lain.
5. Fitur ini juga menyalin baris HPP, beban, dan lain-lain; semuanya ikut hilang. Menu, bantuan, dan teks kosong yang menyebutnya diperbarui.

**Berkas yang diketahui terdampak:** `apps/api/src/baris-anggaran/salin.service.ts`, `baris-anggaran.controller.ts` (rute `copy-from`), `dto.ts` (`DtoSalin`), `baris-anggaran.module.ts`; `apps/web/src/halaman/anggaran-tahunan/TombolSalin.tsx` dan pemakainya; uji yang menyentuh salinan.

**Uji:** hapus uji salinan; tambah uji bahwa rute lama menjawab 404.

---

## US-84 — Istilah "Nilai proyek" di halaman Proyek & Kategori (K-51)

**Latar:** kolom dan teks di halaman ini masih memakai "anggaran" untuk angka yang kini adalah nilai proyek, bukan target.

**Kriteria penerimaan** (tampilan saja; nama tabel, kolom, rute, kode tidak berubah)
1. Kolom "Nilai anggaran 2027" → **"Nilai proyek 2027"**. Judul dialog, `aria-label` ("Nilai anggaran P-27-01"), toast, keterangan halaman, catatan kaki, dan teks kosong memakai "nilai proyek".
2. Kolom "Anggaran kategori" dihapus pada US-89; sampai saat itu tidak diberi nama baru.
3. "Tahun anggaran" (pemilih tahun) **tidak berubah**: itu nama periode.
4. "Target penjualan" hanya dipakai untuk angka dari Direktur; "Penjualan" tanpa "Target" tetap berarti realisasi (K-51).
5. Uji penjaga teks diperluas: "Nilai anggaran" dan "Anggaran kategori" tidak boleh muncul di layar Proyek & Kategori.

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/HalamanProyek.tsx`, `proyek.test.tsx`, `apps/api/src/proyek/proyek.service.ts` (ringkasan Log Audit **baru**; catatan lama tidak diubah).

---

## US-85 — Target Penjualan satu nilai per tahun (Direktur)

**Kriteria penerimaan**
1. Satu nilai **Target Penjualan** per tahun anggaran, Rupiah utuh (K-50), tanpa PPN (K-53); tidak ada pemecahan per bulan atau kategori.
2. Nilai disimpan sebagai bagian dokumen anggaran tahunan: ikut versi, pengajuan, persetujuan, dan penguncian (BR-02). Saat versi baru dibuat (`transisi.service.ts`) nilainya ikut tersalin; versi lama tidak berubah.
3. **Hanya Direktur** yang dapat mengisi atau mengubah; peran lain hanya melihat. Periksa pemetaan hak di `packages/shared`; tambahkan kemampuan baru bila perlu, tanpa memperluas hak peran lain.
4. Setiap perubahan tercatat di Log Audit (nilai lama → nilai baru, dengan penanda versi berlaku seperti catatan lain).
5. Target kosong tampil "Target belum diisi"; perbandingan yang bergantung padanya tampil "—", bukan nol.
6. Skema: kolom baru yang boleh kosong pada tabel dokumen anggaran tahunan (nama dipilih Claude Code); migrasi tidak mengubah data lain.

**Berkas yang diketahui terdampak:** `apps/api/prisma/schema.prisma` + migrasi baru, `apps/api/src/anggaran-tahunan/anggaran-tahunan.service.ts`, `anggaran-tahunan.controller.ts`, `dto.ts`, `transisi.service.ts`, `packages/shared` (hak peran).

**Uji:** isi oleh Direktur; ditolak untuk peran lain; terkunci saat diajukan/ditutup; tersalin ke versi baru; Log Audit.

---

## US-86 — Rencana penjualan bulanan bersumber dari nilai proyek

**Kriteria penerimaan**
1. Baris penjualan pada dokumen tahunan (akun penjualan × kategori × bulan) menjadi **proyeksi** dari nilai proyek (ENT-09), ditulis ulang **dari awal** (bukan penambahan selisih) dalam transaksi yang sama setiap kali nilai, kategori, atau akun proyek berubah.
2. Kategori yang diproyeksikan: Carry Over, Berkontrak, Committed Work. **Leads tidak diproyeksikan** (keputusan 16).
3. Tidak ada jalur lain yang menulis baris penjualan: ketik langsung di tab dihapus; impor Excel lewat US-90.
4. Pembaca baris itu (Laba Rugi, RUL-01/BR-11; Anggaran Kas B2; Anggaran vs Realisasi; Penjualan; Dasbor; ekspor) **tidak berubah perilakunya**; yang berubah hanya sumbernya.
5. RUL-12 (B2 membandingkan Σ nilai invoice direncanakan dengan "target penjualan kategori") menjadi perbandingan dengan **nilai proyek kategori**; teks layar dan pesan diganti ("nilai proyek kategori", bukan "target penjualan kategori").
6. Memindahkan kategori: nilai ikut pindah bulan demi bulan; ke atau dari Leads menambah atau menghapus dari proyeksi. Mengganti akun memindahkan nilainya ke akun baru.
7. **Versi lama tetap seperti saat dibuat:** perubahan hanya menulis ke dokumen yang sedang dipakai (versi berlaku, selain itu versi terbaru, seperti `dokumenTahun`); dokumen lain tidak berubah. Dokumen yang diajukan atau ditutup tidak dapat diubah (BR-02).
8. Hak mengubah nilai proyek: Asisten Manajer Finance, Manager GAF, Direktur; peran lain hanya melihat. Periksa kemampuan peran di `packages/shared`; bila Manager GAF belum memilikinya, tambahkan **hanya** untuk mengubah nilai ini. Menambah proyek dan mengubah kategori tetap pada hak yang ada (`kelola_master`); bila ternyata perlu disamakan, tulis di `DOCS/issues/`, jangan memperluas sendiri.

**Catatan teknis (keputusan Claude Code, tulis alasannya di PR):** memakai `annual_budget_line` sebagai proyeksi menjaga pembaca lain tidak berubah dan membuat versi lama tetap seperti saat dibuat. Bila Claude Code memilih pendekatan lain, tulis alasannya dan pastikan butir 4 dan 7 terpenuhi.

**Berkas yang diketahui terdampak:** `apps/api/src/proyek/proyek.service.ts`, `kategori-proyek.service.ts`, `nilai-proyek.ts`, `apps/api/src/baris-anggaran/baris-anggaran.service.ts`, `apps/api/src/kas-tahunan/rencana-invoice.ts`, `apps/api/src/anggaran-tahunan/transisi.service.ts`.

**Uji:** e2e `anggaran-proyek`, `proyek`; kasus: isi nilai → proyeksi berubah; pindah kategori termasuk dari/ke Leads; ganti akun; dokumen terkunci menolak; versi lama tidak berubah; Laba Rugi dan B2 mengikuti nilai proyek.

---

## US-87 — Tab Target Penjualan baru

**Kriteria penerimaan**
1. Bagian atas: kartu **Target Penjualan {tahun}** berisi satu nilai. Tombol ubah hanya untuk Direktur; terkunci saat dokumen diajukan atau ditutup.
2. Di bawahnya: blok **pencapaian bertingkat** (komponen dari US-88).
3. Rincian **rencana penjualan** per kategori lalu per proyek (kode, nama, akun), per bulan dan total, **hanya-baca**, dapat dibuka dan dilipat (`aria-expanded`); keadaan awal terlipat. Tautan "Ubah nilai di Proyek & Kategori" untuk yang berhak.
4. Tombol "+ Tambah akun penjualan" dan semua isian baris penjualan dihapus.
5. Kategori tanpa proyek tampil 0 dengan tautan "+ Tambah proyek".

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/anggaran-tahunan/TabPendapatan.tsx` (dan berkas induk tab), `anggaran-tahunan.test.tsx`.

**Uji:** kartu target (Direktur dan peran lain), terkunci, buka/lipat, kategori kosong.

---

## US-88 — Pencapaian, serapan, invoice terhadap proyek, dan tiga angka Penerimaan Kas

**A. Pencapaian nilai proyek terhadap target** (tab Target Penjualan, ringkasan Proyek & Kategori, Dasbor)
1. Tiga tingkat, masing-masing menampilkan jumlah (Rp), persen terhadap target, dan sisa terhadap target:
   - (a) Carry Over + Berkontrak,
   - (b) (a) + Committed Work. **Angka pencapaian utama.**
   - (c) (b) + Leads. Berlabel "potensi", tidak dipakai di angka mana pun.
2. Target kosong atau nol → persen "—".

**B. Serapan terhadap target tahunan** (Dasbor, laporan Penjualan, Anggaran vs Realisasi)
3. Serapan = penjualan tanpa PPN (K-54) year-to-date ÷ Target Penjualan tahunan. RUL-22 dan RUL-26 disesuaikan: tidak ada lagi serapan per bulan atau per kategori terhadap target.
4. Varians bulanan memakai **rencana proyek bulan itu** (proyeksi US-86) sebagai pembanding.

**C. Invoice terhadap nilai proyek** (laporan Penjualan: Invoice vs Penerimaan Kas)
5. Per proyek yang tertaut ke produk Jurnal (K-16): Σ invoice tanpa PPN ÷ nilai proyek, plus ringkasan per kategori. Berlaku untuk Carry Over dan Berkontrak (keputusan 15). Proyek yang belum tertaut, termasuk Committed Work dan Leads, tampil "belum tertaut ke Jurnal".

**D. Penerimaan Kas tiga angka** (Dasbor dan laporan Penjualan)
6. Tiga angka terpisah: **(1)** penerimaan kas dari invoice yang terbit tahun berjalan, **(2)** penerimaan kas dari invoice yang terbit tahun lalu, **(3)** total. Pemisahan tahun ini / tahun lalu sudah ada di perhitungan Dasbor (RUL-27) dan dipakai ulang.
7. Persen Penerimaan Kas tidak ditambahkan di sprint ini (Q-42 masih terbuka).

**Berkas yang diketahui terdampak:** `apps/api/src/laporan/dasbor-hitung.ts`, `dasbor.service.ts`, `pendapatan/hitung.ts`, `pendapatan.service.ts`, `avr/hitung.ts`, `avr/avr.service.ts`, `ekspor/susun.ts`; `packages/shared` (aturan RUL); layar Dasbor dan laporan Penjualan di `apps/web/src/halaman/`.

**Uji:** unit untuk hitung bertingkat (termasuk target kosong, Leads tidak memengaruhi tingkat a dan b), serapan YTD, invoice terhadap nilai proyek (proyek tertaut dan tidak), kas tiga angka (tahun berjalan, tahun lalu, total); e2e Dasbor dan laporan Penjualan; ekspor PDF/Excel memuat angka baru.

---

## US-89 — Form Tambah proyek dan ringkasan kategori

**Kriteria penerimaan**
1. Form "Tambah proyek" memiliki bagian opsional **"Nilai proyek per bulan"** (dua belas bulan, Rp) memakai isian yang sama dengan dialog nilai. Dikosongkan = proyek bernilai 0 dan nilainya dapat diisi kemudian.
2. Angka pada kolom "Nilai proyek 2027" di tabel proyek tampil jelas dapat diklik (ikon pensil atau gaya tautan konsisten) bagi yang berhak.
3. Tabel ringkasan kategori: kolom menjadi Kategori · Jumlah proyek · **Nilai proyek**. Kolom "Anggaran kategori" dan "Belum dirinci per proyek" dihapus. Baris total: "Total nilai proyek".
4. Di atas atau di bawah tabel: Target Penjualan dari Direktur dan blok pencapaian bertingkat (US-88 A).
5. Keterangan halaman dan catatan kaki disesuaikan: nilai proyek bukan target; target diisi Direktur di Anggaran Tahunan.

**Berkas yang diketahui terdampak:** `HalamanProyek.tsx`, `proyek.service.ts` (`RingkasanKategori`), `dto.ts` (`DtoTambahProyek`), `proyek.test.tsx`.

**Uji:** tambah proyek dengan dan tanpa nilai; ringkasan tanpa selisih per kategori; dialog nilai.

---

## US-90 — Impor Excel lembar penjualan per proyek

**Kriteria penerimaan**
1. Lembar penjualan pada berkas ekspor dan impor memuat kolom **Kode Proyek** (mis. `P-27-01`). Nilai bulan ditulis sebagai **nilai proyek** (ENT-09), lalu proyeksi (US-86) diperbarui. Lembar HPP, Beban Operasional, dan Lain-lain tidak berubah.
2. Baris tanpa Kode Proyek, dengan kode tidak dikenal, atau berkategori berbeda dari kategori proyek **ditolak, dan seluruh lembar penjualan ditolak** (tidak ada yang tersimpan sebagian). Laporan menyebut semua baris bermasalah sekaligus, lengkap dengan lembar, nomor baris, dan sebabnya. Kategori hanya diubah di halaman Proyek & Kategori.
3. **Target Penjualan tidak ada di berkas Excel**; diisi di aplikasi oleh Direktur.
4. Ekspor lalu impor kembali tidak mengubah angka.
5. Teks petunjuk di berkas ("jangan ubah kode akun atau kategori") ditambah kode proyek; konstanta posisi kolom (`KOLOM_KODE`, `KOLOM_KATEGORI`, `KOLOM_BULAN_PERTAMA`) disesuaikan untuk lembar penjualan.
6. Hak mengimpor lembar penjualan mengikuti hak mengubah nilai proyek (US-86 butir 8).

**Berkas yang diketahui terdampak:** `apps/api/src/baris-anggaran/excel.ts`, `excel.service.ts`, `apps/api/src/impor/*` (periksa apakah impor lain memakai format yang sama), uji impor/ekspor.

**Uji:** berkas sah, kode proyek tidak dikenal, kategori tidak cocok, tanpa kolom proyek, round trip, peran tanpa hak.

---

## US-91 — Pengosongan data penjualan lama

**Latar:** baris penjualan 2027 sekarang (14.499.518.912, hanya 2.600.459.826 yang punya proyek) berasal dari model lama.

**Prasyarat:** tidak ada. Sistem belum live dan data adalah data uji; arsip ekspor tidak diperlukan. Skrip dijalankan langsung.

**Kriteria penerimaan**
1. Skrip/migrasi satu kali menghapus baris penjualan (akun penjualan, ENT-15) lama, lalu membangun ulang proyeksi dari nilai proyek (US-86). Target Penjualan dibiarkan kosong untuk diisi Direktur.
2. Hanya dokumen berstatus **draf** (cakupan awal: 2027). Dokumen berlaku, diajukan, atau ditutup tidak disentuh; skrip melaporkannya sebagai temuan.
3. Tiap dokumen yang diubah dicatat di Log Audit (jumlah baris dihapus, total sebelum dan sesudah).
4. Idempoten, dan menampilkan ringkasan sebelum menulis.
5. Setelah dijalankan, proyeksi sama dengan jumlah nilai proyek per kategori (tanpa Leads) dan Laba Rugi mengikuti.

**Uji:** uji skrip pada basis data uji dengan dokumen draf dan berlaku; idempotensi.

---

## Hasil pembangunan (dicatat 20 Des 2026)
Sumber: `CHANGELOG.md` dan `issues/2026-12-19_catatan-teknis-sprint-14.md`. Seluruh sembilan cerita selesai; dokumen acuan diselaraskan (PRD rev. 19, SRS rev. 20, Mockup rev. 6, K-55 … K-57).

| Hal | Keputusan teknis Claude Code |
| :--- | :--- |
| Proyeksi (US-86) | Memakai `annual_budget_line` sebagai proyeksi (`apps/api/src/proyek/proyeksi.ts`); pembaca lain tidak berubah, versi lama tetap |
| Versi baru dokumen (US-85) | Kode belum punya alur versi baru, sehingga Target Penjualan belum tersalin ke versi baru; kolom `sales_target` melekat pada baris dokumen |
| API RUL-12 | Nama field tetap `anggaran`; teks layar "nilai proyek kategori" |
| Lembar Excel | Nama "Target Penjualan" dipertahankan walau isinya nilai proyek (Q-43: usul ganti "Nilai Proyek") |
| Hak (US-89) | Menambah proyek tetap `kelola_master` (AMF); nilai awal ikut hak `ubah_nilai_proyek` (Q-44) |
| US-91 | Skrip, bukan migrasi: `pnpm -F api db:kosongkan-penjualan -- --tulis`; tidak otomatis saat deploy |

**Tindak lanjut manual:** (1) jalankan skrip US-91 pada dokumen draf 2027 setelah deploy; (2) migrasi `20261219100000_us_85_target_penjualan` lewat `prisma migrate deploy`; (3) perbandingan visual 1440 px terhadap mockup rev. 6 (juga Sprint 13); (4) bahas Q-43 dan Q-44.

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Setiap US di-commit terpisah (`US-xx: <perubahan>`). Seluruh sprint memakai satu cabang dan satu PR (K-45).
- `CHANGELOG.md` diperbarui.
- Layar Proyek & Kategori, tab Target Penjualan, Dasbor, laporan Penjualan, Laba Rugi, dan Anggaran Kas diperiksa pada keadaan terisi dan kosong, tahun draf dan terkunci, desktop dan ponsel.
- Penyimpangan dari SRS dan mockup ditulis di `DOCS/issues/` (sesi Claude Code tidak menyunting SRS).

## Di luar cakupan
- Persen Penerimaan Kas terhadap target atau nilai proyek (Q-42), rumus PPN (Sprint 13), dan layar Siklus Kas / Laporan Berkala (masih usulan).
- Mengubah akun non-penjualan (HPP, beban, CAPEX) dan impor Excel tab selain penjualan.
- Mengubah sinkronisasi Jurnal dan pemetaan produk.

## Catatan untuk arsitek
- **Mockup belum diperbarui** (K-01: mockup acuan utama). Sampai diperbarui, backlog ini menjadi acuan dan perbedaan dicatat di `DOCS/issues/`. Layar yang perlu diubah di mockup: tab Target Penjualan (`revTab`), Proyek & Kategori (`P.proyek`, form Tambah proyek), kartu pencapaian di Dasbor, laporan Penjualan.
- PRD: FR-04a, FR-08, FR-12, FR-13, BR-11. SRS: API-07, API-16 (dihapus), API-18, ENT-09, ENT-15, RUL-01, RUL-12, RUL-22, RUL-26, RUL-27, hak peran (SRS §6.2: Direktur mengisi target; Asisten Manajer Finance, Manager GAF, Direktur mengubah nilai proyek). Keputusan baru (nomor oleh arsitek) menggantikan K-26 bagian "nilai proyek adalah rincian anggaran kategori", dan menyesuaikan K-54 (serapan terhadap target tahunan).

## Templat perintah (K-45)

```
Kerjakan Sprint 14 di DOCS/planning/Sprint_14_Backlog_HiBudget.md (US-83 sampai US-91). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```
