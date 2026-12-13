/**
 * Uji lonceng notifikasi dalam aplikasi di atas PostgreSQL sungguhan (US-62, FR-28, ENT-34,
 * API-37, SRS-T02): `beritahu` menulis satu baris `inapp` per penerima di samping baris
 * surel; `GET /notifications` hanya memuat milik sendiri beserta jumlah belum dibaca;
 * `POST /notifications/:id/read` idempoten dan menjawab 404 untuk milik orang lain.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';
import { PEMBERITAHU_STATUS, type PemberitahuStatus } from '../src/notifikasi/pemberitahu.js';
import { SALURAN_NOTIFIKASI, type SaluranNotifikasi } from '../src/notifikasi/saluran.js';

interface Butir {
  id: string;
  peristiwa: string;
  perihal: string;
  tautan: string;
  docId: string;
  dibuat: string;
  dibaca: string | null;
}
interface Daftar {
  belumDibaca: number;
  butir: Butir[];
}

let l: Lingkungan;
let pemberitahu: PemberitahuStatus;
let amf: { id: string; kuki: string[] };
let gaf: { id: string; kuki: string[] };
let dir: { id: string; kuki: string[] };
const docA = randomUUID();
const docB = randomUUID();

beforeAll(async () => {
  l = await siapkanLingkungan();
  pemberitahu = l.app.get<PemberitahuStatus>(PEMBERITAHU_STATUS);
  amf = await masukSebagai(l, 'amf');
  gaf = await masukSebagai(l, 'gaf');
  dir = await masukSebagai(l, 'dir');

  // AMF mengajukan → GAF dan Direktur diberi tahu; lalu GAF menolak → AMF diberi tahu.
  await pemberitahu.beritahu({
    peristiwa: 'diajukan',
    docType: 'annual',
    docId: docA,
    sebutan: 'Anggaran Tahunan 2027 versi 1',
    tautan: 'setuju',
    kepada: [gaf.id, dir.id],
    oleh: amf.id,
  });
  await pemberitahu.beritahu({
    peristiwa: 'ditolak',
    docType: 'annual',
    docId: docB,
    sebutan: 'Anggaran Tahunan 2027 versi 1',
    tautan: '#/tahunan',
    kepada: [amf.id],
    oleh: gaf.id,
    keterangan: 'Biaya gaji terlalu tinggi',
  });
}, 180_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('Lonceng notifikasi (US-62, API-37)', () => {
  it('beritahu menulis baris inapp terkirim di samping baris surel', async () => {
    const baris = await l.prisma.notifikasi.findMany({
      where: { docId: docA },
      orderBy: [{ channel: 'asc' }],
    });
    const inapp = baris.filter((b) => b.channel === 'inapp');
    const surel = baris.filter((b) => b.channel === 'email');
    expect(inapp.map((b) => b.penggunaId).sort()).toEqual([gaf.id, dir.id].sort());
    expect(surel).toHaveLength(2);
    for (const b of inapp) {
      expect(b).toMatchObject({
        status: 'terkirim',
        event: 'diajukan',
        subject: 'Anggaran Tahunan 2027 versi 1 diajukan — menunggu persetujuan Anda',
        link: 'setuju',
        readAt: null,
        createdBy: amf.id,
      });
      expect(b.sentAt).toBeInstanceOf(Date);
    }
  });

  it('baris lonceng tetap ditulis walau surel gagal (jalur cadangan)', async () => {
    const saluran = l.app.get<SaluranNotifikasi>(SALURAN_NOTIFIKASI);
    const kirim = vi.spyOn(saluran, 'kirim').mockRejectedValue(new Error('SMTP mati'));
    const docId = randomUUID();
    try {
      await pemberitahu.beritahu({
        peristiwa: 'pengingat',
        docType: 'annual',
        docId,
        sebutan: 'Anggaran Tahunan 2027 versi 1',
        tautan: 'setuju',
        kepada: [dir.id],
        oleh: null,
      });
    } finally {
      kirim.mockRestore();
    }
    const baris = await l.prisma.notifikasi.findMany({ where: { docId } });
    expect(baris.find((b) => b.channel === 'email')?.status).toBe('gagal');
    expect(baris.find((b) => b.channel === 'inapp')?.status).toBe('terkirim');
    await l.prisma.notifikasi.deleteMany({ where: { docId } });
  });

  it('GET /notifications hanya memuat lonceng milik sendiri dan jumlah belum dibaca', async () => {
    const r = await minta(l, amf.kuki).get('notifications');
    expect(r.status).toBe(200);
    const d = r.body as Daftar;
    expect(d.belumDibaca).toBe(1);
    expect(d.butir).toHaveLength(1);
    expect(d.butir[0]).toMatchObject({
      peristiwa: 'ditolak',
      perihal: 'Anggaran Tahunan 2027 versi 1 ditolak',
      tautan: 'tahunan',
      docId: docB,
      dibaca: null,
    });

    const g = (await minta(l, gaf.kuki).get('notifications')).body as Daftar;
    expect(g.belumDibaca).toBe(1);
    expect(g.butir.map((b) => b.docId)).toEqual([docA]);
  });

  it('urutan terbaru lebih dulu dan limit dihormati', async () => {
    await pemberitahu.beritahu({
      peristiwa: 'disetujui',
      docType: 'annual',
      docId: randomUUID(),
      sebutan: 'Anggaran Tahunan 2027 versi 2',
      tautan: 'tahunan',
      kepada: [gaf.id],
      oleh: dir.id,
    });
    const g = (await minta(l, gaf.kuki).get('notifications')).body as Daftar;
    expect(g.belumDibaca).toBe(2);
    expect(g.butir.map((b) => b.peristiwa)).toEqual(['disetujui', 'diajukan']);

    const satu = (await minta(l, gaf.kuki).get('notifications?limit=1')).body as Daftar;
    expect(satu.butir).toHaveLength(1);
    expect(satu.belumDibaca).toBe(2);

    expect((await minta(l, gaf.kuki).get('notifications?limit=0')).status).toBe(400);
  });

  it('POST /notifications/:id/read menandai dibaca secara idempoten', async () => {
    const [butir] = ((await minta(l, amf.kuki).get('notifications')).body as Daftar).butir;
    const r1 = await minta(l, amf.kuki).post(`notifications/${butir!.id}/read`);
    expect(r1.status).toBe(200);
    expect((r1.body as Butir).dibaca).not.toBeNull();

    const r2 = await minta(l, amf.kuki).post(`notifications/${butir!.id}/read`);
    expect(r2.status).toBe(200);
    expect((r2.body as Butir).dibaca).toBe((r1.body as Butir).dibaca);

    const d = (await minta(l, amf.kuki).get('notifications')).body as Daftar;
    expect(d.belumDibaca).toBe(0);
    expect(d.butir[0]?.dibaca).toBe((r1.body as Butir).dibaca);
  });

  it('notifikasi milik orang lain atau tak dikenal dijawab 404 tanpa diubah', async () => {
    const [milikGaf] = ((await minta(l, gaf.kuki).get('notifications')).body as Daftar).butir;
    const r = await minta(l, amf.kuki).post(`notifications/${milikGaf!.id}/read`);
    expect(r.status).toBe(404);
    expect(r.body).toMatchObject({ kode: 'ERR-04' });
    const masih = await l.prisma.notifikasi.findUniqueOrThrow({ where: { id: milikGaf!.id } });
    expect(masih.readAt).toBeNull();

    expect((await minta(l, amf.kuki).post(`notifications/${randomUUID()}/read`)).status).toBe(404);
    expect((await minta(l, amf.kuki).post('notifications/bukan-uuid/read')).status).toBe(400);
  });

  it('baris surel tidak dapat ditandai lewat lonceng', async () => {
    const surel = await l.prisma.notifikasi.findFirstOrThrow({
      where: { penggunaId: gaf.id, channel: 'email' },
    });
    expect((await minta(l, gaf.kuki).post(`notifications/${surel.id}/read`)).status).toBe(404);
  });

  it('POST /notifications/read-all menandai seluruh lonceng milik sendiri saja', async () => {
    const r = await minta(l, gaf.kuki).post('notifications/read-all');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ditandai: 2 });
    expect(((await minta(l, gaf.kuki).get('notifications')).body as Daftar).belumDibaca).toBe(0);
    expect(((await minta(l, dir.kuki).get('notifications')).body as Daftar).belumDibaca).toBe(1);
  });

  it('tanpa sesi dijawab 401', async () => {
    const r = await minta(l, []).get('notifications');
    expect(r.status).toBe(401);
  });
});
