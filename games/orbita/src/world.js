// Generación procedural infinita del universo de Órbita.
import { sectorInfo, difficulty, featureProbs, params } from './sectors.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Body {
  constructor(o) {
    Object.assign(this, {
      R: 24, o: 46, w: 1.5, moveA: 0, moveF: 0, moveP: 0, sats: [], collapseDur: 0,
      gold: false, style: 'plain', tilt: 0, color: '#4fd1c5',
    }, o);
    this.baseX = this.x;
    this.alive = true;
    this.collapsing = false;
    this.collapseT = 0;
    this.pulse = 0;
    this.spin = Math.random() * TAU;
    this.visited = false;
  }
  update(dt, t) {
    if (this.moveA) this.x = this.baseX + this.moveA * Math.sin(t * this.moveF + this.moveP);
    for (const s of this.sats) s.a += s.speed * dt;
    this.spin += dt * 0.3;
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 1.6);
    if (this.collapsing && this.alive) {
      this.collapseT -= dt;
      if (this.collapseT <= 0) { this.alive = false; return 'imploded'; }
    }
    return null;
  }
  satPos(s) { return { x: this.x + Math.cos(s.a) * s.r, y: this.y + Math.sin(s.a) * s.r }; }
}

export class World {
  constructor(VW) { this.VW = VW; this.reset(); }

  reset() {
    this.bodies = [];
    this.comets = [];
    this.holes = [];
    this.gems = [];
    this.nextId = 0;
    this.t = 0;
  }

  spawnFirst(startId = 0) {
    const b = new Body({ id: startId, x: this.VW / 2, y: 0, R: 30, o: 58, w: 1.3, color: '#7f7cff', style: 'ringed', tilt: -0.35 });
    this.bodies.push(b);
    this.nextId = startId + 1;
    return b;
  }

  get last() { return this.bodies[this.bodies.length - 1]; }

