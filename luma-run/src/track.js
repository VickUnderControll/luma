// Generador de pista infinita: tramos rectos unidos por giros de 90º.
// Cada tramo se llena con "filas" de obstáculos diseñadas para ser SIEMPRE superables:
// la separación entre filas se calcula con la velocidad y los carriles que hay que cambiar.
import * as THREE from 'three';
import { rngOf, clamp } from './util.js';

export const LANES = 3;
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

export function makeSectors(theme) {
  const L = theme.sectorLen, S = theme.sectors;
  const sectorInfo = (dist) => {
    const si = Math.floor(Math.max(0, dist) / L);
    const local = Math.max(0, dist) % L;
    const def = S[si % S.length];
    const tier = Math.floor(si / S.length);
    return { si, local, def, tier, suffix: ROMAN[Math.min(tier, ROMAN.length - 1)] };
  };
  // Escalera en sierra: sube dentro del sector, baja un poco al empezar el siguiente (respiro)
  const difficulty = (dist) => {
    const { si, local } = sectorInfo(dist);
    let d = si + (local / L) * 0.85;
    if (si > 0 && local < L * 0.12) d -= 0.7;
    return Math.max(0, d);
  };
  const params = (d, tier) => ({
    speed: Math.min(theme.speedCap ?? 34, clamp(theme.speed0 + theme.speedK * d, theme.speed0, theme.speedMax) + tier * 1.1),
    K: clamp(1.6 - 0.085 * d, 1.0, 1.6) - Math.min(0.12, tier * 0.04),
    segMin: Math.max(70, 150 - 10 * d), segMax: Math.max(105, 230 - 14 * d),
    density: clamp(0.55 + d * 0.07, 0.55, 1),
  });
  return { sectorInfo, difficulty, params };
}

const DIRF = (dir) => { const a = dir * Math.PI / 2; return new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)); };
const DIRR = (dir) => { const a = dir * Math.PI / 2; return new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); };

export class Track {
  constructor(theme, sectors) {
    this.theme = theme; this.S = sectors;
    this.laneW = theme.laneW; this.W = theme.laneW * LANES + theme.edge * 2;
  }
  laneX(l) { return (l - 1) * this.laneW; }

  reset({ seed = (Math.random() * 1e9) | 0, startDist = 0, menu = false, assist = false, bestDist = 0 } = {}) {
    this.rng = rngOf(seed);
    this.menu = menu; this.assist = assist; this.bestDist = bestDist;
    this.segs = []; this.nextIndex = 0; this.turnHist = [];
    this.nextPower = startDist + 120 + this.rng() * 80;
    this._add({ o: new THREE.Vector3(0, 0, 0), dir: 0, startDist });
    while (this.segs.length < 4) this._addNext();
  }

  // Mantener siempre 4 tramos por delante del jugador
  ensure(curIndex) {
    while (this.segs[this.segs.length - 1].i - curIndex < 3) this._addNext();
  }
  get(i) { return this.segs.find((s) => s.i === i); }
  drop(beforeIndex, cb) {
    while (this.segs.length && this.segs[0].i < beforeIndex) cb(this.segs.shift());
  }

  _addNext() {
    const p = this.segs[this.segs.length - 1];
    const W = this.W;
    const corner = p.o.clone().addScaledVector(p.f, p.len + W / 2);
    const dir = p.dir + (p.turn === 'L' ? 1 : -1);
    const f = DIRF(dir);
    const o = corner.clone().addScaledVector(f, W / 2);
    this._add({ o, dir, startDist: p.startDist + p.len + W, corner, inTurn: p.turn });
  }

