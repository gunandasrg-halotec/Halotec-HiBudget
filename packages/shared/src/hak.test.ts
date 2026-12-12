// Uji kebijakan hak akses (US-10, SRS §6.2, SRS-S05, SRS-S08).
import { describe, expect, it } from 'vitest';
import {
  KEMAMPUAN,
  PERAN_BERKEMAMPUAN,
  TANPA_PINTASAN_SUPER,
  bolehKemampuan,
  bolehSuntingAkun,
  bolehSuntingPadaKeadaan,
  peranAktor,
} from './hak.js';
import { KODE_PERAN } from './peran.js';

describe('matriks hak akses (SRS §6.2)', () => {
  it('setiap kemampuan punya baris, dan setiap baris hanya berisi peran yang dikenal', () => {
    for (const kemampuan of KEMAMPUAN) {
      const peran = PERAN_BERKEMAMPUAN[kemampuan];
      expect(peran, kemampuan).toBeDefined();
      for (const p of peran) expect(KODE_PERAN).toContain(p);
    }
  });

  it('seluruh peran boleh melihat anggaran dan laporan', () => {
    for (const peran of KODE_PERAN) {
      expect(bolehKemampuan([peran], false, 'lihat_anggaran'), peran).toBe(true);
    }
  });

  it('hanya Asisten Manajer Finance dan Staff Finance yang mengisi anggaran tahunan', () => {
    expect(bolehKemampuan(['amf'], false, 'isi_anggaran_tahunan')).toBe(true);
    expect(bolehKemampuan(['staff_mdn'], false, 'isi_anggaran_tahunan')).toBe(true);
    expect(bolehKemampuan(['staff_jkt'], false, 'isi_anggaran_tahunan')).toBe(true);
    expect(bolehKemampuan(['ama'], false, 'isi_anggaran_tahunan')).toBe(false);
    expect(bolehKemampuan(['gaf'], false, 'isi_anggaran_tahunan')).toBe(false);
    expect(bolehKemampuan(['admin'], false, 'isi_anggaran_tahunan')).toBe(false);
  });

  it('hanya Direktur dan Admin yang mengelola pengguna', () => {
    expect(bolehKemampuan(['admin'], false, 'kelola_pengguna')).toBe(true);
    expect(bolehKemampuan(['dir'], true, 'kelola_pengguna')).toBe(true);
    expect(bolehKemampuan(['amf'], false, 'kelola_pengguna')).toBe(false);
    expect(bolehKemampuan(['staff_mdn'], false, 'kelola_pengguna')).toBe(false);
  });

  it('hanya Direktur yang membuka kembali dokumen yang ditutup', () => {
    expect(bolehKemampuan(['dir'], true, 'buka_kembali_dokumen')).toBe(true);
    expect(bolehKemampuan(['gaf'], false, 'buka_kembali_dokumen')).toBe(false);
  });

  it('menggabungkan hak bila pengguna memegang lebih dari satu peran (ENT-03)', () => {
    expect(bolehKemampuan(['ama', 'admin'], false, 'kelola_pengguna')).toBe(true);
    expect(bolehKemampuan(['ama', 'admin'], false, 'isi_anggaran_tahunan')).toBe(false);
  });
});

describe('Super User (K-31, SRS-S08)', () => {
  it('melewati pemeriksaan peran pada kemampuan yang tidak dikecualikan', () => {
    const terbuka = KEMAMPUAN.filter((k) => !TANPA_PINTASAN_SUPER.includes(k));
    for (const kemampuan of terbuka) {
      expect(bolehKemampuan(['dir'], true, kemampuan), kemampuan).toBe(true);
    }
  });

  it('tetap tidak dapat memutuskan tahap yang menjadi kewenangan GAF Manajer', () => {
    expect(bolehKemampuan(['dir'], true, 'setujui_tahunan_tahap1')).toBe(false);
    expect(bolehKemampuan(['gaf'], false, 'setujui_tahunan_tahap1')).toBe(true);
  });

  it('tetap memutuskan tahap miliknya sendiri', () => {
    expect(bolehKemampuan(['dir'], true, 'setujui_tahunan_tahap2')).toBe(true);
  });

  it('mengenali Super User dari kode perannya walau penanda tidak dikirim', () => {
    expect(bolehKemampuan(['dir'], false, 'picu_sinkronisasi')).toBe(true);
  });

  it('penanda super tidak menolong peran lain memutuskan tahap GAF', () => {
    expect(bolehKemampuan(['admin'], true, 'setujui_tahunan_tahap1')).toBe(false);
  });
});

