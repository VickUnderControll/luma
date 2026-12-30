// Movimientos de un animador (Quaternius, CC0) para golpes fuertes, desvíos y remates: se leen a cualquier ritmo y mandan sobre todo el cuerpo
import * as THREE from 'three';
import { V3, clamp } from './util.js';
import { B, C, D } from './esgrima.datos.js';

const NB = B.length, RAW = (() => { const s = atob(D), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); })();
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), p0 = V3(), p1 = V3();
export const dura = (n) => (C[n][0] - 1) / 30;
const gira = (n, f, b, q) => { const o = C[n][1] / 2 + (f * NB + b) * 4; return q.set(RAW[o] / 32767, RAW[o + 1] / 32767, RAW[o + 2] / 32767, RAW[o + 3] / 32767); };
// cadera en el espacio del clip: x izquierda, y arriba, z delante
export function cadera(n, u, out = V3()) { const N = C[n][0], x = clamp(u * 30, 0, N - 1), f = Math.min(N - 2, Math.floor(x)), t = x - f, o = C[n][1] / 2 + N * NB * 4 + f * 3; return out.set(RAW[o] + (RAW[o + 3] - RAW[o]) * t, RAW[o + 1] + (RAW[o + 4] - RAW[o + 1]) * t, RAW[o + 2] + (RAW[o + 5] - RAW[o + 2]) * t).divideScalar(8000); }
// pone el clip `n` en el segundo `u` con peso `w`; `z` es lo que ya ha avanzado el personaje por su cuenta
export function pon(R, n, u, w, z = 0) {
  if (w < .005) return; const N = C[n][0], x = clamp(u * 30, 0, N - 1), f = Math.min(N - 2, Math.floor(x)), t = x - f;
  for (let i = 0; i < NB; i++) { const b = R.bones[B[i]]; if (!b) continue; gira(n, f, i, qa).slerp(gira(n, f + 1, i, qb), t).normalize(); b.quaternion.slerp(qa, w); }
  R.root.updateMatrixWorld(true); const c = cadera(n, u, p0), g = R.axis(-c.x, c.y, c.z - z, V3()).multiplyScalar(R.scale * R.root.scale.y).add(R.root.position), h = p1.setFromMatrixPosition(R.bones.pelvis.matrixWorld), d = g.sub(h).multiplyScalar(w / R.root.scale.y); d.applyAxisAngle(V3(0, 1, 0), -R.root.rotation.y); R.model.position.add(d); R.root.updateMatrixWorld(true);
}

