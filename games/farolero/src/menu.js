// Menú de inicio y de pausa: partidas, opciones, controles y créditos.
import { slot, slotKey } from './quest.js';
import { creditos } from './cine.js';
import { TOUCH, MANDO, buzz } from './touch.js';
import { TIEMPOS } from './clima.js';

const $ = (s) => document.querySelector(s), OK = 'farolero-op', BASE = { gen: .8, mus: .8, fx: 1, cam: 1, iy: false, sh: 1, vib: true, pis: true, hora: 'siete', cli: 'cambia' };
export const horas = (t = 0) => (t < 3600 ? `${Math.max(1, Math.round(t / 60))} min` : `${Math.floor(t / 3600)} h ${Math.round(t % 3600 / 60)} min`);
const leer = (n) => { try { return JSON.parse(localStorage.getItem(slotKey(n))); } catch { return null; } };

export function menu(W, { stage }) {
  let op = { ...BASE }; try { op = { ...op, ...JSON.parse(localStorage.getItem(OK)) }; } catch { /* de fábrica */ } W.op = op; W.slot = slot();
  const pg = $('#mp'), nav = $('#mm nav'); let cur = null;
  const aplica = () => { W.audio.vol({ gen: op.gen, mus: op.mus, fx: op.fx }); buzz.no = !op.vib; hora(); }, guarda = () => { try { localStorage.setItem(OK, JSON.stringify(op)); } catch { /* sin almacenamiento */ } };
  const hora = W.hora = () => { const ok = W.saga && Object.keys(W.saga.s.fins || {}).length, h = ok ? op.hora : 'siete'; stage.piso = h === 'noche' ? .82 : 0; stage.alba = h === 'dia' ? .85 : 0; if (!W.fight) stage.setNight(0); };
  const barra = (k, n, a = 0, b = 1, s = .05) => `<label><span>${n}</span><input type="range" data-o="${k}" min="${a}" max="${b}" step="${s}" value="${op[k]}"><output>${Math.round(op[k] * 100)} %</output></label>`, marca = (k, n) => `<label class="ck"><input type="checkbox" data-o="${k}" ${op[k] ? 'checked' : ''}><span>${n}</span></label>`;
  const P = {
    part: () => `<h2>Partidas</h2>${[1, 2, 3].map((n) => { const p = leer(n), s = p?.s, d = Object.keys(p?.done || {}).length, mia = n === W.slot; return `<article class="${mia ? 'on' : ''}"><div><b>Partida ${n}${mia ? ', la que tienes abierta' : ''}</b><p>${p ? `${s?.act || 'Recién empezada'}<br>${s?.pct || 0} % completado, nivel ${1 + Object.values(s?.lv || {}).reduce((a, b) => a + b, 0)}, ${d} de 20 guardianes${s?.sta?.t ? `, ${horas(s.sta.t)}` : ''}` : 'Vacía'}</p></div><div class="row">${mia ? '' : `<button type="button" data-abre="${n}">${p ? 'Abrir' : 'Empezar aquí'}</button>`}${p ? `<button type="button" class="ghost" data-borra="${n}">Borrar</button>` : ''}</div></article>`; }).join('')}<p class="mut">El juego se guarda solo. Al abrir otra partida se vuelve a cargar el pueblo.</p>`,
    ops: () => `<h2>Opciones</h2><h3>Sonido</h3>${barra('gen', 'Volumen general')}${barra('mus', 'Música')}${barra('fx', 'Efectos')}<h3>Cámara</h3>${barra('cam', 'Velocidad', .3, 2.5, .1)}${barra('sh', 'Temblor con los golpes')}${marca('iy', 'Invertir arriba y abajo')}<h3>Juego</h3><div id="selx"></div><label><span>Tiempo</span><select data-o="cli">${TIEMPOS.map(([k, n]) => `<option value="${k}" ${op.cli === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${marca('pis', 'Mostrar consejos mientras juegas')}${TOUCH || MANDO ? marca('vib', 'Vibración') : ''}${W.saga && Object.keys(W.saga.s.fins || {}).length ? `<label><span>Hora del pueblo</span><select data-o="hora">${[['siete', 'Las siete menos uno'], ['dia', 'De mañana'], ['noche', 'Noche cerrada']].map(([k, n]) => `<option value="${k}" ${op.hora === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}${TOUCH ? '' : '<div class="row"><button type="button" class="ghost" data-full>Pantalla completa</button></div>'}`,
    ctl: () => `<h2>Controles</h2>${$('#ctl').innerHTML}`,
    cre: () => `<div class="cre">${creditos()}</div>`,
  };
  const df = $('#df').closest('label'), q = $('#q').closest('label'), caja = document.createElement('div'); caja.append(df, q);
  function abre(k) { cur = cur === k ? null : k; pg.hidden = !cur; caja.remove(); if (cur) { pg.innerHTML = P[cur](); pg.scrollTop = 0; pg.querySelector('#selx')?.replaceWith(caja); } for (const b of nav.querySelectorAll('[data-p]')) b.setAttribute('aria-expanded', b.dataset.p === cur); }
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) abre(b.dataset.p); });
  pg.addEventListener('input', (e) => { const k = e.target.dataset.o; if (!k) return; op[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value; const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = `${Math.round(op[k] * 100)} %`; guarda(); aplica(); });
  pg.addEventListener('change', (e) => { if (e.target.dataset.o === 'fx' || e.target.dataset.o === 'gen') { W.audio.start(); W.audio.pick(); } });
  pg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.full !== undefined) { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()?.catch?.(() => {}); return; }
    const n = +(b.dataset.abre || b.dataset.borra); if (b.dataset.abre) { W.saga?.save(); localStorage.setItem('farolero-slot', n); location.reload(); return; }
    if (b.dataset.borra) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Borrar del todo'; return; } localStorage.removeItem(slotKey(n)); for (let i = 0; i < 8; i++) localStorage.removeItem(`farolero-f${n}-${i}`); if (n === W.slot) { W.borrada = true; location.reload(); return; } cur = null; abre('part'); }
  });
  aplica(); return { abre: (k) => { if (cur !== k) abre(k); }, cierra: () => { if (cur) abre(cur); }, aplica, hora };
}
