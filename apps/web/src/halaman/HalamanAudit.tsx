/**
 * Layar Log Audit (US-12, FR-45, NFR-03) — mengikuti `P.audit` pada mockup v1.0:
 * tiga kolom Waktu, Pelaku, Kegiatan, dari yang terbaru.
 *
 * Log audit tidak dapat diubah maupun dihapus — tidak ada tindakan apa pun di layar
 * ini selain membaca.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { GalatApi, ambilLogAudit } from '../api';
import type { HalamanLog } from '../api';
import { BungkusTabel, Catatan, Tabel, Tombol } from '../komponen';

/**
 * Waktu setempat berbentuk `2027-03-30 11:02`, seperti kolom `mono` pada mockup v1.0.
 */
export function waktuLog(iso: string): string {
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return iso;
  const d = (n: number) => String(n).padStart(2, '0');
  return (
    `${waktu.getFullYear()}-${d(waktu.getMonth() + 1)}-${d(waktu.getDate())} ` +
    `${d(waktu.getHours())}:${d(waktu.getMinutes())}`
  );
}

function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Log audit gagal dimuat. Coba lagi.';
}

export function HalamanAudit() {
  const { data, error, isPending, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['log-audit'],
      queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
        ambilLogAudit(pageParam ? { cursor: pageParam } : {}),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (halaman: HalamanLog) => halaman.berikutnya ?? undefined,
    });

  const baris = data?.pages.flatMap((h) => h.baris) ?? [];

  return (
    <div className="mx-auto max-w-[1500px] px-6 pt-5.5 pb-14">
      <div className="mb-4">
        <h1 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Log Audit</h1>
        <p className="mt-1 max-w-[760px] text-redup">
          Perubahan anggaran, keputusan persetujuan, dan sinkronisasi tercatat dan tidak dapat
          diubah.
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-redup">
          {['FR-45', 'NFR-03'].map((kode) => (
            <span key={kode} className="rounded border border-garis2 px-1.5 py-0.5 font-mono">
              {kode}
            </span>
          ))}
        </div>
      </div>

      {error ? <Catatan ragam="bahaya">{pesanGalat(error)}</Catatan> : null}

      <BungkusTabel className="max-h-none">
        <Tabel>
          <thead>
            <tr>
              <th className="w-[180px]">Waktu</th>
              <th className="w-[240px]">Pelaku</th>
              <th>Kegiatan</th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <tr>
                <td colSpan={3}>Memuat log audit…</td>
              </tr>
            ) : baris.length === 0 ? (
              <tr>
                <td colSpan={3}>Belum ada catatan.</td>
              </tr>
            ) : (
              baris.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono text-xs whitespace-nowrap">{waktuLog(b.waktu)}</td>
                  <td>
                    {b.pelaku ? (
                      <>
                        {b.pelaku.nama ? <b>{b.pelaku.nama}</b> : null}
                        {b.pelaku.peran ? (
                          <div className="text-xs text-redup">{b.pelaku.peran}</div>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-redup">Sistem</span>
                    )}
                  </td>
                  <td>
                    {b.ringkasan}
                    <div className="mt-0.5 font-mono text-xs text-redup">{b.aksi}</div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Tabel>
      </BungkusTabel>

      {hasNextPage ? (
        <div className="mt-3">
          <Tombol disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
            {isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
          </Tombol>
        </div>
      ) : null}
    </div>
  );
}
