/** Menyusun `LembarLaporan` dari hasil layanan laporan (US-60, FR-42): angka sama dengan layar. */
import { BULAN_PANJANG, BULAN_PENDEK, NAMA_KATEGORI } from '@hibudget/shared';
import type { HasilAvr } from '../avr/avr.service.js';
import type { BarisAvr } from '../avr/hitung.js';
import type { LaporanPendapatan } from '../pendapatan/pendapatan.service.js';
import type { DeretNilai } from '../pendapatan/hitung.js';
import type { LaporanKasMingguan } from '../kas-mingguan.service.js';
import type { SelKas } from '../kas-mingguan-hitung.js';
import { pct, rp, type BarisLembar, type LembarLaporan, type SelLaporan } from './lembar.js';

const PERIODE = (dari: number, sampai: number, tahun: number) =>
  `${BULAN_PANJANG[dari - 1]}–${BULAN_PANJANG[sampai - 1]} ${tahun}`;

const KETERANGAN =
  'Realisasi bersumber dari Mekari Jurnal (hanya-baca). "—" = realisasi belum tersedia.';

// ── Anggaran vs Realisasi (API-28) ──────────────────────────────────────────

export function lembarAvr(d: HasilAvr): LembarLaporan {
  const sel = (b: BarisAvr, nama: string): SelLaporan[] => [
    nama,
    rp(b.anggaran),
    rp(b.realisasi),
    rp(b.varians),
    pct(b.serapan),
  ];
  const baris: BarisLembar[] = [];
  const judul = (t: string) => baris.push({ jenis: 'bagian', sel: [t, '', '', '', ''] });
  judul('PENJUALAN');
  for (const a of d.pendapatan.akun)
    baris.push({ jenis: 'baris', sel: sel(a, `  ${a.kode} ${a.nama}`) });
  baris.push({ jenis: 'jumlah', sel: sel(d.pendapatan.total, 'Total Penjualan') });
  for (const [kunci, nama] of [
    ['hpp', 'HPP — BIAYA PROYEK'],
    ['opex', 'BEBAN OPERASIONAL'],
  ] as const) {
    judul(nama);
    for (const k of d[kunci].kelompok) {
      baris.push({ jenis: 'jumlah', sel: sel(k, `${k.kode} ${k.nama}`) });
      for (const a of k.akun)
        baris.push({ jenis: 'baris', sel: sel(a, `    ${a.kode} ${a.nama}`) });
    }
    baris.push({ jenis: 'jumlah', sel: sel(d[kunci].total, `Total ${nama.split(' ')[0]}`) });
  }
  baris.push({ jenis: 'sorot', sel: sel(d.labaOperasional, 'Laba (Rugi) Operasional') });
  const sp = d.serapanPenjualan;
  baris.push({
    jenis: 'sorot',
    sel: [
      'Serapan penjualan tahunan (penjualan tanpa PPN year-to-date ÷ Target Penjualan)',
      rp(sp.target),
      rp(sp.realisasiYtd),
      '',
      pct(sp.rasio),
    ],
  });
  if (d.memoPpn) {
    baris.push({
      jenis: 'baris',
      sel: ['Memo: PPN atas penjualan', '', rp(d.memoPpn.pajak), '', ''],
    });
    baris.push({
      jenis: 'baris',
      sel: ['Memo: penjualan termasuk PPN (total invoice)', '', rp(d.memoPpn.totalInvoice), '', ''],
    });
  }
  const catatan = [
    'Penjualan pada laporan ini tanpa PPN; serapan dan laba dihitung dari penjualan tanpa PPN.',
    'Anggaran penjualan adalah rencana dari nilai proyek; varians penjualan dibandingkan dengan rencana itu. Serapan penjualan hanya tahunan, terhadap Target Penjualan.',
    KETERANGAN,
    'Varians biaya = anggaran − realisasi; varians penjualan = realisasi − anggaran.',
  ];
  if (d.sebab) catatan.unshift(d.sebab);
  return {
    judul: `Anggaran vs Realisasi ${d.tahun}`,
    subjudul: `Periode ${PERIODE(d.dari, d.sampai, d.tahun)} · Rupiah`,
    bagian: [
      { kolom: ['Akun', 'Anggaran', 'Realisasi', 'Varians', 'Serapan'], kolomLabel: 1, baris },
    ],
    catatan,
    namaDasar: `anggaran-vs-realisasi-${d.tahun}-${String(d.dari).padStart(2, '0')}-${String(d.sampai).padStart(2, '0')}`,
  };
}