const ss = (u) => u * u * (3 - 2 * u), lin = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1); };
const ritmo = new WeakMap();
// el reloj del clip pasa por todas las claves sin frenar en seco en ninguna (hermite monótona)
function reloj(K, t) {
  let m = ritmo.get(K); if (!m) { const d = K.slice(1).map((e, i) => (e[1] - K[i][1]) / (e[0] - K[i][0])); m = K.map((e, i) => (i === 0 ? d[0] * .6 : i === d.length ? d[i - 1] * .6 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); ritmo.set(K, m); }
  const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const w = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / w, c = u * u * (3 - 2 * u); return K[i][1] * (1 - c) + m[i] * w * (u * u * u - 2 * u * u + u) + K[i + 1][1] * c + m[i + 1] * w * (u * u * u - u * u);
}

// Un movimiento es { T: [[clip, [[segundo, segundo del clip]…], fundido]…], lh: mano izquierda en el mango, ap: [[t, peso]…] apuntar de frente, pi: peso de las piernas, f: entrada }
const PIERNA = /^(thigh|calf|foot|ball)/;
export class Esgrima {
  constructor(R) { this.R = R; this.M = null; this.s = null; this.f = { l: { o: V3() }, r: { o: V3() } }; }
  foto(d) { const R = this.R, o = R.root; this.s = B.map((n) => R.bones[n]?.quaternion.clone()); this.sp = V3().setFromMatrixPosition(R.bones.pelvis.matrixWorld).sub(o.position).applyAxisAngle(V3(0, 1, 0), -o.rotation.y); this.ts = 0; this.td = d; }
  empieza(M) {
    this.foto(M.f || .12); this.M = M; this.qh = null; this.ql = [this.R.bones.upperarm_l.quaternion.clone(), this.R.bones.lowerarm_l.quaternion.clone()]; for (const n of ['l', 'r']) { const F = this.f[n]; F.L = V3().setFromMatrixPosition(this.R.bones['foot_' + n].matrixWorld); F.o.set(0, 0, 0); F.on = true; F.p = null; F.no = 0; }
  }
  sal(d = .22) { if (!this.M) return; this.foto(d); this.M = null; }
  // después de la postura normal y antes de colocar el arma; `hi` es dónde acaba el arma y `en` un punto al que agarrarse con la izquierda
  pon(t, dt, hi = 1.15, en, we = 0) {
    const R = this.R, M = this.M, o = R.root.position, s = R.scale * R.root.scale.y; if (!M && !this.s) return;
    if (M) {
      const pi = M.pi ?? 1, Q = pi < 1 && B.map((n) => (n === 'pelvis' || PIERNA.test(n) ? R.bones[n].quaternion.clone() : null)), pe = pi < 1 && V3().setFromMatrixPosition(R.bones.pelvis.matrixWorld);
      let cur = 0, u = 0; M.T.forEach(([n, K, f = .12], i) => { if (i && t < K[0][0]) return; const x = reloj(K, t), z = cadera(n, x, V3()).z; pon(R, n, x, i ? ss(clamp((t - K[0][0]) / f, 0, 1)) : 1, z + .06); cur = i; u = z; }); if (Q) { B.forEach((n, i) => { if (Q[i]) R.bones[n].quaternion.slerp(Q[i], (1 - pi) * (i ? 1 : .6)); }); R.root.updateMatrixWorld(true); p1.setFromMatrixPosition(R.bones.pelvis.matrixWorld); R.model.position.add(pe.sub(p1).multiplyScalar((1 - pi) / R.root.scale.y).applyAxisAngle(V3(0, 1, 0), -R.root.rotation.y)); R.root.updateMatrixWorld(true); } R.plant(); this.pies(dt, cur, u);
    }
    this.ts += dt; if (this.s) { // de la postura anterior a esta sin saltos
      const k = 1 - ss(clamp(this.ts / this.td, 0, 1)); if (k <= 0) this.s = null; else { B.forEach((n, i) => { if (this.s[i]) R.bones[n].quaternion.slerp(this.s[i], k); }); R.root.updateMatrixWorld(true); const p = p0.copy(this.sp).applyAxisAngle(V3(0, 1, 0), R.root.rotation.y).add(o), h = p1.setFromMatrixPosition(R.bones.pelvis.matrixWorld); p.sub(h).multiplyScalar(k / R.root.scale.y).applyAxisAngle(V3(0, 1, 0), -R.root.rotation.y); R.model.position.add(p); R.root.updateMatrixWorld(true); R.plant(); }
    }
    if (!M) { R.grip('r', null, 1); return; }
    const y = V3(), z = V3(), H = R.bones.hand_r, h = V3().setFromMatrixPosition(H.matrixWorld), wa = M.ap ? lin(M.ap, t) : 0, Y = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R.root.rotation.y), qm = new THREE.Quaternion(); let ch = false;
    if (wa > .01 && this.qh) { H.matrixWorld.decompose(V3(), qm, V3()); const q = Y.clone().multiply(this.qh), k = qm.clone().slerp(q, wa); R.rotW(H, k.multiply(qm.invert())); } // al apuntar, la muñeca sigue desde donde estaba: nunca se da la vuelta
    R.handAxes('r', y, z);
    if (wa > .01) { y.lerp(R.axis(-.03, M.al ?? .06, 1, V3()).normalize(), wa * wa).normalize(); ch = true; }
    { const m = (o.y + .05 - h.y) / (hi * s); if (y.y < m && m < .9) { const g = Math.hypot(y.x, y.z) || 1e-3, q = Math.sqrt(1 - m * m); y.set(y.x / g * q, m, y.z / g * q); ch = true; } } // el arma roza el suelo, no lo atraviesa
    R.grip('r', ch ? y : null, 1); H.matrixWorld.decompose(V3(), qm, V3()); this.qh = Y.invert().multiply(qm); R.handAxes('r', y, z);
    if (M.lh) { const g = h.clone().addScaledVector(y, -.34 * s), S = V3().setFromMatrixPosition(R.bones.upperarm_l.matrixWorld), d = S.distanceTo(g), w = this.lw = clamp((this.lw || 0) + clamp(clamp((.62 * s - d) / (.12 * s), 0, 1) * M.lh - (this.lw || 0), -5 * dt, 5 * dt), 0, 1); if (w > .01) { R.arm('l', g, w); R.grip('l', y, w); } } else this.lw = 0;
    { const I = [R.bones.upperarm_l, R.bones.lowerarm_l], mx = 24 * dt; if (this.ql && M.lh) I.forEach((b, i) => { const g = this.ql[i].angleTo(b.quaternion); if (g > mx) { b.quaternion.copy(this.ql[i].slerp(b.quaternion, mx / g)); b.updateWorldMatrix(false, true); } }); this.ql = I.map((b) => b.quaternion.clone()); } // la izquierda nunca da un tirón al agarrar o soltar
    if (en && we > .02) { R.dobla(-.8, -.6, -.2); R.solve(R.bones.upperarm_l, R.bones.lowerarm_l, R.bones.hand_l, en, we); R.grip('l', null, we * .55); }
  }
  // el pie que apoya se queda clavado en el suelo aunque el cuerpo avance más o menos que en el clip; si se queda atrás, da un paso
  pies(dt, cur, z) {
    const R = this.R, o = R.root.position, s = R.scale * R.root.scale.y, fw = R.axis(0, 0, 1, V3());
    for (const n of ['l', 'r']) {
      const F = this.f[n], J = R.bones['foot_' + n], T = R.bones['thigh_' + n], K = R.bones['calf_' + n], p = V3().setFromMatrixPosition(J.matrixWorld), c = V3().subVectors(p, o).applyAxisAngle(V3(0, 1, 0), -R.root.rotation.y); c.z += z * s;
      const v = F.p && F.cur === cur ? Math.hypot(c.x - F.p.x, c.z - F.p.z) / Math.max(dt, 1e-3) : F.v || 0; F.v = v; F.p = c; F.cur = cur; const toca = c.y - R.sole[n][0] * s < .2 * s && v < .7; F.no -= dt;
      if (F.on) { F.o.subVectors(F.L, p).setY(0); const H = V3().setFromMatrixPosition(T.matrixWorld), L = Math.hypot(F.L.x - H.x, F.L.z - H.z); if (!toca || L > .78 * s || F.o.length() > .7 * s) { F.on = false; F.no = .1; } } else { F.o.multiplyScalar(Math.exp(-15 * dt)); if (toca && F.no < 0 && F.o.length() < .08) { F.on = true; F.L = p.clone().add(F.o); } }
      const l = F.o.length(); if (l < .003) continue; const g = p.clone().add(F.o); if (!F.on) g.y += Math.min(.13, l * .4) * s; const q = new THREE.Quaternion(), k = new THREE.Quaternion(), a = V3().setFromMatrixPosition(T.matrixWorld), e = V3().setFromMatrixPosition(K.matrixWorld).sub(a.add(p).multiplyScalar(.5)).addScaledVector(fw, .16 * s).applyAxisAngle(V3(0, 1, 0), -R.root.rotation.y);
      J.matrixWorld.decompose(V3(), q, V3()); R.dobla(-e.x, e.y, e.z); R.solve(T, K, J, g, 1); J.matrixWorld.decompose(V3(), k, V3()); R.rotW(J, q.multiply(k.invert()));
    }
  }
}

