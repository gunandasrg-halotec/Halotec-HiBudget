# Handover penutupan Sprint 4 → Sprint 5 — HiBudget

**Tanggal:** 2026-12-13
**Dari:** sesi Claude Code (Sprint 4, alur persetujuan)
**Untuk:** sesi yang menjalankan Sprint 5 (US-35 … US-41 — anggaran kas tahunan)
**Melengkapi:** `2026-12-12_handover-sprint-1-rev2.md` (peta kode, aturan, jebakan) dan
`2026-12-13_handover-sprint-3-ke-sprint-4.md`.

---

## 1. Keadaan `main`

**Sprint 4 selesai dan seluruhnya ada di `main`.** Satu cerita satu PR, merge commit setelah CI hijau.

| PR | Cerita | Isi utama |
| :-- | :-- | :-- |
| #34 | US-61 | Kontrak `PemberitahuStatus`, tabel `notification` (ENT-34), `SaluranSurel` (nodemailer, `SMTP_*`) |
| #35 | US-28 | `POST /annual/:year/submit`, tabel `approval` (ENT-23, INSERT-saja), tombol Ajukan |
| #36 | US-29 | `approve`/`reject` berjenjang (GAF → Direktur), `catatanTolak` |
| #37 | US-30 | Tabel `monthly_cash_budget` (ENT-20), API-25 submit/approve/reject paralel |
| #38 | US-62 | Lonceng: API-37 `GET /notifications`, `POST /notifications/:id/read`, `read-all` |
| #39 | US-31 | `close` tahunan & kas (GAF Manajer atau Direktur), dialog Tutup |
| #40 | US-33 | Kotak Persetujuan `GET /approvals/inbox`, pesan dasbor, lencana menu |
| #41 | US-32 | `reopen` tahunan & kas (hanya Direktur, alasan wajib), dialog Buka kembali |
| #42 | US-34 | Riwayat keputusan `GET /approvals/:jenis/:id/history` di Kotak Persetujuan |
| #43 | — | Perbaikan visual Sprint 4 (kepala layar, Kotak Persetujuan, Modal) |
| #44 | — | Handover ini + `issues/2026-12-13_pertanyaan-po-sprint-4.md` + perbandingan visual |

Angka: 371 uji satuan (84 shared + 118 API + 169 web), **274 uji e2e** (28 berkas). Seluruhnya hijau.

### Pemetaan ketergantungan yang dipakai

- Gelombang 1 (paralel): **US-28** ‖ **US-61** — kontrak `PemberitahuStatus` ditulis lebih dulu agar
  keduanya tidak saling menunggu.
- Gelombang 2 (paralel, setelah US-28/US-61): **US-29** (butuh pengajuan + tabel `approval`) ‖
  **US-30** (butuh tabel `approval`) ‖ **US-62** (butuh tabel `notification`).
- Gelombang 3 (paralel, setelah US-29 + US-30): **US-31** (butuh Berlaku/Disetujui) ‖ **US-33**
  (butuh dokumen menunggu keputusan).
- Gelombang 4 (paralel, setelah US-31 + US-33): **US-32** (butuh Ditutup) ‖ **US-34** (riwayat
  memuat pengajuan, keputusan, tutup, buka kembali; tampil di Kotak Persetujuan).
- Penggabungan ke `main` tetap berurutan, satu PR per cerita.

## 2. Peragaan akhir Sprint 4 (backlog)

"AMF mengajukan → GAF → Direktur; tutup; buka kembali; surel masuk": diuji e2e penuh
(`ajukan-tahunan`, `persetujuan-tahunan`, `persetujuan-kas`, `tutup-dokumen`, `buka-kembali`,
`kotak-persetujuan`, `riwayat-persetujuan`, `notifikasi`, `notifikasi-lonceng`) dan dijalankan di
aplikasi lokal untuk perbandingan visual (`issues/2026-12-13_perbandingan-visual-mockup-sprint-4.md`,
tangkapan di berkas proyek `sprint4-visual/`).

## 3. Pertanyaan PO yang terbuka

