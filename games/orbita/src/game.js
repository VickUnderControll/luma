// Núcleo de LUMA · Órbita.
// Mecánica: una chispa de luz orbita un planeta. Al tocar la pantalla sale disparada en
// línea recta (tangente a la órbita). Si entra en el campo de otro planeta queda atrapada
// y sigue orbitando. Un solo dedo, fácil de aprender, difícil de dominar.
import { World } from './world.js';
import { Renderer, Particles, drawGlow } from './render.js';
import { SECTOR_LEN, sectorInfo, params, difficulty } from './sectors.js';
import { Emitter, t as tt } from '@luma/core';

const TAU = Math.PI * 2;
export const VW = 420; // ancho lógico del mundo (el alto depende de la pantalla)

export class Game extends Emitter {
  constructor(canvas, { audio, haptics, getSkin, quality }) {
    super();
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.audio = audio;
    this.haptics = haptics;
    this.getSkin = getSkin;
    this.quality = quality || 'high';
    this.VW = VW;
    this.world = new World(VW);
    this.renderer = new Renderer(this);
    this.fx = new Particles();
    this.state = 'menu';       // menu | playing | dying | over
    this.paused = false;
    this.assist = false;
    this.shake = 0;
    this.timeScale = 1;
    this.time = 0;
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
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px';
    this.cv.style.height = h + 'px';
    this.VH = VW * (h / w);
    this.scale = this.cv.width / VW;
    this.renderer.onResize();
  }

