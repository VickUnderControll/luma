// Motor de carrera infinita en 3D de la serie LUMA.
// Controles: desliza ← → (carril / girar en los cruces), ↑ saltar, ↓ deslizarse (en el aire: caída rápida).
// Implementa la misma interfaz de juego que el resto de la serie (newRun, start, revive, summary, eventos…)
import * as THREE from 'three';
import { Emitter } from '@luma/core';
import { Environment } from './env.js';
import { Hero } from './hero.js';
import { Particles3D } from './fx.js';
import { Track, makeSectors, LANES } from './track.js';
import { Bag, makeMaterials, disposeTree, textSprite, clamp, rngOf, dotTexture, setDetailTexture } from './util.js';
import { SpeedLines } from './speedlines.js';
import { installMusic } from './music.js';
import { makeNoise, terrainRing, smooth } from './terrain.js';

// Salto "de verdad": sube rápido, flota un instante arriba y cae con más peso (≈2,4 m de altura, 0,7 s en el aire)
const G = 30, G_UP = 36, G_DOWN = 50, JUMP_V = 13.2, SLIDE_T = 0.75, FASTFALL = 2.4;
const STAND_H = 1.75, SLIDE_H = 0.85;
const POWER_COL = { magnet: '#ff5a6e', shield: '#5fb6ff', x2: '#ffd23d', boost: '#5fffb0' };
const POWER_BASE = { magnet: 8, shield: 14, x2: 9, boost: 4 };
const POWER_STEP = { magnet: 2, shield: 3, x2: 2, boost: 0.8 };
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export class RunnerGame extends Emitter {
  constructor(canvas, { audio, haptics, getSkin, quality, theme, getUpgrades, getMult, getBest }) {
    super();
    this.cv = canvas; this.audio = audio; if (audio && theme.music !== false) installMusic(audio, theme.music || theme.id); this.haptics = haptics; this.getSkin = getSkin; this.theme = theme;
    this.getUpgrades = getUpgrades || (() => ({})); this.getMult = getMult || (() => 1); this.getBest = getBest || (() => 0);
    this.quality = quality || 'high';
    this.S = makeSectors(theme);
    this.sectorLen = theme.sectorLen;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = theme.exposure ?? 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.1, 600);
    this.env = new Environment(this.scene, this.quality, this.renderer);
    this.mats = makeMaterials();
    this.mats.setDetail(this.quality !== 'low');
    if (theme.detailTex !== false) setDetailTexture(theme.detailTex || 'textures/detail.jpg');
    this.ctx = { THREE, makeNoise, terrainRing, smooth, mats: this.mats, laneW: theme.laneW, W: theme.laneW * LANES + theme.edge * 2, Bag, rngOf, quality: this.quality, scene: this.scene };
    // ¿Hay que dejar libre este punto del decorado? (u = distancia en el tramo, dx = distancia al borde del camino,
    // s = lado -1/1, r = radio del objeto, tall = objeto alto). Evita que rocas o árboles se metan en el camino
    // del giro o que la cámara los atraviese al girar.
    this.ctx.keepClear = (seg, u, dx, s, r = 1, tall = true) => {
      const turnSide = seg.turn && ((seg.turn === 'R' && s === 1) || (seg.turn === 'L' && s === -1));
      if (u + r > seg.len - 1) return true;                                   // nada se mete en el cruce
      if (!turnSide && tall && u > seg.len - 15 && dx - r < 9) return true;   // la cámara gira por este lado
      if (seg.inTurn && tall && u - r < 4 && dx - r < 9) return true;         // salida del cruce
      return false;
    };
    this.B = theme.makeBuilders(this.ctx);
    this.backdrop = this.B.backdrop ? this.B.backdrop() : null;
    if (this.backdrop) this.scene.add(this.backdrop);
    // Suelo lejano: tapa cualquier hueco entre laderas (esquinas exteriores, fondo del mapa)
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(420, 48), new THREE.MeshLambertMaterial({ color: theme.floorColor || '#6d6a75' }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.renderOrder = -5;
    this.scene.add(this.floor);
    this.chaser = this.B.chaser ? this.B.chaser() : null;
    if (this.chaser) this.scene.add(this.chaser.obj);

    this.hero = new Hero();
    if (theme.hero !== false) this.hero.useModel(theme.hero?.model || 'models/hero.glb', { tint: theme.hero?.tint });
    this.scene.add(this.hero.root);
    // Sombra suave bajo el personaje: deja leer la altura del salto
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: dotTexture(), color: '#000000', transparent: true, opacity: 0.45, depthWrite: false, fog: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.renderOrder = 1;
    this.scene.add(this.blob);
    this.lines = new SpeedLines(this.camera, theme.lineColor || '#ffffff');
    this.scene.add(this.camera);
    this._vignette(canvas);
    this.dust = new Particles3D(this.scene, { max: 400 });
    this.spark = new Particles3D(this.scene, { max: 400, additive: true });

    // Monedas instanciadas
    const coinGeo = this.B.coinGeometry ? this.B.coinGeometry() : new THREE.OctahedronGeometry(0.32, 0);
    const coinMat = new THREE.MeshStandardMaterial({ color: theme.coinColor || '#ffd76a', emissive: theme.coinEmissive || '#ff9d1f', emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.6 });
    this.coinCap = 320;
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, this.coinCap);
    this.coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinMesh.frustumCulled = false; this.coinMesh.castShadow = false;
    this.scene.add(this.coinMesh);
    this.powerGeo = new THREE.IcosahedronGeometry(0.42, 1);
    this.haloTex = null;

    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), new THREE.MeshBasicMaterial({ color: POWER_COL.shield, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.shieldMesh.visible = false; this.scene.add(this.shieldMesh);
    this.vineLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: theme.vineColor || '#5a7a2a' }));
    this.vineLine.visible = false; this.vineLine.frustumCulled = false; this.scene.add(this.vineLine);

    this.track = new Track(theme, this.S);
    this.state = 'menu'; this.paused = false; this.time = 0; this.timeScale = 1;
    this.shake = 0;
    this._tmp = new THREE.Vector3(); this._tmp2 = new THREE.Vector3(); this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._sc = new THREE.Vector3(1, 1, 1);
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.camYaw = 0;
    this.tipsShown = {};

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.newRun(true);
    this._last = performance.now();
    this.renderer.setAnimationLoop((t) => this._frame(t));
  }

  _vignette(canvas) {
    const box = canvas.parentElement; if (!box || box.querySelector('.run-vignette')) return;
    const v = document.createElement('div'); v.className = 'run-vignette';
    v.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:0;background:radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.32) 100%)';
    canvas.insertAdjacentElement('afterend', v);
  }

  setQuality(q) {
    this.quality = q; this.ctx.quality = q;
    this.env.setQuality(q);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.mats.setDetail?.(q !== 'low');
    this.resize();
  }

  resize() {
    const box = this.cv.parentElement || document.body;
    const w = box.clientWidth || window.innerWidth, h = box.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 1.6);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    // En vertical se abre un poco el campo de visión para ver los tres carriles
    this.camera.fov = this.camera.aspect < 1 ? 74 : 62;
    this.camera.updateProjectionMatrix();
    const half = (this.ctx.W / 2 + 0.4);
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
    this.camDist = clamp(half / tanH * 0.5, 4.6, 7.4);
  }

  // ------------------------------------------------------------------ partida
  _clearSegs() {
    for (const s of this.track.segs || []) this._unbuild(s);
  }

  newRun(menu = false) {
    this._clearSegs();
    const startDist = menu ? 0 : (this.debugStartId || 0);
    this.track.reset({ startDist, menu, assist: this.assist && !menu, bestDist: menu ? 0 : this.getBest() });
    for (const s of this.track.segs) this._build(s);
    this.p = {
      seg: this.track.segs[0].i, u: 4, x: 0, lane: 1, prevLane: 1, y: 0, vy: 0, air: false, slideT: 0, fastFall: false,
      stumbleNow: false, inv: 0, swing: null, dead: false, ramp: null, slow: 0,
    };
    this.dist = startDist; this.points = 0; this.runCoins = 0; this.combo = 0; this.bestCombo = 0;
    this.near = 0; this.revived = false; this.runTime = 0; this.timeScale = 1; this.slowmo = 0;
    this.pendingTurn = null; this.chase = menu ? 0 : 0.7; this.chaseT = 0;
    this.powers = {}; this.reason = '';
    this.sector = Math.floor(startDist / this.sectorLen);
    this.recordPassed = false;
    this.dust.clear(); this.spark.clear();
    const info = this.S.sectorInfo(startDist);
    this.env.setPalette(info.def, true);
    this.B.onSector?.(info, true);
    this.audio.setKey(info.def.key ?? 0);
    this.state = menu ? 'menu' : 'playing';
    this.speed = menu ? 9 : this.S.params(this.S.difficulty(startDist), info.tier).speed * (this.assist ? 0.85 : 1);
    this.hero.setSkin(this.getSkin());
    const seg = this.track.segs[0];
    this.camYaw = seg.dir * Math.PI / 2;
    this.heroYaw = this.camYaw;
    this._place();
    this._snapCamera();
    this.emit('score', 0);
    this.emit('progress', startDist % this.sectorLen, this.sectorLen);
    this.emit('powers', []);
    this.emit('tip', null);
  }

  start(assist) {
    this.assist = !!assist;
    this.newRun(false);
    this.state = 'playing';
    this.paused = false;
  }

  summary() {
    return {
      score: Math.floor(this.points), gems: this.runCoins, planets: Math.floor(this.dist - (this.debugStartId || 0)),
      combo: this.bestCombo, sector: this.sector + 1, time: this.runTime, reason: this.reason,
      canRevive: !this.revived && this.points >= 60,
    };
  }

  revive() {
    const p = this.p;
    this.revived = true;
    let seg = this.track.get(p.seg);
    // Si caímos fuera del cruce, saltamos al tramo siguiente
    if (p.u > seg.len) {
      const next = this.track.get(p.seg + 1);
      p.seg = next.i; p.u = 2; seg = next;
      this.camYaw = this.heroYaw = seg.dir * Math.PI / 2;
    }
    for (const g of seg.gaps) if (p.u > g.u0 - 4 && p.u < g.u1 + 1) p.u = g.u1 + 1.5;
    for (const h of seg.holes) if (p.u > h.u0 - 2 && p.u < h.u1) p.u = h.u1 + 1;
    // Despejar obstáculos cercanos
    for (const o of seg.obs) if (o.u > p.u - 2 && o.u < p.u + 28 && !o.hit) this._smash(o, seg, false);
    p.y = 0; p.vy = 0; p.air = false; p.dead = false; p.swing = null; p.slideT = 0; p.ramp = null;
    p.lane = 1; p.x = 0;
    p.inv = 2.6;
    this.chase = 0; this.chaseT = 0;
    this.state = 'playing';
    this.timeScale = 0.4;
    this.audio.revive();
    this.haptics.success();
    this._place();
  }

  // ------------------------------------------------------------------ entrada
  swipe(dir) {
    if (this.state !== 'playing' || this.paused) return;
    const p = this.p;
    const seg = this.track.get(p.seg);
    if (this.tip) this._tipDone(dir);
    if (dir === 'left' || dir === 'right') {
      const t = dir === 'left' ? 'L' : 'R';
      // Cerca del cruce, deslizar hacia el giro lo deja apuntado (y además cambia de carril, por si esquivabas)
      if (seg && seg.turn === t && p.u > seg.len - Math.max(20, this.speed * 1.25)) this.pendingTurn = t;
      const nl = clamp(p.lane + (dir === 'left' ? -1 : 1), 0, LANES - 1);
      if (nl !== p.lane) { p.prevLaneAtSwipe = p.lane; p.prevLane = p.lane; p.lane = nl; this.lastLaneT = this.time; this.audio._tone?.({ freq: 300, type: 'sine', dur: 0.08, vol: 0.05, slideTo: 420, send: 0.05 }); }
      else if (this.pendingTurn !== t) { this.shake = Math.max(this.shake, 0.15); }
    } else if (dir === 'up') {
      if (!p.air && !p.swing) {
        p.vy = JUMP_V; p.air = true; p.slideT = 0; p.fastFall = false; p.flip = 0;
        this.hero.pose.takeoff = 1;
        this.dust.emit(this._world(p.x, 0.05, p.u, seg), { n: 6, color: this.theme.dustColor || '#e8dccb', speed: 1.8, up: 0.3, life: 0.45, size: 0.4, gravity: 0.5, spread: 0.5 });
        this.audio._noiseHit?.({ dur: 0.18, vol: 0.06, freq: 900, slideTo: 2200, type: 'bandpass', send: 0.1 });
        this.emit('stat', 'jumps', 1);
      }
    } else if (dir === 'down') {
      if (p.air && !p.swing) { p.fastFall = true; p.vy = Math.min(p.vy, -6); p.slideQueued = true; }
      else if (!p.swing) {
        if (p.slideT <= 0) this.emit('stat', 'slides', 1);
        p.slideT = SLIDE_T;
        this.audio._noiseHit?.({ dur: 0.3, vol: 0.06, freq: 500, slideTo: 200, type: 'lowpass', send: 0.05 });
      }
    }
  }
  press() {} // compatibilidad con la interfaz de la serie

  // ------------------------------------------------------------------ construcción de tramos
  _build(seg) {
    if (seg.group) return;
    const g = new THREE.Group();
    g.position.copy(seg.o);
    g.rotation.y = seg.dir * Math.PI / 2;
    const B = this.B, rng = rngOf(seg.i * 7919 + 13);
    const ground = B.ground(seg, rng); if (ground) g.add(ground);
    const corner = B.corner(seg, rng);
    if (corner) { corner.position.z -= seg.len + this.ctx.W / 2; g.add(corner); }
    const scen = B.scenery(seg, rng); if (scen) g.add(scen);
    for (const o of seg.obs) {
      const m = B.obstacle(o, seg, rng);
      if (!m) continue;
      m.position.x += o.lane === -1 ? 0 : this.track.laneX(o.lane);
      m.position.z -= o.u;
      o.mesh = m; g.add(m);
      if (o.kind === 'mover') { o.u0 = o.u; o.active = false; }
    }
    for (const gp of seg.gaps) if (gp.vine && B.vine) { const v = B.vine(gp, seg, rng); v.position.z -= gp.u0; g.add(v); gp.mesh = v; }
    for (const pw of seg.powers) {
      const mat = new THREE.MeshStandardMaterial({ color: POWER_COL[pw.kind], emissive: POWER_COL[pw.kind], emissiveIntensity: 1.3, roughness: 0.3 });
      const m = new THREE.Mesh(this.powerGeo, mat);
      m.userData.sharedGeo = true;
      const icon = this._powerIcon(pw.kind); icon.position.z = 0.01; m.add(icon);
      m.position.set(pw.x, pw.y, -pw.u);
      pw.mesh = m; g.add(m);
    }
    if (seg.record != null) {
      const rm = this._recordMarker();
      rm.position.z = -seg.record; g.add(rm); seg.recordMesh = rm;
    }
    this.scene.add(g);
    seg.group = g;
    g.updateMatrixWorld(true);
  }
  _unbuild(seg) {
    if (!seg.group) return;
    this.scene.remove(seg.group);
    disposeTree(seg.group);
    for (const pw of seg.powers) pw.mesh?.material.dispose();
    seg.group = null;
  }
  _powerIcon(kind) {
    const s = textSprite({ magnet: 'U', shield: '◈', x2: 'x2', boost: '»' }[kind], { color: '#ffffff', glow: POWER_COL[kind], size: 56, scale: 0.55 });
    return s;
  }
  _recordMarker() {
    const g = new THREE.Group();
    const W = this.ctx.W;
    const mat = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.85, toneMapped: false });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.25), mat); bar.position.y = 0.04; g.add(bar);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), mat); post.position.set(s * W / 2, 1.6, 0); g.add(post); }
    const label = textSprite(this.theme.recordLabel || 'RÉCORD', { color: '#fff7d6', glow: '#ffb347', size: 64, scale: 0.8 });
    label.position.y = 3.6; g.add(label);
    return g;
  }

  // ------------------------------------------------------------------ bucle
  _frame(now) {
    let dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    if (this.paused) dt = 0;
    this.time += dt;
    // Calidad automática: si el móvil no aguanta ~38 fps jugando, pasa a gráficos ligeros
    if (this.state === 'playing' && dt > 0 && this.quality !== 'low' && !this.autoQDone) {
      this._fpsT = (this._fpsT || 0) + dt; this._fpsN = (this._fpsN || 0) + 1;
      if (this._fpsT > 5) {
        const fps = this._fpsN / this._fpsT;
        this.autoQDone = true;
        if (fps < 38) { this.setQuality('low'); this.emit('lowfps', fps); }
      }
    }
    if (dt > 0) {
      const steps = dt > 0.025 ? 2 : 1;
      for (let i = 0; i < steps; i++) this.update(dt / steps);
    }
    this.renderer.render(this.scene, this.camera);
  }

  update(rawDt) {
    // la música sube de intensidad con la velocidad (en el menú solo suena la base)
    if (this.audio) this.audio.intensity = this.state === 'playing' ? 0.45 + 0.55 * clamp((this.speed - 14) / 14, 0, 1) : 0.15;
    this.timeScale += (1 - this.timeScale) * Math.min(1, rawDt * 2.2);
    let ts = this.timeScale;
    if (this.slowmo > 0) ts = Math.min(ts, 0.25);
    const dt = rawDt * (this.state === 'dying' ? 0.6 : ts);
    const p = this.p;
    this.dust.update(rawDt); this.spark.update(rawDt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 2.5);

    if (this.state === 'dying') {
      this.deathT += rawDt;
      if (this.reason === 'fall') { p.vy -= G * dt; p.y += p.vy * dt; }
      this._chaser(dt);
      this._place(dt);
      this._camera(rawDt);
      this._coins(dt, false);
      if (this.deathT > 1.1) { this.state = 'over'; this.emit('dead', this.summary()); }
      return;
    }
    if (this.state === 'over') { this._camera(rawDt); return; }
    const playing = this.state === 'playing';
    if (playing) this.runTime += dt;
    if (p.inv > 0) p.inv -= dt;

    let seg = this.track.get(p.seg);
    // Velocidad objetivo
    const info = this.S.sectorInfo(this.dist);
    const P = this.S.params(this.S.difficulty(this.dist), info.tier);
    const onIce = seg.zones.some((z) => z.kind === 'ice' && p.u > z.u0 && p.u < z.u1);
    let target = playing ? P.speed * (this.assist && this.dist < 400 ? 0.85 : 1) : 9;
    if (onIce) target *= 1.12;
    if (this.powers.boost) target *= 1.55;
    if (p.slow > 0) { p.slow -= dt; target *= 0.6; }
    this.speed += (target - this.speed) * Math.min(1, dt * (this.powers.boost ? 3 : 0.8));

    // Avance
    const du = this.speed * dt;
    p.u += du; this.dist += du;
    if (playing) this.points += du * this.getMult() * (this.powers.boost ? 1.5 : 1);

    // Carril (sobre hielo el cambio es más lento y "patina")
    const tx = this.track.laneX(p.lane);
    const lk = onIce ? 6 : 19;
    p.x += (tx - p.x) * Math.min(1, dt * lk);
    if (Math.abs(tx - p.x) < 0.01) p.prevLane = p.lane;

    // Vertical
    if (p.swing) {
      const s = p.swing;
      s.t += dt / s.dur;
      p.y = Math.sin(Math.min(1, s.t) * Math.PI) * s.h + 0.4 * (1 - Math.min(1, s.t));
      if (s.t >= 1) { p.swing = null; p.air = true; p.vy = 4; }
    } else if (p.ramp) {
      const r = p.ramp;
      const k = (p.u - (r.u - r.depth / 2)) / r.depth;
      p.y = clamp(k, 0, 1) * r.h;
      if (k >= 1) { p.ramp = null; p.air = true; p.vy = 15; p.flip = 0.0001; this.hero.pose.takeoff = 1; this.emit('stat', 'ramps', 1); this.audio._noiseHit?.({ dur: 0.4, vol: 0.08, freq: 700, slideTo: 2600, type: 'bandpass', send: 0.2 }); }
    } else if (p.air) {
      // Gravedad variable: menos al subir, casi nada en el punto más alto, más al caer
      const gv = p.vy > 0 ? (p.vy < 2.5 ? G_UP * 0.6 : G_UP) : G_DOWN;
      p.vy -= gv * (p.fastFall ? FASTFALL : 1) * dt;
      p.y += p.vy * dt;
      if (p.flip) p.flip = Math.min(1, p.flip + dt * 1.25);
      if (p.y <= 0) {
        if (this._overVoid(seg, p)) { p.y = Math.min(p.y, 0); }
        else {
          const impact = -p.vy;
          p.y = 0; p.vy = 0; p.air = false; p.fastFall = false; p.flip = 0;
          this.hero.pose.land = clamp(impact / 14, 0.35, 1);
          this.camDip = clamp(impact / 14, 0.2, 1) * 0.22;
          this.dust.emit(this._world(p.x, 0.05, p.u, seg), { n: 14, color: this.theme.dustColor || '#e8dccb', speed: 2.2, up: 0.5, life: 0.6, size: 0.45, gravity: 1, spread: 0.6 });
          if (p.slideQueued) { p.slideQueued = false; p.slideT = SLIDE_T; }
          this.haptics.light();
        }
      }
    }
    if (p.slideT > 0) p.slideT -= dt;
    // Suelo bajo los pies: huecos y agujeros
    if (!p.air && !p.swing && !p.ramp && this._overVoid(seg, p)) {
      const vine = seg.gaps.find((g) => g.vine && p.u > g.u0 - 0.6 && p.u < g.u1);
      if (!vine || !this._tryVine(vine, true)) { p.air = true; p.vy = 0; }
    }
    if (p.air && p.y < -0.6 && playing && !p.swing) {
      if (this.powers.boost) { p.y = 0.2; p.vy = 8; }
      else return this._die('fall');
    }
    // Columpio con liana: agarrarse si llegas saltando
    if (p.air && !p.swing) {
      const vine = seg.gaps.find((g) => g.vine && p.u > g.u0 - 1.2 && p.u < g.u0 + 2.5);
      if (vine && p.y > 0.25) this._tryVine(vine, false);
    }

    // Cruces / giros
    if (seg.turn && p.u > seg.len) {
      const W = this.ctx.W;
      const auto = !playing || this.powers.boost || this.autoTurn;
      const want = this.pendingTurn === seg.turn || auto;
      if (want && p.u >= seg.len + W / 2 - this.track.laneW * 0.6) {
        this._turn(seg);
        seg = this.track.get(p.seg);
      } else if (p.u > seg.len + W - 0.6) {
        if (playing) {
          if (this.powers.boost) { this._turn(seg); seg = this.track.get(p.seg); }
          else { p.u = seg.len + W - 0.6; this._die('crash'); return; }
        }
      }
    }

    // Tutorial (primeras partidas): cámara lenta ante cada situación nueva
    if (playing && this.assist) this._tutorial(seg);

    // Obstáculos móviles (ruedan hacia el jugador y se cruzan con él en su punto de encuentro)
    for (const s of this.track.segs) {
      if (!s.group || s.i < p.seg || s.i > p.seg + 1) continue;
      for (const o of s.obs) {
        if (o.kind !== 'mover' || o.hit) continue;
        const ahead = s.i === p.seg ? o.u0 - p.u : o.u0 + (seg.len - p.u) + 10;
        o.u = o.u0 + o.v * clamp(ahead, -20, 70) / Math.max(4, this.speed);
        if (o.mesh) { o.mesh.position.z = -o.u; const rl = o.mesh.userData.roller; if (rl) rl.rotation.x = o.u * 0.9; }
      }
    }
    // Colisiones
    if (playing) this._collide(seg);
    this._powersUpdate(dt);
    this._coins(dt, playing);
    this._chaser(dt);

    // Tramos: construir por delante, liberar los de atrás
    this.track.ensure(p.seg);
    for (const s of this.track.segs) if (!s.group && s.i <= p.seg + 3) this._build(s);
    this.track.drop(p.seg - 1, (s) => this._unbuild(s));

    // Récord personal
    if (playing && !this.recordPassed && seg.record != null && p.u > seg.record) {
      this.recordPassed = true; this.emit('record'); this.audio.record(); this.haptics.success();
      this.spark.emit(this._world(0, 1.5, p.u, seg), { n: 40, color: '#ffe9a8', speed: 6, life: 1.1, size: 0.3, gravity: 2 });
    }

    // Sector
    const si = Math.floor(this.dist / this.sectorLen);
    if (si !== this.sector && playing) {
      this.sector = si;
      const inf = this.S.sectorInfo(this.dist);
      this.env.setPalette(inf.def);
      this.B.onSector?.(inf, false);
      this.audio.setKey(inf.def.key ?? 0);
      this.audio.sector();
      this.emit('sector', inf);
      this.emit('stat', 'sector', si + 1);
    }
    if (playing) {
      this._uiT = (this._uiT || 0) + rawDt;
      if (this._uiT > 0.1) {
        this._uiT = 0;
        this.emit('score', Math.floor(this.points));
        this.emit('progress', this.dist % this.sectorLen, this.sectorLen);
        this.emit('powers', Object.entries(this.powers).map(([k, v]) => ({ kind: k, frac: v.t / v.dur })));
      }
    }
    this.B.update?.(dt, this.time, this);
    this._place(dt);
    this._camera(rawDt);
  }

  _overVoid(seg, p) {
    for (const g of seg.gaps) if (p.u > g.u0 + 0.3 && p.u < g.u1 - 0.3) return true;
    for (const h of seg.holes) if (p.u > h.u0 + 0.2 && p.u < h.u1 - 0.2 && Math.abs(p.x - this.track.laneX(h.lane)) < this.track.laneW * 0.42) return true;
    if (p.u > seg.len + this.ctx.W - 0.3) return true;
    return false;
  }

  _tryVine(g, ground) {
    const p = this.p;
    if (ground && !(this.powers.boost)) return false;
    const len = g.u1 - g.u0 + 3;
    p.swing = { t: 0, dur: len / Math.max(8, this.speed), h: 3.2, g };
    p.air = true; p.vy = 0; p.fastFall = false;
    this.emit('stat', 'vines', 1);
    this.audio._noiseHit?.({ dur: 0.5, vol: 0.07, freq: 600, slideTo: 1800, type: 'bandpass', send: 0.3 });
    this.haptics.light();
    return true;
  }

  _turn(seg) {
    const p = this.p;
    const next = this.track.get(seg.i + 1);
    const P = this._world(p.x, 0, p.u, seg);
    const d = P.sub(next.o);
    const u = d.dot(next.f), x = d.dot(next.r);
    p.seg = next.i; p.u = u; p.x = x;
    p.lane = clamp(Math.round(x / this.track.laneW) + 1, 0, LANES - 1); p.prevLane = p.lane;
    this.pendingTurn = null;
    if (this.state === 'playing') {
      this.emit('stat', 'turns', 1);
      this.points += 2 * this.getMult();
      this.audio._tone?.({ freq: 520, type: 'triangle', dur: 0.12, vol: 0.06, slideTo: 780, send: 0.2 });
      this.haptics.light();
    }
  }

  _hitLanes(o) {
    if (o.lane === -1) return true;
    return Math.abs(this.p.x - this.track.laneX(o.lane)) < this.track.laneW * 0.5 + 0.05;
  }

  _collide(seg) {
    const p = this.p;
    const bodyTop = p.y + (p.slideT > 0 && !p.air ? SLIDE_H : STAND_H);
    for (const o of seg.obs) {
      if (o.hit) continue;
      const half = (o.depth || 1) / 2;
      const du = p.u - o.u;
      if (du > half + 0.4) {
        if (!o.passed) { o.passed = true; this._passed(o); }
        continue;
      }
      if (du < -half - 0.35) continue;
      if (!this._hitLanes(o)) continue;
      let hit = false;
      switch (o.kind) {
        case 'block': case 'mover': hit = p.y < o.h - 0.15; break;
        case 'low': hit = p.y < o.h - 0.12; break;
        case 'high': hit = bodyTop > o.bottom + 0.05 && p.y < o.h; break;
        case 'ramp':
          if (!p.air && !p.ramp && du < -half + 1.2) { p.ramp = o; o.used = true; }
          break;
        case 'sand':
          if (!p.air && !o.sunk) { o.sunk = true; this._stumble(o, true); }
          break;
      }
      if (!hit) continue;
      if (this.powers.boost || p.inv > 0) { this._smash(o, seg, true); continue; }
      if (this.powers.shield) { this._smash(o, seg, true); this._endPower('shield'); this.audio._noiseHit?.({ dur: 0.4, vol: 0.12, freq: 1500, slideTo: 300, send: 0.3 }); p.inv = 0.6; continue; }
      // ¿Rozón lateral? (entrando en el carril del obstáculo) → tropiezo, no muerte
      const moving = Math.abs(p.x - this.track.laneX(p.lane)) > 0.35 && p.lane !== p.prevLane;
      if (moving && o.lane === p.lane && o.lane !== -1) {
        p.lane = p.prevLane;
        o.hit = false;
        this._stumble(o, false);
        return;
      }
      o.hit = true;
      this._die('crash');
      return;
    }
  }

  _passed(o) {
    if (this.state !== 'playing') return;
    const p = this.p;
    const relevant = o.kind === 'low' || o.kind === 'high' || o.kind === 'block' || o.kind === 'mover';
    if (!relevant) return;
    this.combo++;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    if (this.combo % 5 === 0) {
      this.emit('combo', this.combo);
      this.points += this.combo * 0.4 * this.getMult();
    }
    // Esquiva "por los pelos": cambiaste de carril justo antes de un bloqueo
    if ((o.kind === 'block' || o.kind === 'mover') && o.lane >= 0 && this.lastLaneT && this.time - this.lastLaneT < 0.2 && o.lane === p.prevLaneAtSwipe) {
      this.near++; this.emit('stat', 'near', 1); this.emit('fx', 'near');
      this.audio.near(); this.points += 5 * this.getMult();
    }
    if (o.kind === 'low' && p.air) this.emit('stat', 'jumpover', 1);
    if (o.kind === 'high' && p.slideT > 0) this.emit('stat', 'slideunder', 1);
  }

  _stumble(o, sand) {
    const p = this.p;
    if (p.inv > 0 || this.powers.boost) return;
    if (this.chase > 0.3) { this.reason = 'caught'; this._die('caught'); return; }
    this.chase = 1; this.chaseT = 6.5;
    p.slow = sand ? 0.9 : 0.5;
    p.inv = 0.5;
    this.combo = 0; this.emit('combo', 0);
    this.hero.pose.stumble = 1;
    this.shake = 0.5;
    this.haptics.medium();
    this.audio._noiseHit?.({ dur: 0.3, vol: 0.14, freq: 300, slideTo: 90, type: 'lowpass', send: 0.1 });
    this.emit('fx', 'stumble');
  }

  _smash(o, seg, fx) {
    o.hit = true;
    if (o.mesh) o.mesh.visible = false;
    if (fx) {
      const at = this._world(o.lane === -1 ? this.p.x : this.track.laneX(o.lane), 1, o.u, seg);
      this.dust.emit(at, { n: 22, color: this.theme.debrisColor || '#bba58a', speed: 6, life: 0.9, size: 0.4, gravity: 9, spread: 1 });
      this.shake = 0.35; this.haptics.medium();
      this.points += 3 * this.getMult();
      this.audio._noiseHit?.({ dur: 0.35, vol: 0.12, freq: 600, slideTo: 120, type: 'lowpass', send: 0.2 });
    }
  }

  _die(reason) {
    if (this.state !== 'playing') return;
    this.reason = reason;
    this.state = 'dying'; this.deathT = 0;
    this.p.dead = reason !== 'fall';
    if (reason === 'caught') this.chase = 1.4;
    this.shake = 0.9;
    this.audio.die(); this.haptics.heavy();
    this.emit('dying');
    this.emit('tip', null);
  }

  // ------------------------------------------------------------------ potenciadores
  _activate(kind) {
    const up = this.getUpgrades()[kind] | 0;
    const dur = POWER_BASE[kind] + POWER_STEP[kind] * up;
    this.powers[kind] = { t: dur, dur };
    this.emit('stat', 'powers', 1);
    this.emit('power', kind);
    this.audio.coin();
    this.haptics.success();
  }
  _endPower(k) { delete this.powers[k]; }
  _powersUpdate(dt) {
    for (const [k, v] of Object.entries(this.powers)) {
      v.t -= dt;
      if (v.t <= 0) { delete this.powers[k]; if (k === 'boost') this.p.inv = Math.max(this.p.inv, 1.2); }
    }
    const p = this.p;
    for (const s of this.track.segs) {
      if (s.i < p.seg || s.i > p.seg + 1) continue;
      for (const pw of s.powers) {
        if (pw.taken || !pw.mesh) continue;
        pw.mesh.rotation.y += dt * 2; pw.mesh.position.y = pw.y + Math.sin(this.time * 3 + pw.u) * 0.12;
        if (s.i === p.seg && Math.abs(pw.u - p.u) < 1.1 && Math.abs(pw.x - p.x) < 1.1 && Math.abs(pw.y - (p.y + 0.9)) < 1.4 && this.state === 'playing') {
          pw.taken = true; pw.mesh.visible = false;
          this.spark.emit(this._world(pw.x, pw.y, pw.u, s), { n: 26, color: POWER_COL[pw.kind], speed: 5, life: 0.8, size: 0.32, gravity: 0 });
          this._activate(pw.kind);
        }
      }
    }
    this.shieldMesh.visible = !!this.powers.shield || (p.inv > 0 && this.state === 'playing' && this.revived && p.inv > 0.6);
  }

  // ------------------------------------------------------------------ monedas
  _coins(dt, playing) {
    const p = this.p, M = this.coinMesh;
    let n = 0;
    const magnet = this.powers.magnet ? 9 : 0;
    const heroW = this._world(p.x, p.y + 0.9, p.u, this.track.get(p.seg));
    const spin = this.time * 3;
    for (const s of this.track.segs) {
      if (!s.group || s.i < p.seg - 1 || s.i > p.seg + 3) continue;
      for (const c of s.coins) {
        if (c.taken) continue;
        if (c.mag) {
          // Volando hacia el jugador (imán)
          c.wp.lerp(heroW, Math.min(1, dt * 12));
          if (c.wp.distanceToSquared(heroW) < 0.5) { this._collect(c); continue; }
          this._m4.compose(c.wp, this._q.setFromAxisAngle(this._tmp2.set(0, 1, 0), spin), this._sc.setScalar(0.8));
          if (n < this.coinCap) M.setMatrixAt(n++, this._m4);
          continue;
        }
        if (playing && s.i === p.seg) {
          const du = c.u - p.u;
          if (du < -2) { if (!c.missed) c.missed = true; }
          else if (Math.abs(du) < 0.85 && Math.abs(c.x - p.x) < 0.95 && Math.abs(c.y - (p.y + (p.slideT > 0 ? 0.45 : 0.9))) < 1.0) { this._collect(c); continue; }
          else if (magnet && du > -1 && du < magnet) { c.mag = true; c.wp = this._world(c.x, c.y, c.u, s); continue; }
        }
        if (s.i === p.seg && c.u < p.u - 6) continue;
        this._tmp.set(c.x, c.y + Math.sin(spin + c.u) * 0.08, -c.u).applyMatrix4(s.group.matrixWorld);
        this._q.setFromAxisAngle(this._tmp2.set(0, 1, 0), spin + c.u * 0.3);
        this._m4.compose(this._tmp, this._q, this._sc.setScalar(1));
        if (n < this.coinCap) M.setMatrixAt(n++, this._m4);
      }
    }
    M.count = n;
    M.instanceMatrix.needsUpdate = true;
  }
  _collect(c) {
    c.taken = true;
    const v = this.powers.x2 ? 2 : 1;
    this.runCoins += v;
    this.points += 1 * this.getMult();
    this.emit('gems', this.runCoins);
    this.emit('stat', 'coins', v);
    const at = c.wp || this._world(c.x, c.y, c.u, this.track.get(this.p.seg));
    this.spark.emit(at, { n: 5, color: this.theme.coinSpark || '#ffe08a', speed: 2.5, life: 0.4, size: 0.18, gravity: 0 });
    this._coinStep = ((this._coinStep || 0) + 1) % 8;
    this.audio._tone?.({ freq: 1320 + this._coinStep * 60, type: 'sine', dur: 0.09, vol: 0.05, send: 0.15 });
  }

  // ------------------------------------------------------------------ perseguidor
  _chaser(dt) {
    if (this.chaseT > 0) this.chaseT -= dt; else this.chase = Math.max(0, this.chase - dt * 0.35);
    if (!this.chaser) return;
    const p = this.p, seg = this.track.get(p.seg);
    const back = this.state === 'dying' && this.reason === 'caught' ? 1.5 : 3 + (1 - Math.min(1, this.chase)) * 14;
    const pos = this._world(p.x * 0.4, 0, p.u - back, seg);
    this.chaser.update(dt, this.time, { pos, yaw: this.heroYaw, amount: Math.min(1, this.chase), state: this.state });
  }

  // ------------------------------------------------------------------ tutorial
  _tutorial(seg) {
    if (this.tip) return;
    const p = this.p;
    const look = this.speed * 0.9;
    const show = (k, shown = k) => { if (this.tipsShown[k]) return; this.tipsShown[k] = true; this.tip = k; this.slowmo = 1; this.emit('tip', shown); };
    if (seg.turn && p.u > seg.len - 12 && !this.tipsShown.turn && this.pendingTurn !== seg.turn) return show('turn', seg.turn === 'L' ? 'turnL' : 'turnR');
    for (const o of seg.obs) {
      const du = o.u - p.u;
      if (du < 0 || du > look) continue;
      if (o.kind === 'low' && o.lane === -1) return show('jump');
      if (o.kind === 'high' && o.lane === -1) return show('slide');
      if ((o.kind === 'block' || o.kind === 'mover') && o.lane === p.lane) {
        // Lado libre para esquivar (el carril de al lado sin bloqueo en esa fila)
        const blocked = (l) => seg.obs.some((q) => (q.kind === 'block' || q.kind === 'mover') && Math.abs(q.u - o.u) < 3 && (q.lane === l || q.lane === -1));
        const cand = [p.lane - 1, p.lane + 1].filter((l) => l >= 0 && l < LANES && !blocked(l));
        const side = cand.length ? (cand[0] < p.lane ? 'L' : 'R') : (p.lane === 0 ? 'R' : 'L');
        this.tipLaneSide = side;
        return show('lane', 'lane' + side);
      }
    }
    for (const g of seg.gaps) { const du = g.u0 - p.u; if (du > 0 && du < look) return show(g.vine ? 'vine' : 'jump'); }
  }
  _tipDone(dir) {
    const ok = { jump: 'up', vine: 'up', slide: 'down', lane: this.tipLaneSide === 'L' ? 'left' : 'right', turn: this.track.get(this.p.seg).turn === 'L' ? 'left' : 'right' }[this.tip];
    if (ok !== dir) return;
    this.tip = null; this.slowmo = 0; this.emit('tip', null);
  }

  // ------------------------------------------------------------------ colocación y cámara
  _world(x, y, u, seg) {
    return new THREE.Vector3().copy(seg.o).addScaledVector(seg.f, u).addScaledVector(seg.r, x).setY(seg.o.y + y);
  }

  _place(dt = 0) {
    const p = this.p, seg = this.track.get(p.seg);
    const pos = this._world(p.x, p.y, p.u, seg);
    this.heroPos = pos;
    const target = seg.dir * Math.PI / 2;
    this.heroYaw += angDiff(this.heroYaw, target) * Math.min(1, dt * 14);
    const lean = (this.track.laneX(p.lane) - p.x) * -0.08;
    this.hero.root.position.copy(pos);
    // Orden YXZ: primero el rumbo, luego la inclinación lateral (sin bloqueo de ejes al mirar al este/oeste)
    this.hero.root.rotation.order = 'YXZ';
    this.hero.root.rotation.set(0, this.heroYaw, lean);
    this.hero.update(dt, {
      speed: this.speed, vy: p.vy, flip: p.flip ? Math.min(1, p.flip) : 0, air: p.air && !p.ramp, slide: p.slideT > 0 && !p.air, swing: !!p.swing,
      dead: p.dead && this.state !== 'playing', idle: false,
    });
    this.shieldMesh.position.copy(pos).y += 0.9;
    // Sombra: en el suelo, más pequeña y suave cuanto más alto
    const overVoid = this._overVoid(seg, p);
    this.blob.visible = !overVoid && this.state !== 'over' && p.y > -0.3;
    if (this.blob.visible) {
      const hgt = Math.max(0, p.y);
      this.blob.position.copy(pos); this.blob.position.y = seg.o.y + 0.07;
      this.blob.scale.setScalar(1 - Math.min(0.55, hgt * 0.16) + (p.slideT > 0 ? 0.25 : 0));
      this.blob.material.opacity = 0.5 * (1 - Math.min(0.7, hgt * 0.22));
    }
    this.shieldMesh.scale.setScalar(1 + Math.sin(this.time * 6) * 0.03);
    if (p.swing) {
      const g = p.swing.g;
      const anchor = this._world(0, 7.5, (g.u0 + g.u1) / 2, seg);
      const hand = pos.clone(); hand.y += 1.9;
      const arr = this.vineLine.geometry.attributes.position;
      arr.setXYZ(0, anchor.x, anchor.y, anchor.z); arr.setXYZ(1, hand.x, hand.y, hand.z); arr.needsUpdate = true;
      this.vineLine.visible = true;
    } else this.vineLine.visible = false;
    // Polvo al correr / estela del turbo
    if (dt > 0 && !p.air && this.state === 'playing' && Math.random() < dt * 14) {
      this.dust.emit(this._world(p.x, 0.05, p.u + 0.3, seg), { n: 1, color: this.theme.dustColor || '#e8dccb', speed: 0.8, up: 0.4, life: 0.5, size: 0.35, gravity: 0.3, spread: 0.3 });
    }
    if (dt > 0 && this.powers.boost) {
      this.spark.emit(this._world(p.x + (Math.random() - 0.5), 0.3 + Math.random() * 1.5, p.u + 0.6, seg), { n: 2, color: POWER_COL.boost, speed: 1, life: 0.35, size: 0.22, gravity: 0, vel: [0, 0, 0] });
    }
  }

  _snapCamera() { this._camera(1, true); }

  _camera(dt, snap = false) {
    const p = this.p, seg = this.track.get(p.seg);
    const targetYaw = seg.dir * Math.PI / 2;
    const yawErr = angDiff(this.camYaw, targetYaw);
    this.camYaw += yawErr * (snap ? 1 : Math.min(1, dt * 7));
    const f = this._tmp.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const hp = this.heroPos;
    let pos, look;
    if (this.state === 'menu') {
      // Plano cinematográfico: delante y a un lado, mirando al personaje
      const r = this._tmp2.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const a = Math.sin(this.time * 0.15) * 0.6;
      pos = hp.clone().addScaledVector(f, 7.2 + Math.cos(this.time * 0.2) * 0.8).addScaledVector(r, 2.6 + a * 2).setY(hp.y + 2.1);
      look = hp.clone().setY(hp.y + 0.35).addScaledVector(f, -1.5);
    } else {
      const boostK = this.powers.boost ? 1.2 : 1;
      const yFollow = clamp(p.y, -1, 5) * 0.22;
      this.camDip = Math.max(0, (this.camDip || 0) - dt * 1.6);
      pos = hp.clone().addScaledVector(f, -this.camDist * boostK).setY(seg.o.y + 4.3 + yFollow + this.camDist * 0.1 - this.camDip + Math.min(1, Math.abs(yawErr)) * 1.6);
      look = hp.clone().addScaledVector(f, 9).setY(seg.o.y + 0.55 + yFollow * 0.6);
      if (this.state !== 'playing' && this.reason === 'fall') look.y = Math.max(hp.y + 0.5, seg.o.y - 2.5);
    }
    const k = snap ? 1 : Math.min(1, dt * (this.state === 'menu' ? 2 : 9));
    this.camPos.lerp(pos, k); this.camLook.lerp(look, snap ? 1 : Math.min(1, dt * 12));
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      const s = this.shake * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLook);
    const fovT = (this.camera.aspect < 1 ? 74 : 62) + clamp((this.speed - 13) * 0.5, 0, 9) + (this.powers.boost ? 8 : 0);
    if (Math.abs(this.camera.fov - fovT) > 0.05) { this.camera.fov += (fovT - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix(); }
    this.env.update(dt, this.time, this.camera, hp);
    this.lines.update(dt, this.state === 'playing' ? clamp((this.speed - 15) / 12, 0, 1) * 0.55 + (this.powers.boost ? 0.45 : 0) : 0, this.speed);
    if (this.backdrop) this.backdrop.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.floor.position.set(this.camera.position.x, seg.o.y + (this.theme.floorY ?? -14), this.camera.position.z);
  }
}
