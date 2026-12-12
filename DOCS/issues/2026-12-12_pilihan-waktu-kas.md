# Isu Arsitek — Pilihan waktu kas: SRS RUL-04 enam, mockup sebelas

**Untuk** : Arsitek · Pemilik produk · **Dari** : sesi Claude Code (US-18)
**Tanggal** : 2026-12-12
**Acuan** : SRS v1.0 §5.2 RUL-04, RUL-05 · Mockup v1.0 `RULE_OPT`, `KAS_RULES`, `RCOLL` · FR-17, FR-18
**Status** : Terbuka
**Memblokir** : Tidak

## Kondisi sekarang

RUL-04 menyebut enam nilai `timing`: `ini_rata`, `ini_w4`, `nxt_w2`, `nxt_w3`, `nxt_w4`,
`nonkas`. Mockup `RULE_OPT` memuat sebelas: minggu 1–4 dan tersebar rata untuk bulan
berjalan dan bulan berikut, ditambah non-kas. Aturan bawaan mockup memakai `ini_w1`,
`ini_w2`, dan `ini_w3` yang tidak ada di RUL-04.

## Yang dikerjakan (mengikuti mockup, K-01)

- Enum `waktu_kas` memuat sebelas nilai mockup. RUL-05 (bulan sumber `m` untuk `ini_*`,
  `m−1` untuk `nxt_*`) berlaku apa adanya untuk seluruhnya.
- Aturan bawaan dipasang dari `KAS_RULES` mockup (16 aturan, akun dicakup lewat awalan kode)
  oleh `pnpm seed:jurnal`, hanya bila belum ada aturan sama sekali.
- Aturan tagih per kategori (ENT-13) memakai bawaan `RCOLL` mockup sampai diubah AMF.
- Aturan CAPEX tidak mencakup akun dan tidak dapat dihapus (mockup `fixed`).

## Usulan

Perluas tabel RUL-04 menjadi sebelas nilai seperti mockup.

## Keputusan

<diisi arsitek/pemilik produk>
