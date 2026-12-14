# Product Backlog & Rencana Sprint — HiBudget v1.0

**Status** : BERLAKU · **Tanggal** : 2026-12-12 · **Pemilik produk** : Direktur PT Halotec Indonesia (K-36)
**Acuan** : PRD v1.0 (`product/PRD_HiBudget_v1.0.md`) · SRS v1.0 (`specs/SRS_HiBudget_v1.0.md`) · Mockup v1.0 (`design/mockup/index.html`)
**Pelaksana** : Claude Code pada repositori kode (`apps/api`, `apps/web`, `packages/shared`, `infra/`)

> Sesi perencanaan (arsitek) tidak mengubah kode aplikasi; sesi Claude Code tidak mengubah PRD/SRS/mockup
> tanpa instruksi pemilik produk (K-01, K-02). Perbedaan yang ditemukan saat mengkode dicatat sebagai isu
> (`issues/`, templat `templates/ISSUE.md`), bukan diselesaikan sendiri dengan mengubah dokumen.

## 1. Cara kerja

| Hal | Ketentuan |
| :--- | :--- |
| Panjang sprint | 2 minggu; 9 sprint (S1–S8 = rilis R1, S9 = R2) |
| Satuan kerja | **Cerita (US-xx)**; satu cerita = satu commit; satu sprint = satu PR dan satu kali merge (K-45); lolos CI, dapat diperagakan |
| Cabang | `feat/US-xx-<ringkas>` dari `main`; tanpa dorong langsung ke `main` |
| Pesan commit | `US-xx: <apa yang berubah>` |
| Perintah wajib sebelum PR | `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` |
| Migrasi | Satu migrasi Prisma per cerita; selalu maju; nama `US-xx_<ringkas>` |
| Demo | Akhir sprint: peragaan pada data contoh 2027 oleh pemilik produk |
| Ukuran | S ≈ ≤0,5 hari · M ≈ 1 hari · L ≈ 2–3 hari (kerja Claude Code, di luar waktu review) |

### Definition of Ready
1. Cerita menunjuk FR/BR/RUL/ENT/API yang relevan.
2. Layar acuannya ada di mockup v1.0, atau cerita menyatakan bahwa layarnya tidak ada di mockup.
3. Kriteria penerimaannya dapat diuji otomatis.

### Definition of Done
1. Kode + uji satuan + uji API lolos; cakupan aturan RUL yang disentuh 100%.
2. Hak akses diuji **positif dan negatif** (peran × cakupan, SRS-S05, SRS-S08).
3. Tidak ada penulisan apa pun ke Mekari Jurnal; tidak ada SQL ke basis data aplikasi lain (K-03).
4. Perubahan anggaran, keputusan, penutupan, pembukaan kembali, sinkronisasi tercatat di `audit_log`.
5. Angka yang tampil sama dengan mockup v1.0 untuk data contoh yang sama.
6. Tidak ada rahasia di repositori; variabel lingkungan terdokumentasi di `.env.example`.
7. `CHANGELOG.md` di repositori kode diperbarui; isu yang ditemukan dicatat di `DOCS/issues/`.

## 2. Epik

