// Árboles del pueblo: seis especies, cada una con versión de cerca y de lejos, repetidas por instancias.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { limb } from '../stage.js';
import { V3, rng, nearFade } from '../util.js';
import { useFar } from './material.js';

// especie: [radio de copa del modelo, altura]; 0 naranjo, 1 frondoso, 2 pino piñonero, 3 olivo, 4 palmera, 5 arbusto
export const SPEC = [[1.35, 3.7], [3.1, 7.8], [3.6, 9.5], [2.2, 4.1], [1.9, 9], [1, 1.5]];
const CELL = [[0, .5], [.5, .5], [0, 0], [.5, 0]]; // atlas: frondosa, olivo, pino, palma

function cards(list, cell) { // [centro, normal, tamaño, giro, tinte, dirección de la rama]
  const n = list.length, P = new Float32Array(n * 12), N = new Float32Array(n * 12), U = new Float32Array(n * 8), C = new Float32Array(n * 12), W = new Float32Array(n * 4), I = [], [u0, v0] = CELL[cell], q = new THREE.Quaternion(), zz = V3(0, 0, 1), v = V3();
  list.forEach(([p, nr, s, a, t, dir], i) => {
    if (dir) { const y = dir.clone().normalize(), x = V3().crossVectors(y, nr).normalize(), z = V3().crossVectors(x, y); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); } else { q.setFromUnitVectors(zz, nr); q.multiply(new THREE.Quaternion().setFromAxisAngle(zz, a)); }
    [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]].forEach(([x, y], k) => { v.set(x * s, (y - .12) * s, 0).applyQuaternion(q).add(p); const j = i * 4 + k; P.set([v.x, v.y, v.z], j * 3); N.set([nr.x, nr.y, nr.z], j * 3); U.set([u0 + (x + .5) * .5, v0 + y * .5], j * 2); C.set([t, t, t], j * 3); W[j] = y; }); const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 1)); g.setIndex(I); return g;
}
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function species(k, far, dens) {
  const R = rng(k * 71 + 5), W = [], L = [], [cr, H] = SPEC[k], K = far ? .2 * Math.max(.7, dens) : dens, big = far ? 1.95 : 1 / Math.sqrt(Math.max(.4, dens)), S = far ? 3 : 7, Rd = far ? 4 : 8;
  const wood = (p, a, b, c = [1, 1, 1]) => W.push(paint(limb(p, a, b, S, Rd, .08), c)), sph = () => { const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u); return V3(s * Math.cos(a), u, s * Math.sin(a)); };
  const puff = (c, rx, ry, n, s, up = .15) => { for (let i = 0; i < n; i++) { const d = sph(), r = .72 + .3 * R(), p = V3(c.x + d.x * rx * r, c.y + d.y * ry * r, c.z + d.z * rx * r), nr = V3(d.x / rx, d.y / ry + up / ry, d.z / rx).normalize(), t = .62 + .42 * (d.y * .5 + .5) + (R() - .5) * .16; L.push([p, nr.clone().lerp(sph(), .28).normalize(), s * (.8 + R() * .5) * big, R() * 6.283, t]); } };
  if (k === 0) { wood([V3(0, -.3, 0), V3(.03, .9, .02), V3(0, 1.75, 0)], .09, .075, [1.5, 1.5, 1.45]); if (!far) for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; wood([V3(0, 1.65, 0), V3(Math.cos(a) * .3, 2.05, Math.sin(a) * .3), V3(Math.cos(a) * .75, 2.5, Math.sin(a) * .75)], .05, .02); } puff(V3(0, 2.68, 0), cr * .86, .92, Math.round(230 * K), .62); if (!far) for (let i = 0; i < 26; i++) { const d = sph(), g = new THREE.IcosahedronGeometry(.045, 0); g.translate(d.x * cr * .95, 2.68 + d.y * .95, d.z * cr * .95); const h = mergeGeometries([g]); W.push(paint(h, [7, 2.2, .15])); } }
  if (k === 1) { wood([V3(0, -.3, 0), V3(.08, 1.5, .05), V3(-.04, 3, 0)], .19, .15); for (let i = 0; i < (far ? 3 : 6); i++) { const a = i * 1.05 + R() * .4, e = V3(Math.cos(a) * (1.4 + R() * .6), 4.7 + R() * 1.4, Math.sin(a) * (1.4 + R() * .6)); wood([V3(0, 2.7 + R() * .3, 0), V3(e.x * .4, 3.9, e.z * .4), e], .09, .025); puff(e, 1.35, 1.1, Math.round(46 * K * (far ? 2 : 1)), 1.05); } puff(V3(0, 5.6, 0), 1.7, 1.75, Math.round(110 * K), 1.1); }
  if (k === 2) { wood([V3(0, -.3, 0), V3(.18, 2.8, .1), V3(-.05, 6.4, 0)], .25, .16, [1.15, .95, .85]); for (let i = 0; i < (far ? 4 : 8); i++) { const a = i * .785 + R() * .3, r = 1.5 + R() * 1.2, e = V3(Math.cos(a) * r, 7.7 + R() * .5, Math.sin(a) * r); wood([V3(0, 5.8 + R() * .5, 0), V3(e.x * .45, 6.8, e.z * .45), e], .085, .03, [1.1, .92, .82]); puff(e.add(V3(0, .15, 0)), 1.25, .55, Math.round(30 * K * (far ? 1.7 : 1)), 1.05, .5); } puff(V3(0, 8.35, 0), 1.9, .75, Math.round(80 * K), 1.1, .6); }
  if (k === 3) { for (let i = 0; i < (far ? 1 : 3); i++) { const a = i * 2.1 + .5, e = V3(Math.cos(a) * .75, 2.1, Math.sin(a) * .75); wood([V3(Math.cos(a) * .1, -.3, Math.sin(a) * .1), V3(Math.cos(a + 1) * .2, .75, Math.sin(a + 1) * .2), e], .17, .07, [.8, .78, .75]); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + .3, e = V3(Math.cos(a) * 1.05, 2.6 + R() * .5, Math.sin(a) * 1.05); puff(e, 1.05, .85, Math.round(42 * K * (far ? 1.4 : 1)), .8); } puff(V3(0, 3, 0), 1.1, .95, Math.round(60 * K), .82); }
  if (k === 4) { // washingtonia: tronco alto que adelgaza, faldón de hojas secas y corona de abanicos bien separados
    wood([V3(0, -.3, 0), V3(.02, .5, 0), V3(.14, 4.6, .07), V3(-.05, 10, 0)], .3, .15, [1.0, .9, .8]); const T = V3(-.05, 10.05, 0), n = far ? 16 : 66; for (let i = 0; i < n; i++) { const a = i * 2.4, e = -1.05 + 2.3 * (i / n) + R() * .2, d = V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), dry = e < -.62, r = dry ? .25 : .72 + R() * .42, c = T.clone().addScaledVector(d, r), nr = V3(-Math.cos(a) * Math.sin(e), Math.cos(e), -Math.sin(a) * Math.sin(e)).normalize(); if (!far && !dry && i % 2) wood([T.clone(), T.clone().addScaledVector(d, r * .55), c.clone().addScaledVector(d, .12)], .022, .012, [.5, .8, .3]); if (!dry) d.y -= .22; L.push([c, nr, (far ? 2.1 : 1.3) * (.85 + R() * .3), 0, dry ? .42 : .72 + .4 * (i / n), d.normalize()]); } }
  if (k === 5) { puff(V3(0, .62, 0), .85, .62, Math.round(64 * K), .62); if (far) wood([V3(0, 0, 0), V3(0, .3, 0)], .03, .02); else wood([V3(0, -.1, 0), V3(.05, .3, 0), V3(0, .6, 0)], .04, .02); }
  for (const g of W) for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
  const w = W.map((g) => (g.index ? g.toNonIndexed() : g)); return { wood: mergeGeometries(w), leaf: cards(L, k === 3 ? 1 : k === 2 ? 2 : k === 4 ? 3 : 0) };
}

