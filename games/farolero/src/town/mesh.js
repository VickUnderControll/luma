// Levanta la geometría de un trozo de 64 m: suelo, fachadas, tejados, tapias y mobiliario fijo. Corre en un worker; no usa three.
import { Field, LAYER as Y, BOX, KERB, plazaRoad } from './field.js';
import { marks, isCut } from './landmarks.js';
import './temples.js';
import { skin } from './skins.js';
import { casa, LAD } from './calles.js';
import { paving, FLOR, sinRaya, cobbled } from './vias.js';
import { enser, parabolica, vado, tiestos, buganvilla, termo, tendedero, sombrajo, cestas } from './enseres.js';
import './sites.js';
import earcut from 'three/src/extras/lib/earcut.js';

const SC = { plaster: [2.6, 2.6], brick: [1.05, 1.05], roof: [1.15, 1.7], asphalt: [5, 5], pave: [2.4, 2.4], cobble: [2, 2], slab: [2.4, 2.4], soil: [4, 4], grass: [2.2, 2.2], sheet: [2, 2], stone: [2, 2], wood: [.9, 2], door: [1, 1], rooms: [1, 1], roomsl: [1, 1], blind: [.5, .5], azulejo: [.56, .56], flat: [4, 4], white: [1, 1], shop: [1, 1] };
const SX = [], SY = []; for (const k in Y) { SX[Y[k]] = 1 / SC[k][0]; SY[Y[k]] = 1 / SC[k][1]; }
const W1 = [1, 1, 1], WHITE = [1.05, 1.05, 1.03], IRON = [.012, .013, .015], FRAME = [.48, .45, .39], ALU = [.62, .63, .64], BROWN = [.10, .05, .025];
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => { let s = 0; for (const q of a) s += q[0]; let v = r() * s; for (const q of a) if ((v -= q[0]) < 0) return q[1]; return a[0][1]; };