// ---- Golpes fuertes: tres seguidos distintos por arma. [clip, ritmo]; `on` es cuando corta de verdad
const DOS = { pesada: 1, lanza: 1, guadana: 1, vara: 1, cadena: 0 }, esc = (K, q) => K.map(([t, u]) => [t * q, u]);
// tajo de arriba abajo, revés girando y salto con remate
const TAJO = (a, b, d) => [['ataque', [[0, .1], [a * .42, .25], [a * .86, .335], [a, .372], [b, .475], [b + (d - b) * .42, .74], [d, .97]]]];
const REVES = (a, b, d) => [['b', [[0, .1], [a * .85, .19], [a, .207], [b, .305], [b + (d - b) * .35, .42], [d, .5]]], ['bRec', [[b + (d - b) * .35, .12], [d, .62]], .2]];
const SALTO = (a, b, d) => [['c', [[0, .05], [a * .3, .2], [a * .85, .56], [a, .605], [b, .715], [b + (d - b) * .45, 1.1], [d, 1.55]]]];
const ALZA = (a, b, d) => [['a', [[0, 0], [a * .45, .13], [a * .88, .19], [a, .205], [b, .285], [b + (d - b) * .4, .41]]], ['aRec', [[b + (d - b) * .4, .08], [d, .62]], .16]];
const CARGA = (a, b, d) => [['dash', [[0, .03], [a * .7, .21], [a, .272], [b, .36], [b + (d - b) * .5, .62], [d, 1.12]]]];
const FONDO = (a, b, d) => [['dash', [[0, .06], [a * .55, .2], [a * .85, .24]]], ['ataque', [[a * .55, .33], [a, .37], [a + (b - a) * .45, .435], [b, .447], [b + (d - b) * .4, .47], [d, 1.02]], a * .35]];
const HONDO = (a, b, d) => [['gancho', [[0, .1], [a * .8, .205], [a, .235], [a + (b - a) * .5, .275], [b, .31], [d, .46]]], ['ganchoRec', [[b + (d - b) * .45, .1], [d, .55]], .2]];
const punta = (a, b, d) => [[0, 0], [a * .5, .6], [a * .85, 1], [b, 1], [b + (d - b) * .5, .3], [d, 0]];
const FORMA = { TAJO, REVES, SALTO, ALZA, CARGA, FONDO, HONDO };
export const CADENA = { // [forma, dur, on0, on1, avance en m, daño y brío respecto al primero]; el primero conserva los números de siempre
  espada: [['TAJO'], ['REVES', 1.1, .4, .54, 1, .85], ['SALTO', 1.55, .66, .82, 1.7, 1.2]], hacha: [['TAJO', 1.35, .6, .8], ['REVES', 1.2, .46, .62, 1, .85], ['SALTO', 1.65, .72, .9, 1.7, 1.2]],
  pesada: [['TAJO'], ['REVES', 1.35, .56, .74, .9, .85], ['SALTO', 1.9, .86, 1.04, 1.6, 1.2]], guadana: [['ALZA'], ['REVES', 1.25, .48, .66, 1, .85], ['SALTO', 1.7, .76, .94, 1.6, 1.2]],
  corta: [['CARGA', .98, .4, .6], ['ALZA', .84, .3, .44, 1.2, .85], ['SALTO', 1.3, .54, .7, 1.8, 1.2]], estoque: [['FONDO'], ['HONDO', .95, .36, .52, 1.2, .85], ['SALTO', 1.4, .58, .74, 1.8, 1.2]],
  lanza: [['FONDO'], ['REVES', 1.15, .44, .6, .9, .85], ['HONDO', 1.35, .56, .76, 1.8, 1.2]], vara: [null, ['REVES', 1.15, .44, .6, 1, .85], ['SALTO', 1.6, .7, .88, 1.6, 1.2]], cadena: [null, ['REVES', 1.25, .5, .66, 1, .85], ['SALTO', 1.7, .76, .94, 1.6, 1.2]],
};
// a partir del golpe fuerte de arms.js, los tres de la cadena (hv, hv2, hv3)
export function encadena(S, set) {
  const L = CADENA[set]; if (!L || !S.hv || S.hv2) return; const o = { ...S.hv }; L.forEach((c, i) => {
    const n = ['hv', 'hv2', 'hv3'][i], A = i ? { ...o, spin: undefined, wide: true, ev: undefined } : S.hv; S[n] = A; A.nh = ['hv2', 'hv3', 'hv'][i]; if (!c) return; const [F, d = A.dur, a = A.on[0], b = A.on[1], av, k = 1] = c; A.dur = d; A.on = [a, b]; if (!i && set === 'hacha') { A.spin = undefined; A.ev = undefined; }
    if (i) { A.push = [a * .35, b, av / (b - a * .35)]; A.dmg = Math.round(o.dmg * k); A.st = Math.round(o.st * k); if (o.ev) A.ev = a + (b - a) * .8; } else { const T = A.push[2] * (A.push[1] - A.push[0]), p0 = F === 'TAJO' ? a * .72 : a * .5; A.push = [p0, b, T / (b - p0)]; }
    A.esg = { T: FORMA[F](a, b, d), lh: DOS[set] || 0, ap: F === 'FONDO' || F === 'HONDO' ? punta(a, b, d) : null, f: i ? .13 : .15 };
  });
}

