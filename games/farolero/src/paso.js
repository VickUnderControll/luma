// El paso: andar, trotar y esprintar sin clips. La zancada sale de la velocidad de verdad, así que el pie que apoya no resbala.
import * as THREE from 'three';
import { V3, clamp } from './util.js';

const UP = V3(0, 1, 0), S = ['spine_01', 'spine_02', 'spine_03'], BASE = ['pelvis', ...S, 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'ball_l', 'ball_r'];
const q = new THREE.Quaternion(), k = new THREE.Quaternion(), Y = new THREE.Quaternion(), ax = V3(), fw = V3();
const mix = (v) => { const a = clamp((v - 1.6) / 2.7, 0, 1), b = clamp((v - 4.3) / 3, 0, 1); return (x, y, z) => { const p = x + (y - x) * a; return p + (z - p) * b; }; }; // andar 1,6 · trote 4,3 · esprint 7,3
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, frac = (x) => x - Math.floor(x);
export const zancada = (v) => (v < 1.6 ? .5 + v * .45 : mix(v)(1.22, 2.55, 3.55)); // metros por ciclo de dos pasos

function prepara(R) {
  const B = R.bones, D = R.paso = { base: BASE.map((n) => [B[n], B[n].quaternion.clone()]).filter(([o]) => o), foot: {} };
  R.model.traverse((o) => { if (!o.isSkinnedMesh || D.l1) return; const K = o.skeleton, M = (n) => K.boneInverses[K.bones.findIndex((x) => x.name === n)].clone().invert(), p = (n) => V3().setFromMatrixPosition(M(n)); D.l1 = p('thigh_l').distanceTo(p('calf_l')); D.l2 = p('calf_l').distanceTo(p('foot_l')); for (const n of ['l', 'r']) { D.foot[n] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(M('foot_' + n))); D.fl = p('foot_l').distanceTo(p('ball_l')); } });
}
// la postura de partida es la de reposo del esqueleto, no la del último clip: hay que tomarla antes de animar nada
export const preparaPaso = prepara;

// ph fase del ciclo · v velocidad · w peso · bank inclinación en la curva · er 1 erguido (fijado o en guardia) · lh cuánto agarra la izquierda el arma
export function paso(R, { ph, v, w, rev = 1, bank = 0, er = 0, lh = 0, suelo }) {
  if (w < .01) return; const D = R.paso, B = R.bones, s = R.scale, o = R.root.position, m = mix(v), a = clamp(v / 1.6, 0, 1), L = zancada(v), du = m(.6, .33, .24), ran = L * du, fr = m(.47, .39, .33), hf = R.sole.l[0], leg = D.l1 + D.l2, t1 = Math.PI * 2;
  for (const [b, r] of D.base) b.quaternion.slerp(r, w); R.root.updateMatrixWorld(true); R.axis(1, 0, 0, ax); R.axis(0, 0, 1, fw); Y.setFromAxisAngle(UP, R.root.rotation.y);
  const c = Math.cos(t1 * (ph - .02)), yaw = -c * m(.10, .16, .2) * a * w, roll = Math.sin(t1 * (ph - du / 2) + Math.PI / 2) * m(.035, .05, .045) * a * w, lean = m(.07, .36, .58) * (1 - .6 * er) * (rev < 0 ? -.35 : 1) * a * w, bk = bank * w;
  const P = (b, u, x) => R.rotW(b, q.setFromAxisAngle(x, u)); // c>0: pierna izquierda delante
  P(B.pelvis, yaw, UP); P(B.pelvis, -lean * .45, ax); P(B.pelvis, roll + bk * .6, fw);
  for (const n of S) { P(B[n], -yaw * .62, UP); P(B[n], -lean * .2, ax); P(B[n], (bk * .4 - roll * 1.3) / 3, fw); }
  P(B.neck_01, lean * .35, ax); P(B.Head, lean * .45, ax); P(B.Head, yaw * .8, UP); P(B.Head, -bk * .7, fw);
  // cadera: al andar sube sobre la pierna que apoya; al correr se hunde ahí y flota entre pasos
  const hip = V3().setFromMatrixPosition(B.thigh_l.matrixWorld).y * .5 + V3().setFromMatrixPosition(B.thigh_r.matrixWorld).y * .5, bob = Math.cos(t1 * 2 * (ph - du / 2)) * m(.016, -.032, -.042) * a, hy = o.y + (hf + leg * (m(.955, .925, .905) - .03 * er) + bob) * s;
  R.model.position.y += (hy - hip) * w; R.root.updateMatrixWorld(true);
  for (const [n, sg] of [['l', 1], ['r', -1]]) {
    const p = frac(ph + (sg > 0 ? 0 : .5)), F = B['foot_' + n], T = B['thigh_' + n], C = B['calf_' + n]; let z, y, pi, toe = 0;
    if (p < du) { const u = p / du; z = ran * (fr - u); const hl = st(.5, 1, u); pi = m(.3, .1, -.06) * (1 - st(0, .22, u)) - m(.62, .8, .92) * hl * a; toe = -pi * hl; y = Math.max(0, Math.sin(-pi)) * D.fl * .95; }
    else { const u = (p - du) / (1 - du), e = u * u * (3 - 2 * u), g = m(.62, .8, .92) * a, o0 = Math.sin(g) * D.fl * .95; z = ran * (fr - 1 + (e * .85 + u * .15)) + Math.sin(Math.PI * u) * m(.02, .06, .12); y = o0 * (1 - st(0, .5, u)) + Math.pow(Math.sin(Math.PI * Math.pow(u, m(.8, .72, .7))), 1.25) * m(.085, .30, .44) * a; pi = -(g + m(.1, .55, .75) * Math.sin(Math.PI * Math.min(1, u * 1.7)) * a) * (1 - st(.25, .85, u)) + m(.3, .1, -.06) * st(.6, 1, u) * a; }
    const t = R.axis(-sg * m(.1, .075, .05), 0, z, V3()).multiplyScalar(s).add(o); const gy = suelo ? clamp(suelo(t.x, t.z) - o.y, -.3, .3) : 0; t.y = o.y + gy * (p < du ? 1 : .8) + (hf + y) * s;
    R.axis(-sg * .16, .1, 1, V3()); R.dobla(-sg * .16, .1, 1); R.solve(T, C, F, t, w);
    F.matrixWorld.decompose(V3(), k, V3()); const meta = Y.clone(); meta.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, pi)).multiply(D.foot[n]); q.copy(k).slerp(meta, w); R.rotW(F, q.multiply(k.invert())); if (toe) P(B['ball_' + n], toe * w, ax);
  }
  // brazo libre: codo doblado al correr, suelto al andar; va al contrario que su pierna
  const wl = w * (1 - lh); if (wl > .02) { const f = -Math.cos(t1 * (ph - .04)) * a, pel = V3().setFromMatrixPosition(B.pelvis.matrixWorld), g = R.axis(-m(.3, .27, .25) + Math.max(0, f) * m(.03, .13, .15), m(-.02, .2, .26) + f * m(.02, .13, .2) + Math.abs(f) * m(.03, .02, .02), m(.05, .12, .14) + f * m(.2, .24, .31), V3()).multiplyScalar(s).add(pel); R.dobla(-.45, -.35, -1); R.solve(B.upperarm_l, B.lowerarm_l, B.hand_l, g, wl); R.grip('l', null, wl * m(.25, .55, .75)); }
}

