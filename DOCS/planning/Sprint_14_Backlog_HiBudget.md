# Sprint 14 Backlog — HiBudget: Target Penjualan Bersumber dari Proyek

**Tanggal** : 2026-12-19 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` terbaru (jalankan `git pull` lebih dulu; salinan lokal pemilik produk tertinggal dari produksi)
**Status** : **SIAP DIKERJAKAN** — seluruh pertanyaan terjawab pemilik produk (19 Des 2026). Diterapkan langsung karena sistem belum live dan data yang ada adalah data uji.
**Acuan** : PRD v1.0 rev. 18 (FR-04a, FR-08, FR-12, FR-13, BR-11) · SRS v1.0 rev. 19 (API-07, API-16, ENT-09, ENT-15) · K-26, K-51 · Sprint 13 (US-79, istilah baru)
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`; K-45 (tiap US satu commit, satu sprint satu PR)

## Latar belakang
Saat ini nilai penjualan proyek (ENT-09, `project_budget_line`) dan Target Penjualan di tab Anggaran Tahunan (ENT-15, `annual_budget_line`) adalah dua kumpulan angka yang berdiri sendiri. Nilai proyek hanya "rincian" target kategori. Akibatnya:
- Proyek baru tidak punya tempat mengisi nilai pada form "Tambah proyek".
- Nilai proyek bisa melebihi target kategori. Contoh P-27-04 (Committed Work, 21,5 miliar) membuat "Belum dirinci per proyek" bernilai −21,5 miliar karena target Committed Work masih 0.
- Target kategori dapat ada tanpa proyek (hasil ketik langsung, impor Excel, atau "Salin dari tahun lalu").

## Tujuan sprint
Nilai penjualan per bulan **proyek** menjadi satu-satunya sumber Target Penjualan. Target kategori selalu jumlah dari proyek-proyek di dalamnya, sehingga tidak ada target tanpa proyek dan tidak ada selisih negatif.

## Keputusan pemilik produk (19 Des 2026)
1. Alur: proyek didaftarkan di **Proyek & Kategori**; nilai penjualan per bulannya (bila diisi di sana) menjadi nilai di tab **Target Penjualan**.
2. Bila belum diisi di Proyek & Kategori, nilai per bulan diisi di tab Target Penjualan, di mana **tiap kategori dirinci per proyek dan dapat dilipat (collapsible)**.
3. Fitur **"Salin dari tahun lalu" dihapus**.
4. **Impor Excel dipertahankan**; berkas wajib memuat kolom proyek.
5. Data Target Penjualan yang sudah ada **dikosongkan dan diisi ulang** dari proyek atau impor Excel.
6. Istilah: **"Target penjualan"** (bukan "Penjualan" saja) di halaman Proyek & Kategori.
7. Tombol "+ Tambah akun penjualan" di tab Target Penjualan **dihapus**; akun mengikuti proyek.
8. Kolom "Belum dirinci per proyek" **dihapus** dari ringkasan kategori.
9. Form Tambah proyek: **dua belas bulan opsional** untuk target penjualan.
10. Hak mengubah nilai penjualan proyek (di Proyek & Kategori dan di tab Target Penjualan): **Asisten Manajer Finance, Manager GAF, dan Direktur**.
11. Target = jumlah proyek, sehingga pembatasan "nilai proyek tidak boleh melebihi target kategori" **gugur**. Semua target penjualan lewat proyek; tidak ada target di luar proyek.
12. Riwayat versi: **versi dokumen lama tetap seperti saat dibuat**; perubahan nilai proyek hanya memperbarui dokumen yang sedang dipakai.
13. Impor Excel: bila ada baris tidak sah, **seluruh lembar penjualan ditolak**; kategori di berkas yang berbeda dari kategori proyek **ditolak**.
14. Penghapusan "Salin dari tahun lalu" juga menghapus penyalinan baris HPP dan beban: **disetujui**.
15. Pengosongan hanya untuk **dokumen draf (2027)**. Tidak perlu arsip ekspor: sistem belum live dan data adalah data uji.
16. Diterapkan **sekarang, sekaligus** (satu PR).

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-83 | Hapus "Salin dari tahun lalu" | S | P1 | 1 |
| US-84 | Istilah "Target Penjualan" di halaman Proyek & Kategori | S | P1 | 2 |
| US-85 | Nilai penjualan proyek menjadi sumber Target Penjualan | L | P1 | 3 |
| US-86 | Tab Target Penjualan dirinci per proyek (collapsible) | L | P1 | 4 |
| US-87 | Form Tambah proyek dan ringkasan kategori | M | P1 | 5 |
| US-88 | Impor Excel wajib berkolom proyek | M | P1 | 6 |
| US-89 | Pengosongan Target Penjualan yang ada | M | P1 | 7 |