| Epik | Isi | FR utama | Sprint |
| :--- | :--- | :--- | :--- |
| **EP-01** Fondasi | Repositori, Docker Compose, PostgreSQL, Prisma, CI, kerangka NestJS & React, token desain dari mockup | SRS §3, §11 | S1 |
| **EP-02** Identitas | Akun lokal, undangan & aktivasi, peran, cakupan, Super User, log audit | FR-44…FR-45 | S1 |
| **EP-03** Master data | Tahun anggaran, COA, proyek & kategori, item CAPEX, aturan waktu kas | FR-01…FR-04a, FR-09, FR-17a | S2, S5 |
| **EP-04** Anggaran tahunan | Tujuh tab, pengisian, laba rugi, tambah baris akun, salin tahun lalu, mode presentasi | FR-06…FR-14c | S2, S3 |
| **EP-05** Persetujuan & siklus | Pengajuan, persetujuan berjenjang & paralel, tutup, buka kembali | FR-24…FR-29, FR-14j, FR-23a…FR-23c | S4 |
| **EP-06** Anggaran kas tahunan | Bagian A–F, rencana invoice, jadwal piutang/hutang awal, memo bawaan | FR-14d…FR-14h | S5 |
| **EP-07** Anggaran kas mingguan | Pembangkitan dari kas tahunan, pengisian mingguan, baris manual, ekspor lembar | FR-15…FR-23 | S6 |
| **EP-08** Integrasi Jurnal | `JurnalGateway`, pekerjaan sinkron, salinan realisasi, layar Sinkronisasi | FR-30…FR-37 | S7 |
| **EP-09** Dasbor & laporan | Dasbor berfilter periode, 3 layar laporan, serapan, ekspor | FR-38…FR-43, FR-46…FR-57 | S8 |
| **EP-10** Notifikasi | Surel + lonceng saat status berubah, pengingat | FR-28 | S4 |
| **EP-11** **[R2]** Luring & Excel | Impor CSV buku besar, impor/ekspor Excel anggaran | FR-36a, FR-36b, FR-13 | S9 |

## 3. Product backlog

Prioritas: **P1** wajib rilis R1 · **P2** sebaiknya ada di R1 · **P3** boleh menyusul.

### EP-01 Fondasi

| ID | Cerita | Kriteria penerimaan (ringkas) | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-01 | Kerangka repositori monorepo (`apps/api`, `apps/web`, `packages/shared`, `infra/docker`) | `pnpm install` lalu `pnpm dev` menjalankan API dan web; README menjelaskan perintahnya | M | P1 |
| US-02 | PostgreSQL + Prisma + migrasi awal + seed peran | `docker compose up` menyiapkan basis data; `prisma migrate deploy` dan seed berjalan ulang tanpa galat | M | P1 |
| US-03 | CI GitHub Actions: lint, uji, bangun citra | PR gagal bila salah satu langkah gagal | S | P1 |
| US-04 | Token desain & komponen dasar dari mockup (warna HALOTEC, `DataTable`, chip, note, modal) | Halaman contoh menampilkan tabel dengan kepala merek, garis kolom, baris selang-seling, kolom beku | L | P1 |
| US-05 | Kerangka tata letak aplikasi: menu samping, kepala halaman, lencana status Jurnal | Menu mengikuti hak akses; tampilan sama dengan mockup | M | P1 |
| US-68 | **Perkakas data uji dari berkas Jurnal nyata**: pengurai buku besar `data/jurnal_general_ledger_*.csv` menjadi data pengembangan (akun, realisasi per bulan, invoice, penerimaan, saldo bank) | `pnpm seed:jurnal` mengisi basis data pengembangan; debit = kredit diverifikasi; saldo kas dan piutang cocok dengan neraca 30/11/2026 | M | P1 |

### EP-02 Identitas

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-06 | Masuk dengan akun lokal (surel + kata sandi, Argon2id, kunci 5 kali gagal) | Sesi cookie `httpOnly`; sesi kedaluwarsa dapat diperbarui; percobaan gagal tercatat | M | P1 |
| US-07 | Undangan & aktivasi pengguna (token 72 jam, sekali pakai) | Pengguna baru berstatus *menunggu aktivasi* dan tidak dapat masuk; aktivasi menetapkan kata sandi | M | P1 |
| US-08 | Setel ulang kata sandi lewat tautan | Tautan sekali pakai; kata sandi lama tidak berlaku setelah ganti | S | P1 |
| US-09 | Administrasi pengguna: tambah, ubah peran, ubah cakupan, nonaktifkan | Surel ganda ditolak; peringatan bila ada peran tanpa pengguna aktif | M | P1 |
| US-10 | Penegakan peran × cakupan di API (`DocumentStateGuard`, `ScopeGuard`) | Uji negatif: staf Medan menyunting akun Jakarta → 403; akun bersama → 403 | L | P1 |
| US-11 | Super User (Direktur) | Seluruh menu terbuka; tetap tidak dapat memutuskan tahap GAF Manajer | S | P1 |
| US-12 | Log audit (hanya tambah) + layar Log Audit | Setiap tulis dokumen menghasilkan satu baris; `UPDATE`/`DELETE` ditolak basis data | M | P1 |

