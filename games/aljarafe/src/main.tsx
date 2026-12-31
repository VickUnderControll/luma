import { render } from 'preact';
import '@fontsource/alegreya-sans/latin-400.css'; import '@fontsource/alegreya-sans/latin-700.css'; import '@fontsource/alegreya-sans/latin-800.css'; import '@fontsource/alegreya-sc/latin-700.css'; import '@fontsource/alegreya-sc/latin-800.css';
import './ui/style.css';
import { FOTOS_URL } from './assets/fotos'; import { ICONS_URL } from './assets/icons';
import { Play } from './play'; import { store } from './store'; import { App } from './ui/app'; import { neighbours } from './ui/map'; import { pwa } from './pwa';
document.documentElement.style.setProperty('--atlas', `url(${ICONS_URL})`); document.documentElement.style.setProperty('--fotos', `url(${new URL(FOTOS_URL, document.baseURI).href})`);
function boot(d: any) { if (d?.s && typeof d.s === 'string') store.hot = d.s; const p = new Play(); p.g.neighbours = neighbours; p.g.refresh(); (window as any).juego = p; window.claude?.hot?.snapshot?.(() => ({ s: p.g.save() })); const el = document.getElementById('app')!; el.textContent = ''; render(<App p={p} />, el); if (window.__WEB) pwa(p); }
const h = window.claude?.hot; if (h?.ready) h.ready(boot); else boot(h?.data ?? {});