// ── Penjualan: Invoice vs Penerimaan Kas (API-29) ─────────────────────────────────────

export function lembarPendapatan(d: LaporanPendapatan): LembarLaporan {
  const bulan = Array.from({ length: d.sampai - d.dari + 1 }, (_, i) => d.dari + i);
  const kolom = ['Uraian', ...bulan.map((b) => BULAN_PENDEK[b - 1]!), 'Total'];
  const deret = (
    label: string,
    s: DeretNilai,
    jenis: BarisLembar['jenis'] = 'baris',
  ): BarisLembar => ({
    jenis,
    sel: [label, ...bulan.map((b) => rp(s.bulan[b - 1])), rp(s.total)],
  });
  const baris: BarisLembar[] = [];
  for (const k of d.kategori) {
    const nama = k.kode === 'tak_terpetakan' ? 'Belum terpetakan ke proyek' : NAMA_KATEGORI[k.kode];
    baris.push({ jenis: 'bagian', sel: [nama, ...bulan.map(() => ''), ''] });
    baris.push(deret('  Rencana penjualan (nilai proyek)', k.anggaran));
    baris.push(deret('  Invoice terbit (termasuk PPN)', k.invoice));
    baris.push(deret('  Penjualan tanpa PPN (dasar serapan)', k.tanpaPpn));
    baris.push(deret('  Penerimaan Kas', k.kas));
    baris.push(deret('  Piutang akhir periode', k.piutang));
  }
  baris.push({ jenis: 'bagian', sel: ['TOTAL', ...bulan.map(() => ''), ''] });
  baris.push(deret('  Rencana penjualan (nilai proyek)', d.total.anggaran, 'jumlah'));
  baris.push(deret('  Penjualan (invoice terbit, termasuk PPN)', d.total.invoice, 'jumlah'));
  baris.push(deret('  PPN atas penjualan', d.total.pajak));
  baris.push(deret('  Penjualan tanpa PPN (dasar serapan)', d.total.tanpaPpn, 'jumlah'));
  baris.push(deret('  Penerimaan Kas', d.total.kas, 'jumlah'));
  baris.push(deret('  Piutang akhir periode', d.total.piutang, 'jumlah'));

  const kasDiterima: BarisLembar[] = [
    deret('(1) Penerimaan Kas dari invoice terbit tahun berjalan', d.omzet.tahunIni),
    deret('(2) Penerimaan Kas dari invoice terbit tahun lalu', d.omzet.tahunLalu),
    deret('(3) Total Penerimaan Kas', d.omzet.total, 'jumlah'),
    deret('Penjualan diakui (pembanding)', d.omzet.pendapatanDiakui, 'sorot'),
  ];
  const proyek: BarisLembar[] = d.proyek.baris.map((p) => ({
    jenis: 'baris' as const,
    sel: [
      `${p.kode} ${p.nama}`,
      p.kategori ? NAMA_KATEGORI[p.kategori] : '—',
      rp(p.invoice),
      rp(p.kas),
      rp(p.nilaiProyek),
      rp(p.invoiceTanpaPpn),
      p.tertaut ? pct(p.rasioInvoice) : 'belum tertaut ke Jurnal',
      rp(p.hppRencana),
      p.marginRencana.hppBelumDiisi ? 'HPP belum diisi' : rp(p.marginRencana.margin),
      p.realisasi.adaTransaksi ? rp(p.realisasi.hppRealisasi) : 'belum ada transaksi bertag',
      p.realisasi.margin === null ? '—' : rp(p.realisasi.margin),
      pct(p.realisasi.persen),
    ],
  }));
  // US-99 — margin per kategori (rencana dan realisasi, RUL-36 dan RUL-38).
  const marginKategori: BarisLembar[] = d.proyek.margin.map((m) => ({
    jenis: 'baris' as const,
    sel: [
      NAMA_KATEGORI[m.kategori],
      rp(m.nilaiProyek),
      rp(m.hppRencana),
      m.marginRencana.hppBelumDiisi ? 'HPP belum diisi' : rp(m.marginRencana.margin),
      m.realisasi.adaTransaksi ? rp(m.realisasi.invoiceTanpaPpn) : 'belum ada transaksi bertag',
      m.realisasi.adaTransaksi ? rp(m.realisasi.hppRealisasi) : null,
      m.realisasi.margin === null ? '—' : rp(m.realisasi.margin),
      pct(m.realisasi.persen),
    ],
  }));
  const pencapaian: BarisLembar[] = [
    {
      jenis: 'baris',
      sel: ['Target Penjualan (tanpa PPN)', rp(d.pencapaian.target), '', ''],
    },
    ...d.pencapaian.tingkat.map((t) => ({
      jenis: (t.utama ? 'sorot' : 'baris') as BarisLembar['jenis'],
      sel: [t.label, rp(t.jumlah), pct(t.persen), rp(t.sisa)],
    })),
    {
      jenis: 'sorot',
      sel: [
        'Serapan tahunan (penjualan tanpa PPN year-to-date ÷ target)',
        rp(d.serapan.penjualanTanpaPpnYtd),
        pct(d.serapan.rasio),
        '',
      ],
    },
  ];
  const invoiceProyek: BarisLembar[] = d.invoiceTerhadapProyek.map((r) => ({
    jenis: 'baris' as const,
    sel: [
      NAMA_KATEGORI[r.kategori],
      rp(r.nilaiProyek),
      rp(r.invoiceTanpaPpn),
      pct(r.rasio),
      r.belumTertaut ? `${r.belumTertaut} proyek belum tertaut ke Jurnal` : '',
    ],
  }));
  const catatan = [
    KETERANGAN,
    'Target Penjualan tanpa PPN; serapan dihitung dari penjualan tanpa PPN year-to-date terhadap target tahunan. Nilai proyek dianggap tanpa PPN.',
    ...(d.total.bulanPpnBelumTerisi.length
      ? [
          `PPN belum terisi untuk ${d.total.bulanPpnBelumTerisi.map((b) => BULAN_PANJANG[b - 1]).join(', ')}; penjualan bulan itu dianggap tanpa PPN. Tarik ulang dari Jurnal bila perlu.`,
        ]
      : []),
    'Penjualan (invoice terbit) dan penerimaan kas (kas diterima) adalah dua ukuran berbeda dan tidak dijumlahkan.',
    'Margin realisasi = invoice tanpa PPN − biaya (HPP dan beban) pada transaksi Jurnal yang diberi tag sama dengan kode proyek; proyek tanpa transaksi bertag tidak punya margin realisasi.',
    ...d.catatan,
  ];
  if (d.proyek.kosongSebab) catatan.push(`Rincian per proyek kosong: ${d.proyek.kosongSebab}`);
  return {
    judul: `Penjualan: Invoice vs Penerimaan Kas ${d.tahun}`,
    subjudul: `Periode ${PERIODE(d.dari, d.sampai, d.tahun)} · Rupiah`,
    bagian: [
      {
        judul: 'Pencapaian nilai proyek terhadap Target Penjualan',
        kolom: ['Uraian', 'Jumlah', 'Persen', 'Sisa'],
        kolomLabel: 1,
        baris: pencapaian,
      },
      { judul: 'Per kategori penjualan', kolom, kolomLabel: 1, baris },
      {
        judul: 'Penerimaan Kas — pembayaran menurut tahun terbit invoice',
        kolom,
        kolomLabel: 1,
        baris: kasDiterima,
      },
      {
        judul: 'Invoice terhadap nilai proyek (proyek tertaut ke Jurnal)',
        kolom: ['Kategori', 'Nilai proyek', 'Invoice tanpa PPN', 'Persen', 'Keterangan'],
        kolomLabel: 1,
        baris: invoiceProyek,
      },
      ...(proyek.length
        ? [
            {
              judul: 'Margin per kategori (rencana dan realisasi bertag Jurnal)',
              kolom: [
                'Kategori',
                'Nilai proyek',
                'HPP rencana',
                'Margin rencana',
                'Invoice bertag tanpa PPN',
                'HPP realisasi',
                'Margin realisasi',
                'Margin realisasi %',
              ],
              kolomLabel: 1,
              baris: marginKategori,
            },
            {
              judul: 'Rincian per proyek',
              kolom: [
                'Proyek',
                'Kategori',
                'Invoice',
                'Kas',
                'Nilai proyek',
                'Invoice tanpa PPN',
                'Invoice ÷ nilai proyek',
                'HPP rencana',
                'Margin rencana',
                'HPP realisasi',
                'Margin realisasi',
                'Margin realisasi %',
              ],
              kolomLabel: 2,
              baris: proyek,
            },
          ]
        : []),
    ],
    catatan,
    namaDasar: `penjualan-${d.tahun}-${String(d.dari).padStart(2, '0')}-${String(d.sampai).padStart(2, '0')}`,
  };
}