  spawnNext() {
    const prev = this.last;
    const id = this.nextId++;
    const d = difficulty(id);
    const { si, local, def, tier } = sectorInfo(id);
    const P = params(d, tier);
    const VW = this.VW;

    const o = id < 4 ? 52 : P.o * rand(0.92, 1.08);
    const R = o * rand(0.48, 0.56);
    const margin = o + 12;
    const gap = (id < 4 ? 200 : P.gap) * rand(0.88, 1.08);
    let x = 0;
    for (let k = 0; k < 8; k++) {
      x = rand(margin, VW - margin);
      if (Math.abs(x - prev.baseX) > 45) break;
    }
    const y = prev.y - gap;
    const b = new Body({
      id, x, y, R, o,
      w: (id < 4 ? 1.35 : P.spin) * rand(0.9, 1.1),
      color: pick(def.planets),
      style: pick(['plain', 'ringed', 'banded', 'banded', 'plain']),
      tilt: rand(-0.6, 0.6),
      tol: id < 4 ? 20 : P.tol,
      sector: si,
      gate: local === 0 && si > 0,
    });

    // ----- Mecánicas según el sector -----
    let features = 0;
    if (id >= 3 && !b.gate) {
      const p = featureProbs(si);
      const order = Object.keys(p).sort(() => Math.random() - 0.5);
      for (const f of order) {
        if (features >= 2 || !chance(p[f])) continue;
        if (f === 'moving') {
          let A = rand(35, 95);
          A = Math.min(A, b.x - margin, VW - margin - b.x);
          if (A < 25) { b.x = b.baseX = VW / 2; A = Math.min(rand(45, 100), VW / 2 - margin); }
          b.moveA = A; b.moveF = rand(0.55, 1.0) + d * 0.03; b.moveP = rand(0, TAU);
          features++;
        } else if (f === 'sats') {
          const n = clamp(1 + (d > 4 ? 1 : 0) + (chance(0.3) ? 1 : 0), 1, 3);
          const dir = chance(0.5) ? 1 : -1;
          const sp = P.spin * rand(0.4, 0.7) * dir;
          const a0 = rand(0, TAU);
          for (let i = 0; i < n; i++) b.sats.push({ a: a0 + (i * TAU) / n, r: b.o, speed: sp, size: rand(6, 8.5), rot: rand(0, TAU), verts: rock() });
          features++;
        } else if (f === 'collapse') {
          b.collapseDur = clamp(2.9 - 0.08 * d, 1.5, 2.9);
          b.color = pick(['#ff6b6b', '#ff9f43', '#ff4d6d']);
          b.style = 'star';
          features++;
        } else if (f === 'comets') {
          const dir = chance(0.5) ? 1 : -1;
          this.comets.push({
            y: (prev.y + y) / 2 + rand(-30, 30), x: dir > 0 ? -60 : VW + 60, dir,
            speed: rand(170, 240) + d * 6, r: rand(7, 9), wait: rand(0, 1.2), active: true, phase: rand(0, TAU),
          });
          features++;
        } else if (f === 'blackhole') {
          const mx = (prev.baseX + b.x) / 2, my = (prev.y + y) / 2;
          let side = chance(0.5) ? 1 : -1;
          let hx = mx + side * rand(75, 110);
          if (hx < 40 || hx > VW - 40) hx = mx - side * rand(75, 110);
          hx = clamp(hx, 40, VW - 40);
          this.holes.push({ x: hx, y: my + rand(-25, 25), r: 13, field: 160, G: 2.3e6 + d * 5e4, rot: 0 });
          features++;
        }
      }
    }

    // Planeta dorado: premio arriesgado ocasional
    if (id >= 5 && features === 0 && chance(0.07)) { b.gold = true; b.color = '#ffd36b'; b.style = 'gold'; }
    // El planeta "puerta" de cada sector es más grande y tranquilo
    if (b.gate) { b.o = Math.max(b.o, 48); b.R = b.o * 0.55; b.w = Math.min(b.w, 1.6); b.style = 'ringed'; }

    this.bodies.push(b);

    // Gemas a lo largo del camino
    if (id > 1 && chance(0.6)) {
      const n = chance(0.3) ? 5 : 3;
      const off = rand(-30, 30);
      for (let i = 0; i < n; i++) {
        const k = 0.3 + (0.4 * i) / (n - 1);
        this.gems.push({ x: clamp(prev.baseX + (b.x - prev.baseX) * k + off, 20, VW - 20), y: prev.y + (y - prev.y) * k, taken: false, ph: rand(0, TAU) });
      }
    }
    // A veces, un grupo de gemas fuera de la ruta segura (riesgo/recompensa)
    if (id > 6 && chance(0.18)) {
      const gx = b.x < VW / 2 ? rand(VW * 0.65, VW - 30) : rand(30, VW * 0.35);
      const gy = (prev.y + y) / 2;
      for (let i = 0; i < 3; i++) this.gems.push({ x: gx + (i - 1) * 18, y: gy + Math.abs(i - 1) * 10, taken: false, ph: rand(0, TAU) });
    }
    return b;
  }

  ensure(camY, VH) {
    while (this.last.y > camY - VH * 1.2) this.spawnNext();
  }

  cull(camY, VH, keep) {
    const lim = camY + VH + 260;
    this.bodies = this.bodies.filter((b) => b.y < lim || b === keep);
    this.gems = this.gems.filter((g) => g.y < lim && !(g.taken && g.fade <= 0));
    this.comets = this.comets.filter((c) => c.y < lim);
    this.holes = this.holes.filter((h) => h.y < lim);
  }

  update(dt, onImplode) {
    this.t += dt;
    for (const b of this.bodies) if (b.update(dt, this.t) === 'imploded') onImplode && onImplode(b);
    for (const c of this.comets) {
      if (c.wait > 0) { c.wait -= dt; c.active = false; continue; }
      c.active = true;
      c.x += c.dir * c.speed * dt;
      if ((c.dir > 0 && c.x > this.VW + 70) || (c.dir < 0 && c.x < -70)) {
        c.x = c.dir > 0 ? -60 : this.VW + 60;
        c.wait = rand(0.5, 1.6);
      }
    }
    for (const h of this.holes) h.rot += dt;
    for (const g of this.gems) if (g.taken && g.fade > 0) g.fade -= dt * 3;
  }
}

function rock() {
  const n = 7, v = [];
  for (let i = 0; i < n; i++) v.push(rand(0.7, 1.15));
  return v;
}
