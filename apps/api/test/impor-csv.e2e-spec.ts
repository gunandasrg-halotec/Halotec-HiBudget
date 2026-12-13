/**
 * US-64…US-66 — impor CSV buku besar: unggah + pemetaan kolom (API-34), validasi/pratinjau,
 * terapkan yang mengganti periode (API-35), penandaan sumber `csv` (FR-36a, BR-27, BR-28).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hitungPengeluaranKas } from '../src/jurnal/pengeluaran-kas.js';
import { Uang } from '../src/jurnal/tipe.js';
import { uraiBarisBukuBesar, uraiBukuBesar } from '../src/jurnal/pengurai-buku-besar.js';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;
type Sesi = Awaited<ReturnType<typeof masukSebagai>>;
let gaf: Sesi;
let amf: Sesi;
let ama: Sesi;

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const KEPALA = 'Nama Akun,Tanggal,Transaksi,Nomor,Keterangan,Debit,Kredit,Saldo,Tags';

/** Buku besar kecil bergaya ekspor Jurnal: Jan–Mar 2026, seimbang. */
function csvKecil(ubah?: (baris: string[]) => string[]): string {
  const b = [
    KEPALA,
    '(1-11200) Bank Mandiri - Rupiah Account,31/12/2025,Saldo Awal,"","",0.0,0.0,100000000.0,',
    '(1-12100) Accounts Receivable,31/12/2025,Saldo Awal,"","",0.0,0.0,0.0,',
    // Januari: invoice 50 jt, terima 50 jt, sewa 5 jt, beli laptop 12 jt
    '(1-12100) Accounts Receivable,10/01/2026,Sales Invoice,HI.001/GA/INV/I/2026,Invoice,50000000.0,0.0,50000000.0,',
    '(4-10000) Autogate System Sales,10/01/2026,Sales Invoice,HI.001/GA/INV/I/2026,Invoice,0.0,50000000.0,50000000.0,',
    '(1-11200) Bank Mandiri - Rupiah Account,20/01/2026,Receive Payment,NO. HI.001/GA/INV/I/2026,Bayar,50000000.0,0.0,150000000.0,',
    '(1-12100) Accounts Receivable,20/01/2026,Receive Payment,NO. HI.001/GA/INV/I/2026,Bayar,0.0,50000000.0,0.0,',
    '(6-56000) Office Rent Expense (MDN),25/01/2026,Expense,EXP.01,Sewa,5000000.0,0.0,5000000.0,',
    '(1-11200) Bank Mandiri - Rupiah Account,25/01/2026,Expense,EXP.01,Sewa,0.0,5000000.0,145000000.0,',
    '(1-21111) Computer Equipment at Cost,28/01/2026,Journal Entry,AST.01,Laptop kantor,12000000.0,0.0,12000000.0,',
    '(1-11200) Bank Mandiri - Rupiah Account,28/01/2026,Journal Entry,AST.01,Laptop kantor,0.0,12000000.0,133000000.0,',
    // Februari: sewa 5 jt
    '(6-56000) Office Rent Expense (MDN),25/02/2026,Expense,EXP.02,Sewa,5000000.0,0.0,10000000.0,',
    '(1-11200) Bank Mandiri - Rupiah Account,25/02/2026,Expense,EXP.02,Sewa,0.0,5000000.0,128000000.0,',
    // Maret: invoice 30 jt
    '(1-12100) Accounts Receivable,05/03/2026,Sales Invoice,HI.002/GA/INV/III/2026,Invoice,30000000.0,0.0,30000000.0,',
    '(4-10000) Autogate System Sales,05/03/2026,Sales Invoice,HI.002/GA/INV/III/2026,Invoice,0.0,30000000.0,80000000.0,',
    '(1-11200) Bank Mandiri - Rupiah Account,31/03/2026,Journal Entry,JE.03,Bunga,10000.0,0.0,128010000.0,',
    '(8-10000) Interest Income,31/03/2026,Journal Entry,JE.03,Bunga,0.0,10000.0,10000.0,',
  ];
  return (ubah ? ubah(b) : b).join('\n');
}

const unggah = (sesi: Sesi, isi: string, tambahan: object = {}) =>
  minta(l, sesi.kuki).post('imports/ledger', { namaBerkas: 'bb.csv', isi, ...tambahan });

