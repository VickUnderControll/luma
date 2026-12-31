// El juego como app web: se guarda entero en el móvil y arranca sin internet. Solo actúa en la compilación `build:web`, que deja window.__WEB a 1.
import { MOVIL } from './touch.js';
const SOLA = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches, IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const APP = SOLA;
export function pwa(canvas) {
  // al volver de segundo plano iOS puede haber tirado la imagen: se recarga (la partida ya está guardada)
  let rota = false; const recarga = () => { if (rota && !document.hidden) location.reload(); }; canvas.addEventListener('webglcontextlost', () => { rota = true; setTimeout(recarga, 400); }); document.addEventListener('visibilitychange', () => setTimeout(recarga, 400));
  // tras girar, el tamaño bueno llega un poco tarde
  addEventListener('orientationchange', () => { for (const t of [120, 400, 900]) setTimeout(() => dispatchEvent(new Event('resize')), t); });
  for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  const el = document.createElement('p'); el.id = 'web'; el.setAttribute('aria-live', 'polite'); document.querySelector('#mm nav').after(el);
  const di = (a) => { const pasos = IOS && !SOLA ? 'Para tenerlo como una app: en Safari, Compartir y luego «Añadir a pantalla de inicio». Ábrelo desde ese icono antes de empezar la partida.' : ''; el.textContent = [pasos, a].filter(Boolean).join(' '); el.hidden = !el.textContent; };
  di(''); if (!('serviceWorker' in navigator)) return; navigator.storage?.persist?.().catch(() => {});
  const listo = () => di(SOLA || !IOS ? `Guardado en ${MOVIL ? 'el móvil' : 'el ordenador'}: funciona sin internet.` : '');
  navigator.serviceWorker.addEventListener('message', ({ data: d }) => { if (d?.t === 'va' && (SOLA || !IOS)) di(`Guardando el juego: ${d.p} %. No lo cierres todavía.`); else if (d?.t === 'ya') listo(); else if (d?.t === 'mal') di('No se ha podido guardar entero. Ábrelo otra vez con buena conexión.'); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { if (r.active) listo(); r.update().catch(() => {}); }).catch(() => di('Este navegador no deja guardarlo; se puede jugar con internet.'));
}
