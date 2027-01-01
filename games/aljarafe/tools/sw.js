// Guarda el juego entero y lo sirve sin red. LISTA y VERSION las pone tools/web.py al compilar.
const VERSION = '__VERSION__', LISTA = __LISTA__, CAJA = 'aljarafe-' + VERSION, INDICE = '__indice';
const url = (p) => new URL(p, self.registration.scope).href;
const avisa = async (m) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage(m); };
async function trae(p) { let e; for (let i = 0; i < 4; i++) { try { const r = await fetch(url(p), { cache: 'no-cache' }); if (r.ok) return r; e = new Error(p + ' ' + r.status); } catch (x) { e = x; } await new Promise((k) => setTimeout(k, 500 * (i + 1))); } throw e; }
// de una versión a otra solo se bajan los archivos que cambian; si se cortó a medias, sigue por donde iba
async function guarda() {
  const caja = await caches.open(CAJA), viejas = []; for (const n of await caches.keys()) if (n.startsWith('aljarafe-') && n !== CAJA) { const c = await caches.open(n), i = await c.match(url(INDICE)); if (i) viejas.push([c, await i.json()]); }
  const total = LISTA.reduce((s, f) => s + f[2], 0); let hecho = 0, ult = -1; const cola = [...LISTA];
  const uno = async () => { for (let f; (f = cola.shift());) { const [p, h, n] = f; if (!(await caja.match(url(p)))) { let r = null; for (const [c, i] of viejas) if (i[p] === h) { r = await c.match(url(p)); if (r) break; } await caja.put(url(p), r || await trae(p)); } hecho += n; const q = Math.floor(hecho / total * 100); if (q !== ult) { ult = q; avisa({ t: 'va', p: q }); } } };
  await Promise.all([1, 2, 3, 4, 5].map(uno)); await caja.put(url(INDICE), new Response(JSON.stringify(Object.fromEntries(LISTA.map(([p, h]) => [p, h])))));
}
self.addEventListener('install', (e) => e.waitUntil(guarda().catch(async (x) => { await avisa({ t: 'mal' }); throw x; })));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('aljarafe-') && n !== CAJA) await caches.delete(n); await self.clients.claim(); await avisa({ t: 'ya' }); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(CAJA), r = await c.match(e.request.mode === 'navigate' ? url('./') : u.origin + u.pathname); return r || fetch(e.request); })());
});
