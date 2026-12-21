// Penyajian angka dan uang — Rupiah utuh saja (SRS-A07, SRS-U06, SRS-U07, BR-08, K-34, K-50).
//
// Nilai uang disimpan sebagai string desimal pada JSON API (SRS-A06); modul ini hanya
// mengurus penyajian. Tidak ada aritmetika uang memakai `number` di lapisan domain.

const LOKAL = 'id-ID';

/** Format angka biasa, contoh: 1.234,5 (SRS-U06). */
export function formatAngka(nilai: number, desimal = 1): string {
  return nilai.toLocaleString(LOKAL, {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
}

/**
 * Rupiah utuh dengan titik ribuan, tanpa awalan "Rp" dan tanpa singkatan juta atau miliar
 * (K-50, SRS-U07, NFR-07), contoh `"29700800000.00"` → `"29.700.800.000"`. Sen tampil hanya
 * bila bukan nol (`"1500.50"` → `"1.500,50"`). Teks desimal diproses sebagai string agar tidak
 * ada pembulatan `number` pada nilai besar (SRS-A06).
 */
export function formatUang(nilai: string | number): string {
  const teks = typeof nilai === 'number' ? nilai.toFixed(2) : nilai.trim();
  let m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(teks);
  if (!m) {
    const n = Number(teks);
    if (!Number.isFinite(n)) return teks;
    m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(n.toFixed(2));
    if (!m) return teks;
  }
  const [, tanda, bulat, pecahan = ''] = m;
  let sen = BigInt(bulat!) * BigInt(100) + BigInt((pecahan + '00').slice(0, 2));
  if (Number((pecahan + '000')[2]) >= 5) sen += BigInt(1);
  const bulatBaru = (sen / BigInt(100)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const bagianSen = Number(sen % BigInt(100));
  const hasil = bagianSen === 0 ? bulatBaru : `${bulatBaru},${String(bagianSen).padStart(2, '0')}`;
  return tanda && sen !== BigInt(0) ? `-${hasil}` : hasil;
}

/** Rupiah utuh dengan awalan, contoh: `Rp 1.234.567` (K-50). */
export function formatRupiah(nilai: string | number): string {
  return `Rp ${formatUang(nilai)}`;
}

/** Format persen, contoh: 72,4%. */
export function formatPersen(rasio: number): string {
  return `${(rasio * 100).toLocaleString(LOKAL, { maximumFractionDigits: 1 })}%`;
}

/** Nama bulan panjang Januari–Desember (indeks 0–11). */
export const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

/** Nama bulan pendek seperti pada tabel mockup (indeks 0–11). */
export const BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/** Nilai isian angka: rupiah utuh dengan titik ribuan, contoh `"29700800000.00"` → `"29.700.800.000"`. */
export function isianRupiah(rupiah: string | number): string {
  return formatUang(rupiah);
}

/**
 * Membaca isian rupiah penuh ("29.700.800.000", "29700800000", "1.234,5", "-2") menjadi string
 * desimal rupiah dua desimal untuk API ("29700800000.00"). Titik adalah pemisah ribuan, koma
 * adalah desimal; angka dengan satu titik yang bukan kelompok tiga digit ("1234.5") dibaca
 * sebagai desimal. Aritmetika memakai BigInt (SRS-A06). Mengembalikan `null` bila bukan angka.
 */
export function rupiahDariIsian(teks: string): string | null {
  let s = teks.trim().replace(/^Rp/i, '').replace(/\s/g, '');
  if (s === '') return '0.00';
  const negatif = s.startsWith('-');
  if (negatif) s = s.slice(1);
  if (s.includes(',')) {
    if ((s.match(/,/g) ?? []).length > 1) return null;
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const [, bulat, pecahan = ''] = m;
  let sen = BigInt(bulat!) * BigInt(100) + BigInt((pecahan + '00').slice(0, 2));
  if (Number((pecahan + '000')[2]) >= 5) sen += BigInt(1);
  const teksSen = sen.toString().padStart(3, '0');
  const hasil = `${teksSen.slice(0, -2)}.${teksSen.slice(-2)}`;
  return negatif && sen !== BigInt(0) ? `-${hasil}` : hasil;
}

/**
 * US-100 (SRS-U07a, BR-12a) — memformat isian Rupiah menjadi `#.###` **sambil diketik** dan
 * menghitung ulang posisi kursor.
 *
 * Hanya angka yang dipertahankan; karakter lain diabaikan. Dua pengecualian yang menjaga data
 * lama tetap utuh: satu koma desimal dengan paling banyak dua digit (nilai bersen dari server,
 * contoh `1.500,50`) dan, bila `bolehNegatif`, satu tanda minus di depan. Isian kosong tetap
 * kosong (dibaca nol oleh `rupiahDariIsian`). Nol di depan dibuang.
 *
 * @param teks isi isian setelah pengguna mengetik
 * @param kursor posisi kursor (`selectionStart`) pada `teks`
 */
export function formatKetikUang(
  teks: string,
  kursor: number,
  bolehNegatif = false,
): { teks: string; kursor: number } {
  type Karakter = { ch: string; asal: number };
  let kept: Karakter[] = [];
  let adaKoma = false;
  let desimal = 0;
  let negatif = false;
  for (let i = 0; i < teks.length; i++) {
    const ch = teks[i]!;
    if (ch === '-' && bolehNegatif && !negatif && kept.length === 0) {
      negatif = true;
      kept.push({ ch, asal: i });
    } else if (ch >= '0' && ch <= '9') {
      if (adaKoma) {
        if (desimal >= 2) continue;
        desimal++;
      }
      kept.push({ ch, asal: i });
    } else if (ch === ',' && !adaKoma && kept.some((k) => k.ch !== '-')) {
      adaKoma = true;
      kept.push({ ch, asal: i });
    }
  }
  // Buang nol di depan bagian bulat selama masih ada angka bulat sesudahnya.
  const awal = negatif ? 1 : 0;
  while (
    kept[awal]?.ch === '0' &&
    kept[awal + 1] !== undefined &&
    kept[awal + 1]!.ch >= '0' &&
    kept[awal + 1]!.ch <= '9'
  ) {
    kept = [...kept.slice(0, awal), ...kept.slice(awal + 1)];
  }
  const kursorSig = kept.filter((k) => k.asal < kursor).length;
  const bagianBulat = kept
    .slice(awal)
    .map((k) => k.ch)
    .join('')
    .split(',')[0]!;
  const sisa = kept
    .slice(awal)
    .map((k) => k.ch)
    .join('')
    .slice(bagianBulat.length); // "" atau ",dd"
  const hasil = `${negatif ? '-' : ''}${bagianBulat.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${sisa}`;
  let hitung = 0;
  let posisi = 0;
  if (kursorSig > 0) {
    for (let i = 0; i < hasil.length; i++) {
      if (hasil[i] !== '.') hitung++;
      if (hitung === kursorSig) {
        posisi = i + 1;
        break;
      }
    }
  }
  return { teks: hasil, kursor: posisi };
}
