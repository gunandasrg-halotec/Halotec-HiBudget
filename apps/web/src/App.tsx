import { useQuery } from '@tanstack/react-query';
import { ambilKesehatan } from './api.ts';

/**
 * Halaman sementara US-01: membuktikan web dan API hidup serta saling terhubung.
 * Tata letak aplikasi yang sesungguhnya dibangun pada US-04 dan US-05.
 */
export function App() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['kesehatan'],
    queryFn: ambilKesehatan,
  });

  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-sans text-slate-900">
      <h1 className="text-3xl font-bold">HiBudget</h1>
      <p className="mt-2 text-slate-600">
        Aplikasi anggaran internal PT Halotec Indonesia — kerangka awal (US-01).
      </p>

      <section className="mt-8 rounded-lg border border-slate-200 p-5">
        <h2 className="text-lg font-semibold">Status API</h2>
        {isPending && <p className="mt-2 text-slate-600">Menghubungi API…</p>}
        {isError && (
          <p className="mt-2 text-red-700">
            API belum dapat dihubungi:{' '}
            {error instanceof Error ? error.message : 'galat tidak dikenal'}
          </p>
        )}
        {data && (
          <dl className="mt-2 grid grid-cols-[10rem_1fr] gap-y-1 text-sm">
            <dt className="text-slate-600">Status</dt>
            <dd>{data.status}</dd>
            <dt className="text-slate-600">Layanan</dt>
            <dd>{data.layanan}</dd>
            <dt className="text-slate-600">Versi</dt>
            <dd>{data.versi}</dd>
            <dt className="text-slate-600">Basis data</dt>
            <dd className={data.basisData === 'ok' ? '' : 'text-amber-700'}>{data.basisData}</dd>
            <dt className="text-slate-600">Waktu</dt>
            <dd>{data.waktu}</dd>
          </dl>
        )}
      </section>
    </main>
  );
}
