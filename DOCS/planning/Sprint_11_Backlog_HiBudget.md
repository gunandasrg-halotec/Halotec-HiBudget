# Sprint 11 Backlog — HiBudget: Desain Layar Akses

**Tanggal** : 2026-12-14 · **Pelaksana** : Claude Code · **Kondisi kode acuan** : `main` @ `369414b`
**Acuan** : PRD v1.0 rev. 12 (FR-44e, FR-44f, FR-44g) · SRS v1.0 rev. 13 (SRS-U10, SRS-U11, SRS-U12) · Mockup v1.0 rev. 3 · K-44
**Cara kerja** : mengikuti `Backlog_dan_Sprint_HiBudget_v1.0.md`

## Tujuan sprint
Layar akses HiBudget tampil sebagai produk perusahaan teknologi, sama di kelima keadaannya, dan isian kata sandi tampil utuh.

## Ringkasan

| ID | Cerita | Uk. | P | Urutan |
| :--- | :--- | :-: | :-: | :-: |
| US-73 | Perbaiki isian kata sandi yang hanya setengah lebar | XS | P1 | 1 |
| US-74 | Tata letak baru untuk Masuk dan Lupa kata sandi | M | P1 | 2 |
| US-75 | Aktivasi, Setel ulang, dan Tautan tidak berlaku | M | P1 | 3 |

---

## US-73 — Isian kata sandi selebar borang (bug)

**Gejala:** di produksi, isian "Kata sandi" pada layar Masuk hanya sekitar setengah lebar kartu dan tombol mata terlepas jauh di kanan.

**Sebab (dari pembacaan kode):** pada `IsianKataSandi` di `apps/web/src/komponen/BidangIsian.tsx`, `<input>` berada di dalam `<div className="relative">` tanpa `w-full`.

**Kriteria penerimaan**
1. Isian kata sandi selebar isian "Surel" pada Masuk, Aktivasi, dan Setel ulang.
2. Tombol mata berada di dalam isian, sisi kanan.

---

## US-74 — Tata letak baru: Masuk dan Lupa kata sandi

**Sebagai** pengguna, **saya ingin** halaman masuk yang jelas dan mencerminkan perusahaan teknologi **agar** percaya bahwa ini aplikasi resmi perusahaan.

**Cakupan:** komponen tata letak bersama (mis. `tataletak/TataLetakAkses.tsx`) dan `halaman/HalamanMasuk.tsx` (keadaan masuk dan lupa kata sandi).

**Kriteria penerimaan**
1. Dua panel seperti mockup: panel merek gelap bermotif sirkuit dengan judul "Rencanakan, Pantau, Kendalikan." dan panel isian terang berlogo HALOTEC.
2. Layar ≤ 900 px: panel merek menjadi pita ringkas (tulisan HiBudget dan judul); tanpa gulir mendatar pada lebar 360 px.
3. Teks mengikuti mockup, termasuk "Gunakan surel kantor Anda." dan petunjuk `nama@halotec-indonesia.com`.
4. Perilaku tetap: galat masuk, "Memeriksa…", pesan jawaban lupa kata sandi dari server, "Kembali ke layar masuk", dan kirim dengan Enter.
5. Space Grotesk disertakan dalam paket web (mis. `@fontsource/space-grotesk`); tidak ada permintaan ke CDN.
6. Kontras AA, fokus papan ketik terlihat, gambar sirkuit `aria-hidden`.

**Uji:** `masuk.test.tsx` tetap lolos; tambah uji judul panel merek dan logo ber-`alt`.

---

## US-75 — Aktivasi, Setel ulang, dan Tautan tidak berlaku

**Cakupan:** `halaman/HalamanAktivasi.tsx` memakai tata letak US-74.

**Kriteria penerimaan**
1. Keadaan memeriksa tautan, borang, berhasil, dan tautan tidak berlaku memakai tata letak yang sama.
2. Daftar syarat "Minimal 12 karakter" dan "Kedua kata sandi sama" berubah hijau saat terpenuhi (menggantikan petunjuk "Minimal 12 karakter." di bawah isian).
3. Tombol simpan redup (`aria-disabled`) sampai kedua syarat terpenuhi; bila ditekan lebih dulu, muncul pesan syarat yang kurang dan tidak ada permintaan ke server.
4. Label tombol: aktivasi "Simpan dan aktifkan", setel ulang "Simpan kata sandi".
5. Keadaan berhasil berjudul "Kata sandi tersimpan" dengan tombol "Masuk sekarang".
6. Keadaan tidak sah berjudul "Tautan tidak berlaku"; empat pesan sebab yang ada sekarang tetap dipakai, dengan tombol "Ke layar masuk".

**Uji:** perbarui `aktivasi.test.tsx` (kriteria 2–6, untuk aktivasi dan setel ulang).

---

## Definition of Done sprint
- `pnpm lint && pnpm test && pnpm -F api test:e2e && pnpm -F web build` lolos.
- Satu sprint = satu cabang = satu PR = satu kali merge (K-45). Tiap cerita di-commit terpisah: `US-xx: <perubahan>`.
- `CHANGELOG.md` diperbarui.
- Kelima layar diperiksa pada lebar desktop dan ponsel dibandingkan dengan mockup.

## Di luar cakupan
- Perubahan alur masuk, aturan kata sandi, API, dan basis data.
- Layar di dalam aplikasi (setelah masuk).

## Acuan tampilan
Mockup v1.0 rev. 3: pada panel Demo pilih **Layar** → Masuk, Lupa kata sandi, Aktivasi akun, Setel ulang kata sandi, atau Tautan tidak berlaku. Gambar sirkuit diambil dari konstanta `CIRCUIT` di mockup.
