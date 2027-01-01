// Controles táctiles: palanca flotante a la izquierda, cámara arrastrando a la derecha y botones en arco para el pulgar.
import { clamp } from './util.js';
import { IT } from './iconos.js';

export const NATIVE = !!window.Capacitor?.isNativePlatform?.();
// Puntero principal táctil = móvil o tableta. `?movil` lo fuerza para probar en el PC.
export const MOVIL = NATIVE || matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('movil');
// gráficos y archivos ligeros: el móvil, y también la versión web aunque se abra en un PC
export const LIGERO = MOVIL || !!window.__WEB;
// Con qué se juega ahora mismo. Empieza por lo que es el aparato y cambia solo con lo que se use de verdad: dedo, o teclado, ratón y mando
export let TOUCH = MOVIL, MANDO = false; const oyen = [];
export const alCambiar = (f) => oyen.push(f);
export function usa(dedo, mando = false) { if (TOUCH === dedo && MANDO === mando) return; TOUCH = dedo; MANDO = mando; viste(); for (const f of oyen) f(dedo); }
const viste = () => { document.body.classList.toggle('touch', TOUCH || MOVIL); document.body.classList.toggle('mando', MANDO); document.body.classList.toggle('dedo', TOUCH); }; viste();
addEventListener('pointerdown', (e) => usa(e.pointerType === 'touch' || (e.pointerType === 'pen' && MOVIL)), true);
addEventListener('keydown', (e) => { if (/^(Key|Digit|Arrow|Space|Shift|Tab)/.test(e.code)) usa(false); }, true);

const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const BTN = [
  ['light', 'Ataque ligero', ico('<path d="M20 3 9.5 13.5M20 3l-1 4.5L11 15.5M20 3l-4.5 1L7.5 12M6.5 11l6.5 6.5M8.5 15 4 19.5"/>')],
  ['heavy', 'Ataque fuerte', ico('<path d="M12 2.5 9.8 6v8.5h4.4V6zM7 14.5h10M12 14.5V21M10.5 21h3"/><path d="M4 9.5C3 6.5 4 4 6 2.8M20 9.5c1-3 0-5.5-2-6.7"/>')],
  ['roll', 'Rodar', ico('<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7M17.5 2.5v4.2h-4.2"/>')],
  ['heal', 'Curarse', ico('<path d="M10 3h4M10.8 3v5L6.5 15.5A3.6 3.6 0 0 0 9.7 21h4.6a3.6 3.6 0 0 0 3.2-5.5L13.2 8V3M8 14.5h8"/>') + '<b></b>'],
  ['lock', 'Fijar al jefe', ico('<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>')],
  ['guard', 'Cubrirse', ico('<path d="M12 2.8 19 5v6.2c0 4.8-3 8.2-7 10-4-1.8-7-5.2-7-10V5z"/>')],
  ['parry', 'Desviar', ico('<path d="M10 3.2 16 5v5.4c0 3.8-2.4 6.6-6 8.2-3.6-1.6-6-4.4-6-8.2V5z"/><path d="M18.5 5.5 21.5 3M19 10h3M18.5 14.5 21.5 17"/>')],
  ['item', 'Usar objeto', ico('<path d="M9 7h6l1.2 9H7.8zM10 7V4h4v3M8 16h8v3H8z"/>') + '<b></b>'],
  ['otro', 'Cambiar de objeto', ico('<path d=""/>')],
  ['swap', 'Cambiar de arma', ico('<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/>')],
  ['bag', 'Bolsa y diario', ico('<path d="M5 9h14l1 11H4zM9 9V7a3 3 0 0 1 6 0v2"/>')],
  ['pause', 'Pausa', ico('<path d="M9 5v14M15 5v14"/>')],
];
const R = 54, RUN = 1.35; // radio de la palanca en px y a partir de dónde se corre