  // ---------------------------------------------------------------- partida
  newRun(menu = false) {
    const w = this.world;
    w.reset();
    const start = menu ? 0 : this.debugStartId || 0;
    const b0 = w.spawnFirst(start);
    this.player = { state: 'orbit', body: b0, a: -Math.PI / 2, dir: 1, r: b0.o, x: b0.x, y: b0.y - b0.o, vx: 0, vy: 0, trail: [], inv: 0, flyT: 0, near: 0, from: null };
    this.lastBody = b0;
    this.camY = b0.y - this.VH * (menu ? 0.5 : 0.66);
    w.ensure(this.camY, this.VH);
    this.score = 0;
    this.maxId = start;
    this.combo = 0;
    this.bestCombo = 0;
    this.runGems = 0;
    this.captures = 0;
    this.nearCount = 0;
    this.doubles = 0;
    this.golds = 0;
    this.sector = Math.floor(start / SECTOR_LEN);
    this.revived = false;
    this.runTime = 0;
    this.timeScale = 1;
    this.fx.list = [];
    this.renderer.setPalette(sectorInfo(start).def, true);
    this.audio.setKey(sectorInfo(start).def.key);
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

  tap() {
    if (this.state !== 'playing' || this.paused) return;
    const p = this.player;
    if (p.state !== 'orbit') return;
    const d = difficulty(this.maxId + 1);
    const speed = params(d, sectorInfo(this.maxId + 1).tier).speed;
    const tx = -Math.sin(p.a) * p.dir, ty = Math.cos(p.a) * p.dir;
    p.vx = tx * speed; p.vy = ty * speed; p.speed = speed;
    p.state = 'fly'; p.from = p.body; p.flyT = 0; p.near = 0; p.nearSet = new Set();
    this.audio.launch();
    this.haptics.light();
    this.fx.burst(p.x, p.y, this._skinColor(), 8, 90, 0.4, 2);
    this.emit('launch');
  }

  _skinColor() { const s = this.getSkin(); return s.glow === 'rainbow' ? '#ffffff' : s.glow; }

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
    // Cámara lenta al morir
    this.timeScale += (1 - this.timeScale) * Math.min(1, rawDt * 2.5);
    const dt = rawDt * (this.state === 'dying' ? 0.35 : this.timeScale);
    const w = this.world, p = this.player;

    w.update(dt, (b) => this._onImplode(b));
    this.fx.update(rawDt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 30);

    if (this.state === 'dying') {
      this.deathT += rawDt;
      if (this.deathT > 1.0) { this.state = 'over'; this.emit('dead', this.summary()); }
      return;
    }
    if (this.state === 'over') return;

    if (this.state === 'playing') this.runTime += dt;
    if (p.inv > 0) p.inv -= dt;

    if (p.state === 'orbit') {
      const b = p.body;
      p.a += b.w * p.dir * dt;
      p.r += (b.o - p.r) * Math.min(1, dt * 9);
      p.x = b.x + Math.cos(p.a) * p.r;
      p.y = b.y + Math.sin(p.a) * p.r;
      if (this.state === 'playing') this._hazards(p, false);
    } else if (p.state === 'fly') {
      const steps = 3, h = dt / steps;
      for (let i = 0; i < steps && p.state === 'fly' && this.state === 'playing'; i++) {
        for (const hole of w.holes) {
          const dx = hole.x - p.x, dy = hole.y - p.y, d2 = dx * dx + dy * dy;
          if (d2 < hole.field * hole.field) {
            const d = Math.sqrt(d2), acc = hole.G / (d2 + 900);
            p.vx += (dx / d) * acc * h; p.vy += (dy / d) * acc * h;
            // mantener rapidez constante: el agujero curva, no frena
          }
        }
        const sp = Math.hypot(p.vx, p.vy);
        p.vx *= p.speed / sp; p.vy *= p.speed / sp;
        p.x += p.vx * h; p.y += p.vy * h;
        this._checkCapture(p);
        if (p.state === 'fly') this._hazards(p, true);
      }
      p.flyT += dt;
      if (this.state === 'playing' && p.state === 'fly') {
        const out = p.x < -20 || p.x > VW + 20 || p.y > this.camY + this.VH + 30 || p.y < this.camY - 80 || p.flyT > 3.2;
        if (out) this.die('void');
      }
    }

    // Estela
    const skin = this.getSkin();
    p.trail.push({ x: p.x, y: p.y });
    const maxTrail = p.state === 'fly' ? 22 : 14;
    while (p.trail.length > maxTrail) p.trail.shift();
    if (p.state === 'fly' && skin.trail === 'sparkle' && Math.random() < 0.7) this.fx.trailDot(p.x, p.y, this._skinColor(), 1.6);

    // Gemas
    for (const g of w.gems) {
      if (g.taken) continue;
      const dx = g.x - p.x, dy = g.y - p.y;
      if (dx * dx + dy * dy < 20 * 20) {
        g.taken = true; g.fade = 1;
        this.runGems++;
        this.audio.gem();
        this.fx.burst(g.x, g.y, '#7ff9ff', 6, 80, 0.4, 2);
        this.emit('gems', this.runGems);
      }
    }

    // Cámara
    const focus = p.state === 'orbit' ? p.body.y : p.y;
    let target = focus - this.VH * 0.66;
    if (p.state === 'fly') target = Math.min(target, p.y - this.VH * 0.35);
    if (this.state === 'menu') target = p.body.y - this.VH * 0.5;
    this.camY += (target - this.camY) * Math.min(1, dt * 3.2);
    w.ensure(this.camY, this.VH);
    w.cull(this.camY, this.VH, p.body);
  }

  _checkCapture(p) {
    for (const b of this.world.bodies) {
      if (b === p.from || !b.alive) continue;
      const dx = p.x - b.x, dy = p.y - b.y;
      const lim = b.o + (b.tol || 14);
      if (dx * dx + dy * dy < lim * lim) { this._capture(b, Math.hypot(dx, dy)); return; }
    }
  }