beforeAll(async () => {
  l = await siapkanLingkungan();
  await l.prisma.akun.createMany({
    data: [
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '6-56000', name: 'Office Rent Expense (MDN)', type: 'opex' },
      { code: '1-11200', name: 'Bank Mandiri - Rupiah Account', type: 'asset' },
    ],
  });
  const t26 = await l.prisma.tahunAnggaran.create({ data: { year: 2026, status: 'berlaku' } });
  await l.prisma.anggaranKasBulanan.createMany({
    data: [
      { fiscalYearId: t26.id, month: 1, status: 'ditutup' },
      { fiscalYearId: t26.id, month: 2, status: 'disetujui' },
      { fiscalYearId: t26.id, month: 3, status: 'diajukan' },
    ],
  });
  gaf = await masukSebagai(l, 'gaf');
  amf = await masukSebagai(l, 'amf');
  ama = await masukSebagai(l, 'ama');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-64 unggah dan pemetaan kolom', () => {
  it('hanya peran pemicu sinkron yang boleh mengimpor', async () => {
    expect((await unggah(ama, csvKecil())).status).toBe(403);
    expect((await minta(l, ama.kuki).get('imports')).status).toBe(403);
  });

  it('menyimpan berkas sebagai lampiran dan mendeteksi pemetaan ekspor Jurnal', async () => {
    const res = await unggah(gaf, csvKecil());
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pratinjau');
    expect(res.body.kolom).toEqual(KEPALA.split(','));
    expect(res.body.pemetaan).toMatchObject({
      akun: 'Nama Akun',
      tanggal: 'Tanggal',
      transaksi: 'Transaksi',
      nomor: 'Nomor',
      debit: 'Debit',
      kredit: 'Kredit',
      saldo: 'Saldo',
      formatTanggal: 'dd/mm/yyyy',
      formatAngka: 'titik',
    });
    expect(res.body.masalahPemetaan).toEqual([]);
    expect(res.body.contoh).toHaveLength(5);
    const baris = await l.prisma.imporCsv.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(baris.fileName).toBe('bb.csv');
    expect(baris.fileContent).toContain('Saldo Awal');
    expect(baris.uploadedBy).toBe(gaf.id);
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: res.body.id } });
    expect(audit.map((a) => a.action)).toContain('impor_csv.diunggah');
  });

  it('menolak berkas yang bukan CSV buku besar', async () => {
    const res = await unggah(gaf, 'satu kolom saja\nisi');
    expect(res.status).toBe(400);
    expect(res.body.kode).toBe('ERR-01');
  });

  it('memetakan berkas berformat lain (titik koma, tanggal ISO, angka koma) dan menyimpan profil', async () => {
    const isi = [
      'Kode;Nama;Tgl;Jenis;Ref;Uraian;Db;Kr',
      '1-11200;Bank Mandiri - Rupiah Account;2026-01-05;Journal Entry;J1;x;"1.500.000,50";0',
      '4-10000;Autogate System Sales;2026-01-05;Journal Entry;J1;x;0;"1.500.000,50"',
    ].join('\n');
    const res = await unggah(gaf, isi);
    expect(res.status).toBe(201);
    // Penebakan: Kode → kodeAkun, Nama → bukan alias → pengguna melengkapi.
    expect(res.body.pemetaan.kodeAkun).toBe('Kode');
    expect(res.body.pemetaan.tanggal).toBe('Tgl');
    expect(res.body.pemetaan.formatTanggal).toBe('yyyy-mm-dd');
    expect(res.body.masalahPemetaan.length).toBeGreaterThan(0); // Debit/Kredit belum dipetakan

    const ubah = await minta(l, gaf.kuki).patch(`imports/${res.body.id}`, {
      pemetaan: {
        ...res.body.pemetaan,
        namaAkun: 'Nama',
        transaksi: 'Jenis',
        nomor: 'Ref',
        keterangan: 'Uraian',
        debit: 'Db',
        kredit: 'Kr',
        formatAngka: 'koma',
      },
      simpanProfil: 'Format kantor',
    });
    expect(ubah.status).toBe(200);
    expect(ubah.body.masalahPemetaan).toEqual([]);
    expect(ubah.body.validasi.totalDebit).toBe('1500000.50');
    expect(ubah.body.validasi.selisih).toBe('0.00');

    const profil = await minta(l, gaf.kuki).get('imports/profiles');
    expect(profil.body.map((p: { nama: string }) => p.nama)).toContain('Format kantor');

    // Berkas berikutnya berkepala sama langsung memakai profil tersimpan.
    const lagi = await unggah(gaf, isi);
    expect(lagi.body.profilDipakai).toBe('Format kantor');
    expect(lagi.body.masalahPemetaan).toEqual([]);
    expect(lagi.body.validasi.totalDebit).toBe('1500000.50');
  });

  it('menolak pemetaan ke kolom yang tidak ada pada berkas', async () => {
    const res = await unggah(gaf, csvKecil());
    const ubah = await minta(l, gaf.kuki).patch(`imports/${res.body.id}`, {
      pemetaan: { ...res.body.pemetaan, debit: 'Tidak Ada' },
    });
    expect(ubah.status).toBe(200);
    expect(ubah.body.masalahPemetaan[0]).toContain('Tidak Ada');
    expect(ubah.body.validasi).toBeNull();
    const terap = await minta(l, gaf.kuki).post(`imports/${res.body.id}/apply`);
    expect(terap.status).toBe(422);
  });

  it('pratinjau dapat dibatalkan oleh pengunggahnya', async () => {
    const res = await unggah(gaf, csvKecil());
    expect((await minta(l, amf.kuki).delete(`imports/${res.body.id}`)).status).toBe(403);
    expect((await minta(l, gaf.kuki).delete(`imports/${res.body.id}`)).status).toBe(204);
    expect((await minta(l, gaf.kuki).get(`imports/${res.body.id}`)).status).toBe(404);
  });
});

