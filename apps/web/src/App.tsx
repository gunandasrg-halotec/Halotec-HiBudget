import { useEffect, useState } from 'react';
import { PenyediaSesi, useSesi } from './tataletak/sesi';
import { TataLetak } from './tataletak/TataLetak';
import { HalamanMasuk } from './halaman/HalamanMasuk';
import { HalamanAktivasi } from './halaman/HalamanAktivasi';

/** Mengambil token dari jalur `#/aktivasi?token=…` (US-07). */
export function tokenAktivasi(hash: string): string | null {
  const [jalur, kueri] = hash.replace(/^#\/?/, '').split('?');
  if (jalur !== 'aktivasi') return null;
  return new URLSearchParams(kueri ?? '').get('token');
}

/** Memilih antara layar masuk dan kerangka aplikasi menurut keadaan sesi. */
function Gerbang() {
  const { pengguna, memuat } = useSesi();
  const [token, setToken] = useState(() => tokenAktivasi(window.location.hash));

  useEffect(() => {
    const dengar = () => setToken(tokenAktivasi(window.location.hash));
    window.addEventListener('hashchange', dengar);
    return () => window.removeEventListener('hashchange', dengar);
  }, []);

  // Tautan undangan dibuka tanpa sesi dan mendahului layar mana pun.
  if (token) {
    return (
      <HalamanAktivasi
        token={token}
        onSelesai={() => {
          window.location.hash = '';
          setToken(null);
        }}
      />
    );
  }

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