  _capture(b, d) {
    const p = this.player;
    const rx = p.x - b.x, ry = p.y - b.y;
    const cross = rx * p.vy - ry * p.vx;
    const sp = Math.hypot(p.vx, p.vy);
    const impact = Math.abs(cross) / sp; // distancia de la trayectoria al centro
    p.dir = cross >= 0 ? 1 : -1;
    p.state = 'orbit';
    p.body = b;
    p.a = Math.atan2(ry, rx);
    p.r = d;
    b.pulse = 1;
    this.lastBody = b;
    const col = b.color;
    this.fx.ring(b.x, b.y, col, b.R, b.o + 30, 0.55, 3);

    if (b.collapseDur && !b.collapsing) { b.collapsing = true; b.collapseT = b.collapseDur; }

    if (b.id > this.maxId) {
      const jumped = b.id - this.maxId;
      let gained = jumped;
      this.maxId = b.id;
      this.captures++;
      const perfect = impact < b.o * 0.36;
      const labels = [];
      if (perfect) {
        this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        const bonus = Math.min(this.combo, 5);
        gained += bonus;
        labels.push([this.combo > 1 ? `${tt('fx_perfect')} ×${this.combo}` : tt('fx_perfect'), '#fff5a0', 20 + Math.min(this.combo, 6)]);
        this.fx.burst(b.x, b.y, '#fff5a0', 18 + this.combo * 2, 220, 0.8, 3);
        this.emit('combo', this.combo);
      } else {
        this.combo = 0;
      }
      if (jumped >= 2) { gained += 2; this.doubles++; labels.push([tt('fx_double'), '#8ee8ff', 18]); this.emit('stat', 'double', 1); }
      if (p.near > 0) { gained += p.near; this.nearCount += p.near; labels.push([tt('fx_near'), '#ff9bf0', 16]); this.emit('stat', 'near', p.near); }
      if (b.gold) {
        this.runGems += 5; this.golds++;
        labels.push(['+5 ◆', '#ffd36b', 18]);
        this.fx.burst(b.x, b.y, '#ffd36b', 30, 260, 1, 3);
        this.audio.coin(); this.emit('gems', this.runGems); this.emit('stat', 'gold', 1);
      }
      this.score += gained;
      labels.unshift([`+${gained}`, col, 22]);
      labels.forEach(([s, c, size], i) => this.fx.text(b.x, b.y - b.o - 14 - i * 22, s, c, size, 1.1 + i * 0.1));
      this.audio.capture(this.captures, perfect);
      if (perfect) this.haptics.medium(); else this.haptics.light();
      this.shake = perfect ? 4 : 1.5;
      this.emit('score', this.score);
      this.emit('stat', 'planets', jumped);

      const sec = Math.floor(this.maxId / SECTOR_LEN);
      if (sec > this.sector) {
        this.sector = sec;
        const info = sectorInfo(this.maxId);
        this.renderer.setPalette(info.def);
        this.audio.setKey(info.def.key);
        this.audio.sector();
        this.haptics.success();
        this.emit('sector', info);
      }
      this.emit('progress', this.maxId % SECTOR_LEN, this.sector);
    } else {
      this.combo = 0;
      this.audio.softCapture();
    }
  }

  _hazards(p, flying) {
    const w = this.world;
    const check = (dist, kill, key) => {
      if (dist < kill) { if (p.inv <= 0) this.die('hit'); return true; }
      if (flying && dist < kill * 2.3 && !p.nearSet.has(key)) {
        p.nearSet.add(key); p.near++;
        this.audio.near();
      }
      return false;
    };
    for (const b of w.bodies) {
      if (!b.alive || !b.sats.length || Math.abs(b.y - p.y) > 120) continue;
      for (const s of b.sats) {
        const sp = b.satPos(s);
        if (check(Math.hypot(sp.x - p.x, sp.y - p.y), s.size + 4, s)) return;
      }
    }
    for (const c of w.comets) {
      if (!c.active || Math.abs(c.y - p.y) > 60) continue;
      if (check(Math.hypot(c.x - p.x, c.y - p.y), c.r + 5, c)) return;
    }
    for (const h of w.holes) {
      if (Math.abs(h.y - p.y) > 60) continue;
      if (check(Math.hypot(h.x - p.x, h.y - p.y), h.r + 3, h)) return;
    }
  }

