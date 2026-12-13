# Keputusan yang menunggu pemilik produk — Q-23 … Q-26

**Tanggal** : 2026-12-13 · **Untuk** : Direktur PT Halotec Indonesia (pemilik produk)
**Dari** : Arsitek (sesi perencanaan) · **Acuan** : PRD v1.0 rev. 9 §11 · SRS v1.0 rev. 9 · `handover/2026-12-13_catatan-arsitek-sprint-1-9.md`
**Mengapa sekarang** : keempatnya mengubah **angka** atau **siapa melihat apa**, dan lebih murah diputuskan sebelum siklus anggaran 2027 dikunci daripada setelah orang memakai hasilnya.

> Aplikasi **tidak menunggu** keputusan ini: semuanya sudah berjalan dengan asumsi yang tertulis
> di bawah. Yang diputuskan di sini hanya apakah asumsi itu dipakai seterusnya atau diganti.
> **Keempatnya sudah diputuskan pemilik produk pada 13 Desember 2026** dan menjadi K-38 … K-41.
> Penurunannya ke PRD v1.0 rev. 10, SRS v1.0 rev. 10, dan `planning/Backlog_Perbaikan_HiBudget.md` selesai.

---

## Q-23 — Kewajiban akhir tahun berisiko terhitung dua kali di Januari

### Yang terjadi

Anggaran kas tahunan punya dua pintu untuk kewajiban yang lahir di Desember tahun lalu:

- **D1 — pembayaran kewajiban awal tahun.** Ditarik dari potret Jurnal: umur hutang ditambah saldo kewajiban di neraca (pajak penghasilan, PPh 21, BPJS, biaya akrual, hutang lain).
- **D2 — biaya lewat Aturan Waktu Kas.** Akun yang aturannya `nxt_w2`/`nxt_w3`/`nxt_w4` berarti "diakui bulan ini, dibayar bulan depan". Untuk **Januari**, aturan itu menarik akrual **Desember tahun lalu**.

Gaji Desember beserta BPJS dan PPh 21-nya memenuhi keduanya: ia tercatat sebagai kewajiban di neraca 31 Desember (masuk D1) **dan** merupakan akrual Desember yang dijadwalkan ke Januari (masuk D2). Akibatnya pengeluaran kas Januari lebih besar daripada yang sebenarnya akan dibayar, dan proyeksi saldo kas Januari–Februari terlihat lebih buruk daripada keadaan sesungguhnya. Pada potret 30 November 2026, akun yang berpotensi terhitung dua kali adalah **2-15000 BPJS Payable**, **2-14100 PPh 21**, dan sebagian **2-17000 Accrued Expenses**.

### Pilihan

| | Aturan | Akibat |
| :-- | :-- | :-- |
| **A — D1 menang (usulan arsitek)** | Untuk setiap akun yang punya saldo di potret D1, nilai Januari pada D2 untuk akun itu **dinolkan**. Kewajiban lama selalu datang dari saldo nyata di Jurnal; aturan `nxt_*` baru bekerja mulai Februari. | Paling dekat dengan kas yang benar-benar akan keluar, karena bersumber dari saldo nyata, bukan dari anggaran tahun lalu. **Syarat**: potret diambil **31 Desember setelah tutup buku**, bukan 30 November — kalau potretnya November, akrual Desember belum ada di sana dan justru hilang. |
| **B — D2 menang** | Akun yang tercakup aturan `nxt_*` dikeluarkan dari D1; D1 hanya memuat hutang usaha, PPN, dan kewajiban yang tidak punya aturan waktu kas. | Tidak bergantung pada tanggal potret. **Tetapi** pada tahun pertama (2027) tidak ada anggaran 2026 di HiBudget, sehingga akrual Desember 2026 bernilai nol dan kewajiban itu **hilang sama sekali** dari anggaran kas. |
| **C — biarkan seperti sekarang** | Keduanya terisi; Asisten Manajer Finance mengurangi manual. | Hasilnya benar hanya bila orangnya ingat. Tidak ada jejak mengapa sebuah angka dikurangi. |

### Keputusan