  _add({ o, dir, startDist, corner, inTurn = null }) {
    const r = this.rng, S = this.S;
    const i = this.nextIndex++;
    const d = S.difficulty(startDist);
    const info = S.sectorInfo(startDist);
    const P = S.params(d, info.tier);
    let len = Math.round(r.range(P.segMin, P.segMax));
    if (i === 0) len = this.menu ? 260 : 150 + (this.assist ? 60 : 0);
    if (this.assist && i === 1) len = Math.max(len, 150);
    // Giro: nunca tres seguidos hacia el mismo lado (evita que la pista se cruce)
    let turn = r() < 0.5 ? 'L' : 'R';
    const h = this.turnHist;
    if (h.length >= 2 && h[h.length - 1] === h[h.length - 2]) turn = h[h.length - 1] === 'L' ? 'R' : 'L';
    h.push(turn);
    const seg = {
      i, dir, o, f: DIRF(dir), r: DIRR(dir), len, startDist, turn, corner, inTurn,
      obs: [], coins: [], powers: [], gaps: [], holes: [], zones: [], sector: info, group: null,
    };
    if (!this.menu) this._fill(seg, d, P, info);
    else this._menuCoins(seg);
    if (!this.menu && this.bestDist > 30 && this.bestDist >= startDist && this.bestDist < startDist + len) seg.record = this.bestDist - startDist;
    this.segs.push(seg);
    return seg;
  }

  _menuCoins(seg) {
    for (let u = 20; u < seg.len - 10; u += 30) {
      const lane = this.rng.int(0, 2);
      for (let k = 0; k < 6; k++) seg.coins.push({ u: u + k * 2.2, x: this.laneX(lane), y: 0.9 });
    }
  }

  // ------------------------------------------------------------------ relleno de un tramo
  _fill(seg, d, P, info) {
    const r = this.rng, th = this.theme;
    const def = info.def;
    const feats = (th.featuresAt ? th.featuresAt(info.si) : def.features) || ['block'];
    const dom = def.dominant;
    const weights = feats.map((f) => [f, (f === dom ? 3.2 : 1) * (BASE_W[f] ?? 1)]);
    const speed = P.speed;
    let u = seg.i === 0 ? (this.assist ? 70 : 45) : 18;
    const end = seg.len - Math.max(18, speed * 1.0); // último tramo antes del cruce, despejado
    let prevOk = [0, 1, 2], prevAction = false;
    const rows = [];
    let relief = 0;
    while (u < end) {
      let kind = pickW(weights, r);
      if (r() > P.density) kind = 'coins';
      if (relief > 0) { kind = 'coins'; relief--; }
      const row = this._row(kind, r, speed, d, th);
      if (!row) continue;
      const move = laneMove(prevOk, row.ok);
      const tNeed = Math.max(prevAction && row.action ? 0.84 : 0, 0.5 + 0.24 * move + (row.action ? 0.12 : 0) + (row.extraT || 0));
      const gap = kind === 'coins' ? 6 : speed * tNeed * P.K;
      if (u + gap + row.len > end) break;
      u += gap;
      this._place(seg, row, u);
      rows.push({ u0: u, u1: u + row.len, ok: row.ok, row });
      u += row.len;
      if (kind !== 'coins') { prevOk = row.okAfter || row.ok; prevAction = !!row.action; }
      // Potenciador en un hueco
      if (seg.startDist + u > this.nextPower && u + 10 < end) {
        const lane = r.pick(prevOk);
        seg.powers.push({ kind: r.pick(th.powers || ['magnet', 'shield', 'x2', 'boost']), u: u + speed * 0.3, x: this.laneX(lane), y: 1.15 });
        this.nextPower = seg.startDist + u + r.range(170, 280);
      }
      if (r() < 0.08) relief = 1;
    }
    this._coinTrails(seg, rows, r);
  }

