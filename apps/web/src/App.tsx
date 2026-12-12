import { PenyediaSesi } from './tataletak/sesi';
import { TataLetak } from './tataletak/TataLetak';

/**
 * Akar aplikasi: sesi pengguna (sementara sampai US-06) membungkus kerangka tata letak.
 */
export function App() {
  return (
    <PenyediaSesi>
      <TataLetak />
    </PenyediaSesi>
  );
}