describe('cakupan × lokasi akun (SRS-S05, K-30)', () => {
  it('cakupan Semua unit menyentuh seluruh akun, termasuk akun bersama', () => {
    expect(bolehSuntingAkun('all', 'medan')).toBe(true);
    expect(bolehSuntingAkun('all', 'jakarta')).toBe(true);
    expect(bolehSuntingAkun('all', 'bersama')).toBe(true);
  });

  it('cakupan Medan tidak menyentuh akun Jakarta', () => {
    expect(bolehSuntingAkun('medan', 'jakarta')).toBe(false);
  });

  it('cakupan Medan tidak menyentuh akun bersama', () => {
    expect(bolehSuntingAkun('medan', 'bersama')).toBe(false);
  });

  it('cakupan kantor menyentuh akun berlokasi sama', () => {
    expect(bolehSuntingAkun('medan', 'medan')).toBe(true);
    expect(bolehSuntingAkun('jakarta', 'jakarta')).toBe(true);
  });

  it('cakupan Jakarta tidak menyentuh akun Medan maupun bersama', () => {
    expect(bolehSuntingAkun('jakarta', 'medan')).toBe(false);
    expect(bolehSuntingAkun('jakarta', 'bersama')).toBe(false);
  });
});

describe('keadaan dokumen (SRS-S06, K-24)', () => {
  it('dokumen draf dan berlaku dapat disunting', () => {
    expect(bolehSuntingPadaKeadaan('draf')).toBe(true);
    expect(bolehSuntingPadaKeadaan('berlaku')).toBe(true);
    expect(bolehSuntingPadaKeadaan('penyusunan')).toBe(true);
  });

  it('dokumen diajukan, disetujui, dan ditutup tidak dapat disunting', () => {
    expect(bolehSuntingPadaKeadaan('diajukan')).toBe(false);
    expect(bolehSuntingPadaKeadaan('disetujui')).toBe(false);
    expect(bolehSuntingPadaKeadaan('ditutup')).toBe(false);
  });

  it('daftar keadaan yang diizinkan dapat ditentukan per titik akhir', () => {
    expect(bolehSuntingPadaKeadaan('ditutup', ['ditutup'])).toBe(true);
    expect(bolehSuntingPadaKeadaan('berlaku', ['ditutup'])).toBe(false);
  });
});

describe('peran pelaku di log audit (SRS-S08)', () => {
  it('peran Super User selalu menang atas peran lain yang dipegang', () => {
    expect(peranAktor(['admin', 'dir'], true)).toBe('dir');
    expect(peranAktor(['dir'], true)).toBe('dir');
  });

  it('tanpa penanda super, diambil peran paling senior menurut urutan KODE_PERAN', () => {
    expect(peranAktor(['admin', 'gaf'], false)).toBe('gaf');
    expect(peranAktor(['staff_jkt', 'ama'], false)).toBe('ama');
    expect(peranAktor(['admin'], false)).toBe('admin');
  });

  it('pengguna tanpa peran dicatat tanpa peran, bukan ditebak sebagai Admin', () => {
    expect(peranAktor([], false)).toBeNull();
    expect(peranAktor([], true)).toBeNull();
  });

  it('urutannya tidak bergantung pada urutan daftar yang diberikan', () => {
    expect(peranAktor(['gaf', 'admin'], false)).toBe(peranAktor(['admin', 'gaf'], false));
  });
});
