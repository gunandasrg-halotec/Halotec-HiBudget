# Prompt untuk Claude Code — Perbaikan PB-01 … PB-04

> Salin seluruh isi blok di bawah ini ke sesi Claude Code yang dijalankan di
> `/Users/gunandasiregar/Documents/CodingWork/HiBudget`.
> Untuk putaran perbaikan berikutnya, ganti daftar ceritanya saja.

---

Kamu melanjutkan pengembangan **HiBudget** — aplikasi anggaran internal PT Halotec Indonesia yang **sudah berjalan di produksi** (<https://hibudget.halotec.my.id>). Akar kerja: `/Users/gunandasiregar/Documents/CodingWork/HiBudget`. Semua jawaban dan tulisan dalam **bahasa Indonesia**.

Backlog v1.0 (US-01 … US-68, sembilan sprint) sudah selesai dan diterapkan. Putaran ini adalah **perbaikan**, bukan fitur baru: tiga di antaranya lahir dari keputusan pemilik produk tertanggal 13 Desember 2026 dan **mengubah angka anggaran**, jadi harus benar, bukan sekadar jalan.

## 1. Baca dulu, sebelum menulis kode apa pun

1. `git pull` — dokumen baru saja diperbarui arsitek; jangan bekerja dari salinan lama.
2. `AGENTS.md` dan `DOCS/CURRENT.md` — versi yang berlaku sekarang: **PRD v1.0 rev. 10**, **SRS v1.0 rev. 10**, **Mockup v1.0 rev. 1**.
3. `DOCS/planning/Backlog_Perbaikan_HiBudget.md` — isi dan kriteria penerimaan PB-01 … PB-11.
4. `DOCS/decisions/2026-12-13_Keputusan_Tertunda_Q23-Q26.md` dan **K-38 … K-41** di `DOCS/decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md` — alasan di balik ketiga perbaikan pertama.
5. SRS **RUL-31**, **RUL-32**, **SRS-I12**, **SRS-I04**, **ENT-33**; PRD **FR-14f**, **FR-23b**.
6. `DOCS/handover/2026-12-13_catatan-arsitek-sprint-1-9.md` — keadaan kode dan jebakan yang sudah diketahui.

Setelah membaca, tulis ringkasan maksimal 15 baris: rencana pengerjaan tiap cerita, berkas yang akan kamu sentuh, dan hal yang masih kamu ragukan. **Tunggu persetujuan saya sebelum menulis kode.**

## 2. Batas yang tidak boleh dilanggar

- **Jangan mengubah** `DOCS/product/`, `DOCS/specs/`, `DOCS/design/`, `DOCS/decisions/`, `DOCS/planning/` (K-02). Temuan yang bertentangan dicatat sebagai isu di `DOCS/issues/` memakai `DOCS/templates/ISSUE.md`, lalu lanjutkan dengan asumsi paling masuk akal dan sebutkan di PR.
- **Jangan menerapkan ke produksi.** Alur kerja "Deploy produksi" dijalankan manual oleh pemilik produk. Tugasmu berhenti di PR yang hijau; sebutkan di PR bila ada migrasi yang perlu dijalankan saat penerapan.
- Produksi **sudah berisi data**. Migrasi selalu maju dan harus aman atas data yang ada; tidak ada `prisma migrate reset`.
- HiBudget **tidak pernah menulis ke Mekari Jurnal** dan tidak menerima input realisasi (BR-14, K-14). Integrasi hanya lewat perkakas MCP bernama, tanpa SQL langsung (K-03).
- Tidak ada rahasia di repositori — hanya `.env.example`.
- **Mockup acuan utama** (K-01). Mockup v1.0 rev. 1 sudah memuat layar untuk PB-04.

## 3. Yang dikerjakan

Kerjakan berurutan dalam satu cabang (lihat §4). **PB-01 sampai PB-03 wajib selesai sebelum siklus anggaran 2027 dikunci.**

### PB-01 — Kewajiban awal tahun tidak terhitung dua kali di Januari (K-38, RUL-31)

Gaji Desember beserta BPJS dan PPh 21-nya masuk dua kali: sebagai kewajiban pada potret D1, dan sebagai akrual Desember yang dijadwalkan ke Januari oleh aturan `nxt_*` (D2).

- Untuk **setiap akun** yang punya saldo pada potret `ap_open`, nilai **bulan Januari** pada baris D2 untuk akun itu **dinolkan**. Perhitungan per akun, bukan per total. Aturan `nxt_*` bekerja normal mulai Februari.
- Potret yang sah bertanggal **31 Desember tahun sebelumnya, setelah tutup buku**. Potret lebih awal tetap boleh dipakai, tetapi jawaban API dan layar memuat **peringatan** bahwa akrual Desember belum tercakup.
- Uji: potret berisi BPJS dan PPh 21 → Januari D2 untuk akun gaji nol, Februari tidak berubah, total kas tahunan turun persis sebesar saldo akun itu. Potret 30 November → peringatan muncul, perhitungan tetap jalan.

### PB-02 — Sinkron dan impor hanya mengganti bulan yang datanya diterima (K-39, SRS-I12)

Sekarang keduanya menghapus seluruh rentang periode, sehingga sumber yang satu mengosongkan data sumber yang lain. Ini sudah pernah menghapus realisasi 2026 hasil `seed:jurnal`.

- Hapus-lalu-tulis dibatasi pada **bulan yang benar-benar dikembalikan sumbernya**. Bulan yang tidak dikembalikan tetap utuh beserta `source` dan `sync_run_id`-nya. Berlaku untuk sinkron MCP maupun impor CSV.
- Tidak ada aturan prioritas antarsumber: sumber terakhir yang mengirim data untuk sebuah bulan menjadi pemilik bulan itu.
- Uji: basis data berisi realisasi 2026 dari impor CSV, lalu sinkron sumber yang hanya memuat 2027 dijalankan → seluruh baris 2026 utuh dan penandanya tetap CSV. Sebaliknya, impor Januari–Maret tidak menyentuh April.

### PB-03 — Pengeluaran kas per minggu (K-41, RUL-32)

- Hitung realisasi pengeluaran kas dari **mutasi kredit akun kas dan bank di buku besar**, dikelompokkan menurut tanggal transaksi ke minggu 1–4 (RUL-13).
- **Keluarkan pemindahan antarrekening sendiri** dengan memasangkan mutasi debit dan kredit yang bertanggal dan bernomor transaksi sama.
- Rincian **per baris anggaran** tetap `null` dan ditampilkan "—" beserta sebabnya; itu menunggu MCP.
- Uji terhadap berkas buku besar nyata di `DOCS/data/`: jumlah pengeluaran empat minggu sama dengan pengeluaran bulan yang selama ini dihitung sebagai turunan (saldo awal + penerimaan − saldo akhir), setelah pemindahan antarrekening dikeluarkan.

### PB-04 — Pemilih tahun anggaran

Tanpa ini, tahun yang sudah Ditutup tidak dapat dibuka kembali: layar selalu pindah ke tahun terbaru yang belum ditutup, sehingga tombol "Buka kembali" tidak pernah terlihat.

- Pemilih tahun pada bilah atas, sesuai **mockup v1.0 rev. 1** (`DOCS/design/mockup/index.html`): daftar tahun beserta statusnya, dan seluruh layar anggaran, kas, dasbor, serta laporan mengikuti tahun yang dipilih.
- Tahun berstatus Ditutup terbuka sebagai hanya-baca, dengan tombol **Buka kembali** hanya untuk Direktur (K-20, K-24).
- Uji: Direktur membuka tahun yang sudah ditutup dan dapat membukanya kembali; peran lain tidak melihat tombol itu; berpindah tahun tidak membocorkan angka tahun lain ke layar.

## 4. Cara kerja — satu cabang, satu PR, satu penggabungan

Keempat cerita digabung **sekali saja**, bukan satu per satu.

1. **Satu cabang** `feat/pb-01-04-perbaikan` dari `main`, dan **satu PR** untuk keempat cerita. Tanpa dorong langsung ke `main`.
2. **Satu commit per cerita**, berurutan PB-01 → PB-02 → PB-03 → PB-04. Pesan commit diawali kode cerita dan menyebut kode dokumen yang dikerjakan: `PB-01: … (K-38, RUL-31, FR-14f)`. Jangan mencampur dua cerita dalam satu commit — riwayatnya harus tetap terbaca per cerita meski penggabungannya sekali.
3. Migrasi Prisma dibuat per cerita bila memang perlu; selalu maju; nama `pb_xx_<ringkas>`. Satu PR boleh memuat lebih dari satu migrasi. Sebutkan di PR cerita mana yang tidak butuh migrasi.
4. Jalankan gerbang wajib **setiap kali satu cerita selesai**, dan sekali lagi atas seluruh cabang sebelum PR dibuka — semuanya harus hijau: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm -F api test:e2e && pnpm -F web build`.
5. Deskripsi PR memuat **satu bagian per cerita**: apa yang berubah, kode dokumen yang dirujuk, cara memeragakan, asumsi yang diambil, dan migrasi yang perlu dijalankan saat penerapan. Di bagian atas, satu ringkasan tentang apa yang berubah pada angka.
6. `CHANGELOG.md` diperbarui pada tiap cerita, dalam commit cerita itu.
7. **Bila satu cerita ternyata terhambat**, jangan menahan sisanya: keluarkan cerita itu dari cabang, laporkan sebabnya, dan gabungkan yang sudah selesai. Jangan pula membuka PR setengah jadi dengan harapan diperbaiki setelah digabung.

## 5. Definition of Done

1. Kode + uji satuan + uji API lolos; aturan RUL yang disentuh tercakup 100%.
2. Hak akses diuji **positif dan negatif** (peran × cakupan).
3. **PB-01 dan PB-03 diuji terhadap berkas nyata di `DOCS/data/`**, bukan hanya data karangan.
4. Tidak ada penulisan ke Mekari Jurnal; tidak ada SQL ke basis data aplikasi lain.
5. Perubahan tercatat di `audit_log` sebagaimana berlaku.
6. Angka yang tampil sama dengan mockup v1.0 rev. 1 untuk data contoh yang sama.
7. Tidak ada rahasia di repositori; `CHANGELOG.md` diperbarui; temuan dicatat di `DOCS/issues/`.

## 6. Kapan bertanya, kapan memutuskan sendiri

- **Putuskan sendiri** dan catat di PR: penamaan berkas, struktur modul internal, bentuk uji.
- **Tanya saya dulu**: apa pun yang mengubah angka di luar yang diminta keempat cerita ini, perubahan skema yang menyimpang dari ENT-xx, penambahan ketergantungan baru, apa pun yang menyentuh kredensial atau akses Jurnal, dan **apa pun yang menyentuh produksi**.

## 7. Yang saya harapkan di akhir putaran ini

**Satu PR hijau** berisi empat commit — satu per cerita — yang siap saya tinjau sekali dan terapkan sendiri ke produksi. Deskripsinya memuat satu bagian per cerita beserta satu kalimat jelas tentang apa yang berubah pada angka. Khusus PB-01 dan PB-03, sertakan perbandingan angka **sebelum dan sesudah** atas data uji dari buku besar nyata, supaya saya bisa melihat pengaruhnya pada anggaran kas sebelum menyetujui.

Mulai dari langkah 1: `git pull`, baca dokumennya, lalu laporkan ringkasanmu.
