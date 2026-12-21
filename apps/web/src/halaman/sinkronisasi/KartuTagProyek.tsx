/**
 * US-98 (K-60, RUL-37) — tag proyek yang terlihat pada transaksi Jurnal. Tag dicocokkan dengan
 * kode proyek HiBudget; tag yang belum terdaftar ditandai tetapi tidak menghentikan sinkron.
 */
import { useQuery } from '@tanstack/react-query';
import { formatUang } from '@hibudget/shared';
import { ambilTagProyek } from '../../api';
import { BungkusTabel, Catatan, Cip, IsiKartu, Kartu, KepalaKartu, Tabel } from '../../komponen';

export function KartuTagProyek() {
  const tahun = new Date().getFullYear();
  const { data, isPending, isError } = useQuery({
    queryKey: ['tag-proyek', tahun],
    queryFn: () => ambilTagProyek(tahun),
  });

  return (
    <Kartu className="mt-3.5">
      <KepalaKartu judul="Tag proyek di Jurnal" />
      <IsiKartu>
        <p className="mb-2 text-sm text-redup">
          Realisasi per proyek dihitung dari tag transaksi di Jurnal yang sama persis dengan kode
          proyek. Impor CSV tidak membawa tag, jadi data ini hanya diperbarui oleh sinkronisasi
          MCP.
        </p>
        {isPending ? (
          <p>Memuat…</p>
        ) : isError ? (
          <Catatan ragam="bahaya">Tag proyek belum dapat dimuat.</Catatan>
        ) : data.baris.length === 0 ? (
          <p>Belum ada transaksi bertag pada tahun {tahun}.</p>
        ) : (
          <>
            {data.belumTerdaftar > 0 ? (
              <Catatan ragam="ingat">
                {data.belumTerdaftar} tag belum terdaftar sebagai proyek di HiBudget. Bila itu tag
                proyek, tambahkan proyeknya di menu Proyek dengan kode yang sama.
              </Catatan>
            ) : null}
            <BungkusTabel className="max-h-none border-0">
              <Tabel>
                <thead>
                  <tr>
                    <th>Tag di Jurnal</th>
                    <th>Proyek HiBudget</th>
                    <th className="text-right">Transaksi penjualan</th>
                    <th className="text-right">Transaksi biaya</th>
                    <th className="text-right">Penjualan (Rp)</th>
                    <th className="text-right">Biaya (Rp)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.baris.map((b) => (
                    <tr key={b.tag}>
                      <td className="font-mono text-xs break-all">{b.tag}</td>
                      <td>{b.proyek ? b.proyek.name : <Cip ragam="ingat">belum terdaftar</Cip>}</td>
                      <td className="text-right tabular-nums">{b.jumlahPenjualan}</td>
                      <td className="text-right tabular-nums">{b.jumlahBiaya}</td>
                      <td className="text-right tabular-nums">{formatUang(b.nilaiPenjualan)}</td>
                      <td className="text-right tabular-nums">{formatUang(b.nilaiBiaya)}</td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
          </>
        )}
      </IsiKartu>
    </Kartu>
  );
}