class Buf { // 36 bytes por vértice
  constructor(ox, oz) { this.ox = ox; this.oz = oz; this.n = 0; this.m = 0; this.grow(8192); this.I = new Uint32Array(16384); this.st(Y.plaster, W1); }
  grow(c) { const o = this.F, b = this.B; this.F = new Float32Array(c * 6); this.B = new Uint8Array(c * 12); if (o) { this.F.set(o); this.B.set(b); } this.cap = c; }
  st(layer, c = W1, rough = 128, metal = 0, em = 0, ao = 255) { this.L = layer; const q = (v) => Math.min(255, Math.round(Math.sqrt(v / 2) * 255)); this.c0 = q(c[0]); this.c1 = q(c[1]); this.c2 = q(c[2]); this.ro = rough; this.me = metal; this.em = em; this.ao = ao; return this; } // rugosidad 128 = la de la textura
  v(x, y, z, nx, ny, nz, u, w, h) {
    if (this.n >= this.cap) this.grow(this.cap * 2); const f = this.F, b = this.B, i = this.n * 6, j = this.n * 12; f[i] = x - this.ox; f[i + 1] = y; f[i + 2] = z - this.oz; f[i + 3] = u; f[i + 4] = w; f[i + 5] = h;
    b[j] = nx * 127 + 128; b[j + 1] = ny * 127 + 128; b[j + 2] = nz * 127 + 128; b[j + 3] = 0; b[j + 4] = this.c0; b[j + 5] = this.c1; b[j + 6] = this.c2; b[j + 7] = this.ao; b[j + 8] = this.L; b[j + 9] = this.ro; b[j + 10] = this.me; b[j + 11] = this.em; return this.n++;
  }
  t(a, b, c) { if (this.m + 3 > this.I.length) { const o = this.I; this.I = new Uint32Array(o.length * 2); this.I.set(o); } this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
}
// Marco de fachada: x a lo largo, y cota absoluta, z hacia la calle
class Face {
  constructor(B, a, b, g) { this.B = B; const dx = b[0] - a[0], dz = b[1] - a[1], l = this.len = Math.hypot(dx, dz); this.ax = a[0]; this.az = a[1]; this.tx = dx / l; this.tz = dz / l; this.nx = this.tz; this.nz = -this.tx; this.g = g; }
  p(x, y, z, nx, ny, nz, u, w) { const X = this.ax + this.tx * x + this.nx * z, Z = this.az + this.tz * x + this.nz * z; return this.B.v(X, y, Z, this.tx * nx + this.nx * nz, ny, this.tz * nx + this.nz * nz, u, w, y - this.g); }
  // rectángulo frontal; uv en metros, o [u0,u1,v0,v1] explícitas
  rect(x0, y0, x1, y1, z = 0, uv) { if (x1 - x0 < .004 || y1 - y0 < .004) return; const L = this.B.L, a = SX[L], b = SY[L], U0 = uv ? uv[1] : -x0 * a, U1 = uv ? uv[0] : -x1 * a, V0 = uv ? uv[2] : y0 * b, V1 = uv ? uv[3] : y1 * b; this.B.q(this.p(x0, y0, z, 0, 0, 1, U0, V0), this.p(x0, y1, z, 0, 0, 1, U0, V1), this.p(x1, y1, z, 0, 0, 1, U1, V1), this.p(x1, y0, z, 0, 0, 1, U1, V0)); }
  poly(pts, z = 0) { const L = this.B.L, a = SX[L], b = SY[L], i = pts.map(([x, y]) => this.p(x, y, z, 0, 0, 1, -x * a, y * b)); for (let k = 1; k < i.length - 1; k++) this.B.t(i[0], i[k + 1], i[k]); }
  side(x, y0, y1, z0, z1, s) { const L = this.B.L, a = SX[L], b = SY[L], i = [this.p(x, y0, z0, s, 0, 0, z0 * a, y0 * b), this.p(x, y1, z0, s, 0, 0, z0 * a, y1 * b), this.p(x, y1, z1, s, 0, 0, z1 * a, y1 * b), this.p(x, y0, z1, s, 0, 0, z1 * a, y0 * b)]; s < 0 ? this.B.q(i[0], i[1], i[2], i[3]) : this.B.q(i[0], i[3], i[2], i[1]); }
  flat(x0, x1, y, z0, z1, s) { const L = this.B.L, a = SX[L], b = SY[L], i = [this.p(x0, y, z0, 0, s, 0, -x0 * a, z0 * b), this.p(x1, y, z0, 0, s, 0, -x1 * a, z0 * b), this.p(x1, y, z1, 0, s, 0, -x1 * a, z1 * b), this.p(x0, y, z1, 0, s, 0, -x0 * a, z1 * b)]; s > 0 ? this.B.q(i[0], i[1], i[2], i[3]) : this.B.q(i[0], i[3], i[2], i[1]); }
  // caja apoyada en la pared: x,y centro; z0..z1 vuelo. f: caras (1 lados, 2 arriba, 4 abajo)
  box(x, y, z0, z1, w, h, f = 7) { const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2; this.rect(a, c, b, d, z1); if (f & 1) { this.side(a, c, d, z0, z1, -1); this.side(b, c, d, z0, z1, 1); } if (f & 2) this.flat(a, b, d, z0, z1, 1); if (f & 4) this.flat(a, b, c, z0, z1, -1); }
}

const LADR = LAD; const DOORC = [[.09, .035, .015], [.05, .02, .01], [.03, .07, .04], [.16, .08, .03], [.02, .03, .06], [.45, .43, .4]];

export function buildChunk(J, F, ci, cj, lod, o = {}) {
  const cs = J.cs, ox = J.o[0] + ci * cs, oz = J.o[1] + cj * cs, B = new Buf(ox, oz), C = J.C[ci + '_' + cj] || {}, hi = lod === 0, T = { Face, lathe, lantern, SX, SY, F };
  ground(B, F, ox, oz, cs, hi, C, J);
  for (const v of C.v || []) if (!isCut(v)) house(B, F, v, hi, o, T);
  if (hi) cables(B, C.v || []);
  marks(B, F, ox, oz, cs, hi, T);
  for (const t of C.t || []) wall(B, F, t, hi, T, o.tiles);
  if (C.z) for (const z of C.z) zebra(B, F, z);
  if (C.l) for (const l of C.l) { lamp(B, F, l, hi); if (hi && l[3] === 0) { const q = F.road(l[0] / 100, l[1] / 100); if (q.n >= 0 && q.d < 3 && FLOR.test(J.names[q.n])) cestas(B, T, l[0] / 100, l[1] / 100, F.y(l[0] / 100, l[1] / 100), Math.atan2(q.tz, q.tx)); } }
  for (const [x, z] of C.o || []) bollard(B, F, x / 100, z / 100, hi);
  if (hi) { for (const b of C.b || []) bench(B, F, b); for (const [x, z, , k] of C.a || []) if (k === 0 || k === 1 || k === 4) pit(B, F, x / 100, z / 100); }
  for (const k of C.k || []) bins(B, F, k, hi);
  for (const q of C.j || []) enser(B, T, q, hi);
  const n = B.n; let y0 = 1e9, y1 = -1e9, e = 32; for (let i = 0; i < n * 6; i += 6) { const y = B.F[i + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; e = Math.max(e, Math.abs(B.F[i] - cs / 2), Math.abs(B.F[i + 2] - cs / 2)); }
  return { V: B.F.slice(0, n * 6), D: B.B.slice(0, n * 12), I: n > 65535 ? B.I.slice(0, B.m) : Uint16Array.from(B.I.subarray(0, B.m)), n, y0, y1, e };
}

// ---- Suelo: rejilla de 1 m (2 m de lejos) recortada por calzada, plazas, parques…
function ground(B, F, ox, oz, cs, hi, C, J) {
  { // base: el campo y los patios, con el color de la ortofoto
    const n = 8, s = cs / n, id = []; B.st(Y.soil, W1); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = ox + i * s, z = oz + j * s, e = 2, hx = F.ground(x - e, z) - F.ground(x + e, z), hz = F.ground(x, z - e) - F.ground(x, z + e), l = Math.hypot(hx, 2 * e, hz); id.push(B.v(x, F.ground(x, z) - (Field.inBox(x, z, 9) ? .9 : .05), z, hx / l, 2 * e / l, hz / l, x * SX[Y.soil], z * SY[Y.soil], 0)); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; B.q(id[a], id[a + n + 1], id[a + n + 2], id[a + 1]); }
  }
  const s = hi ? 1 : 2, n = cs / s, w = n + 1, N = w * w, R = new Float32Array(N), P = new Float32Array(N).fill(9), G = new Float32Array(N).fill(9), A = new Float32Array(N).fill(9), Wt = new Float32Array(N).fill(9), T = new Float32Array(N).fill(9), Bx = new Float32Array(N), Lf = new Float32Array(N), H = new Float32Array(N), K = new Uint8Array(N), Un = new Float32Array(N), Cb = new Float32Array(N), St = new Int16Array(N);
  const near = F.areas.filter((a) => a.x1 > ox - 2 && a.x0 < ox + cs + 2 && a.z1 > oz - 2 && a.z0 < oz + cs + 2); let any = near.length > 0;
  const dst = { plaza: P, park: G, grass: G, albero: A, pitch: T, water: Wt, cemetery: P, parking: P };
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const q = j * w + i, x = ox + i * s, z = oz + j * s, r = F.road(x, z); R[q] = r.k === 3 ? 90 : r.d; K[q] = r.k; Cb[q] = r.dc < 4 ? -r.da : 9; { const e = r.d < 7 && r.n >= 0 ? paving(J.names[r.n]) : 0; St[q] = e ? e * 64 + ((Math.round(Math.atan2(r.tz, r.tx) / (Math.PI / 2) * 60) + 240) % 60) : 0; } let path = Math.min(r.path, r.k === 3 ? r.d : 99); Un[q] = F.urb(x, z); H[q] = F.ground(x, z); Lf[q] = KERB * Math.max(0, Math.min(1, (Un[q] + 14) / 12)); Bx[q] = Math.max(BOX.x0 - x, x - BOX.x1, BOX.z0 - z, z - BOX.z1);
    for (const a of near) { const D = dst[a.k]; if (D && x > a.x0 - 9 && x < a.x1 + 9 && z > a.z0 - 9 && z < a.z1 + 9) D[q] = Math.min(D[q], Field.poly(a.p, x, z)); }
    A[q] = Math.min(A[q], path); if (R[q] < 12) any = true; if (path < 3) any = true;
  }
  if (!any) return;
  // recorta un polígono convexo por un campo escalar; devuelve [dentro (<0), fuera]
  const D = 12, lerp = (a, b, t) => { const o = new Array(D); for (let k = 0; k < D; k++) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
  const cut = (p, k, c = 0) => { const I = [], O = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = a[k] - c, v = b[k] - c; (u < 0 ? I : O).push(a); if ((u < 0) !== (v < 0)) { const m = lerp(a, b, u / (u - v)); I.push(m); O.push(m); } } return [I.length > 2 ? I : null, O.length > 2 ? O : null]; };
  // vértice: x z h lift road plaza park albero pitch water box adoquín
  const nrm = (x, z) => { const hx = F.ground(x - 1.5, z) - F.ground(x + 1.5, z), hz = F.ground(x, z - 1.5) - F.ground(x, z + 1.5), l = Math.hypot(hx, 3, hz); return [hx / l, 3 / l, hz / l]; };
  const emit = (p, L, up, rot, th) => { const a = SX[L], b = SY[L], tc = th ? Math.cos(th) : 1, ts = th ? Math.sin(th) : 0, id = p.map((q) => { const m = hi ? nrm(q[0], q[1]) : [0, 1, 0]; return B.v(q[0], q[2] + (up ? q[3] : 0), q[1], m[0], m[1], m[2], (rot ? (q[0] + q[1]) * .7071 : th ? q[0] * tc + q[1] * ts : q[0]) * a, (rot ? (q[1] - q[0]) * .7071 : th ? q[1] * tc - q[0] * ts : q[1]) * b, 0); }); for (let k = 1; k < id.length - 1; k++) B.t(id[0], id[k + 1], id[k]); };
  const cR = [1, 1, 1], cS = [1.15, 1.08, 1], cA = [1.3, 1.17, 1.02], calle = (p) => { const [c, a] = p.some((v) => v[11] < 0) ? cut(p, 11) : [null, p]; if (c) { B.st(Y.cobble, cA); emit(c, Y.cobble, false); } if (a) { B.st(Y.asphalt, cR); emit(a, Y.asphalt, false); } };
  const cell = (p) => {
    let q = p, i; if (p.some((v) => v[10] < 0)) { [i, q] = cut(p, 10); if (!q) return; }
    const urb = q[0][3] > .001;
    if (q.some((v) => v[4] < 0)) { [i, q] = cut(q, 4); if (i) { calle(i);
      if (q && urb) { const e = []; for (const v of i) if (Math.abs(v[4]) < 1e-4) e.push(v); if (e.length === 2) { const [u, v] = e, l = Math.hypot(v[0] - u[0], v[1] - u[1]); if (l > .02) { const c = i.reduce((s, m) => [s[0] + m[0] / i.length, s[1] + m[1] / i.length], [0, 0]); let nx = (v[1] - u[1]) / l, nz = -(v[0] - u[0]) / l, fl = false; if ((c[0] - u[0]) * nx + (c[1] - u[1]) * nz < 0) { nx = -nx; nz = -nz; fl = true; } B.st(Y.stone, W1); const t = (Math.abs(nx) > .7 ? u[1] : u[0]) * .5, id = [B.v(u[0], u[2] - .02, u[1], nx, 0, nz, t, 0, .3), B.v(u[0], u[2] + u[3], u[1], nx, 0, nz, t, .08, .3), B.v(v[0], v[2] + v[3], v[1], nx, 0, nz, t + l * .5, .08, .3), B.v(v[0], v[2] - .02, v[1], nx, 0, nz, t + l * .5, 0, .3)]; fl ? B.q(id[0], id[3], id[2], id[1]) : B.q(id[0], id[1], id[2], id[3]); } } }
    } if (!q) return; }
    if (urb && hi && q.some((v) => v[4] < .17)) { [i, q] = cut(q, 4, .17); if (i) { B.st(Y.stone, W1); emit(i, Y.stone, true); } if (!q) return; }
    for (const [k, L, c, rot] of [[9, Y.white, [.02, .07, .07]], [8, Y.grass, [.8, 1.25, .8]], [7, Y.soil, [1.24, 1.06, .74]], [6, Y.grass, W1], [5, Y.slab, [1.18, 1.1, 1], true]]) if (q.some((v) => v[k] < 0)) { [i, q] = cut(q, k); if (i) { k === 9 ? B.st(L, c, 8) : B.st(L, c, 128, 0, k === 6 ? 1 : 0); emit(i, L, true, rot); } if (!q) return; }
    if (urb && q.every((v) => v[4] < 12)) { const e = ss >> 6, th = (ss & 63) / 60 * Math.PI / 2; if (e === 3) { B.st(Y.stone, cL); emit(q, Y.stone, true, false, th); } else { B.st(Y.pave, e ? W1 : cS, 128, e * 40); emit(q, Y.pave, true, false, th); } }
  };
  let ss = 0; const cL = [.92, .9, .88], done = new Uint8Array(n * n), uni = (j, i, m) => { let a = 0; for (let y = j; y <= j + m; y++) for (let x = i; x <= i + m; x++) { const q = y * w + x, c = Bx[q] <= .01 ? 0 : R[q] < -.01 ? (Cb[q] < 0 ? 1 : 2) : R[q] < .2 ? 0 : Wt[q] < 0 || T[q] < 0 ? 0 : A[q] < 0 ? 0 : G[q] < 0 ? 4 : P[q] < 0 ? 5 : R[q] >= 12 ? 6 : 7 + St[q]; if (!c || (A[q] < .5 && c > 3) || (a && a !== c)) return 0; a = c; } return a; };
  const vt = (q, i, j) => [ox + i * s, oz + j * s, H[q], Lf[q], R[q], P[q], G[q], A[q], T[q], Wt[q], Bx[q], Cb[q]], quad = (i, j, m) => { const a = j * w + i, b = a + m, c = a + m * w, d = c + m; return [vt(a, i, j), vt(b, i + m, j), vt(d, i + m, j + m), vt(c, i, j + m)]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (done[j * n + i]) continue; const a = j * w + i; if (R[a] >= 12 && P[a] > 3 && G[a] > 3 && A[a] > 3 && T[a] > 3 && Wt[a] > 3) continue; let m = 1; if (i % 4 === 0 && j % 4 === 0 && i + 4 <= n && j + 4 <= n && uni(j, i, 4)) m = 4; else if (i % 2 === 0 && j % 2 === 0 && i + 2 <= n && j + 2 <= n && uni(j, i, 2)) m = 2;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) done[(j + y) * n + i + x] = 1; ss = St[a]; const p = quad(i, j, m); if (m > 1) cell(p); else { cell([p[0], p[1], p[2]]); cell([p[0], p[2], p[3]]); }
  }
  // línea discontinua en las travesías
  if (hi) for (const Rr of J.roads) { if (Rr[0] !== 2 || (Rr[1] >= 0 && sinRaya(J.names[Rr[1]]))) continue; let acc = 0; for (let i = 2; i + 5 < Rr.length; i += 3) { const ax = Rr[i] / 100, az = Rr[i + 1] / 100, bx = Rr[i + 3] / 100, bz = Rr[i + 4] / 100, l = Math.hypot(bx - ax, bz - az); if (Math.max(ax, bx) < ox || Math.min(ax, bx) > ox + cs || Math.max(az, bz) < oz || Math.min(az, bz) > oz + cs || Rr[i + 2] < 330) { acc += l; continue; } const tx = (bx - ax) / l, tz = (bz - az) / l; for (let d = 4 - acc % 4; d < l - 2; d += 4) { const x = ax + tx * d, z = az + tz * d; if (x < ox || x >= ox + cs || z < oz || z >= oz + cs || Field.inBox(x, z, 4)) continue; if (F.road(x, z).raw < F.road(x, z).d + .3) strip(B, F, x, z, tx, tz, 1.8, .11, [.62, .62, .6]); } acc += l; } }
  if (hi) remiendos(B, F, J, C, ox, oz, cs);
}
// remiendos del asfalto (zanjas tapadas, parches con su junta de brea) y manchas de aceite donde se aparca
function remiendos(B, F, J, C, ox, oz, cs) {
  const H = (x, z, k) => { const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return h - Math.floor(h); };
  const tira = (x, z, tx, tz, l, w, y, layer, c, ro = 128) => { B.st(layer, c, ro); const n = Math.max(1, Math.round(l / 1.6)), a = SX[layer], b = SY[layer]; let q = null; for (let i = 0; i <= n; i++) { const e = [-1, 1].map((m) => { const X = x + tx * l * (i / n - .5) - tz * w / 2 * m, Z = z + tz * l * (i / n - .5) + tx * w / 2 * m; return B.v(X, F.ground(X, Z) + y, Z, 0, 1, 0, X * a + .37, Z * b + .21, 0); }); if (q) B.q(q[0], q[1], e[1], e[0]); q = e; } };
  for (const R of J.roads) {
    if (R[0] === 0 || R[0] === 3 || R[1] < 0) continue; const name = J.names[R[1]]; let acc = 0; for (let i = 2; i + 5 < R.length; i += 3) {
      const ax = R[i] / 100, az = R[i + 1] / 100, bx = R[i + 3] / 100, bz = R[i + 4] / 100, l = Math.hypot(bx - ax, bz - az); if (l < .01 || Math.max(ax, bx) < ox || Math.min(ax, bx) > ox + cs || Math.max(az, bz) < oz || Math.min(az, bz) > oz + cs) { acc += l; continue; }
      const tx = (bx - ax) / l, tz = (bz - az) / l; for (let d = 8 - acc % 8; d < l; d += 8) {
        const px = ax + tx * d, pz = az + tz * d, h = H(Math.round(px), Math.round(pz), 1), k = H(Math.round(px), Math.round(pz), 2); if (h > .34 || px < ox || px >= ox + cs || pz < oz || pz >= oz + cs || F.urb(px, pz) < 2 || Field.inBox(px, pz, 5)) continue; const q = F.road(px, pz), r = q.r; if (J.names[q.n] !== name || r < 1.6 || cobbled(name, R[0], px, pz)) continue;
        const c = [[.6, .6, .63], [.5, .5, .52], [1.25, 1.2, 1.12]][Math.floor(k * 3)], cruz = h < .1, L = cruz ? r * 2 - .5 : 1.6 + k * 5, W = cruz ? .6 + k * .3 : .75 + H(px, pz, 3) * .9, o = cruz ? 0 : (H(px, pz, 4) - .5) * (r * 2 - W - 1), ux = cruz ? -tz : tx, uz = cruz ? tx : tz, X = px - tz * o, Z = pz + tx * o;
        tira(X, Z, ux, uz, L, W, .009, Y.asphalt, c); for (const m of [-1, 1]) tira(X - uz * W / 2 * m, Z + ux * W / 2 * m, ux, uz, L + .06, .05, .012, Y.white, [.018, .018, .02], 120);
      } acc += l; } }
  for (const [cx, cz] of C.c || []) { // el goteo del motor
    const x = cx / 100, z = cz / 100, q = F.road(x, z); if (q.n < 0 || q.d > 0 || Field.inBox(x, z, 5)) continue; const cob = cobbled(J.names[q.n], q.k, x, z), L = cob ? Y.cobble : Y.asphalt, m = 9; B.st(L, cob ? [1.3, 1.17, 1.02] : W1, 128, 0, 0, 40); const V = (X, Z) => B.v(X, F.ground(X, Z) + .008, Z, 0, 1, 0, X * SX[L], Z * SY[L], 0), o = V(x, z), id = []; B.ao = 255; for (let i = 0; i < m; i++) { const a = i / m * 6.2832, e = .5 + H(x, z, i) * .5; id.push(V(x + Math.cos(a) * e, z + Math.sin(a) * e)); } for (let i = 0; i < m; i++) B.t(o, id[(i + 1) % m], id[i]);
  }
}
function strip(B, F, x, z, tx, tz, l, w, c) { B.st(Y.white, c, 205); const id = [[0, -1], [0, 1], [1, 1], [1, -1]].map(([a, b]) => { const X = x + tx * l * a - tz * w / 2 * b, Z = z + tz * l * a + tx * w / 2 * b; return B.v(X, F.ground(X, Z) + .012, Z, 0, 1, 0, X, Z, 0); }); B.q(id[0], id[1], id[2], id[3]); }
function zebra(B, F, [x, z, a, w]) { x /= 100; z /= 100; a /= 1000; w /= 100; const tx = Math.sin(a), tz = Math.cos(a), nx = -tz, nz = tx; for (let o = -w + .45; o < w - .3; o += 1) for (const q of [-2, -.65, .7]) strip(B, F, x + nx * o + tx * q, z + nz * o + tz * q, tx, tz, 1.36, .5, [.72, .72, .7]); }

