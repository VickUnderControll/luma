// Mundo procedural de LUMA · Marea: superficie con olas, fondo marino, aros de luz,
// perlas y amenazas. Se genera por tramos delante de la cámara y se borra lo que queda atrás.
import { sectorInfo, difficulty, featureProbs, params } from './sectors.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export class World {
  constructor(VW) { this.VW = VW; this.reset(); }

  reset(startX = 0, calm = false) {
    this.ph1 = Math.random() * TAU; this.ph2 = Math.random() * TAU;
    this.rings = []; this.gems = []; this.rocks = []; this.jellies = []; this.urchins = [];
    this.eels = []; this.bolts = []; this.currents = [];
    this.nextX = startX + 520;
    this.calm = calm;
    this.safeUntil = startX + 900;
    this.waveAmp = 9;
    this.waveTarget = 9;
  }

  // Fondo marino (profundidad positiva hacia abajo; la superficie está en y≈0)
  floorY(x) {
    return 430 + 42 * Math.sin(x * 0.0031 + this.ph1) + 22 * Math.sin(x * 0.0097 + this.ph2);
  }

  surfY(x, t) {
    const a = this.waveAmp;
    return a * (0.7 * Math.sin(x * 0.011 - t * 1.7) + 0.3 * Math.sin(x * 0.027 + t * 2.3));
  }

  // Altura del obstáculo de roca en x (o Infinity si no hay)
  rockTop(x) {
    let top = Infinity;
    for (const r of this.rocks) {
      const dx = Math.abs(x - r.x);
      if (dx < r.w / 2) top = Math.min(top, this.floorY(r.x) - r.h * (1 - dx / (r.w / 2)) ** 0.8);
    }
    return top;
  }

  update(dt, t, camX) {
    this.waveAmp += (this.waveTarget - this.waveAmp) * Math.min(1, dt * 0.8);
    for (const j of this.jellies) j.y = j.y0 + Math.sin(t * j.w + j.ph) * j.amp;
    for (const u of this.urchins) { u.y = u.y0 + Math.sin(t * 1.6 + u.ph) * 8; u.rot += dt * 1.4; }
    for (const e of this.eels) {
      if (!e.active && e.x - camX < this.VW + 30) e.active = true;
      if (e.active) { e.x += e.vx * dt; e.t += dt; }
    }
    for (const b of this.bolts) b.t += dt;
    for (const g of this.gems) if (g.taken) g.fade -= dt * 3;
    for (const r of this.rings) if (r.done) r.fade -= dt * 2;
  }

  // Rayo: activo (letal) durante 'on' segundos de cada 'period'
  boltState(b) {
    const k = ((b.t + b.phase) % b.period + b.period) % b.period;
    if (k < b.on) return { active: true, warn: 0 };
    const toNext = b.period - k;
    return { active: false, warn: toNext < 0.7 ? 1 - toNext / 0.7 : 0 };
  }

  ensure(camX, VW, t) {
    while (this.nextX < camX + VW * 1.8) this._chunk(this.nextX);
    // olas más altas durante las tormentas
    const si = sectorInfo(camX).si;
    this.waveTarget = params(difficulty(camX), 0).wave * ((si % 7 === 5) ? 2.1 : 1);
  }

  cull(camX) {
    const keep = (o) => (o.x1 ?? o.x) > camX - 260;
    this.rings = this.rings.filter((r) => keep(r) && (!r.done || r.fade > 0));
    this.gems = this.gems.filter((g) => keep(g) && (!g.taken || g.fade > 0));
    this.rocks = this.rocks.filter(keep);
    this.jellies = this.jellies.filter(keep);
    this.urchins = this.urchins.filter(keep);
    this.eels = this.eels.filter((e) => e.x > camX - 300);
    this.bolts = this.bolts.filter(keep);
    this.currents = this.currents.filter(keep);
  }

  // Aparta los peligros cercanos (al revivir)
  clearAround(x0, x1) {
    const out = (o) => o.x < x0 || o.x > x1;
    this.rocks = this.rocks.filter(out); this.jellies = this.jellies.filter(out);
    this.urchins = this.urchins.filter(out); this.bolts = this.bolts.filter(out);
    this.eels = this.eels.filter((e) => !e.active && out(e));
  }

  // ---------------------------------------------------------------- generación
  _chunk(x) {
    const d = difficulty(x);
    const { si, tier } = sectorInfo(x);
    const P = params(d, tier);
    const probs = featureProbs(si);
    const safe = this.calm || x < this.safeUntil;
    const fl = this.floorY(x);

    // Elemento principal del tramo
    const roll = Math.random();
    let used = false;
    if (!safe) {
      for (const f of ['storm', 'eel', 'urchin', 'current', 'jelly'].sort(() => Math.random() - 0.5)) {
        if (!used && Math.random() < probs[f]) { this['_' + f](x, P, d); used = true; }
      }
      if (!used && roll < 0.34) { this._rocks(x, P, d); used = true; }
    }
    if (!used || Math.random() < 0.7) {
      // Aros: en el aire (premia el salto) o bajo el agua (premia bucear)
      const air = Math.random() < 0.55;
      const r = P.ring;
      const y = air ? -rnd(70, 120 + Math.min(150, d * 22)) : rnd(120, Math.min(fl - r - 70, 230 + d * 14));
      const rx = x + (used ? rnd(150, 230) : rnd(0, 80));
      if (!this._blocked(rx, y, r)) {
        this.rings.push({ x: rx, y, r, gold: Math.random() < 0.06, done: false, fade: 1, air });
        if (Math.random() < 0.5) this._pearlArc(rx - 150, y, air);
      }
    }
    if (Math.random() < 0.35) this._pearlArc(x + rnd(60, 200), rnd(-120, 200), Math.random() < 0.5);
    this.nextX = x + P.gap * rnd(0.85, 1.25) + (used ? 60 : 0);
  }

  _blocked(x, y, r) {
    const top = this.rockTop(x);
    if (y + r > top - 30) return true;
    for (const u of this.urchins) if (Math.abs(u.x - x) < 90 && Math.abs(u.y0 - y) < r + 50) return true;
    for (const j of this.jellies) if (Math.abs(j.x - x) < 70) return true;
    return false;
  }

  _pearlArc(x0, y0, air) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const x = x0 + i * 34;
      const y = air ? Math.min(-30, y0 * 0.6 - Math.sin(k * Math.PI) * 50) : Math.max(40, y0 + Math.sin(k * Math.PI) * 40);
      if (y > 0 && y > this.rockTop(x) - 30) continue;
      this.gems.push({ x, y, taken: false, fade: 1, ph: Math.random() * TAU });
    }
  }

  _rocks(x, P, d) {
    const n = Math.random() < 0.35 + d * 0.05 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const w = rnd(70, 120);
      const h = Math.min(rnd(110, 180 + d * 18), this.floorY(x) - 90);
      this.rocks.push({ x: x + i * rnd(140, 200), w, h, hue: Math.random() });
    }
  }

  _jelly(x, P, d) {
    const n = Math.random() < 0.4 + d * 0.04 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const fl = this.floorY(x);
      const y0 = rnd(110, fl - 120);
      this.jellies.push({ x: x + i * rnd(110, 170), y0, y: y0, amp: rnd(40, 70 + d * 6), w: rnd(1.1, 1.8 + d * 0.06), ph: Math.random() * TAU, r: 17, near: false });
    }
  }

  _current(x, P, d) {
    const len = rnd(300, 460);
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.currents.push({ x, x1: x + len, dir, force: 650 + Math.min(350, d * 40), ph: Math.random() * 10 });
    // un aro dentro de la corriente para obligar a jugar con ella
    const y = dir < 0 ? rnd(60, 140) : rnd(200, Math.min(320, this.floorY(x + len / 2) - 100));
    this.rings.push({ x: x + len * 0.6, y, r: P.ring, gold: Math.random() < 0.1, done: false, fade: 1, air: false });
  }

  _urchin(x, P, d) {
    const n = 1 + (Math.random() < 0.3 + d * 0.04 ? 1 : 0) + (Math.random() < d * 0.03 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const y0 = -rnd(55, 230);
      this.urchins.push({ x: x + i * rnd(90, 150), y0, y: y0, r: 15, ph: Math.random() * TAU, rot: 0, near: false });
    }
  }

  _eel(x, P, d) {
    const fl = this.floorY(x);
    this.eels.push({ x: x + 200, y: rnd(60, fl - 90), vx: -(150 + Math.min(150, d * 14)), len: 96, active: false, t: 0, near: false });
  }

  _storm(x, P, d) {
    this.bolts.push({ x: x + rnd(60, 160), t: 0, phase: Math.random() * 2, period: rnd(1.9, 2.5), on: 0.75 + Math.min(0.4, d * 0.03), depth: 125, near: false, seed: Math.random() * 1000 });
  }
}
