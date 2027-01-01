import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5199, strictPort: true }, build: { target: 'es2022', assetsInlineLimit: 200000, chunkSizeWarningLimit: 9000 }, esbuild: { jsx: 'automatic', jsxImportSource: 'preact' } });
