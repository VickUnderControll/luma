// Esqueleto animado: clips base + capa procedural (giro de torso, IK de brazos, agarre del arma).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { V3, clamp } from './util.js';

const loader = new GLTFLoader();
export const loadModel = (url) => loader.loadAsync(url);
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qI = new THREE.Quaternion();
const a = V3(), b = V3(), c = V3(), d = V3(), e = V3(), f = V3(), UP = V3(0, 1, 0);
const ONCE = ['death', 'hit', 'roll', 'jumpStart', 'jumpLand'];
const tp = V3(), ts = V3(), wq = (o, q) => { o.matrixWorld.decompose(tp, q, ts); return q; }; // sin recalcular toda la cadena de padres
const wp = (o, v) => v.setFromMatrixPosition(o.matrixWorld);

export class Rig {
  // La raíz mira a +Z; escala 1 = persona de 1,8 m
  constructor(gltf, scale = 1) {
    this.scale = scale;
    this.root = new THREE.Group();
    this.model = gltf.scene; this.model.scale.setScalar(scale);
    this.root.add(this.model);
    this.bones = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    });
    // Altura de tobillo y puntera con la suela apoyada (pose de enlace del modelo)
    this.model.traverse((o) => { if (!o.isSkinnedMesh || this.sole) return; const k = o.skeleton, h = (n) => new THREE.Vector3().setFromMatrixPosition(k.boneInverses[k.bones.findIndex((x) => x.name === n)].clone().invert()).y; this.sole = { l: [h('foot_l'), h('ball_l')], r: [h('foot_r'), h('ball_r')] }; });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of gltf.animations) {
      clip.tracks = clip.tracks.filter((t) => t.name !== 'root.position');
      const ac = this.actions[clip.name] = this.mixer.clipAction(clip);
      if (ONCE.includes(clip.name)) { ac.setLoop(THREE.LoopOnce, 1); ac.clampWhenFinished = true; }
    }
    this.saved = Object.values(this.bones).map((o) => [o, o.quaternion.clone()]);
    this.fresh = true;
    this.weapon = null; // { obj, dir, pos }
  }

  // Pesos por acción: permite mezclar varias (p. ej. andar pesado = reposo + carrera)
  mix(weights, fade = 0.15, ts = 1) {
    this.target = weights; this.fade = Math.max(fade, 1e-3);
    for (const n in weights) { const ac = this.actions[n]; if (!ac.isRunning() && !(ac.paused && ac.getEffectiveWeight() > 0)) { ac.reset(); ac.setEffectiveWeight(0); ac.play(); } ac.timeScale = ts; }
  }
  play(name, fade = 0.15, ts = 1, restart = false) {
    if (restart) { const ac = this.actions[name], w = ac.getEffectiveWeight(); ac.reset(); ac.setEffectiveWeight(w); ac.play(); }
    this.mix({ [name]: 1 }, fade, ts);
  }
  // La mezcla de three solo escribe los huesos que cambian: hay que deshacer nuestra capa antes
  animate(dt) {
    if (!this.fresh) for (const [o, q] of this.saved) o.quaternion.copy(q);
    for (const n in this.actions) {
      const ac = this.actions[n], t = this.target?.[n] || 0, w = ac.getEffectiveWeight(), k = dt / this.fade;
      if (w !== t && ac.isScheduled()) ac.setEffectiveWeight(clamp(t, w - k, w + k));
      if (!t && w <= 0 && ac.isScheduled()) ac.stop();
    }
    this.mixer.update(dt);
    for (const s of this.saved) s[1].copy(s[0].quaternion);
    this.fresh = false;
    this.root.updateMatrixWorld(true);
    this.plant();
  }

  // Ningún pie por debajo del suelo: sube el tobillo doblando la rodilla y nivela la suela
  plant() {
    const y0 = this.root.position.y, s = this.scale, q = new THREE.Quaternion(), k = new THREE.Quaternion();
    for (const n of ['l', 'r']) {
      const F = this.bones['foot_' + n], B = this.bones['ball_' + n], K = this.bones['calf_' + n], T = this.bones['thigh_' + n], [hf, hb] = this.sole[n], p = wp(F, V3()), up = y0 + hf * s - p.y;
      if (up > 0) { wq(F, q); const t = p.clone(); t.y += up; e.copy(wp(K, a)).sub(b.copy(wp(T, c)).add(p).multiplyScalar(.5)); this.solve(T, K, F, t, 1); wq(F, k); this.rotW(F, q.multiply(k.invert())); wp(F, p); }
      const d1 = V3().subVectors(wp(B, V3()), p), need = y0 + hb * s; if (p.y + d1.y < need) { const L = d1.length(), y = Math.min(need - p.y, L * .9), h = Math.sqrt(L * L - y * y), g = Math.hypot(d1.x, d1.z) || 1e-4; const d2 = V3(d1.x / g * h, y, d1.z / g * h); this.rotW(F, k.setFromUnitVectors(d1.normalize(), d2.normalize())); }
    }
  }

  rotW(bone, q) { // rotación en mundo
    wq(bone.parent, q1);
    bone.quaternion.premultiply(q0.copy(q1).invert().multiply(q).multiply(q1));
    bone.updateWorldMatrix(false, true);
  }

  axis(right, up, fwd, out) { // ejes del personaje -> mundo
    return out.set(-right, up, fwd).applyAxisAngle(UP, this.root.rotation.y);
  }

  torso(yaw, pitch) {
    const q = new THREE.Quaternion();
    this.axis(1, 0, 0, a);
    for (const n of ['spine_01', 'spine_02', 'spine_03']) {
      this.rotW(this.bones[n], q.setFromAxisAngle(UP, yaw / 3));
      this.rotW(this.bones[n], q.setFromAxisAngle(a.clone(), -pitch / 3));
    }
    this.rotW(this.bones.Head, q.setFromAxisAngle(UP, -yaw * 0.75));
  }

  arm(side, target, w = 1, co) {
    if (w <= 0.001) return;
    co ? this.axis(side === 'r' ? co[0] : -co[0], co[1], co[2], e) : this.axis(side === 'r' ? 0.7 : -0.7, -1, -0.45, e);
    this.solve(this.bones['upperarm_' + side], this.bones['lowerarm_' + side], this.bones['hand_' + side], target, w, co && side);
  }

  dobla(r, u, fw) { this.axis(r, u, fw, e); } // hacia dónde dobla la próxima articulación

  // Dos huesos hacia un objetivo; `e` trae hacia dónde dobla la articulación
  // con `m`, el codo recuerda dónde iba y gira poco a poco, y el hombro pasa siempre por delante: nunca da la vuelta de golpe
  solve(U, L, H, target, w, m) {
    const S = wp(U, V3()), E = wp(L, V3()), W = wp(H, V3());
    const l1 = S.distanceTo(E), l2 = E.distanceTo(W);
    const T = V3().lerpVectors(W, target, w);
    if (w < .999) { const m = E.clone().sub(V3().addVectors(S, W).multiplyScalar(.5)), n = m.length(); if (n > .02 * this.scale) e.normalize().lerp(m.divideScalar(n), 1 - w); } // a medio peso, la articulación sale de donde estaba: sin tirones
    d.subVectors(T, S); const dist = clamp(d.length(), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.004); d.normalize();
    e.addScaledVector(d, -e.dot(d)); const el = e.length(); e.normalize();
    if (m) {
      const y = this.root.rotation.y, M = this.codo ||= {}, p = M[m] && M[m].clone().applyAxisAngle(UP, y); if (p) { p.addScaledVector(d, -p.dot(d)); if (p.length() > .05) { p.normalize(); const g = Math.atan2(V3().crossVectors(p, e).dot(d), p.dot(e)), mx = 11 * (this.cdt || .016) * clamp(el * 2.5, .15, 1); if (Math.abs(g) > mx) e.copy(p.applyAxisAngle(d, Math.sign(g) * mx)); } }
      M[m] = e.clone().applyAxisAngle(UP, -y);
    }
    const ca = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const E2 = S.clone().addScaledVector(d, l1 * ca).addScaledVector(e, l1 * Math.sqrt(1 - ca * ca));
    const T2 = S.clone().addScaledVector(d, dist), q = new THREE.Quaternion();
    a.subVectors(E, S).normalize(); b.subVectors(E2, S).normalize();
    if (m) { const v = (m === 'r' ? this.axis(.5, -.1, .85, V3()) : this.axis(-.6, .15, .75, V3())).normalize(), q2 = new THREE.Quaternion().setFromUnitVectors(a, v); q.setFromUnitVectors(v, b).multiply(q2); this.rotW(U, (this.cdw ?? 1) > .99 ? q : new THREE.Quaternion().setFromUnitVectors(a, b).slerp(q, this.cdw)); } else this.rotW(U, q.setFromUnitVectors(a, b));
    wp(L, E); wp(H, W);
    this.rotW(L, q.setFromUnitVectors(a.subVectors(W, E).normalize(), b.subVectors(T2, E).normalize()));
  }

  // Guardia con los dos pies plantados. f: -1 pie derecho delante .. 1 izquierdo delante (al cruzar da un paso)
  legs(f, w) {
    this.model.position.y = -0.09 * w * this.scale; if (w < 0.01) return;
    this.root.updateMatrixWorld(true); const s = this.scale, o = this.root.position, q = new THREE.Quaternion(), k = new THREE.Quaternion();
    for (const [n, sg] of [['l', 1], ['r', -1]]) {
      const H = this.bones['foot_' + n], p = wp(H, V3()), lift = (sg > 0 ? 1 : 0.35) * Math.max(0, 1 - Math.abs(f)) * 0.13;
      wq(H, q); const t = this.axis(-sg * 0.17, 0, sg * f * 0.36 - 0.06, V3()).multiplyScalar(s).add(o); t.y = p.y + (0.09 * w + lift) * s;
      this.axis(-sg * 0.25, 0, 1, e); this.solve(this.bones['thigh_' + n], this.bones['calf_' + n], H, t, w);
      wq(H, k); this.rotW(H, q.multiply(k.invert()));
    }
  }

  // Rodilla derecha en tierra y pie izquierdo delante: descanso junto a la hoguera
  kneel(w) {
    if (w < .01) return; const s = this.scale, o = this.root.position, q = new THREE.Quaternion(), k = new THREE.Quaternion(); this.model.position.y -= .47 * w * s; this.root.updateMatrixWorld(true);
    for (const [n, x, y, z, ex, ey, ez] of [['l', -.15, this.sole.l[0], .3, -.25, .5, 1], ['r', .13, .1, -.4, .1, -1, .55]]) {
      const H = this.bones['foot_' + n], t = this.axis(x, 0, z, V3()).multiplyScalar(s).add(o); t.y = o.y + y * s; wq(H, q); this.axis(ex, ey, ez, e); this.solve(this.bones['thigh_' + n], this.bones['calf_' + n], H, t, w); wq(H, k); this.rotW(H, q.multiply(k.invert())); if (n === 'r') this.rotW(H, q.setFromAxisAngle(this.axis(1, 0, 0, V3()), -.95 * w));
    }
  }

  handAxes(side, across, along) {
    const B = this.bones; wp(B['hand_' + side], c);
    along.subVectors(wp(B['middle_01_' + side], a), c).normalize();
    across.subVectors(wp(B['index_01_' + side], a), wp(B['pinky_01_' + side], b));
    across.addScaledVector(along, -across.dot(along)).normalize();
  }

  grip(side, dir, w = 1) { // orienta la mano y cierra los dedos
    const q = new THREE.Quaternion(), ac = V3(), al = V3();
    if (dir) { this.handAxes(side, ac, al); q.setFromUnitVectors(ac, dir); this.rotW(this.bones['hand_' + side], q.slerp(qI, 1 - w)); }
    this.handAxes(side, ac, al);
    const s = side === 'r' ? 1 : -1;
    for (const fn of ['index', 'middle', 'ring', 'pinky'])
      for (const [n, k] of [['01', 0.95], ['02', 1.25], ['03', 0.8]])
        this.rotW(this.bones[`${fn}_${n}_${side}`], q.setFromAxisAngle(ac, s * k * w * this.curl(side, fn, n)));
  }
  // Los clips ya traen los dedos algo doblados: solo completa hasta el puño
  curl(side, fn, n) {
    const B = this.bones, h = wp(B[`${fn}_${n}_${side}`], a), nx = B[`${fn}_0${+n + 1}_${side}`] || B[`${fn}_04_leaf_${side}`];
    if (!nx) return 0.6;
    const prev = n === '01' ? B['hand_' + side] : B[`${fn}_0${+n - 1}_${side}`];
    const v1 = b.subVectors(h, wp(prev, d)).normalize(), v2 = e.subVectors(wp(nx, f), h).normalize();
    return clamp(1 - Math.acos(clamp(v1.dot(v2), -1, 1)) / 1.1, 0, 1);
  }

  placeWeapon(obj) {
    const y = V3(), z = V3(), x = V3();
    this.handAxes('r', y, z); x.crossVectors(y, z);
    obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    wp(this.bones.hand_r, obj.position).addScaledVector(z, 0.085 * this.scale).addScaledVector(x, -0.03 * this.scale);
    obj.updateMatrixWorld(true);
  }

  // p: {g:[der,arriba,adelante] respecto a la pelvis, d: dirección del arma, tw, p, lh}
  pose(p, w = 1) {
    this.torso(p.tw * w, p.p * w);
    const s = this.scale, pel = wp(this.bones.pelvis, V3());
    const g = this.axis(p.g[0] * s, p.g[1] * s, p.g[2] * s, V3()).add(pel);
    const dir = this.axis(p.d[0], p.d[1], p.d[2], V3()).normalize(), ca = p.ca || 0;
    this.arm('r', g, w * (1 - ca), p.co); // `ca`: cuánto manda el brazo del clip
    if (p.hom > 0) { wp(this.bones.hand_r, c); const h = wp(this.bones.upperarm_r, V3()).add(this.axis(-.02 * s, .135 * s, -.02 * s, V3())).sub(c).normalize(); dir.lerp(h, p.hom).normalize(); } // el palo descansa en el hombro
    if (ca > 0 && p.na) { this.handAxes('r', a, b); dir.lerp(a.clone(), p.na * ca).normalize(); } // y cuánto sigue el arma a la muñeca
    this.grip('r', dir, w);
    if (p.lh > 0.01) {
      wp(this.bones.hand_r, g).addScaledVector(dir, -(p.sep ?? .4) * s);
      this.arm('l', g, p.lh * w, p.co); this.grip('l', dir, p.lh * w);
    }
  }
}

// Interpola claves [{t,g,d,tw,p,lh,e}]
export function sample(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const A = keys[i], B = keys[i + 1]; let k = clamp((t - A.t) / (B.t - A.t), 0, 1);
  if (B.e === 'in') k = k * k; else if (B.e === 'out') k = 1 - (1 - k) * (1 - k); else if (B.e !== 'lin') k = k * k * (3 - 2 * k);
  return mixPose(A, B, k);
}
const CODO = [.7, -1, -.45];
export function mixPose(A, B, k) {
  const m = (x, y) => x + (y - x) * k;
  return { g: A.g.map((v, i) => m(v, B.g[i])), d: A.d.map((v, i) => m(v, B.d[i])), tw: m(A.tw || 0, B.tw || 0), p: m(A.p || 0, B.p || 0), lh: m(A.lh || 0, B.lh || 0), sep: m(A.sep ?? .4, B.sep ?? .4), co: A.co || B.co ? CODO.map((v, i) => m(A.co?.[i] ?? v, B.co?.[i] ?? v)) : undefined };
}