// cables que cruzan la calle de fachada a fachada
function cables(B, V) {
  const S = []; for (const v of V) if (!isCut(v)) for (let i = 0; i < v[12].length; i += 6) if (v[12][i + 4] === 0 || v[12][i + 4] === 3) S.push([v[12][i] / 100, v[12][i + 1] / 100, v[12][i + 2] / 100, v[12][i + 3] / 100, v]);
  for (const [ax, az, bx, bz, v] of S) {
    const l = Math.hypot(bx - ax, bz - az), h = (Math.abs(Math.round(ax * 13) * 7 + Math.round(az * 11)) >>> 0) % 7; if (l < 3.5 || h || v[0] < 400) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l, mx = (ax + bx) / 2, mz = (az + bz) / 2; let t = 13.5, w = null;
    for (const q of S) { if (q[4] === v || q[4][0] < 400) continue; const ex = q[2] - q[0], ez = q[3] - q[1], D = nx * ez - nz * ex; if (Math.abs(D) < 1e-4) continue; const dx = q[0] - mx, dz = q[1] - mz, a = (dx * ez - dz * ex) / D, u = (dx * nz - dz * nx) / D; if (a > .5 && a < t && u > .02 && u < .98) { t = a; w = q[4]; } } if (!w || t < 4) continue;
    const ya = (v[0] + v[1]) / 100 - .45, yb = (w[0] + w[1]) / 100 - .45; B.st(Y.white, [.02, .02, .02], 200); for (const [o, sag] of [[0, .22], [.1, .3], [.55, .16]]) { let p = null; for (let i = 0; i <= 7; i++) { const s = i / 7, x = mx + nx * t * s + nz * o, z = mz + nz * t * s - nx * o, y = ya + (yb - ya) * s - Math.sin(s * Math.PI) * sag, c = [[x + nz * .012, y - .008, z - nx * .012], [x - nz * .012, y - .008, z + nx * .012], [x, y + .014, z]].map((e, k) => B.v(...e, k ? (k > 1 ? 0 : -nz) : nz, k > 1 ? 1 : -.4, k ? (k > 1 ? 0 : nx) : -nx, 0, 0, 5)); if (p) for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; B.q(p[k], p[m], c[m], c[k]); B.q(p[k], c[k], c[m], p[m]); } p = c; } }
  }
}

// ---- Casas
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function half(p, ux, uz, c, sgn) { const O = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = (a[0] * ux + a[1] * uz - c) * sgn, v = (b[0] * ux + b[1] * uz - c) * sgn; if (u >= 0) O.push(a); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); O.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return O; }
function house(B, F, v, hi, o, T) {
  const [Hc, yc, fl, rt, cr, cg, cb, seed, fa, year, P, , W, best, shopUse] = v, H = Hc / 100, y0 = yc / 100, p = []; for (let i = 0; i < P.length; i += 2) p.push([P[i] / 100, P[i + 1] / 100]);
  const r = rng(seed * 977 + 5), tx = Math.cos(fa / 1000), tz = Math.sin(fa / 1000), ux = -tz, uz = tx; let s0 = 1e9, s1 = -1e9; for (const [x, z] of p) { const s = x * ux + z * uz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
  const mid = (s0 + s1) / 2, hf = (s1 - s0) / 2, sl = rt === 0 ? Math.min(.34, 2.1 / Math.max(hf, .1)) : rt === 2 ? Math.min(.16, 2.2 / hf) : 0, top = (x, z) => y0 + H + sl * (hf - Math.abs(x * ux + z * uz - mid));
  const K = skin(p); let E = casa(p, seed, F); const { up } = E; if (K) E = { ...E, worn: false, bal: false, q: false, pil: false, up, shop: false }; // aspecto anotado a pie de calle; el retocado a mano (K) manda
  const tint = K?.tint || E.tint, trim = K?.trim || E.trim, trimL = K?.trim ? Y.plaster : E.trimL, soc = K?.soc || E.soc, br = K?.br ?? E.br, bc = K?.wc || E.wc;
  const lum = (cr + cg + cb) / 3 / 255, ind = rt === 2 && !K && (!E.own || (H >= 4.6 && fl <= 2 && !E.shop && !/[Bbrpt]/.test(up))), wm = br ? Y.brick : Y.plaster, wc = br ? bc : ind && !E.own && seed % 5 > 1 ? [[1, .95, .84], [.86, .86, .84], [1, .9, .7]][seed % 3] : tint; // nave: la anotada conserva sus colores
  // tejado
  if (area(p) !== 0) {
    const L = rt === 0 ? Y.roof : rt === 2 ? Y.sheet : Y.flat, q = lum / .52, c = rt === 0 ? [Math.min(1.5, cr / 150), Math.min(1.5, cg / 118 * .92), Math.min(1.5, cb / 108 * .9)] : [cr / 255 / .55 * q ** .3, cg / 255 / .55 * q ** .3, cb / 255 / .55 * q ** .3]; B.st(L, c.map((k) => Math.min(1.9, k * (rt === 0 ? .92 : .8))), rt === 2 ? 110 : 128, 0); const k = 1 / Math.hypot(1, sl);
    for (const sg of sl > .001 ? [1, -1] : [0]) { const h = sg ? half(p, ux, uz, mid, sg) : p; if (h.length < 3) continue; const flat = []; for (const [x, z] of h) flat.push(x, z); const I = earcut(flat), id = h.map(([x, z]) => B.v(x, top(x, z) + .03, z, ux * sg * sl * k, k, uz * sg * sl * k, (x * tx + z * tz) * SX[L], -(x * ux + z * uz) * (sg || 1) * SY[L], 9)); for (let i = 0; i < I.length; i += 3) { const [a, b, d] = [h[I[i]], h[I[i + 1]], h[I[i + 2]]], cr2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); cr2 < 0 ? B.t(id[I[i]], id[I[i + 1]], id[I[i + 2]]) : B.t(id[I[i]], id[I[i + 2]], id[I[i + 1]]); } }
  }
  const par = rt === 1 && fl > 0 && H > 3 ? (E.bal ? .1 : .75 + (seed % 4) * .1) : 0; let doorDone = false;
  for (let i = 0; i < W.length; i += 6) {
    const a = [W[i] / 100, W[i + 1] / 100], b = [W[i + 2] / 100, W[i + 3] / 100], ty = W[i + 4], hb = W[i + 5] / 100, st = ty === 0 || ty === 3, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, gn = F.ground(mx, mz) + (st ? F.lift(mx, mz) : 0), f = new Face(B, a, b, gn), L = f.len; if (L < .05) continue;
    const pr = ty !== 2 ? par : 0, ta = top(...a) + pr, tb = top(...b) + pr, base = ty === 2 ? y0 + hb - .25 : Math.min(gn, F.ground(...a), F.ground(...b)) - .3, ya = Math.min(ta, tb), sa = a[0] * ux + a[1] * uz - mid, sb = b[0] * ux + b[1] * uz - mid;
    if (Math.max(ta, tb, sa * sb < 0 ? y0 + H + sl * hf : -1e9) < base + .06) continue;
    const upper = (yy) => { const pts = [[0, yy], [L, yy], [L, tb]]; if (sa * sb < 0 && sl) pts.push([L * sa / (sa - sb), y0 + H + sl * hf + pr]); pts.push([0, ta]); if (Math.max(ta, tb) - yy > .01 || (sa * sb < 0 && sl)) f.poly(pts); };
    if (!st || L < 1.3 || H < 2.4 || K?.plain || E.tapia) { B.st(wm === Y.brick && ty === 2 && r() < .6 ? Y.plaster : wm, st ? wc : [wc[0] * .97, wc[1] * .97, wc[2] * .96]); if (ya > base) f.rect(0, base, L, ya); upper(Math.max(base, ya)); if (pr && ya > base) cap(f, L, ta, br ? [.75, .4, .25] : trimL === Y.brick ? W1 : trim); continue; }
    // ---- fachada a la calle
    const sf = (Math.abs(L * 10 - best) < 1.2 && !doorDone) || (ind && E.own && E.gate && L > 6), yT = Math.min(ya, y0 + H), nb = Math.max(1, Math.round(L / (ind ? 5.5 : fl > 2 ? 2.7 : 3.05 + (seed % 5) * .13))), bw = L / nb, shop = !ind && fl <= 3 && (E.own ? E.shop || (ty === 3 && shopUse) : ty === 3 && (shopUse || (seed >> 5) % 100 < 34)), dr = sf ? Math.floor(r() * nb) : -1, gar = sf && !shop && nb > 1 && (E.gate || (!E.own && r() < .3)) ? (dr + 1) % nb : -1; if (sf) doorDone = true;
    B.st(wm, wc); const ops = []; let yb = base;
    const bands = ind ? 1 : Math.max(1, Math.min(fl, Math.floor((yT - gn + .4) / 2.75)));
    for (let k = 0; k < bands; k++) {
      const yt = k === bands - 1 ? yT : y0 + (k + 1) * 3.05 + .1, wq = E.low && !K && !k && bands > 1 ? WHITE : wc;
      for (let m = 0; m < nb; m++) {
        const cx = (m + .5) * bw; let w = 0, h, y, t; const u = r();
        if (ind) { if (m === dr && E.own && !E.gate) { if (!E.none) { w = 1.05; h = 2.2; y = gn + .03; t = 'door'; } } else if (m === dr || (nb > 2 && u < .25 && (!E.own || E.gate))) { w = Math.min(4.2, bw * .8); h = Math.min(4.2, yT - gn - .8); y = gn + .02; t = 'gate'; } else if (E.own && bw > 2.9) { if (u < .7) { w = 1.75; h = .95; y = Math.min(yT - 1.35, gn + 3.15); t = 'par'; } } else if (u < (E.own ? .4 : .75)) { w = Math.min(2.2, bw * .6); h = .8; y = Math.min(yT - 1.3, gn + 3.1); t = 'win'; } } else if (k === 0) {
          if (m === dr && E.arch && bw > 2.2) { w = Math.min(2.9, bw * .84); h = Math.min(3.1, yt - gn - .35); y = gn + .02; t = 'arch'; } else if (m === dr && nb === 1 && E.gate && bw > 2.7) { w = Math.min(2.7, bw * .8); h = 2.4; y = gn + .02; t = 'gar'; } else if (m === dr) { w = 1.02 + (seed % 3) * .08; h = 2.25; y = gn + .03; t = 'door'; } else if (m === gar && bw > 2.6) { w = Math.min(2.7, bw * .82); h = 2.4; y = gn + .02; t = 'gar'; } else if (shop && bw > 1.9) { w = Math.min(bw * .82, 2.8); h = 2.15; y = gn + .42; t = 'shop'; } else if (u < .9 || nb < 3) { w = 1.1 + (seed % 4) * .07; h = 1.45; y = gn + .92; t = 'reja'; }
        } else { t = up === 'w' || up === 'r' || up === 'n' ? 'win' : 'Bpt'.includes(up || '-') ? 'bal' : u < (up === 'b' ? .86 : fl > 2 ? .6 : .5) ? 'bal' : 'win'; w = t === 'bal' ? 1.15 : 1.08; h = t === 'bal' ? 2.1 : 1.3; y = y0 + k * 3.05 + (t === 'bal' ? .42 : 1.12); }
        if (up === 'n' && k && E.own) w = 0; if (K?.few && t !== 'door' && (m + k * 2 + seed) % 3) w = 0;
        const x0 = m * bw, x1 = x0 + bw; if (!w || w > bw - .3 || y + h > yt - .12 || y < yb + .02) { B.st(wm, wq); f.rect(x0, yb, x1, yt); continue; }
        B.st(wm, wq); const a0 = cx - w / 2, a1 = cx + w / 2; f.rect(x0, yb, a0, yt); f.rect(a1, yb, x1, yt); f.rect(a0, yb, a1, y); f.rect(a0, y + h, a1, yt); ops.push([cx, y, w, h, t, k]);
      } yb = yt;
    }
    B.st(wm, wc); if (yb < ya - .01) f.rect(0, yb, L, ya); upper(ya);
    detail(B, f, { L, gn, y0, H, fl, ops, r, trim, soc, wc, wm, br, ind, shop, hi, yT, rt, seed, o, bands, ta, pr, K, E, trimL });
  }
  if (hi && !ind && fl > 1 && r() < .5) antenna(B, p, y0 + H + (rt === 0 ? sl * hf * .8 : 0), r); if (hi && rt === 0 && H > 2.8 && hf > 2 && seed % 5 < 3) chimney(B, F, p, top, ux, uz, tx, tz, seed);
  if (hi && !ind && !K && H > 2.8 && fl > 0) azotea(B, T, p, rt, top, seed, r, o);
}
// lo que se sube a las cubiertas: termo solar mirando al sur, tendedero, sombrajo de malla verde
function azotea(B, T, p, rt, top, seed, r, o) {
  const q = (seed * 31 + 7) % 100; if (rt === 2 || q > (rt === 1 ? 46 : 11)) return; let x = 0, z = 0; for (const e of p) { x += e[0] / p.length; z += e[1] / p.length; } let d = 99, inn = false;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1e-9))); d = Math.min(d, Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t)); if ((a[1] > z) !== (b[1] > z) && x < vx * (z - a[1]) / (vz || 1e-9) + a[0]) inn = !inn; }
  if (!inn || d < 1.5) return; const y = top(x, z) + .03; if (rt === 0) { termo(B, T, x, z + .5, top(x, z + .5) + .42, 0); return; }
  if (q < 14) termo(B, T, x, z, y, 0); else if (d < 1.9) return; else if (q < 32) tendedero(B, T, x, z, y, r() * 3, r); else if (o.tiles || q < 40) sombrajo(B, T, x, z, y, Math.round(r() * 3) * 1.5708);
}
// chimenea de ladrillo con caperuza de teja
function chimney(B, F, p, top, ux, uz, tx, tz, seed) {
  let x = 0, z = 0; for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; } x += ux * .9 + tx * ((seed % 7) - 3) * .3; z += uz * .9 + tz * ((seed % 7) - 3) * .3; const y = top(x, z), br = seed % 3 === 0, w = .5 + (seed % 3) * .1, h = 1.1 + (seed % 4) * .22, f = new Face(B, [x - tx * w / 2, z - tz * w / 2], [x + tx * w / 2, z + tz * w / 2], y), m = () => (br ? B.st(Y.brick, [1.2, 1, .8]) : B.st(Y.plaster, [1, 1, .98])), c = w / 2;
  m(); f.box(c, y + h / 2 - .25, -.24, .24, w, h + .5, 3); { const b = new Face(B, [x + tx * w / 2, z + tz * w / 2], [x - tx * w / 2, z - tz * w / 2], y); b.box(c, y + h / 2 - .25, -.24, .24, w, h + .5, 1); b.box(c, y + h + .04, -.3, .3, w + .14, .1, 3); } B.st(Y.brick, [1.1, .8, .6]); f.box(c, y + h + .04, -.3, .3, w + .14, .1, 7); for (const q of [-.5, 0, .5]) f.box(c + q * (w - .08), y + h + .2, -.24, .24, .08, .24, 3);
  B.st(Y.roof, [1, .9, .84]); const q = [f.p(-.1, y + h + .32, .34, 0, .8, .6, 0, 0), f.p(w + .1, y + h + .32, .34, 0, .8, .6, .9, 0), f.p(w + .1, y + h + .56, 0, 0, .8, .6, .9, .4), f.p(-.1, y + h + .56, 0, 0, .8, .6, 0, .4)], n = [f.p(w + .1, y + h + .32, -.34, 0, .8, -.6, 0, 0), f.p(-.1, y + h + .32, -.34, 0, .8, -.6, .9, 0), f.p(-.1, y + h + .56, 0, 0, .8, -.6, .9, .4), f.p(w + .1, y + h + .56, 0, 0, .8, -.6, 0, .4)]; B.q(...q); B.q(...n); B.q(q[3], q[2], q[1], q[0]); B.q(n[3], n[2], n[1], n[0]);
}
function cap(f, L, y, c) { f.B.st(Y.plaster, c); f.box(L / 2, y + .03, -.2, .05, L, .07, 6); }
function antenna(B, p, y, r) { const x = p.reduce((s, q) => s + q[0], 0) / p.length, z = p.reduce((s, q) => s + q[1], 0) / p.length, f = new Face(B, [x, z], [x + 1, z + r()], y), h = 1.6 + r() * 1.4; B.st(Y.white, ALU, 100, 200); f.box(0, y + h / 2, 0, .035, .035, h, 1); f.box(0, y + h - .1, -.5, .6, .02, .02, 3); for (let i = 0; i < 6; i++) f.box(0, y + h - .1, -.45 + i * .2, -.43 + i * .2, .5 - i * .05, .015, 3); }

