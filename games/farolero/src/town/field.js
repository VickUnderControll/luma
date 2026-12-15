import { cobbled } from './vias.js';
// Terreno del pueblo como función: relieve, calzadas, aceras y plazas. Lo comparten el hilo principal (pisar, chocar) y el que levanta la geometría.
export const LAYER = Object.fromEntries(['plaster', 'brick', 'roof', 'asphalt', 'pave', 'cobble', 'slab', 'soil', 'grass', 'sheet', 'stone', 'wood', 'door', 'rooms', 'roomsl', 'blind', 'azulejo', 'flat', 'white', 'shop'].map((k, i) => [k, i]));
export const BOX = { x0: -17.6, x1: 12.6, z0: -19, z1: 26.5 }; // la plaza hecha a mano
export const KERB = .12;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const plazaRoad = (z) => 0.28 * ss(2, 17, z) - .15 * (1 - ss(-17, -9, z));
const smin = (a, b, k) => { if (k < .05) return Math.min(a, b); const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const CELL = 32;

export class Field {
  constructor(J) {
    this.J = J; [this.x0, this.z0] = J.o; const { w, h, d } = J.dem; this.w = w; this.h = h;
    const un = (a, k) => { const o = new Float32Array(w * h); for (let j = 0; j < h; j++) { let v = 0; for (let i = 0; i < w; i++) { v += a[j * w + i]; o[j * w + i] = v * k; } } return o; };
    this.dem = un(d, .01); this.urbG = un(J.urb, 1);
    const S = []; this.grid = new Map(); this.kinds = [];
    J.roads.forEach((R, id) => { const [k, n] = R; for (let i = 2; i + 5 < R.length; i += 3) S.push(R[i] / 100, R[i + 1] / 100, R[i + 2] / 100, R[i + 3] / 100, R[i + 4] / 100, R[i + 5] / 100, id, k, n); });
    this.S = Float32Array.from(S); const Ns = this.S.length / 9; this.joints(Ns);
    const put = (g, x0, z0, x1, z1, v) => { for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) { const q = (i + 500) * 1000 + j + 500; (g.get(q) || g.set(q, []).get(q)).push(v); } };
    for (let i = 0; i < Ns; i++) { const s = this.S, q = i * 9, m = Math.max(s[q + 2], s[q + 5]) + 13; put(this.grid, Math.min(s[q], s[q + 3]) - m, Math.min(s[q + 1], s[q + 4]) - m, Math.max(s[q], s[q + 3]) + m, Math.max(s[q + 1], s[q + 4]) + m, i); }
    this.areas = J.areas.map(([k, name, sport, ...p]) => { const q = Float32Array.from(p, (v) => v / 100); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); } return { k, name, sport, p: q, x0, z0, x1, z1 }; });
    this.aGrid = new Map(); this.areas.forEach((a, i) => put(this.aGrid, a.x0 - 3, a.z0 - 3, a.x1 + 3, a.z1 + 3, i)); this.out = { da: 99, dc: 99, d: 99, id: -1, k: 0, n: -1, path: 99, x: 0, z: 0, tx: 1, tz: 0, r: 3 }; this.best = new Float64Array(64);
  }
  // qué tramos son de adoquín y dónde muere una calle contra otra de distinto firme: la que muere se corta en el borde de la que sigue
  joints(n) {
    const s = this.S, N = this.J.names, cb = this.cb = new Uint8Array(n), c0 = this.c0 = new Float32Array(n), c1 = this.c1 = new Float32Array(n), M = new Map();
    for (let i = 0; i < n; i++) { const q = i * 9, k = s[q + 7]; if (k === 0 || k === 3) { cb[i] = 2; continue; } cb[i] = cobbled(N[s[q + 8]] || '', k, (s[q] + s[q + 3]) / 2, (s[q + 1] + s[q + 4]) / 2) ? 1 : 0; const nm = s[q + 8] < 0 ? -9 - s[q + 6] : s[q + 8]; for (const e of [0, 3]) { const w = Math.round(s[q + e] * 5) + '_' + Math.round(s[q + e + 1] * 5); (M.get(w) || M.set(w, []).get(w)).push([i, e, nm, s[q + e + 2]]); } }
    for (const L of M.values()) { if (L.length < 3) continue; const c = new Map(); for (const e of L) c.set(e[2], (c.get(e[2]) || 0) + 1); for (const [i, e, nm] of L) { if (c.get(nm) > 1) continue; let r = 0; for (const o of L) if (c.get(o[2]) > 1 && cb[o[0]] !== cb[i]) r = Math.max(r, o[3]); if (r) (e ? c1 : c0)[i] = r; } }
  }
  static key(x, z) { return (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500; }
  bil(g, x, z) { const u = Math.max(0, Math.min(this.w - 1.001, (x - this.x0) / 8)), v = Math.max(0, Math.min(this.h - 1.001, (z - this.z0) / 8)), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * this.w + i; return (g[q] * (1 - a) + g[q + 1] * a) * (1 - b) + (g[q + this.w] * (1 - a) + g[q + this.w + 1] * a) * b; }
  // cota sin aceras: el MDT, que se funde con la calzada medida de la plaza
  ground(x, z) { const d = Math.hypot(Math.max(-18 - x, x - 13, 0), Math.max(-20 - z, z - 27, 0)); if (d < 14) return plazaRoad(z); const h = this.bil(this.dem, x, z); if (d > 60) return h; const k = ss(14, 60, d); return h * k + plazaRoad(z) * (1 - k); }
  urb(x, z) { return this.bil(this.urbG, x, z); } // metros hacia dentro del casco (+) o fuera (-)
  // calzada más próxima: d<0 dentro; las esquinas entre calles distintas se redondean
  road(x, z) {
    const o = this.out, L = this.grid.get(Field.key(x, z)), s = this.S; o.d = o.da = o.dc = 99; o.id = -1; o.n = -1; o.path = 99; if (!L) return o; const B = this.best; let nb = 0; // B: id, d, tx, tz
    for (const i of L) {
      const q = i * 9, vx = s[q + 3] - s[q], vz = s[q + 4] - s[q + 1], l2 = vx * vx + vz * vz || 1e-9, t = Math.max(0, Math.min(1, ((x - s[q]) * vx + (z - s[q + 1]) * vz) / l2)), px = s[q] + vx * t, pz = s[q + 1] + vz * t, d = Math.hypot(x - px, z - pz) - (s[q + 2] + (s[q + 5] - s[q + 2]) * t), id = s[q + 6];
      if (s[q + 7] === 0) { if (d < o.path) o.path = d; continue; }
      if (this.cb[i] < 2 && d < 14) { let e = d; const a0 = this.c0[i], a1 = this.c1[i]; if (a0 || a1) { const l = Math.sqrt(l2); if (a0) e = Math.max(e, a0 - t * l); if (a1) e = Math.max(e, a1 - (1 - t) * l); } if (this.cb[i]) { if (e < o.dc) o.dc = e; } else if (e < o.da) o.da = e; }
      if (d < o.d) { const l = Math.sqrt(l2); o.d = d; o.id = id; o.k = s[q + 7]; o.n = s[q + 8]; o.x = px; o.z = pz; o.tx = vx / l; o.tz = vz / l; o.r = s[q + 2] + (s[q + 5] - s[q + 2]) * t; }
      if (d < 6) { let j = 0; while (j < nb && B[j * 4] !== id) j++; if (j === nb) { if (nb > 14) continue; nb++; B[j * 4] = id; B[j * 4 + 1] = 99; } if (d < B[j * 4 + 1]) { const l = Math.sqrt(l2); B[j * 4 + 1] = d; B[j * 4 + 2] = vx / l; B[j * 4 + 3] = vz / l; } }
    }
    if (nb > 1) { let d = o.d; for (let j = 0; j < nb; j++) if (B[j * 4] !== o.id) d = Math.min(d, smin(o.d, B[j * 4 + 1], 4.5 * Math.abs(o.tx * B[j * 4 + 3] - o.tz * B[j * 4 + 2]))); o.raw = o.d; o.d = d; } else o.raw = o.d;
    return o;
  }
  // distancia con signo a un polígono (negativa dentro)
  static poly(p, x, z) { let d = 1e9, c = false; const n = p.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const ax = p[j], az = p[j + 1], vx = p[i] - ax, vz = p[i + 1] - az, wx = x - ax, wz = z - az, t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz || 1e-9))), ex = wx - vx * t, ez = wz - vz * t; d = Math.min(d, ex * ex + ez * ez); if ((p[i + 1] > z) !== (az > z) && x < (ax - p[i]) * (z - p[i + 1]) / (az - p[i + 1]) + p[i]) c = !c; } d = Math.sqrt(d); return c ? -d : d; }
  areaAt(x, z, kinds) { const L = this.aGrid.get(Field.key(x, z)); if (L) for (const i of L) { const a = this.areas[i]; if ((!kinds || kinds.includes(a.k)) && x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && Field.poly(a.p, x, z) < 0) return a; } return null; }
  static inBox(x, z, m = 0) { return x > BOX.x0 - m && x < BOX.x1 + m && z > BOX.z0 - m && z < BOX.z1 + m; }
  lift(x, z) { return KERB * ss(-14, -2, this.urb(x, z)); }
  // cota pisable
  y(x, z) { const g = this.ground(x, z), r = this.road(x, z); return r.d < 0 && r.k !== 3 ? g : g + this.lift(x, z); }
}
