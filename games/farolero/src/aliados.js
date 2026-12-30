// Vecinos que bajan contigo: van a tu lado, pelean con lo suyo, se llevan parte de los golpes y, si caen, se les puede levantar.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Rig, sample, mixPose } from './rig.js';
import { V3, clamp, damp, angDiff, turn } from './util.js';
import { groundH, collide } from './stage.js';
import { ATK } from './boss.js';
import { HATS } from './foes.js';
import { Anda } from './anda.js';
import { WEAP, POSE, dress, halo } from './mobs.js';

// fin: encargo que hay que cumplir para que se ofrezca · pw: parte de tu fuerza · at como en las sombras
export const GENTE = {
  espigadora: { n: 'La Espigadora', fin: 'espigadora', w: 'guadana', hat: 'paja', S: .98, hp: 230, v: 3.9, pw: .95, r: 2.3, col: [1.05, .95, .7], at: [['sweep', 1.55, 3], ['back', 1.55, 2]], d: 'Siega en redondo y no se cansa. Le da a varios a la vez.', how: 'Ayúdala con «Lo que queda en el rastrojo».', wide: 1 },
  alguacil: { n: 'El Alguacil', fin: 'alguacil', w: 'chuzo', hat: 'gorra', S: 1.03, hp: 300, v: 3.5, pw: .88, r: 3.2, col: [.62, .75, 1.15], at: [['thrust', 1.55, 4], ['sweep', 1.4, 1]], d: 'Pega de lejos con el chuzo y llama la atención: muchos irán a por él.', how: 'Cumple «Se busca».', gr: .3 },
  herrera: { n: 'La Herrera', fin: 'herrera', w: 'martillo', hat: 'panuelo', S: 1.05, hp: 380, v: 3.1, pw: 1.15, r: 2.4, col: [1.15, .62, .4], at: [['slam', 1.35, 3], ['sweep', 1.3, 1]], d: 'Lenta y con la mano muy dura. Es quien más aguanta.', how: 'Enciéndele el fuego en «La fragua fría».', po: 1.1 },
  aprendiz: { n: 'El otro aprendiz', fin: 'aprendiz2', w: 'pertiga', hat: null, S: .97, hp: 240, v: 4.3, pw: 1, r: 2.7, col: [1, .85, .5], at: [['sweep', 1.75, 2], ['thrust', 1.75, 2], ['back', 1.75, 1]], d: 'Rápido, y te cura un poco cuando prende la pértiga.', how: 'Termina «La ronda de los dos».', cura: 1 },
  cohetera: { n: 'La Cohetera', fin: 'cohetera', w: 'cohetera', hat: 'panuelo', S: .97, hp: 190, v: 3.7, pw: 1.1, r: 9, col: [1.1, .6, .85], at: [['slam', 1.35, 1]], d: 'Tira cohetes desde atrás. Se acerca poco y cae pronto.', how: 'Ayúdala con «La última traca».', far: 1 },
};
const CO = { ...ATK.slam, on: [], ev: [[ATK.slam.on[0][0], 'x']], push: null }, UP = V3(0, 1, 0), KNEEL = { g: [.3, -.3, .3], d: [.15, .2, .95], tw: .1, p: 1.05, lh: 0 }; void UP;

