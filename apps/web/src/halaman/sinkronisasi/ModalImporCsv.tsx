/**
 * Impor CSV buku besar (US-64…US-66, FR-36a, K-27): unggah berkas, petakan kolom, periksa
 * pratinjau validasi, lalu terapkan. Penerapan **mengganti** realisasi periode itu dan tidak
 * pernah mengubah anggaran (BR-27, BR-28). Mockup v1.0 `importCsv` + langkah 1–5 `P.sync`.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BULAN_PANJANG, BULAN_PENDEK } from '@hibudget/shared';
import {
  GalatApi,
  batalkanImpor,
  terapkanImpor,
  ubahImpor,
  unggahBukuBesar,
  type DetailImpor,
  type PemetaanKolom,
  type PeriodeImpor,
} from '../../api';
import { Catatan, Cip, Isian, Modal, Pilihan, Tombol, useToast } from '../../komponen';

/** Kolom HiBudget yang dipetakan: kunci pada `PemetaanKolom`, label, dan apakah wajib. */
export const KOLOM_IMPOR: { kunci: keyof PemetaanKolom; label: string; wajib: boolean }[] = [
  { kunci: 'tanggal', label: 'Tanggal', wajib: true },
  { kunci: 'akun', label: 'Akun (kode + nama gabungan)', wajib: false },
  { kunci: 'kodeAkun', label: 'Kode akun (bila terpisah)', wajib: false },
  { kunci: 'namaAkun', label: 'Nama akun (bila terpisah)', wajib: false },
  { kunci: 'transaksi', label: 'Jenis transaksi', wajib: false },
  { kunci: 'nomor', label: 'No. transaksi', wajib: false },
  { kunci: 'keterangan', label: 'Keterangan', wajib: false },
  { kunci: 'debit', label: 'Debit', wajib: true },
  { kunci: 'kredit', label: 'Kredit', wajib: true },
  { kunci: 'saldo', label: 'Saldo', wajib: false },
  { kunci: 'produk', label: 'Produk/Proyek', wajib: false },
  { kunci: 'tags', label: 'Tag/Lokasi', wajib: false },
];

function pesan(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Permintaan gagal. Coba lagi.';
}

const angka = (n: number) => n.toLocaleString('id-ID');
const rupiah = (s: string) => Number(s).toLocaleString('id-ID', { maximumFractionDigits: 2 });

function namaPeriode(p: PeriodeImpor | null): string {
  if (!p) return '—';
  const a = BULAN_PENDEK[p.dariBulan - 1];
  const z = BULAN_PENDEK[p.sampaiBulan - 1];
  return p.dariBulan === p.sampaiBulan ? `${a} ${p.tahun}` : `${a}–${z} ${p.tahun}`;
}

export interface PropModalImporCsv {
  terbuka: boolean;
  onTutup: () => void;
}