function detail(B, f, d) {
  const { L, gn, y0, H, ops, r, trim, trimL, soc, wc, wm, hi, yT, rt, seed, ind, bands, E } = d, { up } = E, rail = E.iron || IRON, D = hi ? .17 : 0; d.arq = hi && !ind && (E.arch ? seed % 3 > 0 : seed % 12 === 6);
  // zócalo entre huecos
  if ((!ind || E.own) && soc) { const sh = d.K?.socH ?? .75 + (seed % 5) * .11, low = ops.filter((q) => q[1] < gn + sh - .02 && (q[4] !== 'reja' || sh > 1.1)).sort((a, b) => a[0] - b[0]); const [sl, sc, sr = 128] = typeof soc[0] === 'string' ? [Y[soc[0]], soc[1]] : soc; B.st(sl, sc, sr); let x = 0; for (const q of [...low, [L, 0, 0]]) { const e = q[0] - q[2] / 2; if (e - x > .06) { hi ? f.box((x + e) / 2, gn + sh / 2 - .15, 0, .03, e - x, sh + .3, 3) : f.rect(x, gn - .3, e, gn + sh, .035); if (hi && seed % 3 && sh < 2) { sl === Y.plaster ? B.st(Y.plaster, sc.map((q) => q * 1.12)) : B.st(trimL, trim); f.box((x + e) / 2, gn + sh + .025, 0, .05, e - x, .055, 6); B.st(sl, sc, sr); } } x = q[0] + q[2] / 2; } }
  // cantoneras y pilastras del color del recercado
  if (!ind && L > 4.5 && (E.own ? E.pil : seed % 4 === 1) && !d.br) { B.st(d.trimL, trim); for (const x of [.17, L - .17]) hi ? f.box(x, (gn + y0 + H) / 2, 0, .045, .34, y0 + H - gn, 1) : f.rect(x - .17, gn, x + .17, y0 + H, .03); if (hi && d.o.tiles) for (const x of [.17, L - .17]) { f.box(x, y0 + H - .42, 0, .09, .44, .1, 7); f.box(x, gn + 2.95, 0, .07, .4, .08, 7); } }
  if (E.q && hi && !ind) { B.st(Y.brick, W1); f.box(L / 2, y0 + H - .1, .01, .22, L, .12, 6); f.box(L / 2, y0 + H - .36, 0, .06, L, .06, 6); if (d.o.tiles) for (let x = .1; x < L; x += .24) f.box(x, y0 + H - .25, 0, .16, .11, .17, 5); }
  if (hi && d.o.tiles && !ind && !E.own && rt === 0 && seed % 5 === 2 && L < 16) { B.st(d.trimL, trim); for (let x = .14; x < L; x += .27) f.box(x, y0 + H - .27, 0, .13, .13, .13, 5); } // dentellones bajo el alero
  // cornisa, imposta y alero
  if (E.bal) { B.st(trimL, trim); f.box(L / 2, y0 + H - .08, 0, .16, L, .16, 6); balustrade(B, f, L, rt === 1 ? d.ta + .02 : y0 + H, wc, hi, d.o.tiles); }
  else if (rt === 0) { const o = .36, y = y0 + H + .03, y2 = y - .1; B.st(Y.roof, [1.0, .92, .88]); const a = SX[Y.roof], b = SY[Y.roof], id = [f.p(0, y + .02, -.02, 0, .95, .3, 0, 0), f.p(L, y + .02, -.02, 0, .95, .3, L * a, 0), f.p(L, y2, o, 0, .95, .3, L * a, -o * b), f.p(0, y2, o, 0, .95, .3, 0, -o * b)]; B.q(id[0], id[1], id[2], id[3]); if (hi && d.o.tiles) for (let s = .12; s < L; s += .23) { const n = 3, v = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, cx = Math.cos(t), cy = Math.sin(t); v.push(f.p(s + cx * .1, y2 + cy * .085 - .005, o + .02, cx * .6, cy * .6, .5, i * .07, 0), f.p(s + cx * .1, y2 + cy * .085 + .07, o - .24, cx, cy, 0, i * .07, .15)); } for (let i = 0; i < n; i++) B.q(v[i * 2], v[i * 2 + 1], v[i * 2 + 3], v[i * 2 + 2]); }
    B.st(d.trimL, trim); f.box(L / 2, y0 + H - .1, 0, .2, L, .13, 6); if (hi) f.box(L / 2, y0 + H - .21, 0, .1, L, .1, 4); else f.flat(0, L, y2 - .01, 0, o, -1); if (hi) { E.k ? B.st(Y.wood, [2, 1.6, 1.1]) : B.st(Y.plaster, [.6, .5, .42]); f.flat(0, L, y2 - .012, E.k ? 0 : .18, o, -1); if (E.k && d.o.tiles) for (let x = .2; x < L; x += .5) f.box(x, y2 - .07, 0, o - .03, .08, .11, 5); }
  } else if (!ind) { B.st(d.trimL, trim); f.box(L / 2, y0 + H - .05, 0, .13, L, .14, 6); cap(f, L, d.ta, trim); } else { B.st(Y.sheet, [.5, .52, .55], 100); f.box(L / 2, yT - .1, 0, .06, L, .3, 6); nave(B, f, d); }
  if (bands > 1 && !d.br) { B.st(d.trimL, trim); f.box(L / 2, y0 + 3.17, 0, .055, L, .13, 6); }
  for (const [cx, y, w, h, t, fk] of ops) {
    if (t === 'arch') { arco(B, f, d, cx, y, w, h); continue; }
    if (t === 'par') { pareja(B, f, d, cx, y, w, h, rail); continue; }
    if (d.br && E.own && seed % 3 === 0 && t !== 'door' && t !== 'gar' && t !== 'shop' && (cx * 10 + fk * 3 | 0) % 4 < 3) { B.st(Y.brick, wc === LADR ? [1.2, .72, .55] : [1.45, 1.5, 1.4]); f.rect(cx - w / 2, y, cx + w / 2, y + h, hi ? -.05 : .01); if (hi) { f.side(cx - w / 2, y, y + h, -.05, 0, 1); f.side(cx + w / 2, y, y + h, -.05, 0, -1); f.flat(cx - w / 2, cx + w / 2, y, -.05, 0, 1); B.st(Y.stone, W1); f.box(cx, y + h + .07, 0, .012, w + .3, .14, 5); } continue; } // hueco tapiado en obra sin acabar
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y + h, near = hi && fk < (d.o.tiles ? 2 : 1), bar = (x, yy, z0, z1, bw, bh, k) => (near ? f.box(x, yy, z0, z1, bw, bh, k) : f.rect(x - bw / 2, yy - bh / 2, x + bw / 2, yy + bh / 2, z1)); // de la segunda planta arriba, barrotes de una cara
    if (hi) { B.st(Y.plaster, wc, 128, 0, 0, 175); f.side(x0, y, y1, -D, 0, 1); f.side(x1, y, y1, -D, 0, -1); f.flat(x0, x1, y1, -D, 0, -1); f.flat(x0, x1, y, -D, 0, 1); }
    const z = hi ? -D : .02; if (d.arq && t !== 'gar' && t !== 'gate' && t !== 'shop') dintel(B, f, d, cx, y1, w, h);
    if (t === 'door') { puerta(B, f, d, cx, y, w, h, z);
      if (d.K?.door) { B.st(Y.sheet, d.K.door.map((k) => k * 1.6), 110, 60); f.rect(x0, y, x1, y1, z + .03); }
      if (hi) { B.st(Y.stone, [1.05, 1.02, .98]); f.box(cx, y - .03, 0, .24, w + .36, .12, 7); const nx = Math.min(L - .3, x1 + .34); if (!ops.some((q) => Math.abs(q[0] - nx) < q[2] / 2 + .15 && q[4] !== 'door' && q[5] === 0)) { B.st(Y.white, seed % 2 ? [.5, .5, .48] : [.05, .12, .07], 120, 120); f.box(nx, y + 1.35, 0, .09, .24, .32, 7); B.st(Y.white, [.75, .74, .7], 120); f.box(nx, y + 1.72, 0, .02, .07, .1, 3); }
        if (seed % 4 === 0 && y1 + .75 < yT) { const X = seed % 8 ? x0 - .42 : x1 + .42; if (X > .2 && X < L - .2 && !ops.some((q) => Math.abs(q[0] - X) < q[2] / 2 + .2 && q[5] === 0)) { B.st(Y.white, IRON, 130, 190); f.box(X, y1 + .12, 0, .3, .03, .03, 7); f.box(X, y1 + .02, .26, .29, .02, .2, 5); lanternOn(B, f, X, y1 - .52, .28); } }
        if (seed % 9 === 4 && y1 + .9 < yT) tejaroz(B, f, cx, y1 + .3, w + .7); }
      frame(B, f, d, cx, y, w, h, trim, true); continue; }
    if (t === 'gar' || t === 'gate') { const g = seed % 4, c = E.gate && E.door ? E.door.map((k) => Math.min(1.2, k * 1.5 + .01)) : E.gate && E.wood ? [.2, .09, .04] : [[.55, .56, .55], [.16, .08, .04], [.05, .12, .07], [.4, .36, .28]][g]; B.st(Y.sheet, c.map((k) => k * 1.6), 110, 60); f.rect(x0, y, x1, y1, z); if (hi) { B.st(Y.white, c.map((k) => k * .7), 110, 80); f.box(cx, y + h / 2, z, z + .03, .05, h, 1); f.box(cx, y + h * .5, z, z + .04, w, .06, 6); } frame(B, f, d, cx, y, w, h, trim, true); continue; }
    if (t === 'shop') { const v2 = seed & 1; B.st(Y.shop, W1, 128, 0, 60 + (seed % 50)); f.rect(x0, y, x1, y1, z, [v2 * .5 + .02, v2 * .5 + .48, .1, .75]); if (hi) { B.st(Y.white, ALU, 90, 160); for (const s of [-.5, 0, .5]) f.box(cx + s * (w - .06), y + h / 2, z, z + .05, .05, h, 1); f.box(cx, y1 - .03, z, z + .05, w, .06, 4); f.box(cx, y + .03, z, z + .05, w, .06, 2); }
      const c = [[.35, .05, .04], [.04, .16, .3], [.05, .2, .1], [.5, .3, .05], [.12, .12, .13]][seed % 5]; B.st(Y.white, c, 170); f.box(cx, y1 + .27, 0, .1, w + .24, .4, 7); if (seed % 3 === 0 || E.awn) { const a = [cx - w / 2 - .15, cx + w / 2 + .15], q = 7, s = (a[1] - a[0]) / q; for (let i = 0; i < q; i++) { B.st(Y.white, i & 1 ? [.85, .84, .8] : c, 210); const X = a[0] + i * s, id = [f.p(X, y1 + .05, .1, 0, .8, .6, 0, 0), f.p(X + s, y1 + .05, .1, 0, .8, .6, 0, 0), f.p(X + s, y1 - .4, 1.05, 0, .8, .6, 0, 0), f.p(X, y1 - .4, 1.05, 0, .8, .6, 0, 0)]; B.q(id[0], id[1], id[2], id[3]); B.q(id[0], id[3], id[2], id[1]); f.rect(X, y1 - .56, X + s, y1 - .4, 1.05); } } continue; }
    // ventana o balconera
    const v = Math.floor(r() * 4), lit = r() < .38 ? 30 + Math.floor(r() * 90) : 0; B.st(Y.rooms, W1, 128, 0, lit); f.rect(x0, y, x1, y1, z, [(v + .02) / 4, (v + .98) / 4, 0, 1]);
    const bl = r() < .25 ? 1 : r() * r() * .9, fr = seed % 3 === 0 ? BROWN : seed % 3 === 1 ? [.8, .8, .78] : ALU; if (bl * h > .14) { B.st(Y.blind, seed % 4 === 0 ? [.45, .28, .14] : [1.05, 1.04, 1]); f.rect(x0, y1 - bl * h, x1, y1, z + (hi ? .06 : .012)); }
    if (hi) { B.st(Y.white, fr, 120); for (const s of [-.5, 0, .5]) bar(cx + s * (w - .05), y + h / 2, z, z + .04, .05, h, 1); bar(cx, y1 - .025, z, z + .04, w, .05, 4); bar(cx, y + .025, z, z + .04, w, .05, 2); }
    frame(B, f, d, cx, y, w, h, trim, t === 'bal');
    if (t === 'reja' || (t === 'win' && (E.own ? E.up === 'r' : r() < .18))) { // reja volada andaluza
      const zz = .15, n = 9, X0 = x0 - .06, X1 = x1 + .06, Y0 = y - .1, Y1 = y1 + .1; B.st(Y.white, rail, 130, 190);
      if (hi) { for (let i = 0; i <= n; i++) (d.o.tiles ? f.box(X0 + (X1 - X0) * i / n, (Y0 + Y1) / 2, zz - .014, zz, .016, Y1 - Y0, 1) : f.rect(X0 + (X1 - X0) * i / n - .008, Y0, X0 + (X1 - X0) * i / n + .008, Y1, zz)); for (const q of [0, .33, .72, 1]) f.box(cx, Y0 + (Y1 - Y0) * q, zz - .016, zz + .004, X1 - X0, .03, 6); for (const q of [X0, X1]) for (const u of [.02, .5, .98]) f.box(q, Y0 + (Y1 - Y0) * u, 0, zz, .018, .018, 7); }
      if (hi) { B.st(d.trimL, trim); f.box(cx, Y0 - .05, 0, zz + .05, X1 - X0 + .14, .09, 7); if (seed % 3 === 1) { f.box(cx, Y1 + .06, 0, zz + .04, X1 - X0 + .1, .08, 7); if (d.o.tiles) for (const q of [-.4, .4]) f.box(cx + q * (X1 - X0), Y0 - .16, 0, zz * .7, .09, .16, 7); } if (d.o.tiles && seed % 2) { B.st(Y.white, rail, 130, 190); const ry = Y0 + (Y1 - Y0) * .53, e = .13; for (let i = 0; i < 8; i++) { const a = i * .785, b = a + .785, P = (t, r) => [cx + Math.cos(t) * r, ry + Math.sin(t) * r]; f.poly([P(a, e), P(b, e), P(b, e - .022), P(a, e - .022)], zz + .012); } f.rect(cx - .035, ry - .035, cx + .035, ry + .035, zz + .014); } }
      else for (let i = 0; i <= 5; i++) f.rect(X0 + (X1 - X0) * i / 5 - .012, Y0, X0 + (X1 - X0) * i / 5 + .012, Y1, zz);
    }
    if (t === 'bal' && hi && fk === 1 && seed % 6 === 3 && d.o.tiles && !d.K && !E.own && ops.find((q) => q[4] === 'bal' && q[5] === 1)[0] === cx) { cierro(B, f, cx, y, w + .5, h + .25, trim); continue; }
    if (t === 'bal' && hi && !d.br && r() < .14) { B.st(Y.blind, [1.0, .72, .3]); const yb = y + .55, X = w / 2 + .06, id = [f.p(cx - X, yb, .5, 0, .2, .98, 0, 0), f.p(cx + X, yb, .5, 0, .2, .98, 2, 0), f.p(cx + X, y1 + .06, .05, 0, .2, .98, 2, 3), f.p(cx - X, y1 + .06, .05, 0, .2, .98, 0, 3)]; B.q(id[0], id[1], id[2], id[3]); B.q(id[3], id[2], id[1], id[0]); }
    if (t === 'bal') { if (up === 'p') balcon(B, f, d, cx, y, w + .1, .09, near, rail, true); else if (up !== 'B' || fk > 1) balcon(B, f, d, cx, y, w + .55, .42, near, rail); }
  }
  if (up === 'B') { const q = ops.filter((o) => o[4] === 'bal' && o[5] === 1); if (q.length) { const a = q[0][0] - q[0][2] / 2 - .3, b = q[q.length - 1][0] + q[0][2] / 2 + .3; balcon(B, f, d, (a + b) / 2, q[0][1], b - a, .5, hi, rail); } } // balcón corrido
  if (E.awn && !d.shop && L > 3) toldo(f, .35, L - .35, gn + 2.85, 1.3, [[.05, .2, .1], [.5, .3, .05], [.35, .05, .04]][seed % 3]);
  if (E.worn && hi) for (let i = 0; i < 4; i++) { const x = .8 + r() * (L - 1.6), y = gn + .7 + r() * (yT - gn - 1.6), a = .22 + r() * .4, b = .14 + r() * .26; if (!ops.some((o) => Math.abs(o[0] - x) < o[2] / 2 + a + .15 && o[1] - b - .15 < y && o[1] + o[3] + b + .15 > y)) { B.st(Y.brick, [1.05, .95, .85]); f.poly(Array.from({ length: 17 }, (_, k) => { const t = k * .3696, q = .62 + .22 * Math.sin(t * 2 + i) + .34 * r(); return [x + Math.cos(t) * a * q, y + Math.sin(t) * b * q]; }), .006); } } // desconchones con el ladrillo a la vista
  if (!hi) return;
  chorreos(B, f, d);
  if (!ind && (E.own ? seed % 11 === 3 : seed % 17 === 3) && !E.awn && !d.shop) for (const [cx, y, w, h, t, fk] of ops) if ((t === 'reja' || t === 'door') && !fk) tejadillo(B, f, cx, y + h + .16, w + .5);
  if (rt === 1 && !E.bal && !ind && L > 3 && (seed >> 2) % 5 < 2) baranda(B, f, d, rail);
  if (E.rot && L > 3.5) { const c = [[.05, .12, .34], [.5, .05, .04], [.05, .2, .1], [.75, .74, .7], [.55, .3, .04]][seed % 5], w = Math.min(4.6, L * .5), y = yT - 1.15; B.st(Y.white, c, 150); f.box(L * .5, y, .02, .12, w, .95, 7); B.st(Y.white, c.map((q) => (q > .5 ? .1 : .82)), 150); f.box(L * .5 + w * .05, y + .12, .12, .125, w * .62, .2, 0); f.box(L * .5 + w * .05, y - .2, .12, .125, w * .4, .09, 0); f.box(L * .5 - w * .38, y, .12, .125, .42, .42, 0); } // rótulo de nave, sin marca
  if (!ind && L > 3.5) { // cables grapados, aire acondicionado y contadores
    B.st(Y.white, [.02, .02, .02], 200); const y = Math.min(yT - .35, gn + 3.0 + (seed % 3) * .05); if (!ops.some((q) => q[1] < y && q[1] + q[3] > y)) { if (d.o.tiles) mazo(B, f, L, y, seed); else { f.box(L / 2, y, 0, .03, L, .022, 6); f.box(L / 2, y - .045, 0, .022, L, .014, 6); } }
    if (r() < .3 && bands > 1) { const x = .7 + r() * (L - 1.4), yy = y0 + 3.05 + 2.2; if (yy < yT - .3 && !ops.some((q) => Math.abs(q[0] - x) < q[2] / 2 + .5 && q[1] + q[3] > yy - .3 && q[1] < yy + .3)) { B.st(Y.white, [.72, .71, .67], 150); f.box(x, yy, .05, .36, .8, .55, 7); B.st(Y.white, [.03, .03, .03], 200); f.box(x - .12, yy, .36, .365, .42, .42, 0); } }
    { const x = L - .5; if (!ops.some((q) => Math.abs(q[0] - x) < q[2] / 2 + .3 && q[1] < gn + 1.6)) { B.st(Y.white, [.6, .6, .57], 160); f.box(x, gn + 1.15, 0, .035, .36, .5, 3); } }
    if (rt !== 1 || r() < .5) { B.st(Y.white, trim[0] > .9 ? [.6, .6, .58] : trim, 140); f.box(.09, (gn + yT) / 2, 0, .09, .08, yT - gn, 1); } // bajante
  }
  if (ind) return; const libre = (x, y, w, h) => x - w > .15 && x + w < L - .15 && !ops.some((q) => Math.abs(q[0] - x) < q[2] / 2 + w + .12 && q[1] - h - .1 < y && q[1] + q[3] + h + .15 > y); // parabólica, vado y tiestos
  if (seed % 11 === 5 && bands > 1) for (const x of [L * .5, L * .3, L * .72, .75]) { const y = y0 + 3.05 * (bands - 1) + 1.75; if (y < yT - .6 && libre(x, y, .42, .45)) { parabolica(B, f, x, y); break; } }
  if ((seed >> 3) % 5 < 3) for (const q of ops) if (q[4] === 'gar') { const s = [1, -1].find((e) => libre(q[0] + e * (q[2] / 2 + .4), q[1] + 1.75, .17, .24)); if (s) vado(B, f, q[0] + s * (q[2] / 2 + .4), q[1] + 1.75); }
  if (seed % 13 === 4 && soc && !d.shop) { const Q = ops.filter((q) => !q[5]).sort((a, b) => a[0] - b[0]); let x = .3, m = null; for (const q of [...Q, [L - .1, 0, 0]]) { const e = q[0] - q[2] / 2 - .25; if (e - x > .9 && (!m || e - x > m[1] - m[0])) m = [x, e]; x = q[0] + q[2] / 2 + .25; } if (m) { const w = Math.min(m[1] - m[0], 2.6), c = (m[0] + m[1]) / 2; tiestos(B, f, c - w / 2, c + w / 2, gn + 1.35, r); } }
}
// pareja de ventanitas de nave con su reja, repetida abajo sobre un entrepaño rosado
function pareja(B, f, d, cx, y, w, h, rail) {
  const { hi, wc, wm, trim, gn, seed } = d, D = hi ? .14 : 0, m = .4, s = (w - m) / 2, lo = gn + 1.05, pk = trim[0] > trim[2] * 2.4 && !d.br; if (hi) { B.st(Y.plaster, wc, 128, 0, 0, 175); f.side(cx - w / 2, y, y + h, -D, 0, 1); f.side(cx + w / 2, y, y + h, -D, 0, -1); f.flat(cx - w / 2, cx + w / 2, y + h, -D, 0, -1); f.flat(cx - w / 2, cx + w / 2, y, -D, 0, 1); }
  if (pk) { B.st(Y.brick, [1.55, 1.25, 1.2]); f.rect(cx - w / 2, lo + h + .08, cx + w / 2, y - .08, .006); }
  for (const e of [-1, 1]) for (const k of [0, 1]) { const x0 = cx + e * (m / 2 + s / 2) - s / 2, x1 = x0 + s, a = k ? y : lo, z = k ? -D : .008; if (!k && a + h > y - .3) continue; B.st(Y.rooms, W1, 128, 0, 0); f.rect(x0, a, x1, a + h, z + .004, [(seed % 4 + .1) / 4, (seed % 4 + .45) / 4, .1, .9]); B.st(Y.white, [.05, .05, .055], 130, 160); if (hi) { for (let i = 0; i <= 4; i++) f.rect(x0 + s * i / 4 - .009, a, x0 + s * i / 4 + .009, a + h, k ? .02 : .04); for (const q of [.02, .35, .68, .98]) f.rect(x0, a + h * q - .009, x1, a + h * q + .009, k ? .02 : .04); if (!k) { B.st(Y.plaster, wc.map((q) => q * .85)); f.box((x0 + x1) / 2, a - .05, 0, .07, s + .1, .07, 7); } } }
  B.st(wm, wc); hi ? f.box(cx, y + h / 2, -D, 0, m, h, 1) : f.rect(cx - m / 2, y, cx + m / 2, y + h, .015);
}
// arco rebajado: tapa las esquinas de arriba del hueco
function dintel(B, f, d, cx, y1, w, h) {
  const q = Math.min(.3, h * .2), R = w / 2, n = 4, P = (i) => { const t = Math.PI / 2 * i / n; return [Math.cos(t) * R, y1 - q + Math.sin(t) * q]; }; B.st(d.wm, d.wc);
  for (let i = 0; i < n; i++) { const [a, b] = P(i), [c, e] = P(i + 1); f.poly([[cx + R, y1], [cx + c, e], [cx + a, b]]); f.poly([[cx - R, y1], [cx - a, b], [cx - c, e]]); for (const s of [1, -1]) { const v = [f.p(cx + s * a, b, -.17, -s * .5, -.8, 0, 0, 0), f.p(cx + s * a, b, 0, -s * .5, -.8, 0, 0, .1), f.p(cx + s * c, e, 0, -s * .5, -.8, 0, .1, .1), f.p(cx + s * c, e, -.17, -s * .5, -.8, 0, .1, 0)]; s > 0 ? B.q(v[0], v[3], v[2], v[1]) : B.q(v[0], v[1], v[2], v[3]); } }
}
// churretes de agua y polvo bajo alféizares, repisas y albardillas: la misma pared, más oscura arriba y fundida hacia abajo
function chorreos(B, f, d) {
  const { ops, wm, wc, L, gn, yT, rt, seed, r, E, K } = d; if (K) return; const lim = (x, y) => { let b = gn + .1; for (const o of ops) if (Math.abs(o[0] - x) < o[2] / 2 + .16 && o[1] + o[3] < y + .02) b = Math.max(b, o[1] + o[3] + .14); return b; };
  const ch = (x, y, w, l, a) => { l = Math.min(l, y - lim(x, y - .02)); if (l < .18 || x - w / 2 < .05 || x + w / 2 > L - .05) return; B.st(wm, wc); const q = (X, V, o) => { B.ao = o; return f.p(X, V, .005, 0, 0, 1, -X * SX[wm], V * SY[wm]); }, t = [q(x - w / 2, y, 255), q(x, y, a), q(x + w / 2, y, 255)], b = [q(x - w * .35, y - l, 255), q(x, y - l, 255), q(x + w * .35, y - l, 255)]; B.ao = 255; for (const i of [0, 1]) B.q(b[i], t[i], t[i + 1], b[i + 1]); };
  const viejo = E.worn ? 60 : 120 + (seed % 4) * 25; for (const [x, y, w, , t] of ops) { if (t === 'reja' || t === 'win') for (const s of [-1, 1]) { if (r() < .75) ch(x + s * (w / 2 + .08), y - .08, .1 + r() * .1, .35 + r() * .8, viejo); } else if (t === 'bal' && E.up !== 'B') for (const s of [-1, 1]) if (r() < .7) ch(x + s * (w / 2 + .22), y - .15, .12 + r() * .14, .4 + r() * .9, viejo); }
  if (rt === 1 || E.worn) for (let i = 0; i < Math.min(7, L * .7); i++) ch(.3 + r() * (L - .6), rt === 1 ? d.ta - .03 : yT - .22, .16 + r() * .4, .4 + r() * 1.5, viejo - 20);
}
// tejadillo de cerámica sobre ventanas y puerta
function tejadillo(B, f, cx, y, w) { const c = [1.15, .62, .5], a = SX[Y.roof]; B.st(Y.roof, c); const x0 = cx - w / 2, x1 = cx + w / 2, q = [f.p(x0, y + .2, .01, 0, .8, .6, 0, 0), f.p(x1, y + .2, .01, 0, .8, .6, w * a, 0), f.p(x1, y, .3, 0, .8, .6, w * a, .22), f.p(x0, y, .3, 0, .8, .6, 0, .22)]; B.q(q[3], q[2], q[1], q[0]); for (let x = x0 + .07; x < x1; x += .15) f.box(x, y + .012, .27, .315, .1, .05, 1); B.st(Y.plaster, [.9, .88, .84]); f.flat(x0, x1, y - .012, 0, .3, -1); for (const s of [x0, x1]) { const e = s === x0 ? -1 : 1; const v = [f.p(s, y - .012, 0, e, 0, 0, 0, 0), f.p(s, y + .2, .01, e, 0, 0, 0, .1), f.p(s, y, .3, e, 0, 0, .1, 0)]; e < 0 ? B.t(v[0], v[1], v[2]) : B.t(v[0], v[2], v[1]); } }
// baranda de hierro en la azotea
function baranda(B, f, d, rail) { const { L, ta, o } = d, y = ta + .06, n = Math.max(1, Math.round(L / 1.5)); B.st(Y.white, rail, 130, 190); for (let i = 0; i <= n; i++) f.box(Math.min(L - .03, Math.max(.03, L * i / n)), y + .36, -.12, -.08, .035, .72, 1); for (const q of [.1, .7]) f.box(L / 2, y + q, -.12, -.085, L, .03, 6); if (o.tiles) for (let x = .12; x < L - .05; x += .14) f.box(x, y + .4, -.107, -.093, .014, .6, 1); else for (let x = .15; x < L - .05; x += .22) f.rect(x - .008, y + .1, x + .008, y + .7, -.1); }
// puerta de calle: madera a cuarterones (a veces claveteada), hierro o aluminio pintado
function puerta(B, f, d, cx, y, w, h, z) {
  const { E, seed, hi } = d, x0 = cx - w / 2, x1 = cx + w / 2, y1 = y + h; if (!E.wood && !E.door && seed % 7 < 2) { B.st(Y.door, W1); f.rect(x0, y, x1, y1, z, [0, 1, 0, 1]); return; }
  const wd = !E.door, c = wd ? [[1.9, 1.5, 1.25], [1, .9, .85], [1.5, 1.05, .8], [.7, .62, .6]][seed % 4] : E.door, lay = (k, ro) => (wd ? B.st(Y.wood, c.map((q) => Math.min(2, q * k))) : B.st(Y.white, c.map((q) => Math.min(1.1, q * k + .004)), ro, 40)); lay(1, 95); f.rect(x0, y, x1, y1, z); if (!hi) return;
  const gl = !wd && c[0] > .35, nail = wd && seed % 5 === 0 && d.o.tiles; if (nail) { B.st(Y.white, [.05, .045, .04], 110, 200); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const X = x0 + w * (.14 + i * .24), V = y + h * (.09 + j * .135); f.rect(X - .022, V - .022, X + .022, V + .022, z + .02); } }
  else for (const s of [-.24, .24]) for (const [u, k] of [[.27, .34], [.7, .4]]) { if (gl && u > .5) { B.st(Y.white, [.05, .06, .07], 28, 60); f.rect(cx + s * w - w * .18, y + h * (u - k / 2), cx + s * w + w * .18, y + h * (u + k / 2), z + .01); } else { lay(1.25, 85); f.box(cx + s * w, y + h * u, z, z + .025, w * .36, h * k, 7); } }
  B.st(Y.white, gl ? [.7, .7, .7] : [.75, .55, .2], 70, 230); f.box(cx + w * .38, y + 1.05, z, z + .06, .05, .13, 7); if (wd) f.box(cx - w * .12, y + 1.5, z, z + .045, .07, .12, 7);
}
// balcón de hierro: repisa moldurada, barandilla y tornapuntas en voluta; «flush» es la balconera enrasada, solo con baranda
function balcon(B, f, d, cx, y, bw, zz, near, rail, flush) {
  const { hi, trim, r } = d, x0 = cx - bw / 2, x1 = cx + bw / 2; if (!flush) { B.st(d.trimL, trim); f.box(cx, y - .07, 0, zz + .06, bw + .08, .13, 7); if (near && d.o.tiles) f.box(cx, y - .16, 0, zz - .04, bw - .04, .06, 5); } B.st(Y.white, rail, 130, 190);
  if (!hi) { const n = Math.max(6, Math.round(bw / .3)); for (let i = 0; i <= n; i++) f.rect(x0 + bw * i / n - .012, y, x0 + bw * i / n + .012, y + 1, zz); f.rect(x0, y + .97, x1, y + 1.02, zz); return; }
  const n = Math.round(bw / .135); for (let i = 0; i <= n; i++) { const x = x0 + bw * i / n; near ? f.box(x, y + .5, zz - .014, zz, .014, .98, 1) : f.rect(x - .007, y + .01, x + .007, y + .99, zz); } for (const q of [.06, 1]) f.box(cx, y + q, zz - .02, zz + .014, bw, .034, 6); if (near && d.o.tiles) f.box(cx, y + .82, zz - .014, zz + .004, bw, .018, 6);
  if (!flush) { for (const s of [x0, x1]) { for (const q of [.06, 1]) f.box(s, y + q, 0, zz, .026, .03, near ? 7 : 1); if (near) for (const q of [.12, .27]) f.box(s, y + .5, q, q + .014, .014, .95, 1); }
    if (near && d.o.tiles) { const m = Math.max(2, Math.round(bw / 1.5)), P = [[.01, -.68], [.05, -.56], [.05, -.44], [.13, -.34], [.26, -.28], [.36, -.2]]; for (let i = 0; i < m; i++) { const x = x0 + .12 + (bw - .24) * i / (m - 1), e = .012; for (let k = 0; k < P.length - 1; k++) { const [a, b] = P[k], [c, g] = P[k + 1], l = Math.hypot(c - a, g - b), nz = (g - b) / l * .028, ny = -(c - a) / l * .028; for (const s of [-1, 1]) { const q = [f.p(x + s * e, y + b, a, s, 0, 0, 0, 0), f.p(x + s * e, y + g, c, s, 0, 0, 0, 0), f.p(x + s * e, y + g + ny, c + nz, s, 0, 0, 0, 0), f.p(x + s * e, y + b + ny, a + nz, s, 0, 0, 0, 0)]; s > 0 ? B.q(q[0], q[3], q[2], q[1]) : B.q(q[0], q[1], q[2], q[3]); } B.q(f.p(x - e, y + b + ny, a + nz, 0, ny * 30, nz * 30, 0, 0), f.p(x - e, y + g + ny, c + nz, 0, ny * 30, nz * 30, 0, 0), f.p(x + e, y + g + ny, c + nz, 0, ny * 30, nz * 30, 0, 0), f.p(x + e, y + b + ny, a + nz, 0, ny * 30, nz * 30, 0, 0)); } } }
    if (bw < 3 ? r() < .3 : r() < .6) pots(B, f, cx, y + .02, bw, zz, r); }
}
// balaustrada de azotea: machones, balaustres y pasamanos
function balustrade(B, f, L, y, c, hi, fine) {
  const n = Math.max(1, Math.round(L / 2.3)), s = L / n; B.st(Y.plaster, c); f.box(L / 2, y + .05, -.16, .02, L, .1, 7); f.box(L / 2, y + .8, -.18, .04, L, .09, 7); for (let i = 0; i <= n; i++) f.box(Math.min(L - .11, Math.max(.11, i * s)), y + .44, -.17, .03, .22, .88, 7);
  const q = hi ? (fine ? .2 : .26) : .5; for (let i = 0; i < n; i++) { const m = Math.max(1, Math.round((s - .3) / q)); for (let k = 0; k < m; k++) { const x = i * s + .15 + (s - .3) * (k + .5) / m; f.box(x, y + .43, -.1, -.03, hi ? .055 : .12, .66, hi ? 1 : 0); if (hi && fine) f.box(x, y + .32, -.125, -.005, .115, .22, 5); } }
}
// paso cubierto en arco con cancela de hierro
function arco(B, f, d, cx, y, w, h) {
  const { hi, wc, wm, trim } = d, R = w / 2, ys = y + h - R * .55, n = hi ? 8 : 4, P = (i, k = 1) => { const t = Math.PI * i / n; return [cx + Math.cos(t) * R * k, ys + Math.sin(t) * R * .55 * k]; }; B.st(Y.plaster, [.13, .115, .1]); f.rect(cx - R, y, cx + R, y + h, hi ? -.9 : .01); if (hi) { f.flat(cx - R, cx + R, y + h - .01, -.9, 0, -1); B.st(Y.plaster, wc.map((k) => k * .7), 128, 0, 0, 120); f.side(cx - R, y, y + h, -.9, 0, 1); f.side(cx + R, y, y + h, -.9, 0, -1); f.flat(cx - R, cx + R, y + .01, -.9, 0, 1); }
  B.st(wm, wc); for (let i = 0; i < n; i++) { const [a, b] = P(i), [c, e] = P(i + 1); f.poly([[a, b], [a, y + h], [c, y + h], [c, e]], hi ? 0 : .02); } B.st(d.trimL, trim); for (let i = 0; i < n; i++) f.poly([P(i), P(i, 1.09), P(i + 1, 1.09), P(i + 1)], .03); for (const s of [-1, 1]) f.box(cx + s * (R + .05), (y + ys) / 2, 0, .03, .1, ys - y, 1);
  if (!hi) return; B.st(Y.white, IRON, 130, 190); const m = Math.round(w / .14); for (let i = 0; i <= m; i++) { const x = cx - R + w * i / m, u = (x - cx) / R; f.box(x, (y + ys + Math.sqrt(Math.max(0, 1 - u * u)) * R * .55) / 2, -.26, -.24, .018, ys - y + Math.sqrt(Math.max(0, 1 - u * u)) * R * .55, 1); } for (const q of [.12, 1.05, 2]) f.box(cx, y + q, -.265, -.235, w, .04, 7);
}
function toldo(f, x0, x1, y, o, c) { const B = f.B, q = Math.max(3, Math.round((x1 - x0) / .42)), s = (x1 - x0) / q; for (let i = 0; i < q; i++) { B.st(Y.white, i & 1 ? [.8, .79, .74] : c, 210); const X = x0 + i * s, id = [f.p(X, y, .04, 0, .9, .4, 0, 0), f.p(X + s, y, .04, 0, .9, .4, 0, 0), f.p(X + s, y - .45, o, 0, .9, .4, 0, 0), f.p(X, y - .45, o, 0, .9, .4, 0, 0)]; B.q(id[0], id[1], id[2], id[3]); B.q(id[0], id[3], id[2], id[1]); f.rect(X, y - .65, X + s, y - .45, o); } }
// mazo de cables grapado bajo la primera planta, con su panza entre grapa y grapa
function mazo(B, f, L, y, seed) {
  const n = Math.max(1, Math.round(L / 1.7)), s = L / n; for (const [o, t, z, c] of [[0, .034, .035, .035], [-.05, .02, .024, .3], [-.085, .016, .02, .02]]) { B.st(Y.white, [c, c, c], 190); for (let i = 0; i < n; i++) { const g = .02 + ((seed * 7 + i * 13) % 9) * .006 * (o ? 1.5 : .6), A = [[i * s, y + o], [i * s + s / 2, y + o - g], [i * s + s, y + o]]; for (let k = 0; k < 2; k++) { const [a, b] = A[k], [e, h] = A[k + 1]; B.q(f.p(a, b - t, z, 0, 0, 1, 0, 0), f.p(a, b, z, 0, 0, 1, 0, 0), f.p(e, h, z, 0, 0, 1, 0, 0), f.p(e, h - t, z, 0, 0, 1, 0, 0)); B.q(f.p(a, b, 0, 0, 1, 0, 0, 0), f.p(e, h, 0, 0, 1, 0, 0, 0), f.p(e, h, z, 0, 1, 0, 0, 0), f.p(a, b, z, 0, 1, 0, 0, 0)); } if (!o) f.box(i * s + .02, y - .05, 0, .042, .02, .13, 1); } }
}
// nave de polígono: chapa granate, verde o azulada sobre el bloque, y sus bajantes
function nave(B, f, d) {
  const { L, gn, yT, seed, hi, E } = d, c = E.own ? (Math.max(...E.trim) < .82 && E.trimL === Y.plaster ? (E.trim[0] > E.trim[2] * 4 ? [.25, .05, .055] : E.trim.map((q) => q * .7)) : null) : [[.34, .08, .07], [.38, .09, .08], [.09, .19, .12], null, [.2, .27, .36]][seed % 5]; if (!c || yT - gn < 5.2 || L < 5) return; const y = Math.max(gn + 4.15, yT - 3); B.st(Y.sheet, c.map((q) => q * 2.2), 120, 30); hi ? f.box(L / 2, (y + yT) / 2, 0, .06, L, yT - y, 5) : f.rect(0, y, L, yT, .05); if (hi) { B.st(Y.white, c, 130, 40); for (const x of [.25, L - .25]) f.box(x, (gn + yT) / 2, 0, .16, .12, yT - gn, 1); }
}
function bollard(B, F, x, z, hi) { const y = F.y(x, z); B.st(Y.white, IRON, 130, 190); lathe(B, x, y, z, hi ? [[.075, 0], [.07, .1], [.045, .14], [.045, .62], [.062, .65], [.05, .7], [.062, .76], [.045, .84], [0, .87]] : [[.06, 0], [.05, .8], [0, .85]], hi ? 7 : 3); }
function lanternOn(B, f, u, y, z) { lantern(B, f.ax + f.tx * u + f.nx * z, y, f.az + f.tz * u + f.nz * z, false, .62); }
function tejaroz(B, f, cx, y, w) { B.st(Y.roof, [1.05, .9, .8]); const a = SX[Y.roof], q = [f.p(cx - w / 2, y + .34, .02, 0, .8, .6, 0, 0), f.p(cx + w / 2, y + .34, .02, 0, .8, .6, w * a, 0), f.p(cx + w / 2, y, .62, 0, .8, .6, w * a, .5), f.p(cx - w / 2, y, .62, 0, .8, .6, 0, .5)]; B.q(q[3], q[2], q[1], q[0]); B.st(Y.wood, [.5, .32, .2]); f.box(cx, y - .03, 0, .6, w - .06, .06, 7); for (const s of [-.42, .42]) f.box(cx + s * w, y - .16, 0, .42, .09, .22, 7); }
// cierro: mirador de hierro y cristal sobre repisa moldurada
function cierro(B, f, cx, y, w, h, trim) { const Z = .46, W = [.82, .82, .79]; B.st(Y.plaster, trim); f.box(cx, y - .07, 0, Z + .1, w + .2, .14, 7); f.box(cx, y - .2, 0, Z - .1, w - .1, .14, 7); f.box(cx, y + h + .06, 0, Z + .12, w + .24, .13, 7); B.st(Y.white, W, 110); f.box(cx, y + .38, 0, Z, w, .78, 7); B.st(Y.rooms, W1, 128, 0, 30); f.rect(cx - w / 2 + .04, y + .78, cx + w / 2 - .04, y + h - .02, Z - .02, [.26, .49, 0, 1]); for (const s of [-1, 1]) f.side(cx + s * (w / 2 - .02), y + .78, y + h, 0, Z - .03, s); B.st(Y.white, W, 110); for (const q of [-.5, -.17, .17, .5]) f.box(cx + q * (w - .05), y + h / 2 + .35, Z - .04, Z + .015, .055, h - .7, 5); for (const q of [.8, .8 + (h - .8) * .72, h - .03]) f.box(cx, y + q, 0, Z + .012, w, .05, 7); }
function frame(B, f, d, cx, y, w, h, trim, floor) { // recercado y alféizar
  if (d.ind) return; B.st(d.trimL, trim); const e = .11, z = .03; if (d.arq) { const q = Math.min(.3, h * .2), R = w / 2, n = 8, P = (i, o) => { const t = Math.PI * i / n; return [cx + Math.cos(t) * (R + o), y + h - q + Math.sin(t) * (q + o)]; }; for (const s of [-.5, .5]) f.box(cx + s * (w + e), y + (h - q) / 2, 0, z, e, h - q, 1); for (let i = 0; i < n; i++) f.poly([P(i, 0), P(i, e), P(i + 1, e), P(i + 1, 0)], z); if (!floor) f.box(cx, y - .04, 0, .1, w + .24, .075, 7); } else if (d.hi) { for (const s of [-.5, .5]) f.box(cx + s * (w + e), y + h / 2, 0, z, e, h + (floor ? 0 : .02), 1); f.box(cx, y + h + e / 2, 0, z + .005, w + 2 * e, e, 7); if (!floor) f.box(cx, y - .04, 0, .1, w + .24, .075, 7); } else { f.rect(cx - w / 2 - e, y, cx - w / 2, y + h, z); f.rect(cx + w / 2, y, cx + w / 2 + e, y + h, z); f.rect(cx - w / 2 - e, y + h, cx + w / 2 + e, y + h + e, z); if (!floor) f.rect(cx - w / 2 - .12, y - .08, cx + w / 2 + .12, y, z + .02); }
}
function pots(B, f, cx, y, w, z, r) { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const x = cx - w / 2 + (i + .5) * w / n, q = r() < .5 ? [.5, .02, .035] : [.6, .1, .24]; B.st(Y.white, r() < .7 ? [.32, .11, .05] : [.05, .1, .28], 210); f.box(x, y + .09, z - .19, z - .04, .16, .17, 3); f.box(x, y + .175, z - .2, z - .03, .19, .03, 7); for (let k = 0; k < 15; k++) { const v = k < 9, a = r() * 6.28, b = Math.sqrt(r()) * .13, c = r(), e = v ? .034 + r() * .036 : .02 + r() * .018, X = x + Math.cos(a) * b, V = y + .22 + r() * .17 - (b > .09 ? .06 : 0), Z = z - .115 + Math.sin(a) * b * .8; B.st(Y.white, v ? [.03 + c * .03, .09 + c * .09, .024] : q.map((m) => m * (.7 + c * .5)), 205); const L = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]].map(([m, , o]) => [X + m * e * (.8 + c * .5), V + o * e * .5, Z + o * e]), t = [X + (c - .5) * e, V + e * .9, Z + e * .3], g = [X, V - e * .8, Z]; for (let m = 0; m < 4; m++) { const A = L[m], C = L[(m + 1) % 4], nx = (A[0] + C[0]) / 2 - X, nz = (A[2] + C[2]) / 2 - Z, l = Math.hypot(nx, nz) || 1; B.t(f.p(...A, nx / l * .7, .6, nz / l * .7, 0, 0), f.p(...C, nx / l * .7, .6, nz / l * .7, 0, 0), f.p(...t, nx / l * .4, .9, nz / l * .4, 0, 0)); B.t(f.p(...C, nx / l * .8, -.5, nz / l * .8, 0, 0), f.p(...A, nx / l * .8, -.5, nz / l * .8, 0, 0), f.p(...g, 0, -1, 0, 0, 0)); } } } }

