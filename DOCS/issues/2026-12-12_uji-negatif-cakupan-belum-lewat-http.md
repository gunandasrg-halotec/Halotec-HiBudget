# Isu Arsitek — Uji negatif cakupan US-10 belum dapat dijalankan lewat HTTP

**Untuk** : Arsitek / Pemilik Produk · **Dari** : sesi coding (Claude Code)
**Tanggal** : 2026-12-12
**Acuan** : Backlog US-10 (kriteria penerimaan) · SRS v1.0 SRS-S05, SRS-S06 · K-29, K-30
**Status** : Ditutup (US-14, `apps/api/test/akun.e2e-spec.ts`)
**Memblokir** : Tidak — US-10 selesai; yang tertunda hanya bentuk ujinya.

## Kondisi sekarang

Kriteria penerimaan US-10 berbunyi: *"Uji negatif: staf Medan menyunting akun Jakarta → 403;
akun bersama → 403."* Keduanya sudah ditegakkan dan diuji, tetapi **pada tingkat penjaga**
(`apps/api/src/akses/penjaga.test.ts`), bukan lewat permintaan HTTP sungguhan.

Sebabnya urutan cerita. SRS-S05 menyatakan cakupan diperiksa atas **baris anggaran**
(`account.location` dibanding `user.scope`), sedangkan titik akhir yang menyunting baris
anggaran baru dibangun di US-19 dan US-20. Titik akhir penyuntingan akun sendiri (kolom
Lokasi) adalah milik US-14. Jadi pada akhir US-10 tidak ada satu pun rute yang dapat
memperagakan penolakan itu lewat HTTP.

`PenjagaCakupan` sudah terpasang menyeluruh dan langsung bekerja begitu sebuah titik akhir
memakai `@ButuhCakupanAkun({ dari: 'param', kunci: 'accountId' })` — tidak ada pekerjaan
penegakan yang tersisa, hanya rutenya yang belum ada.

## Yang diharapkan dokumen

Backlog §Definition of Done butir 2: *"Hak akses diuji positif dan negatif (peran × cakupan).
Contoh uji negatif yang harus ada: staf Medan menyunting akun Jakarta → 403; akun bersama → 403."*

Dibaca apa adanya, DoD ini menuntut uji API, bukan uji penjaga.

## Usulan

1. Cerita pertama yang membuka rute bercakupan — **US-14** (kolom Lokasi akun) atau **US-20**
   (pengisian anggaran per akun × bulan) — **wajib** menambahkan dua uji e2e tersebut dan
   menyebut US-10 pada deskripsi PR-nya, sehingga DoD US-10 tertutup di sana.
2. Sampai itu terjadi, US-10 jangan dianggap sudah membuktikan kriteria penerimaannya lewat
   API. Uji penjaga yang ada memang menutup logikanya, tetapi tidak membuktikan bahwa penjaga
   itu benar-benar terpasang pada rute yang tepat.
3. Bila pemilik produk menghendaki buktinya ada di dalam Sprint 1 juga, cara termurah adalah
   memajukan bagian kecil US-14: `PATCH /accounts/:id/location`. Sebutkan bila diinginkan.

## Keputusan

<diisi arsitek/pemilik produk>

## Penutupan (US-14)

`PATCH /accounts/:id/location` memakai `@ButuhCakupanAkun`. `apps/api/test/akun.e2e-spec.ts`
membuktikan lewat HTTP: staf Medan pada akun Jakarta → 403; Asisten Manajer Finance
bercakupan Medan pada akun Jakarta → 403 dan pada akun bersama → 403 (cakupan melekat pada
pengguna, K-30); akun Medan tetap boleh → 200.