Urutan disengaja: US-83 dan US-84 menyederhanakan dan mengganti teks lebih dulu agar uji US-85 sampai US-89 ditulis dengan istilah dan alur akhir.

---

## US-83 — Hapus "Salin dari tahun lalu"

**Kriteria penerimaan**
1. Tombol "Salin dari realisasi tahun lalu" / salin dari anggaran tahun lalu tidak ada di layar mana pun.
2. `POST /annual/:year/copy-from` (API-16) dihapus beserta DTO dan layanannya. Permintaan ke rute itu menjawab 404.
3. Catatan Log Audit lama tentang salinan tetap terbaca dan tidak diubah.
4. Konstanta dan teks yang hanya dipakai fitur ini (mis. `KATEGORI_REALISASI`) dihapus bila tidak ada pemakai lain.
5. Fitur ini juga menyalin baris HPP, beban, dan lain-lain; semuanya ikut hilang. Menu, bantuan, dan teks kosong yang menyebutnya diperbarui.

**Berkas yang diketahui terdampak**
- `apps/api/src/baris-anggaran/salin.service.ts`, `baris-anggaran.controller.ts` (rute `copy-from`), `dto.ts` (`DtoSalin`), `baris-anggaran.module.ts`
- `apps/web/src/halaman/anggaran-tahunan/TombolSalin.tsx` dan pemakainya
- Uji e2e/unit yang menyentuh salinan

**Uji:** hapus uji salinan; tambah uji bahwa rute lama menjawab 404.

---

## US-84 — Istilah "Target Penjualan" di halaman Proyek & Kategori (K-51)

**Latar:** Sprint 13 (US-79) hanya memetakan "Anggaran Pendapatan" → "Target Penjualan". Frasa lain di halaman ini masih memakai "anggaran".