  _onImplode(b) {
    this.fx.burst(b.x, b.y, b.color, 40, 280, 0.9, 3.5);
    this.fx.ring(b.x, b.y, '#ffffff', b.o * 1.6, 4, 0.5, 4);
    this.audio.implode();
    if (this.state === 'playing' && this.player.state === 'orbit' && this.player.body === b) this.die('collapse');
  }

  die(reason) {
    if (this.state !== 'playing') return;
    const p = this.player;
    this.state = 'dying';
    this.deathReason = reason;
    this.deathT = 0;
    this.timeScale = 0.2;
    this.shake = 10;
    this.fx.burst(p.x, p.y, this._skinColor(), 50, 320, 1.2, 3.5);
    this.fx.burst(p.x, p.y, '#ffffff', 20, 160, 0.8, 2);
    this.fx.ring(p.x, p.y, this._skinColor(), 6, 120, 0.7, 4);
    p.state = 'dead';
    p.trail = [];
    this.audio.die();
    this.haptics.heavy();
    this.emit('dying', reason);
  }

  summary() {
    return {
      score: this.score, gems: this.runGems, combo: this.bestCombo, sector: this.sector + 1,
      planets: this.captures, time: this.runTime, canRevive: !this.revived && this.score >= 3, reason: this.deathReason,
    };
  }

  revive() {
    const p = this.player;
    let b = this.lastBody;
    if (!this.world.bodies.includes(b)) b = this.world.bodies.find((x) => x.id === this.maxId) || this.world.bodies[0];
    b.alive = true;
    if (b.collapseDur) { b.collapsing = true; b.collapseT = b.collapseDur + 1.5; }
    // apartar peligros cercanos
    for (const c of this.world.comets) if (Math.abs(c.y - b.y) < this.VH) { c.x = c.dir > 0 ? -60 : VW + 60; c.wait = 1.5; }
    Object.assign(p, { state: 'orbit', body: b, a: -Math.PI / 2, r: b.o, inv: 2.2, trail: [], dir: 1 });
    p.x = b.x; p.y = b.y - b.o;
    this.revived = true;
    this.combo = 0;
    this.state = 'playing';
    this.timeScale = 1;
    this.fx.ring(b.x, b.y, '#ffffff', 4, 160, 0.8, 5);
    this.fx.burst(b.x, b.y, this._skinColor(), 30, 200, 0.9, 3);
    this.audio.revive();
  }

  // ---------------------------------------------------------------- dibujo
  render(dt) {
    const ctx = this.ctx, s = this.scale;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    this.renderer.drawBackground(ctx, dt, this.camY, this.time);

    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.setTransform(s, 0, 0, s, sx * s, (sy - this.camY) * s);

    const w = this.world, t = this.time, top = this.camY - 120, bot = this.camY + this.VH + 120;
    const nextId = this.maxId + 1;
    for (const h of w.holes) if (h.y > top - 100 && h.y < bot + 100) this.renderer.drawHole(ctx, h, t);
    for (const g of w.gems) if (g.y > top && g.y < bot) this.renderer.drawGem(ctx, g, t);
    for (const b of w.bodies) if (b.y > top - b.o && b.y < bot + b.o) this.renderer.drawBody(ctx, b, t, this.state === 'playing' && b.id === nextId, this.assist);
    for (const c of w.comets) if (c.y > top && c.y < bot) this.renderer.drawComet(ctx, c);

    const p = this.player;
    if (p.state !== 'dead') {
      if (this.assist && this.state === 'playing' && p.state === 'orbit' && this.maxId < 6) this.renderer.drawAim(ctx, p, t);
      this.renderer.drawPlayer(ctx, p, this.getSkin(), t);
    }
    this.fx.draw(ctx);

    ctx.setTransform(s, 0, 0, s, 0, 0);
    if (this.quality !== 'low') this.renderer.drawVignette(ctx);
  }
}

export { drawGlow };
