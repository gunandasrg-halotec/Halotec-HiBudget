/**
 * FR-06a — akun mana yang sudah punya baris pada anggaran tahunan **tahun aktif**.
 *
 * Mengembalikan `null` bila tahun aktif belum punya dokumen anggaran tahunan: tanpa dokumen,
 * tidak ada yang dapat dibandingkan, sehingga tidak satu akun pun ditandai "belum
 * dianggarkan". Dokumen dan barisnya datang di US-19/US-20, yang mengisi pencarian ini.
 */
import { Injectable } from '@nestjs/common';

@Injectable()
export class AkunTeranggarkan {
  async kodeAkun(): Promise<Set<string> | null> {
    return null;
  }
}
