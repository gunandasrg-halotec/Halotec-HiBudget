# Handover Sprint 1 — HiBudget

**Tanggal:** 2026-12-12
**Dari:** sesi Claude Code (pengkodean aplikasi)
**Untuk:** tim yang melanjutkan Sprint 1
**Repositori:** <https://github.com/gunandasrg-halotec/Halotec-HiBudget>

---

## 1. Keadaan sekarang

Delapan cerita selesai dan terbuka sebagai **PR bertumpuk** (masing-masing bertumpu pada
cerita sebelumnya, belum ada yang digabung ke `main`):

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
| [#9](https://github.com/gunandasrg-halotec/Halotec-HiBudget/pull/9) | US-08 setel ulang kata sandi | `feat/US-08-setel-ulang-kata-sandi` | sedang berjalan |

**Yang pertama harus Anda putuskan:** urutan penggabungan. Karena bertumpuk, gabungkan dari
PR #1 ke atas; setiap penggabungan membuat PR berikutnya otomatis berbasis `main`.

Jumlah uji saat ini: **100 uji unit** (7 shared + 44 API + 49 web) dan **59 uji e2e API**
(Testcontainers, PostgreSQL 17 sungguhan).

---

## 2. Cara menjalankan dari nol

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

---

## 3. Peta kode

```
apps/api/src/
  auth/          masuk, sesi JWT+cookie, Argon2id, penguncian, penjaga sesi & peran
  undangan/      tautan undangan, aktivasi, setel ulang kata sandi
  audit/         penulisan log audit (hanya tambah)
  notifikasi/    antarmuka SaluranNotifikasi + implementasi log (surel asli = US-61)
  jurnal/        pengurai ekspor Mekari Jurnal + rekonsiliasi (US-68)
  prisma/        PrismaService
apps/web/src/
  komponen/      pustaka komponen sesuai mockup (US-04)
  tataletak/     menu, rute hash, sesi, kepala halaman (US-05, US-06)
  halaman/       HalamanMasuk, HalamanAktivasi
packages/shared/ tipe, format Rupiah, enum peran & cakupan (CJS + ESM)
```

### Hal yang perlu diketahui sebelum menyentuh kode

1. **Sesi** — JWT akses 15 menit pada cookie `hb_akses`, token penyegar buram 7 hari pada
   `hb_segar`; keduanya `httpOnly`, `SameSite=Lax`, `Secure` di produksi. Hanya **hash
   SHA-256** token penyegar yang disimpan (tabel `session`) dan tokennya **diputar** tiap
   pembaruan. JavaScript di peramban tidak pernah memegang token.
2. **Seluruh titik akhir tertutup secara bawaan** lewat `PenjagaSesi` menyeluruh. Titik akhir
   publik ditandai `@Publik()`. Penjaga peran `@Peran('admin')` masih sederhana —
   penegakan peran × cakupan penuh adalah **US-10**, dan di sanalah `ScopeGuard` serta
   `DocumentStateGuard` dibangun.
3. **`audit_log` tidak dapat diubah maupun dihapus** — pemicu basis data menolaknya
   (SRS-D05). Dalam uji, jangan hapus barisnya; saring per `entityId`.
4. **Validasi masukan memakai Zod** lewat `nestjs-zod` (`createZodDto`). Galat selalu
   berbentuk `{ kode, pesan }` (SRS §7.8) — pakai pembantu `galat()` di `src/galat.ts`.
5. **Rute web ditulis tangan** (hash router, tanpa pustaka). Bila layar bertambah banyak,
   pertimbangkan `react-router`; pertanyaan ini masih terbuka dan dicatat di PR #6.
6. **Pengurai Jurnal** sudah diuji terhadap tiga rekonsiliasi dari berkas asli; `pnpm
   seed:jurnal` akan **gagal** bila rekonsiliasinya meleset. Jangan longgarkan ambangnya tanpa
   mencatat alasannya di `DOCS/issues/`.

---

## 4. Yang belum dikerjakan di Sprint 1

Urutan yang disarankan dokumen perencanaan: **US-09 → US-10 → US-11 → US-12**.

| Cerita | Isi | Catatan untuk yang melanjutkan |
| :-- | :-- | :-- |
| **US-09** | Administrasi pengguna: tambah, ubah peran, ubah cakupan, nonaktifkan | Titik akhir undangan (`POST /users/:id/invite`) sudah ada; yang kurang adalah CRUD pengguna dan layarnya. Surel ganda harus ditolak, dan beri peringatan bila suatu peran kehabisan pengguna aktif. Pembuatan pengguna **tidak** menetapkan kata sandi — kirim undangan. |
| **US-10** | Penegakan peran × cakupan di API | Di sinilah `PenjagaPeran` yang sederhana diganti penjaga penuh. Uji negatif yang diminta backlog: staf Medan menyunting akun Jakarta → 403; akun bersama → 403. `scope` melekat pada pengguna, bukan peran (K-30). |
| **US-11** | Super User (Direktur) | Penandanya sudah mengalir sampai web (`super` pada `GET /me`, menu terbuka semua). Yang tersisa: memastikan Super User tetap **tidak** dapat memutuskan tahap GAF Manajer. |
| **US-12** | Log audit + layarnya | Tabel, pemicu, dan penulisan sudah jalan sejak US-06. Yang tersisa: titik akhir pembacaan dengan saringan dan layar Log Audit. |

---

## 5. Hal yang sengaja ditunda, dan alasannya

1. **Pengiriman surel sesungguhnya (US-61).** Saluran notifikasi baru mencatat isi surel ke log
   server, dan tautan undangan ikut dikembalikan di badan jawaban **kecuali di produksi**.
   Begitu US-61 jadi, ganti implementasi `SALURAN_NOTIFIKASI` dan hapus pengembalian tautan itu.
2. **Pembatasan laju** pada `POST /auth/forgot-password` belum ada; permintaannya tercatat di
   log audit. Perlu keputusan pemilik produk.
3. **Perbandingan visual dengan mockup belum dilakukan** untuk US-04, US-05, US-06, dan US-07 —
   pratinjau peramban di sesi ini membutuhkan persetujuan pemilik perangkat. Mockup v1.0
   sendiri tidak memuat layar masuk maupun aktivasi. **Mohon diperiksa sebelum rilis**, karena
   mockup adalah acuan utama (K-01).
4. **`react-router`** belum dipakai; lihat butir 5 di peta kode.

---

## 6. Isu terbuka yang sudah dicatat

- `DOCS/issues/2026-12-12_temuan-berkas-ekspor-jurnal.md` — tujuh temuan tentang berkas ekspor
  Mekari Jurnal: total buku besar yang terpotong di dokumen, akun bersaldo nol yang tidak ada
  di neraca, baris kelompok yang tidak sama dengan jumlah anaknya (Rp 5.051.639), tanda saldo
  kewajiban, dan cakupan tahun faktur. Semuanya sudah ditangani dengan asumsi yang disebutkan
  di PR #4, tetapi **perlu konfirmasi pemilik produk**.

---

## 7. Aturan kerja yang berlaku di repositori ini

- `DOCS/product/`, `DOCS/specs/`, `DOCS/design/`, `DOCS/decisions/`, `DOCS/planning/` **hanya
  diubah pemilik produk** (K-02). Temuan yang bertentangan dicatat sebagai isu baru di
  `DOCS/issues/` memakai `DOCS/templates/ISSUE.md`, lalu pekerjaan dilanjutkan dengan asumsi
  paling masuk akal yang disebutkan di PR.
- **Mockup adalah acuan utama** (K-01). Bila mockup dan PRD/SRS berbeda, ikuti mockup dan catat
  bedanya.
- Satu cerita = satu cabang `feat/US-xx-<ringkas>` = satu PR. Tanpa dorong langsung ke `main`.
- Commit diawali kode cerita (`US-09: …`) dan menyebut kode PRD/SRS yang dikerjakan.
- **HiBudget tidak pernah menulis ke Mekari Jurnal** dan tidak menerima input realisasi
  (BR-14, K-14). Integrasi hanya lewat perkakas MCP bernama, tanpa SQL langsung (K-03).
- **Tidak ada rahasia di repositori** — hanya `.env.example`. `JWT_SECRET` wajib diisi sendiri.
- Rupiah saja (K-34). Bahasa antarmuka dan dokumen: Indonesia.
- Admin tidak pernah mengetahui kata sandi pengguna lain (K-37).

---

## 8. Jebakan yang sudah ditemui

1. **`prisma migrate reset` tidak boleh dijalankan** tanpa izin pemilik — menghapus seluruh
   data. Bila Prisma mengeluh berkas migrasi berubah setelah diterapkan, selaraskan
   `checksum` pada tabel `_prisma_migrations` dengan `sha256` berkasnya, bukan mereset.
2. **`@hibudget/shared` dibangun ganda (CJS + ESM).** Build web gagal bila hanya CJS, karena
   Rollup tidak dapat menelusuri `__exportStar`. Jangan hapus `exports` map di `package.json`-nya.
3. **Paket dengan skrip build** (mis. `argon2`) harus didaftarkan di `allowBuilds:` pada
   `pnpm-workspace.yaml`, atau pnpm menolak menjalankan skrip pemasangannya.
4. **`JWT_SECRET` wajib ada di CI**; nilainya ada di `env:` berkas alur kerja sebagai nilai uji,
   bukan rahasia.