Baru: `issues/2026-12-13_pertanyaan-po-sprint-4.md` (16 butir; yang terpenting: lonceng di luar
mockup, pemilih tahun setelah ditutup, penerima notifikasi tutup/buka, pg-boss belum terpasang,
titik akhir baru tanpa nomor API). Dari Sprint 2–3 masih terbuka seperti di handover sebelumnya.

## 4. Peta kode baru (Sprint 4)

- **shared**: `persetujuan.ts` (`tahapTahunan`, `bolehMemutuskanTahapTahunan`,
  `statusTahunanSetelahPersetujuan`, `kursiKas`, `bolehMemutuskanKas`), `anggaran-kas.ts`
  (`hakAnggaranKas`, `sebutanAnggaranKas`, `NAMA_STATUS_KAS`), `kotak-persetujuan.ts`,
  `riwayat-persetujuan.ts`; kemampuan baru `lihat_kotak_persetujuan` di `hak.ts`.
- **API**
  - `notifikasi/`: `pemberitahu.ts` (kontrak `PEMBERITAHU_STATUS`), `pemberitahu-surel.ts` (baris
    `inapp` + `email` per penerima aktif, pelaku dikecualikan, tidak pernah melempar),
    `saluran-surel.ts` (`pilihSaluran`: SMTP bila `SMTP_HOST`, selain itu log), `susun-pesan.ts`,
    `lonceng.*` (API-37).
  - `anggaran-tahunan/transisi.service.ts`: `ajukan`, `setujui`, `tolak`, `tutup`, `bukaKembali`
    (pembaruan bersyarat `updateMany` + `selaraskanStatusTahun` + audit dalam transaksi,
    notifikasi sesudahnya).
  - `anggaran-kas/`: `GET /cash/:year/:month` (ringkasan; API-22 kelak menambah baris) dan
    transisi API-25. **Belum ada titik akhir pembuat dokumen kas** — US-42 yang membuatnya.
  - `persetujuan/`: `penerima.ts` (`penggunaBerperan`), Kotak Persetujuan, riwayat (`riwayat.ts`
    murni: gabungan `audit_log` ajukan/tutup/buka_kembali + tabel `approval`).
- **Web**: `anggaran-tahunan/TombolTransisi.tsx` (Ajukan, Tutup, Buka kembali),
  `HalamanPersetujuan.tsx` (+ `persetujuan/RiwayatPersetujuan.tsx`), `PesanPersetujuanDasbor.tsx`,
  `tataletak/Lonceng.tsx`, `tataletak/kotak.ts` (kueri `['kotak-persetujuan']`). `uji-bantu.tsx`
  menirukan lonceng, kotak, dan riwayat kosong.

## 5. Catatan untuk Sprint 5 dan sesudahnya

- **Kas Tahunan (US-35…US-41)** adalah tab pada Anggaran Tahunan; penguncian mengikuti status dokumen
  tahunan. Titik akhir penyuntingan baru harus memakai `@ButuhKeadaan({dokumen:'anggaran_tahunan'})`
  atau `pastikanDapatDisunting`, dan sebaiknya ditambahkan ke uji `penyesuaian-berlaku` serta
  `tutup-dokumen`.
- **US-42** wajib memakai tabel `monthly_cash_budget` (sudah berisi status dan kolom persetujuan) dan
  ringkasan `GET /cash/:year/:month`; layar kas perlu tombol Ajukan/Setujui/Tolak/Tutup/Buka kembali
  (mockup `P.kas`), API-nya sudah ada.
- **Revisi versi**: Kotak Persetujuan dan transisi tetap memakai "versi berlaku, selain itu terbaru";
  saat revisi masuk, ubah bersamaan dengan tiga tempat yang disebut handover Sprint 3.
- **Notifikasi**: titik akhir transisi baru cukup memanggil `beritahu(...)` setelah transaksi.
  Pengingat (US-63) dapat memakai peristiwa `pengingat` yang sudah ada.
- **Tahun aktif** pindah setelah dokumen ditutup (lihat pertanyaan PO butir 2).

## 6. Catatan lingkungan

Sama dengan handover sebelumnya: `dockerd` di latar bila `docker ps` gagal; Prisma butuh `.env` akar
(`set -a && . ../../.env && set +a` dari `apps/api`). Variabel baru `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (lihat `.env.example`; tanpa `SMTP_HOST` surel hanya ke log).
