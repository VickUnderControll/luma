// Lo visto paseando por las calles: aspecto de cada casa anotada, del vecindario que la rodea, y pavimento, naranjos y bolardos de cada calle.
import CASAS from './casas.js';
import { Field, LAYER as Y } from './field.js';
import { NAR, BOL, VELA, MACE, AMAR, BATE } from './vias.js';
import { settleMarks } from './landmarks.js';

// ---- Casas. Colores en lineal, multiplican a la textura
const WALL = { b: [1.05, 1.05, 1.03], c: [1.04, .95, .74], o: [.98, .69, .29], n: [.95, .5, .28], r: [.6, .2, .13], s: [1, .74, .66], g: [.7, .72, .74], v: [.74, .9, .7], a: [.62, .76, .98], m: [.92, .8, .6], d: [.92, .87, .77], p: [.6, .44, .95] };
const PAINT = { b: [1.05, 1.05, 1.03], c: [1, .86, .58], o: [.92, .55, .12], n: [.8, .34, .13], r: [.5, .13, .07], s: [.9, .5, .42], g: [.42, .42, .43], v: [.12, .32, .18], a: [.12, .3, .55], m: [.7, .52, .32], d: [.8, .72, .6], p: [.36, .2, .62] };
const DOOR = { n: [.02, .02, .022], v: [.03, .1, .05], t: [.05, .14, .3], a: [.05, .14, .3], g: [.4, .41, .42], b: [.78, .78, .76], c: [.75, .66, .48], r: [.26, .04, .025], o: [.6, .35, .1] };
const IRON = { b: [.72, .72, .7], g: [.33, .34, .35], v: [.02, .09, .045], m: [.1, .05, .025], a: [.05, .12, .26], o: [.5, .32, .1], r: [.2, .05, .03] };
export const LAD = [1.42, 1.8, 1.9]; const ROJ = [1.1, .92, .82], one = [1, 1, 1];
function style(c) {
  const m = /^(.)(.)(.)(\+?)(.)(.)(.)(.*)$/.exec(c); if (!m) return null; const [, w, t, s, gate, d, up, iron, ex] = m, br = w === 'L' || w === 'l', has = (k) => ex.includes(k);
  return {
    br, wc: w === 'l' ? LAD : ROJ, tint: WALL[w] || WALL.b, worn: w === 'd', trim: t === 'L' || t === 'Q' ? ROJ : t === 'l' ? LAD : t === 'N' ? [.36, .13, .07] : PAINT[t] || PAINT.b, trimL: 'LlQ'.includes(t) ? Y.brick : Y.plaster,
    soc: s === '0' ? null : s === 'Z' ? [Y.azulejo, one] : s === 'K' ? [Y.white, [.05, .052, .055], 60] : s === 'G' ? [Y.stone, [.9, .9, .92], 95] : s === 'M' ? [Y.white, [.72, .7, .66], 70] : s === 'N' ? [Y.white, [.36, .13, .07], 105] : s === 'Q' || s === 'L' ? [Y.brick, ROJ] : s === 'l' ? [Y.brick, LAD] : [Y.plaster, PAINT[s] || PAINT.g],
    door: DOOR[d] || null, wood: d === 'm', none: d === '-', gate: !!gate, up: 'Bbwrptn'.includes(up) ? up : '', iron: IRON[iron] || null, q: has('q'), k: has('k'), awn: has('T'), shop: has('S'), arch: has('A'), pil: has('P'), bal: has('Y'), tapia: has('F'), low: has('W'), dos: has('2'), rot: has('R'),
  };
}
const N = [], G = new Map(), CE = 48, cell = (x, z) => Math.floor(x / CE) * 4096 + Math.floor(z / CE);
for (const t of CASAS.trim().split(/\s+/)) { const [x, z, c] = t.split(','), s = style(c); if (!s) continue; const n = { x: +x, z: +z, st: -2, s, b: { ...s, awn: false, shop: false, arch: false, tapia: false, own: false } }; s.own = true; N.push(n); const k = cell(n.x, n.z); (G.get(k) || G.set(k, []).get(k)).push(n); }
const COMMON = N.filter((n) => !n.s.tapia && !n.s.arch);
// la suya si se anotó; si no, fachada de una de las siete anotadas más próximas y huecos y herrajes de otra, antes las de su misma calle y sin contar las de al lado, que se verían repetidas; lejos de todas, una cualquiera del pueblo
export function casa(p, seed, F) {
  let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } x /= p.length; z /= p.length; const L = [], st = F ? F.road(x, z).n : -1;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const n of G.get(cell(x + i * CE, z + j * CE)) || []) { const d = Math.hypot(n.x - x, n.z - z); if (d < 1.2) return n.s; if (d < 95 && !n.s.tapia) { if (n.st === -2) n.st = F ? F.road(n.x, n.z).n : -1; L.push([st >= 0 && n.st === st ? d : d + 40, n]); } }
  const h = Math.imul(seed + 7, 2654435761) >>> 8; if (L.length > 2) { L.sort((a, b) => a[0] - b[0]); const far = L.filter((q) => Math.hypot(q[1].x - x, q[1].z - z) > 13), P = far.length > 3 ? far : L, n = Math.min(7, P.length), o = P[(h >>> 9) % n][1].b; return { ...P[h % n][1].b, door: o.door, wood: o.wood, none: o.none, gate: o.gate, up: o.up, iron: o.iron }; } return COMMON[h % COMMON.length].b;
}

