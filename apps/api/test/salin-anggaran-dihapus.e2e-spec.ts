/** US-83 — API-16 `copy-from` dihapus: rute lama menjawab 404. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  masukSebagai,
  minta,
  siapkanLingkungan,
  tutupLingkungan,
  type Lingkungan,
} from './bantu-e2e.js';

let l: Lingkungan;

beforeAll(async () => {
  l = await siapkanLingkungan();
}, 300_000);

afterAll(async () => {
  await tutupLingkungan(l);
});

describe('US-83 salin dari tahun lalu dihapus', () => {
  it('POST /annual/:year/copy-from menjawab 404', async () => {
    const amf = await masukSebagai(l, 'amf');
    const res = await minta(l, amf.kuki).post('annual/2027/copy-from', {
      sumber: 'anggaran',
      timpa: true,
    });
    expect(res.status).toBe(404);
  });
});
