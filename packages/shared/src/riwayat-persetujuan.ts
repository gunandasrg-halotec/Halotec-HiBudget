// Riwayat persetujuan pada dokumen — US-34, FR-26, FR-45, ENT-23, ENT-24.
//
// Bentuk jawaban `GET /approvals/:jenis/:id/history`, dipakai bersama API dan web. Riwayat
// hanya dibaca: `approval` (ENT-23) dan `audit_log` (ENT-24) hanya menerima `INSERT`.

/** Peristiwa pada riwayat dokumen, dari pengajuan sampai pembukaan kembali (FR-23c). */
export const PERISTIWA_RIWAYAT = ['diajukan', 'disetujui', 'ditolak', 'ditutup', 'dibuka'] as const;
export type PeristiwaRiwayat = (typeof PERISTIWA_RIWAYAT)[number];

/** Label peristiwa sebagaimana tampil di antarmuka. */
export const NAMA_PERISTIWA_RIWAYAT: Record<PeristiwaRiwayat, string> = {
  diajukan: 'Diajukan',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
  ditutup: 'Ditutup',
  dibuka: 'Dibuka kembali',
};

/** Satu entri riwayat, urut dari yang terlama. */
export interface EntriRiwayatPersetujuan {
  /** ISO 8601. */
  waktu: string;
  peristiwa: PeristiwaRiwayat;
  /** Tahap keputusan anggaran tahunan: 1 = GAF Manajer, 2 = Direktur (K-04). */
  tahap?: 1 | 2;
  /** Kode peran pelaku (ENT-02); `null` bila tidak tercatat. */
  peran: string | null;
  namaPeran: string | null;
  /** Nama pelaku `null` bila penggunanya tidak ada lagi (audit_log tanpa kunci asing). */
  pelaku: { id: string | null; nama: string | null };
  /** Alasan penolakan, alasan pembukaan kembali, atau catatan penutupan. */
  alasan: string | null;
}
