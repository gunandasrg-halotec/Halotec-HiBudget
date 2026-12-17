/**
 * Penjaga US-79 (K-51): teks yang dibaca pengguna memakai Target Penjualan, Penjualan, dan
 * Penerimaan Kas — bukan "Anggaran Pendapatan", "Pendapatan", atau "omzet". Yang diperiksa
 * adalah literal string dan teks JSX di `apps/web/src`, `apps/api/src` (termasuk pesan server,
 * judul ekspor, dan catatan audit baru), dan `packages/shared/src`; komentar, nama pengenal,
 * dan berkas uji dikecualikan. "Pendapatan Lain" serta "Pendapatan & Beban Lain" (akun 8/9)
 * tetap dipakai. Baris yang sengaja mempertahankan istilah lama (mis. membaca berkas lama)
 * ditandai `legacy-istilah-ok`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const AKAR = [
  resolve(__dirname),
  resolve(__dirname, '../../api/src'),
  resolve(__dirname, '../../../packages/shared/src'),
];

const ISTILAH_LAMA = /(?<![A-Za-z])(?:omzet|pendapatan)(?![A-Za-z])/gi;
const DIIZINKAN = /pendapatan(?:\s*&\s*beban)?\s+lain/gi;
const PENGENAL = /^[A-Za-z0-9_\-/.]+$/; // kunci, rute, atau jalur berkas — bukan kalimat

function berkas(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) return berkas(jalur);
    if (!/\.tsx?$/.test(nama) || /\.(test|e2e-spec)\.tsx?$/.test(nama)) return [];
    return /uji-bantu/.test(nama) ? [] : [jalur];
  });
}

function teksTampil(jalur: string): { teks: string; baris: number; sumber: string }[] {
  const isi = readFileSync(jalur, 'utf8');
  const sf = ts.createSourceFile(jalur, isi, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const baris = isi.split('\n');
  const hasil: { teks: string; baris: number; sumber: string }[] = [];
  const catat = (node: ts.Node, teks: string) => {
    const n = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
    hasil.push({ teks, baris: n + 1, sumber: baris[n] ?? '' });
  };
  const jalan = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      catat(node, node.text);
    else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))
      catat(node, node.text);
    else if (ts.isJsxText(node)) catat(node, node.text);
    ts.forEachChild(node, jalan);
  };
  jalan(sf);
  return hasil;
}

describe('istilah penjualan (US-79, K-51)', () => {
  it('teks layar, ekspor, dan pesan server tidak memuat omzet / Anggaran Pendapatan / Pendapatan', () => {
    const temuan: string[] = [];
    for (const akar of AKAR) {
      for (const jalur of berkas(akar)) {
        for (const t of teksTampil(jalur)) {
          const teks = t.teks.trim();
          if (!teks || PENGENAL.test(teks) || /legacy-istilah-ok/.test(t.sumber)) continue;
          if (ISTILAH_LAMA.test(teks.replace(DIIZINKAN, ''))) {
            temuan.push(`${jalur}:${t.baris}: ${teks.replace(/\s+/g, ' ').slice(0, 120)}`);
          }
          ISTILAH_LAMA.lastIndex = 0;
        }
      }
    }
    expect(temuan).toEqual([]);
  });
});