### EP-03 Master data

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-13 | Tahun anggaran: buat, status, saldo kas awal | Satu tahun aktif; status mengikuti FR-01 | S | P1 |
| US-14 | COA: tabel akun + kelompok + lokasi (Medan/Jakarta/Bersama) + layar Daftar Akun | Akun hanya-baca; kolom lokasi dapat disunting Admin/AMF; penanda "belum dianggarkan". **Data awal dari `data/jurnal_chart_of_accounts_2026-12-12.xlsx` (197 akun)** | M | P1 |
| US-15 | Master proyek & kategori (4 kategori) | Kategori per tahun anggaran; proyek tanpa produk Jurnal diperbolehkan | M | P1 |
| US-16 | Perpindahan kategori memindahkan nilai anggaran proyek | Total anggaran pendapatan tidak berubah; tercatat di audit (RUL/FR-04a) | M | P1 |
| US-17 | Item aset CAPEX | Tambah/ubah/hapus item; tanpa penyusutan | S | P1 |
| US-18 | Aturan waktu kas: kelola (tambah/ubah/hapus) + daftar akun belum tercakup | Hapus aturan memperingatkan jumlah akun terdampak; daftar akun tak tercakup tampil | M | P1 |

### EP-04 Anggaran tahunan

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-19 | Dokumen anggaran tahunan + status + versi | Satu versi berlaku per tahun; status mengikuti FR-14j | M | P1 |
| US-20 | Tab Pendapatan (kategori × akun × bulan) | Kategori wajib untuk akun pendapatan; total per akun dan per kategori benar | L | P1 |
| US-21 | Tab HPP, Beban Operasional, Lain-lain dengan kelompok yang dapat dibuka | Subtotal kelompok dan bagian sama dengan mockup | L | P1 |
| US-22 | Tab CAPEX | Baris per item aset; total masuk memo laba rugi | S | P1 |
| US-23 | Tab Laba Rugi (hasil hitung, susunan `IS (Rp)`) | RUL-01…RUL-03 diuji; nilai negatif ditandai | M | P1 |
| US-24 | Tambah baris akun dari COA | Hanya akun COA yang belum dianggarkan; mulai bernilai nol | S | P1 |
| US-25 | Salin dari anggaran/realisasi tahun lalu | Menimpa nilai yang ada setelah konfirmasi; tercatat di audit | M | P2 |
| US-26 | Mode presentasi (Anggaran Tahunan) | Satu layar penuh, pemindah tab, keluar dengan Esc | S | P2 |
| US-27 | Penyuntingan setelah status Berlaku + pencatatan audit | Dokumen `diajukan`/`ditutup` menolak penyuntingan (409) | M | P1 |

### EP-05 Persetujuan & siklus dokumen

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-28 | Ajukan anggaran tahunan | Dokumen terkunci; penyetuju tahap 1 menerima notifikasi | S | P1 |
| US-29 | Persetujuan berjenjang AMF → GAF Manajer → Direktur | Direktur tidak melihat tombol saat status menunggu GAF; penolakan mengembalikan ke draf dengan alasan wajib | M | P1 |
| US-30 | Persetujuan paralel anggaran kas (GAF ‖ Direktur) | Status *disetujui* hanya bila keduanya menyetujui (K-12) | M | P1 |
| US-31 | Tutup dokumen (tahunan & kas) oleh GAF Manajer atau Direktur | Setelah ditutup seluruh penyuntingan ditolak | S | P1 |
| US-32 | Buka kembali — hanya Direktur, alasan wajib | Peran lain 403; alasan tersimpan dan tampil di audit | S | P1 |
| US-33 | Kotak Persetujuan: daftar dokumen menunggu keputusan pengguna | Dokumen yang menunggu pengguna terpilih otomatis; jumlah tampil di dasbor | M | P1 |
| US-34 | Riwayat persetujuan pada dokumen | Tidak dapat diubah; menampilkan peran, waktu, alasan | S | P2 |

