import { defineConfig } from 'vite';

// prepare.mjs가 만든 src/를 묶어 dist/로 내보내요. dist/는 ait build가 .ait로 포장해요.
export default defineConfig({
  root: 'src',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