// ── Laporan Kas Mingguan (API-30) ───────────────────────────────────────────

export function lembarKasMingguan(d: LaporanKasMingguan): LembarLaporan {
  const tiga = (s: SelKas | null): SelLaporan[] =>
    s ? [rp(s.proyeksi), rp(s.realisasi), rp(s.selisih)] : ['', '', ''];
  const kolom = ['Uraian', 'Sumber'];
  for (const w of ['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4', 'Bulan'])
    kolom.push(`${w} Proyeksi`, `${w} Realisasi`, `${w} Selisih`);
  const jenisSel = (j: string): BarisLembar['jenis'] =>
    j === 'bagian' ? 'bagian' : j === 'baris' ? 'baris' : j === 'saldo_akhir' ? 'sorot' : 'jumlah';
  const baris: BarisLembar[] = d.baris.map((b) => ({
    jenis: jenisSel(b.jenis),
    sel: [
      b.diLuarAnggaran ? `${b.label} (di luar anggaran)` : b.label,
      b.sumber ? b.sumber.toUpperCase() : '',
      ...[0, 1, 2, 3].flatMap((w) => tiga(b.minggu[w] ?? null)),
      ...tiga(b.bulan),
    ],
  }));
  const bulan = BULAN_PANJANG[d.month - 1];
  const catatan = [KETERANGAN, ...d.catatan];
  if (!d.gerbang.terbuka && d.gerbang.sebab) catatan.unshift(d.gerbang.sebab);
  catatan.push('Selisih = realisasi − proyeksi.');
  return {
    judul: `Laporan Kas Mingguan ${bulan} ${d.year}`,
    subjudul: `Proyeksi (anggaran kas) vs realisasi (Jurnal) · Rupiah${d.statusDokumen ? ` · Dokumen ${d.statusDokumen}` : ''}`,
    bagian: [{ kolom, kolomLabel: 2, baris }],
    catatan,
    namaDasar: `laporan-kas-mingguan-${d.year}-${String(d.month).padStart(2, '0')}`,
  };
}
