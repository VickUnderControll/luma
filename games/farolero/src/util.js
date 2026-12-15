import * as THREE from 'three';
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const turn = (a, b, max) => a + clamp(angDiff(a, b), -max, max);
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Distancia mínima entre los segmentos p1-q1 y p2-q2; deja en `out` el punto del primero
const d1 = V3(), d2 = V3(), r = V3(), c1 = V3(), c2 = V3();
export function segSeg(p1, q1, p2, q2, out) {
  d1.subVectors(q1, p1); d2.subVectors(q2, p2); r.subVectors(p1, p2);
  const a = d1.lengthSq() || 1e-9, e = d2.lengthSq() || 1e-9, f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  c1.copy(p1).addScaledVector(d1, s); c2.copy(p2).addScaledVector(d2, t);
  if (out) out.copy(c1);
  return c1.distanceTo(c2);
}
// Las hojas pegadas a la cámara se deshacen en puntos para no tapar el combate
// `foe`: el enemigo visto desde la cámara; las hojas que quedan por medio se aclaran para no perderlo de vista
export const foe = { value: { x: 0, y: 0, z: -1, w: 0 } };
export const nearFade = (s) => { s.uniforms.uFoe = foe; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uFoe;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nfloat nd=length(vViewPosition), nk=smoothstep(2.2,4.6,nd); if(uFoe.w>0.){ float ft=-dot(vViewPosition,uFoe.xyz)/dot(uFoe.xyz,uFoe.xyz); if(ft>0.&&ft<1.) nk=min(nk,mix(1.,.08+.92*smoothstep(1.1,2.3,length(vViewPosition+uFoe.xyz*ft)),uFoe.w)); } if(nk<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>nk) discard;'); };
