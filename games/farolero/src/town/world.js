// El pueblo en marcha: pide trozos al worker según te mueves, coloca árboles y coches por instancias, choca con las paredes y lleva las sombras contigo.
import * as THREE from 'three';
import { V3, clamp, ss } from '../util.js';
import { dress } from './calles.js';
import { CHOCA } from './enseres.js';
import { Field } from './field.js';
import { lampHead } from './mesh.js';
import { settleMarks, isCut } from './landmarks.js';
import './temples.js';
import './sites.js';
import { townMaterial, useFar, farU } from './material.js';
import { Plants, SPEC } from './plants.js';
import { Hierba } from './hierba.js';
import { car } from '../street.js';
import LO from '../cars_lo.json';

const COL = [[.62, .64, .66], [.86, .86, .84], [.02, .02, .022], [.16, .17, .18], [.03, .08, .2], [.4, .03, .03], [.5, .44, .34], [.05, .12, .1]], CELL = 8, HC = [2.12, 2.36, 2.2], KIND = ['hatch', 'sedan', 'suv'];
const key = (i, j) => (i + 800) * 4000 + j + 800;

const hit = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
export class Town {
  constructor(scene, renderer, stage, Q) {
    this.scene = scene; this.renderer = renderer; this.stage = stage; this.Q = Q; this.group = new THREE.Group(); this.group.name = 'pueblo'; scene.add(this.group);
    const L = Q.lite; this.R0 = Q.r0 || (L ? 42 : 78); this.R1 = Q.r1 || (L ? 150 : 300); this.Rt = L ? 110 : 240; this.Rn = L ? 24 : 46; this.Rc = L ? 85 : 190; this.fog = L ? .0088 : .0052;
    this.ch = new Map(); this.free = []; this.queue = []; this.ready = []; this.anchor = V3(1e9, 0, 0); this.pa = V3(1e9, 0, 0); this.fa = V3(1e9, 0, 0); this.lampK = { value: 1 }; this.extra = []; this.dirty = 0; this.tris = 0; this.dark = { value: new THREE.Vector3() }; this.dark2 = { value: new THREE.Vector3() }; this.tick = 0;
  }
  async load(progress = () => {}) {
    const Q = this.Q; let n = 0; const url = new URL('town/town.json', document.baseURI).href; const [J, pb, mt] = await Promise.all([fetch(url).then((r) => r.json()), fetch(new URL('town/paso.bin', document.baseURI).href).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null), townMaterial({ relieve: Q.relieve, size: Q.lite ? 512 : 1024, aniso: Q.lite ? Q.aniso * 2 : 8, lite: Q.lite, origin: [-900, -1100], night: this.stage.night, lamps: this.lampK, dark: this.dark, dark2: this.dark2, wet: this.stage.mojado, go: this.stage.gotea, time: this.stage.time, tick: () => progress(++n / 80) })]);
    this.J = J; this.F = new Field(J); this.plano(pb); dress(J, this.F); this.mat = mt.m; this.matU = mt.U; this.zones = J.zones; for (const m of Object.values(this.stage.mats)) if (m.isMeshStandardMaterial && m.receive !== false) useFar(m);
    this.spawn = () => { // si un trozo falla se repite, y si un obrero se queda colgado se pone otro: sin esto las calles siguientes chocaban sin verse
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { w.job = null; this.free.push(w); if (data.ready) return; const c = this.ch.get(data.key); if (c) { c.busy = false; if (data.fail) { c.bad = (c.bad || 0) + 1; console.warn('trozo', data.key, data.fail); } else if (c.want === data.lod) this.ready.push(data); } if (data.ms) this.ms = Math.max(this.ms || 0, data.ms); };
      w.onerror = (e) => { e.preventDefault?.(); this.swap(w); }; w.postMessage({ url, o: { tiles: !Q.lite } }); return w; };
    this.workers = Array.from({ length: Q.lite ? 1 : 2 }, this.spawn);
    this.clear(); this.colliders(); this.props(); this.shadows(); if (Q.hierba) this.hierba = new Hierba(this, this.matU, { d: Q.hierba, lite: Q.lite, sun: this.stage.sunDir, sunK: this.stage.sunK });
  }

  swap(w) { const i = this.workers.indexOf(w); if (i < 0) return; w.terminate(); this.free = this.free.filter((q) => q !== w); const c = w.job && this.ch.get(w.job.key); if (c) { c.busy = false; c.bad = (c.bad || 0) + 1; } this.workers[i] = this.spawn(); }
  // fuera árboles, coches y farolas que caen dentro de un campo de juego o encima de un monumento
  clear() { const J = this.J, M = settleMarks(this.F).filter((m) => !m.keep && (m.solid?.length || m.free)); for (const c of Object.values(J.C)) for (const k of ['a', 'c', 'l', 'b', 'k']) c[k] = c[k].filter(([x, z]) => { x /= 100; z /= 100; if (k === 'a' && this.F.areaAt(x, z, ['pitch'])) return false; for (const m of M) { const c = Math.cos(m.a || 0), s = Math.sin(m.a || 0), dx = x - m.x, dz = z - m.z, u = dx * c + dz * s, v = dz * c - dx * s; if (m.free && Math.abs(u) < m.free[0] && Math.abs(v) < m.free[1]) return false; for (const [a, b, w, d = w] of m.solid || []) if (Math.abs(u - a) < w + (k === 'a' ? .9 : .5) && Math.abs(v - b) < d + (k === 'a' ? .9 : .5)) return false; } return true; }); }

  // ---- Colisiones: tramos de pared, círculos y cajas giradas en una rejilla de 8 m
  colliders() {
    const J = this.J, H = this.hash = new Map(), at = (x, z) => { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); return H.get(k) || H.set(k, { s: [], c: [], b: [] }).get(k); };
    const seg = (ax, az, bx, bz, h, two) => { const l = Math.hypot(bx - ax, bz - az); if (l < .05) return; const s = { ax, az, bx, bz, l, tx: (bx - ax) / l, tz: (bz - az) / l, h, two }, done = new Set(), n = Math.ceil(l / 4); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; for (const [u, v] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) { const c = at(x + u, z + v); if (!done.has(c)) { done.add(c); c.s.push(s); } } } };
    this.seg = seg; this.circle = (x, z, r, small, h = 4) => { const o = { x, z, r, small, h }, d = new Set(); for (const [u, v] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) { const c = at(x + u, z + v); if (!d.has(c)) { d.add(c); c.c.push(o); } } return o; };
    this.obb = (x, z, a, w, d) => { const o = { x, z, s: Math.sin(a), c: Math.cos(a), w, d }, q = new Set(), R = Math.hypot(w, d) + 1; for (const u of [-R, 0, R]) for (const v of [-R, 0, R]) { const c = at(x + u, z + v); if (!q.has(c)) { q.add(c); c.b.push(o); } } return o; };
    for (const C of Object.values(J.C)) {
      for (const v of C.v = C.v.filter((v) => !isCut(v, true))) for (let i = 0; i < v[12].length; i += 6) { // los volúmenes sustituidos por un monumento chocan con la forma de este
        const w = v[12]; /* las medianeras también: alguna queda al aire y por ahí se entraba en la casa */ seg(w[i] / 100, w[i + 1] / 100, w[i + 2] / 100, w[i + 3] / 100, v[1] / 100 + v[0] / 100); }
      for (const t of C.t) seg(t[0] / 100, t[1] / 100, t[2] / 100, t[3] / 100, this.F.ground(t[0] / 100, t[1] / 100) + 2.4, true); for (const t of C.p) seg(t[0] / 100, t[1] / 100, t[2] / 100, t[3] / 100, 7);
      for (const [x, z, r, k] of C.a) this.circle(x / 100, z / 100, k === 5 ? .3 : k === 0 ? .14 : k === 3 ? .3 : .24, k === 0 || k === 5 || k === 3); for (const [x, z, , k] of C.l) if (k !== 2) this.circle(x / 100, z / 100, .2, true);
      for (const [x, z] of C.o || []) this.circle(x / 100, z / 100, .1, true, 1);
      for (const [x, z, a, t] of C.j || []) { const c = CHOCA[t]; if (c) c.length > 1 ? this.obb(x / 100, z / 100, -a / 1000, c[0], c[1]) : this.circle(x / 100, z / 100, c[0], true, t === 4 ? 4 : 1); }
      for (const [x, z, a, k] of C.c) this.obb(x / 100, z / 100, a / 1000, .9, HC[k]); for (const [x, z, a, k] of C.b) k ? this.circle(x / 100, z / 100, .26, true) : this.obb(x / 100, z / 100, a / 1000, .85, .3); for (const [x, z, a] of C.k) this.obb(x / 100, z / 100, a / 1000, 2.3, .55);
    }
    for (const [ax, az, bx, bz, h] of this.stage?.solids || []) seg(ax, az, bx, bz, h);
    for (const m of settleMarks(this.F)) { const c = Math.cos(m.a || 0), k = Math.sin(m.a || 0), g = this.F.y(m.x, m.z); for (const [u, v, w, d] of m.solid || []) { const x = m.x + u * c - v * k, z = m.z + u * k + v * c; if (d === undefined) this.circle(x, z, w, w < .4, g + 3); else { this.obb(x, z, -(m.a || 0), w, d); const P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [m.x + (u + a) * c - (v + b) * k, m.z + (u + a) * k + (v + b) * c]); for (let i = 0; i < 4; i++) seg(...P[i], ...P[(i + 1) % 4], g + 3); } } }
  }
  cruza(ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az; if (Math.abs(vx) + Math.abs(vz) < 1e-5) return false; const k0 = key(Math.floor(ax / CELL), Math.floor(az / CELL)), k1 = key(Math.floor(bx / CELL), Math.floor(bz / CELL));
    for (const k of k0 === k1 ? [k0] : [k0, k1]) for (const s of this.hash.get(k)?.s || []) { const d0 = (ax - s.ax) * s.tz - (az - s.az) * s.tx, d1 = (bx - s.ax) * s.tz - (bz - s.az) * s.tx; if (d0 > 0 === d1 > 0 || (!s.two && d0 <= 0)) continue; const f = d0 / (d0 - d1), t = (ax + vx * f - s.ax) * s.tx + (az + vz * f - s.az) * s.tz; if (t > -.02 && t < s.l + .02) return true; }
    return false;
  }
  // plano de paso (lo saca tools/town/manzanas.py): 1 donde se llega andando desde la plaza; patios, solares cercados y huecos entre casas son 0
  plano(b) {
    if (!b || b.byteLength < 8) return; const d = new Uint8Array(b), w = d[0] | d[1] << 8, h = d[2] | d[3] << 8, M = new Uint8Array(w * h); let p = 0, on = 0;
    for (let i = 4; i < d.length;) { let n = 0, k = 0, c; do { c = d[i++]; n |= (c & 127) << k; k += 7; } while (c & 128); if (on) M.fill(1, p, p + n); p += n; on ^= 1; } if (p === w * h) this.pl = { M, w, h };
  }
  paso(x, z) { const P = this.pl; if (!P || x > 3000) return true; const i = Math.floor(x + 900), j = Math.floor(z + 1100); return i < 0 || j < 0 || i >= P.w || j >= P.h || P.M[j * P.w + i] === 1; }
  hondo(x, z) { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.paso(x + a, z + b)) return false; return true; } // bien dentro de lo cerrado, no en su borde
  // la casilla abierta más próxima, para sacar a alguien del corazón de una manzana
  fuera(x, z) { const P = this.pl; if (this.paso(x, z)) return [x, z]; let b = null, m = 1e9; const i0 = Math.floor(x + 900), j0 = Math.floor(z + 1100); for (let r = 1; r < 400 && r * r <= m; r++) for (let k = -r; k <= r; k++) for (const [i, j] of [[i0 + k, j0 - r], [i0 + k, j0 + r], [i0 - r, j0 + k], [i0 + r, j0 + k]]) { const d = (i - i0) ** 2 + (j - j0) ** 2; if (d < m && i >= 0 && j >= 0 && i < P.w && j < P.h && P.M[j * P.w + i]) { m = d; b = [i - 899.5, j - 1099.5]; } } return b || [x, z]; }
  collide(p, r, big) {
    if (p.x > 3000 && this.sub) return this.sub.collide(p, r, big);
    let mx = 0, mz = 0; for (let it = 0; it < 2; it++) { mx = p.x; mz = p.z;
      const seen = new Set(), i0 = Math.floor((p.x - r) / CELL), i1 = Math.floor((p.x + r) / CELL), j0 = Math.floor((p.z - r) / CELL), j1 = Math.floor((p.z + r) / CELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const c = this.hash.get(key(i, j)); if (!c) continue;
        for (const s of c.s) { if (seen.has(s)) continue; seen.add(s); const dx = p.x - s.ax, dz = p.z - s.az, t = dx * s.tx + dz * s.tz, d = dx * s.tz - dz * s.tx; if (t > 0 && t < s.l) { if (s.two ? d < r && d > -r : d < r && d > -.45) { const q = (s.two && d < 0 ? -r : r) - d; p.x += s.tz * q; p.z -= s.tx * q; } } else { const ex = t <= 0 ? s.ax : s.bx, ez = t <= 0 ? s.az : s.bz, qx = p.x - ex, qz = p.z - ez, q = Math.hypot(qx, qz); if (q < r && q > 1e-4 && (s.two || d > -.2)) { p.x = ex + qx / q * r; p.z = ez + qz / q * r; } } }
        for (const o of c.c) { if (o.off || seen.has(o) || (big && o.small)) continue; seen.add(o); const dx = p.x - o.x, dz = p.z - o.z, m = o.r + r * (big ? .6 : 1), d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
        for (const o of c.b) { if (o.off || seen.has(o)) continue; seen.add(o); const dx = p.x - o.x, dz = p.z - o.z; let u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c; const cu = clamp(u, -o.w, o.w), cv = clamp(v, -o.d, o.d), eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= r) continue; if (d > 1e-4) { u = cu + eu / d * r; v = cv + ev / d * r; } else { const a = o.w - Math.abs(u), b = o.d - Math.abs(v); if (a < b) u = Math.sign(u || 1) * (o.w + r); else v = Math.sign(v || 1) * (o.d + r); } p.x = o.x + u * o.c + v * o.s; p.z = o.z - u * o.s + v * o.c; }
      }
    }
    // si a la segunda sigue empujado es que está apretado entre dos paredes, y si el paso ha cruzado una es que la esquina lo ha escupido al otro lado: vuelve a donde cabía
    if (p.qx !== undefined && Math.hypot(p.qx - p.x, p.qz - p.z) < 1 && (Math.hypot(p.x - mx, p.z - mz) > .03 || this.cruza(p.qx, p.qz, p.x, p.z))) { p.x = p.qx; p.z = p.qz; } else { p.qx = p.x; p.qz = p.z; }
    const e = this.lim(p.x, p.z) - r; if (e < 0) { const [gx, gz] = this.grad(p.x, p.z); p.x -= gx * e; p.z -= gz * e; this.edge = 2; }
  }
  // metros que faltan hasta el final del mapa: 118 m más allá de la última casa o el borde del plano
  // los huecos entre el pueblo y las fincas sueltas se rellenan (cierre de 150 m): si algo se ve cerca y en línea recta, se llega en línea recta
  get campo() {
    if (this.cmp) return this.cmp; const F = this.F, w = F.w, h = F.h, D = 150 / 8, dt = (on) => { const A = new Float32Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), pass = (o, s, m) => { for (let q = 0; q < m; q++) f[q] = A[o + q * s]; let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < m; q++) { let s0; while ((s0 = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--; v[++k] = q; z[k] = s0; z[k + 1] = 1e9; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; A[o + q * s] = (q - v[k]) ** 2 + f[v[k]]; } }; for (let i = 0; i < w * h; i++) A[i] = on(i) ? 0 : 1e8; for (let i = 0; i < w; i++) pass(i, w, h); for (let j = 0; j < h; j++) pass(j * w, 1, w); return A; };
    const a = dt((i) => F.urbG[i] > -118), b = dt((i) => a[i] > D * D), g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = Math.max(F.urbG[i] + 118, (Math.sqrt(b[i]) - D) * 8); return this.cmp = g;
  }
  lim(x, z) { const F = this.F; return Math.min(F.bil(this.campo, x, z), x - F.x0 - 5, F.x0 + (F.w - 1) * 8 - 5 - x, z - F.z0 - 5, F.z0 + (F.h - 1) * 8 - 5 - z); }
  // si se puede llegar andando desde la plaza sin cruzar la linde: hay fincas sueltas que caen al otro lado
  reach(x, z) {
    const F = this.F, c = 4; if (!this.rch) { const w = Math.ceil((F.w - 1) * 8 / c), h = Math.ceil((F.h - 1) * 8 / c), R = new Uint8Array(w * h), at = (i, j) => this.lim(F.x0 + (i + .5) * c, F.z0 + (j + .5) * c) > 1, L = [Math.floor((20 - F.z0) / c) * w + Math.floor(-F.x0 / c)]; R[L[0]] = 1; while (L.length) { const q = L.pop(), i = q % w, j = (q - i) / w; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = v * w + u; if (u < 0 || v < 0 || u >= w || v >= h || R[k]) continue; R[k] = at(u, v) ? 1 : 2; if (R[k] === 1) L.push(k); } } this.rch = { R, w, h }; }
    const { R, w, h } = this.rch, i = Math.floor((x - F.x0) / c), j = Math.floor((z - F.z0) / c); return i >= 0 && j >= 0 && i < w && j < h && R[j * w + i] === 1;
  }
  grad(x, z) { const g = 3, gx = this.lim(x + g, z) - this.lim(x - g, z), gz = this.lim(x, z + g) - this.lim(x, z - g), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; }
  // la linde: postes, alambre y chumberas donde acaba el mapa, para que se vea por qué no se pasa
  linde(P) {
    if (!this.lin) { const m = (g, c, n) => { const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .9 }), n); useFar(o.material); o.frustumCulled = false; o.castShadow = !this.Q.lite; o.receiveShadow = true; o.count = 0; o.name = 'linde'; this.scene.add(o); return o; }; const pad = new THREE.SphereGeometry(1, 9, 6).scale(.17, .25, .045).translate(0, .23, 0); this.lin = { post: m(new THREE.CylinderGeometry(.045, .055, 1.45, 6).translate(0, .6, 0), 0x5b4a38, 60), wire: m(new THREE.BoxGeometry(.014, .014, 1), 0x8a8780, 180), pad: m(pad, 0x46582f, this.Q.lite ? 360 : 900) }; }
    const L = this.lin, o = this.o, off = () => { for (const k in L) { L[k].count = 0; L[k].visible = false; } }; if (this.lim(P.x, P.z) > 62) { off(); return; } let x = P.x, z = P.z; for (let i = 0; i < 10; i++) { const e = this.lim(x, z) + .5, [a, b] = this.grad(x, z); x -= a * e; z -= b * e; }
    const run = (s) => { const R = []; let X = x, Z = z; for (let i = 0; i < 25; i++) { const [a, b] = this.grad(X, Z); X += -b * s * 2.7; Z += a * s * 2.7; for (let k = 0; k < 2; k++) { const e = this.lim(X, Z) + .5, [c, d] = this.grad(X, Z); X -= c * e; Z -= d * e; } R.push([X, Z]); } return R; }, Q = [...run(-1).reverse(), [x, z], ...run(1)], y = Q.map(([a, b]) => this.F.ground(a, b)), h = (a, b, k) => { const q = Math.sin(a * 12.9 + b * 78.2 + k * 37.7) * 43758.5; return q - Math.floor(q); }; let n = 0, w = 0, q = 0;
    Q.forEach(([a, b], i) => { o.position.set(a, y[i], b); o.rotation.set((h(a, b, 1) - .5) * .12, h(a, b, 2) * 6, (h(a, b, 3) - .5) * .12); o.scale.setScalar(1); o.updateMatrix(); L.post.setMatrixAt(n++, o.matrix); const e = Q[i + 1]; if (!e) return; const dx = e[0] - a, dz = e[1] - b, l = Math.hypot(dx, dz); if (l > 6) return; for (const t of [.35, .72, 1.08]) { o.position.set(a + dx / 2, (y[i] + y[i + 1]) / 2 + t, b + dz / 2); o.rotation.set(-Math.atan2(y[i + 1] - y[i], l), Math.atan2(dx, dz), 0, 'YXZ'); o.scale.set(1, 1, Math.hypot(l, y[i + 1] - y[i])); o.updateMatrix(); L.wire.setMatrixAt(w++, o.matrix); }
      const K = this.Q.lite ? 7 : 17, cx = a + dx * h(a, 1, 4), cz = b + dz * h(b, 1, 5), [ga, gb] = this.grad(a, b); for (let j = 0; j < K && q < L.pad.instanceMatrix.count; j++) { const u = h(a, b, j + 10), v = h(a, b, j + 40), lv = j % 3, m = j / 3 | 0, mu = h(a, b, m + 70), mv = h(a, b, m + 90); o.position.set(cx - ga * .7 + (mu - .5) * 1.6 + (u - .5) * .2 * lv, y[i] + lv * .33 - .05, cz - gb * .7 + (mv - .5) * 1.6 + (v - .5) * .2 * lv); o.rotation.set((u - .5) * .9, v * 6.28, (v - .5) * .9, 'YXZ'); o.scale.setScalar(.8 + u * .6); o.updateMatrix(); L.pad.setMatrixAt(q++, o.matrix); } });
    L.post.count = n; L.wire.count = w; L.pad.count = q; for (const k in L) { L[k].visible = true; L[k].instanceMatrix.needsUpdate = true; } o.rotation.order = 'XYZ';
  }
  // recorta el rayo de la cámara contra las paredes
  clip(o, d, max) {
    if (o.x > 3000 && this.sub) return this.sub.clip(o, d, max);
    let t = max; const seen = new Set(), h = Math.hypot(d.x, d.z); for (let j = Math.floor((Math.min(o.z, o.z + d.z * max) - .4) / CELL); j <= Math.floor((Math.max(o.z, o.z + d.z * max) + .4) / CELL); j++) for (let i = Math.floor((Math.min(o.x, o.x + d.x * max) - .4) / CELL); i <= Math.floor((Math.max(o.x, o.x + d.x * max) + .4) / CELL); i++) {
      const c = this.hash.get(key(i, j)); if (c) for (const s of c.s) { if (seen.has(s)) continue; seen.add(s); let nx = s.tz, nz = -s.tx, vn = d.x * nx + d.z * nz; if (s.two && vn > 0) { nx = -nx; nz = -nz; vn = -vn; } if (vn > -1e-4) continue; const q = ((s.ax - o.x) * nx + (s.az - o.z) * nz + .22) / vn; if (q < 0 || q > t) continue; const x = o.x + d.x * q - s.ax, z = o.z + d.z * q - s.az, u = x * s.tx + z * s.tz; if (u < -.25 || u > s.l + .25 || o.y + d.y * q > s.h + .2) continue; t = q; }
    } void h; return t;
  }

  // ---- Árboles, coches y halos
  props() {
    const st = this.stage, Q = this.Q, S = this.scene; this.plants = new Plants(S, { uT: st.time, sunDir: st.sunDir, sunK: st.sunK, dens: Q.lite ? Q.canopy : .55 + .45 * Q.leaves, bark: st.mats.bark, lite: Q.lite });
    const lo = (k) => { const d = LO[k], g = new THREE.BufferGeometry(), at = (n, a, m, s) => g.setAttribute(n, new THREE.BufferAttribute(Float32Array.from(a, (v) => v / m), s)); at('position', d.p, 1000, 3); at('normal', d.n, 127, 3); at('uv', d.u, 8192, 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(d.p.length).fill(.8), 3)); g.setIndex(d.i); return g; };
    this.cars = KIND.map((k) => [0, 1].map((f) => { const cap = f ? 110 : 12, im = new THREE.InstancedMesh(f ? lo(k) : car(k, [1, 1, 1]), st.mats['car_' + k], cap); im.count = 0; im.frustumCulled = false; im.castShadow = !f || !Q.lite; im.receiveShadow = true; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.name = 'coches'; S.add(im); return im; }));
    { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, .01 + u.getX(i) * .48); this.blob = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: st.soft, color: 0, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Q.lite ? 260 : 460); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.blob.count = 0; S.add(this.blob); }
    { // hojarasca alrededor de los árboles más próximos
      const t = new THREE.TextureLoader().load('tex/leaf.png'); t.colorSpace = THREE.SRGBColorSpace; const n = this.nLeaf = Math.round((Q.lite ? 700 : 1500) * Q.leaves), m = this.litter = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .85 }), Math.max(1, n)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.name = 'hojas'; S.add(m); this.leafC = new Map(); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.gp = new THREE.InstancedBufferAttribute(new Float32Array(160 * 4), 4); g.setAttribute('aP', this.gp); g.instanceCount = 0;
    this.glow = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: this.lampK }, vertexShader: 'attribute vec4 aP; varying vec2 u; varying float f; void main(){ u=position.xy; vec4 m=viewMatrix*vec4(aP.xyz,1.); float d=length(m.xyz); m.xy+=position.xy*aP.w*(1.+d*.006); m.z+=.35; f=exp(-d*.006); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec2 u; varying float f; uniform float k; void main(){ float r=length(u); if(r>1.) discard; float a=pow(max(0.,1.-r),3.)*.5+pow(max(0.,1.-r*3.2),2.)*.6; gl_FragColor=vec4(vec3(1.,.55,.2)*a*k*f,1.); }' })); this.glow.frustumCulled = false; this.glow.renderOrder = 4; S.add(this.glow);
    this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.slots = st.lights.map((l) => ({ l, home: l.position.clone(), k: 1, to: null }));
  }
  *around(x, z, r) { const J = this.J, i0 = Math.floor((x - r - J.o[0]) / 64), i1 = Math.floor((x + r - J.o[0]) / 64), j0 = Math.floor((z - r - J.o[1]) / 64), j1 = Math.floor((z + r - J.o[1]) / 64); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = J.C[i + '_' + j]; if (c) yield c; } }
  place(P) {
    const { F, plants, o } = this, x0 = P.x, z0 = P.z, L = []; plants.begin(); const T = []; for (const c of this.around(x0, z0, this.Rt)) for (const [x, z, r, k] of c.a) { const X = x / 100, Z = z / 100, d = Math.hypot(X - x0, Z - z0); if (d < this.Rt) T.push([d, X, Z, r / 100, k]); }
    T.sort((a, b) => a[0] - b[0]); for (const [d, X, Z, r, k] of T) plants.put(k, X, F.y(X, Z), Z, Math.min(r, SPEC[k][0] * 1.5), d > this.Rn); plants.end();
    const A = []; for (const c of this.around(x0, z0, this.Rc)) { for (const q of c.c) { const d = Math.hypot(q[0] / 100 - x0, q[1] / 100 - z0); if (d < this.Rc) A.push([d, q]); } } A.sort((a, b) => a[0] - b[0]); for (const c of this.cars) for (const m of c) m.count = 0; let nb = 0; const nr = this.Q.lite ? 14 : 26;
    for (const [d, [x, z, a, k, q]] of A) { const X = x / 100, Z = z / 100, m = this.cars[k][d < nr && this.cars[k][0].count < 12 ? 0 : 1]; if (m.count >= m.instanceMatrix.count) continue; const an = a / 1000, s = Math.sin(an) * 1.3, c = Math.cos(an) * 1.3, y = F.ground(X, Z); o.position.set(X, y, Z); o.rotation.set(Math.atan2(F.ground(X - s, Z - c) - F.ground(X + s, Z + c), 2.6), an, 0, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count, this.c.setRGB(...COL[q])); m.count++; if (d < 60 && nb < 200) { o.position.y += .02; o.scale.set(2.5, 1, HC[k] * 2 + .8); o.updateMatrix(); this.blob.setMatrixAt(nb++, o.matrix); } }
    // sombra de contacto bajo troncos, farolas y bancos
    const cap = this.blob.instanceMatrix.count, dot = (X, Z, w, d, a = 0) => { if (nb >= cap) return; o.position.set(X, F.y(X, Z) + .05, Z); o.rotation.set(0, a, 0); o.scale.set(w, 1, d); o.updateMatrix(); this.blob.setMatrixAt(nb++, o.matrix); }, near = this.Q.lite ? 26 : 44;
    for (const [d, X, Z, r, k] of T) { if (d > near) break; const w = k === 5 ? r * 2.6 : k === 3 ? 1.5 : 1.15; dot(X, Z, w, w); } for (const c of this.around(x0, z0, near)) { for (const [x, z, , k] of c.l) if (k !== 2 && Math.hypot(x / 100 - x0, z / 100 - z0) < near) dot(x / 100, z / 100, 1.05, 1.05); for (const [x, z, a, k] of c.b) if (Math.hypot(x / 100 - x0, z / 100 - z0) < near) dot(x / 100, z / 100, k ? 1 : 2.3, 1.1, k ? 0 : a / 1000); }
    for (const z of this.zones) { const d = Math.hypot(z.x - x0, z.z - z0); if (d < z.r + 26 && z.id !== 'farolero' && z.id !== 'portero') T.unshift([0, z.x, z.z, z.r + 1.5, 9]); }
    this.linde(P); this.leaves(T); for (const c of this.cars) for (const m of c) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } this.blob.count = nb; this.blob.instanceMatrix.needsUpdate = true;
    for (const c of this.around(x0, z0, 180)) for (const l of c.l) { const [x, y, z] = lampHead(l), d = Math.hypot(x - x0, z - z0), D = this.dark.value, E = this.dark2.value; if (d < 180 && !(D.z && Math.hypot(l[0] / 100 - D.x, l[1] / 100 - D.y) < D.z) && !(E.z && Math.hypot(l[0] / 100 - E.x, l[1] / 100 - E.y) < E.z)) L.push([d, x, y + F.ground(x, z) + .22 + (l[3] === 1 ? -.25 : .1), z, l[3]]); } for (const e of this.extra) if (!e.off) { const d = Math.hypot(e.x - x0, e.z - z0); if (d < 60) L.push([Math.max(0, d - 6), e.x, e.y, e.z, 0]); } L.sort((a, b) => a[0] - b[0]); this.lamps = L; const n = Math.min(160, L.length); for (let i = 0; i < n; i++) this.gp.setXYZW(i, L[i][1], L[i][2], L[i][3], L[i][4] === 1 ? 1.5 : 1.05); this.gp.needsUpdate = true; this.glow.geometry.instanceCount = n;
  }
  leaves(T) { // T: árboles por distancia; cada uno guarda las suyas ya colocadas
    const im = this.litter, { o, c, F, leafC: M } = this; let n = 0, fresh = 0; if (M.size > 500) M.clear();
    for (const [d, X, Z, r, k] of T) {
      if (d > (this.Q.lite ? 24 : 36) || n >= this.nLeaf) break; if (k === 5 || k === 4) continue; const q = X * 91.7 + Z * 13.3; let e = M.get(q);
      if (!e) { if (++fresh > (this.Q.lite ? 5 : 14)) { this.pa.x += 4; break; } const N = k === 9 ? (this.Q.lite ? 110 : 260) : k === 1 ? 44 : k === 0 ? 14 : 18, R = (i) => { const h = Math.sin(q * 1.7 + i * 78.233) * 43758.5453; return h - Math.floor(h); }; e = { m: new Float32Array(N * 16), c: new Float32Array(N * 3), n: N }; for (let i = 0; i < N; i++) { const a = R(i) * 6.283, l = k === 9 ? r * Math.sqrt(R(i + .3)) : Math.min(r, 4.6) * (.25 + R(i + .3) * R(i + .5) * 2.4), x = X + Math.cos(a) * l, z = Z + Math.sin(a) * l; o.position.set(x, F.y(x, z) + .055 + R(i + .2) * .012, z); o.rotation.set((R(i + .1) - .5) * .4, R(i + .7) * 6.28, (R(i + .9) - .5) * .4); o.scale.setScalar(.55 + R(i + .6) * .6); o.updateMatrix(); o.matrix.toArray(e.m, i * 16); k === 0 ? c.setHSL(.13 + R(i) * .1, .3, .5 + R(i + .4) * .2) : c.setHSL(.06 + R(i) * .05, .2 + R(i + .4) * .3, .6 + R(i + .8) * .35); c.toArray(e.c, i * 3); } M.set(q, e); }
      const m = Math.min(e.n, this.nLeaf - n); im.instanceMatrix.array.set(m < e.n ? e.m.subarray(0, m * 16) : e.m, n * 16); im.instanceColor.array.set(m < e.n ? e.c.subarray(0, m * 3) : e.c, n * 3); n += m;
    }
    im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
  }
  // las cinco luces de verdad se reparten entre las farolas más próximas
  lights(P, dt) {
    const home = Math.hypot(P.x + 2, P.z - 3) < 34, want = home ? this.slots.map((s) => s.home) : (this.lamps || []).slice(0, this.slots.length).map((l) => ({ x: l[1], y: l[2] - .1, z: l[3] })), used = new Set();
    for (const s of this.slots) { const i = want.findIndex((w, q) => !used.has(q) && Math.abs(w.x - s.l.position.x) + Math.abs(w.z - s.l.position.z) < .1); if (i >= 0) { used.add(i); s.keep = true; } else s.keep = false; }
    for (const s of this.slots) { if (s.keep) s.k = Math.min(1, s.k + dt * 2.5); else if ((s.k -= dt * 4) <= 0) { s.k = 0; const i = want.findIndex((w, q) => !used.has(q)); if (i >= 0) { used.add(i); s.l.position.set(want[i].x, want[i].y, want[i].z); } } s.l.userData.k = s.k; }
  }

  // ---- Sombras: la cercana sigue al jugador a saltos de un téxel; la lejana se rehace solo al avanzar
  shadows() {
    const n = this.Q.lite ? 1024 : 2048, R = this.Rf = this.Q.lite ? 130 : 230; this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType), generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); farU.uFarT.value = this.rt.depthTexture;
    this.fs = new THREE.Scene(); this.fs.matrixWorldAutoUpdate = true; this.fm = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); this.fc = new THREE.OrthographicCamera(-R, R, R, -R, 1, 900); const z = this.stage.sunDir, x = V3(0, 1, 0).cross(z).normalize(); this.ax = x; this.ay = V3().crossVectors(z, x);
    this.stage.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && ['plaster', 'brick', 'brickY', 'roof', 'hut'].includes(o.name)) this.fs.add(new THREE.Mesh(o.geometry, this.fm)); });
  }
  snap(P, half, n) { const s = 2 * half / n, u = Math.round(P.dot(this.ax) / s) * s, v = Math.round(P.dot(this.ay) / s) * s, w = P.dot(this.stage.sunDir); return V3().addScaledVector(this.ax, u).addScaledVector(this.ay, v).addScaledVector(this.stage.sunDir, w); }
  far(P) { const r = this.renderer, c = this.fc, q = this.snap(P, this.Rf, this.rt.width); c.position.copy(q).addScaledVector(this.stage.sunDir, 420); c.up.set(0, 1, 0); c.lookAt(q); c.updateMatrixWorld(); this.fa.copy(P); this.dirty = 0; const a = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.fs, c); r.setRenderTarget(null); r.shadowMap.enabled = a; }
  sun(P, dir) { // antes de cada pase de sombras
    const { sun } = this.stage, h = sun.shadow.camera.right, q = this.snap(V3(P.x + dir.x * h * .35, P.y, P.z + dir.z * h * .35), h, sun.shadow.mapSize.x); sun.target.position.copy(q); sun.position.copy(q).addScaledVector(this.stage.sunDir, 60); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun);
    const m = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(this.fc.projectionMatrix).multiply(this.fc.matrixWorldInverse).multiply(sun.shadow.matrix.clone().invert()), e = m.elements; farU.uFarA.value.set(e[0], e[5], e[12], e[13]); farU.uFarB.value.set(e[10], e[14]);
  }

  // ---- Trozos
  plan(P) {
    const J = this.J, R = this.R1, i0 = Math.floor((P.x - R - J.o[0]) / 64), i1 = Math.floor((P.x + R - J.o[0]) / 64), j0 = Math.floor((P.z - R - J.o[1]) / 64), j1 = Math.floor((P.z + R - J.o[1]) / 64), Lq = []; const keep = new Set();
    for (let j = Math.max(0, j0); j <= Math.min(J.n[1] - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(J.n[0] - 1, i1); i++) {
      const x = J.o[0] + i * 64, z = J.o[1] + j * 64, d = Math.hypot(Math.max(x - P.x, 0, P.x - x - 64), Math.max(z - P.z, 0, P.z - z - 64)); if (d > R) continue; const k = i + '_' + j; keep.add(k); let c = this.ch.get(k); if (!c) this.ch.set(k, c = { i, j, lod: -1, want: -1, busy: false, mesh: null }); const lod = c.bad > 3 || d >= this.R0 + (c.lod === 0 ? 14 : 0) ? 1 : 0; c.d = d; c.want = lod; if (c.lod !== lod && !c.busy) Lq.push(c);
    }
    for (const [k, c] of this.ch) if (!keep.has(k)) { this.drop(c); this.ch.delete(k); } this.queue = Lq.sort((a, b) => (a.lod < 0 ? a.d : a.d + 40) - (b.lod < 0 ? b.d : b.d + 40));
  }
  drop(c) { if (!c.mesh) return; this.group.remove(c.mesh); this.fs.remove(c.twin); c.mesh.geometry.dispose(); this.tris -= c.tris; c.mesh = null; }
  pump() { while (this.free.length && this.queue.length) { const c = this.queue.shift(); if (c.busy || c.lod === c.want) continue; c.busy = true; const w = this.free.pop(); w.job = { key: c.i + '_' + c.j, t: performance.now() }; w.postMessage({ i: c.i, j: c.j, lod: c.want }); } }
  attach(d) {
    const c = this.ch.get(d.key); if (!c || c.want !== d.lod) return false; const g = new THREE.BufferGeometry(), f = new THREE.InterleavedBuffer(d.V, 6), b = new THREE.InterleavedBuffer(d.D, 12), A = (n, ib, s, o, q) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, s, o, q)); A('position', f, 3, 0, false); A('aU', f, 3, 3, false); A('normal', b, 3, 0, true); A('aC', b, 4, 4, true); A('aD', b, 4, 8, false); g.setIndex(new THREE.BufferAttribute(d.I, 1));
    const h = (d.y1 - d.y0) / 2, r = Math.hypot(d.e, d.e, h) + 1; g.boundingSphere = new THREE.Sphere(V3(32, (d.y0 + d.y1) / 2, 32), r); this.drop(c); const m = c.mesh = new THREE.Mesh(g, this.mat); m.position.set(this.J.o[0] + c.i * 64, 0, this.J.o[1] + c.j * 64); m.castShadow = m.receiveShadow = true; m.name = 'trozo'; m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m); c.twin = new THREE.Mesh(g, this.fm); c.twin.position.copy(m.position); this.fs.add(c.twin); c.lod = d.lod; c.tris = d.I.length / 3; this.tris += c.tris; this.dirty++; return true;
  }
  update(dt, P) {
    this.hierba?.update(P); if (P.x > 3000) { this.lamps = this.sub.lamps(P); this.lights(P, dt); return; }
    this.lampK.value = this.stage.lampOn(); if (Math.hypot(P.x - this.anchor.x, P.z - this.anchor.z) > 6) { this.anchor.copy(P); this.plan(P); } else if ((this.tick += dt) > .5) { this.tick = 0; this.plan(P); const t = performance.now(); for (const w of [...this.workers]) if (w.job && t - w.job.t > 15000) this.swap(w); }
    this.pump(); if (this.ready.length) { this.attach(this.ready.shift()); if (this.ready.length > 6) this.attach(this.ready.shift()); }
    if (Math.hypot(P.x - this.pa.x, P.z - this.pa.z) > 5) { this.pa.copy(P); this.place(P); } this.lights(P, dt); const m = Math.hypot(P.x - this.fa.x, P.z - this.fa.z); if (m > 30 || (this.dirty && (this.dt = (this.dt || 0) + dt) > .6)) { this.dt = 0; this.far(P); }
    const pl = Math.hypot(P.x + 2, P.z - 3); this.stage.group.visible = pl < (this.Q.lite ? 190 : 320); if (this.edge > 0) this.edge -= dt;
  }
  // espera a que esté levantado lo que rodea al jugador
  // si un trozo cambia de detalle a medio hacer hay que volver a pedirlo
  async settle(P, r, progress = () => {}) { if (P.x > 3000) { this.lamps = this.sub.lamps(P); this.lights(P, 0); this.lights(P, 1); return; } this.anchor.copy(P); this.plan(P); for (;;) { let n = 0, k = 0; for (const c of this.ch.values()) if (c.d < r) { n++; if (c.mesh) k++; } progress(n ? k / n : 1); this.pump(); while (this.ready.length) this.attach(this.ready.shift()); if (k >= n) break; if (!this.queue.length && this.free.length === this.workers.length) this.plan(P); await new Promise((q) => setTimeout(q, 15)); } this.pa.set(1e9, 0, 0); this.place(P); this.pa.copy(P); this.far(P); this.hierba?.update(P, true); }
  // ¿el punto cae dentro de una casa?
  inside(x, z) { return !this.paso(x, z) || this.casa(x, z); }
  casa(x, z) { if (x > 3000 && this.sub) return this.sub.inside(x, z); const J = this.J, ci = Math.floor((x - J.o[0]) / 64), cj = Math.floor((z - J.o[1]) / 64); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const c = J.C[i + '_' + j]; if (c) for (const v of c.v) if (hit(v[10], x * 100, z * 100)) return true; } if (Math.abs(x) < 75 && Math.abs(z) < 75) for (const p of this.stage?.polys || []) if (hit(p, x * 100, z * 100)) return true; return false; }
  street(x, z) { if (x > 3000 && this.sub) return this.sub.street(x, z); const a = this.F.areaAt(x, z, ['plaza', 'park', 'albero', 'pitch', 'cemetery']); if (a?.name) return a.name; const r = this.F.road(x, z); return r.d < 6 && r.n >= 0 ? this.J.names[r.n] : null; }
}
