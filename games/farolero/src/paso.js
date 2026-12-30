// El paso. Andar va por fórmula; trotar y esprintar salen del clip de carrera del animador, con la zancada ajustada a la velocidad para que el pie que apoya no resbale.
import * as THREE from 'three';
import { V3, clamp } from './util.js';

const UP = V3(0, 1, 0), S = ['spine_01', 'spine_02', 'spine_03'], BASE = ['pelvis', ...S, 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'ball_l', 'ball_r'];
const q = new THREE.Quaternion(), k = new THREE.Quaternion(), Y = new THREE.Quaternion(), ax = V3(), fw = V3();
const mix = (v) => { const a = clamp((v - 1.6) / 2.7, 0, 1), b = clamp((v - 4.3) / 3, 0, 1); return (x, y, z) => { const p = x + (y - x) * a; return p + (z - p) * b; }; }; // andar 1,6 · trote 4,3 · esprint 7,3
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, frac = (x) => x - Math.floor(x);
export const zancada = (v) => (v < 1.6 ? .5 + v * .45 : mix(v)(1.22, 3, 4.6)); // metros por ciclo de dos pasos

export function prepara(R) {
  const B = R.bones, D = R.paso = { base: BASE.map((n) => [B[n], B[n].quaternion.clone()]).filter(([o]) => o), foot: {} };
  R.model.traverse((o) => { if (!o.isSkinnedMesh || D.l1) return; const K = o.skeleton, M = (n) => K.boneInverses[K.bones.findIndex((x) => x.name === n)].clone().invert(), p = (n) => V3().setFromMatrixPosition(M(n)); D.l1 = p('thigh_l').distanceTo(p('calf_l')); D.l2 = p('calf_l').distanceTo(p('foot_l')); for (const n of ['l', 'r']) { D.foot[n] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(M('foot_' + n))); D.fl = p('foot_l').distanceTo(p('ball_l')); } });
}
// ---- La carrera del clip, muestreada una vez: giros de cada hueso y recorrido de pies, rodillas y cadera por fase
const N = 48, DR = .21, ARM = /^(clavicle|upperarm|lowerarm|hand)_/;
const VISTO = new WeakMap(); // el mismo clip se muestrea una vez para todos los cuerpos que lo usan
const corre = (v) => st(1.8, 3.3, v);
function muestrea(R) {
  const ac = R.actions.run, B = R.bones, D = R.paso; if (!ac) return; const was0 = VISTO.get(ac.getClip()); if (was0) { D.run = { ...was0, n: was0.nom.map((n) => B[n]) }; return; } const names = Object.keys(B).filter((n) => !/leaf|root/.test(n)), T = D.run = { nom: names, n: names.map((n) => B[n]), arm: names.map((n) => ARM.test(n)), q: [], hip: [], l: [], r: [] }, s = R.scale, V = (n) => V3().setFromMatrixPosition(B[n].matrixWorld).divideScalar(s), pos = R.root.position.clone(), ry = R.root.rotation.y, my = R.model.position.y;
  R.root.position.set(0, 0, 0); R.root.rotation.y = 0; R.model.position.y = 0; const was = Object.values(B).map((o) => [o, o.quaternion.clone(), o.position.clone()]); ac.reset(); ac.setEffectiveWeight(1); ac.play(); const dur = ac.getClip().duration;
  for (let i = 0; i < N; i++) { ac.time = dur * i / N; R.mixer.update(0); R.root.updateMatrixWorld(true); T.q.push(T.n.map((o) => o.quaternion.clone())); T.hip.push((V('thigh_l').y + V('thigh_r').y) / 2); for (const n of ['l', 'r']) { const h = V('thigh_' + n), k0 = V('calf_' + n), f = V('foot_' + n), b = V('ball_' + n), w = new THREE.Quaternion(); B['foot_' + n].matrixWorld.decompose(V3(), w, V3()); T[n].push({ f, b: b.sub(f), kn: k0.sub(h.add(f).multiplyScalar(.5)), w }); } }
  T.mean = T.n.map((_, j) => { const m = new THREE.Quaternion(0, 0, 0, 0); for (const Q of T.q) { const a = Q[j], g = a.dot(T.q[0][j]) < 0 ? -1 : 1; m.x += a.x * g; m.y += a.y * g; m.z += a.z * g; m.w += a.w * g; } return m.normalize(); });
  T.hm = T.hip.reduce((a, b) => a + b, 0) / N; T.sink = R.sole.l[0] - T.l[0].f.y; ac.stop(); for (const [o, a, b] of was) { o.quaternion.copy(a); o.position.copy(b); } R.root.position.copy(pos); R.root.rotation.y = ry; R.model.position.y = my; R.root.updateMatrixWorld(true); VISTO.set(ac.getClip(), T);
}
const at = (A, ph) => { const x = frac(ph) * N, i = Math.floor(x); return [A[i % N], A[(i + 1) % N], x - i]; };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
// por dónde va el pie con la zancada de esta velocidad: apoyado va recto hacia atrás, en el aire hace el arco del clip
function pie(T, n, p, L, lift, hf, hb) {
  const A = T[n], o0 = n === 'l' ? 0 : .5, G = (u) => { const [a, b, t] = at(A, u + o0); return { f: V3().lerpVectors(a.f, b.f, t), b: V3().lerpVectors(a.b, b.b, t), kn: V3().lerpVectors(a.kn, b.kn, t), w: qa.clone().copy(a.w).slerp(b.w, t) }; }, c = G(p), run = L * DR, zA = -.08 + run / 2, b0 = G(0).b.z, zB = zA - run + b0 - G(DR).b.z; let z;
  if (p < DR) z = zA - L * p + b0 - c.b.z; // lo que queda clavado es la puntera, no el tobillo
  else { const c0 = G(0).f.z, c1 = G(DR).f.z; z = zB + (c.f.z - c1) * (zA - zB) / (c0 - c1); }
  const gr = Math.max(hf, hb - c.b.y), y = p < DR ? gr : Math.max(gr, hf + (c.f.y + T.sink - hf) * lift); return { x: c.f.x, y, z, kn: c.kn, w: c.w };
}

