import { describe, expect, it } from 'vitest';
import { KesehatanService } from './kesehatan.service.js';

describe('KesehatanService', () => {
  const service = new KesehatanService();

  it('melaporkan status ok beserta nama layanan', () => {
    const hasil = service.periksa();
    expect(hasil.status).toBe('ok');
    expect(hasil.layanan).toBe('hibudget-api');
  });

  it('memakai cap waktu ISO (UTC)', () => {
    const hasil = service.periksa();
    expect(new Date(hasil.waktu).toISOString()).toBe(hasil.waktu);
  });
});