### EP-06 Anggaran kas tahunan

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-35 | Kerangka layar Kas Tahunan (A–F + memo) | Saldo berantai benar (RUL-07, RUL-10); baris sumber ditandai ANGGARAN/JURNAL/MANUAL | L | P1 |
| US-36 | B1: tarik piutang terbuka dari Jurnal, jadwalkan per bulan | Mendukung dua tingkat rincian: **per nomor invoice** dan **per pelanggan** (ekspor umur piutang saat ini hanya per pelanggan); nilai dapat disunting; total tidak melebihi sisa piutang | M | P1 |
| US-37 | B2: rencana invoice per invoice + rekonsiliasi dengan anggaran kategori | Selisih antara nilai invoice dan anggaran kategori tampil | L | P1 |
| US-38 | B3, D4: baris manual (penerimaan lain, pajak & setoran) | Dapat ditambah dan dihapus; tercatat di audit | S | P1 |
| US-39 | D1: tarik hutang terbuka dan jadwalkan | Sumber ganda: laporan umur hutang **dan** saldo kewajiban dari neraca (pajak, BPJS, hutang lain), karena umur hutang dapat kosong seperti pada 30/11/2026 | M | P1 |
| US-40 | D2, D3: hitung otomatis dari anggaran tahunan lewat aturan waktu kas | RUL-05 diuji termasuk Januari untuk aturan `nxt_*`; akun `nonkas` dikecualikan | M | P1 |
| US-41 | Memo piutang & hutang akhir tahun | RUL-11 diuji; nilai Desember menjadi saldo awal tahun berikutnya | S | P1 |

### EP-07 Anggaran kas mingguan

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-42 | Dokumen kas per bulan + status + saldo awal dari bulan sebelumnya | RUL-15, RUL-16 diuji | M | P1 |
| US-43 | Bangkitkan baris turunan dari kas tahunan (RUL-14) | Nilai hasil bangkitan tersalin dan tidak berubah saat anggaran tahunan disunting | L | P1 |
| US-44 | Pengisian per minggu + penambahan baris manual + penanda di luar anggaran | Total bulan = jumlah 4 minggu; baris manual terjumlah terpisah | M | P1 |
| US-45 | Penyuntingan setelah Disetujui + pencatatan audit (K-20, K-21) | Dokumen `diajukan`/`ditutup` menolak; `disetujui` menerima | S | P1 |
| US-46 | Ekspor lembar kas (PDF/XLSX) dengan kolom tanda tangan GAF Manajer | Berkas dapat diunduh; isi sama dengan layar | M | P2 |

### EP-08 Integrasi Jurnal

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-47 | `JurnalGateway` + tiruan (mock) untuk pengembangan | Seluruh pemanggilan MCP hanya lewat gateway; tiruan memberi data contoh 2027 | L | P1 |
| US-48 | Pekerjaan sinkron pg-boss (harian 06:00 + manual) + `sync_run` | Sinkron berulang bersifat idempotent (SRS-I04); kegagalan tidak merusak data lama | L | P1 |
| US-49 | Salinan realisasi: akun per bulan, invoice, penerimaan, saldo bank, CAPEX, aging | Tabel `real_*` terisi; `source` dan `sync_run_id` terisi; penerimaan menyimpan **nomor invoice** agar pemisahan omzet (RUL-27) dapat dihitung | L | P1 |
| US-50 | Gerbang realisasi (RUL-25) | Realisasi hanya tampil untuk tahun `berlaku`/`ditutup` dan bulan kas `disetujui`/`ditutup`; selain itu "—" beserta sebabnya | M | P1 |
| US-51 | Layar Sinkronisasi Jurnal: sumber data, periode, riwayat, pemicu manual | Sesuai mockup; saat MCP mati menampilkan keadaan nonaktif (FR-37) | M | P1 |
| US-52 | Pemetaan produk Jurnal → proyek; laporan yang belum terpetakan | Invoice tanpa pemetaan tetap tersimpan dan terdaftar | M | P2 |