  _row(kind, r, speed, d, th) {
    const all = [0, 1, 2];
    const others = (l) => all.filter((x) => x !== l);
    const ob = (k, lane, extra = {}) => ({ kind: k, lane, ...DEF[k], ...extra });
    switch (kind) {
      case 'block': {
        if (d > 1.2 && r() < 0.5) {
          const free = r.int(0, 2);
          return { obs: others(free).map((l) => ob('block', l)), ok: [free], len: 1.2 };
        }
        const l = r.int(0, 2);
        return { obs: [ob('block', l)], ok: others(l), len: 1.2 };
      }
      case 'low': {
        if (r() < 0.45) return { obs: [ob('low', -1)], ok: all, action: true, len: 0.8 };
        const l = r.int(0, 2), l2 = r.pick(others(l));
        const o = [ob('low', l)];
        if (d > 1.5 && r() < 0.5) o.push(ob('block', l2));
        return { obs: o, ok: all.filter((x) => !(o.length > 1 && x === l2)), action: true, len: 1.2 };
      }
      case 'high': {
        if (r() < 0.5) return { obs: [ob('high', -1)], ok: all, action: true, len: 0.8 };
        const l = r.int(0, 2);
        const o = [ob('high', l)];
        const rest = others(l);
        if (r() < 0.6) o.push(ob('block', r.pick(rest)));
        const blocked = o.filter((x) => x.kind === 'block').map((x) => x.lane);
        return { obs: o, ok: all.filter((x) => !blocked.includes(x)), action: true, len: 1.2 };
      }
      case 'mixed': {
        const kinds = all.map(() => r.pick(['low', 'high', 'block', 'low', 'high']));
        if (kinds.every((k) => k === 'block')) kinds[r.int(0, 2)] = 'low';
        return { obs: kinds.map((k, l) => ob(k, l)), ok: all.filter((l) => kinds[l] !== 'block'), action: true, len: 1.2 };
      }
      case 'gap': {
        const gl = clamp(3 + speed * 0.13, 3.2, 6.4);
        return { gaps: [{ u0: 0, u1: gl }], ok: all, action: true, len: gl, extraT: 0.1 };
      }
      case 'vine': {
        const gl = clamp(9 + speed * 0.25, 10, 15);
        return { gaps: [{ u0: 0, u1: gl, vine: true }], ok: all, action: true, len: gl, extraT: 0.15 };
      }
      case 'hole': {
        const hl = clamp(r.range(7, 12) + d * 1.5, 7, 20);
        const two = d > 2 && r() < 0.45;
        const l = r.int(0, 2);
        const lanes = two ? [l, r.pick(others(l))] : [l];
        return { holes: lanes.map((x) => ({ lane: x, u0: 0, u1: hl })), ok: all.filter((x) => !lanes.includes(x)), len: hl };
      }
      case 'mover': {
        const l = r.int(0, 2);
        const o = [ob('mover', l, { v: th.moverSpeed ?? 7, ...(th.moverH ? { h: th.moverH } : {}) })];
        const rest = others(l);
        if (d > 3 && r() < 0.4) o.push(ob('block', r.pick(rest)));
        const blocked = o.map((x) => x.lane);
        return { obs: o, ok: all.filter((x) => !blocked.includes(x)), len: 2, extraT: 0.25 };
      }
      case 'ice': {
        const L = r.range(40, 60);
        const o = [];
        let lastFree = r.int(0, 2);
        for (let u = 12; u < L - 6; u += speed * 1.25) {
          const l = r.pick(others(lastFree).concat([lastFree === 1 ? 0 : 1]));
          o.push(ob('block', l, { u }));
        }
        return { zones: [{ kind: 'ice', u0: 0, u1: L }], obs: o, ok: all, len: L, okAfter: all, rel: true };
      }
      case 'ramp': {
        const o = [ob('ramp', -1)];
        const after = r() < 0.65;
        if (after) {
          const fl = speed * 0.55;
          const l = r.int(0, 2);
          o.push(ob('block', l, { u: o[0].depth + fl })); o.push(ob('block', r.pick(others(l)), { u: o[0].depth + fl }));
        }
        return { obs: o, ok: all, action: false, len: after ? o[0].depth + speed * 0.55 + 1.2 : o[0].depth, rel: true, ramp: true };
      }
      case 'sand': {
        const sl = r.range(6, 10);
        const l = r.int(0, 2);
        const lanes = d > 2.5 && r() < 0.4 ? [l, r.pick(others(l))] : [l];
        return { obs: lanes.map((x) => ob('sand', x, { depth: sl })), ok: all.filter((x) => !lanes.includes(x)), len: sl };
      }
      case 'coins':
        return { obs: [], ok: all, len: 14, relief: true };
      default:
        return null;
    }
  }