// la postura de partida es la de reposo del esqueleto, no la del último clip: hay que tomarla antes de animar nada
export const preparaPaso = (R) => { prepara(R); muestrea(R); };

// ph fase del ciclo · v velocidad · w peso · bank inclinación en la curva · er 1 erguido (fijado o en guardia) · lh cuánto agarra la izquierda el arma
export function paso(R, { ph, v, w, rev = 1, bank = 0, er = 0, lh = 0, suelo }) {
  if (w < .01) return; const D = R.paso, B = R.bones, s = R.scale, o = R.root.position, m = mix(v), a = clamp(v / 1.6, 0, 1), L = zancada(v), du = m(.6, .33, .24), ran = L * du, fr = m(.47, .39, .33), hf = R.sole.l[0], leg = D.l1 + D.l2, t1 = Math.PI * 2;
  const T = D.run, rr = T ? corre(v) * (rev < 0 ? 0 : 1) * (1 - .35 * er) : 0, sp = st(4.6, 7, v), w0 = w * (1 - rr);
  for (const [b, r] of D.base) b.quaternion.slerp(r, w);
  if (rr > 0) { const [A, C, t] = at(T.q, ph), am = .28 * (1 - sp); T.n.forEach((b, j) => { qa.copy(A[j]).slerp(C[j], t); if (T.arm[j]) qa.slerp(T.mean[j], am); b.quaternion.slerp(qa, w * rr); }); }
  R.root.updateMatrixWorld(true); R.axis(1, 0, 0, ax); R.axis(0, 0, 1, fw); Y.setFromAxisAngle(UP, R.root.rotation.y);
  const c = Math.cos(t1 * (ph - .02)), yaw = -c * m(.10, .16, .2) * a * w0, roll = Math.sin(t1 * (ph - du / 2) + Math.PI / 2) * m(.035, .05, .045) * a * w0, lean = m(.07, .36, .58) * (1 - .6 * er) * (rev < 0 ? -.35 : 1) * a * w0, bk = bank * w;
  const P = (b, u, x) => R.rotW(b, q.setFromAxisAngle(x, u)); // c>0: pierna izquierda delante
  P(B.pelvis, yaw, UP); P(B.pelvis, -lean * .45, ax); P(B.pelvis, roll + bk * .6, fw);
  for (const n of S) { P(B[n], -yaw * .62, UP); P(B[n], -lean * .2, ax); P(B[n], (bk * .4 - roll * 1.3) / 3, fw); }
  if (rr > 0) { const up = (.36 - .2 * sp + .22 * er) * w * rr; P(B.pelvis, up * .3, ax); for (const n of S) P(B[n], up * .7 / 3, ax); P(B.neck_01, -up * .3, ax); P(B.Head, -up * .3, ax); } // el clip va muy echado adelante: se endereza al trotar
  P(B.neck_01, lean * .35, ax); P(B.Head, lean * .45, ax); P(B.Head, yaw * .8, UP); P(B.Head, -bk * .7, fw);
  // cadera: al andar sube sobre la pierna que apoya; al correr se hunde ahí y flota entre pasos
  const hip = V3().setFromMatrixPosition(B.thigh_l.matrixWorld).y * .5 + V3().setFromMatrixPosition(B.thigh_r.matrixWorld).y * .5, bob = Math.cos(t1 * 2 * (ph - du / 2)) * m(.016, -.032, -.042) * a; let hw = hf + leg * (m(.955, .925, .905) - .03 * er) + bob; if (rr > 0) { const [A, C, t] = at(T.hip, ph); hw += (T.hm + T.sink + (A + (C - A) * t - T.hm) * (.6 + .35 * sp) - .01 - hw) * rr; } const hy = o.y + hw * s;
  R.model.position.y += (hy - hip) * w; R.root.updateMatrixWorld(true);
  for (const [n, sg] of [['l', 1], ['r', -1]]) {
    const p = frac(ph + (sg > 0 ? 0 : .5)), F = B['foot_' + n], T = B['thigh_' + n], C = B['calf_' + n]; let z, y, pi, toe = 0;
    if (p < du) { const u = p / du; z = ran * (fr - u); const hl = st(.5, 1, u); pi = m(.3, .1, -.06) * (1 - st(0, .22, u)) - m(.62, .8, .92) * hl * a; toe = -pi * hl; y = Math.max(0, Math.sin(-pi)) * D.fl * .95; }
    else { const u = (p - du) / (1 - du), e = u * u * (3 - 2 * u), g = m(.62, .8, .92) * a, o0 = Math.sin(g) * D.fl * .95; z = ran * (fr - 1 + (e * .85 + u * .15)) + Math.sin(Math.PI * u) * m(.02, .06, .12); y = o0 * (1 - st(0, .5, u)) + Math.pow(Math.sin(Math.PI * Math.pow(u, m(.8, .72, .7))), 1.25) * m(.085, .30, .44) * a; pi = -(g + m(.1, .55, .75) * Math.sin(Math.PI * Math.min(1, u * 1.7)) * a) * (1 - st(.25, .85, u)) + m(.3, .1, -.06) * st(.6, 1, u) * a; }
    let X = -sg * m(.1, .075, .05), F2 = null; if (rr > 0) { F2 = pie(D.run, n, p, L, .78 + .22 * sp, hf, R.sole.l[1]); X += (-F2.x - X) * rr; z += (F2.z - z) * rr; y += (F2.y - hf - y) * rr; }
    const t = R.axis(X, 0, z, V3()).multiplyScalar(s).add(o); const gy = suelo ? clamp(suelo(t.x, t.z) - o.y, -.3, .3) : 0; t.y = o.y + gy * (p < du ? 1 : .8) + (hf + y) * s;
    F2 ? R.dobla(-sg * .16 * (1 - rr * .5) - F2.kn.x * 4 * rr, .1 * (1 - rr) + F2.kn.y * 4 * rr, 1 - rr * .5 + F2.kn.z * 4 * rr) : R.dobla(-sg * .16, .1, 1); const H = V3().setFromMatrixPosition(T.matrixWorld), dv = t.clone().sub(H), dl = dv.length(), M = leg * s; if (F2 && dl > M * .9) t.copy(H).addScaledVector(dv, M * (.9 + .085 * (1 - Math.exp(-(dl / M - .9) / .085))) / dl); // la pierna no llega a estirarse del todo: sin latigazo en la rodilla
    R.solve(T, C, F, t, w);
    F.matrixWorld.decompose(V3(), k, V3()); const meta = Y.clone(); meta.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, pi)).multiply(D.foot[n]); if (F2) meta.slerp(qb.copy(Y).multiply(F2.w), rr); q.copy(k).slerp(meta, w); R.rotW(F, q.multiply(k.invert())); if (toe) P(B['ball_' + n], toe * w0, ax);
  }
  // brazo libre: codo doblado al correr, suelto al andar; va al contrario que su pierna
  const wl = w0 * (1 - lh); if (wl > .02) { const f = -Math.cos(t1 * (ph - .04)) * a, pel = V3().setFromMatrixPosition(B.pelvis.matrixWorld), g = R.axis(-m(.3, .27, .25) + Math.max(0, f) * m(.03, .13, .15), m(-.02, .2, .26) + f * m(.02, .13, .2) + Math.abs(f) * m(.03, .02, .02), m(.05, .12, .14) + f * m(.2, .24, .31), V3()).multiplyScalar(s).add(pel); R.dobla(-.45, -.35, -1); R.solve(B.upperarm_l, B.lowerarm_l, B.hand_l, g, wl); R.grip('l', null, wl * m(.25, .55, .75)); }
  if (rr > 0) R.grip('l', null, w * rr * .7);
}