describe('US-65 validasi dan pratinjau', () => {
  it('berkas seimbang: periode, akun tidak dikenal, dan isi yang akan ditulis', async () => {
    const res = await unggah(gaf, csvKecil());
    const v = res.body.validasi;
    expect(v.bisaDiterapkan).toBe(true);
    expect(v.jumlahBaris).toBe(14);
    expect(v.jumlahSaldoAwal).toBe(2);
    expect(v.totalDebit).toBe(v.totalKredit);
    expect(v.terdeteksi).toMatchObject({ tahun: 2026, dariBulan: 1, sampaiBulan: 3 });
    expect(v.periode).toMatchObject({ tahun: 2026, dariBulan: 1, sampaiBulan: 3 });
    // 1-12100, 1-21111, 8-10000 belum ada di COA uji
    expect(v.akunTakDikenal.jumlah).toBe(3);
    expect(v.bulanAkrual).toEqual([1, 2, 3]);
    // Maret kas diajukan → kas hanya Jan–Feb (BR-22)
    expect(v.bulanKas).toEqual([1, 2]);
    expect(v.temuan.map((t: { kode: string }) => t.kode)).toEqual(
      expect.arrayContaining(['akun_tak_dikenal', 'kas_tertahan']),
    );
    expect(v.ringkasan.invoice).toBe(2);
    expect(v.ringkasan.penerimaan).toBe(1);
  });

  it('debit tidak sama dengan kredit memblokir penerapan', async () => {
    const isi = csvKecil((b) =>
      b.map((x) => x.replace('0.0,5000000.0,145000000.0', '0.0,4000000.0,145000000.0')),
    );
    const res = await unggah(gaf, isi);
    const v = res.body.validasi;
    expect(v.bisaDiterapkan).toBe(false);
    expect(v.selisih).toBe('1000000.00');
    expect(v.temuan.find((t: { kode: string }) => t.kode === 'tidak_seimbang').tingkat).toBe(
      'galat',
    );
    const terap = await minta(l, gaf.kuki).post(`imports/${res.body.id}/apply`);
    expect(terap.status).toBe(422);
    expect(terap.body.pesan).toContain('debit');
  });

  it('baris ganda dilaporkan sebagai peringatan', async () => {
    const isi = csvKecil((b) => {
      const sewa = b.filter((x) => x.includes('EXP.02'));
      return [...b, ...sewa];
    });
    const res = await unggah(gaf, isi);
    expect(res.body.validasi.barisGanda.jumlah).toBe(2);
    expect(res.body.validasi.bisaDiterapkan).toBe(true);
  });

  it('transaksi lintas tahun dan baris tak terbaca memblokir', async () => {
    const lintas = await unggah(
      gaf,
      csvKecil((b) => [
        ...b,
        '(6-56000) Office Rent Expense (MDN),05/01/2027,Expense,EXP.9,Sewa,1.0,0.0,1.0,',
        '(1-11200) Bank Mandiri - Rupiah Account,05/01/2027,Expense,EXP.9,Sewa,0.0,1.0,1.0,',
      ]),
    );
    expect(lintas.body.validasi.temuan.map((t: { kode: string }) => t.kode)).toContain(
      'lintas_tahun',
    );
    const rusak = await unggah(
      gaf,
      csvKecil((b) => [
        ...b,
        '(6-56000) Office Rent Expense (MDN),31/02/2026,Expense,X,Sewa,1.0,0.0,1.0,',
      ]),
    );
    expect(rusak.body.validasi.galatBaris.jumlah).toBe(1);
    expect(rusak.body.validasi.bisaDiterapkan).toBe(false);
  });

  it('periode pilihan pengguna: transaksi di luar periode memblokir', async () => {
    const res = await unggah(gaf, csvKecil());
    const ubah = await minta(l, gaf.kuki).patch(`imports/${res.body.id}`, {
      periode: { tahun: 2026, dariBulan: 1, sampaiBulan: 2 },
    });
    expect(ubah.body.validasi.bisaDiterapkan).toBe(false);
    expect(ubah.body.validasi.temuan.map((t: { kode: string }) => t.kode)).toContain(
      'di_luar_periode',
    );
    const balik = await minta(l, gaf.kuki).patch(`imports/${res.body.id}`, { periode: null });
    expect(balik.body.validasi.bisaDiterapkan).toBe(true);
  });

  it('gerbang tertutup (tahun belum Berlaku) memblokir', async () => {
    const isi = csvKecil((b) =>
      b.map((x) => x.replace(/\/2026/g, '/2025').replace('31/12/2025', '31/12/2024')),
    );
    const res = await unggah(gaf, isi);
    expect(res.body.validasi.temuan.map((t: { kode: string }) => t.kode)).toContain(
      'gerbang_tertutup',
    );
    expect(res.body.validasi.bisaDiterapkan).toBe(false);
  });
});

