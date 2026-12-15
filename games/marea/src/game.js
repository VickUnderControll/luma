// Núcleo de LUMA · Marea.
// Mecánica: una chispa de luz avanza sola sobre un mar luminoso.
//  - MANTÉN pulsado = bucea (cuanto más hondo, más impulso acumulas).
//  - SUELTA = el agua te empuja hacia arriba y sales disparada por el aire.
// Atraviesa aros de luz (en el centro = PERFECTO), recoge perlas y esquiva criaturas.
import { World } from './world.js';
import { Renderer } from './render.js';
import { Particles } from './fx.js';
import { SECTOR_LEN, sectorInfo, params, difficulty } from './sectors.js';
import { Emitter, t as tt } from '@luma/core';

export const VW = 420;
const G_AIR = 950, G_AIR_HOLD = 2000, DIVE = 1550, BUOY = 1250;
const PX = 0.3; // posición horizontal de la chispa en pantalla

export class Game extends Emitter {
  constructor(canvas, { audio, haptics, getSkin, quality }) {
    super();
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.audio = audio; this.haptics = haptics; this.getSkin = getSkin;
    this.quality = quality || 'high';
    this.VW = VW;
    this.world = new World(VW);
    this.renderer = new Renderer(this);
    this.fx = new Particles();
    this.state = 'menu';
    this.paused = false;
    this.holding = false;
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
    this.renderer.onResize();
  }

  // ---------------------------------------------------------------- partida
  newRun(menu = false) {
    const start = menu ? 0 : this.debugStartId || 0;
    this.world.reset(start, menu);
    if (!menu && this.assist) this.world.safeUntil = start + 2200;
    this.p = { x: start, y: 60, vy: 0, inWater: true, air: 0, trail: [], inv: 0, depthMax: 0 };
    this.player = this.p;
    this.startX = start;
    this.camX = start - VW * PX;
    this.camY = -this.VH * 0.34;
    this.score = 0; this.distPts = 0; this.bonus = 0;
    this.combo = 0; this.bestCombo = 0; this.runGems = 0; this.rings = 0; this.golds = 0; this.leaps = 0;
    this.sector = Math.floor(start / SECTOR_LEN);
    this.revived = false; this.runTime = 0; this.timeScale = 1;
    this.holding = false;
    this.fx.list = [];
    const info = sectorInfo(start);
    this.renderer.setPalette(info.def, true);
    this.audio.setKey(info.def.key);
    this.state = menu ? 'menu' : 'playing';
    this.speed = params(difficulty(start), info.tier).speed;
    this.world.ensure(this.camX, VW, 0);
    this.emit('score', 0);
    this.emit('progress', 0, 0);
  }

  start(assist) {
    this.assist = !!assist;
    this.newRun(false);
    this.state = 'playing';
    this.paused = false;
  }

  // Entrada: pulsar / soltar
  press(down) {
    if (this.state !== 'playing' || this.paused) { this.holding = false; return; }
    if (down && !this.holding && this.p.inWater) this.haptics.light();
    this.holding = !!down;
  }
  tap() { this.press(true); setTimeout(() => this.press(false), 180); }

  // ---------------------------------------------------------------- bucle
  _frame(now) {
    let dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    if (this.paused) dt = 0;
    this.time += dt;
    this.update(dt);
    this.render(dt);
    requestAnimationFrame((t) => this._frame(t));
  }