export function ModalImporCsv({ terbuka, onTutup }: PropModalImporCsv) {
  const { tampilkan } = useToast();
  const klien = useQueryClient();
  const [imp, setImp] = useState<DetailImpor | null>(null);
  const [peta, setPeta] = useState<PemetaanKolom | null>(null);
  const [namaProfil, setNamaProfil] = useState('');
  const [galat, setGalat] = useState<string | null>(null);

  const terapkanDetail = (d: DetailImpor) => {
    setImp(d);
    setPeta(d.pemetaan);
    setGalat(null);
  };

  const unggah = useMutation({
    mutationFn: async (berkas: File) =>
      unggahBukuBesar({ namaBerkas: berkas.name, isi: await berkas.text() }),
    onSuccess: terapkanDetail,
    onError: (e) => setGalat(pesan(e)),
  });
  const ubah = useMutation({
    mutationFn: (m: Parameters<typeof ubahImpor>[1]) => ubahImpor(imp!.id, m),
    onSuccess: terapkanDetail,
    onError: (e) => setGalat(pesan(e)),
  });
  const terapkan = useMutation({
    mutationFn: () => terapkanImpor(imp!.id),
    onSuccess: (d) => {
      tampilkan(
        `Impor selesai — realisasi ${namaPeriode(d.validasi?.periode ?? null)} diperbarui dari CSV`,
      );
      void klien.invalidateQueries({ queryKey: ['sinkron-status'] });
      void klien.invalidateQueries({ queryKey: ['riwayat-impor'] });
      void klien.invalidateQueries({ queryKey: ['sumber-data'] });
      setImp(null);
      onTutup();
    },
    onError: (e) => setGalat(pesan(e)),
  });

  const tutup = () => {
    // Pratinjau yang ditinggalkan dibuang; yang sudah diterapkan tidak tersentuh.
    if (imp && imp.status === 'pratinjau') void batalkanImpor(imp.id).catch(() => undefined);
    setImp(null);
    setPeta(null);
    setGalat(null);
    setNamaProfil('');
    onTutup();
  };

  const sibuk = unggah.isPending || ubah.isPending || terapkan.isPending;
  const v = imp?.validasi ?? null;
  const pemetaanBerubah = imp && peta && JSON.stringify(peta) !== JSON.stringify(imp.pemetaan);

  const ubahPeta = (kunci: keyof PemetaanKolom, nilai: string) =>
    setPeta((p) => (p ? { ...p, [kunci]: nilai === '' ? null : nilai } : p));

  const kaki = (
    <>
      <Tombol onClick={tutup} disabled={terapkan.isPending}>
        Batal
      </Tombol>
      <Tombol
        ragam="utama"
        disabled={!v || !v.bisaDiterapkan || sibuk || Boolean(pemetaanBerubah)}
        onClick={() => terapkan.mutate()}
      >
        {terapkan.isPending ? 'Menerapkan…' : 'Terapkan impor'}
      </Tombol>
    </>
  );

  return (
    <Modal
      terbuka={terbuka}
      judul="Impor CSV buku besar dari Jurnal"
      onTutup={tutup}
      lebar="w-[min(860px,96vw)]"
      kaki={kaki}
    >
      <div className="grid min-w-0 gap-3.5">
        <div>
          <label htmlFor="berkas-impor" className="text-xs font-semibold text-[#4a5753]">
            1–2. Berkas CSV buku besar
          </label>
          <input
            id="berkas-impor"
            type="file"
            accept=".csv,text/csv"
            className="mt-1 block"
            disabled={sibuk || imp !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) unggah.mutate(f);
            }}
          />
          {unggah.isPending ? <div className="mt-1 text-xs text-redup">Membaca berkas…</div> : null}
          {imp ? (
            <div className="mt-1 text-xs text-redup">
              <b>{imp.namaBerkas}</b> · {angka(imp.jumlahBarisMentah)} baris ·{' '}
              {(imp.ukuran / 1024).toLocaleString('id-ID', { maximumFractionDigits: 0 })} KB
              {imp.profilDipakai ? <> · memakai profil “{imp.profilDipakai}”</> : null}
            </div>
          ) : (
            <div className="mt-1 text-xs text-redup">
              Ekspor dari Jurnal: Laporan → Buku Besar → pilih periode → Ekspor CSV, seluruh akun.
              Berkas disimpan sebagai lampiran impor beserta pengunggah dan waktunya.
            </div>
          )}
        </div>

        {galat ? <Catatan ragam="bahaya">{galat}</Catatan> : null}

        {imp && peta ? (
          <section aria-label="Pemetaan kolom" className="min-w-0">
            <h4 className="m-0 mb-1.5 text-sm font-bold">3. Pemetaan kolom</h4>
            {imp.masalahPemetaan.length === 0 ? (
              <div className="mb-1.5 text-xs text-redup">
                Kolom berkas dikenali
                {imp.profilDipakai ? ` dari profil “${imp.profilDipakai}”` : ' otomatis'}. Buka
                bagian di bawah bila format ekspor berubah dan perlu disesuaikan.
              </div>
            ) : null}
            {imp.masalahPemetaan.length > 0 ? (
              <Catatan ragam="ingat">
                <ul className="m-0 pl-4">
                  {imp.masalahPemetaan.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Catatan>
            ) : null}
            <details open={imp.masalahPemetaan.length > 0 || undefined}>
              <summary className="cursor-pointer text-xs font-semibold text-merek-tua">
                Sesuaikan pemetaan dan lihat contoh baris
              </summary>
              <div className="mt-2">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-2 max-[700px]:grid-cols-1">
                  {KOLOM_IMPOR.map((k) => (
                    <label
                      key={k.kunci}
                      className="grid gap-0.5 text-xs font-semibold text-[#4a5753]"
                    >
                      <span>
                        {k.label}
                        {k.wajib ? <span className="text-bahaya"> *</span> : null}
                      </span>
                      <Pilihan
                        aria-label={k.label}
                        value={(peta[k.kunci] as string | null) ?? ''}
                        onChange={(e) => ubahPeta(k.kunci, e.target.value)}
                      >
                        <option value="">— tidak dipakai —</option>
                        {imp.kolom.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Pilihan>
                    </label>
                  ))}
                  <label className="grid gap-0.5 text-xs font-semibold text-[#4a5753]">
                    Format tanggal
                    <Pilihan
                      aria-label="Format tanggal"
                      value={peta.formatTanggal}
                      onChange={(e) =>
                        setPeta({
                          ...peta,
                          formatTanggal: e.target.value as PemetaanKolom['formatTanggal'],
                        })
                      }
                    >
                      <option value="dd/mm/yyyy">dd/mm/yyyy (05/01/2027)</option>
                      <option value="dd-mm-yyyy">dd-mm-yyyy (05-01-2027)</option>
                      <option value="yyyy-mm-dd">yyyy-mm-dd (2027-01-05)</option>
                    </Pilihan>
                  </label>
                  <label className="grid gap-0.5 text-xs font-semibold text-[#4a5753]">
                    Format angka
                    <Pilihan
                      aria-label="Format angka"
                      value={peta.formatAngka}
                      onChange={(e) =>
                        setPeta({
                          ...peta,
                          formatAngka: e.target.value as PemetaanKolom['formatAngka'],
                        })
                      }
                    >
                      <option value="titik">Titik desimal (1234.56)</option>
                      <option value="koma">Koma desimal (1.234,56)</option>
                    </Pilihan>
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Isian
                    aria-label="Nama profil pemetaan"
                    placeholder="Simpan sebagai profil (opsional)"
                    value={namaProfil}
                    onChange={(e) => setNamaProfil(e.target.value)}
                  />
                  <Tombol
                    disabled={sibuk}
                    onClick={() =>
                      ubah.mutate({
                        pemetaan: peta,
                        ...(namaProfil.trim() ? { simpanProfil: namaProfil.trim() } : {}),
                      })
                    }
                  >
                    {pemetaanBerubah ? 'Terapkan pemetaan' : 'Periksa ulang'}
                  </Tombol>
                </div>
                <div className="mt-2 overflow-auto rounded-lg border border-garis">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        {imp.kolom.map((c) => (
                          <th key={c} className="px-2 py-1 text-left">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {imp.contoh.map((r, i) => (
                        <tr key={i} className="border-t border-garis2">
                          {imp.kolom.map((c, j) => (
                            <td key={c} className="max-w-[200px] truncate px-2 py-1">
                              {r[j] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          </section>
        ) : null}

        {v ? (
          <section aria-label="Pratinjau dan validasi">
            <h4 className="m-0 mb-1.5 text-sm font-bold">4. Pratinjau &amp; validasi</h4>
            <div className="grid grid-cols-3 gap-2 text-xs max-[700px]:grid-cols-1">
              <div className="rounded-lg border border-garis p-2">
                <div className="text-redup">Baris jurnal</div>
                <b>{angka(v.jumlahBaris)}</b> (+ {v.jumlahSaldoAwal} saldo awal)
              </div>
              <div className="rounded-lg border border-garis p-2">
                <div className="text-redup">Debit / kredit</div>
                <b>
                  {rupiah(v.totalDebit)} / {rupiah(v.totalKredit)}
                </b>{' '}
                {Number(v.selisih) === 0 ? (
                  <Cip ragam="ok">seimbang</Cip>
                ) : (
                  <Cip ragam="bahaya">selisih {rupiah(v.selisih)}</Cip>
                )}
              </div>
              <div className="rounded-lg border border-garis p-2">
                <div className="text-redup">Periode berkas</div>
                <b>{namaPeriode(v.terdeteksi)}</b>
              </div>
            </div>

            {v.periode ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#4a5753]">Periode yang diganti:</span>
                <Pilihan
                  aria-label="Dari bulan"
                  value={v.periode.dariBulan}
                  disabled={sibuk}
                  onChange={(e) =>
                    ubah.mutate({ periode: { ...v.periode!, dariBulan: Number(e.target.value) } })
                  }
                >
                  {BULAN_PANJANG.map((b, i) => (
                    <option key={b} value={i + 1}>
                      {b}
                    </option>
                  ))}
                </Pilihan>
                <span>sampai</span>
                <Pilihan
                  aria-label="Sampai bulan"
                  value={v.periode.sampaiBulan}
                  disabled={sibuk}
                  onChange={(e) =>
                    ubah.mutate({ periode: { ...v.periode!, sampaiBulan: Number(e.target.value) } })
                  }
                >
                  {BULAN_PANJANG.map((b, i) => (
                    <option key={b} value={i + 1}>
                      {b}
                    </option>
                  ))}
                </Pilihan>
                <span>{v.periode.tahun}</span>
              </div>
            ) : null}

            <ul className="mt-2 grid gap-1.5 p-0">
              {v.temuan.length === 0 ? (
                <li className="list-none">
                  <Catatan ragam="ok">
                    Tidak ada temuan: debit = kredit, tidak ada akun tidak dikenal, tidak ada baris
                    ganda.
                  </Catatan>
                </li>
              ) : (
                v.temuan.map((t) => (
                  <li key={t.kode} className="list-none">
                    <Catatan ragam={t.tingkat === 'galat' ? 'bahaya' : 'ingat'}>
                      <b>{t.tingkat === 'galat' ? 'Galat: ' : 'Perhatian: '}</b>
                      {t.pesan}
                    </Catatan>
                  </li>
                ))
              )}
            </ul>

            {v.akunTakDikenal.jumlah > 0 ? (
              <div className="mt-1 text-xs text-redup">
                Akun baru: {v.akunTakDikenal.contoh.map((a) => `${a.kode} ${a.nama}`).join(', ')}
                {v.akunTakDikenal.jumlah > v.akunTakDikenal.contoh.length ? ', …' : ''}
              </div>
            ) : null}
            {v.galatBaris.contoh.length > 0 ? (
              <div className="mt-1 text-xs text-redup">
                Baris tak terbaca:{' '}
                {v.galatBaris.contoh.map((g) => `#${g.baris} (${g.pesan})`).join('; ')}
              </div>
            ) : null}

            {v.bulanAkrual.length > 0 ? (
              <div className="mt-2 rounded-lg border border-garis p-2 text-xs">
                <b>Yang akan ditulis</b> — akrual bulan {v.bulanAkrual.join(', ')}:{' '}
                {angka(v.ringkasan.labaRugi)} baris laba rugi ({v.ringkasan.akunBerlabaRugi} akun),{' '}
                {angka(v.ringkasan.invoice)} invoice; kas bulan{' '}
                {v.bulanKas.length ? v.bulanKas.join(', ') : '—'}: {angka(v.ringkasan.penerimaan)}{' '}
                penerimaan, {angka(v.ringkasan.saldoBank)} saldo bank.
              </div>
            ) : null}
            <div className="mt-2 text-xs text-redup">
              <b>Menerapkan impor akan mengganti</b> realisasi periode tersebut, bukan
              menambahkannya. Anggaran tidak pernah diubah oleh impor. Daftar piutang terbuka per
              invoice tidak ada di buku besar (BR-29).
            </div>
          </section>
        ) : null}
      </div>
    </Modal>
  );
}
