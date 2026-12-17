/**
 * US-65 — validasi dan pratinjau impor buku besar (FR-36a langkah 4, SRS-I08).
 *
 * Fungsi murni: keseimbangan debit–kredit, periode, akun tidak dikenal, baris ganda, dan
 * gerbang realisasi (RUL-25). Galat memblokir penerapan; peringatan hanya diberitahukan.
 */
import type { GerbangRealisasi } from '@hibudget/shared';
import { agregasiBukuBesar, type GalatBaris } from '../jurnal/pengurai-buku-besar.js';
import { NOL, type BarisBukuBesar } from '../jurnal/tipe.js';

export interface PeriodeImpor {
  tahun: number;
  dariBulan: number;
  sampaiBulan: number;
}

export interface Temuan {
  tingkat: 'galat' | 'peringatan';
  kode: string;
  pesan: string;
}

export interface ContohBaris {
  baris: string;
  detail: string;
}

export interface HasilValidasi {
  jumlahBaris: number;
  jumlahSaldoAwal: number;
  totalDebit: string;
  totalKredit: string;
  selisih: string;
  /** Periode terdeteksi dari tanggal transaksi (tanpa baris Saldo Awal). */
  terdeteksi: (PeriodeImpor & { tanggalPertama: string; tanggalTerakhir: string }) | null;
  /** Periode yang dipakai (pilihan pengguna, atau terdeteksi). */
  periode: PeriodeImpor | null;
  akunTakDikenal: { jumlah: number; contoh: { kode: string; nama: string }[] };
  barisGanda: { jumlah: number; contoh: ContohBaris[] };
  transaksiTakSeimbang: { jumlah: number; contoh: ContohBaris[] };
  galatBaris: { jumlah: number; contoh: GalatBaris[] };
  /** Bulan yang akan ditimpa (akrual) dan yang kasnya ikut ditimpa (BR-22). */
  bulanAkrual: number[];
  bulanKas: number[];
  /** Isi yang akan ditulis, dihitung dari berkas. */
  ringkasan: {
    labaRugi: number;
    invoice: number;
    penerimaan: number;
    saldoBank: number;
    akunBerlabaRugi: number;
  };
  temuan: Temuan[];
  bisaDiterapkan: boolean;
}

export interface MasukanValidasi {
  baris: BarisBukuBesar[];
  galatUrai: GalatBaris[];
  dilewati: number;
  periode: PeriodeImpor | null;
  akunDikenal: ReadonlySet<string>;
  /** Gerbang tahun periode; `null` bila periode belum dapat ditentukan. */
  gerbang: GerbangRealisasi | null;
  /** Bulan berjalan (1..12) bagi tahun periode; 12 untuk tahun lampau, 0 bila belum dimulai. */
  bulanBerjalan: number;
  adaKolomTransaksi: boolean;
  adaKolomSaldo: boolean;
}

const MAKS_CONTOH = 10;
const awalan = (b: BarisBukuBesar) => b.transaksi !== 'Saldo Awal';
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Periode dari tanggal transaksi nyata; `null` bila tidak ada atau melintasi lebih dari satu tahun. */
export function deteksiPeriode(
  baris: BarisBukuBesar[],
): (PeriodeImpor & { tanggalPertama: Date; tanggalTerakhir: Date }) | 'lintas_tahun' | null {
  const nyata = baris.filter(awalan);
  if (nyata.length === 0) return null;
  let a = nyata[0]!.tanggal;
  let z = nyata[0]!.tanggal;
  for (const b of nyata) {
    if (b.tanggal < a) a = b.tanggal;
    if (b.tanggal > z) z = b.tanggal;
  }
  if (a.getUTCFullYear() !== z.getUTCFullYear()) return 'lintas_tahun';
  return {
    tahun: a.getUTCFullYear(),
    dariBulan: a.getUTCMonth() + 1,
    sampaiBulan: z.getUTCMonth() + 1,
    tanggalPertama: a,
    tanggalTerakhir: z,
  };
}