export function touchControls(W, { act, lock, pause, swap, bag }) {
  const el = document.createElement('div'); el.id = 'touch'; el.hidden = true;
  el.innerHTML = '<div id="stick"><i></i></div>' + BTN.map(([k, n, s]) => `<button type="button" data-k="${k}" aria-label="${n}">${s}</button>`).join('');
  document.body.append(el);
  const stick = el.querySelector('#stick'), knob = stick.firstChild, heal = el.querySelector('[data-k=heal]'), lk = el.querySelector('[data-k=lock]'), num = heal.querySelector('b'), it = el.querySelector('[data-k=item]'), itn = it.querySelector('b'); let gd = null;
  const mv = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, cams = new Map();
  const drop = () => { mv.id = null; mv.x = mv.y = 0; stick.className = ''; stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
  const release = () => { drop(); cams.clear(); gd = null; for (const b of el.querySelectorAll('.on')) b.classList.remove('on'); };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); const b = e.target.closest('button'), k = b?.dataset.k;
    if (k) { b.classList.add('on'); if (k === 'pause') { pause(); return; } if (k === 'bag') { release(); bag(); return; } if (k === 'lock') lock(); else if (k === 'swap') swap(1); else if (k === 'otro') { W.saga.next(); W.audio.cloth(); }  else if (k === 'guard') gd = e.pointerId; else act(k); }
    el.setPointerCapture(e.pointerId);
    if (!k && e.clientX < innerWidth * .45 && mv.id === null) {
      mv.id = e.pointerId; mv.ox = clamp(e.clientX, R + 8, innerWidth); mv.oy = clamp(e.clientY, R + 8, innerHeight - R - 8); stick.className = 'on'; stick.style.left = mv.ox + 'px'; stick.style.top = mv.oy + 'px'; move(e);
    } else cams.set(e.pointerId, { x: e.clientX, y: e.clientY, b });
  });
  const move = (e) => {
    let dx = e.clientX - mv.ox, dy = e.clientY - mv.oy; const d = Math.hypot(dx, dy) || 1, far = R * 1.8;
    if (d > far) { mv.ox += dx / d * (d - far); mv.oy += dy / d * (d - far); stick.style.left = mv.ox + 'px'; stick.style.top = mv.oy + 'px'; dx *= far / d; dy *= far / d; } // la base sigue al dedo
    const m = Math.min(d, far) / R, k = m < .14 ? 0 : Math.min(1, m); mv.x = dx / (m * R) * k; mv.y = -dy / (m * R) * k; mv.run = m > RUN;
    stick.classList.toggle('run', mv.run); const v = Math.min(m, 1.15) * R / Math.hypot(dx, dy || 1e-6); knob.style.transform = `translate(${dx * v}px,${dy * v}px)`;
  };
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId === mv.id) { move(e); return; }
    const c = cams.get(e.pointerId); if (!c) return; // también se gira la cámara sin soltar un botón
    if (W.player.lock) W.side((e.clientX - c.x) * 1.6);
    const v = W.op.cam; W.cam.yaw -= (e.clientX - c.x) * .0056 * v; W.cam.pitch = clamp(W.cam.pitch + (e.clientY - c.y) * .0042 * v * (W.op.iy ? -1 : 1), -.45, 1.1); c.x = e.clientX; c.y = e.clientY;
  });
  const up = (e) => { if (e.pointerId === mv.id) drop(); if (e.pointerId === gd) gd = null; const c = cams.get(e.pointerId); if (c) { c.b?.classList.remove('on'); cams.delete(e.pointerId); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault());
  // Con la app en segundo plano se pausa y se sueltan los dedos
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); if (W.playing) pause(); } });
  let fl = -1, on = null, ic = -1, ver = false; alCambiar(() => { el.hidden = !ver || !TOUCH; release(); }); const ot = el.querySelector('[data-k=otro]'); let iq = null, oq = null; // el botón enseña el objeto que se va a usar y el pequeño, el siguiente
  const dibuja = (b, k) => { const v = b.querySelector('svg'); if (k) v.innerHTML = `<path d="${IT[k]}"/>`; v.classList.remove('gira'); void v.getBoundingClientRect(); v.classList.add('gira'); };
  return {
    el, release,
    show(v) { ver = v; el.hidden = !v || !TOUCH; if (el.hidden) release(); },
    read(inp) { if (gd !== null) inp.guard = true; if (mv.id === null) return; inp.x += mv.x; inp.y += mv.y; if (mv.run) inp.sprint = true; },
    hud(p) { if (p.flask !== fl) { fl = p.flask; num.textContent = fl; heal.classList.toggle('off', !fl); } if (p.lock !== on) { on = p.lock; lk.classList.toggle('act', on); } const n = W.saga.item ? W.saga.s.it[W.saga.item] : 0; const a = W.saga.item, z = W.saga.luego; if (a !== iq) { iq = a; dibuja(it, a); } if (z !== oq) { oq = z; ot.hidden = !z; dibuja(ot, z); } if (n !== ic) { ic = n; itn.textContent = n; it.classList.toggle('off', !n); } },
  };
}
export const buzz = (ms) => { if (buzz.no) return; if (MANDO) { buzz.mando?.(ms); return; } if (!TOUCH) return; try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };
