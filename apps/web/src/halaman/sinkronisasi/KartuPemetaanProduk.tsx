/**
 * US-52 — produk Jurnal yang invoicenya belum terpetakan ke proyek HiBudget (SRS-I06, K-16).
 * Invoice tanpa pemetaan tetap tersimpan; kartu ini mendaftarkannya agar dipetakan dan memuat
 * pilihan proyek bagi pemegang hak `kelola_master`.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bolehKemampuan, formatJutaRp, type KodePeran } from '@hibudget/shared';
import {
  GalatApi,
  ambilPemetaanProduk,
  lepasPemetaanProduk,
  petakanProduk,
  type ProdukTakTerpetakan,
} from '../../api';
import {
  BungkusTabel,
  Catatan,
  Cip,
  IsiKartu,
  Kartu,
  KepalaKartu,
  Pilihan,
  Tabel,
  Tombol,
  useToast,
} from '../../komponen';
import { usePenggunaMasuk } from '../../tataletak/sesi';

function pesan(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

function BarisProduk({
  baris,
  proyek,
  boleh,
  onPetakan,
  sibuk,
}: {
  baris: ProdukTakTerpetakan;
  proyek: { id: string; kode: string; nama: string; produkId: string | null }[];
  boleh: boolean;
  onPetakan: (produkId: string, projectId: string) => void;
  sibuk: boolean;
}) {
  const [pilih, setPilih] = useState('');
  const bebas = proyek.filter((p) => !p.produkId);
  return (
    <tr>
      <td>
        <b>{baris.produkNama ?? '(tanpa produk)'}</b>
        {baris.produkId ? (
          <div className="font-mono text-xs text-redup">{baris.produkId}</div>
        ) : null}
      </td>
      <td className="text-right tabular-nums">{baris.jumlahInvoice}</td>
      <td className="text-right tabular-nums">{formatJutaRp(baris.totalInvoice)}</td>
      <td>
        {!baris.produkId ? (
          <span className="text-xs text-redup">Invoice tidak membawa produk</span>
        ) : boleh ? (
          <div className="flex items-center gap-2">
            <Pilihan
              aria-label={`Proyek untuk ${baris.produkNama ?? baris.produkId}`}
              value={pilih}
              onChange={(e) => setPilih(e.target.value)}
            >
              <option value="">Pilih proyek…</option>
              {bebas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </Pilihan>
            <Tombol
              disabled={!pilih || sibuk}
              onClick={() => onPetakan(baris.produkId!, pilih)}
              aria-label={`Petakan ${baris.produkNama ?? baris.produkId}`}
            >
              Petakan
            </Tombol>
          </div>
        ) : (
          <span className="text-xs text-redup">Dipetakan oleh Asisten Manajer Finance</span>
        )}
      </td>
    </tr>
  );
}

export function KartuPemetaanProduk() {
  const pengguna = usePenggunaMasuk();
  const boleh = bolehKemampuan(pengguna.peran as KodePeran[], pengguna.super, 'kelola_master');
  const { tampilkan } = useToast();
  const klien = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['pemetaan-produk'], queryFn: ambilPemetaanProduk });

  const segarkan = () => {
    void klien.invalidateQueries({ queryKey: ['pemetaan-produk'] });
  };
  const petakan = useMutation({
    mutationFn: (v: { produkId: string; projectId: string }) =>
      petakanProduk(v.produkId, v.projectId),
    onSuccess: (r) => {
      tampilkan(`Produk dipetakan; ${r.invoiceDiperbarui} invoice diperbarui.`);
      segarkan();
    },
    onError: (e) => tampilkan(pesan(e)),
  });
  const lepas = useMutation({
    mutationFn: (id: string) => lepasPemetaanProduk(id),
    onSuccess: () => {
      tampilkan('Pemetaan dilepas.');
      segarkan();
    },
    onError: (e) => tampilkan(pesan(e)),
  });

  if (error) {
    return <Catatan ragam="bahaya">{pesan(error)}</Catatan>;
  }
  if (!data) return null;
  const terpetakan = data.proyek.filter((p) => p.produkId);

  return (
    <Kartu className="mt-3.5">
      <KepalaKartu
        judul="Pemetaan produk Jurnal → proyek"
        aksi={
          data.jumlahInvoiceTakTerpetakan > 0 ? (
            <Cip ragam="ingat">{data.jumlahInvoiceTakTerpetakan} invoice belum terpetakan</Cip>
          ) : (
            <Cip ragam="ok">Semua invoice terpetakan</Cip>
          )
        }
      />
      <IsiKartu>
        <p className="mt-0 text-xs text-redup">
          Proyek di Jurnal adalah produk (K-16). Invoice yang produknya belum dipetakan tetap
          tersimpan dan terdaftar di sini; pendapatannya belum dapat dirinci per proyek dan
          kategori.
        </p>
        {data.takTerpetakan.length === 0 ? (
          <Catatan ragam="ok">Tidak ada invoice yang menunggu pemetaan.</Catatan>
        ) : (
          <BungkusTabel className="max-h-none">
            <Tabel>
              <thead>
                <tr>
                  <th>Produk di Jurnal</th>
                  <th className="text-right tabular-nums">Invoice</th>
                  <th className="text-right tabular-nums">Nilai (Rp juta)</th>
                  <th>Proyek HiBudget</th>
                </tr>
              </thead>
              <tbody>
                {data.takTerpetakan.map((b) => (
                  <BarisProduk
                    key={b.produkId ?? 'tanpa-produk'}
                    baris={b}
                    proyek={data.proyek}
                    boleh={boleh}
                    sibuk={petakan.isPending}
                    onPetakan={(produkId, projectId) => petakan.mutate({ produkId, projectId })}
                  />
                ))}
              </tbody>
            </Tabel>
          </BungkusTabel>
        )}

        {terpetakan.length > 0 ? (
          <div className="mt-3.5">
            <div className="mb-1.5 text-xs font-semibold text-redup">Pemetaan yang berlaku</div>
            <BungkusTabel className="max-h-none">
              <Tabel>
                <thead>
                  <tr>
                    <th>Proyek</th>
                    <th>Produk di Jurnal</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {terpetakan.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.kode}</b> — {p.nama}
                      </td>
                      <td>{p.produkNama ?? p.produkId}</td>
                      <td className="text-right tabular-nums">
                        {boleh ? (
                          <Tombol
                            disabled={lepas.isPending}
                            onClick={() => lepas.mutate(p.id)}
                            aria-label={`Lepas pemetaan ${p.kode}`}
                          >
                            Lepas
                          </Tombol>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            </BungkusTabel>
          </div>
        ) : null}
      </IsiKartu>
    </Kartu>
  );
}
