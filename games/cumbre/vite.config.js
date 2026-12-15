import { defineConfig } from 'vite';

const PORTALS = ['crazygames', 'gamedistribution', 'poki', 'itch'];

export default defineConfig(({ mode }) => {
  const portal = PORTALS.includes(mode) ? mode : '';
  return {
  base: './',
  define: { __PORTAL__: JSON.stringify(portal) },
  build: { outDir: portal ? `web-builds/${portal}` : 'dist', emptyOutDir: true, target: 'es2020', assetsInlineLimit: 0 },
  server: { fs: { allow: ['..', '../..'] } },
  };
});