  update(rawDt) {
    if (rawDt <= 0) return;
    this.timeScale += (1 - this.timeScale) * Math.min(1, rawDt * 2.5);
    const dt = rawDt * (this.state === 'dying' ? 0.3 : this.timeScale);
    const w = this.world, p = this.p, t = this.time;
    w.update(dt, t, this.camX);
    this.fx.update(rawDt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 30);

    if (this.state === 'dying') {
      this.deathT += rawDt;
      if (this.deathT > 1.0) { this.state = 'over'; this.emit('dead', this.summary()); }
      this._camera(dt);
      return;
    }
    if (this.state === 'over') return;

    const playing = this.state === 'playing';
    if (playing) this.runTime += dt;
    if (p.inv > 0) p.inv -= dt;

    // Menú: piloto automático (demostración)
    let hold = this.holding;
    if (!playing) {
      const target = 150 + Math.sin(t * 0.5) * 70;
      hold = p.inWater && p.y < target && p.vy > -60;
    }

    const info = sectorInfo(p.x);
    const P = params(difficulty(p.x), info.tier);
    this.speed += (P.speed * (playing ? 1 : 0.8) - this.speed) * Math.min(1, dt * 0.5);

    const steps = 3, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const prevX = p.x;
      const surf = w.surfY(p.x, t);
      const inWater = p.y > surf;
      if (inWater) {
        const depth = p.y - surf;
        let ay = hold ? DIVE : -(BUOY + depth * 1.6);
        for (const c of w.currents) if (p.x > c.x && p.x < c.x1) ay += c.dir * c.force;
        p.vy += ay * h;
        p.vy *= Math.exp(-1.5 * h);
        p.vy = Math.max(-980, Math.min(620, p.vy));
      } else {
        p.vy += (hold ? G_AIR_HOLD : G_AIR) * h;
      }
      p.x += this.speed * h;
      p.y += p.vy * h;
      // cambio de medio
      const nowWater = p.y > w.surfY(p.x, t);
      if (nowWater !== p.inWater) this._crossSurface(nowWater);
      p.inWater = nowWater;
      if (!nowWater) p.air += h;
      if (playing) {
        this._rings(prevX);
        this._hazards();
        if (this.state !== 'playing') break;
      }
    }

    // Estela y burbujas
    p.trail.push({ x: p.x, y: p.y });
    while (p.trail.length > 18) p.trail.shift();
    const skin = this.getSkin();
    if (p.inWater && Math.random() < 0.25) this.fx.trailDot(p.x - 6, p.y, '#bff6ff', 1.4);
    if (skin.trail === 'sparkle' && Math.random() < 0.6) this.fx.trailDot(p.x, p.y, this._skinColor(), 1.6);

    // Perlas
    for (const g of w.gems) {
      if (g.taken) continue;
      const dx = g.x - p.x, dy = g.y - p.y;
      if (dx * dx + dy * dy < 22 * 22) {
        g.taken = true; g.fade = 1;
        this.runGems++;
        this.audio.gem();
        this.fx.burst(g.x, g.y, '#7ff9ff', 6, 80, 0.4, 2);
        this.emit('gems', this.runGems);
      }
    }

    // Puntos por distancia y sectores
    if (playing) {
      const dp = Math.floor((p.x - this.startX) / 100);
      if (dp > this.distPts) { this.distPts = dp; this._updateScore(false); }
      const sec = info.si;
      if (sec > this.sector) {
        this.sector = sec;
        this.renderer.setPalette(info.def);
        this.audio.setKey(info.def.key);
        this.audio.sector();
        this.haptics.success();
        this.emit('sector', info);
      }
      this.emit('progress', info.local, this.sector);
    }