**A — saldo neraca (D1) menang.** Diputuskan 13 Des 2026 → **K-38**. Melekat pada keputusan ini: potret kewajiban wajib per 31 Desember setelah tutup buku; potret lebih awal dipakai hanya dengan peringatan di layar. Cerita perbaikan: **PB-01**.

---

## Q-24 — Sinkron MCP dan impor CSV saling menimpa

### Yang terjadi

Baik sinkronisasi MCP maupun impor CSV bekerja dengan cara **mengganti isi satu periode**: data realisasi periode itu dihapus lalu ditulis ulang. Keduanya tidak melihat sumber data yang sudah ada di sana, sehingga **yang terakhir berjalan menang**.

Di pengembangan ini sudah terbukti merugikan: sinkron dengan data tiruan yang hanya memuat 2027 **mengosongkan realisasi 2026** yang berasal dari buku besar nyata. Begitu MCP Jurnal terbit, pekerjaan terjadwal 06.00 WIB akan melakukan hal yang sama terhadap periode mana pun yang sebelumnya diisi lewat impor CSV — tanpa ada yang menekan tombol apa pun.

### Pilihan

| | Aturan | Akibat |
| :-- | :-- | :-- |
| **A — MCP menang per bulan (usulan arsitek)** | Sinkron hanya menghapus dan menulis ulang **bulan yang benar-benar dikembalikan sumbernya**. Bulan yang tidak dikembalikan tetap utuh beserta penanda sumbernya. Impor CSV berlaku sama. | Menghilangkan penimpaan yang tidak disengaja tanpa perlu aturan prioritas rumit. Saat MCP terbit, ia mengambil alih bulan yang dicakupnya; tahun-tahun lama tetap dari CSV. |
| **B — impor CSV mengunci bulannya** | Bulan yang diisi lewat impor ditandai terkunci; sinkron MCP melewatinya sampai kunci dibuka manual. | Aman saat masa peralihan, tetapi data lama bisa tertinggal diam-diam karena tidak ada yang ingat membuka kunci. |
| **C — biarkan seperti sekarang** | Yang terakhir berjalan menang. | Hasil sinkron harian tidak dapat diramalkan; realisasi bisa berubah tanpa ada orang yang bertindak. |

### Keputusan

**A — sinkron dan impor hanya mengganti bulan yang benar-benar dikembalikan sumbernya.** Diputuskan 13 Des 2026 → **K-39**. Cerita perbaikan: **PB-02**.

---

## Q-25 — Siapa boleh melihat angka seluruh perusahaan di Dasbor

### Yang terjadi

Staff Finance Medan dan Jakarta hanya boleh **mengisi** akun pada lokasinya (SRS-S05, berjalan dan teruji). Namun **Dasbor** memakai kemampuan "lihat anggaran" tanpa pembatasan cakupan, sehingga keduanya melihat pendapatan, omzet, laba, dan posisi kas **seluruh perusahaan**. Hal yang sama berlaku pada layar laporan.

Ini bukan kesalahan kode: SRS lama memang hanya mengatur cakupan untuk penyuntingan, tidak untuk melihat. Yang perlu Anda tetapkan adalah niat kebijakannya.

### Pilihan

| | Aturan | Akibat |
| :-- | :-- | :-- |
| **A — Dasbor hanya untuk pimpinan (usulan arsitek)** | Menu Dasbor dibatasi pada Direktur, GAF Manajer, Asisten Manajer Finance, dan Asisten Manajer Accounting. Staff Finance tetap mendapat layar pengisian anggaran dan laporan Anggaran vs Realisasi **dalam cakupannya**. | Paling sederhana dan paling jelas. Tidak ada angka setengah benar: yang dilihat staf adalah angka unitnya sendiri, utuh. |
| **B — Dasbor disaring menurut cakupan** | Staff Medan melihat Dasbor berisi angka Medan saja, dengan label "Lingkup: Kantor Medan". | Staf tetap punya gambaran, tetapi seluruh agregat (laba, omzet, kas) harus dihitung ulang per cakupan — dan sebagian angka perusahaan, seperti saldo kas, tidak terbagi per lokasi sehingga tetap harus disembunyikan atau ditampilkan utuh. |
| **C — biarkan terbuka** | Semua yang boleh melihat anggaran melihat angka perusahaan penuh. | Tidak ada pekerjaan tambahan. Pilih ini hanya bila memang tidak keberatan laba dan posisi kas perusahaan terbaca sampai tingkat staf. |