// ---- Tapia de solar o patio
function wall(B, F, t, hi, T, fine) {
  const a = [t[0] / 100, t[1] / 100], b = [t[2] / 100, t[3] / 100], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, sx = t.length > 5 ? t[5] / 100 : mx, sz = t.length > 5 ? t[6] / 100 : mz /* los remates copian el color y la altura del muro que tapan */, s = (Math.abs(Math.round(sx * 7) * 31 + Math.round(sz * 5) * 17)) >>> 0, r = rng(s), g = F.ground(mx, mz) + F.lift(mx, mz), f = new Face(B, a, b, g), L = f.len, gl = Math.min(F.ground(...a), F.ground(...b)) - .3, h = 2.05 + r() * .75, y1 = g + h, c = pick(r, [[60, [1, 1, .98]], [15, [1, .95, .86]], [10, [.85, .85, .84]], [10, [.95, .75, .5]]]), bk = r() < .16;
  const gate = L > 5 && r() < .6 ? [L * (.25 + r() * .5), Math.min(3.2, L * .4)] : null; B.st(bk ? Y.brick : Y.plaster, bk ? W1 : c);
  const seg = gate ? [[0, gate[0] - gate[1] / 2], [gate[0] + gate[1] / 2, L]] : [[0, L]]; for (const [x0, x1] of seg) { B.st(bk ? Y.brick : Y.plaster, bk ? W1 : c); f.rect(x0, gl, x1, y1); f.flat(x0, x1, y1, -.2, 0, 1); { const bf = new Face(B, b, a, g); bf.rect(L - x1, gl, L - x0, y1, .2); } if (hi) { f.side(x0, gl, y1, -.2, 0, -1); f.side(x1, gl, y1, -.2, 0, 1); const m = r() < .5; B.st(m ? Y.brick : Y.stone, W1); f.box((x0 + x1) / 2, y1 + .03, -.24, .04, x1 - x0, .07, 7); B.st(Y.plaster, r() < .5 ? [.92, .55, .12] : [.5, .5, .5]); if (!bk) f.box((x0 + x1) / 2, g + .3, 0, .025, x1 - x0, .7, 2); } }
  if (gate) { const [x, w] = gate, k = [[.05, .11, .07], [.16, .08, .04], [.03, .03, .035], [.5, .5, .5]][s % 4]; B.st(Y.sheet, k.map((q) => q * 1.7), 110, 60); f.rect(x - w / 2, g - .3, x + w / 2, y1 - .1, -.08); new Face(B, b, a, g).rect(L - x - w / 2, g - .3, L - x + w / 2, y1 - .1, .12); /* la puerta también se ve por dentro */ if (hi) { B.st(Y.white, k, 120, 90); f.box(x, y1 - .1, -.1, -.03, w, .07, 6); f.box(x, g + h / 2, -.08, -.04, .06, h - .2, 1); B.st(bk ? Y.brick : Y.plaster, bk ? W1 : c); for (const q of [-1, 1]) f.box(x + q * (w / 2 + .18), g + h / 2 + .1, -.28, .08, .36, h + .3, 3); } }
  if (hi && s % 6 === 2 && F.urb(mx, mz) > 1) { const e = seg.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a)), l = e[1] - e[0], w = Math.min(l - .4, 2 + r() * 3.5); if (w > 1.2) { const x = e[0] + .2 + r() * (l - .4 - w); buganvilla(B, T, f, x, x + w, y1, r, fine); } }
}

