import * as THREE from 'three';
import { Rig, sample, mixPose } from './rig.js';
import { V3, clamp, damp, angDiff, turn, segSeg } from './util.js';
import { groundH, collide } from './stage.js';
import { ARMAS, SETS, power } from './arms.js';
import { paso, preparaPaso, zancada, lleva, bracea } from './paso.js';
import { PARRY, presa, empieza, remata } from './critico.js';
import { Cuerpo, curva, fuerte } from './cuerpo.js';
import { Esgrima, encadena, barre, desvia } from './esgrima.js';

for (const n in SETS) encadena(SETS[n], n);

const KNEEL = { g: [.02, .5, .34], d: [0, -1, .1], tw: 0, p: .3 }; // las dos manos en el pomo y la punta en el suelo
const KT = {}, ktex = (n, srgb) => { if (KT[n]) return KT[n]; const x = KT[n] = new THREE.TextureLoader().load(`tex/kn_${n}.jpg`); x.flipY = false; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
// los tintes van hacia su gris: ropa teñida y vieja, no disfraz
const apaga = (t, k) => { const l = t[0] * .3 + t[1] * .5 + t[2] * .2; return t.map((v) => v + (l - v) * k); };
// F y rage solo los llevan los guardianes: tinte propio y un filo de brasa en la segunda fase
export function armour(model, F, rage) {
  model.traverse((o) => { if (!o.isSkinnedMesh) return; const k = o.material.name, orm = ktex(k + '_orm'), t = apaga(F?.tint || [1, 1, 1], k === 'metal' ? .32 : .42), b = k === 'metal' ? [2.6, 2.6, 2.7] : [1.5, 1.45, 1.4], m = o.material = new THREE.MeshStandardMaterial({ name: k, map: ktex(k + '_c', true), normalMap: ktex(k + '_n'), normalScale: new THREE.Vector2(1, -1), roughnessMap: orm, metalnessMap: orm, aoMap: orm, metalness: 1, roughness: k === 'metal' ? .85 : 1, side: THREE.DoubleSide, color: new THREE.Color(b[0] * t[0], b[1] * t[1], b[2] * t[2]), envMapIntensity: k === 'metal' ? 2.3 : 1.2 });
    if (F) { const U = { uR: rage, uE: { value: new THREE.Vector3(...F.ember) } }; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uR; uniform vec3 uE;').replace('#include <emissivemap_fragment>', '{ float l0=dot(texture2D(map,vMapUv).rgb,vec3(.33)); float rim=pow(max(0.,1.-abs(dot(normalize(normal),normalize(vViewPosition)))),3.); totalEmissiveRadiance+=uE*uR*(rim*1.6+pow(1.-smoothstep(.0,.06,l0),2.)*1.3); }'); }; m.customProgramCacheKey = () => 'guardian'; } });
}

const BACK = V3(), RUNBR = (p) => lleva(p.arm.set, p.gv).br;
export class Player {
  constructor(gltf, W) {
    this.W = W; this.rig = new Rig(gltf, 1); preparaPaso(this.rig); this.cu = new Cuerpo(this.rig); this.es = new Esgrima(this.rig); this.ph = 0; this.gw = 0; this.gv = 0; this.bank = 0; this.er = 0; this.br = 0; armour(this.rig.model); W.scene.add(this.rig.root); this.pos = V3(); this.vel = V3(); this.a = V3(); this.b = V3(); this.pa = V3(); this.pb = V3(); this.arms = {}; this.buff = {}; this.hits = new Set(); this.S = SETS.espada; this.equip('espada'); this.reset();
  }
  // vida: cada farola recuperada da algo; lo demás se gana gastando lumbre en las hogueras
  get max() { const s = this.W.saga; return 100 + 5 * (this.W.lights || 0) + (s ? 9 * s.lv.vida + (s.on('naranjo') ? 20 : 0) : 0); }
  get maxSt() { const s = this.W.saga; return 100 + (s ? 5 * s.lv.brio + (s.on('gota') ? 10 : 0) : 0); }
  // daño de un golpe de 1: arma, mejora, fuerza, farolas y lo que lleve encima
  power() { const s = this.W.saga; return power(this.armId, s?.arms[this.armId] || 0) * (s ? s.edge(this.armId) : 1) * (1 + .04 * (this.W.lights || 0)) * (1 + (s ? .035 * s.lv.fuerza : 0)) * (this.buff.mecha > 0 ? 1.25 : 1) * (s?.on('gota') ? 1.08 : 1) * (s?.on('brasa') && this.hp < this.max * .35 ? 1.3 : 1); }
  equip(id) {
    if (this.armId === id || !ARMAS[id]) return false; const A = this.arm = ARMAS[id], sc = this.W.scene; if (this.sword) sc.remove(this.sword); this.sword = this.arms[id] ||= A.make(); this.W.onArm?.(this.sword); sc.add(this.sword); this.armId = id; this.S = SETS[A.set]; this.sa = this.sb = null; this.light = this.sword.glass; return true;
  }
  reset(x = -1.7, z = 22, yaw = Math.PI) { this.pos.set(x, groundH(x, z), z); this.yaw = this.face = yaw; this.hp = this.max; this.st = this.maxSt; this.flask = this.W.flasks?.() ?? 4; this.state = 'move'; this.t = 0; this.buf = null; this.vel.set(0, 0, 0); this.cp = { ...this.S.idle, lh: 0 }; this.w = 1; this.stD = 0; this.inv = 0; this.sa = this.sb = null; this.lock = false; this.foot = 0; this.kn = 0; this.gd = 0; this.buff = {}; this.ghost = 0; this.last = false; this.rig.play('idle', .01, 1, true); }
  get cap() { return [this.a.copy(this.pos).setY(this.pos.y + .35), this.b.copy(this.pos).setY(this.pos.y + 1.6)]; }
  rest(x, z) { this.last = false; this.set('rest'); this.buf = null; this.lock = false; this.look = Math.atan2(x - this.pos.x, z - this.pos.z); this.rig.play('idle', .25, .6); }
  press(a) { this.buf = { a, t: .32 }; }
  set(s) { this.state = s; this.t = 0; }
  use(n) { this.st = Math.max(0, this.st - n); this.stD = .55; }
  get busy() { return this.state !== 'move'; }

  // true si el golpe conecta (o se para). `who` es quien pega: si se desvía a tiempo, se queda vendido
  hurt(dmg, from, knock = 1, who, hard) {
    if (this.state === 'dead' || this.W.over || this.W.safe) return false;
    if (this.state === 'roll' && this.t > .03 && this.t < (this.W.saga?.on('pluma') ? .54 : .43)) return false;
    if (this.inv > 0 || this.ghost > 0) return false;
    const W = this.W, d = V3().subVectors(this.pos, from).setY(0).normalize(), back = Math.cos(Math.atan2(-d.x, -d.z) - this.face);
    if (this.state === 'parry' && !this.ok && who && !hard && dmg > 0 && back > 0 && this.t > PARRY.on[0] && this.t < PARRY.on[0] + (PARRY.on[1] - PARRY.on[0]) * Math.min(1.4, this.arm.parry || 1) * (W.saga?.on('cabo') ? 1.25 : 1)) { // desvío con su botón: arriesga más y abre del todo
      const at = this.sword.localToWorld(V3(0, .5, 0)); this.ok = true; this.es.empieza(desvia(this.arm.set)); this.et = this.t; this.inv = .5; W.fx.sparks(at, 46, [1, .85, .5]); W.fx.stop = .16; W.fx.shake = .4; W.audio.parry(); who.parried?.(true); W.onParry?.(who); this.st = Math.min(this.maxSt, this.st + 24); return true; }
    if (this.gd > 0 && this.state === 'move' && back > .1 && dmg > 0 && !hard) { // en guardia y de cara; lo rojo no se para
      const at = this.sword.localToWorld(V3(0, .5, 0));
      if (this.gd < .2 * (this.arm.parry || 1) * (W.saga?.on('cabo') ? 1.35 : 1) && who) { this.inv = .35; W.fx.sparks(at, 34, [1, .85, .5]); W.fx.stop = .13; W.fx.shake = .35; W.audio.parry(); who.parried?.(); W.onParry?.(who); this.st = Math.min(this.maxSt, this.st + 18); return true; }
      const g = this.arm.g, need = dmg * .95 * knock; this.vel.copy(d).multiplyScalar(4 * knock); W.fx.sparks(at, 14); W.audio.block(); W.saga?.rub(.3); W.fx.shake = Math.max(W.fx.shake, .25); W.fx.stop = .04; this.inv = .3;
      if (this.st > need * .5) { this.st = Math.max(0, this.st - need); this.stD = .8; this.lose(dmg * (1 - g)); return true; } this.st = 0; this.gd = 0; knock = 1.8; W.audio.crunch();
    }
    if (who && W.saga?.on('espina') && Math.hypot(who.pos.x - this.pos.x, who.pos.z - this.pos.z) < 4.5) who.damage?.(16 * this.power(), who.spot ? who.spot(V3()) : who.pos.clone().setY(who.pos.y + 1), d.clone().negate(), false, .4);
    this.inv = .55; this.vel.copy(d).multiplyScalar(6.5 * knock); W.fx.blood(this.pos.clone().setY(this.pos.y + 1.1)); W.audio.hurt(); W.fx.shake = .55; W.fx.stop = .07; W.hurtFlash(); this.buff.mollete = 0;
    if (!this.lose(dmg)) { if (this.arm.set === 'pesada' && this.state === 'attack' && this.atk.heavy && dmg < 30) return true; this.set('hurt'); this.dur = .3 + knock * .25; this.rig.play('hit', .05, .75, true); }
    return true;
  }
  lose(n) { n = Math.round(n * (this.W.dif?.h ?? 1) * (this.W.saga?.on('cal') ? .88 : 1)); this.hp -= n; if (this.hp > 0) return false; if (!this.last && this.W.saga?.on('panuelo')) { this.last = true; this.hp = 1; this.inv = 1.4; this.W.toast?.('Te sujeta el pañuelo de Candela', 'Por poco'); this.W.fx.sparks(this.pos.clone().setY(this.pos.y + 1.1), 40, [1, .8, .5]); return false; } this.hp = 0; this.set('dead'); this.rig.play('death', .1, 1.15, true); this.W.onDeath(); return true; }
  drain(n) { if (this.state === 'dead' || this.W.over || this.W.safe) return; this.hp -= n * (this.W.dif?.h ?? 1); if (this.hp <= 0) { this.inv = 0; this.gd = 0; this.ghost = 0; this.set('move'); this.hurt(1, this.pos.clone().add(V3(0, 0, 1)), .3); } }

  // el paso sigue a la velocidad real: contra una pared, el pie se para con el cuerpo
  camina(dt) {
    const go = this.state === 'move' || this.state === 'heal' || this.state === 'item', v = Math.hypot(this.vel.x, this.vel.z), on = go && v > .35; this.gw = damp(this.gw, on ? 1 : 0, this.state === 'attack' || this.state === 'hurt' ? 20 : on ? 14 : 9, dt); if (go) this.gv = damp(this.gv, v, 12, dt);
    const yr = angDiff(this.oy ?? this.yaw, this.yaw) / Math.max(dt, 1e-3); this.oy = this.yaw; this.bank = damp(this.bank, on ? clamp(-yr * v * .011, -.24, .24) : 0, 8, dt); { const q = lleva(this.arm.set, this.gv), z = this.lock && !this.spr || this.gd || !go ? 0 : 1, P = (this.pt ||= { ca: 0, na: 0, hom: 0 }); for (const n in P) P[n] = damp(P[n], q[n] * z, 9, dt); } this.er = damp(this.er, this.lock && !this.spr || this.gd ? 1 : 0, 8, dt); this.br = damp(this.br, this.lock && !this.spr || this.gd || !go ? .16 : RUNBR(this), 9, dt);
    if (this.gw < .01) { this.ph = .1; return; } const o = this.ph; this.ph += (this.rev || 1) * v / zancada(this.gv) * dt; if (on && Math.floor(o * 2) !== Math.floor(this.ph * 2)) this.W.audio.foot(false, this.W.sub?.on ? 0 : this.W.town?.hierba?.suelo(this.pos.x, this.pos.z), 'yo');
    paso(this.rig, { ph: this.ph, v: this.gv, w: this.gw, rev: this.rev || 1, bank: this.bank, er: this.er, lh: this.cp.lh, suelo: this.W.sub?.on ? null : groundH });
  }
  lleva(M) { this.et = 0; if (M) { this.es.empieza(M); this.eq = this.state; } else this.es.sal(.1); } // movimiento de cuerpo entero para el estado actual
  begin(a, mv) {
    const W = this.W, S = this.S;
    if (a === 'roll' && this.st > 0) { this.use(W.saga?.on('corcho') ? 18 : 24); this.gd = 0; this.rollDir = mv.lengthSq() > .01 ? Math.atan2(mv.x, mv.z) : this.face + Math.PI; this.set('roll'); this.yaw = this.rollDir; this.rig.play('roll', .05, 2.1, true); W.audio.roll(true); return true; }
    if (a === 'parry' && this.st > 0) { this.use(PARRY.st); this.set('parry'); this.ok = this.sw = false; this.gd = 0; this.lleva(barre(this.arm.set)); if (!this.lock) { const q = W.aim?.(this, 4, 1.2); if (q) this.face = Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z); } this.yaw = this.face; this.rig.play('idle', .1, 1); return true; }
    if ((a === 'light' || a === 'heavy') && this.st > 0) {
      const pr = presa(W, this, a === 'heavy'); if (pr) { this.sw = false; empieza(this, pr); return true; }
      const chain = this.state === 'attack' && this.atk.next, run = a === 'light' && !chain && (this.spr || (this.state === 'roll' && this.t > .3)); this.atk = S[a === 'heavy' ? (this.state === 'attack' && this.atk.nh) || 'hv' : run ? 'ra' : chain || 'l1']; this.use(this.atk.st); this.set('attack'); { const f = this.atk === S.hv && !this.atk.esg && fuerte(this.arm.set, S.idle); this.fu = !!f; if (f) this.cu.empieza(...f); this.lleva(this.atk.esg); } this.gd = 0; this.hits.clear(); this.sw = this.evd = false;
      if (mv.lengthSq() > .01 && !this.lock) this.face = Math.atan2(mv.x, mv.z); if (!this.lock) { const q = W.aim?.(this, 3.4, .9); if (q) this.face = Math.atan2(q.pos.x - this.pos.x, q.pos.z - this.pos.z); } // sin fijar, el golpe busca al que tienes delante
      this.yaw = this.face; this.rig.play('idle', .12, 1); this.lf = this.atk === S.l2 ? 1 : -1; return true; }
    if (a === 'heal') { if (this.flask <= 0) return true; this.flask--; this.set('heal'); this.healed = false; this.rig.play('idle', .12, 1); return true; }
    if (a === 'item') { const it = W.saga?.item; if (!it) { W.audio.nope(); return true; } this.it = it; this.set('item'); this.used = false; this.rig.play('idle', .12, 1); return true; }
    return false;
  }

  update(dt, inp) {
    const W = this.W, S = this.S, IDLE = S.idle, RUN = lleva(this.arm.set, Math.hypot(this.vel.x, this.vel.z)), foe = this.lock ? W.tgt : W.aim?.(this, 6, 1.2) || W.boss; this.t += dt; this.inv = Math.max(0, (this.inv || 0) - dt); this.ghost = Math.max(0, this.ghost - dt); if (this.buf && (this.buf.t -= dt) < 0) this.buf = null; const B = this.buff; for (const q in B) if (B[q] > 0) B[q] -= dt;
    if ((this.stD -= dt) < 0) this.st = Math.min(this.maxSt, this.st + (this.state === 'heal' ? 22 : this.gd ? 16 : 46) * (B.cafe > 0 ? 1.6 : 1) * (W.saga?.on('cordel') ? 1.18 : 1) * dt); if (B.mollete > 0 && this.state !== 'dead') this.hp = Math.min(this.max, this.hp + this.max * .05 * dt);
    const cy = W.cam.yaw, mv = V3(Math.sin(cy) * inp.y - Math.cos(cy) * inp.x, 0, Math.cos(cy) * inp.y + Math.sin(cy) * inp.x), mag = Math.min(1, mv.length()), toB = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
    const act = this.buf?.a; let want = RUN, w = 1, k2 = 11; const acc = V3(), was = this.gd; if (this.state !== 'move') this.gd = 0;
    if (this.state === 'move') {
      if (act && this.begin(act, mv)) this.buf = null; else {
        this.gd = inp.guard && this.st > 0 ? was + dt : 0; if (this.gd && !was) W.audio.cloth?.();
        const hot = W.hot, spr = this.spr = inp.sprint && !this.gd && mag > .5 && this.st > 0 && !this.noSpr; if (inp.sprint && this.st <= 0) this.noSpr = true; if (!inp.sprint || this.st > 25) this.noSpr = false; if (spr && hot) { this.st -= 13 * dt; this.stD = .3; }
        const sp = (W.saga?.on('cubo') ? 1 : (W.wade || 1) * (W.wade2 || 1) * (W.mundo?.wade || 1)) * (this.gd ? 2.3 : spr ? (hot ? 6.3 : 7.4) : this.lock ? 3.7 : 4.3) * (W.saga?.on('alpargata') ? 1.07 : 1) * mag; if (mag > .1) mv.normalize();
        acc.copy(mv).multiplyScalar(sp); this.vel.lerp(acc, 1 - Math.exp(-13 * dt));
        const m = Math.atan2(mv.x, mv.z), face = this.lock || this.gd; let tw = 0, rev = 1;
        if (face && !spr) { this.face = turn(this.face, this.lock ? toB : cy, 9 * dt); if (mag > .1) { let r = angDiff(this.face, m); if (Math.abs(r) > 1.75) { r = angDiff(0, r + Math.PI); rev = -1; } r = clamp(r, -1.2, 1.2); this.yaw = turn(this.yaw, this.face + r, 9 * dt); } else this.yaw = turn(this.yaw, this.face, 7 * dt); tw = clamp(angDiff(this.yaw, this.face), -1.2, 1.2); } else if (mag > .1) { this.yaw = turn(this.yaw, m, 11 * dt); this.face = this.yaw; }
        if (mag > .1) this.rev = rev; this.rig.play('idle', .18, 1);
        want = { ...(this.gd ? S.guard : this.lock || mag < .1 ? IDLE : RUN) }; want.tw = (want.tw || 0) + tw; if (this.gd) k2 = 24;
      }
    } else if (this.state === 'roll') {
      w = 0; const sp = this.t < .5 ? 7.4 * (1 - this.t * .75) : 2; this.vel.set(Math.sin(this.rollDir) * sp, 0, Math.cos(this.rollDir) * sp);
      if (this.t > .52 && act && this.begin(act, mv)) this.buf = null; else if (this.t > .64) { this.set('move'); this.face = this.lock ? toB : this.yaw; }
    } else if (this.state === 'attack') {
      const A = this.atk; if (this.t < A.on[0] && this.lock) { this.face = turn(this.face, toB, 9 * dt); this.yaw = this.face; } if (A.spin && this.t > A.spin[0] && this.t < A.spin[1]) this.yaw = this.face + (this.t - A.spin[0]) / (A.spin[1] - A.spin[0]) * 6.283; else if (A.spin && this.t >= A.spin[1]) this.yaw = this.face;
      const p = A.push, pu = this.t > p[0] && this.t < p[1] ? p[2] * (A.esg ? 1 - Math.cos((this.t - p[0]) / (p[1] - p[0]) * 6.283) : 1) : 0, d = Math.hypot(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) - (foe.rad || .4), near = d < (S === SETS.lanza ? 1.4 : .75) && foe.solid; this.vel.set(Math.sin(this.face), 0, Math.cos(this.face)).multiplyScalar(near ? pu * .15 : pu);
      want = A.esg ? IDLE : this.fu ? curva(this.cu.L, this.t) : sample(A.keys, this.t); k2 = 45; if (this.t > A.on[0] - .06 && !this.sw) { this.sw = true; { const big = this.arm.set === 'pesada' || A.heavy; W.audio.swing(big); if (A.heavy) W.audio.esfuerzo(1); else if (Math.random() < (big ? .55 : .22)) W.audio.esfuerzo(.65); } if (this.arm.fx === 'niebla' && A.heavy) { this.ghost = .55; W.fx.puff(this.pos, 1); } }
      if (!this.evd && this.t > (A.ev || A.on[0] + (A.on[1] - A.on[0]) * .6)) { this.evd = true; W.strike?.(this, A); }
      if (act && this.t > A.on[1] + .06 && (act !== 'roll' || this.t > A.on[1] + .1)) { if (this.begin(act, mv)) this.buf = null; } else if (this.t > A.dur) this.set('move');
    } else if (this.state === 'parry') {
      if (this.lock) this.face = this.yaw = turn(this.face, toB, 9 * dt); this.vel.multiplyScalar(Math.exp(-12 * dt)); want = IDLE; k2 = 45; if (!this.sw && this.t > .06) { this.sw = true; W.audio.swing(false); }
      if (act && ((this.ok && this.t > .16) || this.t > PARRY.dur - .08)) { if (this.begin(act, mv)) this.buf = null; } else if (this.t > PARRY.dur) this.set('move');
    } else if (this.state === 'crit') {
      this.vel.set(0, 0, 0); want = IDLE; k2 = 45; if (remata(this, dt)) this.set('move');
    } else if (this.state === 'heal' || this.state === 'item') {
      const heal = this.state === 'heal'; if (heal && W.saga?.on('tomillo')) this.t += dt * .9; const thr = !heal && W.saga.thrown(this.it); acc.copy(mv).multiplyScalar(1.3); this.vel.lerp(acc, 1 - Math.exp(-9 * dt)); this.rig.play('idle', .15); want = { ...IDLE, p: -.15 };
      if (heal) { if (!this.healed && this.t > .75) { this.healed = true; this.hp = Math.min(this.max, this.hp + 55 + 3 * (W.saga?.lv.luz || 0) + (W.saga?.on('aceite') ? 20 : 0)); W.audio.heal(); for (let i = 0; i < 26; i++) W.fx.ember(V3(this.pos.x, this.pos.y + .3 + i * .06, this.pos.z), 1); } if (this.t > 1.25) this.set('move'); }
      else { if (thr && this.lock) this.face = this.yaw = turn(this.face, toB, 9 * dt); if (thr) want = { ...IDLE, tw: this.t < .3 ? .9 : -.5, p: this.t < .3 ? -.1 : .25 }; if (!this.used && this.t > (thr ? .34 : .5)) { this.used = true; if (W.saga.take(this.it)) W.useItem(this.it, this); } if (this.t > (thr ? .62 : .95)) this.set('move'); }
    } else if (this.state === 'rest') { // arrodillado; cualquier movimiento lo levanta
      this.vel.multiplyScalar(Math.exp(-14 * dt)); this.yaw = this.face = turn(this.face, this.look, 7 * dt); want = KNEEL; k2 = 7; if (this.t < 1.7) this.buf = null; else if (mag > .35 || act) { this.buf = null; this.set('rise'); }
    } else if (this.state === 'rise') { this.vel.set(0, 0, 0); want = IDLE; k2 = 8; if (this.t > .45) this.set('move');
    } else if (this.state === 'talk') { this.vel.multiplyScalar(Math.exp(-14 * dt)); this.yaw = this.face = turn(this.face, this.look, 7 * dt); this.rig.play('idle', .2, .8); want = { ...IDLE, d: IDLE.d }; this.buf = null;
    } else if (this.state === 'hurt') { w = .25; this.vel.multiplyScalar(Math.exp(-6 * dt)); if (this.t > this.dur) this.set('move'); else if (act === 'roll' && this.t > .32 && this.begin('roll', mv)) this.buf = null; } else { w = 0; this.vel.multiplyScalar(Math.exp(-5 * dt)); }
    if (this.state !== 'move') this.spr = this.state === 'attack' ? false : this.spr;

    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; const L = W.targets?.(this.pos, 4) || [W.boss];
    for (const q of L) if (q.solid && this.ghost <= 0) { const dx = this.pos.x - q.pos.x, dz = this.pos.z - q.pos.z, d = Math.hypot(dx, dz), m = q.rad; if (d < m && d > 1e-4) { this.pos.x = q.pos.x + dx / d * m; this.pos.z = q.pos.z + dz / d * m; } }
    collide(this.pos, .3); this.pos.y = damp(this.pos.y, groundH(this.pos.x, this.pos.z), 16, dt);
    const R = this.rig; R.root.position.copy(this.pos); R.root.rotation.y = this.yaw; if (this.es.M && this.state !== this.eq) this.es.sal(this.state === 'move' ? .24 : .1); R.animate(dt);
    const todo = !!want?.h; { const at = this.state === 'attack' && !this.fu && !this.atk.esg, q = at ? clamp((this.t - this.atk.push[0]) / (this.atk.push[1] - this.atk.push[0]), 0, 1) : 1; this.lw = damp(this.lw || 0, at ? 1 : 0, at ? 16 : 11, dt); R.legs((this.lf || 1) * (1 - 2 * q), this.lw); } this.camina(dt); this.kn = damp(this.kn, this.state === 'rest' ? 1 : 0, this.state === 'rest' ? 5 : 9, dt); R.kneel(this.kn);
    this.cp = mixPose(this.cp, { lh: 0, ...want }, 1 - Math.exp(-k2 * dt)); this.w = damp(this.w, w, 16, dt); this.cu.pon(todo ? want : null, this.cp, this.t, dt, todo);
    if (this.w > .02) { const c = this.gw > .02 ? bracea(this.cp, this.ph, this.gv, this.br, this.gw, this.pt) : this.cp; R.pose(this.cu.w > .01 ? this.cu.resto(c) : c, this.w); this.cu.mano(this.state === 'crit' ? this.agarre : null, this.agW); } { const h = R.bones.hand_r, q = (this.hq ||= h.quaternion.clone()), an = q.angleTo(h.quaternion), mx = 13 * dt; if (todo && an > 32 * dt) { h.quaternion.copy(q.slerp(h.quaternion, 32 * dt / an)); h.updateWorldMatrix(false, true); } else if (this.state === 'move' && !this.gd && this.gw > .05 && an > mx) { h.quaternion.copy(q.slerp(h.quaternion, mx / an)); h.updateWorldMatrix(false, true); } q.copy(h.quaternion); } // la muñeca no gira de golpe
    this.es.pon(this.t - (this.et || 0), dt, this.arm.hi, this.state === 'crit' ? this.agarre : null, this.agW);
    if (this.kn > .02) { const h = V3().setFromMatrixPosition(R.bones.hand_r.matrixWorld).add(R.axis(-.05, .03, .03, V3())); R.arm('l', h, this.kn); R.grip('l', null, this.kn); } if (this.w < .98) R.grip('r', null, 1);
    if (this.state === 'heal' || (this.state === 'item' && !W.saga.thrown(this.it))) { const h = clamp(Math.min(this.t / .3, (1.25 - this.t) / .3), 0, 1); R.arm('l', R.axis(-.1, .02, .16, V3()).add(V3().setFromMatrixPosition(R.bones.Head.matrixWorld)), h); }
    else if (this.state === 'item') { const u = this.t, h = clamp(Math.min(u / .12, (.62 - u) / .16), 0, 1), q = clamp((u - .2) / .16, 0, 1); R.arm('l', R.axis(-.34 + .2 * q, .16 - .12 * q, -.3 + .85 * q, V3()).add(V3().setFromMatrixPosition(R.bones.Head.matrixWorld)), h); }
    R.placeWeapon(this.sword); this.sword.flex?.(dt, this); const A = this.arm; this.pa.copy(this.sa || this.sword.position); this.pb.copy(this.sb || this.sword.position);
    this.sa = this.sword.localToWorld(V3(0, this.state === 'attack' && this.atk.esg?.ap ? -.25 : A.lo, 0)); this.sb = this.sword.tip ? this.sword.tip.clone() : this.sword.localToWorld(V3(0, A.hi, 0));
    const on = this.state === 'attack' && this.t > this.atk.on[0] && this.t < this.atk.on[1]; W.fx.sword.update(dt, on || (this.state === 'parry' && this.t > .07 && this.t < .3) || (this.state === 'crit' && this.t > .9 && this.t < 1.1), this.sa, this.sb); if (B.mecha > 0 && Math.random() < dt * 40) W.fx.ember(V3().lerpVectors(this.sa, this.sb, Math.random()), 1, [1, .45, .1]);
    if (on) { // barrido entre fotogramas para no atravesar a nadie; los golpes anchos alcanzan a varios
      const hit = V3(); for (const q of W.targets?.(this.pos, 6) || [W.boss]) { if (q.hp <= 0 || this.hits.has(q) || (this.hits.size && !this.atk.wide)) continue;
        for (const [a, b, r] of q.caps) { let ok = false; for (const u of [1, .5]) if (segSeg(V3().lerpVectors(this.pa, this.sa, u), V3().lerpVectors(this.pb, this.sb, u), a, b, hit) < r + (A.r || 0)) { ok = true; break; } if (!ok) continue;
          this.hits.add(q); let n = this.atk.dmg * this.power(); const crit = q.stunned || (q.yaw !== undefined && Math.cos(q.yaw - this.yaw) > .55 && !q.boss); if (crit) { n *= A.crit || (q.stunned && !q.boss ? 1.7 : 1.25); if (W.saga.on('trompo')) W.blast(q.pos.clone(), 2.2, 20); }
          const dir = BACK.set(Math.sin(this.face), 0, Math.cos(this.face)).clone(); if (q.boss && W.saga.on('cencerro')) n *= 1.12; q.damage(n, hit.clone(), dir, this.atk.heavy, A.po || 1); if (this.hits.size < 3) W.saga.rub(this.atk.heavy ? .62 : A.set === 'corta' || A.set === 'estoque' ? .24 : .36); if (A.bleed && q.hp > 0) { q.cut = (q.cut || 0) + 1; if (q.cut >= 3) { q.cut = 0; q.bleed = 3; } } if (B.mecha > 0 || (this.atk === S.l3 && W.saga.on('traca'))) W.fx.sparks(hit, 10, [1, .45, .1]); if (this.atk === S.l3 && W.saga.on('traca') && q.hp > 0) W.fx.pool(q.pos.x, q.pos.z, { kind: 'fire', r: 1, dps: 18, life: 2.4, warm: .1, mine: true }); W.onHit?.(q, n); break; } }
    }
  }
}
