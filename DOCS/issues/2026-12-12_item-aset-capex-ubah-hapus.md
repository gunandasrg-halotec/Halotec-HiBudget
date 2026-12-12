# Item aset CAPEX: tindakan Ubah/Hapus dan aturan hapus

- **Tanggal**: 2026-12-12
- **Cerita**: US-17 (FR-09, K-10, API-08)
- **Status**: Terbuka — untuk konfirmasi PO; pekerjaan berlanjut memakai asumsi di bawah.

## Temuan

1. Mockup v1.0 `P.aset` hanya punya tombol **+ Tambah item aset**; backlog US-17 meminta
   tambah/ubah/hapus item. Kolom **Tindakan** (Ubah · Hapus, tautan teks seperti tabel
   pengguna) ditambahkan dan hanya tampil bagi Asisten Manajer Finance / Direktur.
2. SRS ENT-10 tidak menyebut daftar kategori aset. Dipakai lima pilihan modal mockup:
   Hardware, Kendaraan, Peralatan kantor, Peralatan teknis, Bangunan & sarana. Nilai lain
   ditolak.
3. Item adalah master lintas tahun (ENT-10 tanpa `fiscal_year_id`); nilainya per dokumen
   tahunan (ENT-16). Aturan hapus yang dipakai: item dapat dihapus selama dokumen tahun itu
   dapat disunting, **kecuali** item sudah bernilai pada dokumen lain (tahun lain atau versi
   lain) — dijawab 409 ERR-03 agar anggaran yang diajukan/berlaku/ditutup tidak berubah.
4. Mockup menampilkan nilai dalam juta rupiah (data ilustrasi); layar memakai Rupiah penuh
   seperti layar Tahun Anggaran (SRS-A06).

## Pertanyaan untuk PO

- Apakah daftar kategori aset perlu dapat dikelola (master), atau cukup lima pilihan tetap?
- Apakah item CAPEX yang sudah dianggarkan tahun lalu sebaiknya dapat **dinonaktifkan**
  (tidak muncul di tahun baru) alih-alih dihapus?
