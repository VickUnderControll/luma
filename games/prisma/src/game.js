// Núcleo de LUMA · Prisma.
// Mecánica: un prisma de luz de 3 caras de colores flota en el centro. Desde fuera llegan
// cristales de color. Toca a la IZQUIERDA o a la DERECHA para girar el prisma 120°: cada
// cristal debe chocar con la cara de SU color. Al absorberlo, el prisma lo refracta en un haz.
// Las direcciones de llegada se dividen en 3 zonas fijas (arriba, abajo-derecha, abajo-izquierda);
// girar cambia qué color mira a cada zona.
import { Renderer } from './render.js';
import { Particles } from './fx.js';
import { SECTOR_LEN, sectorInfo, params, difficulty, featureProbs } from './sectors.js';
import { Emitter, t as tt } from '@luma/core';

export const VW = 420;
const TAU = Math.PI * 2;
const STEP = TAU / 3;
const R = 58;                 // radio del prisma (hasta los vértices)
const RH = R * 0.5 + 12;      // radio de impacto (cara + tamaño del cristal)
const LIVES = 3;
const rnd = (a, b) => a + Math.random() * (b - a);
const mod3 = (n) => ((n % 3) + 3) % 3;
const zoneAngle = (z) => -Math.PI / 2 + z * STEP;

export class Game extends Emitter {
  constructor(canvas, { audio, haptics, getSkin, quality }) {
    super();
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.audio = audio; this.haptics = haptics; this.getSkin = getSkin;
    this.quality = quality || 'high';
    this.VW = VW;
    this.R = R; this.RH = RH;
    this.renderer = new Renderer(this);
    this.fx = new Particles();
    this.state = 'menu';
    this.paused = false;
    this.shake = 0; this.time = 0; this.timeScale = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.newRun(true);
    this._last = performance.now();
    requestAnimationFrame((t) => this._frame(t));
  }