describe('US-66 terapkan impor', () => {
  it('mengganti realisasi periode dengan sumber csv dan tidak mengubah anggaran', async () => {
    const anggaranSebelum = await l.prisma.barisAnggaranTahunan.count();
    const pra = await unggah(amf, csvKecil());
    const res = await minta(l, amf.kuki).post(`imports/${pra.body.id}/apply`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('diterapkan');

    const impor = await l.prisma.imporCsv.findUniqueOrThrow({ where: { id: pra.body.id } });
    expect(impor.syncRunId).not.toBeNull();
    const run = await l.prisma.sinkronisasiRun.findUniqueOrThrow({
      where: { id: impor.syncRunId! },
    });
    expect(run.source).toBe('csv');
    expect(run.status).toBe('selesai');

    const lr = await l.prisma.realisasiAkunBulan.findMany({ include: { akun: true } });
    expect(lr.every((r) => r.source === 'csv' && r.syncRunId === run.id)).toBe(true);
    const nilai = (kode: string, bulan: number) =>
      lr.find((r) => r.akun.code === kode && r.month === bulan)?.amount.toString();
    expect(nilai('4-10000', 1)).toBe('50000000');
    expect(nilai('6-56000', 1)).toBe('5000000');
    expect(nilai('6-56000', 2)).toBe('5000000');
    expect(nilai('4-10000', 3)).toBe('30000000');
    expect(nilai('8-10000', 3)).toBe('10000');

    expect(await l.prisma.realisasiInvoice.count()).toBe(2);
    const bayar = await l.prisma.realisasiPenerimaan.findMany();
    expect(bayar).toHaveLength(1); // Maret kas tertahan, Januari saja
    expect(bayar[0]!.invoiceNumber).toBe('HI.001/GA/INV/I/2026');
    expect(bayar[0]!.source).toBe('csv');
    const saldo = await l.prisma.realisasiSaldoBank.findMany({ orderBy: { asOfDate: 'asc' } });
    expect(saldo.map((s) => s.balance.toString())).toEqual(['133000000', '128000000']);
    const capex = await l.prisma.realisasiCapex.findMany();
    expect(capex).toHaveLength(1);
    expect(capex[0]!.amount.toString()).toBe('12000000');
    // akun baru ditambahkan ke COA
    expect(await l.prisma.akun.findUnique({ where: { code: '8-10000' } })).not.toBeNull();
    // anggaran tidak berubah (BR-27)
    expect(await l.prisma.barisAnggaranTahunan.count()).toBe(anggaranSebelum);
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: pra.body.id } });
    expect(audit.map((a) => a.action)).toEqual(
      expect.arrayContaining(['impor_csv.diunggah', 'impor_csv.diterapkan']),
    );
  });

  it('impor ulang periode yang sama mengganti, bukan menggandakan (BR-28)', async () => {
    const lagi = await unggah(gaf, csvKecil());
    const res = await minta(l, gaf.kuki).post(`imports/${lagi.body.id}/apply`);
    expect(res.status).toBe(200);
    expect(await l.prisma.realisasiInvoice.count()).toBe(2);
    expect(await l.prisma.realisasiPenerimaan.count()).toBe(1);
    expect(await l.prisma.realisasiCapex.count()).toBe(1);
    const lr = await l.prisma.realisasiAkunBulan.findMany();
    expect(new Set(lr.map((r) => r.syncRunId)).size).toBe(1);
    // impor yang sudah diterapkan tidak dapat diterapkan lagi
    expect((await minta(l, gaf.kuki).post(`imports/${lagi.body.id}/apply`)).status).toBe(409);
  });

  it('riwayat impor memuat berkas, periode, dan pengunggah', async () => {
    const res = await minta(l, gaf.kuki).get('imports');
    expect(res.status).toBe(200);
    const diterapkan = res.body.filter((r: { status: string }) => r.status === 'diterapkan');
    expect(diterapkan.length).toBe(2);
    expect(diterapkan[0]).toMatchObject({
      namaBerkas: 'bb.csv',
      periode: { tahun: 2026, dariBulan: 1, sampaiBulan: 3 },
      baris: 14,
    });
  });

  it('status sinkron menandai sumber Impor CSV (FR-36b)', async () => {
    const res = await minta(l, gaf.kuki).get('sync/source');
    expect(res.status).toBe(200);
    expect(res.body.sumber).toBe('csv');
    expect(res.body.berkas).toBe('bb.csv');
    expect(res.body.periodeDari).toBe('2026-01-01');
    const st = await minta(l, gaf.kuki).get('sync/status');
    expect(st.body.sumber).toBe('csv');
  });
});