**Kriteria penerimaan** (tampilan saja; nama tabel, kolom, rute, kode tidak berubah)
1. Kolom "Anggaran kategori" → **"Target penjualan kategori"**; kolom "Nilai anggaran 2027" → **"Target penjualan 2027"**.
2. Judul dialog nilai, label `aria-label` ("Nilai anggaran P-27-01"), toast ("Nilai anggaran … disimpan", "anggaran … dipindahkan ke …"), keterangan halaman, catatan kaki, dan teks kosong memakai "target penjualan".
3. "Tahun anggaran" (pemilih tahun di kepala aplikasi) **tidak berubah**: itu nama periode, bukan angka penjualan.
4. Tidak ada penggantian buta: kalimat tetap bermakna dan "Penjualan" tanpa "Target" tetap berarti realisasi (K-51).
5. Uji penjaga teks diperluas: "Nilai anggaran" dan "Anggaran kategori" tidak boleh muncul di layar Proyek & Kategori.

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/HalamanProyek.tsx`, `proyek.test.tsx`, `apps/api/src/proyek/proyek.service.ts` (ringkasan Log Audit **baru**; catatan lama tidak diubah).

**Sudah diputuskan:** "Target penjualan" (bukan "Penjualan" saja), karena angka di halaman ini adalah target, bukan realisasi.

---

## US-85 — Nilai penjualan proyek menjadi sumber Target Penjualan

**Sebagai** pemilik produk, **saya ingin** target penjualan dihitung dari proyek **agar** tidak ada dua sumber angka yang bisa berbeda.

**Kriteria penerimaan**
1. Untuk akun penjualan, nilai tiap bulan pada tab Target Penjualan = jumlah nilai proyek (ENT-09) yang berkategori sama pada akun dan bulan itu.
2. Tidak ada lagi jalur yang menulis nilai penjualan per kategori tanpa lewat proyek (ketik langsung, salinan). Impor Excel mengikuti US-88.
3. Mengubah nilai proyek (`PATCH /projects/:id/budget`), kategori (`PATCH /projects/:id/category`), atau akun proyek memperbarui Target Penjualan dalam **transaksi yang sama**, dan tercatat di Log Audit.
4. Memindahkan kategori tetap memindahkan nilai bulan demi bulan; tidak ada nilai negatif akibat perpindahan.
5. Tahun/dokumen yang diajukan atau ditutup tidak dapat diubah (BR-02); nilai proyek ikut terkunci.
6. Pembaca lain (Laba Rugi, Anggaran Kas, Anggaran vs Realisasi, Dasbor, ekspor) **tidak berubah perilakunya** dan tetap membaca angka Target Penjualan per akun × kategori × bulan.
7. Mengganti akun penjualan proyek memindahkan nilainya ke akun baru (menggantikan asumsi lama "tidak ikut pindah akun").
8. **Hak mengubah nilai penjualan proyek** (di halaman Proyek & Kategori dan di tab Target Penjualan): Asisten Manajer Finance, Manager GAF, dan Direktur; peran lain hanya melihat. Periksa kemampuan peran di `packages/shared`; bila Manager GAF belum memilikinya, tambahkan **hanya** untuk mengubah nilai ini. Menambah proyek dan mengubah kategori tetap mengikuti hak yang sudah ada (`kelola_master`); bila ternyata perlu disamakan, tulis di `DOCS/issues/`, jangan memperluas sendiri.
9. **Versi lama tetap seperti saat dibuat:** mengubah nilai proyek hanya memperbarui dokumen yang sedang dipakai (versi berlaku, selain itu versi terbaru, seperti `dokumenTahun`); versi dokumen lain tidak berubah.

**Catatan teknis (keputusan Claude Code, tulis alasannya di PR)**
- Dua pendekatan: (a) tabel `annual_budget_line` untuk akun penjualan tetap dipakai sebagai proyeksi yang ditulis ulang dari proyek pada setiap perubahan, atau (b) dihitung saat dibaca. Pendekatan (a) menjaga pembaca lain tidak berubah.
- Nilai proyek melekat pada proyek × tahun, sedangkan baris target melekat pada **versi dokumen**. Periksa perilaku saat dokumen berversi baru dibuat (`transisi.service.ts`) dan pastikan proyeksi tidak hilang atau ganda. Bila bentrok dengan SRS, tulis di `DOCS/issues/`.

**Berkas yang diketahui terdampak:** `apps/api/src/proyek/proyek.service.ts`, `kategori-proyek.service.ts`, `nilai-proyek.ts`, `apps/api/src/baris-anggaran/baris-anggaran.service.ts`, `apps/api/src/anggaran-tahunan/transisi.service.ts`

**Uji:** e2e `anggaran-proyek`, `proyek`; tambah kasus: isi nilai → target berubah; pindah kategori; ganti akun; dokumen terkunci menolak; tidak ada selisih negatif.

---

## US-86 — Tab Target Penjualan dirinci per proyek (collapsible)

**Kriteria penerimaan**
1. Setiap kategori (Carry Over, Berkontrak, Committed Work, Leads) tampil sebagai baris induk berisi jumlah per bulan dan total; dapat dibuka/dilipat dengan papan ketik dan pembaca layar (`aria-expanded`).
2. Di bawah tiap kategori tampil proyek-proyeknya (kode, nama, akun) dengan isian per bulan yang dapat disunting. Menyimpan menulis ke nilai proyek yang sama dengan halaman Proyek & Kategori (satu sumber).
3. Kategori tanpa proyek tampil 0 dan menyediakan tautan **"+ Tambah proyek"** ke halaman Proyek & Kategori. **Tidak ada** baris "belum ada proyek".
4. TOTAL TARGET PENJUALAN = jumlah semua kategori; total per kategori = jumlah proyeknya.
5. Tombol "+ Tambah akun penjualan" dihapus: akun mengikuti proyek (keputusan 7).
6. Keadaan awal: semua kategori terlipat, kecuali kategori yang baru diubah.
7. Hak mengubah: Asisten Manajer Finance, Manager GAF, dan Direktur (US-85 kriteria 8); peran lain hanya melihat.

**Berkas yang diketahui terdampak:** `apps/web/src/halaman/anggaran-tahunan/TabPendapatan.tsx` (dan berkas induk tab), `anggaran-tahunan.test.tsx`

**Uji:** buka/lipat, isian ke proyek, total, kategori kosong, keadaan terkunci.

---

## US-87 — Form Tambah proyek dan ringkasan kategori

**Kriteria penerimaan**
1. Form "Tambah proyek" memiliki bagian opsional **"Target penjualan per bulan"** (dua belas bulan, Rp) memakai isian yang sama dengan dialog nilai. Dikosongkan = proyek bernilai 0 dan nilainya dapat diisi kemudian.
2. Angka pada kolom "Target penjualan 2027" di tabel proyek tampil jelas dapat diklik (ikon pensil atau gaya tautan yang konsisten) bagi yang berhak.
3. Tabel ringkasan kategori: kolom **"Belum dirinci per proyek"** dihapus. Kolom menjadi Kategori · Jumlah proyek · Target penjualan kategori (= jumlah proyek). Total tetap "Total Target Penjualan".
4. Teks keterangan di kepala halaman dan catatan kaki disesuaikan ("nilai proyek adalah target penjualan; tab Target Penjualan menampilkannya per kategori").

**Berkas yang diketahui terdampak:** `HalamanProyek.tsx`, `proyek.service.ts` (`RingkasanKategori`), `dto.ts` (`DtoTambahProyek`, bila nilai dikirim saat tambah), `proyek.test.tsx`

**Uji:** tambah proyek dengan dan tanpa nilai; ringkasan tanpa selisih; dialog nilai.

---

## US-88 — Impor Excel wajib berkolom proyek

**Kriteria penerimaan**
1. Lembar **Pendapatan/Target Penjualan** pada berkas ekspor dan impor memuat kolom **Kode Proyek** (mis. `P-27-01`). Lembar HPP, Beban Operasional, dan Lain-lain tidak berubah.
2. Impor mencocokkan baris ke proyek yang sudah terdaftar pada tahun itu; nilai bulan ditulis sebagai nilai proyek.
3. Baris tanpa Kode Proyek, dengan kode yang tidak dikenal, atau berkategori berbeda dari kategori proyek **ditolak, dan seluruh lembar penjualan ditolak** (tidak ada yang tersimpan sebagian). Laporan impor menyebut semua baris bermasalah sekaligus, lengkap dengan lembar, nomor baris, dan sebabnya dalam bahasa pengguna. Kategori hanya diubah di halaman Proyek & Kategori.
4. Ekspor lalu impor kembali (round trip) tidak mengubah angka.
5. Teks petunjuk di berkas ("jangan ubah kode akun atau kategori") ditambah kode proyek.
6. Konstanta posisi kolom (`KOLOM_KODE`, `KOLOM_KATEGORI`, `KOLOM_BULAN_PERTAMA`) disesuaikan untuk lembar penjualan.

**Berkas yang diketahui terdampak:** `apps/api/src/baris-anggaran/excel.ts`, `excel.service.ts`, `apps/api/src/impor/*` (periksa apakah impor data lain memakai format yang sama), uji impor/ekspor

**Uji:** berkas sah, kode proyek tidak dikenal, kategori tidak cocok, tanpa kolom proyek, round trip.

---

## US-89 — Pengosongan Target Penjualan yang sudah ada

**Latar:** Target Penjualan 2027 sekarang 14.499.518.912, hanya 2.600.459.826 yang punya proyek; sisanya tanpa proyek. Pemilik produk memutuskan mengosongkan dan mengisi ulang.

**Prasyarat:** tidak ada. Sistem belum live dan data yang ada adalah data uji, sehingga arsip ekspor tidak diperlukan. Skrip dijalankan langsung.

**Kriteria penerimaan**
1. Skrip/migrasi satu kali menghapus baris Target Penjualan (akun penjualan, ENT-15) yang tidak bersumber dari proyek, lalu membangun ulang dari nilai proyek (US-85).
2. Hanya dokumen berstatus **draf** (cakupan awal: 2027). Dokumen berlaku, diajukan, atau ditutup tidak disentuh; skrip melaporkan dokumen yang dilewati, dan bila ada, mencatatnya sebagai temuan karena targetnya belum memenuhi aturan "target = jumlah proyek".
3. Tiap dokumen yang diubah dicatat di Log Audit (jumlah baris dihapus, total sebelum dan sesudah).
4. Dapat dijalankan ulang tanpa efek tambahan (idempoten) dan menampilkan ringkasan sebelum menulis.
5. Setelah dijalankan, ringkasan Proyek & Kategori 2027 tidak memiliki selisih negatif, dan target kategori sama dengan nilai proyek.
6. Tanpa perubahan skema basis data bila tidak perlu; bila perlu migrasi, ikuti pola migrasi yang ada.

**Uji:** uji skrip pada basis data uji dengan dokumen draf dan berlaku; idempotensi; total sesudah = nilai proyek.

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Setiap US di-commit terpisah (`US-xx: <perubahan>`). Seluruh sprint memakai satu cabang dan satu PR (K-45).
- `CHANGELOG.md` diperbarui.
- Layar Proyek & Kategori dan tab Target Penjualan diperiksa pada keadaan terisi dan kosong, tahun draf dan terkunci, dan lebar desktop serta ponsel.
- Penyimpangan dari SRS ditulis di `DOCS/issues/` (sesi Claude Code tidak menyunting SRS).

## Di luar cakupan
- Mengubah rumus serapan, varians, PPN (Sprint 13) dan layar Siklus Kas / Laporan Berkala (masih usulan).
- Mengubah akun non-penjualan (HPP, beban, CAPEX) dan impor Excel tab selain penjualan.
- Mengubah sinkronisasi Jurnal dan pemetaan produk.

## Pertanyaan terbuka
Tidak ada. Seluruh pertanyaan (Q-A … Q-D dan pertanyaan tambahan) dijawab pemilik produk pada 19 Des 2026; hasilnya ada di bagian "Keputusan pemilik produk".

## Catatan untuk arsitek
Dokumen desain yang perlu diselaraskan setelah persetujuan: PRD (FR-04a, FR-08, FR-12, FR-13, BR-11), SRS (API-07, API-16 dihapus, ENT-09, ENT-15, aturan sumber Target Penjualan), keputusan baru (nomor oleh arsitek) yang menggantikan K-26 bagian "nilai proyek adalah rincian", dan Mockup (`revTab`, `P.proyek`, form Tambah proyek). Tambahan: hak mengubah nilai penjualan proyek dan tab Target Penjualan untuk Asisten Manajer Finance, Manager GAF, dan Direktur (SRS §6.2), serta aturan bahwa versi dokumen lama tidak berubah saat nilai proyek diubah.

## Templat perintah (K-45)

```
Kerjakan Sprint 14 di DOCS/planning/Sprint_14_Backlog_HiBudget.md (US-83 sampai US-89). Baca DOCS/CURRENT.md lebih dulu.
Commit setiap US secara terpisah (US-xx: <perubahan>). Pakai satu cabang dan buka hanya satu PR untuk seluruh sprint, sehingga hanya ada satu kali merge.
```
