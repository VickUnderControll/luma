// Escenas: el principio, los tres finales, los créditos y las fotos. La cámara recorre la plaza de verdad mientras se lee; todo se puede saltar.
import { groundH } from './stage.js';
import { FINALES } from './historia2.js';
import { clamp, ss } from './util.js';

const $ = (s) => document.querySelector(s);
// c, d: cámara y punto al que mira, al empezar y al acabar el plano · n: noche · al: cuánto ha amanecido · s: segundos
const PROLOGO = [
  { c: [26, 24, 46, 0, 2, 0], d: [15, 13, 32, 0, 2, 0], n: 0, s: 8, say: 'En este pueblo había doce farolas grandes y un hombre que las encendía todas las tardes.' },
  { c: [9.5, 2.2, 12, 0, 3.2, -4], d: [6.5, 1.8, 9, 0, 3.4, -4], n: 1, s: 8, say: 'Una noche se apagaron las doce. Hubo quien lo vio, y hubo quien prometió no contarlo.' },
  { c: [-9, 1.3, 4, 1.6, 1.5, -3], d: [-6.4, 1.1, 1.5, 1.6, 1.7, -3], n: 1, s: 8, say: 'Desde entonces cada plaza tiene su guardián, y por las calles andan los que se quedaron a oscuras.' },
  { c: [2.6, 1.9, 27.5, -1.7, 1.2, 22], d: [.2, 1.7, 25.4, -1.7, 1.35, 21], n: .35, s: 8, say: 'Tú has despertado aquí, con un farol en la mano y olor a aceite. No te acuerdas de nada más.' },
];
const FIN = {
  alba: [{ c: [4.5, 1.7, 8, 0, 3.4, -4], d: [6, 2.4, 11, 0, 3.6, -4], n: .9, al: 0, s: 9 }, { c: [-8, 1.6, 9, 2, 1.8, -2], d: [-10, 2.2, 12, 2, 2, -2], n: .45, al: .25, s: 10 }, { c: [14, 9, 26, 0, 2, 0], d: [26, 22, 44, 0, 4, 0], n: 0, al: .8, s: 10 }, { c: [30, 27, 50, 0, 4, -6], d: [38, 40, 70, 0, 6, -30], n: 0, al: 1, s: 10 }],
  noche: [{ c: [4.5, 1.7, 8, 0, 3.4, -4], d: [3.4, 1.6, 6, 0, 3.6, -4], n: .5, al: 0, s: 9 }, { c: [-8, 1.6, 9, 2, 1.8, -2], d: [-6, 1.5, 7, 2, 1.8, -2], n: 1, al: 0, s: 10 }, { c: [22, 18, 36, 0, 2, 0], d: [28, 27, 48, 0, 2, 0], n: 1, al: 0, s: 10 }, { c: [1.5, 1.7, 26, -1.7, 1.6, 10], d: [-1, 1.7, 29, -1.7, 1.6, 10], n: 1, al: 0, s: 9 }],
  reparto: [{ c: [4.5, 1.7, 8, 0, 3.4, -4], d: [6.4, 2.6, 12, 0, 3.6, -4], n: .9, al: 0, s: 9 }, { c: [-9, 1.6, 10, 2, 1.8, -2], d: [-6, 1.8, 6, 2, 2.4, -4], n: .4, al: .4, s: 10 }, { c: [12, 8, 24, 0, 2, 0], d: [24, 22, 42, 0, 4, 0], n: 0, al: .9, s: 10 }, { c: [30, 27, 50, 0, 4, -6], d: [38, 40, 70, 0, 6, -30], n: 0, al: 1, s: 10 }],
};
export const CREDITOS = [
  ['El Farolero', ''], ['Idea, fotos y dirección', 'Un vecino del pueblo'], ['Programación, modelado, texto y sonido', 'Hecho con Claude Code'],
  ['El pueblo', 'Edificios: Dirección General del Catastro\nCalles y plazas: © colaboradores de OpenStreetMap (ODbL)\nRelieve y ortofoto: MDT y PNOA, © Instituto Geográfico Nacional (CC BY 4.0)'],
  ['Personajes', 'Adaptados de «Lowpoly PBR Knight Armour», de soidev, y «Treeman», de bumstrum (CC BY 4.0)\nAnimaciones: Quaternius (CC0)'], ['Motor', 'Three.js (MIT)'],
  ['Lo que es verdad y lo que no', 'Las calles, las plazas y las alturas de las casas son las de verdad.\nLos guardianes, los vecinos, el aljibe, la bodega, la almazara y la Esfera son inventados.'], ['Para quien deja una luz encendida', 'por si viene alguien'],
];
export const creditos = () => CREDITOS.map(([a, b], i) => (i ? `<h3>${a}</h3>${b.split('\n').map((l) => `<p>${l}</p>`).join('')}` : `<h2>${a}</h2>`)).join('');