### EP-09 Dasbor & laporan

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-53 | Dasbor: filter periode (RUL-26) + bagian Pendapatan (pendapatan vs omzet dua komponen) | Angka sama dengan mockup; serapan memakai anggaran periode penuh | L | P1 |
| US-54 | Dasbor: bagian Biaya & laba (HPP vs Operasional, laba kotor, laba operasional) | RUL-24 diuji; tabel per kelompok akun dengan serapan | L | P1 |
| US-55 | Dasbor: Kas & CAPEX + status dokumen + pesan menurut peran | Saldo proyeksi vs realisasi; pesan penyetuju/penyusun/cakupan | M | P1 |
| US-56 | Ambang serapan (K-23) sebagai komponen bersama | <70% merah, 70–90% kuning, >90% hijau, peringatan <50%; pembagi nol → "—" | S | P1 |
| US-57 | Layar Anggaran vs Realisasi + mode presentasi | Kelompok dapat dibuka; varians sesuai BR-12 | M | P1 |
| US-58 | Layar Pendapatan: Invoice vs Kas + bagian Omzet | Pemisahan pembayaran invoice tahun lalu dan tahun ini (K-35) | M | P1 |
| US-59 | Layar Laporan Kas Mingguan per baris (proyeksi/realisasi/selisih) + mode presentasi | Warna selisih mengikuti sisi penerimaan/pengeluaran | L | P1 |
| US-60 | Ekspor laporan (XLSX/PDF) | Angka pada berkas sama dengan layar | M | P2 |

### EP-10 Notifikasi

| ID | Cerita | Kriteria penerimaan | Uk. | P |
| :--- | :--- | :--- | :-: | :-: |
| US-61 | Pengirim surel + antarmuka `NotificationChannel` | Surel terkirim saat diajukan, disetujui, ditolak, ditutup, dibuka kembali | M | P1 |
| US-62 | Notifikasi dalam aplikasi (lonceng) + tandai dibaca | Jumlah belum dibaca tampil; menautkan ke dokumennya | S | P2 |
| US-63 | Pengingat dokumen menunggu > 2 hari kerja | Pekerjaan terjadwal; tidak mengirim ganda | S | P3 |

### EP-11 **[R2]**

| ID | Cerita | Uk. | P |
| :--- | :--- | :-: | :-: |
| US-64 | Unggah CSV buku besar + pemetaan kolom tersimpan | L | R2 |
| US-65 | Validasi & pratinjau (debit=kredit, akun tak dikenal, baris ganda, periode) | L | R2 |
| US-66 | Terapkan impor (mengganti periode) + penandaan sumber data | M | R2 |
| US-67 | Impor/ekspor Excel anggaran tahunan (FR-13) | M | R2 |

## 4. Rencana sprint