// ---- Desvío: el arma barre de abajo a la derecha hacia arriba a la izquierda y aparta el golpe
export const barre = (set) => ({ T: [['a', [[0, .2], [.06, .236], [.15, .256], [.29, .29], [.45, .4]]], ['aRec', [[.42, .1], [.74, .6]], .18]], lh: DOS[set] || 0, f: .06, pi: .55 });
export const desvia = (set) => ({ T: [['a', [[0, .262], [.08, .3], [.36, .43]]], ['aRec', [[.38, .06], [.74, .6]], .18]], lh: DOS[set] || 0, f: .05, pi: .75 });
// ---- Remates: estocada a fondo y tajo final; con arma de peso, golpe que lo dobla y mazazo
const FILO = { espada: 1, corta: 1, estoque: 1, lanza: 1 }, FIN = [[.72, .3], [.86, .35], [.93, .385], [1.04, .475], [1.22, .7], [1.42, .92]];
export const mata = (set, espalda) => (set in FILO ? {
  T: espalda ? [['cross', [[0, .06], [.24, .16], [.37, .3], [.8, .42]]], ['b', [[.72, .13], [.9, .2], [1.02, .305], [1.2, .42], [1.42, .5]], .16]] : [['gancho', [[0, .12], [.24, .205], [.37, .272], [.74, .335]]], ['ataque', FIN, .16]], ap: [[0, .3], [.2, 1], [.7, 1], [.86, 0], [1, 0]], al: .1, lh: set === 'lanza' ? 1 : 0, f: .12,
} : { T: [['a', [[0, .1], [.27, .19], [.33, .21], [.42, .285], [.62, .36]]], ['ataque', [[.56, .22], ...FIN.slice(1)], .18]], lh: 1, f: .12 });
// el que se queda abierto: el arma rebota, da un traspié y se vence
export const rebota = { T: [['rota', [[0, .03], [.14, .17], [.5, .45], [.95, .66]]]], f: .07 };
