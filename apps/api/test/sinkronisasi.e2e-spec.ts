/**
 * US-48 — sinkronisasi Jurnal: sync_run, API-32/API-33, kegagalan tidak merusak data,
 * dan pekerjaan pg-boss (SRS-I03, SRS-I04, SRS-I05, FR-36, FR-37).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JURNAL_GATEWAY } from '../src/jurnal/gateway/antarmuka.js';
import type { JurnalGatewayTiruan } from '../src/jurnal/gateway/tiruan.js';
import { PenjadwalSinkron, ANTREAN_SINKRON } from '../src/sinkronisasi/penjadwal.js';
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
let gateway: JurnalGatewayTiruan;

beforeAll(async () => {
  l = await siapkanLingkungan();
  gateway = l.app.get<JurnalGatewayTiruan>(JURNAL_GATEWAY);
  await l.prisma.akun.createMany({
    data: [
      { code: '4-10000', name: 'Autogate System Sales', type: 'revenue' },
      { code: '4-20000', name: 'BPA Sales', type: 'revenue' },
      { code: '4-30000', name: 'Maintenance Sales', type: 'revenue' },
      { code: '5-10000', name: 'Purchasing', type: 'cogs' },
      { code: '6-56000', name: 'Office Rent Expense (MDN)', type: 'opex' },
      { code: '6-66000', name: 'Office Rent Expense (JKT)', type: 'opex' },
      { code: '1-11200', name: 'Bank Mandiri - Rupiah Account', type: 'asset' },
      { code: '1-11400', name: 'Bank BNI - Rupiah Account', type: 'asset' },
    ],
  });
  // Tahun berlaku pada tahun berjalan nyata tidak ada pada data tiruan 2027 → isi 2027 dan
  // gunakan tanggal sistem apa adanya: tahun 2027 belum dimulai maka tidak ditarik.
  await l.prisma.tahunAnggaran.create({ data: { year: 2027, status: 'berlaku' } });
  gaf = await masukSebagai(l, 'gaf');
  amf = await masukSebagai(l, 'amf');
  ama = await masukSebagai(l, 'ama');
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-48 sinkronisasi', () => {
  it('status awal: belum ada sinkron, MCP tiruan tersedia, hak GAF/AMF/Admin saja', async () => {
    const res = await minta(l, gaf.kuki).get('sync/status');
    expect(res.status).toBe(200);
    expect(res.body.tersedia).toBe(true);
    expect(res.body.jadwal).toBe('Harian 06:00 WIB');
    expect(res.body.riwayat).toEqual([]);
    expect(res.body.terakhirBerhasil).toBeNull();
    expect((await minta(l, ama.kuki).get('sync/status')).status).toBe(403);
    expect((await minta(l, ama.kuki).post('sync/run')).status).toBe(403);
  });

  it('pemicu manual mencatat run selesai beserta audit dan pemicunya', async () => {
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.status).toBe(202);
    expect(res.body.status).toBe('selesai');
    expect(res.body.pemicu).toBe('manual');
    expect(res.body.oleh).toBeTruthy();
    const st = await minta(l, gaf.kuki).get('sync/status');
    expect(st.body.riwayat).toHaveLength(1);
    expect(st.body.terakhirBerhasil).toBeTruthy();
    expect(st.body.sumber).toBe('mcp');
    const audit = await l.prisma.logAudit.findMany({ where: { entityId: res.body.id } });
    expect(audit.map((a) => a.action).sort()).toEqual(['sinkron.dipicu', 'sinkron.selesai']);
  });

  it('MCP mati: run gagal dengan penjelasan, data lama tetap, aplikasi tetap berjalan (SRS-I05)', async () => {
    const sebelum = await l.prisma.akun.count();
    gateway.setTersedia(false);
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.status).toBe(202);
    expect(res.body.status).toBe('gagal');
    expect(res.body.galat).toMatch(/tidak tersedia/i);
    const st = await minta(l, amf.kuki).get('sync/status');
    expect(st.body.tersedia).toBe(false);
    expect(st.body.pesanTakTersedia).toMatch(/tidak tersedia/i);
    expect(st.body.sumber).toBe('mcp'); // data sinkron lama masih dipakai
    expect(st.body.riwayat[0].status).toBe('gagal');
    expect(await l.prisma.akun.count()).toBe(sebelum);
    gateway.setTersedia(true);
  });

  it('galat di tengah jalan menandai gagal tanpa melempar', async () => {
    gateway.gagalPada = 'umurHutang';
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.body.status).toBe('gagal');
    gateway.gagalPada = null;
  });

  it('menolak sinkron kedua saat masih ada yang berjalan (409 ERR-03)', async () => {
    const macet = await l.prisma.sinkronisasiRun.create({ data: { source: 'mcp' } });
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.status).toBe(409);
    expect(res.body.kode).toBe('ERR-03');
    await l.prisma.sinkronisasiRun.update({
      where: { id: macet.id },
      data: { status: 'gagal', finishedAt: new Date() },
    });
  });

  it('run yang macet lebih dari 15 menit ditandai gagal dan tidak memblokir', async () => {
    const macet = await l.prisma.sinkronisasiRun.create({
      data: { source: 'mcp', startedAt: new Date(Date.now() - 30 * 60_000) },
    });
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.status).toBe(202);
    const lama = await l.prisma.sinkronisasiRun.findUniqueOrThrow({ where: { id: macet.id } });
    expect(lama.status).toBe('gagal');
  });
});

describe('US-48 pekerjaan pg-boss', () => {
  it('menjadwalkan harian 06:00 WIB dan menjalankan pekerjaan manual dari antrean', async () => {
    const penjadwal = l.app.get(PenjadwalSinkron);
    expect(penjadwal.aktif).toBe(false); // nonaktif di uji; pemicu manual berjalan langsung
    await penjadwal.mulai(l.wadah.getConnectionUri());
    expect(penjadwal.aktif).toBe(true);

    const jadwal = await l.prisma.$queryRawUnsafe<
      { name: string; cron: string; timezone: string }[]
    >('select name, cron, timezone from pgboss.schedule');
    expect(jadwal).toEqual([
      { name: ANTREAN_SINKRON, cron: '0 6 * * *', timezone: 'Asia/Jakarta' },
    ]);

    // Pemicu manual dengan antrean aktif: dijawab 202 berstatus berjalan, lalu selesai oleh pekerja.
    const res = await minta(l, amf.kuki).post('sync/run');
    expect(res.status).toBe(202);
    expect(res.body.status).toBe('berjalan');
    let status = 'berjalan';
    for (let i = 0; i < 40 && status === 'berjalan'; i++) {
      await new Promise((r) => setTimeout(r, 500));
      status = (await l.prisma.sinkronisasiRun.findUniqueOrThrow({ where: { id: res.body.id } }))
        .status;
    }
    expect(status).toBe('selesai');
    await penjadwal.onApplicationShutdown();
  }, 60_000);
});
