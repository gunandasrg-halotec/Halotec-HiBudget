import { PenyediaSesi, useSesi } from './tataletak/sesi';
import { TataLetak } from './tataletak/TataLetak';
import { HalamanMasuk } from './halaman/HalamanMasuk';

/** Memilih antara layar masuk dan kerangka aplikasi menurut keadaan sesi. */
function Gerbang() {
  const { pengguna, memuat } = useSesi();

  if (memuat) {
    return (
      <div className="grid min-h-screen place-items-center text-redup" role="status">
        Memuat sesi…
      </div>
    );
  }

  return pengguna ? <TataLetak /> : <HalamanMasuk />;
}

export function App() {
  return (
    <PenyediaSesi>
      <Gerbang />
    </PenyediaSesi>
  );
}
