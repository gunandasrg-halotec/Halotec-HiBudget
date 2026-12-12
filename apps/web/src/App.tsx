import { useQuery } from '@tanstack/react-query';
import { ambilKesehatan } from './api.ts';
import { Cip, PenyediaToast } from './komponen';
import { GaleriKomponen } from './halaman/GaleriKomponen';

/**
 * Kerangka sementara: bilah status API di atas, galeri komponen US-04 di bawah.
 * Tata letak aplikasi yang sesungguhnya (sidebar, kepala halaman) dibangun pada US-05.
 */
export function App() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['kesehatan'],
    queryFn: ambilKesehatan,
  });

  return (
    <PenyediaToast>
      <header className="sticky top-0 z-10 flex items-center gap-3.5 border-b-[3px] border-merek bg-kartu px-6 py-2.5">
        <span className="text-[17px] font-bold text-arang">
          Hi<b className="text-merek">Budget</b>
        </span>
        <span className="text-redup">Galeri komponen</span>
        <span className="flex-1" />
        {isPending && <Cip>Menghubungi API…</Cip>}
        {isError && <Cip ragam="bahaya">API tidak terhubung</Cip>}
        {data && (
          <Cip ragam={data.basisData === 'ok' ? 'ok' : 'ingat'}>
            API {data.versi} · basis data {data.basisData}
          </Cip>
        )}
      </header>
      <GaleriKomponen />
    </PenyediaToast>
  );
}