// ---- Farolas: fernandina (0), báculo de avenida (1) y brazo de pared (2)
const LP = [[.2, 0], [.2, .12], [.15, .16], [.15, .5], [.18, .54], [.11, .64], [.1, .95], [.13, 1], [.07, 1.08], [.055, 1.6], [.075, 1.64], [.05, 1.7], [.04, 2.75], [.07, 2.8], [.035, 2.88], [.035, 3.05], [.11, 3.1], [.12, 3.14]];
function lathe(B, x, y, z, P, n, h0 = y) { const id = []; for (let i = 0; i < P.length; i++) for (let j = 0; j <= n; j++) { const a = j / n * 6.2832, c = Math.cos(a), s = Math.sin(a); id.push(B.v(x + c * P[i][0], y + P[i][1], z + s * P[i][0], c, 0, s, j / n, P[i][1], y + P[i][1] - h0)); } for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; B.q(id[a], id[a + n + 1], id[a + n + 2], id[a + 1]); } }
function lantern(B, x, y, z, hi, s = 1) { // farol de cuatro cristales con la base en y
  B.st(Y.white, [1, .82, .5], 90, 0, 250); const P = [[.125 * s, 0], [.2 * s, .46 * s]]; const id = []; for (let i = 0; i < 2; i++) for (let j = 0; j <= 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), n = Math.sin(a); id.push(B.v(x + c * P[i][0], y + P[i][1], z + n * P[i][0], c, 0, n, 0, 0, 3)); } for (let j = 0; j < 4; j++) B.q(id[j], id[j + 5], id[j + 6], id[j + 1]);
  B.st(Y.white, IRON, 130, 190); lathe(B, x, y + .44 * s, z, [[.24 * s, 0], [.235 * s, .04 * s], [.1 * s, .2 * s], [.1 * s, .24 * s], [.02 * s, .32 * s], [.03 * s, .38 * s], [0, .42 * s]], 4, y - 3); if (hi) for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), n = Math.sin(a), f = new Face(B, [x + c * .165 * s - n * .01, z + n * .165 * s + c * .01], [x + c * .165 * s + n * .01, z + n * .165 * s - c * .01], y - 3); const q = [f.p(0, y, -.03 * s, 0, 0, 1, 0, 0), f.p(0, y + .47 * s, .045 * s, 0, 0, 1, 0, 0), f.p(.02, y + .47 * s, .045 * s, 0, 0, 1, 0, 0), f.p(.02, y, -.03 * s, 0, 0, 1, 0, 0)]; B.q(q[0], q[1], q[2], q[3]); B.q(q[0], q[3], q[2], q[1]); }
}
export function lampHead(l) { const x = l[0] / 100, z = l[1] / 100, a = l[2] / 1000, k = l[3], s = Math.sin(a), c = Math.cos(a); return k === 1 ? [x + s * 1.5, 7.55, z + c * 1.5] : k === 2 ? [x + s * .55, 3.55, z + c * .55] : [x, 3.4, z]; }
function lamp(B, F, l, hi) {
  const x = l[0] / 100, z = l[1] / 100, k = l[3], y = F.y(x, z), [hx, hy, hz] = lampHead(l); B.st(Y.white, IRON, 130, 190);
  if (k === 0) { B.st(Y.stone, W1); if (hi) { const f = new Face(B, [x - .26, z - .26], [x + .26, z - .26], y); f.box(.26, y + .03, -.52, 0, .52, .1, 3); } B.st(Y.white, IRON, 130, 190); lathe(B, x, y + .06, z, hi ? LP : [[.17, 0], [.12, .6], [.06, 1.1], [.045, 2.8], [.1, 3.14]], hi ? 9 : 4); lantern(B, x, y + 3.2, z, hi); } else if (k === 1) {
    B.st(Y.white, [.32, .33, .34], 110, 170); lathe(B, x, y, z, [[.13, 0], [.12, .9], [.07, 1], [.05, 7.4]], hi ? 8 : 4); const n = 5, a = l[2] / 1000, s = Math.sin(a), c = Math.cos(a), f = new Face(B, [x, z], [x + c, z - s], y); const g = new Face(B, [x - c * .03, z + s * .03], [x + c * .03, z - s * .03], y); void f; for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; const Q = (t, dy, sd) => { const d = t * 1.5, yy = y + 7.35 + Math.sin(t * 1.57) * .22 + dy; return B.v(x + s * d + c * sd, yy, z + c * d - s * sd, 0, dy > 0 ? 1 : -1, 0, 0, 0, 7); }; for (const dy of [.03, -.03]) { const q = [Q(u, dy, -.035), Q(v, dy, -.035), Q(v, dy, .035), Q(u, dy, .035)]; dy > 0 ? B.q(q[0], q[1], q[2], q[3]) : B.q(q[0], q[3], q[2], q[1]); } } void g;
    const hF = new Face(B, [hx - c * .14, hz + s * .14], [hx + c * .14, hz - s * .14], y); hF.box(.14, y + 7.57, -.3, .3, .28, .09, 3); B.st(Y.white, [1, .86, .6], 90, 0, 250); hF.flat(.02, .26, y + 7.52, -.26, .26, -1);
  } else { const a = l[2] / 1000, s = Math.sin(a), c = Math.cos(a), f = new Face(B, [x + c * .02, z - s * .02], [x - c * .02, z + s * .02], y); const sg = f.nx * s + f.nz * c > 0 ? f : new Face(B, [x - c * .02, z + s * .02], [x + c * .02, z - s * .02], y); sg.box(.02, y + 3.32, 0, .56, .035, .035, 7); sg.box(.02, y + 3.2, 0, .03, .06, .5, 3); sg.box(.02, y + 3.12, 0, .3, .02, .02, 7); lantern(B, hx, y + 3.36, hz, hi, .85); }
}
// alcorque de ladrillo en los árboles de acera y plaza
function pit(B, F, x, z) { if (F.urb(x, z) < 1 || F.road(x, z).d > 14 && !F.areaAt(x, z, ['plaza', 'parking']) || F.areaAt(x, z, ['park', 'albero', 'grass', 'pitch', 'water', 'cemetery'])) return; const y = F.y(x, z); B.st(Y.soil, [.95, .72, .5]); const q = [[0, -.66], [-.66, 0], [0, .66], [.66, 0]].map(([a, b]) => B.v(x + a, y + .022, z + b, 0, 1, 0, a * .3 + x, b * .3 + z, 0)); B.q(q[0], q[1], q[2], q[3]); B.st(Y.brick, [1.05, .8, .66]); lathe(B, x, y, z, [[.82, -.03], [.82, .07], [.64, .07], [.64, 0]], 4); }
function bench(B, F, [x, z, a, k]) { x /= 100; z /= 100; a /= 1000; const y = F.y(x, z), s = Math.sin(a), c = Math.cos(a), f0 = new Face(B, [x - c * .8, z + s * .8], [x + c * .8, z - s * .8], y), f = f0.nx * s + f0.nz * c > 0 ? f0 : new Face(B, [x + c * .8, z - s * .8], [x - c * .8, z + s * .8], y);
  if (k === 1) { B.st(Y.white, [.05, .1, .07], 150, 60); lathe(B, x, y, z, [[.2, .06], [.24, .75], [.26, .78], [.24, .82]], 10); return; } B.st(Y.white, IRON, 130, 190); for (const q of [.06, 1.54]) { f.box(q, y + .21, -.2, -.16, .04, .42, 1); f.box(q, y + .21, .16, .2, .04, .42, 1); f.box(q, y + .42, -.2, .2, .04, .04, 7); f.box(q, y + .62, -.24, -.2, .04, .44, 1); } B.st(Y.wood, [1.1, .9, .7]); for (let i = 0; i < 4; i++) f.box(.8, y + .45, -.17 + i * .1, -.09 + i * .1, 1.6, .03, 7); for (const q of [.6, .74]) { f.box(.8, y + q, -.235, -.21, 1.6, .1, 7); const g = new Face(B, [f.ax + f.tx * 1.6, f.az + f.tz * 1.6], [f.ax, f.az], y); g.box(.8, y + q, .21, .24, 1.6, .1, 2); } }