export function validasiBukuBesar(m: MasukanValidasi): HasilValidasi {
  const temuan: Temuan[] = [];
  const galat = (kode: string, pesan: string) => temuan.push({ tingkat: 'galat', kode, pesan });
  const peringatan = (kode: string, pesan: string) =>
    temuan.push({ tingkat: 'peringatan', kode, pesan });

  const nyata = m.baris.filter(awalan);
  const saldoAwal = m.baris.length - nyata.length;

  // ── Keterbacaan ────────────────────────────────────────────────────────────
  if (m.galatUrai.length > 0) {
    galat(
      'baris_tak_terbaca',
      `${m.galatUrai.length} baris tidak terbaca (tanggal atau angka tidak sesuai format yang dipetakan).`,
    );
  }
  if (m.baris.length === 0) {
    galat('berkas_kosong', 'Tidak ada baris buku besar yang terbaca; periksa pemetaan kolom.');
  }
  if (m.dilewati > 0 && m.baris.length > 0) {
    peringatan(
      'baris_dilewati',
      `${m.dilewati} baris dilewati karena kolom akunnya tidak berisi kode akun (mis. baris ringkasan).`,
    );
  }
  if (!m.adaKolomTransaksi) {
    peringatan(
      'tanpa_jenis_transaksi',
      'Kolom jenis transaksi tidak dipetakan: invoice, penerimaan pembayaran, dan baris Saldo Awal tidak dapat dikenali.',
    );
  }
  if (!m.adaKolomSaldo || (saldoAwal === 0 && m.baris.length > 0)) {
    peringatan(
      'tanpa_saldo',
      'Saldo awal tidak tersedia pada berkas: saldo bank tidak dihitung dan tidak diganti.',
    );
  }

  // ── Keseimbangan debit–kredit ──────────────────────────────────────────────
  let totalDebit = NOL;
  let totalKredit = NOL;
  for (const b of nyata) {
    totalDebit = totalDebit.plus(b.debit);
    totalKredit = totalKredit.plus(b.kredit);
  }
  const selisih = totalDebit.minus(totalKredit);
  if (!selisih.isZero() && nyata.length > 0) {
    galat(
      'tidak_seimbang',
      `Total debit tidak sama dengan total kredit (selisih ${selisih.toFixed(2)}); berkas tidak lengkap atau rusak.`,
    );
  }

  // Keseimbangan per transaksi (jenis + nomor) — hanya bila nomor dipetakan dan terisi.
  const perTransaksi = new Map<string, { selisih: typeof NOL; contoh: BarisBukuBesar }>();
  for (const b of nyata) {
    if (b.nomor === '') continue;
    const kunci = `${b.transaksi}|${b.nomor}`;
    const ada = perTransaksi.get(kunci);
    const delta = b.debit.minus(b.kredit);
    if (ada) ada.selisih = ada.selisih.plus(delta);
    else perTransaksi.set(kunci, { selisih: delta, contoh: b });
  }
  const takSeimbang = [...perTransaksi.entries()].filter(([, v]) => !v.selisih.isZero());
  if (takSeimbang.length > 0 && selisih.isZero()) {
    peringatan(
      'transaksi_tak_seimbang',
      `${takSeimbang.length} transaksi tidak seimbang menurut nomornya, walau total berkas seimbang.`,
    );
  }

  // ── Baris ganda: tanggal, jenis, nomor, akun, keterangan, nilai ────────────────
  const hitungGanda = new Map<string, { n: number; b: BarisBukuBesar }>();
  for (const b of nyata) {
    const kunci = [
      iso(b.tanggal),
      b.transaksi,
      b.nomor,
      b.kodeAkun,
      b.keterangan,
      b.debit.toFixed(2),
      b.kredit.toFixed(2),
    ].join('|');
    const ada = hitungGanda.get(kunci);
    if (ada) ada.n++;
    else hitungGanda.set(kunci, { n: 1, b });
  }
  const ganda = [...hitungGanda.values()].filter((x) => x.n > 1);
  const jumlahGanda = ganda.reduce((s, x) => s + x.n - 1, 0);
  if (jumlahGanda > 0) {
    peringatan(
      'baris_ganda',
      `${jumlahGanda} baris identik (tanggal, jenis, nomor, akun, keterangan, nilai) ditemukan. Baris tetap dihitung karena transaksi sah dapat berulang; periksa bila berkas digabung dari dua ekspor.`,
    );
  }

  // ── Akun tidak dikenal ─────────────────────────────────────────────────────
  const takDikenal = new Map<string, string>();
  for (const b of m.baris) {
    if (!m.akunDikenal.has(b.kodeAkun)) takDikenal.set(b.kodeAkun, b.namaAkun);
  }
  if (takDikenal.size > 0) {
    peringatan(
      'akun_tak_dikenal',
      `${takDikenal.size} akun belum ada di daftar akun HiBudget; akan ditambahkan saat impor diterapkan.`,
    );
  }

  // ── Periode ────────────────────────────────────────────────────────────────
  const hasilDeteksi = deteksiPeriode(m.baris);
  let terdeteksi: HasilValidasi['terdeteksi'] = null;
  if (hasilDeteksi === 'lintas_tahun') {
    galat(
      'lintas_tahun',
      'Berkas memuat transaksi lebih dari satu tahun; ekspor satu tahun anggaran per berkas.',
    );
  } else if (hasilDeteksi) {
    terdeteksi = {
      tahun: hasilDeteksi.tahun,
      dariBulan: hasilDeteksi.dariBulan,
      sampaiBulan: hasilDeteksi.sampaiBulan,
      tanggalPertama: iso(hasilDeteksi.tanggalPertama),
      tanggalTerakhir: iso(hasilDeteksi.tanggalTerakhir),
    };
  }
  const periode = m.periode ?? (terdeteksi ? { ...terdeteksi } : null);
  const periodeBersih: PeriodeImpor | null = periode
    ? { tahun: periode.tahun, dariBulan: periode.dariBulan, sampaiBulan: periode.sampaiBulan }
    : null;

  if (periodeBersih) {
    if (periodeBersih.dariBulan > periodeBersih.sampaiBulan) {
      galat('periode_terbalik', 'Bulan awal periode tidak boleh setelah bulan akhir.');
    }
    const luar = nyata.filter((b) => {
      const t = b.tanggal.getUTCFullYear();
      const bln = b.tanggal.getUTCMonth() + 1;
      return (
        t !== periodeBersih.tahun ||
        bln < periodeBersih.dariBulan ||
        bln > periodeBersih.sampaiBulan
      );
    });
    if (luar.length > 0) {
      galat(
        'di_luar_periode',
        `${luar.length} baris bertanggal di luar periode yang dipilih; sesuaikan periode atau ekspor ulang berkas.`,
      );
    }
    if (terdeteksi && terdeteksi.tahun === periodeBersih.tahun) {
      const akhir = new Date(`${terdeteksi.tanggalTerakhir}T12:00:00Z`);
      const akhirBulan = new Date(Date.UTC(akhir.getUTCFullYear(), akhir.getUTCMonth() + 1, 0, 12));
      const sisaHari = (akhirBulan.getTime() - akhir.getTime()) / 86_400_000;
      if (periodeBersih.sampaiBulan === terdeteksi.sampaiBulan && sisaHari > 7) {
        peringatan(
          'bulan_terakhir_sebagian',
          `Transaksi terakhir bertanggal ${terdeteksi.tanggalTerakhir}, ${Math.round(sisaHari)} hari sebelum akhir bulan; bila ekspor belum sampai akhir bulan, realisasi bulan itu akan tertimpa data sebagian.`,
        );
      }
    }
  } else if (m.baris.length > 0 && hasilDeteksi !== 'lintas_tahun') {
    galat('periode_tak_terdeteksi', 'Periode berkas tidak dapat ditentukan.');
  }

  // ── Gerbang realisasi (RUL-25) → bulan yang benar-benar ditimpa ──────────────
  let bulanAkrual: number[] = [];
  let bulanKas: number[] = [];
  if (periodeBersih && m.gerbang) {
    if (!m.gerbang.akrual.terbuka) {
      galat('gerbang_tertutup', m.gerbang.akrual.sebab ?? 'Gerbang realisasi tertutup.');
    } else {
      const dalam = m.gerbang.bulan.filter(
        (g) => g.bulan >= periodeBersih.dariBulan && g.bulan <= periodeBersih.sampaiBulan,
      );
      bulanAkrual = dalam.filter((g) => g.bulan <= m.bulanBerjalan).map((g) => g.bulan);
      bulanKas = dalam
        .filter((g) => g.bulan <= m.bulanBerjalan && g.kas.terbuka)
        .map((g) => g.bulan);
      const belumMulai = dalam.length - bulanAkrual.length;
      if (belumMulai > 0) {
        peringatan(
          'bulan_belum_mulai',
          `${belumMulai} bulan pada periode belum dimulai (menurut tanggal hari ini) dan tidak diterapkan.`,
        );
      }
      const kasTertahan = bulanAkrual.filter((b) => !bulanKas.includes(b));
      if (kasTertahan.length > 0) {
        peringatan(
          'kas_tertahan',
          `Kas bulan ${kasTertahan.join(', ')} tidak diterapkan: dokumen anggaran kas belum Disetujui/Ditutup.`,
        );
      }
      if (bulanAkrual.length === 0 && dalam.length > 0) {
        galat('tak_ada_bulan', 'Tidak ada bulan pada periode yang dapat diterapkan.');
      }
    }
  }

  // ── Isi yang akan ditulis ──────────────────────────────────────────────────
  const agregat = nyata.length > 0 ? agregasiBukuBesar(m.baris) : null;
  if (agregat && agregat.invoice.length > 0 && !agregat.adaAkunPpnKeluaran) {
    peringatan(
      'ppn_tak_terpisah',
      'Berkas tidak memuat akun PPN keluaran (2-12100): porsi PPN invoice tidak dapat dipisahkan dan dianggap 0. Serapan penjualan memakai total invoice sampai PPN terisi lewat sinkron Jurnal atau berkas yang memuat akun itu.',
    );
  }
  const dalamAkrual = (bulan: number) => bulanAkrual.includes(bulan);
  const dalamKas = (bulan: number) => bulanKas.includes(bulan);
  const lr = agregat?.realisasiBulanan.filter((r) => dalamAkrual(r.bulan)) ?? [];
  const ringkasan = {
    labaRugi: lr.length,
    akunBerlabaRugi: new Set(lr.map((r) => r.kodeAkun)).size,
    invoice:
      agregat?.invoice.filter((i) => dalamAkrual(i.tanggalTerbit.getUTCMonth() + 1)).length ?? 0,
    penerimaan:
      agregat?.penerimaan.filter((p) => dalamKas(p.tanggalBayar.getUTCMonth() + 1)).length ?? 0,
    saldoBank:
      m.adaKolomSaldo && saldoAwal > 0
        ? (agregat?.saldoBankBulanan.filter((s) => dalamKas(s.bulan)).length ?? 0)
        : 0,
  };

  const contohGanda: ContohBaris[] = ganda.slice(0, MAKS_CONTOH).map((x) => ({
    baris: `${x.b.nomor || '—'} · ${iso(x.b.tanggal)}`,
    detail: `${x.b.kodeAkun} ${x.b.namaAkun} · ${x.n}×`,
  }));
  const contohTak: ContohBaris[] = takSeimbang.slice(0, MAKS_CONTOH).map(([, v]) => ({
    baris: `${v.contoh.transaksi} ${v.contoh.nomor}`,
    detail: `selisih ${v.selisih.toFixed(2)}`,
  }));

  return {
    jumlahBaris: nyata.length,
    jumlahSaldoAwal: saldoAwal,
    totalDebit: totalDebit.toFixed(2),
    totalKredit: totalKredit.toFixed(2),
    selisih: selisih.toFixed(2),
    terdeteksi,
    periode: periodeBersih,
    akunTakDikenal: {
      jumlah: takDikenal.size,
      contoh: [...takDikenal.entries()]
        .slice(0, MAKS_CONTOH)
        .map(([kode, nama]) => ({ kode, nama })),
    },
    barisGanda: { jumlah: jumlahGanda, contoh: contohGanda },
    transaksiTakSeimbang: { jumlah: takSeimbang.length, contoh: contohTak },
    galatBaris: { jumlah: m.galatUrai.length, contoh: m.galatUrai.slice(0, MAKS_CONTOH) },
    bulanAkrual,
    bulanKas,
    ringkasan,
    temuan,
    bisaDiterapkan: !temuan.some((t) => t.tingkat === 'galat'),
  };
}
