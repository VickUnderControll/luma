// Coches y contenedores generados por código
import * as THREE from 'three';
import CARS3D from './cars.json';
const { PI } = Math;

// Carrocerías de tools/make_cars.py; frente hacia -z, en metros
export function car(kind, color) {
  const d = CARS3D[kind], g = new THREE.BufferGeometry(), at = (n, a, k, s) => g.setAttribute(n, new THREE.BufferAttribute(Float32Array.from(a, (v) => v / k), s));
  at('position', d.p, 1000, 3); at('normal', d.n, 127, 3); at('uv', d.u, 8192, 2); const c = new Float32Array(d.p.length); for (let i = 0; i < c.length; i += 3) c.set(color.map((v) => v * .8), i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(d.i); return g;
}
export function containers(add, gy) { // soterrados de acero, iglúes, papel y poste de hormigón al norte de la caseta
  const box = (m, x, y, z, w, h, d, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(m, g, c); };
  box('col', -5.1, gy + .03, -17.75, 6.6, .06, 1.25, [.42, .41, .39]);
  for (const x of [-7.4, -5.8, -4.2, -2.6]) {
    const s = new THREE.Shape(); s.moveTo(-.36, 0); s.lineTo(.36, 0); s.lineTo(.36, .78); s.quadraticCurveTo(.34, .98, .14, 1.0); s.lineTo(-.2, 1.08); s.quadraticCurveTo(-.36, 1.08, -.36, .92); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .78, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }); g.translate(0, 0, -.39); g.rotateY(PI / 2); g.translate(x, gy + .06, -17.75); add('steel', g); box('rub', x, gy + .8, -18.13, .5, .02, .02);
  }
  const igloo = (x, z, c) => { const p = [[.66, 0], [.72, .1], [.74, .5], [.7, .95], [.56, 1.32], [.34, 1.55], [.12, 1.63], [0, 1.64]], g = new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 32); g.translate(x, gy + .02, z); add('plast', g, c);
    for (const a of [PI, 0]) { const t = new THREE.TorusGeometry(.15, .035, 8, 22), d = new THREE.CircleGeometry(.15, 20); for (const [q, m, cc] of [[t, 'plast', c.map((v) => v * .6)], [d, 'rub']]) { q.rotateX(-.5); q.translate(0, 1.24, .63); q.rotateY(a); q.translate(x, gy, z); add(m, q, cc); } }
    const h = new THREE.TorusGeometry(.09, .015, 6, 16); h.translate(x, gy + 1.72, z); add('steel', h); };
  igloo(-6.6, -16.3, [.02, .16, .08]); igloo(.7, -16.6, [.5, .36, .05]);
  box('plast', 1.1, gy + .72, -18.2, 1.5, 1.4, 1.1, [.55, .56, .54]); box('plast', 1.1, gy + 1.47, -18.2, 1.6, .12, 1.2, [.62, .62, .6]); box('rub', 1.1, gy + 1.22, -18.76, 1, .16, .03); box('plast', 1.1, gy + .85, -18.76, 1.2, .4, .02, [.05, .16, .34]);
  { const g = new THREE.CylinderGeometry(.11, .19, 9, 14); g.translate(-10.4, gy + 4.4, -17.6); add('col', g, [.36, .32, .27]); box('col', -10.4, gy + .04, -17.6, .6, .1, .6, [.2, .18, .16]); box('steel', -10.4, gy + 8.95, -17.1, .28, .12, 1.1); }
}