// ---- Cómo se lleva cada arma: [andando, trotando, esprintando]. g mano respecto a la pelvis, d hacia dónde apunta, br cuánto bracea
const BAJA = [{ g: [.33, -.02, .08], d: [.16, -.5, .85], br: .5 }, { g: [.35, .08, .0], d: [.26, -.34, -.9], br: .62 }, { g: [.34, .12, -.06], d: [.26, -.1, -.96], br: .85 }];
const HOMBRO = [{ g: [.24, .27, .24], d: [.1, .7, -.7], br: .12 }, { g: [.24, .28, .25], d: [.13, .68, -.72], br: .2 }, { g: [.23, .29, .26], d: [.15, .6, -.79], br: .28 }];
const LLEVA = {
  espada: BAJA, estoque: BAJA, hacha: [{ g: [.33, -.02, .06], d: [.14, -.28, .95], br: .4 }, ...BAJA.slice(1)],
  corta: [{ g: [.32, -.02, .06], d: [.1, -.35, .93], br: .8 }, { g: [.29, .2, .12], d: [.2, .35, .92], br: 1 }, { g: [.27, .25, .14], d: [.2, .5, .84], br: 1.1 }],
  honda: [{ g: [.32, -.02, .05], d: [.1, -.98, .1], br: .8 }, { g: [.3, .16, .1], d: [.15, -.92, -.3], br: .9 }, { g: [.28, .22, .1], d: [.15, -.8, -.55], br: 1 }],
  cadena: [{ g: [.36, .02, .1], d: [.25, -.62, .7], br: .4 }, { g: [.36, .08, 0], d: [.2, -.7, -.5], br: .5 }, { g: [.36, .12, -.04], d: [.2, -.6, -.75], br: .7 }],
  lanza: [{ g: [.34, .0, .06], d: [.03, .3, .95], br: .35 }, { g: [.35, .04, .04], d: [.04, .2, .98], br: .5 }, { g: [.35, .06, .02], d: [.05, .12, .99], br: .65 }],
  vara: HOMBRO, pesada: HOMBRO, guadana: HOMBRO,
};
export function lleva(set, v) {
  const K = LLEVA[set] || BAJA, a = v < 2.2 ? 0 : v < 4.3 ? st(2.2, 3.6, v) : 1 + st(4.8, 6.6, v), i = Math.min(1, Math.floor(a)), t = a - i, A = K[i], C = K[i + 1], l = (x, y) => x + (y - x) * t; return { g: A.g.map((x, j) => l(x, C.g[j])), d: A.d.map((x, j) => l(x, C.d[j])), tw: 0, p: 0, lh: 0, br: l(A.br, C.br) };
}
// el braceo se suma después de suavizar la postura; el arma llega un poco tarde y cabecea con cada pisada
export function bracea(c, ph, v, br, w) {
  const m = mix(v), a = clamp(v / 1.6, 0, 1) * w, f = Math.cos(Math.PI * 2 * (ph - .04)) * br * a, l = Math.cos(Math.PI * 2 * (ph - .15)) * br * a, h = Math.cos(Math.PI * 4 * (ph - .12)) * a;
  return { ...c, g: [c.g[0] - Math.max(0, f) * m(.02, .09, .11), c.g[1] + f * m(.02, .1, .15) + h * m(.006, .018, .022), c.g[2] + f * m(.2, .22, .28)], d: [c.d[0] + l * m(.03, .07, .08), c.d[1] + l * m(.1, .16, .2) + h * m(.012, .04, .05), c.d[2]] };
}
