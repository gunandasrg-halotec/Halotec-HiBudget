import { describe, expect, it } from 'vitest';
import {
  akunHppProyek,
  bersihkanBagianKode,
  hitungMargin,
  hitungMarginRealisasi,
  jumlahkanMarginRealisasi,
  susunKodeProyek,
} from './proyek.js';

describe('akunHppProyek (US-92)', () => {
  it('menerima akun HPP daun, menolak kelompok 5-40000 dan non-HPP', () => {
    expect(akunHppProyek({ code: '5-31100', type: 'cogs' })).toBe(true);
    expect(akunHppProyek({ code: '5-40000', type: 'cogs' })).toBe(false);
    expect(akunHppProyek({ code: '5-41000', type: 'cogs' })).toBe(false);
    expect(akunHppProyek({ code: '6-61000', type: 'opex' })).toBe(false);
    expect(akunHppProyek({ code: '5-30000', type: 'cogs', isGroup: true })).toBe(false);
  });
});

describe('hitungMargin (US-95, RUL-36)', () => {
  it('menghitung margin rupiah dan persen', () => {
    expect(hitungMargin('1000000.00', '700000.00')).toEqual({
      margin: '300000.00',
      persen: 0.3,
      hppBelumDiisi: false,
    });
  });
  it('pembagi nol memberi persen null', () => {
    expect(hitungMargin('0.00', '0.00')).toEqual({
      margin: '0.00',
      persen: null,
      hppBelumDiisi: true,
    });
  });
  it('HPP belum diisi bukan margin 100% palsu', () => {
    const m = hitungMargin('500.00', '0.00');
    expect(m.hppBelumDiisi).toBe(true);
    expect(m.persen).toBe(1);
  });
  it('margin negatif', () => {
    const m = hitungMargin('100.00', '150.50');
    expect(m.margin).toBe('-50.50');
    expect(m.persen).toBeCloseTo(-0.505, 3);
  });
});

describe('susunKodeProyek (US-97, K-59)', () => {
  it('menyusun #Client_Jenis_Nama_Tahun', () => {
    expect(
      susunKodeProyek({ client: 'JICT', jenis: 'Maintenance', nama: 'JAGS', tahun: 2027 }),
    ).toBe('#JICT_Maintenance_JAGS_2027');
  });
  it('nama klien lebih dari satu kata dan bertanda baca digabung tanpa spasi', () => {
    expect(
      susunKodeProyek({
        client: 'PT. Semen Padang',
        jenis: 'Autogate',
        nama: 'Terminal 3',
        tahun: '2027',
      }),
    ).toBe('#PTSemenPadang_Autogate_Terminal3_2027');
  });
  it('nama proyek berawalan jenis proyek tidak mengulang jenis; keterangan kurung dibuang', () => {
    expect(
      susunKodeProyek({
        client: 'JICT',
        jenis: 'Autogate',
        nama: 'Autogate Terminal 3 (fase 2)',
        tahun: 2027,
      }),
    ).toBe('#JICT_Autogate_Terminal3_2027');
    expect(susunKodeProyek({ client: 'X', jenis: 'BPA', nama: 'BPA_Gudang B', tahun: 2027 })).toBe(
      '#X_BPA_GudangB_2027',
    );
  });
  it('bagian kosong dilewati dan satu-satunya pemisah adalah garis bawah', () => {
    expect(susunKodeProyek({ client: '', jenis: 'M2M', nama: 'Pilot.1/2', tahun: 2027 })).toBe(
      '#M2M_Pilot12_2027',
    );
    expect(bersihkanBagianKode('a.b/c-d e_f')).toBe('abcdef');
  });
});

describe('margin realisasi (US-99, RUL-38)', () => {
  it('tanpa transaksi bertag: tidak ada margin', () => {
    const m = hitungMarginRealisasi({
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
    });
    expect(m.margin).toBeNull();
    expect(m.persen).toBeNull();
  });
  it('invoice tanpa biaya: margin penuh 100% (nyata, ada invoice)', () => {
    const m = hitungMarginRealisasi({
      adaTransaksi: true,
      invoiceTanpaPpn: '1000.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
    });
    expect(m.margin).toBe('1000.00');
    expect(m.persen).toBe(1);
  });
  it('biaya melebihi invoice: margin negatif', () => {
    const m = hitungMarginRealisasi({
      adaTransaksi: true,
      invoiceTanpaPpn: '1000.00',
      hppRealisasi: '900.00',
      biaya: '1250.00',
    });
    expect(m.margin).toBe('-250.00');
    expect(m.persen).toBe(-0.25);
  });
  it('biaya tanpa invoice: persen "—" (pembagi nol), bukan angka palsu', () => {
    const m = hitungMarginRealisasi({
      adaTransaksi: true,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '300.00',
      biaya: '300.00',
    });
    expect(m.margin).toBe('-300.00');
    expect(m.persen).toBeNull();
  });
  it('jumlahkan kategori', () => {
    const a = hitungMarginRealisasi({
      adaTransaksi: true,
      invoiceTanpaPpn: '100.00',
      hppRealisasi: '10.00',
      biaya: '40.00',
    });
    const b = hitungMarginRealisasi({
      adaTransaksi: false,
      invoiceTanpaPpn: '0.00',
      hppRealisasi: '0.00',
      biaya: '0.00',
    });
    const j = jumlahkanMarginRealisasi([a, b]);
    expect(j.margin).toBe('60.00');
    expect(j.persen).toBe(0.6);
  });
});
