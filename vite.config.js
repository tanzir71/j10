import { defineConfig } from 'vite';
// GitHub Pages serves main + /docs, from a subfolder, so every path is relative.
export default defineConfig({ base: './', worker: { format: 'es' }, build: { outDir: 'docs', emptyOutDir: true, target: 'esnext', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 }, server: { open: true } });
