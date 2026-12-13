/**
 * Penyusun riwayat persetujuan dokumen (US-34, FR-26, FR-45, ENT-23, ENT-24) — fungsi murni.
 *
 * Keputusan setuju/tolak dibaca dari `approval` (ENT-23); pengajuan, penutupan, dan pembukaan
 * kembali dari `audit_log` (ENT-24), karena hanya di sanalah peristiwa itu tercatat. Baris audit
 * `*.setujui`/`*.tolak` diabaikan agar keputusan tidak terhitung dua kali. Keduanya hanya
 * menerima `INSERT` (pemicu basis data), sehingga riwayat tidak dapat diubah (FR-26).
 */
import {
  NAMA_PERAN,
  type EntriRiwayatPersetujuan,
  type JenisDokumenPersetujuan,
  type KodePeran,
  type PeristiwaRiwayat,
} from '@hibudget/shared';

/** Entitas `audit_log` per jenis dokumen, sama dengan yang ditulis layanan transisi. */
export const ENTITAS_AUDIT: Record<JenisDokumenPersetujuan, string> = {
  annual: 'annual_budget',
  monthly_cash: 'monthly_cash_budget',
};

const AWALAN_AKSI: Record<JenisDokumenPersetujuan, string> = {
  annual: 'anggaran_tahunan',
  monthly_cash: 'anggaran_kas',
};

/** Akhiran aksi audit yang masuk riwayat; `buka_kembali` ditulis US-32 (FR-23c). */
const PERISTIWA_AKSI: Record<string, PeristiwaRiwayat> = {
  ajukan: 'diajukan',
  tutup: 'ditutup',
  buka_kembali: 'dibuka',
};

/** Aksi audit yang dibaca untuk riwayat jenis dokumen ini. */
export function aksiRiwayat(jenis: JenisDokumenPersetujuan): string[] {
  return Object.keys(PERISTIWA_AKSI).map((a) => `${AWALAN_AKSI[jenis]}.${a}`);
}

/** Tahap keputusan anggaran tahunan menurut peran penyetuju (K-04). */
const TAHAP_PERAN: Record<string, 1 | 2> = { gaf: 1, dir: 2 };

/** Urutan peristiwa bila waktunya sama persis. */
const URUTAN: Record<PeristiwaRiwayat, number> = {
  diajukan: 0,
  disetujui: 1,
  ditolak: 1,
  ditutup: 2,
  dibuka: 3,
};

export interface BarisAuditRiwayat {
  at: Date;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  after: unknown;
}

export interface BarisKeputusanRiwayat {
  roleCode: string;
  decision: 'setuju' | 'tolak';
  reason: string | null;
  decidedBy: string;
  decidedAt: Date;
}

const namaPeran = (kode: string | null) => (kode ? (NAMA_PERAN[kode as KodePeran] ?? kode) : null);

/** Teks dari `after` audit: alasan pembukaan kembali atau catatan penutupan. */
function teksSesudah(after: unknown, kunci: readonly string[]): string | null {
  if (!after || typeof after !== 'object') return null;
  for (const k of kunci) {
    const nilai = (after as Record<string, unknown>)[k];
    if (typeof nilai === 'string' && nilai.trim()) return nilai;
  }
  return null;
}

/**
 * Menggabungkan baris audit dan keputusan menjadi riwayat urut dari yang terlama.
 * `nama` memetakan id pengguna ke namanya; id yang tidak ada menghasilkan nama `null`.
 */
export function susunRiwayat(
  jenis: JenisDokumenPersetujuan,
  audit: readonly BarisAuditRiwayat[],
  keputusan: readonly BarisKeputusanRiwayat[],
  nama: ReadonlyMap<string, string>,
): EntriRiwayatPersetujuan[] {
  const awalan = `${AWALAN_AKSI[jenis]}.`;
  const entri: { waktu: Date; e: EntriRiwayatPersetujuan }[] = [];

  for (const b of audit) {
    if (!b.action.startsWith(awalan)) continue;
    const peristiwa = PERISTIWA_AKSI[b.action.slice(awalan.length)];
    if (!peristiwa) continue;
    entri.push({
      waktu: b.at,
      e: {
        waktu: b.at.toISOString(),
        peristiwa,
        peran: b.actorRole,
        namaPeran: namaPeran(b.actorRole),
        pelaku: {
          id: b.actorUserId,
          nama: b.actorUserId ? (nama.get(b.actorUserId) ?? null) : null,
        },
        alasan:
          peristiwa === 'dibuka'
            ? teksSesudah(b.after, ['alasan', 'catatan'])
            : peristiwa === 'ditutup'
              ? teksSesudah(b.after, ['catatan'])
              : null,
      },
    });
  }

  for (const k of keputusan) {
    const tahap = jenis === 'annual' ? TAHAP_PERAN[k.roleCode] : undefined;
    entri.push({
      waktu: k.decidedAt,
      e: {
        waktu: k.decidedAt.toISOString(),
        peristiwa: k.decision === 'setuju' ? 'disetujui' : 'ditolak',
        ...(tahap ? { tahap } : {}),
        peran: k.roleCode,
        namaPeran: namaPeran(k.roleCode),
        pelaku: { id: k.decidedBy, nama: nama.get(k.decidedBy) ?? null },
        alasan: k.decision === 'tolak' ? k.reason : null,
      },
    });
  }

  return entri
    .sort(
      (a, b) =>
        a.waktu.getTime() - b.waktu.getTime() || URUTAN[a.e.peristiwa] - URUTAN[b.e.peristiwa],
    )
    .map((x) => x.e);
}