// Casas que el Catastro da por una planta y en la foto de la fachada tienen dos: se suben, y se levanta la medianera que queda al aire
function subir(J) {
  for (const C of Object.values(J.C)) for (const v of C.v || []) {
    if (v[2] !== 1) continue; const p = v[10], w = v[12]; let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i] / 50 / p.length; z += p[i + 1] / 50 / p.length; }
    let n = null; for (let i = -1; i <= 1 && !n; i++) for (let j = -1; j <= 1 && !n; j++) n = (G.get(cell(x + i * 2, z + j * 2)) || []).find((q) => q.s.dos && Math.hypot(q.x - x, q.z - z) < 1.2) || null; if (!n) continue;
    const h0 = v[0], U = []; v[0] = Math.max(h0, 620) + v[7] % 5 * 14; v[2] = 2;
    for (let i = 0; i < p.length; i += 2) { // tramos del contorno sin pared: dan a un vecino
      const j = (i + 2) % p.length, ax = p[i], az = p[i + 1], dx = p[j] - ax, dz = p[j + 1] - az, l = Math.hypot(dx, dz), T = []; if (l < 8) continue; const on = (a, b) => { const t = ((a - ax) * dx + (b - az) * dz) / l; return Math.abs((a - ax) * dz - (b - az) * dx) / l < 6 ? t : NaN; };
      for (let k = 0; k < w.length; k += 6) { if (w[k + 4] === 2) continue; const a = on(w[k], w[k + 1]), b = on(w[k + 2], w[k + 3]); if (a === a && b === b) T.push([Math.max(0, Math.min(a, b)), Math.min(l, Math.max(a, b))]); }
      T.sort((a, b) => a[0] - b[0]); let c = 0; const add = (a, b) => { if (b - a > 12) U.push(Math.round(ax + dx * a / l), Math.round(az + dz * a / l), Math.round(ax + dx * b / l), Math.round(az + dz * b / l), 2, h0 - 20); }; for (const [a, b] of T) { add(c, a); c = Math.max(c, b); } add(c, l);
    }
    for (let k = w.length - 6; k >= 0; k -= 6) if (w[k + 4] === 2) w.splice(k, 6); w.push(...U);
  }
}

