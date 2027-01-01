// El juego como app web: se guarda entero en el móvil y arranca sin internet. Solo actúa en la compilación `build:web`, que deja window.__WEB a 1.
import type { Play } from './play';
declare const __V__: string;
declare global { interface Window { __WEB?: number } }
const N = navigator as any, SOLA = N.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches, IOS = /iPhone|iPad|iPod/.test(N.userAgent) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1);
const VIVO = 'aljarafe.vivo', CAMBIO = 'aljarafe.cambio';
export function pwa(p: Play) {
  const movil = matchMedia('(pointer: coarse)').matches, baja = () => { p.opts.q = 'baja'; try { localStorage.setItem('aljarafe.opts', JSON.stringify(p.opts)); } catch { /* modo privado */ } };
  // si la vez anterior se cerró de golpe estando a la vista, casi siempre es que al móvil le faltó memoria: se arranca con gráficos ligeros
  if (movil) { try { if (localStorage.getItem(VIVO)) baja(); const marca = () => document.hidden ? localStorage.removeItem(VIVO) : localStorage.setItem(VIVO, '1'); marca(); document.addEventListener('visibilitychange', marca); addEventListener('pagehide', () => localStorage.removeItem(VIVO)); } catch { /* modo privado */ } }
  // al volver de segundo plano iOS puede haber tirado la imagen: se recarga (la partida ya está guardada)
  let rota = false; const recarga = () => { if (rota && !document.hidden) location.reload(); }; document.addEventListener('webglcontextlost', e => { if ((e.target as Element).parentElement?.className !== 'escena') return; rota = true; if (!document.hidden && movil) baja(); setTimeout(recarga, 400); }, true); document.addEventListener('visibilitychange', () => setTimeout(recarga, 400));
  // tras girar, el tamaño bueno llega un poco tarde
  addEventListener('orientationchange', () => { for (const t of [120, 400, 900]) setTimeout(() => dispatchEvent(new Event('resize')), t); });
  for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
  let nueva = false; const di = (a: string) => { if (nueva) a = `Hay una versión nueva descargada. Cierra ${movil ? 'el juego del todo' : 'todas las ventanas y pestañas del juego (recargar no basta)'} y vuelve a abrirlo.`; a = [`Versión ${__V__}.`, a].filter(Boolean).join(' '); const pasos = IOS && !SOLA ? 'Para tenerlo como una app: en Safari, Compartir y luego «Añadir a pantalla de inicio». Ábrelo desde ese icono antes de empezar la partida.' : ''; p.web = [pasos, a].filter(Boolean).join(' '); p.bump(); };
  di(''); if (!('serviceWorker' in N)) return; N.storage?.persist?.().catch(() => { });
  const listo = () => di(SOLA || !IOS ? `Guardado en ${movil ? 'el móvil' : 'el ordenador'}: funciona sin internet.` : '');
  N.serviceWorker.addEventListener('message', ({ data: d }: MessageEvent) => { if (d?.t === 'va' && (SOLA || !IOS)) di(`Guardando el juego: ${d.p} %. No lo cierres todavía.`); else if (d?.t === 'ya') listo(); else if (d?.t === 'mal') di('No se ha podido guardar entero. Ábrelo otra vez con buena conexión.'); });
  N.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r: ServiceWorkerRegistration) => { if (r.active) listo(); 
    // hay una versión nueva entera esperando: en la portada se cambia sola (se suelta la vieja y se recarga); si ya se está jugando, se avisa y se cambia la próxima vez
    const mira = async () => { if (!r.waiting || !r.active || !N.serviceWorker.controller) return; let t = 0; try { t = +(sessionStorage.getItem(CAMBIO) ?? 0); } catch { /* modo privado */ } if (!p.started && N.onLine && Date.now() - t > 60000) { try { sessionStorage.setItem(CAMBIO, String(Date.now())); } catch { return; } di('Poniendo la versión nueva.'); if (await r.unregister()) { location.reload(); return; } } nueva = true; di(''); };
     mira(); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') setTimeout(mira, 50); }); }); r.update().catch(() => { }); }).catch(() => di('Este navegador no deja guardarlo; se puede jugar con internet.'));
}
