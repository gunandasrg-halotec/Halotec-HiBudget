/**
 * Penjaga US-71 (NFR-06): teks yang tampil kepada pengguna tidak memuat kode acuan dokumen.
 * Komentar dan berkas uji dikecualikan karena ketertelusuran di kode tetap diperlukan.
 * Bidang `cerita` pada menu hanyalah data penelusuran, tidak dirender.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const POLA = /\b(?:FR|NFR|BR|K|RUL|SRS|US|PB|API|ENT|CALC|Q)-\d+/;

function berkas(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) return berkas(jalur);
    return /\.tsx?$/.test(nama) && !/\.test\.tsx?$/.test(nama) ? [jalur] : [];
  });
}

function tanpaKomentar(isi: string): string {
  return isi
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('teks layar tanpa kode acuan (US-71)', () => {
  it('tidak ada kode acuan pada string atau teks JSX di apps/web/src', () => {
    const temuan: string[] = [];
    for (const jalur of berkas(join(__dirname))) {
      tanpaKomentar(readFileSync(jalur, 'utf8'))
        .split('\n')
        .forEach((baris, i) => {
          if (/\bcerita:/.test(baris)) return;
          if (POLA.test(baris)) temuan.push(`${jalur}:${i + 1}: ${baris.trim()}`);
        });
    }
    expect(temuan).toEqual([]);
  });
});
