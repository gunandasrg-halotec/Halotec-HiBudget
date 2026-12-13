/**
 * Pemberitahu perubahan status dokumen (FR-28, ENT-34, K-32).
 *
 * Kontrak bersama Sprint 4: titik akhir transisi (API-17, API-25) cukup memanggil
 * `beritahu(...)` setelah transaksinya selesai; siapa yang dikirimi surel, apa yang
 * disimpan sebagai notifikasi, dan saluran mana yang dipakai diurus modul notifikasi
 * (US-61 surel, US-62 lonceng). Kegagalan kirim **tidak** boleh menggagalkan transisi.
 *
 * Implementasi bawaan di sini hanya mencatat ke log server sampai US-61 menggantinya.
 */
import { Injectable, Logger } from '@nestjs/common';

/** ENT-34 `event`. */
export type PeristiwaDokumen =
  | 'diajukan'
  | 'disetujui'
  | 'ditolak'
  | 'ditutup'
  | 'dibuka'
  | 'pengingat';

/** ENT-23/ENT-34 `doc_type`. */
export type JenisDokumenPersetujuan = 'annual' | 'monthly_cash';

export interface PemberitahuanStatus {
  peristiwa: PeristiwaDokumen;
  docType: JenisDokumenPersetujuan;
  docId: string;
  /** Sebutan dokumen untuk perihal surel, mis. "Anggaran Tahunan 2027 versi 1". */
  sebutan: string;
  /** Jalur layar di aplikasi web, mis. `tahunan` atau `setuju` (tanpa `#/`). */
  tautan: string;
  /** Id pengguna penerima. Pelaku sendiri tidak perlu dikeluarkan; pemberitahu menyaringnya. */
  kepada: string[];
  /** Id pengguna pelaku, bila ada. */
  oleh: string | null;
  /** Keterangan tambahan, mis. "tahap 1 disetujui GAF Manajer" atau alasan penolakan. */
  keterangan?: string | null;
}

export const PEMBERITAHU_STATUS = Symbol('PEMBERITAHU_STATUS');

export interface PemberitahuStatus {
  beritahu(p: PemberitahuanStatus): Promise<void>;
}

@Injectable()
export class PemberitahuLog implements PemberitahuStatus {
  private readonly log = new Logger('PemberitahuStatus');

  async beritahu(p: PemberitahuanStatus): Promise<void> {
    this.log.log(
      `${p.sebutan} ${p.peristiwa} → ${p.kepada.length} penerima` +
        (p.keterangan ? ` (${p.keterangan})` : ''),
    );
  }
}