function bins(B, F, [x, z, a], hi) { x /= 100; z /= 100; a /= 1000; const y = F.ground(x, z), s = Math.sin(a), c = Math.cos(a); for (const [i, k] of [[-1.55, [.05, .2, .09]], [0, [.32, .33, .32]], [1.55, [.55, .38, .03]]]) { const X = x + c * i, Z = z - s * i, w = 1.35, q = new Face(B, [X - c * w / 2, Z + s * w / 2], [X + c * w / 2, Z - s * w / 2], y), f = q.nx * s + q.nz * c > 0 ? q : new Face(B, [X + c * w / 2, Z - s * w / 2], [X - c * w / 2, Z + s * w / 2], y), g = new Face(B, [f.ax + f.tx * w, f.az + f.tz * w], [f.ax, f.az], y); B.st(Y.white, k, 150); f.box(w / 2, y + .72, -.5, .5, w, 1.2, 3); g.rect(0, y + .12, w, y + 1.32, .5); B.st(Y.white, k.map((v) => v * .6), 150); f.box(w / 2, y + 1.38, -.54, .54, w + .06, .12, 7); if (hi) { f.box(w / 2, y + 1.05, .5, .53, w * .8, .07, 7); B.st(Y.white, [.02, .02, .02], 200); for (const u of [.15, w - .15]) for (const v of [-.4, .4]) f.box(u, y + .07, v - .06, v + .06, .06, .14, 1); } } }
export const debugLibs = { rng, Face, Buf, lathe, SX, SY, plazaRoad };
