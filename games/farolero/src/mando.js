// Mando: jugar, moverse por menús, mapa, bolsa y diálogos, rótulos con los nombres de cada marca y vibración.
import { clamp } from './util.js';
import { MANDO, MOVIL, usa, alCambiar } from './touch.js';

const $ = (s) => document.querySelector(s);
const NOM = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vista', 'Menú', 'L3', 'R3'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3'],
};
let marca = 'xbox';
export const NOMBRE = (i) => NOM[marca][i];
export const tecla = (i) => `<kbd data-b="${i}">${NOM[marca][i]}</kbd>`;
const quien = (id) => (/054c|dualsense|dualshock|playstation|wireless controller/i.test(id) && !/xbox/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-con|pro controller/i.test(id) ? 'nin' : 'xbox');
const rotula = () => { for (const r of [document, $('#ctl').content]) for (const k of r.querySelectorAll('[data-b]')) k.textContent = NOM[marca][k.dataset.b]; const a = $('#ask kbd'); if (a) a.textContent = MANDO ? NOM[marca][0] : 'F'; };

// Zona muerta en círculo: así el mando gastado no anda solo y las diagonales no se enganchan a los ejes
const palo = (x = 0, y = 0) => { const l = Math.hypot(x, y); if (l < .17) return [0, 0]; const k = Math.min(1, (l - .17) / .78) / l; return [x * k, y * k]; };

