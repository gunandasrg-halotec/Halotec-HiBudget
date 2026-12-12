// Menandai hasil build kedua sebagai modul ES, agar Node dan bundler membacanya
// sebagai ESM meski paket induknya CommonJS (dipakai apps/api).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
writeFileSync(path.join(akar, 'dist', 'esm', 'package.json'), '{\n  "type": "module"\n}\n');