export function cine(W, { camera, stage, render, resume }) {
  const el = $('#cine'), tx = el.querySelector('p'), roll = el.querySelector('.roll'), skip = el.querySelector('button'); let L = null, i = 0, t = 0, end = null, hold = 0;
  const y = (x, z) => groundH(x, z);
  function show() { const s = L[i]; t = 0; tx.classList.remove('on'); setTimeout(() => { if (L?.[i] === s) { tx.textContent = s.say || ''; tx.classList.toggle('on', !!s.say); } }, i ? 450 : 900); if (s.n !== undefined) stage.setNight(s.n); }
  function play(shots, done) { L = shots; i = 0; end = done; hold = 0; W.mode = 'cine'; W.playing = false; W.freeKeys(); W.grabbed = false; if (document.pointerLockElement) document.exitPointerLock(); W.touch?.show(false); $('#menu').hidden = true; $('#hud').hidden = true; el.hidden = false; roll.hidden = true; roll.innerHTML = ''; tx.hidden = false; tx.textContent = ''; stage.piso = 0; stage.setNight(shots[0].n ?? 0, true); stage.alba = 0; W.audio.theme(1); show(); }
  function stop() { const f = end; L = null; end = null; el.hidden = true; tx.classList.remove('on'); W.audio.theme(0); f?.(); }
  function titles(done) { L = [{ ...L.at(-1), c: L.at(-1).d, say: '', s: 1e9 }]; i = 0; t = 0; end = done; tx.hidden = true; roll.hidden = false; roll.innerHTML = `<div>${creditos()}</div>`; const d = roll.firstChild, h = d.scrollHeight + innerHeight; const dur = Math.max(22, h / 46); d.animate([{ transform: `translateY(${innerHeight}px)` }, { transform: `translateY(${-d.scrollHeight}px)` }], { duration: dur * 1000, easing: 'linear', fill: 'forwards' }); L[0].s = dur; }
  const next = () => { if (!L) return; if (++i >= L.length) { i = L.length - 1; stop(); } else show(); };
  skip.onclick = () => { if (!L || performance.now() - hold < 300) return; hold = performance.now(); stop(); };
  function frame(dt) {
    if (!L) return; const s = L[i], P = s.d || s.c; t += dt; const k = s.s > 60 ? 0 : ss(0, 1, clamp(t / s.s, 0, 1)) * .55 + clamp(t / s.s, 0, 1) * .45, m = (a) => s.c[a] + (P[a] - s.c[a]) * k, g = y(0, 0); camera.position.set(m(0), Math.max(m(1) + g, y(m(0), m(2)) + .5), m(2)); camera.lookAt(m(3), m(4) + g, m(5));
    if (s.al !== undefined) stage.alba += (s.al - stage.alba) * Math.min(1, dt * .35); if (t > s.s - .5) tx.classList.remove('on'); if (t > s.s) next();
  }
  addEventListener('keydown', (e) => { if (!L || e.repeat) return; if (e.code === 'Escape') skip.click(); else if (['KeyF', 'Space', 'Enter'].includes(e.code) && roll.hidden && t > .7) { e.preventDefault(); next(); } });
  el.addEventListener('click', (e) => { if (e.target !== skip && L && roll.hidden && t > .7) next(); });
  // ---- principio y finales
  W.prologo = () => play(PROLOGO, () => { stage.setNight(0); $('#hud').hidden = false; W.cam.at.set(0, 0, 0); resume(); W.saga.s.start = 1; W.saga.save(); W.title?.('I. El que no se acuerda'); });
  W.final = (k, done) => { const F = FINALES[k], S = FIN[k].map((s, j) => ({ ...s, say: F.say[j] })); W.player.pos.set(-1.7, y(-1.7, 22), 22); W.boss.show?.(false); play(S, () => { L = S; titles(() => { stage.alba = 0; stage.setNight(0, true); $('#hud').hidden = false; done(); W.ending?.(k); resume(); }); el.hidden = false; W.mode = 'cine'; W.audio.theme(2); }); };
  // ---- fotos del Retratista: se encuadra desde el trípode y se guarda en el álbum
  const key = (n) => `farolero-f${W.slot}-${n}`; W.fotos = () => Array.from({ length: 8 }, (_, n) => localStorage.getItem(key(n)));
  W.foto = (o, n, m) => { const P = camera.position.clone(), Q = camera.quaternion.clone(), f = camera.fov, v = W.player.rig.root, was = v.visible, hy = y(o.x, o.z) + 1.6; v.visible = false; if (o.g) o.g.visible = false; camera.position.set(o.x, hy, o.z); camera.fov = m[3] || 62; camera.updateProjectionMatrix(); camera.lookAt(m[0], y(m[0], m[1]) + m[2], m[1]); camera.updateMatrixWorld(); render(); const c = document.createElement('canvas'), g = c.getContext('2d'), s = W.canvas, w = 480, h = 300, r = Math.max(w / s.width, h / s.height); c.width = w; c.height = h; g.filter = 'sepia(.35) contrast(1.06)'; g.drawImage(s, (w - s.width * r) / 2, (h - s.height * r) / 2, s.width * r, s.height * r);
    v.visible = was; if (o.g) o.g.visible = true; camera.fov = f; camera.updateProjectionMatrix(); camera.position.copy(P); camera.quaternion.copy(Q); W.audio.shutter?.(); const u = c.toDataURL('image/jpeg', .74); try { localStorage.setItem(key(n), u); } catch { /* sin sitio: la foto solo se enseña */ } const p = $('#foto'); p.querySelector('img').src = u; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); };
  return { play, frame, get on() { return !!L; }, get i() { return i; }, next, stop };
}