// ---- Cómo se lleva cada arma: [andando, trotando, esprintando]. g mano respecto a la pelvis, d hacia dónde apunta, br cuánto bracea,
// ca cuánto manda el brazo del clip, na cuánto sigue el arma a la muñeca, hom si descansa en el hombro
const UNA = (o = {}) => [{ g: [.33, -.02, .08], d: [.16, -.5, .85], br: .5 }, { g: [.32, .04, .1], d: [.42, .42, .8], br: .6, ca: .85, na: .35, ...o }, { g: [.32, .08, .1], d: [.45, .45, .77], br: .8, ca: 1, na: .35, ...o }];
const HOMBRO = [{ g: [.25, .24, .27], d: [.05, .7, -.7], br: .12, hom: 1 }, { g: [.25, .22, .33], d: [.05, .68, -.72], br: .16, hom: 1 }, { g: [.24, .22, .36], d: [.05, .6, -.79], br: .2, hom: 1 }];
const LLEVA = {
  espada: UNA(), estoque: UNA(), hacha: UNA(), corta: UNA({ na: .6 }), honda: UNA({ d: [.3, -.75, .55], na: 0 }), cadena: UNA({ d: [.25, -.75, .5], na: 0 }),
  lanza: [{ g: [.34, .0, .06], d: [.03, .3, .95], br: .35 }, { g: [.36, .0, .0], d: [.06, .1, .99], br: .5 }, { g: [.36, .02, -.02], d: [.07, .04, 1], br: .6 }],
  vara: HOMBRO, pesada: HOMBRO, guadana: HOMBRO,
};
export function lleva(set, v) {
  const K = LLEVA[set] || LLEVA.espada, a = v < 2.2 ? 0 : v < 4.3 ? st(2.2, 3.6, v) : 1 + st(4.8, 6.6, v), i = Math.min(1, Math.floor(a)), t = a - i, A = K[i], C = K[i + 1], l = (x = 0, y = 0) => x + (y - x) * t; return { g: A.g.map((x, j) => l(x, C.g[j])), d: A.d.map((x, j) => l(x, C.d[j])), tw: 0, p: 0, lh: 0, br: l(A.br, C.br), ca: l(A.ca, C.ca), na: l(A.na, C.na), hom: l(A.hom, C.hom) };
}
// el braceo se suma después de suavizar la postura; el arma llega un poco tarde y cabecea con cada pisada
export function bracea(c, ph, v, br, w, K = {}) {
  const m = mix(v), a = clamp(v / 1.6, 0, 1) * w, f = Math.cos(Math.PI * 2 * (ph - .04)) * br * a, l = Math.cos(Math.PI * 2 * (ph - .15)) * br * a, h = Math.cos(Math.PI * 4 * (ph - .12)) * a, k = w * corre(v);
  return { ...c, ca: (K.ca || 0) * k, na: K.na || 0, hom: (K.hom || 0) * w, g: [c.g[0] - Math.max(0, f) * m(.02, .09, .11), c.g[1] + f * m(.02, .1, .15) + h * m(.006, .018, .022), c.g[2] + f * m(.2, .22, .28)], d: [c.d[0] + l * m(.03, .07, .08), c.d[1] + l * m(.1, .1, .1) + h * m(.012, .04, .05), c.d[2]] };
}