    this._camera(dt);
    w.ensure(this.camX, VW, t);
    w.cull(this.camX);
  }

  _camera(dt) {
    const p = this.p;
    const tx = p.x - VW * PX;
    this.camX = this.state === 'dying' ? this.camX : tx;
    const base = -this.VH * 0.34;
    const ty = Math.max(p.y - this.VH * 0.86, Math.min(base, p.y - this.VH * 0.16));
    this.camY += (ty - this.camY) * Math.min(1, dt * 4);
  }

  _updateScore(bump = true) {
    const s = this.distPts + this.bonus;
    if (s !== this.score) { this.score = s; this.emit('score', s); }
  }

  _skinColor() { const s = this.getSkin(); return s.glow === 'rainbow' ? '#ffffff' : s.glow; }

  _crossSurface(enterWater) {
    const p = this.p;
    const sy = this.world.surfY(p.x, this.time);
    const col = '#d8f7ff';
    if (enterWater) {
      p.vy *= 0.72;
      const n = Math.min(18, 6 + Math.abs(p.vy) / 40);
      for (let i = 0; i < n; i++) this.fx.list.push({ t: 'dot', x: p.x + (Math.random() - 0.5) * 16, y: sy, vx: (Math.random() - 0.3) * 120, vy: -60 - Math.random() * 160, life: 0.6, max: 0.6, size: 1.6 + Math.random() * 1.6, color: col, drag: 1.5 });
      this.fx.ring(p.x, sy, col, 4, 30, 0.4, 2);
      if (this.state === 'playing') {
        if (p.air > 0.9) {
          this.leaps++;
          this.bonus += 2;
          this.fx.text(p.x + 70, sy - 30, `${tt('fx_leap')} +2`, '#9fe9ff', 17);
          this.emit('stat', 'leap', 1);
          this._updateScore();
        }
        this.audio._noiseHit?.({ dur: 0.28, vol: 0.1 + Math.min(0.12, Math.abs(p.vy) / 4000), freq: 900, slideTo: 300, type: 'bandpass', send: 0.3 });
      }
      p.air = 0;
    } else {
      p.air = 0;
      if (this.state === 'playing') { this.audio.launch(); this.emit('launch'); }
      for (let i = 0; i < 8; i++) this.fx.list.push({ t: 'dot', x: p.x, y: sy, vx: (Math.random() - 0.5) * 90, vy: -80 - Math.random() * 120, life: 0.5, max: 0.5, size: 1.5 + Math.random(), color: col, drag: 1.5 });
    }
  }

  _rings(prevX) {
    const p = this.p;
    for (const r of this.world.rings) {
      if (r.done || prevX >= r.x || p.x < r.x) continue;
      r.done = true; r.fade = 1;
      const dy = Math.abs(p.y - r.y);
      if (dy < r.r * 0.92) {
        r.hit = true;
        this.rings++;
        const perfect = dy < r.r * 0.36;
        let gained = 2;
        const labels = [];
        if (perfect) {
          this.combo++;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          gained += 1 + Math.min(this.combo, 5);
          labels.push([this.combo > 1 ? `${tt('fx_perfect')} ×${this.combo}` : tt('fx_perfect'), '#fff5a0', 19 + Math.min(this.combo, 6)]);
          this.fx.burst(r.x, r.y, '#fff5a0', 16 + this.combo * 2, 200, 0.7, 3);
          this.emit('combo', this.combo);
        } else {
          this.combo = 0;
          this.emit('launch');
        }
        if (r.gold) {
          this.runGems += 5; this.golds++;
          labels.push(['+5 ◆', '#ffd36b', 18]);
          this.fx.burst(r.x, r.y, '#ffd36b', 26, 240, 0.9, 3);
          this.audio.coin(); this.emit('gems', this.runGems); this.emit('stat', 'gold', 1);
        }
        this.bonus += gained;
        labels.unshift([`+${gained}`, '#ffffff', 21]);
        labels.forEach(([s, c, size], i) => this.fx.text(r.x, r.y - r.r - 12 - i * 22, s, c, size, 1.1 + i * 0.1));
        this.fx.ring(r.x, r.y, r.gold ? '#ffd36b' : '#bff6ff', r.r * 0.6, r.r * 1.6, 0.5, 3);
        this.audio.capture(this.rings, perfect);
        if (perfect) this.haptics.medium(); else this.haptics.light();
        this.shake = perfect ? 3 : 1;
        this.emit('stat', 'rings', 1);
        this._updateScore();
      } else {
        r.missed = true;
        if (this.combo > 0) { this.combo = 0; this.emit('launch'); }
      }
    }
  }

  _hazards() {
    const w = this.world, p = this.p;
    const hit = (reason) => { if (p.inv <= 0) this.die(reason); return p.inv <= 0; };
    const near = (o, dist, kill) => {
      if (!o.near && dist < kill * 2.1 && dist >= kill) {
        o.near = true;
        this.bonus += 1;
        this.fx.text(p.x + 50, p.y - 26, tt('fx_near'), '#ff9bf0', 15, 0.9);
        this.audio.near();
        this.emit('stat', 'near', 1);
        this._updateScore();
      }
    };
    // fondo y rocas
    if (p.y > w.floorY(p.x) - 6 || p.y > w.rockTop(p.x) - 6) { if (hit('reef')) return; p.vy = -300; }
    for (const j of w.jellies) {
      if (Math.abs(j.x - p.x) > 60) continue;
      const d = Math.hypot(j.x - p.x, j.y - p.y), k = j.r + 6;
      if (d < k) { if (hit('jelly')) return; } else near(j, d, k);
    }
    for (const u of w.urchins) {
      if (Math.abs(u.x - p.x) > 60) continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y), k = u.r + 6;
      if (d < k) { if (hit('urchin')) return; } else near(u, d, k);
    }
    for (const e of w.eels) {
      if (!e.active || p.x < e.x - 20 || p.x > e.x + e.len + 20) continue;
      const cx = Math.max(e.x, Math.min(e.x + e.len, p.x));
      const d = Math.hypot(cx - p.x, e.y - p.y), k = 13;
      if (d < k) { if (hit('eel')) return; } else near(e, d, k);
    }
    for (const b of w.bolts) {
      const dx = Math.abs(b.x - p.x);
      if (dx > 40) continue;
      const st = w.boltState(b);
      if (st.active && !b.zapped) {
        b.zapped = true; this.shake = Math.max(this.shake, 3);
        this.audio.implode(); this.haptics.light();
      }
      if (!st.active) b.zapped = false;
      if (st.active && dx < 13 && p.y < b.depth) { if (hit('bolt')) return; }
      else if (st.active && dx < 30 && p.y < b.depth + 40) near(b, 1, 0.6);
    }
  }

  die(reason) {
    if (this.state !== 'playing') return;
    const p = this.p;
    this.state = 'dying';
    this.deathReason = reason;
    this.deathT = 0;
    this.timeScale = 0.2;
    this.shake = 10;
    this.holding = false;
    const c = this._skinColor();
    this.fx.burst(p.x, p.y, c, 50, 320, 1.2, 3.5);
    this.fx.burst(p.x, p.y, '#ffffff', 20, 160, 0.8, 2);
    this.fx.ring(p.x, p.y, c, 6, 120, 0.7, 4);
    p.dead = true; p.trail = [];
    this.audio.die();
    this.haptics.heavy();
    this.emit('dying', reason);
  }

  summary() {
    return {
      score: this.score, gems: this.runGems, combo: this.bestCombo, sector: this.sector + 1,
      planets: this.rings, time: this.runTime, canRevive: !this.revived && this.score >= 10, reason: this.deathReason,
    };
  }

  revive() {
    const p = this.p;
    this.world.clearAround(p.x - 120, p.x + 900);
    Object.assign(p, { y: 70, vy: -50, inv: 2.4, trail: [], dead: false, inWater: true, air: 0 });
    this.revived = true;
    this.combo = 0;
    this.holding = false;
    this.state = 'playing';
    this.timeScale = 1;
    this.fx.ring(p.x, p.y, '#ffffff', 4, 160, 0.8, 5);
    this.fx.burst(p.x, p.y, this._skinColor(), 30, 200, 0.9, 3);
    this.audio.revive();
  }

  // ---------------------------------------------------------------- dibujo
  render(dt) {
    const ctx = this.ctx, s = this.scale, R = this.renderer, w = this.world, t = this.time;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    R.drawSky(ctx, dt, this.camX, this.camY, t);

    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.setTransform(s, 0, 0, s, (sx - this.camX) * s, (sy - this.camY) * s);
    const L = this.camX - 140, Rr = this.camX + VW + 140;
    const vis = (o) => o.x > L && o.x < Rr;

    R.drawSea(ctx, w, this.camX, this.camY, t);
    for (const c of w.currents) if (c.x1 > L && c.x < Rr) R.drawCurrent(ctx, c, t, this.camY);
    R.drawFloor(ctx, w, this.camX, this.camY, t);
    for (const r of w.rocks) if (vis(r)) R.drawRock(ctx, w, r, t);
    for (const r of w.rings) if (vis(r)) R.drawRingHalf(ctx, r, false);
    for (const g of w.gems) if (vis(g)) R.drawGem(ctx, g, t);
    for (const j of w.jellies) if (vis(j)) R.drawJelly(ctx, j, t);
    for (const u of w.urchins) if (vis(u)) R.drawUrchin(ctx, u, t);
    for (const e of w.eels) if (vis(e)) R.drawEel(ctx, e, t);
    for (const b of w.bolts) if (vis(b)) R.drawBolt(ctx, b, w.boltState(b), this.camY, t);
    if (!this.p.dead) R.drawPlayer(ctx, this.p, this.getSkin(), t);
    for (const r of w.rings) if (vis(r)) R.drawRingHalf(ctx, r, true);
    R.drawSurface(ctx, w, this.camX, t);
    this.fx.draw(ctx);

    ctx.setTransform(s, 0, 0, s, 0, 0);
    for (const e of w.eels) R.drawEelWarning(ctx, e, this.camX, this.camY, t);
    if (this.quality !== 'low') R.drawVignette(ctx);
  }
}