| Sprint | Tujuan | Cerita | Peragaan akhir sprint |
| :--- | :--- | :--- | :--- |
| **S1** | Fondasi berjalan dan identitas aman | US-01 … US-12, US-68 | Masuk sebagai tiap peran; menu dan hak sesuai; undangan pengguna baru; log audit terisi |
| **S2** | Master data dan rangka anggaran | US-13 … US-18, US-19, US-20 | Membuat tahun 2027, mengisi tab Pendapatan, memindahkan proyek antarkategori |
| **S3** | Anggaran tahunan lengkap | US-21 … US-27 | Menyusun anggaran 2027 penuh, Laba Rugi otomatis, mode presentasi |
| **S4** | Alur persetujuan hidup | US-28 … US-34, US-61, US-62 | AMF mengajukan → GAF → Direktur; tutup; buka kembali; surel masuk |
| **S5** | Anggaran kas tahunan | US-35 … US-41 | Saldo kas 12 bulan, rencana invoice, memo bawaan ke 2028 |
| **S6** | Anggaran kas mingguan | US-42 … US-46 | Kas Januari dibangkitkan dari kas tahunan, disetujui paralel, ditutup, diekspor |
| **S7** | Realisasi dari Jurnal | US-47 … US-52 | Sinkron harian berjalan; realisasi Jan–Mar masuk; MCP dimatikan → layar menjelaskan |
| **S8** | Dasbor & laporan, siap R1 | US-53 … US-60, US-63 | Peragaan menyeluruh untuk UAT; seluruh angka sama dengan mockup |
| **S9** | **[R2]** luring & Excel | US-64 … US-67 | Impor buku besar menggantikan MCP yang mati |

### Ketergantungan kritis
1. **US-10 (penegakan peran × cakupan)** mendahului seluruh cerita pengisian anggaran.
2. **US-18 (aturan waktu kas)** mendahului US-40 dan US-43.
3. **US-35 … US-41 (kas tahunan)** mendahului US-43 (kas mingguan diturunkan darinya).
4. **US-47 … US-49 (realisasi)** mendahului seluruh EP-09.
5. **US-56 (ambang serapan)** dipakai bersama oleh US-53, US-54, US-57.

### Risiko sprint
| Risiko | Sprint | Penanganan |
| :--- | :--- | :--- |
| MCP Jurnal belum siap | S7 | US-47 memakai tiruan yang diisi dari buku besar nyata (US-68); peralihan ke MCP tidak mengubah modul lain |
| Pendapatan per proyek belum dapat ditarik (ekspor tanpa kolom produk) | S7, S8 | Sampai ekspor daftar invoice tersedia, layar per proyek menampilkan keadaan kosong dengan sebabnya; perhitungan per akun tetap berjalan |
| Perbedaan pembulatan terhadap Excel | S2–S3 | Uji rekonsiliasi (SRS-T04) dijalankan sejak tab pertama selesai |
| Volume baris anggaran membuat layar berat | S3 | Virtualisasi baris pada `DataTable` disiapkan di US-04 |
| Surel internal tidak terkirim | S4 | Notifikasi lonceng (US-62) menjadi jalur cadangan; kegagalan kirim tercatat |

## 5. Yang perlu disiapkan sebelum S1

| No | Hal | Penanggung jawab |
| :--- | :--- | :--- |
| 1 | Repositori kode (GitHub) dan akses Claude Code | HALOTEC |
| 2 | VM internal untuk penerapan + nama domain internal | HALOTEC |
| 3 | Kredensial SMTP untuk notifikasi surel | HALOTEC |
| 4 | Daftar pengguna awal: nama, surel, peran, cakupan | Pemilik produk |
| 5 | ~~Ekspor COA, buku besar, neraca, umur piutang/hutang~~ — **sudah diterima 12 Des 2026**, tersimpan di `DOCS/data/` | ✔ selesai |
| 5a | Ekspor lanjutan: daftar invoice penjualan beserta produk, umur piutang per nomor invoice, daftar produk & kategori produk | GAF / Asisten Manajer Finance |
| 6 | Titik akhir dan token MCP Jurnal bila sudah tersedia | Tim MCP HALOTEC |

## Riwayat dokumen

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 (rev. 1) | 2026-12-12 | Penyesuaian setelah berkas ekspor Jurnal nyata diterima: US-68 (perkakas data uji dari buku besar) ditambahkan ke S1; US-14, US-36, US-39, US-49 diperjelas; daftar persiapan dan risiko sprint diperbarui. |
| 1.0 | 2026-12-12 | Versi pertama: 11 epik, 67 cerita (US-01 … US-67), rencana 9 sprint, aturan kerja dan Definition of Done untuk Claude Code. |