export class Plants {
  constructor(scene, { uT, sunDir, sunK, dens, bark, lite, shadowFar }) {
    const tx = new THREE.TextureLoader().load('town/ramas.png'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = lite ? 2 : 4; this.uT = uT;
    const lm = this.lm = new THREE.MeshStandardMaterial({ map: tx, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }); const wind = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 ip=instanceMatrix[3].xyz; float a=aW*.045+position.y*.006; transformed.x+=sin(uT*1.6+ip.x*1.3+position.y*1.7+position.z*2.)*a; transformed.z+=sin(uT*2.1+ip.z*1.9+position.x*2.3)*a; }'); };
    lm.onBeforeCompile = (s) => { wind(s); nearFade(s); s.uniforms.uSun = { value: sunDir }; s.uniforms.uSK = sunK;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLW;').replace('#include <project_vertex>', 'vLW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLW; uniform vec3 uSun; uniform float uSK;').replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);').replace('#include <emissivemap_fragment>', 'vec3 vd=normalize(vLW-cameraPosition); totalEmissiveRadiance+=(diffuseColor.rgb*.5+diffuseColor.rgb*diffuseColor.rgb*2.6)*vec3(1.2,1.05,.36)*(pow(max(dot(vd,uSun),0.),2.)*.85+.09)*uSK+diffuseColor.rgb*vec3(.10,.15,.26)*(.55+pow(max(dot(vd,uSun),0.),3.))*(1.-uSK);'); }; useFar(lm);
    this.dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tx, alphaTest: .42, side: THREE.DoubleSide }); this.dm.onBeforeCompile = wind;
    const wm = this.wm = bark.clone(); wm.vertexColors = true; useFar(wm); this.sets = [];
    for (let k = 0; k < 6; k++) for (const far of [0, 1]) { const g = species(k, far, dens), cap = far ? (k === 3 ? 420 : 160) : 46, mk = (geo, m, leaf) => { const im = new THREE.InstancedMesh(geo, m, cap); im.count = 0; im.frustumCulled = false; im.castShadow = !far; im.receiveShadow = true; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); if (leaf) im.customDepthMaterial = this.dm; im.name = 'arbol'; scene.add(im); return im; }; this.sets.push({ k, far, cap, n: 0, w: mk(g.wood, wm), l: mk(g.leaf, lm, true) }); }
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  begin() { for (const s of this.sets) s.n = 0; }
  put(k, x, y, z, r, far) {
    const s = this.sets[k * 2 + (far ? 1 : 0)]; if (s.n >= s.cap) return; const h = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1, sc = r / SPEC[k][0], o = this.o; o.position.set(x, y, z); o.rotation.set(0, h * 6.283, 0); const v = k === 4 ? .78 + h * .42 : Math.min(1.35, .45 + .55 * sc) * (.92 + h * .16); o.scale.set(k === 4 ? 1 : sc, v, k === 4 ? 1 : sc); o.updateMatrix(); s.w.setMatrixAt(s.n, o.matrix); s.l.setMatrixAt(s.n, o.matrix); const g = .82 + ((h * 7.7) % 1) * .4; s.l.setColorAt(s.n, this.c.setRGB(g * (k === 1 ? .95 + h * .5 : 1.05), g, g * .95)); s.n++;
  }
  end() { for (const s of this.sets) for (const m of [s.w, s.l]) { m.count = s.n; m.visible = s.n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