  setQuality(q) { this.quality = q; this.resize(); }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 2);
    const box = this.cv.parentElement || document.body;
    const w = box.clientWidth || window.innerWidth, h = box.clientHeight || window.innerHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.VH = VW * (h / w);
    this.scale = this.cv.width / VW;
    this.cx = VW / 2;
    this.cy = this._cyTarget();
    this.R0 = Math.hypot(VW, this.VH) * 0.5 + 30;
    this.renderer.onResize();
  }

  // En el menú el prisma queda más arriba para no tapar los botones
  _cyTarget() { return this.VH * (this.state === 'menu' ? 0.43 : 0.54); }

  // ---------------------------------------------------------------- partida
  newRun(menu = false) {
    const start = menu ? 0 : this.debugStartId || 0;
    this.k = 0;                 // giro lógico (múltiplos de 120°)
    this.rotA = 0;              // giro visual (animado)
    this.shards = [];
    this.beams = [];
    this.count = start;         // cristales absorbidos (con el desplazamiento de depuración)
    this.score = 0; this.combo = 0; this.bestCombo = 0; this.runGems = 0;
    this.absorbed = 0; this.justs = 0; this.turns = 0; this.golds = 0;
    this.lives = LIVES; this.hurt = 0; this.lastPress = -9;
    this.sector = Math.floor(start / SECTOR_LEN);
    this.revived = false; this.runTime = 0; this.timeScale = 1;
    this.fx.list = [];
    this.sched = { kSim: 0, nextImpact: this.time + (menu ? 1 : 1.8), pending: null };
    this.player = { x: this.cx, y: this.cy, trail: [], inv: 0 };
    const info = sectorInfo(start);
    this.renderer.setPalette(info.def, true);
    this.faces = info.def.faces;
    this.audio.setKey(info.def.key);
    this.state = menu ? 'menu' : 'playing';
    this.emit('score', 0);
    this.emit('progress', 0, 0);
  }

  start(assist) {
    this.assist = !!assist;
    this.newRun(false);
    this.state = 'playing';
    this.paused = false;
  }

  // Entrada: mitad izquierda = girar a la izquierda, mitad derecha = a la derecha
  press(down, xf = 0.5) {
    if (!down || this.state !== 'playing' || this.paused) return;
    this._rotate(xf < 0.5 ? -1 : 1);
  }
  tap(xf = 0.9) { this.press(true, xf); }

  _rotate(dir) {
    this.k += dir;
    this.turns++;
    this.lastPress = this.time;
    this.audio.click();
    this.haptics.light();
    this.emit('stat', 'turns', 1);
  }

  // Color (índice 0..2) que mira hacia la zona z con el giro k
  faceAt(z, k = this.k) { return mod3(z - k); }

  // ---------------------------------------------------------------- generador justo
  _difficultyNow() { return difficulty(this.count); }

  _planEvent() {
    const d = this._difficultyNow();
    const { si, tier } = sectorInfo(this.count);
    const P = params(d, tier);
    const probs = featureProbs(si);
    const calm = this.state === 'menu';
    let kind = 'n';
    if (!calm) {
      const roll = Math.random();
      let acc = 0;
      for (const f of ['pairs', 'swap', 'spiral', 'rush']) { acc += probs[f]; if (roll < acc) { kind = f; break; } }
    }
    let speed = P.speed * (this.assist ? 0.8 : 1) * (calm ? 0.8 : 1);
    const L = this.R0 - RH;
    const travel = (L / speed) * (kind === 'rush' ? 1.225 : 1);
    return { kind, speed, travel, wide: probs.wide > 0 && !calm ? true : calm, P };
  }

  _spawnEvent(ev, T) {
    const s = this.sched;
    const change = Math.random() < ev.P.change;
    const kNew = change ? s.kSim + (Math.random() < 0.5 ? -1 : 1) : s.kSim;
    const zones = ev.wide ? [0, 1, 2].sort(() => Math.random() - 0.5) : [0];
    const n = ev.kind === 'pairs' ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const z = zones[i % zones.length];
      const color = this.faceAt(z, kNew);
      const ang = zoneAngle(z) + rnd(-0.75, 0.75);
      const sh = { z, ang, color, kind: ev.kind === 'pairs' ? 'n' : ev.kind, t0: this.time, T, done: false, near: false, spin: Math.random() < 0.5 ? -1 : 1 };
      if (sh.kind === 'swap') sh.from = mod3(color + (Math.random() < 0.5 ? 1 : 2));
      if (n === 1 && ev.kind === 'n' && this.state === 'playing') {
        const r = Math.random();
        if (r < 0.025) sh.gold = true; else if (r < 0.1) sh.gem = true;
      }
      this.shards.push(sh);
    }
    const turned = kNew !== s.kSim;
    s.kSim = kNew;
    let gap = ev.P.gap * rnd(1, 1.5) * (this.assist ? 1.35 : 1);
    if (turned) gap += 0.12;
    if (n === 2) gap += 0.3;
    s.nextImpact = T + gap;
  }

  _schedule() {
    const s = this.sched;
    if (!s.pending) s.pending = this._planEvent();
    // se lanza cuando faltan exactamente 'travel' segundos para su impacto
    if (this.time >= s.nextImpact - s.pending.travel) {
      const T = Math.max(s.nextImpact, this.time + s.pending.travel);
      this._spawnEvent(s.pending, T);
      s.pending = null;
    }
  }

  // Posición de un cristal según su progreso u (0 = aparece, 1 = impacto)
  shardPos(sh) {
    const u = Math.min(1, (this.time - sh.t0) / (sh.T - sh.t0));
    const L = this.R0 - RH;
    let k = u;
    if (sh.kind === 'rush') {
      // lento al principio, luego acelera de golpe
      const tSlow = 0.55 / 0.55 / 1.225;
      k = u < tSlow ? (u / tSlow) * 0.55 : 0.55 + ((u - tSlow) / (1 - tSlow)) * 0.45;
    }
    const r = this.R0 - L * k;
    let a = sh.ang;
    if (sh.kind === 'spiral') a += sh.spin * (1 - u) * 1.9;
    let color = sh.color;
    let flicker = 0;
    if (sh.kind === 'swap') {
      if (u < 0.5) color = sh.from;
      if (u > 0.38 && u < 0.5) flicker = 1;
    }
    return { x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r, r, a, u, color, flicker };
  }

  // ---------------------------------------------------------------- bucle
  _frame(now) {
    let dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    if (this.paused) dt = 0;
    this.update(dt);
    this.render(dt);
    requestAnimationFrame((t) => this._frame(t));
  }

  update(rawDt) {
    if (rawDt <= 0) return;
    this.timeScale += (1 - this.timeScale) * Math.min(1, rawDt * 2.5);
    const dt = rawDt * (this.state === 'dying' ? 0.3 : this.timeScale);
    this.time += dt;
    this.fx.update(rawDt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 30);
    if (this.hurt > 0) this.hurt -= rawDt;
    this.rotA += (this.k * STEP - this.rotA) * Math.min(1, dt * 20);
    this.cy += (this._cyTarget() - this.cy) * Math.min(1, rawDt * 5);
    for (const b of this.beams) b.life -= rawDt;
    this.beams = this.beams.filter((b) => b.life > 0);

    if (this.state === 'dying') {
      this.deathT += rawDt;
      if (this.deathT > 1.0) { this.state = 'over'; this.emit('dead', this.summary()); }
      return;
    }
    if (this.state === 'over') return;
    const playing = this.state === 'playing';
    if (playing) this.runTime += dt;
    if (this.player.inv > 0) this.player.inv -= dt;

    if (playing || this.state === 'menu') this._schedule();

    // Menú: piloto automático
    if (!playing) {
      const next = this.shards.filter((s) => !s.done).sort((a, b) => a.T - b.T)[0];
      if (next && next.T - this.time < 0.35) {
        const need = mod3(next.z - next.color);
        if (mod3(this.k) !== need) this.k += mod3(need - this.k) === 1 ? 1 : -1;
      }
    }

    for (const sh of this.shards) {
      if (sh.done) continue;
      if (this.time >= sh.T) this._resolve(sh);
    }
    this.shards = this.shards.filter((s) => !s.done);

    // núcleo: pequeña estela circular para los aspectos
    const p = this.player;
    p.x = this.cx + Math.cos(this.time * 2.4) * 6; p.y = this.cy + Math.sin(this.time * 2.4) * 6;
    p.trail.push({ x: p.x, y: p.y });
    while (p.trail.length > 14) p.trail.shift();
  }

  _resolve(sh) {
    sh.done = true;
    const pos = this.shardPos(sh);
    const face = this.faceAt(sh.z);
    const col = this.faces[sh.color];
    const hx = this.cx + Math.cos(pos.a) * RH, hy = this.cy + Math.sin(pos.a) * RH;
    if (this.state === 'menu') {
      this.beams.push({ a: pos.a + Math.PI + rnd(-0.12, 0.12), color: col, life: 0.6, max: 0.6 });
      this.fx.burst(hx, hy, col, 8, 120, 0.5, 2.2);
      return;
    }
    if (face === sh.color) {
      this.absorbed++;
      this.count++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const mult = 1 + Math.min(4, Math.floor(this.combo / 10));
      let gained = mult;
      const labels = [];
      const just = this.time - this.lastPress < 0.28;
      if (just) {
        gained += 2; this.justs++;
        labels.push([tt('fx_just'), '#ff9bf0', 16]);
        this.emit('stat', 'just', 1);
      }
      if (this.combo % 10 === 0) { labels.push([`×${mult}`, '#fff5a0', 24]); this.audio.sector(); }
      if (sh.gem) { this.runGems += 1; this.audio.gem(); this.emit('gems', this.runGems); }
      if (sh.gold) {
        this.runGems += 5; this.golds++;
        labels.push(['+5 ◆', '#ffd36b', 18]);
        this.fx.burst(hx, hy, '#ffd36b', 26, 240, 0.9, 3);
        this.audio.coin(); this.emit('gems', this.runGems); this.emit('stat', 'gold', 1);
      }
      this.score += gained;
      labels.unshift([`+${gained}`, col, 20]);
      const tx = this.cx + Math.cos(pos.a) * (R + 46), ty = this.cy + Math.sin(pos.a) * (R + 46);
      labels.forEach(([s, c, size], i) => this.fx.text(tx, ty - i * 20, s, c, size, 0.9 + i * 0.1));
      this.beams.push({ a: pos.a + Math.PI + rnd(-0.1, 0.1), color: col, life: 0.7, max: 0.7, w: 1 + Math.min(1.5, this.combo / 20) });
      this.fx.burst(hx, hy, col, 12 + Math.min(16, this.combo), 170, 0.6, 2.6);
      this.fx.ring(this.cx, this.cy, col, R * 0.6, R * 1.8, 0.45, 2.5);
      this.audio.capture(this.absorbed, mult > 1);
      this.haptics.light();
      this.shake = 1.2;
      this.emit('score', this.score);
      this.emit('combo', this.combo);
      this.emit('stat', 'shards', 1);
      const sec = Math.floor(this.count / SECTOR_LEN);
      if (sec > this.sector) {
        this.sector = sec;
        const info = sectorInfo(this.count);
        this.renderer.setPalette(info.def);
        this.audio.setKey(info.def.key);
        this.audio.sector();
        this.haptics.success();
        this.emit('sector', info);
        this._recolor(info.def.faces);
      }
      this.emit('progress', this.count % SECTOR_LEN, this.sector);
    } else {
      // color equivocado: el prisma se agrieta
      this.combo = 0;
      this.emit('launch');
      this.fx.burst(hx, hy, '#9aa3c7', 20, 220, 0.7, 2.5);
      this.fx.burst(hx, hy, col, 10, 140, 0.5, 2);
      if (this.player.inv > 0) return;
      this.lives--;
      this.hurt = 0.5;
      this.shake = 9;
      this.audio.implode();
      this.haptics.heavy();
      this.fx.text(this.cx, this.cy - R - 40, tt('fx_wrong'), '#ff8a9a', 18, 0.9);
      if (this.lives <= 0) this.die('shatter');
    }
  }

  // Al cambiar de sector los cristales en vuelo adoptan la nueva paleta (mismos índices)
  _recolor(faces) { this.faces = faces; }

  die(reason) {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.deathReason = reason;
    this.deathT = 0;
    this.timeScale = 0.2;
    this.shake = 12;
    for (let i = 0; i < 3; i++) this.fx.burst(this.cx, this.cy, this.faces[i], 24, 300, 1.2, 3.2);
    this.fx.burst(this.cx, this.cy, '#ffffff', 30, 200, 0.9, 2);
    this.fx.ring(this.cx, this.cy, '#ffffff', 10, 200, 0.8, 4);
    this.audio.die();
    this.haptics.heavy();
    this.emit('dying', reason);
  }

  summary() {
    return {
      score: this.score, gems: this.runGems, combo: this.bestCombo, sector: this.sector + 1,
      planets: this.absorbed, time: this.runTime, canRevive: !this.revived && this.score >= 5, reason: this.deathReason,
    };
  }

  revive() {
    for (const sh of this.shards) { const p = this.shardPos(sh); this.fx.burst(p.x, p.y, this.faces[p.color], 6, 100, 0.4, 2); }
    this.shards = [];
    this.lives = LIVES;
    this.player.inv = 1.5;
    this.sched = { kSim: this.k, nextImpact: this.time + 2.2, pending: null };
    this.revived = true;
    this.combo = 0;
    this.state = 'playing';
    this.timeScale = 1;
    this.fx.ring(this.cx, this.cy, '#ffffff', 4, 200, 0.8, 5);
    this.audio.revive();
  }

  // ---------------------------------------------------------------- dibujo
  render(dt) {
    const ctx = this.ctx, s = this.scale, Rn = this.renderer, t = this.time;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    Rn.drawBackground(ctx, dt, t);
    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.setTransform(s, 0, 0, s, sx * s, sy * s);
    Rn.drawZones(ctx, t);
    for (const b of this.beams) Rn.drawBeam(ctx, b);
    // cristales: el más cercano encima
    const list = this.shards.map((sh) => [sh, this.shardPos(sh)]).sort((a, b) => b[1].r - a[1].r);
    for (const [sh, pos] of list) Rn.drawShard(ctx, sh, pos, t);
    if (this.state !== 'dying' && this.state !== 'over') {
      Rn.drawPrism(ctx, t);
      Rn.drawCore(ctx, this.player, this.getSkin(), t);
      if (this.state === 'playing') Rn.drawLives(ctx, this.lives, LIVES, t);
    }
    this.fx.draw(ctx);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    if (this.state === 'playing' && this.assist && this.count < 6) Rn.drawTapHints(ctx, t);
    if (this.quality !== 'low') Rn.drawVignette(ctx);
  }
}