describe('rekonsiliasi dengan buku besar nyata (SRS-T04c)', () => {
  it('menerapkan CSV buku besar Jurnal 2026 apa adanya dan cocok dengan hasil pengurai', async () => {
    const isi = readFileSync(
      path.join(AKAR, 'DOCS/data/jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv'),
      'utf8',
    );
    const tahun = await l.prisma.tahunAnggaran.findUniqueOrThrow({ where: { year: 2026 } });
    for (let b = 1; b <= 11; b++) {
      await l.prisma.anggaranKasBulanan.upsert({
        where: { fiscalYearId_month: { fiscalYearId: tahun.id, month: b } },
        create: { fiscalYearId: tahun.id, month: b, status: 'disetujui' },
        update: { status: 'disetujui' },
      });
    }
    const pra = await unggah(gaf, isi, { namaBerkas: 'gl-2026.csv' });
    expect(pra.status).toBe(201);
    const v = pra.body.validasi;
    expect(v.bisaDiterapkan).toBe(true);
    expect(v.selisih).toBe('0.00');
    expect(v.periode).toMatchObject({ tahun: 2026, dariBulan: 1, sampaiBulan: 11 });
    expect(v.barisGanda.jumlah).toBe(15);

    const res = await minta(l, gaf.kuki).post(`imports/${pra.body.id}/apply`);
    expect(res.status).toBe(200);

    const acuan = uraiBukuBesar(isi);
    const lr = await l.prisma.realisasiAkunBulan.findMany({ include: { akun: true } });
    expect(lr).toHaveLength(acuan.realisasiBulanan.length);
    for (const r of acuan.realisasiBulanan.slice(0, 200)) {
      const ada = lr.find((x) => x.akun.code === r.kodeAkun && x.month === r.bulan);
      expect(ada?.amount.toFixed(2)).toBe(r.jumlah.toFixed(2));
    }
    expect(await l.prisma.realisasiInvoice.count()).toBe(acuan.invoice.length);
    expect(await l.prisma.realisasiPenerimaan.count()).toBe(acuan.penerimaan.length);
    // PB-03: pengeluaran kas harian = mutasi kredit kas/bank tanpa pemindahan antarrekening
    const keluar = hitungPengeluaranKas(uraiBarisBukuBesar(isi)).pengeluaran;
    expect(await l.prisma.realisasiPengeluaranKas.count()).toBe(keluar.length);
    const jumlahKeluar = await l.prisma.realisasiPengeluaranKas.aggregate({
      _sum: { amount: true },
    });
    expect(jumlahKeluar._sum.amount?.toFixed(2)).toBe(
      keluar.reduce((s, p) => s.plus(p.jumlah), new Uang(0)).toFixed(2),
    );
    const bank = await l.prisma.realisasiSaldoBank.count();
    expect(bank).toBeGreaterThan(0);
    // Akun yang dibuat dari berkas
    expect(await l.prisma.akun.count()).toBeGreaterThanOrEqual(acuan.akun.length);
  }, 120_000);
});