export class Vecino {
  constructor(W, models, Q) {
    this.W = W; this.Q = Q; this.models = models; W.ally = this; this.id = null; this.pos = V3(); this.vel = V3(); this.a = V3(); this.b = V3(); this.up = false; this.on = false; this.hp = 0; this.max = 1; this.st = 100; this.face = 0; this.state = 'off'; this.t = 0; this.R = Math.random; this.wps = {}; this.hts = {}; this.pt = 0;
    this.el = document.createElement('div'); this.el.id = 'ali'; this.el.hidden = true; this.el.innerHTML = '<span></span><div class="bar"><b></b></div>'; document.querySelector('#me').append(this.el);
    W.prey = () => (this.up && this.tg ? this : W.player); // a quién mira el guardián
  }
  get cap() { return [this.a.copy(this.pos).setY(this.pos.y + .35), this.b.copy(this.pos).setY(this.pos.y + 1.6)]; }
  lista() { const s = this.W.saga.s; return Object.keys(GENTE).filter((k) => s.fin[GENTE[k].fin]); }
  sale() { const s = this.W.saga.s; if (s.ali && !s.fin[GENTE[s.ali]?.fin]) s.ali = null; return s.ali; }
  build() { const m = this.models.kn; this.rig = new Rig({ scene: clone(m.scene), animations: m.animations }, 1); this.an2 = new Anda(this.rig); this.root = this.rig.root; this.W.scene.add(this.root); const h = this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: 0xffd9a0, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); h.scale.setScalar(2.6); this.W.scene.add(h); }
  llega(id) { // ponerse al lado, con su ropa y su herramienta
    const G = this.G = GENTE[id], W = this.W; if (!this.rig) this.build(); this.id = id; const S = this.S = G.S; this.rig.scale = S; this.rig.model.scale.setScalar(S); dress(this.rig, 'v:' + id, { rig: 'kn', tint: G.col, cold: G.col.map((v) => v * .9) }); for (const k in this.hts) this.hts[k].visible = k === G.hat;
    if (G.hat && !this.hts[G.hat]) { const q = this.hts[G.hat] = HATS[G.hat](), H = this.rig.bones.Head; this.rig.animate(0); this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.updateMatrixWorld(true); q.position.setFromMatrixPosition(H.matrixWorld).add(V3(0, .15 * S, .018 * S)); q.scale.setScalar(S * 1.08); W.scene.add(q); q.updateMatrixWorld(true); H.attach(q); }
    for (const k in this.wps) this.wps[k].visible = false; if (!this.wps[G.w]) { const q = this.wps[G.w] = WEAP[G.w][0](); q.traverse((n) => { if (n.isMesh) n.castShadow = true; }); W.scene.add(q); } this.arm = this.wps[G.w]; this.arm.visible = true; this.halo.material.color.setRGB(...G.col.map((v) => Math.min(1, v)));
    this.max = Math.round(G.hp * (1 + .05 * (W.saga.level - 1)) * (1 + .03 * W.lights)); this.hp = this.max; this.on = true; this.up = true; this.cp = { ...POSE.REST }; this.junto(true); this.set('move'); this.cool = 1; this.el.hidden = false; this.el.firstChild.textContent = G.n; this.rig.play('idle', .01, .7, true);
  }
  vete(quiet) { if (!this.on) return; if (!quiet) this.W.fx.puff(this.pos, .7); this.on = this.up = false; this.id = null; if (this.root) { this.root.visible = this.arm.visible = this.halo.visible = false; } this.el.hidden = true; }
  set(s) { this.state = s; this.t = 0; }
  junto(quiet) { const P = this.W.player, a = P.face + Math.PI + (this.R() < .5 ? .8 : -.8), [x, z] = this.W.free(P.pos.x + Math.sin(a) * 2, P.pos.z + Math.cos(a) * 2, 6, .4); if (!quiet) this.W.fx.puff(this.pos, .5); this.pos.set(x, groundH(x, z), z); this.face = P.face; this.lost = 0; this.W.fx.puff(this.pos, .5); }
  // esquiva a veces; lo que reciben les duele la mitad que a ti
  hurt(dmg, from, knock = 1) {
    if (!this.up || this.inv > 0 || this.W.over || this.W.safe) return false; if (this.state !== 'attack' && this.R() < .3) { this.inv = .5; const d = V3().subVectors(this.pos, from).setY(0).normalize(); this.vel.set(d.x + d.z * .9, 0, d.z - d.x * .9).multiplyScalar(6); this.rig.play('roll', .05, 2.1, true); this.set('roll'); return false; }
    this.inv = .5; this.last = 2.5; this.vel.subVectors(this.pos, from).setY(0).normalize().multiplyScalar(5 * knock); this.hp -= dmg * .5 * (this.W.dif?.h ?? 1); this.W.fx.sparks(this.pos.clone().setY(this.pos.y + 1.1), 14, [1, .85, .6]); this.W.audio.desde(this.pos).hitMetal(false); if (this.hp > 0) { if (this.state !== 'attack') { this.set('hurt'); this.rig.play('hit', .05, .9, true); } return true; }
    this.hp = 0; this.up = false; this.tg = false; this.set('caido'); this.dur = this.W.fight ? 24 : 12; this.W.toast(`${this.G.n} ha caído`, 'Acércate y ayuda a levantar'); this.rig.play('idle', .2, .35); return true;
  }
  parried() {} daze() {}
  alza(k) { this.hp = this.max * k; this.up = true; this.inv = 1.2; this.set('move'); this.W.audio.pick(); this.W.fx.sparks(this.pos.clone().setY(this.pos.y + 1), 30, [1, .85, .5]); }
  ask() { const p = this.W.player.pos; return this.on && this.state === 'caido' && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 2.3 ? { t: `Levantar a ${this.G.n.replace(/^El /, 'el ').replace(/^La /, 'la ')}`, f: () => this.alza(.55) } : null; }
  foe() { // lo que tengas fijado; si no, lo más cercano que ya os haya visto
    const W = this.W, P = W.player; if (W.fight) return W.boss.hp > 0 && !W.boss.gone ? W.boss : null; if (P.lock && W.tgt?.hp > 0 && !W.tgt.boss && Math.hypot(W.tgt.pos.x - P.pos.x, W.tgt.pos.z - P.pos.z) < 14) return W.tgt; let b = null, m = 15; for (const q of W.mobs.live) if (q.hp > 0 && q.aware) { const d = Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z); if (d < m && Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) < 18) { m = d; b = q; } } return b;
  }
  golpe(q) { const W = this.W, f = W.fx, a = f.stop, b = f.shake, n = (this.A === CO ? 30 : this.A.dmg) * this.G.pw * W.player.power() * .95, dir = V3(q.pos.x - this.pos.x, 0, q.pos.z - this.pos.z).normalize(); q.damage(n, V3(q.pos.x - dir.x * .3, q.pos.y + 1.1, q.pos.z - dir.z * .3), dir, false, (this.G.po || .55) * (q.boss ? .5 : 1), this); f.stop = a; f.shake = b; }
  tira() { const W = this.W, q = this.q; if (!q || q.hp <= 0) return; const s = V3(this.pos.x + Math.sin(this.face) * .6, this.pos.y + 1.6, this.pos.z + Math.cos(this.face) * .6), d = Math.hypot(q.pos.x - s.x, q.pos.z - s.z), T = Math.max(.25, d / 14); W.fx.shot(s, V3((q.pos.x - s.x) / T, (q.pos.y + 1.1 - s.y) / T + 4.5 * T, (q.pos.z - s.z) / T), { kind: 'cohete', g: 9, dmg: 30 * this.G.pw * W.player.power(), mine: true, po: q.boss ? .25 : .7 }); W.audio.noise(.25, 1800, 700, .16, 'bandpass', 1.2); }
  walk(x, z, v, dt, look) { const a = Math.atan2(x - this.pos.x, z - this.pos.z), b = this.stuck > .4 ? a + this.sd * 1.1 : a, ox = this.pos.x, oz = this.pos.z; this.face = turn(this.face, look ?? a, 8 * dt); this.pos.x += Math.sin(b) * v * dt; this.pos.z += Math.cos(b) * v * dt; this.step = v; this.want = [ox, oz, v * dt]; }
  update(dt) {
    const W = this.W, P = W.player, id = this.sale(), hide = !W.playing && W.mode === 'cine' || !!W.mundo?.ride; if (id !== this.id) { this.vete(); if (id && !W.fade && P.state !== 'dead') this.llega(id); } if (!this.on) return; this.root.visible = this.arm.visible = this.halo.visible = !hide; if (hide) return;
    const G = this.G, R = this.rig; this.t += dt; this.inv = (this.inv || 0) - dt; this.st = 100; this.last = (this.last || 0) - dt; this.step = 0; this.want = null; this.sd ||= 1; let want = POSE.REST, kk = 8; const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dp = Math.hypot(dx, dz), fst = W.fight && !this.wf; this.wf = W.fight; if (dp > (W.fight ? 26 : 20) || fst || Math.abs(P.pos.y - this.pos.y) > 6) this.junto();
    // reparto de miradas: se turna con el jugador
    if ((this.pt -= dt) < 0) { this.pt = 3 + this.R() * 4; this.tg = this.up && this.R() < .34 + (G.gr || 0) * .6; }
    if (this.state === 'caido') { want = KNEEL; if (this.t > this.dur) this.alza(.4); }
    else if (this.state === 'hurt') { want = POSE.STUN; if (this.t > .45) this.set('move'); } else if (this.state === 'roll') { want = null; if (this.t > .55) this.set('move'); }
    else if (this.state === 'attack') {
      const A = this.A, u = this.t * this.k, q = this.q; want = sample(A.keys, u); kk = 30; const to = q ? Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z) : this.face, d = q ? Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z) - (q.rad || .4) : 9; if (u < (A.turn || .8)) this.face = turn(this.face, to, 7 * dt); const pu = A.push; if (pu && u > pu[0] && u < pu[1] && d > .8) { const v = pu[2] * this.k * .9; this.pos.x += Math.sin(this.face) * v * dt; this.pos.z += Math.cos(this.face) * v * dt; }
      if (A.ev && A === CO && !this.evd && u > A.ev[0][0]) { this.evd = true; this.tira(); } if (!this.sw && A.on[0] && u > A.on[0][0] - .12) { this.sw = true; W.audio.desde(this.pos).swing(!!G.po); }
      if (A.on.some(([a, b]) => u > a && u < b)) for (const e of W.targets(this.pos, G.r + .5)) { if (this.hit.has(e) || (this.hit.size && !G.wide) || (e.boss && !W.fight) || (!e.boss && !e.aware)) continue; if (Math.abs(angDiff(this.face, Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z))) > (G.wide ? 1.4 : .9)) continue; this.hit.add(e); this.golpe(e); if (G.po && !e.boss) W.fx.impact(e.pos, .4); }
      if (u > A.dur) { this.set('move'); this.cool = .3 + this.R() * .8 + (W.fight ? .7 : 0); }
    } else {
      this.cool = (this.cool || 0) - dt; const q = this.q = P.state === 'dead' || W.safe || P.state === 'rest' ? null : this.foe(); if (q) {
        const d = Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z) - (q.rad || .4), to = Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z), r = G.r * .82, risk = W.fight && q.state === 'attack' && d < 5 && this.cool > 0; if ((this.sw2 = (this.sw2 || 0) - dt) < 0) { this.sw2 = 1.5 + this.R() * 2; if (this.R() < .5) this.sd *= -1; }
        if (d > r + (G.far ? 4 : 0) && !risk) { this.walk(q.pos.x, q.pos.z, G.v * (d > 7 ? 1.3 : 1), dt); want = POSE.WALK; } else { const back = risk ? 1 : G.far && d < 6 ? 1 : 0, a = to + (back ? Math.PI + this.sd * .4 : this.sd * 1.57); this.walk(this.pos.x + Math.sin(a), this.pos.z + Math.cos(a), back ? 2.9 : 1, dt, to); }
        if (this.cool < 0 && d < r + .4 + (G.far ? 5 : 0) && Math.abs(angDiff(this.face, to)) < .7) { const L = G.at; let n = this.R() * L.reduce((s, c) => s + c[2], 0), c = L[0]; for (const e of L) if ((n -= e[2]) < 0) { c = e; break; } this.A = G.far ? CO : ATK[c[0]]; this.an = c[0]; this.k = c[1]; this.hit = new Set(); this.sw = this.evd = false; this.set('attack'); }
      } else { // de paseo: a tu lado, sin pisarte
        const a = P.face + Math.PI - .75 * this.sd, tx = P.pos.x + Math.sin(a) * 1.9, tz = P.pos.z + Math.cos(a) * 1.9, d = Math.hypot(tx - this.pos.x, tz - this.pos.z); if (d > (this.mv ? .5 : 1.7)) { this.mv = true; const c = dp > 7 && W.town.clip(V3(this.pos.x, this.pos.y + 1.2, this.pos.z), V3(dx / dp, 0, dz / dp), dp) < dp - .5 ? W.mobs.trail(this.pos) : null; this.walk(c ? c.x : tx, c ? c.z : tz, clamp(d * 1.7, 1.1, 6.6), dt); want = POSE.WALK; } else { this.mv = false; this.face = turn(this.face, dp < 3 ? P.face : Math.atan2(dx, dz), 3 * dt); }
        this.hp = Math.min(this.max, this.hp + this.max * .03 * dt); }
      if (G.cura && W.hot && (this.cu = (this.cu ?? 9) - dt) < 0 && P.hp < P.max * .7 && P.state !== 'dead' && dp < 9) { this.cu = 16; P.hp = Math.min(P.max, P.hp + P.max * .22); W.fx.ring(this.pos, 4, 0, false, { mine: true, c: 0xffd080, v: 9 }); W.audio.pick(); W.toast('Se te cierran las heridas', G.n); }
    }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.vel.multiplyScalar(Math.exp(-7 * dt)); for (const o of [P, ...W.mobs.live.filter((m) => m.solid && m.hp > 0), ...(W.fight ? [W.boss] : [])]) { const x = this.pos.x - o.pos.x, z = this.pos.z - o.pos.z, l = Math.hypot(x, z), r = .4 + (o === P ? .3 : o.rad || .5); if (l < r && l > 1e-3) { this.pos.x += x / l * (r - l); this.pos.z += z / l * (r - l); } }
    collide(this.pos, .38); this.pos.y = damp(this.pos.y, groundH(this.pos.x, this.pos.z), 14, dt); if (this.want) { const [x, z, w] = this.want, m = Math.hypot(this.pos.x - x, this.pos.z - z); if (m < w * .4) { if ((this.stuck = (this.stuck || 0) + dt) > 2.2) { this.stuck = 0; this.sd *= -1; if (dp > 6) this.junto(); } } else this.stuck = Math.max(0, (this.stuck || 0) - dt * .7); }
    R.root.position.copy(this.pos); if (this.state === 'caido') R.root.position.y -= .34 * Math.min(1, this.t * 3); R.root.rotation.y = this.face; const an = this.an2, ty = an.mide(this.pos, this.face, dt, this.state === 'move'); R.root.rotation.y = this.face + ty; if (this.state === 'move' || this.state === 'caido') { R.play('idle', .25, .7); } else if (this.state === 'attack') R.play('idle', .2, .6);
    R.animate(dt); { const A = this.A, at = this.state === 'attack', u = A?.push || [.35, .6], q = at ? clamp((this.t * this.k - u[0]) / (u[1] - u[0]), 0, 1) : 1; this.lw = damp(this.lw || 0, at ? 1 : 0, 8, dt); R.legs((this.an === 'back' ? 1 : -1) * (1 - 2 * q), this.lw); } if (an.pisa(dt, 0, .3)) W.audio.desde(this.pos).foot(false, 0, 'kn');
    this.wt = damp(this.wt ?? 1, want && this.state !== 'hurt' ? 1 : 0, 9, dt); if (want) this.cp = mixPose(this.cp, { lh: 0, ...want, tw: (want.tw || 0) - ty }, 1 - Math.exp(-kk * dt)); if (this.wt > .02) R.pose(an.brazos(this.cp, .5), this.wt); if (this.wt < .98) R.grip('r', null, 1); R.placeWeapon(this.arm); this.arm.scale.setScalar(this.S); this.arm.flex?.(dt, this); this.halo.position.set(this.pos.x, this.pos.y + 1.1, this.pos.z); this.halo.material.opacity = (this.up ? .13 : .05) + .02 * Math.sin(this.t * 2);
  }
  hud() { if (!this.on) return; const k = this.hp / this.max; if (Math.abs(k - (this.hk ?? -1)) < .004 && this.hu === this.up) return; this.hk = k; this.hu = this.up; this.el.querySelector('b').style.transform = `scaleX(${k.toFixed(3)})`; this.el.classList.toggle('ko', !this.up); }
}
