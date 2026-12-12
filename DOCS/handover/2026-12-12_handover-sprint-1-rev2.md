# Handover Sprint 1 (rev. 2) — HiBudget

**Tanggal:** 2026-12-12
**Dari:** sesi Claude Code (pengkodean aplikasi)
**Untuk:** tim yang melanjutkan setelah Sprint 1
**Repositori:** <https://github.com/gunandasrg-halotec/Halotec-HiBudget>
**Menggantikan:** `2026-12-12_handover-sprint-1.md` (ditulis saat US-08 selesai). Berkas itu
dibiarkan apa adanya sebagai riwayat; yang berlaku adalah berkas ini.

---

## 1. Keadaan sekarang

**Seluruh tiga belas cerita Sprint 1 selesai.** US-01…US-08 dan US-68 (PR #1…#9) sudah
digabung ke `main`. US-09…US-12 terbuka sebagai PR bertumpuk #10…#13, berbasis `main`.

| PR | Cerita | Cabang | CI |
| :-- | :-- | :-- | :-- |
| [#1](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/1) | US-01 kerangka monorepo | `feat/US-01-kerangka-monorepo` | hijau |
| [#2](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/2) | US-02 skema identitas awal | `feat/US-02-postgres-prisma` | hijau |
| [#3](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/3) | US-03 CI dan citra Docker | `feat/US-03-ci-github-actions` | hijau |
| [#4](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/4) | US-68 data uji dari ekspor Jurnal | `feat/US-68-data-uji-jurnal` | hijau |
| [#5](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/5) | US-04 pustaka komponen | `feat/US-04-token-komponen` | hijau |
| [#6](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/6) | US-05 kerangka tata letak | `feat/US-05-kerangka-tata-letak` | hijau |
| [#7](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/7) | US-06 masuk dengan akun lokal | `feat/US-06-masuk-lokal` | hijau |
| [#8](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/8) | US-07 undangan dan aktivasi | `feat/US-07-undangan-aktivasi` | hijau |
| [#9](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/9) | US-08 setel ulang kata sandi | `feat/US-08-setel-ulang-kata-sandi` | hijau |
| [#10](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/10) | US-09 administrasi pengguna | `feat/US-09-administrasi-pengguna` | lihat PR |
| [#11](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/11) | US-10 penegakan peran × cakupan | `feat/US-10-penegakan-peran-cakupan` | lihat PR |
| [#12](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/12) | US-11 Super User Direktur | `feat/US-11-super-user-direktur` | lihat PR |
| [#13](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/13) | US-12 log audit | `feat/US-12-log-audit` | lihat PR |

### Yang pertama harus Anda putuskan

1. **Urutan penggabungan.** PR #1…#9 sudah digabung. Gabungkan #10 → #11 → #12 → #13
   berurutan; setelah satu digabung, ubah basis PR berikutnya ke `main` (otomatis bila cabang
   yang digabung dihapus).
2. **Cabang `ccr-bda9932f-39rhtv`** sudah dipecah menjadi empat cabang `feat/US-09…US-12`,
   satu commit per cerita, dengan `git cherry-pick` ke atas `main`. Cabang lama tidak lagi
   diperlukan setelah PR #10…#13 digabung.

### Angka

- **195 uji satuan** (47 shared + 80 API + 68 web), naik dari 100.
- **97 uji e2e API** (Testcontainers, PostgreSQL 17 sungguhan), naik dari 59.
- Gerbang wajib yang dijalankan di sesi terakhir: `pnpm lint`, `format:check`, `typecheck`,
  `pnpm test`, `pnpm -F web build` — seluruhnya hijau.

---

## 2. Definition of Done yang BELUM tertutup — baca ini lebih dulu

Tiga hal berikut belum terpenuhi. Semuanya tercatat, tidak ada yang disembunyikan, tetapi
**Sprint 1 belum boleh dinyatakan selesai sebelum ketiganya dikerjakan.**

### 2.1 Tiga puluh delapan uji e2e belum pernah dijalankan

Sesi yang mengerjakan US-09…US-12 **tidak punya Docker**, sehingga
`pnpm -F api test:e2e` tidak pernah berjalan sekali pun di sana. Uji berikut sudah ditulis dan
lolos pemeriksaan tipe, tetapi **belum pernah dieksekusi**:

| Berkas | Uji | Cerita |
| :-- | :-: | :-- |
| `apps/api/test/pengguna.e2e-spec.ts` | 23 | US-09, US-10, US-11 |
| `apps/api/test/audit.e2e-spec.ts` | 15 | US-12 |

Lolos pemeriksaan tipe bukan jaminan lolos saat dijalankan. **Langkah pertama Anda**: jalankan
`pnpm db:up && pnpm -F api test:e2e` di mesin ber-Docker, atau jalankan CI pada cabangnya.
Perbaiki apa yang gagal sebelum menggabung. Kriteria penerimaan US-12 (`UPDATE`/`DELETE` pada
`audit_log` ditolak basis data) justru hanya terbukti lewat uji ini.

Enam puluh sembilan uji e2e sisanya sudah hijau di CI pada PR #1…#9.

### 2.2 Uji negatif cakupan US-10 belum lewat HTTP

`DOCS/issues/2026-12-12_uji-negatif-cakupan-belum-lewat-http.md`. Kriteria penerimaan US-10
("staf Medan menyunting akun Jakarta → 403; akun bersama → 403") terbukti pada tingkat penjaga,
bukan lewat permintaan HTTP, karena pada akhir US-10 belum ada rute yang menyentuh akun.
`PenjagaCakupan` sudah terpasang menyeluruh dan langsung bekerja begitu sebuah titik akhir
memakai `@ButuhCakupanAkun(...)`. **US-14 atau US-20 wajib menambahkan dua uji e2e itu** dan
menyebut US-10 di deskripsi PR-nya.

### 2.3 Perbandingan visual dengan mockup belum pernah dilakukan

Untuk **US-04, US-05, US-06, US-07, US-09, dan US-12**. Sesi pengkodean tidak dapat membuka
pratinjau peramban. Mockup adalah acuan utama (K-01), jadi ini harus diperiksa sebelum rilis.

Khusus **layar masuk dan aktivasi**: mockup v1.0 **tidak memuat kedua layar itu sama sekali**,
sehingga tidak ada acuan untuk dibandingkan. Yang dibutuhkan bukan perbandingan, melainkan
keputusan pemilik produk — mockup ditambah dulu, atau layar yang ada diterima apa adanya.

---

## 3. Cara menjalankan dari nol

```bash
pnpm install
cp .env.example .env            # isi JWT_SECRET dengan nilai acak minimal 32 karakter
pnpm db:up                      # PostgreSQL 17 lewat Docker
pnpm db:deploy                  # migrasi
pnpm db:seed                    # peran, tahun anggaran, data acuan
pnpm seed:jurnal                # data uji dari ekspor Jurnal nyata (opsional, ±1 menit)
pnpm seed:dev                   # tujuh pengguna contoh untuk mencoba layar masuk
pnpm dev                        # API :3000, web :5173
```

Masuk dengan mis. `dir@halotec.co.id` dan kata sandi `KataSandiPengembangan2026`
(ubah lewat `SEED_DEV_PASSWORD`). `pnpm seed:dev` menolak berjalan bila `NODE_ENV=production`.

**Gerbang wajib sebelum setiap PR** (semuanya harus hijau):

```bash
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm -F api test:e2e && pnpm -F web build
```

`pnpm format:check` ikut menggagalkan CI. Setelah menulis berkas baru, jalankan
`pnpm exec prettier --write <berkas>` sebelum commit — ini paling sering terlewat.

---

## 4. Peta kode

```
packages/shared/     tipe, format Rupiah, enum peran & cakupan (CJS + ESM)
  peran.ts           ENT-01, ENT-02: tujuh peran, cakupan, lokasi akun, status pengguna
  hak.ts             matriks hak akses SRS §6.2 sebagai KEMAMPUAN; bolehKemampuan,
                     bolehSuntingAkun, peranAktor
  persetujuan.ts     urutan persetujuan: tahap tahunan berjenjang, kas paralel (K-12)

apps/api/src/
  auth/              masuk, sesi JWT+cookie, Argon2id, penguncian, PenjagaSesi
  akses/             PenjagaKemampuan, PenjagaCakupan, PenjagaKeadaanDokumen + dekoratornya
  pengguna/          administrasi pengguna (API-04)
  undangan/          tautan undangan, aktivasi, setel ulang kata sandi
  audit/             penulisan dan pembacaan log audit (API-36)
  notifikasi/        antarmuka SaluranNotifikasi + implementasi log (surel asli = US-61)
  jurnal/            pengurai ekspor Mekari Jurnal + rekonsiliasi (US-68)
  prisma/            PrismaService

apps/web/src/
  komponen/          pustaka komponen sesuai mockup (US-04)
  tataletak/         menu, rute hash, sesi, kepala halaman (US-05, US-06)
  halaman/           HalamanMasuk, HalamanAktivasi, HalamanPengguna, HalamanAudit
```

### Hal yang perlu diketahui sebelum menyentuh kode

1. **Hak akses ditulis sekali, di `packages/shared/src/hak.ts`.** Titik akhir menyebut
   **kemampuan**, bukan peran: `@Butuh('kelola_pengguna')`. Jangan menulis ulang daftar peran
   di controller atau di layar. Layar memakai fungsi yang sama agar tombol yang tampil dan
   keputusan API tidak dapat berbeda — tetapi menyembunyikan tombol **bukan** penegakan
   (SRS-S05).
2. **Tiga penjaga dipasang menyeluruh** lewat `APP_GUARD` di `AksesModule`, dan tidak melakukan
   apa pun tanpa dekoratornya. Titik akhir baru cukup menambahkan dekorator; **jangan**
   mendaftarkan penjaga lagi dengan `@UseGuards`. Urutannya: `PenjagaSesi` (siapa Anda) →
   kemampuan (boleh tindakan ini?) → cakupan (boleh akun ini?) → keadaan dokumen (boleh
   sekarang?).
3. **Cakupan melekat pada pengguna, bukan perannya** (K-30). Asisten Manajer Finance bercakupan
   Medan pun ditolak di akun Jakarta. Jangan menurunkan cakupan dari peran.
4. **Super User (K-31, SRS-S08)** melewati pemeriksaan peran, tetapi **tidak** melewati
   pemeriksaan keadaan dokumen, dan **tidak** dapat memutuskan tahap `menunggu_gaf`. Aturan
   itu ada di `TANPA_PINTASAN_SUPER` dan di `persetujuan.ts`. Bila kelak ada tahap persetujuan
   baru milik peran lain, daftarkan di sana.
5. **Sesi** — JWT akses 15 menit pada cookie `hb_akses`, token penyegar buram 7 hari pada
   `hb_segar`; keduanya `httpOnly`, `SameSite=Lax`, `Secure` di produksi. Hanya **hash
   SHA-256** token penyegar yang disimpan dan tokennya **diputar** tiap pembaruan.
6. **Seluruh titik akhir tertutup secara bawaan**; titik akhir publik ditandai `@Publik()`.
7. **`audit_log` tidak dapat diubah maupun dihapus** — pemicu basis data menolaknya, termasuk
   `DELETE` tanpa syarat (SRS-D05). Dalam uji, jangan hapus barisnya; saring per `entityId`.
   Tabel ini **sengaja tidak punya kunci asing** ke `user`: baris audit harus tetap utuh walau
   penggunanya kelak dihapus, sehingga nama pelaku diambil lewat kueri terpisah.
8. **Setiap perubahan menulis satu baris audit dalam transaksi yang sama** (SRS-A05). Berikan
   klien transaksi ke `AuditService.catat(baris, trx)`, jangan di luar transaksi.
9. **Kata sandi tidak pernah ditetapkan Admin** (K-37). Tidak ada bidang kata sandi di DTO
   mana pun selain aktivasi dan setel ulang, yang hanya dipakai pemilik akunnya sendiri.
10. **Validasi masukan memakai Zod** lewat `nestjs-zod` (`createZodDto`). Galat selalu berbentuk
    `{ kode, pesan }` (SRS §7.8) — pakai pembantu `galat()` di `src/galat.ts`.
11. **Rute web ditulis tangan** (hash router, tanpa pustaka). Bila layar bertambah banyak,
    pertimbangkan `react-router`; pertanyaan ini masih terbuka dan dicatat di PR #6.
12. **Pengurai Jurnal** sudah diuji terhadap tiga rekonsiliasi dari berkas asli; `pnpm
    seed:jurnal` akan **gagal** bila rekonsiliasinya meleset. Jangan longgarkan ambangnya tanpa
    mencatat alasannya di `DOCS/issues/`.

---

## 5. Sprint berikutnya

**S2 — Master data dan rangka anggaran: US-13 … US-18, US-19, US-20.** Peragaan akhir sprint:
membuat tahun 2027, mengisi tab Pendapatan, memindahkan proyek antarkategori.

| Cerita | Isi | Catatan untuk yang melanjutkan |
| :-- | :-- | :-- |
| **US-13** | Tahun anggaran: buat, status, saldo kas awal | ENT-04 sudah ada di skema dan sudah di-seed. `PenjagaKeadaanDokumen` sudah punya pencari keadaan untuk `tahun_anggaran` — tinggal dipakai `@ButuhKeadaan(...)`. |
| **US-14** | COA: tabel akun + kelompok + lokasi + layar Daftar Akun | ENT-05 sudah ada dan terisi `pnpm seed:jurnal` (197 akun). **Inilah tempat paling awal untuk menutup butir 2.2** dengan `PATCH /accounts/:id/location` + `@ButuhCakupanAkun`. |
| **US-15, US-16** | Master proyek & kategori; perpindahan kategori memindahkan nilai | Kategori per tahun anggaran; total anggaran pendapatan tidak boleh berubah (FR-04a). |
| **US-17** | Item aset CAPEX | Tanpa penyusutan (K-10). |
| **US-18** | Aturan waktu kas | Mendahului US-40 dan US-43. |
| **US-19, US-20** | Dokumen anggaran tahunan + tab Pendapatan | **Di sinilah `persetujuan.ts` dan `PenjagaCakupan` mendapat konsumen sungguhannya.** Status dokumen memakai ENT-14 (`draf`, `diajukan`, `berlaku`, `ditutup`) dengan kolom `approved_gaf_at/by` dan `approved_dir_at/by` terpisah; tahapnya **diturunkan** dari persetujuan yang tercatat, bukan disimpan sebagai status tersendiri. |

---

## 6. Hal yang sengaja ditunda, dan alasannya

1. **Pengiriman surel sesungguhnya (US-61).** Saluran notifikasi baru mencatat isi surel ke log
   server, dan tautan undangan ikut dikembalikan di badan jawaban **kecuali di produksi**.
   Begitu US-61 jadi, ganti implementasi `SALURAN_NOTIFIKASI` dan hapus pengembalian tautan itu.
2. **Pembatasan laju** pada `POST /auth/forgot-password` belum ada; permintaannya tercatat di
   log audit. Perlu keputusan pemilik produk.
3. **Kebijakan persetujuan belum punya titik akhir.** `persetujuan.ts` lengkap dan teruji,
   tetapi API-17 dan Kotak Persetujuan adalah US-33. Sama seperti cakupan: logikanya tertutup
   uji, belum terbukti terpasang pada rute yang benar.
4. **Saringan `GET /audit` belum ada di layar.** Titik akhirnya menerima `entity`, `entityId`,
   `from`, `to`; layarnya baru menampilkan daftar terbaru dengan muat lebih banyak, mengikuti
   mockup yang memang tidak punya saringan.
5. **`react-router`** belum dipakai; lihat butir 11 di peta kode.
6. **Peran pengguna di layar masih satu pilihan.** ENT-03 mengizinkan lebih dari satu peran,
   dan API menerimanya; layar mengikuti mockup yang memakai satu daftar pilihan. Peran kedua
   dan seterusnya tetap ditampilkan sebagai teks "Juga: …" agar tidak ada yang tersembunyi.

---

## 7. Isu terbuka yang sudah dicatat

Seluruhnya **menunggu keputusan arsitek/pemilik produk**; tidak ada yang memblokir.

| Berkas di `DOCS/issues/` | Pokok soal |
| :-- | :-- |
| `2026-12-12_temuan-berkas-ekspor-jurnal.md` | **Tujuh temuan** pada ekspor Mekari Jurnal: total buku besar yang terpotong di dokumen (Rp 100.628.743.657,65 vs …,6), toleransi rekonsiliasi Rp 5, baris kelompok neraca yang meleset Rp 5.051.639 dari jumlah anaknya, tanda saldo kewajiban, ±10% `Receive Payment` tanpa tahun pada nomor invoice, `real_invoice.customer` yang dibiarkan kosong, dan kolom Tags yang tidak dipakai. Empat usulannya mengubah backlog/SRS, yang hanya boleh diubah pemilik produk (K-02). |
| `2026-12-12_judul-mockup-masih-v0.1.md` | Judul mockup belum ikut naik ke v1.0. |
| `2026-12-12_setel-ulang-dari-layar-admin.md` | Mockup punya tindakan "Setel ulang kata sandi" per baris pengguna; SRS API-04a belum menyebut titik akhirnya. US-09 membangun `POST /users/:id/reset-password` mengikuti mockup (K-01). |
| `2026-12-12_uji-negatif-cakupan-belum-lewat-http.md` | Butir 2.2 di atas. |
| `2026-12-12_layar-log-audit-menyebut-orang.md` | Layar Log Audit menyebut **nama orang** pada kolom Pelaku; mockup hanya menyebut nama peran, karena panel demonya hanya punya satu pengguna per peran. |

---

## 8. Aturan kerja yang berlaku di repositori ini

- `DOCS/product/`, `DOCS/specs/`, `DOCS/design/`, `DOCS/decisions/`, `DOCS/planning/` **hanya
  diubah pemilik produk** (K-02). Temuan yang bertentangan dicatat sebagai isu baru di
  `DOCS/issues/` memakai `DOCS/templates/ISSUE.md`, lalu pekerjaan dilanjutkan dengan asumsi
  paling masuk akal yang disebutkan di PR.
- **Mockup adalah acuan utama** (K-01). Bila mockup dan PRD/SRS berbeda, ikuti mockup dan catat
  bedanya.
- Satu cerita = satu cabang `feat/US-xx-<ringkas>` = satu PR. Tanpa dorong langsung ke `main`.
  (Pengecualian yang sudah terjadi: butir 1.2 di atas.)
- Commit diawali kode cerita (`US-13: …`) dan menyebut kode PRD/SRS yang dikerjakan.
- **HiBudget tidak pernah menulis ke Mekari Jurnal** dan tidak menerima input realisasi
  (BR-14, K-14). Integrasi hanya lewat perkakas MCP bernama, tanpa SQL langsung (K-03).
- **Tidak ada rahasia di repositori** — hanya `.env.example`. `JWT_SECRET` wajib diisi sendiri.
- Rupiah saja (K-34). Bahasa antarmuka dan dokumen: Indonesia.
- Admin tidak pernah mengetahui kata sandi pengguna lain (K-37).

---

## 9. Jebakan yang sudah ditemui

### Basis data dan pemasangan

1. **`prisma migrate reset` tidak boleh dijalankan** tanpa izin pemilik — menghapus seluruh
   data. Bila Prisma mengeluh berkas migrasi berubah setelah diterapkan, selaraskan
   `checksum` pada tabel `_prisma_migrations` dengan `sha256` berkasnya, bukan mereset.
2. **`@hibudget/shared` dibangun ganda (CJS + ESM).** Build web gagal bila hanya CJS, karena
   Rollup tidak dapat menelusuri `__exportStar`. Jangan hapus `exports` map di `package.json`-nya.
   Setelah mengubah `packages/shared`, jalankan `pnpm -F @hibudget/shared build` sebelum
   `typecheck` di aplikasi, atau tipenya masih yang lama.
3. **Paket dengan skrip build** (mis. `argon2`) harus didaftarkan di `allowBuilds:` pada
   `pnpm-workspace.yaml`, atau pnpm menolak menjalankan skrip pemasangannya.
4. **`JWT_SECRET` wajib ada di CI**; nilainya ada di `env:` berkas alur kerja sebagai nilai uji,
   bukan rahasia.
5. **US-09…US-12 tidak menambah migrasi Prisma.** Seluruh kolom yang dipakainya sudah ada sejak
   US-02, US-06, dan US-07. Jangan heran melihat empat cerita tanpa berkas migrasi.

### Uji

6. **`tsc` tidak memeriksa `apps/api/test/`** — `tsconfig.json`-nya hanya memuat `src/**/*.ts`.
   Uji e2e yang rusak tipenya baru ketahuan saat dijalankan. Untuk memeriksanya tanpa Docker,
   buat tsconfig sementara dengan `"rootDir": "."` dan `include` keduanya; abaikan galat
   TS1343 `import.meta`, yang memang ditangani swc saat uji berjalan.
7. **Parameter bawaan menelan `undefined`.** Pembantu uji seperti
   `function penjaga(sumber = SUMBER)` akan memakai `SUMBER` ketika dipanggil
   `penjaga(undefined)`, sehingga kasus "tanpa dekorator" diam-diam menguji hal lain. Bangun
   objeknya langsung untuk kasus itu.
8. **`APP_GUARD` tidak dapat diambil lewat `modul.get(APP_GUARD)`.** Untuk menguji rangkaian,
   ambil kelas penjaganya; `Test.createTestingModule(...).compile()` sendiri sudah membuktikan
   ketergantungannya terpenuhi, dan tidak menyentuh basis data karena kait daur hidup tidak
   dijalankan.
9. **`KepalaKartu` menggambar `<span>`, bukan `<h3>`.** `getByRole('heading', …)` tidak akan
   menemukannya; pakai `getByText`.
10. **Layar yang baru dibangun mematahkan uji tata letak lama** yang memeriksa penanda "belum
    dibangun". Saat sebuah layar jadi, arahkan uji itu ke layar lain yang masih kosong.

### React

11. **`e.currentTarget` sudah `null` di dalam pembaru fungsional.**
    `setIsian((l) => ({ ...l, nama: e.currentTarget.value }))` akan melempar, karena pembaru
    itu dijalankan belakangan saat render. Baca nilainya lebih dulu ke variabel, baru panggil
    `setState`.
12. **React Query mengirim argumen kedua ke `mutationFn`.** `mutationFn: tambahPengguna`
    membuat `tambahPengguna(badan, konteks)` terpanggil. Bungkus:
    `mutationFn: (badan) => tambahPengguna(badan)`.
13. **Menunggu judul halaman saja tidak cukup** di uji layar: judul tergambar sebelum datanya
    tiba. Tunggu salah satu baris datanya.