### Keputusan

**C — dipertahankan terbuka.** Diputuskan 13 Des 2026 → **K-40**: seluruh pengguna yang boleh melihat anggaran melihat angka tingkat perusahaan, agar tidak menimbulkan perubahan kode lagi. Pembatasan cakupan tetap berlaku penuh untuk penyuntingan. Tanpa cerita perbaikan.

---

## Q-26 — Realisasi kas mingguan belum bisa ditampilkan per baris dan per minggu

### Yang terjadi

Laporan Kas Mingguan seharusnya menyandingkan proyeksi dan realisasi baris per baris, minggu per minggu (FR-23b, FR-56). Yang dapat dihitung HiBudget hari ini hanya:

- **penerimaan per minggu** — dari daftar penerimaan pembayaran;
- **saldo awal dan akhir** — dari saldo bank;
- **pengeluaran satu bulan** sebagai turunan (saldo awal + penerimaan − saldo akhir), yang masih bercampur dengan pemindahan antar rekening sendiri.

Sisanya tampil "—". Sebabnya satu: salinan realisasi tidak memuat **kas keluar per tanggal per akun**. Kolom realisasi pada layar Anggaran Kas Mingguan belum dipasang karena alasan yang sama.

### Pilihan

| | Yang ditempuh | Akibat |
| :-- | :-- | :-- |
| **A — cukup per minggu (usulan arsitek, bertahap)** | Hitung **pengeluaran kas per minggu** dari mutasi akun kas dan bank di buku besar, yang sudah memuat tanggal. Rincian per baris tetap "—". | Dapat dikerjakan sekarang, juga lewat jalur impor CSV, tanpa ekspor baru. Pengendalian kas mingguan — berapa keluar minggu ini dibanding rencana — langsung terjawab. |
| **B — lengkap sampai per baris** | Perlu **lawan akun** tiap pengeluaran, yaitu daftar pembayaran beserta akun biayanya per tanggal. Dari MCP bila sudah terbit, atau satu ekspor tambahan dari Jurnal secara berkala. | Laporan menjadi utuh seperti rancangan semula. Harganya: satu ekspor rutin lagi selama MCP belum ada, atau menunggu MCP. |
| **C — tetap seperti sekarang** | Realisasi kas mingguan hanya di tingkat bulan. | Tidak ada pekerjaan tambahan, tetapi laporan mingguan kehilangan gunanya sebagai alat kendali mingguan. |

> A dan B tidak saling meniadakan: A dapat dikerjakan lebih dulu, B menyusul saat MCP terbit.

### Keputusan

**A — cukup per minggu lebih dulu, per baris menyusul saat MCP terbit.** Diputuskan 13 Des 2026 → **K-41**. Cerita perbaikan: **PB-03**.

---

## Tindak lanjut — selesai 13 Desember 2026

1. **K-38 … K-41** tercatat di `decisions/Catatan_Keputusan_Arah_Produk_HiBudget.md`. ✔
2. **PRD v1.0 rev. 10**: Q-23 … Q-26 ditutup di §11; FR-14f (syarat potret dan penolan Januari) dan FR-23b (pengeluaran per minggu) diperbarui. ✔
3. **SRS v1.0 rev. 10**: RUL-31 (Januari tidak dobel), RUL-32 (pengeluaran kas per minggu), SRS-I12 dan SRS-I04 (penggantian dibatasi per bulan), SRS-S11 (Dasbor terbuka — diputuskan, bukan penyimpangan), ENT-33 (syarat tanggal potret), RSK-07 dan RSK-08. ✔
4. **Cerita perbaikan** PB-01, PB-02, PB-03 di `planning/Backlog_Perbaikan_HiBudget.md`, ditandai harus selesai sebelum siklus anggaran 2027 dikunci. ✔
