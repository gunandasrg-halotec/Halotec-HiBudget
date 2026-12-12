import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

// Uji satuan. SWC dipakai agar metadata dekorator NestJS ikut dibangkitkan.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    root: './',
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