// ---- Calles
// Añade a los datos del pueblo los naranjos y bolardos de esas calles. La llaman el hilo principal y los obreros: da siempre lo mismo.
export function dress(J, F) {
  if (J.dressed) return; J.dressed = true; subir(J); const at = (x, z) => J.C[Math.floor((x - J.o[0]) / J.cs) + '_' + Math.floor((z - J.o[1]) / J.cs)];
  const near = (x, z, r, f) => { const S = new Set([at(x - r, z - r), at(x + r, z - r), at(x - r, z + r), at(x + r, z + r)]); for (const c of S) if (c && f(c)) return true; return false; };
  const wall = (x, z, r) => near(x, z, r, (c) => (c.v || []).some((v) => { const w = v[12]; for (let i = 0; i < w.length; i += 6) { if (w[i + 4] === 2) continue; const a = w[i] / 100, b = w[i + 1] / 100, vx = w[i + 2] / 100 - a, vz = w[i + 3] / 100 - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1e-9))); if (Math.hypot(x - a - vx * t, z - b - vz * t) < r) return true; } return false; }));
  const hit = (x, z, k, r) => near(x, z, r, (c) => (c[k] || []).some((q) => Math.hypot(q[0] / 100 - x, q[1] / 100 - z) < r)), zone = (x, z) => Field.inBox(x, z, 12) || J.zones.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 3 || (q.at && Math.hypot(q.at[0] - x, q.at[1] - z) < 6));
  const along = (R, step, off, f) => { let acc = 0; for (let i = 2; i + 5 < R.length; i += 3) { const ax = R[i] / 100, az = R[i + 1] / 100, ra = R[i + 2] / 100, bx = R[i + 3] / 100, bz = R[i + 4] / 100, rb = R[i + 5] / 100, l = Math.hypot(bx - ax, bz - az); if (l < .01) continue; const tx = (bx - ax) / l, tz = (bz - az) / l; for (let d = step - acc % step; d < l; d += step) for (const s of [-1, 1]) { const h = ra + (rb - ra) * d / l + off; f(ax + tx * d - tz * s * h, az + tz * d + tx * s * h, tx, tz, s); } acc += l; } };
  J.roads.forEach((R) => {
    const n = R[1] < 0 ? '' : J.names[R[1]], T = NAR.find((q) => q[0].test(n)); if (!n || R[0] === 0 || R[0] === 3) return; const own = (x, z, o) => { const r = F.road(x, z); return Math.abs(r.d - o) < .12 && J.names[r.n] === n && F.urb(x, z) > 2; };
    if (T) along(R, T[1], .55, (x, z) => { const pal = T[2] === 4 && z > T[3]; if (own(x, z, .55) && !zone(x, z) && !wall(x, z, 1.15) && !hit(x, z, 'a', 3.4) && !hit(x, z, 'l', 1.6) && !hit(x, z, 'c', 1.35) && !hit(x, z, 'z', 4)) (at(x, z).a ||= []).push([Math.round(x * 100), Math.round(z * 100), pal ? 190 : 104 + Math.abs(Math.round(x * 7 + z * 13)) % 26, pal ? 4 : 0]); });
    if (BOL.test(n)) along(R, 2.1, .2, (x, z) => { if (own(x, z, .2) && !zone(x, z) && !wall(x, z, .62) && !hit(x, z, 'a', 1) && !hit(x, z, 'l', 1) && !hit(x, z, 'o', 1.4) && !hit(x, z, 'z', 2.6)) (at(x, z).o ||= []).push([Math.round(x * 100), Math.round(z * 100)]); });
  });
  // enseres: qué toca en cada punto sale de sus coordenadas, así los hilos coinciden
  const M = settleMarks(F).filter((m) => m.solid?.length || m.free).map((m) => [m.x, m.z, Math.max(m.free ? Math.hypot(...m.free) : 0, ...(m.solid || []).map(([u, v, w, d = w]) => Math.hypot(u, v) + Math.hypot(w, d))) + 1]), H = (x, z, k) => { const h = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(z * 4) * 78.233 + k * 37.719) * 43758.5453; return h - Math.floor(h); };
  const libre = (x, z, r) => !zone(x, z) && F.urb(x, z) > 2 && !wall(x, z, r) && !hit(x, z, 'a', r + .75) && !hit(x, z, 'l', r + .5) && !hit(x, z, 'o', r + .3) && !hit(x, z, 'c', r + 2) && !hit(x, z, 'b', r + 1) && !hit(x, z, 'k', r + 2.4) && !hit(x, z, 'z', r + 2.6) && !hit(x, z, 'j', r + .9) && !M.some(([a, b, q]) => Math.hypot(a - x, b - z) < q);
  const ang = (x, z) => Math.atan2(-x, z), pon = (x, z, a, t, q) => at(x, z) && (at(x, z).j ||= []).push([Math.round(x * 100), Math.round(z * 100), Math.round(a * 1000), t, q]);
  J.roads.forEach((R) => {
    const n = R[1] < 0 ? '' : J.names[R[1]]; if (!n || R[0] === 0 || R[0] === 3) return; const own = (x, z, o) => { const r = F.road(x, z); return Math.abs(r.d - o) < .12 && J.names[r.n] === n && F.urb(x, z) > 2; };
    if (MACE.test(n)) along(R, 13, .75, (x, z, tx, tz) => { if (H(x, z, 1) < .6 && own(x, z, .75) && libre(x, z, .7)) pon(x, z, ang(tx, tz), 0, Math.floor(H(x, z, 2) * 60)); });
    if (VELA.test(n)) along(R, 5.5, 1.35, (x, z) => { if (H(x, z, 3) < .3 && own(x, z, 1.35) && libre(x, z, 1.25)) pon(x, z, H(x, z, 4) * 6, 5, Math.floor(H(x, z, 5) * 60)); });
    along(R, 9, .38, (x, z, tx, tz, s) => { const h = H(x, z, 6), q = Math.floor(H(x, z, 7) * 60); if (h > .15 || !own(x, z, .38)) return; if (h < .055) { if (libre(x, z, .4)) pon(x, z, ang(-tx * s, -tz * s), 2, q); } else if (h < .085) { if (libre(x, z, .2) && R[0] === 1) pon(x, z, ang(tx, tz), 4, q); } else if (h < .115) { if (libre(x, z, .45)) pon(x, z, ang(tx, tz), 6, q); } else if (libre(x, z, .5)) pon(x, z, ang(tz * s, -tx * s), 11, q); });
    along(R, 7, -.42, (x, z, tx, tz, s) => { if (H(x, z, 8) < .06 && own(x, z, -.42) && F.road(x, z).r > 1.9 && libre(x, z, .5)) pon(x, z, ang(tx * s, tz * s), 1, Math.floor(H(x, z, 9) * 60)); });
    along(R, 24, -.2, (x, z, tx, tz) => { if (own(x, z, -.2) && !zone(x, z)) pon(x, z, ang(tx, tz), 8, 0); });
    if (AMAR.test(n)) along(R, 3, .085, (x, z, tx, tz, s) => { if ((s > 0 || H(R[2], R[3], 10) < .5) && own(x, z, .085) && !zone(x, z)) pon(x, z, ang(tx, tz), 9, 0); });
    if (BATE.test(n)) along(R, 5.4, -1, (x, z, tx, tz, s) => { if (own(x, z, -1) && F.road(x, z).r > 2.6 && !zone(x, z) && !hit(x, z, 'z', 4)) pon(x, z, Math.atan2(-tx * s, tz * s), 10, 0); });
    let c = 11; for (let i = 2; i + 5 < R.length; i += 3) { const ax = R[i] / 100, az = R[i + 1] / 100, vx = R[i + 3] / 100 - ax, vz = R[i + 4] / 100 - az, l = Math.hypot(vx, vz); for (; c < l; c += 26) { const x = ax + vx * c / l, z = az + vz * c / l, o = (H(x, z, 11) - .5) * 1.4; if (F.urb(x, z) > 2 && !zone(x, z)) pon(x - vz / l * o, z + vx / l * o, H(x, z, 12) * 3, 7, 0); } c -= l; }
  });
  for (const C of Object.values(J.C)) for (const q of C.z || []) { const x = q[0] / 100, z = q[1] / 100, a = q[2] / 1000, w = q[3] / 100, tx = Math.sin(a), tz = Math.cos(a); for (const s of [-1, 1]) { const X = x - tz * s * (w + .4) - tx * s * 2.5, Z = z + tx * s * (w + .4) - tz * s * 2.5, d = F.road(X, Z).d; if (d > .12 && d < 1.2 && F.urb(X, Z) > 2 && !zone(X, Z) && !wall(X, Z, .35) && !hit(X, Z, 'a', 1) && !hit(X, Z, 'l', .5) && !hit(X, Z, 'j', .6) && !hit(X, Z, 'o', .3) && !M.some(([e, b, q]) => Math.hypot(e - X, b - Z) < q)) pon(X, Z, ang(-tx * s, -tz * s), 3, 0); } }
}
