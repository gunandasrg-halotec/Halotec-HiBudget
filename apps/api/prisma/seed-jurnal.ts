/**
 * US-68 — perkakas data uji dari berkas Jurnal nyata.
 *
 *   pnpm seed:jurnal
 *
 * Membaca berkas ekspor di `DOCS/data/` lalu mengisi basis data pengembangan:
 * daftar akun, tahun anggaran, realisasi per akun per bulan, invoice, penerimaan,
 * saldo kas/bank akhir bulan, piutang terbuka, serta hutang & kewajiban terbuka (US-39).
 *
 * Perkakas ini hanya untuk pengembangan dan pengujian. HiBudget tidak pernah menulis
 * ke Mekari Jurnal (BR-14, K-14); arah datanya selalu satu arah, dari Jurnal ke sini.
 * Jalur produksi memakai perkakas MCP bernama (K-03), bukan berkas.
 *
 * Sebelum menulis, ketiga rekonsiliasi wajib dijalankan dan hasilnya dicetak:
 *   1. total debit = total kredit;
 *   2. saldo kas dan piutang cocok dengan neraca;
 *   3. piutang per pelanggan cocok dengan saldo piutang usaha.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient, Prisma, JenisAkun, SumberData } from '@prisma/client';
import { uraiBukuBesar } from '../src/jurnal/pengurai-buku-besar.js';
import { bacaCoa, tebakLokasi } from '../src/jurnal/pembaca-coa.js';
import { uraiNeraca } from '../src/jurnal/pembaca-neraca.js';
import { uraiUmurPiutang } from '../src/jurnal/pembaca-umur-piutang.js';
import { uraiUmurHutang } from '../src/jurnal/pembaca-umur-hutang.js';
import { pilihKewajibanNeraca } from '../src/jurnal/kewajiban-neraca.js';
import { pasangAturanBawaan } from '../src/aturan-kas/aturan-bawaan.js';

const prisma = new PrismaClient();

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA = path.join(AKAR, 'DOCS', 'data');
const BERKAS_BUKU_BESAR = 'jurnal_general_ledger_2026-01-01_sd_2026-11-30.csv';
const BERKAS_NERACA = 'jurnal_balance_sheet_2026-11-30.csv';
const BERKAS_UMUR_PIUTANG = 'jurnal_aged_receivable_2026-11-30.csv';
const BERKAS_UMUR_HUTANG = 'jurnal_aged_payable_2026-11-30.csv';
const BERKAS_COA = 'jurnal_chart_of_accounts_2026-12-12.xlsx';
const TANGGAL_POTRET = new Date(Date.UTC(2026, 10, 30, 12));
const TOLERANSI = new Prisma.Decimal('5');

function rupiah(nilai: Prisma.Decimal): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(nilai.toNumber());
}

function bacaBerkas(nama: string): string {
  return readFileSync(path.join(DATA, nama), 'utf8');
}

/** Tanggal akhir bulan untuk potret saldo bank, dalam tahun buku yang sama. */
function akhirBulan(tahun: number, bulan: number): Date {
  return new Date(Date.UTC(tahun, bulan, 0, 12));
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seed:jurnal hanya untuk basis data pengembangan.');
  }

  console.log('Membaca berkas ekspor Jurnal di', DATA);
  const bukuBesar = uraiBukuBesar(bacaBerkas(BERKAS_BUKU_BESAR));
  const neraca = uraiNeraca(bacaBerkas(BERKAS_NERACA));
  const umurPiutang = uraiUmurPiutang(bacaBerkas(BERKAS_UMUR_PIUTANG));
  const umurHutang = uraiUmurHutang(bacaBerkas(BERKAS_UMUR_HUTANG));
  const { akun: akunCoa, kelompok } = await bacaCoa(path.join(DATA, BERKAS_COA));

  // ── Rekonsiliasi wajib ──────────────────────────────────────────────────────
  const kesalahan: string[] = [];

  if (!bukuBesar.totalDebit.equals(bukuBesar.totalKredit)) {
    kesalahan.push(
      `Buku besar tidak seimbang: debit ${rupiah(bukuBesar.totalDebit)} vs kredit ${rupiah(bukuBesar.totalKredit)}`,
    );
  }

  let akunDiperiksa = 0;
  for (const [kode, dariNeraca] of neraca.saldo) {
    const dariBukuBesar = bukuBesar.saldoAkhir.get(kode);
    if (!dariBukuBesar) continue;
    akunDiperiksa++;
    if (!dariBukuBesar.minus(dariNeraca).abs().lessThanOrEqualTo(TOLERANSI)) {
      kesalahan.push(
        `Saldo akun ${kode} berbeda: buku besar ${rupiah(dariBukuBesar)} vs neraca ${rupiah(dariNeraca)}`,
      );
    }
  }

  const piutangBukuBesar = bukuBesar.saldoAkhir.get('1-12100') ?? new Prisma.Decimal(0);
  if (!umurPiutang.total.minus(piutangBukuBesar).abs().lessThanOrEqualTo(TOLERANSI)) {
    kesalahan.push(
      `Umur piutang ${rupiah(umurPiutang.total)} tidak cocok dengan piutang usaha ${rupiah(piutangBukuBesar)}`,
    );
  }

  console.log('');
  console.log('Rekonsiliasi berkas Jurnal');
  console.log(`  Baris buku besar       : ${bukuBesar.jumlahBaris}`);
  console.log(`  Total debit            : Rp ${rupiah(bukuBesar.totalDebit)}`);
  console.log(`  Total kredit           : Rp ${rupiah(bukuBesar.totalKredit)}`);
  console.log(`  Akun dicocokkan neraca : ${akunDiperiksa}`);
  console.log(`  Piutang usaha          : Rp ${rupiah(piutangBukuBesar)}`);
  console.log(`  Umur piutang (6 plg)   : Rp ${rupiah(umurPiutang.total)}`);
  console.log(
    `  Umur hutang            : Rp ${rupiah(umurHutang.total)} (${umurHutang.baris.length} pemasok)`,
  );
  console.log(`  Kas awal tahun         : Rp ${rupiah(bukuBesar.kasAwalTahun)}`);
  console.log('');

  if (kesalahan.length > 0) {
    for (const k of kesalahan) console.error('  ✗', k);
    throw new Error('Rekonsiliasi gagal — data uji tidak ditulis.');
  }
  console.log('  ✓ Ketiga rekonsiliasi lolos.');

  // ── Daftar akun (ENT-05, ENT-06) ────────────────────────────────────────────
  for (const k of kelompok) {
    await prisma.kelompokAkun.upsert({
      where: { code: k.kode },
      create: {
        code: k.kode,
        name: k.nama,
        categoryNo: k.nomorKategori,
        categoryName: k.namaKategori,
        sort: k.urut,
      },
      update: { name: k.nama, categoryNo: k.nomorKategori, categoryName: k.namaKategori },
    });
  }

  const sekarang = new Date();
  for (const a of akunCoa) {
    await prisma.akun.upsert({
      where: { code: a.kode },
      create: {
        code: a.kode,
        name: a.nama,
        type: a.jenis as JenisAkun,
        groupCode: a.kodeKelompok,
        isGroup: a.kelompok,
        location: tebakLokasi(a.nama),
        syncedAt: sekarang,
      },
      update: {
        name: a.nama,
        type: a.jenis as JenisAkun,
        groupCode: a.kodeKelompok,
        syncedAt: sekarang,
      },
    });
  }

  // Akun yang muncul di buku besar namun belum ada di COA (mis. akun nonaktif).
  const kodeCoa = new Set(akunCoa.map((a) => a.kode));
  for (const a of bukuBesar.akun) {
    if (kodeCoa.has(a.kode)) continue;
    await prisma.akun.upsert({
      where: { code: a.kode },
      create: {
        code: a.kode,
        name: a.nama,
        type: (a.kode.startsWith('4') ? 'revenue' : 'opex') as JenisAkun,
        location: tebakLokasi(a.nama),
        syncedAt: sekarang,
      },
      update: {},
    });
  }

  const idAkun = new Map<string, string>();
  for (const a of await prisma.akun.findMany({ select: { id: true, code: true } })) {
    idAkun.set(a.code, a.id);
  }
  console.log(`  Akun tersimpan         : ${idAkun.size} (kelompok ${kelompok.length})`);

  // ── Aturan waktu kas bawaan (ENT-11, US-18) ─────────────────────────────────
  const aturan = await pasangAturanBawaan(prisma);
  if (aturan > 0) console.log(`  Aturan waktu kas       : ${aturan} aturan bawaan dipasang`);

  // ── Tahun anggaran (ENT-04) ─────────────────────────────────────────────────
  const tahun = await prisma.tahunAnggaran.upsert({
    where: { year: bukuBesar.tahun },
    create: {
      year: bukuBesar.tahun,
      status: 'berlaku',
      openingCash: bukuBesar.kasAwalTahun,
    },
    update: { openingCash: bukuBesar.kasAwalTahun },
  });
  // US-19: tahun anggaran selalu punya dokumen anggaran tahunan; status dokumen sama dengan
  // status tahunnya (data uji 2026 sudah berlaku).
  if ((await prisma.anggaranTahunan.count({ where: { fiscalYearId: tahun.id } })) === 0) {
    await prisma.anggaranTahunan.create({
      data: { fiscalYearId: tahun.id, version: 1, status: 'berlaku' },
    });
  }

  // ── Salinan realisasi ───────────────────────────────────────────────────────
  // Data uji selalu ditulis ulang dari awal agar hasilnya sama setiap kali dijalankan.
  await prisma.piutangTerbuka.deleteMany({ where: { source: SumberData.csv } });
  await prisma.hutangTerbuka.deleteMany({ where: { source: SumberData.csv } });
  await prisma.realisasiAkunBulan.deleteMany({ where: { source: SumberData.csv } });
  await prisma.realisasiInvoice.deleteMany({ where: { source: SumberData.csv } });
  await prisma.realisasiPenerimaan.deleteMany({ where: { source: SumberData.csv } });
  await prisma.realisasiSaldoBank.deleteMany({ where: { source: SumberData.csv } });
  await prisma.sinkronisasiRun.deleteMany({ where: { source: SumberData.csv } });

  const jalan = await prisma.sinkronisasiRun.create({
    data: {
      source: SumberData.csv,
      periodFrom: bukuBesar.periodeDari,
      periodTo: bukuBesar.periodeSampai,
      note: `Data uji dari ${BERKAS_BUKU_BESAR} (US-68).`,
    },
  });

  const realisasi = bukuBesar.realisasiBulanan.filter((r) => idAkun.has(r.kodeAkun));
  await prisma.realisasiAkunBulan.createMany({
    data: realisasi.map((r) => ({
      fiscalYearId: tahun.id,
      accountId: idAkun.get(r.kodeAkun)!,
      month: r.bulan,
      amount: r.jumlah,
      source: SumberData.csv,
      syncRunId: jalan.id,
    })),
  });

  // Nomor + tanggal invoice bersifat unik; baris kembar pada ekspor digabung.
  const invoiceUnik = new Map<string, { nomor: string; tanggal: Date; jumlah: Prisma.Decimal }>();
  for (const i of bukuBesar.invoice) {
    const kunci = `${i.nomor}|${i.tanggalTerbit.toISOString().slice(0, 10)}`;
    const ada = invoiceUnik.get(kunci);
    if (ada) ada.jumlah = ada.jumlah.plus(i.jumlah);
    else invoiceUnik.set(kunci, { nomor: i.nomor, tanggal: i.tanggalTerbit, jumlah: i.jumlah });
  }
  await prisma.realisasiInvoice.createMany({
    data: [...invoiceUnik.values()].map((i) => ({
      number: i.nomor,
      issueDate: i.tanggal,
      amount: i.jumlah,
      source: SumberData.csv,
      syncRunId: jalan.id,
    })),
  });

  await prisma.realisasiPenerimaan.createMany({
    data: bukuBesar.penerimaan.map((p) => ({
      paidDate: p.tanggalBayar,
      invoiceNumber: p.nomorInvoice,
      amount: p.jumlah,
      bankAccount: p.rekening,
      source: SumberData.csv,
      syncRunId: jalan.id,
    })),
  });

  const saldoBank = bukuBesar.saldoBankBulanan.filter((s) => idAkun.has(s.kodeAkun));
  await prisma.realisasiSaldoBank.createMany({
    data: saldoBank.map((s) => ({
      accountId: idAkun.get(s.kodeAkun)!,
      asOfDate: akhirBulan(bukuBesar.tahun, s.bulan),
      balance: s.saldo,
      source: SumberData.csv,
      syncRunId: jalan.id,
    })),
  });

  await prisma.piutangTerbuka.createMany({
    data: umurPiutang.baris.map((p) => ({
      fiscalYearId: tahun.id,
      snapshotDate: TANGGAL_POTRET,
      granularity: 'customer' as const,
      customer: p.pelanggan,
      amount: p.total,
      outstanding: p.total,
      source: SumberData.csv,
      syncRunId: jalan.id,
    })),
  });

  // ── Hutang & kewajiban terbuka (ENT-33, US-39) ──────────────────────────────
  // Dua sumber: umur hutang per pemasok, dan saldo kewajiban jangka pendek dari neraca
  // (pajak, BPJS, akrual, hutang lain; hutang usaha hanya bila umur hutang kosong).
  const kewajiban = pilihKewajibanNeraca(neraca.baris, {
    coa: akunCoa,
    umurHutangKosong: umurHutang.baris.length === 0,
  }).filter((b) => idAkun.has(b.kodeAkun));
  await prisma.hutangTerbuka.createMany({
    data: [
      ...umurHutang.baris
        .filter((h) => h.total.gt(0))
        .map((h) => ({
          fiscalYearId: tahun.id,
          snapshotDate: TANGGAL_POTRET,
          sourceKind: 'aging' as const,
          supplier: h.pemasok,
          amount: h.total,
          outstanding: h.total,
          source: SumberData.csv,
          syncRunId: jalan.id,
        })),
      ...kewajiban.map((b) => ({
        fiscalYearId: tahun.id,
        snapshotDate: TANGGAL_POTRET,
        sourceKind: 'neraca' as const,
        accountId: idAkun.get(b.kodeAkun)!,
        amount: b.saldo,
        outstanding: b.saldo,
        source: SumberData.csv,
        syncRunId: jalan.id,
      })),
    ],
  });

  const jumlah = {
    akun: idAkun.size,
    realisasiAkunBulan: realisasi.length,
    invoice: invoiceUnik.size,
    penerimaan: bukuBesar.penerimaan.length,
    saldoBank: saldoBank.length,
    piutangTerbuka: umurPiutang.baris.length,
    hutangTerbukaUmur: umurHutang.baris.length,
    hutangTerbukaNeraca: kewajiban.length,
  };

  await prisma.sinkronisasiRun.update({
    where: { id: jalan.id },
    data: { status: 'selesai', finishedAt: new Date(), counts: jumlah },
  });

  console.log('');
  console.log('Data uji tersimpan');
  console.log(
    `  Tahun anggaran         : ${tahun.year} (kas awal Rp ${rupiah(tahun.openingCash)})`,
  );
  console.log(`  Realisasi akun x bulan : ${jumlah.realisasiAkunBulan}`);
  console.log(`  Invoice                : ${jumlah.invoice}`);
  console.log(`  Penerimaan             : ${jumlah.penerimaan}`);
  console.log(`  Saldo kas/bank bulanan : ${jumlah.saldoBank}`);
  console.log(`  Piutang terbuka        : ${jumlah.piutangTerbuka} pelanggan`);
  console.log(
    `  Hutang terbuka         : ${jumlah.hutangTerbukaUmur} pemasok + ${jumlah.hutangTerbukaNeraca} akun kewajiban neraca`,
  );
  console.log('');
}

main()
  .catch((galat: unknown) => {
    console.error(galat instanceof Error ? galat.message : galat);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