  _place(seg, row, u) {
    for (const o of row.obs || []) {
      const ou = row.rel || o.u != null ? u + (o.u || 0) : u;
      seg.obs.push({ ...o, u: ou + (o.depth || 0) / 2, hit: false, passed: false });
    }
    for (const g of row.gaps || []) seg.gaps.push({ ...g, u0: u + g.u0, u1: u + g.u1 });
    for (const h of row.holes || []) seg.holes.push({ ...h, u0: u + h.u0, u1: u + h.u1 });
    for (const z of row.zones || []) seg.zones.push({ ...z, u0: u + z.u0, u1: u + z.u1 });
  }

  // Monedas: estelas en un carril, con arco sobre obstáculos bajos y huecos
  _coinTrails(seg, rows, r) {
    const step = 2.3;
    let u = 22;
    const end = seg.len - 14;
    while (u < end) {
      const runLen = r.range(16, 34);
      if (r() < 0.62) {
        const nextRow = rows.find((x) => x.u0 > u) || { ok: [0, 1, 2] };
        const lane = r.pick(nextRow.ok);
        const x = this.laneX(lane);
        for (let cu = u; cu < Math.min(end, u + runLen); cu += step) {
          const y = this._coinY(seg, lane, cu);
          if (y != null) seg.coins.push({ u: cu, x, y });
        }
      }
      u += runLen + r.range(6, 20);
    }
  }
  _coinY(seg, lane, u) {
    for (const g of seg.gaps) if (u > g.u0 - 3 && u < g.u1 + 3) { const k = (u - (g.u0 - 3)) / (g.u1 - g.u0 + 6); return 0.9 + Math.sin(k * Math.PI) * (g.vine ? 3 : 1.4); }
    for (const h of seg.holes) if (h.lane === lane && u > h.u0 - 1 && u < h.u1 + 1) return null;
    for (const o of seg.obs) {
      const hit = o.lane === -1 || o.lane === lane;
      if (!hit) continue;
      const du = Math.abs(u - o.u);
      if (o.kind === 'ramp' && du < o.depth / 2 + 1) return null;
      if (du > (o.depth || 1) / 2 + 3.2) continue;
      if (o.kind === 'block' || o.kind === 'mover' || o.kind === 'sand') { if (du < (o.depth || 1) / 2 + 1) return null; continue; }
      if (o.kind === 'low') return 0.9 + Math.cos((du / ((o.depth || 1) / 2 + 3.2)) * Math.PI / 2) * 1.2;
      if (o.kind === 'high') return du < 1.5 ? 0.45 : 0.9;
    }
    return 0.9;
  }
}

// Dimensiones de colisión por tipo (u = profundidad, h = altura superior, bottom = parte inferior)
const DEF = {
  block: { depth: 1.2, h: 2.6 },
  low: { depth: 0.7, h: 0.85 },
  high: { depth: 0.7, h: 3.2, bottom: 1.15 },
  mover: { depth: 1.8, h: 2.0 },
  ramp: { depth: 5.5, h: 1.1 },
  sand: { depth: 8, h: 0 },
};
const BASE_W = { block: 1.2, low: 1, high: 1, mixed: 0.9, gap: 0.8, hole: 0.8, mover: 0.8, ice: 0.6, vine: 1.0, ramp: 0.7, sand: 0.8 };

function pickW(ws, r) {
  let s = 0; for (const [, w] of ws) s += w;
  let x = r() * s;
  for (const [k, w] of ws) { x -= w; if (x <= 0) return k; }
  return ws[0][0];
}
function laneMove(from, to) {
  let worst = 0;
  for (const a of from) { let best = 9; for (const b of to) best = Math.min(best, Math.abs(a - b)); worst = Math.max(worst, best); }
  return worst;
}