export function mando(W, { act, lock, use, swap, pause, openMap, closeMap, map, panel, mn, resume, side }) {
  let ix = -1, antes = [], ahora = [], ejes = [], g = null, mira = null, clave = '', caja = [0, 0], zona = null, rep = 0, dir = '', corre = 0, tiron = true, qT = 0;
  const pulsa = (i) => ahora[i] && !antes[i], val = (b) => b?.value || (b?.pressed ? 1 : 0);
  // Entre varios mandos manda el último que se ha tocado: hay teclados y ratones que se anuncian como mando
  function lee() {
    const L = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected !== false); let toca = false;
    for (const p of L) { const e = ejes[p.index], b = p.buttons.map((x, i) => (i === 6 || i === 7 ? val(x) > .3 : x.pressed)), a = [...p.axes]; if (e ? (b.some((v, i) => v && !e.b[i]) || a.slice(0, 4).some((v, i) => Math.abs(v) > .5 && Math.abs(v - e.r[i]) > .3)) : b.some(Boolean)) { if (ix !== p.index) { ix = p.index; ahora = e ? e.b : b; } toca = true; } ejes[p.index] = { b, r: e ? e.r.map((v, i) => (Math.abs(a[i]) < .3 ? a[i] : v)) : a }; }
    if (!L.some((p) => p.index === ix)) ix = L.length === 1 && L[0].mapping === 'standard' ? L[0].index : -1;
    g = L.find((p) => p.index === ix) || null; antes = ahora; ahora = g ? ejes[ix].b : [];
    if (toca && g) { const m = quien(g.id); if (m !== marca) { marca = m; rotula(); } usa(false, true); }
  }
  // ---- elegir en pantalla
  const SEL = 'button,input,select', marco = (e) => e.closest('label') || e, ve = (e) => !e.disabled && e.getClientRects().length > 0 && e.id !== 'px' && e.id !== 'mapx';
  const raiz = () => (W.talking() ? $('#dlg') : W.mode === 'panel' ? $('#panel') : W.mode === 'map' ? $('#map aside') : W.mode === 'cine' ? null : $('#menu'));
  const firma = (e) => (e.id || JSON.stringify(e.dataset)), centro = (e) => { const r = marco(e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
  function pon(e, ver = true) { if (mira && mira !== e) marco(mira).classList.remove('mira'); mira = e; if (!e) return; marco(e).classList.add('mira'); clave = firma(e); if (ver) marco(e).scrollIntoView({ block: 'nearest' }); caja = centro(e); }
  function busca(r) { // tras redibujar, el mismo botón; si ya no está, el más cercano
    if (!r || !MANDO) { pon(null); zona = r; return; }
    if (mira?.isConnected && r.contains(mira) && ve(mira) && zona === r) return;
    const L = [...r.querySelectorAll(SEL)].filter(ve), vieja = zona === r; zona = r; if (!L.length) { pon(null); return; }
    if (r.id === 'dlg' || !vieja) { pon(r.id === 'panel' ? L.find((e) => e.closest('#pbody')) || L.find((e) => e.getAttribute('aria-selected') === 'true') || L[0] : L[0]); return; }
    pon(L.find((e) => firma(e) === clave) || (r.id === 'panel' || r.tagName === 'ASIDE' ? L.find((e) => e.closest('#pbody,#card') && e.id !== 'back') : null) || L.sort((a, b) => { const p = centro(a), q = centro(b); return Math.hypot(p[0] - caja[0], p[1] - caja[1]) - Math.hypot(q[0] - caja[0], q[1] - caja[1]); })[0]);
  }
  const rueda = (r, d) => { const L = [r, ...r.querySelectorAll('section,ul,article,#pbody,#mp')].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)), m = mira && L.filter((e) => e.contains(mira)).pop(); for (const e of m ? [m] : L) e.scrollTop += d; };
  function mueve(r, d) {
    if (!mira) { rueda(r, d === 'ab' ? 90 : d === 'ar' ? -90 : 0); return; }
    if (d === 'iz' || d === 'de') { const s = d === 'de' ? 1 : -1;
      if (mira.type === 'range') { mira.value = +mira.value + s * mira.step; mira.dispatchEvent(new Event('input', { bubbles: true })); mira.dispatchEvent(new Event('change', { bubbles: true })); return; }
      if (mira.tagName === 'SELECT') { const e = mira, n = clamp(e.selectedIndex + s, 0, e.options.length - 1); if (n === e.selectedIndex) return; e.selectedIndex = n; const f = () => { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }; if (e.id === 'q') { clearTimeout(qT); qT = setTimeout(f, 1200); } else f(); return; } } // la calidad recarga el juego: se espera a que termines de elegir
    const [x, y, a] = centro(mira), ho = d === 'iz' || d === 'de', s = d === 'de' || d === 'ab' ? 1 : -1; let m = 1e9, w = null;
    for (const e of r.querySelectorAll(SEL)) { if (e === mira || !ve(e)) continue; const [u, v, b] = centro(e), p = (ho ? u - x : v - y) * s; if (p < 4 || (ho ? (s > 0 ? b.left < a.right - 6 : b.right > a.left + 6) : (s > 0 ? b.top < a.bottom - 6 : b.bottom > a.top + 6))) continue; const q = ho ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), c = p + q * 2.5 + (ho ? Math.abs(v - y) : Math.abs(u - x)) * .2; if (c < m) { m = c; w = e; } }
    if (w) { pon(w); } else if (!ho) rueda(r, s * 90);
  }
  const pestana = (s) => { const L = [...document.querySelectorAll('#ptabs [data-t]')], i = L.findIndex((b) => b.getAttribute('aria-selected') === 'true'); L[(i + s + L.length) % L.length]?.click(); pon(null); zona = null; busca($('#panel')); };
  function menus(dt) {
    if (W.mode === 'cine') { if (pulsa(0)) $('#cine').click(); if (pulsa(9)) $('#cine button').click(); busca(null); return; }
    const r = raiz(), otra = zona !== r; busca(r); if (!r || !g) return; const [lx, ly] = palo(g.axes[0], g.axes[1]), ry = palo(g.axes[2], g.axes[3])[1], mp = W.mode === 'map' && !W.talking();
    if (mp) { // el palo izquierdo pasea el mapa; gatillos, cerca y lejos
      const v = map.v, z = val(g.buttons[7]) - val(g.buttons[6]); if (lx || ly || Math.abs(z) > .1) { map.fly = null; v.x += lx * 620 * dt / v.k; v.z += ly * 620 * dt / v.k; if (Math.abs(z) > .1) map.zoom(Math.exp(z * 1.7 * dt), map.w / 2, map.h / 2); map.clampV(); map.draw(); } }
    if (Math.abs(ry) > .1) rueda(r, ry * 900 * dt);
    const P = mp ? [0, 0] : [lx, ly], d = ahora[12] || P[1] < -.55 ? 'ar' : ahora[13] || P[1] > .55 ? 'ab' : ahora[14] || P[0] < -.55 ? 'iz' : ahora[15] || P[0] > .55 ? 'de' : '';
    if (otra) { dir = d; rep = .5; } // lo que ya venías pulsando no cuenta al abrir una pantalla
    if (d !== dir) { dir = d; rep = .38; if (d) mueve(r, d); } else if (d && (rep -= dt) <= 0) { rep = .11; mueve(r, d); }
    if (pulsa(0) && mira) { if (mira.tagName !== 'SELECT' && mira.type !== 'range') { const b = mira; b.click(); busca(raiz()); if (b.dataset.p && !$('#mp').hidden) { const e = [...$('#mp').querySelectorAll(SEL)].find((x) => ve(x) && x.dataset.borra === undefined); if (e) pon(e); } } return; }
    if (W.talking()) { if (pulsa(1)) W.dkey('Escape'); return; }
    if (W.mode === 'panel') { if (pulsa(1) || pulsa(9)) panel().shut(); else if (pulsa(4)) pestana(-1); else if (pulsa(5)) pestana(1); return; }
    if (W.mode === 'map') { if (pulsa(1)) map.sel ? map.pick(null) : closeMap(); else if (pulsa(8) || pulsa(9)) closeMap(); return; }
    if (pulsa(1)) { if (!$('#mp').hidden) { const b = $('#mm [aria-expanded=true]'); mn.cierra(); if (b) pon(b); return; } if (W.mode === 'pause') resume(); } else if (pulsa(9) && !$('#go').disabled) $('#go').click();
  }
  // ---- jugar
  function juega(dt, inp) {
    if (!g || !MANDO) return; const [lx, ly] = palo(g.axes[0], g.axes[1]), [rx, ry] = palo(g.axes[2], g.axes[3]);
    if (W.talking()) return; inp.x += lx; inp.y -= ly;
    if (W.player.lock) { if (Math.abs(rx) < .3) tiron = true; else if (tiron && Math.abs(rx) > .75) { tiron = false; side(Math.sign(rx)); } } else { tiron = Math.abs(rx) < .3; W.cam.yaw -= rx * (.55 + .45 * Math.abs(rx)) * 2.8 * dt * W.op.cam; }
    W.cam.pitch = clamp(W.cam.pitch + ry * 1.8 * dt * W.op.cam * (W.op.iy ? -1 : 1), -.45, 1.1);
    corre = ahora[1] ? corre + dt : 0; if (corre > .25) inp.sprint = true; if (ahora[4]) inp.guard = true;
    for (const [i, f] of BOT) if (pulsa(i)) { f(); if (!W.playing) break; }
  }
  const BOT = [[9, pause], [8, openMap], [0, use], [1, () => act('roll')], [2, () => act('heal')], [3, () => act('item')], [5, () => act('light')], [7, () => act('heavy')], [6, () => act('parry')], [11, lock], [12, () => panel().open('bolsa')], [13, () => { W.saga.next(); W.audio.cloth(); }], [14, () => swap(-1)], [15, () => swap(1)]];
  alCambiar(() => { rotula(); if (!MANDO) { pon(null); zona = null; } });
  addEventListener('gamepadconnected', () => { if (W.playing) W.toast('Pulsa cualquier botón para jugar con él', 'Mando conectado'); });
  addEventListener('gamepaddisconnected', (e) => { delete ejes[e.gamepad.index]; if (e.gamepad.index !== ix) return; ix = -1; ahora = []; if (!MANDO) return; usa(MOVIL); if (W.playing && !W.over && !W.fade) pause(); });
  // El navegador no deja sonar nada hasta que se toca la pantalla, el ratón o el teclado: un botón del mando no le vale
  const aviso = document.createElement('p'); aviso.id = 'mudo'; aviso.textContent = MOVIL ? 'Toca la pantalla una vez para que suene' : 'Pulsa una tecla o haz clic una vez para que suene'; aviso.hidden = true; document.body.append(aviso); addEventListener('keydown', () => { if (W.audio.c && W.audio.c.state !== 'running' && W.mode !== 'pause') W.audio.c.resume(); });
  let ult = performance.now(), mu = 0;
  return {
    juega, cuadro(now) { const dt = Math.min(.05, (now - ult) / 1000); ult = now; lee(); if (MANDO) { if (!W.playing || W.talking()) { menus(dt); antes = ahora; } // un botón hace una sola cosa: el que cierra un menú no pega después
       else if (zona) busca(null); } mu = MANDO && W.playing && W.audio.c?.state !== 'running' ? mu + dt : 0; aviso.hidden = mu < 1; },
    vibra(ms) { const v = g?.vibrationActuator; if (!v) return; const k = clamp(ms / 70, .25, 1); try { v.playEffect?.('dual-rumble', { duration: ms * 2.2, strongMagnitude: k * .8, weakMagnitude: k * .6 })?.catch?.(() => {}); } catch { /* sin vibración */ } },
  };
}
