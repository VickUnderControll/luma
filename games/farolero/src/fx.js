import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V3, rng, clamp, ss } from './util.js';
import { groundH, limb, inRing } from './stage.js';

class Pool { // partículas en CPU, dibujadas como puntos suaves
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.dr = new Float32Array(n); this.gr = new Float32Array(n); this.a0 = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 800 }, uL: { value: 1 } },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 vC; uniform float uH,uL; void main(){ vC=vec4(col.rgb*uL,col.a); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*uH/max(.1,-m.z),uH*.5); }',
      fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=1.-smoothstep(.1,1.,d); if(vC.a<=.001||a<=0.) discard; gl_FragColor=vec4(vC.rgb,vC.a*a); }' });
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  }
  add(x, y, z, vx, vy, vz, life, size, col, a = 1, grav = 0, drag = 1, grow = 0) {
    const i = this.i = (this.i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([col[0], col[1], col[2], a], i * 4);
    this.life[i] = this.max[i] = life; this.s[i] = size; this.g[i] = grav; this.dr[i] = drag; this.gr[i] = grow; this.a0[i] = a;
  }
  update(dt) {
    const { p, v, c, s, life } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { c[i * 4 + 3] = 0; continue; }
      life[i] -= dt; const j = i * 3, k = Math.exp(-this.dr[i] * dt);
      v[j] *= k; v[j + 1] = v[j + 1] * k - this.g[i] * dt; v[j + 2] *= k;
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (this.g[i] > 0) { const h = groundH(p[j], p[j + 2]) + .02; if (p[j + 1] < h) { p[j + 1] = h; v[j + 1] *= -.35; v[j] *= .6; v[j + 2] *= .6; } }
      s[i] += this.gr[i] * dt; c[i * 4 + 3] = this.a0[i] * clamp(life[i] / this.max[i], 0, 1);
    }
    for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true;
  }
}

class Trail {
  constructor(scene, color, n = 22, life = .16) {
    this.n = n; this.lifeT = life; this.h = []; this.p = new Float32Array(n * 6); this.a = new Float32Array(n * 2);
    const g = this.geo = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.a, 1)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float al; varying float v; void main(){ v=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float v; void main(){ gl_FragColor=vec4(c*v,v); }' }));
    m.frustumCulled = false; scene.add(m);
  }
  update(dt, on, base, tip) {
    for (const q of this.h) q.t -= dt; this.h = this.h.filter((q) => q.t > 0);
    if (on) { this.h.unshift({ b: base.clone(), e: tip.clone(), t: this.lifeT }); if (this.h.length > this.n) this.h.pop(); }
    for (let i = 0; i < this.n; i++) { const q = this.h[Math.min(i, this.h.length - 1)]; if (!q) { this.a[i * 2] = this.a[i * 2 + 1] = 0; continue; } this.p.set([q.b.x, q.b.y, q.b.z, q.e.x, q.e.y, q.e.z], i * 6); const k = i < this.h.length ? q.t / this.lifeT : 0; this.a[i * 2] = 0; this.a[i * 2 + 1] = k * k * .5; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.al.needsUpdate = true;
  }
}

function crackTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = rng(3);
  const go = (px, py, a, l, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(px, py); while (l > 0) { const s = 8 + R() * 14; a += (R() - .5) * .9; px += Math.cos(a) * s; py += Math.sin(a) * s; x.lineTo(px, py); l -= s; if (R() < .2 && w > 1.2) { x.stroke(); go(px, py, a + (R() < .5 ? .8 : -.8), l * .55, w * .6); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
  x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 11; i++) go(256, 256, i / 11 * 6.28 + R() * .4, 130 + R() * 100, 5);
  return new THREE.CanvasTexture(c);
}

// ---- Proyectiles y charcos de los guardianes
const std = (c, m, r, e, k = 1) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...(e ? { emissive: e, emissiveIntensity: k } : {}) });
function ballTex() { // balón clásico: manchas negras en los doce vértices del icosaedro
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), d = x.createImageData(256, 128), P = new THREE.IcosahedronGeometry(1, 0).attributes.position, V = []; for (let i = 0; i < P.count; i++) V.push(V3().fromBufferAttribute(P, i)); const p = V3();
  for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) { const a = i / 256 * 6.283, b = j / 128 * Math.PI; p.set(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)); let m = -1; for (const v of V) m = Math.max(m, p.dot(v)); const k = m > .935 ? 22 : m > .925 ? 90 : 232, q = (j * 256 + i) * 4; d.data[q] = k; d.data[q + 1] = k; d.data[q + 2] = k * .97; d.data[q + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const flat = (L) => mergeGeometries(L.map((q) => q.toNonIndexed())), S = (r, n = 14) => new THREE.SphereGeometry(r, n, n * .7 | 0), KINDS = {
  olive: () => [S(.13, 10).scale(1, 1.35, 1), std(0x35420f, 0, .28), { c: [.3, .36, .1], r: .13 }], lantern: () => [S(.17), std(0xff5a20, 0, .6, 0xff4a14, 3.5), { c: [1, .4, .1], r: .17, hot: true }],
  bell: () => [new THREE.LatheGeometry([[.02, .4], [.12, .38], [.18, .25], [.22, 0], [.33, -.24], [.36, -.32], [.32, -.33], [.2, -.04], [.02, .28]].map(([a, b]) => new THREE.Vector2(a, b)), 24), std(0x9a6a2c, 1, .32), { c: [1, .75, .35], r: .3 }],
  jar: () => [new THREE.LatheGeometry([[.02, -.26], [.12, -.26], [.23, -.04], [.2, .12], [.09, .22], [.11, .32], [.07, .3], [.05, .2]].map(([a, b]) => new THREE.Vector2(a, b)), 18), std(0xb4552c, 0, .8), { c: [.45, .7, .95], r: .23 }],
  lime: () => [S(.18, 10), std(0xf4f2ea, 0, 1), { c: [.9, .9, .86], r: .18, dust: true }], ember: () => [S(.1, 8), std(0xff5a14, 0, .5, 0xff4408, 7), { c: [1, .4, .08], r: .1, hot: true }], wisp: () => [S(.13, 10), std(0x86a8ff, 0, .5, 0x5a86ff, 6), { c: [.4, .55, 1], r: .15, hot: true }],
  piedra: () => [new THREE.DodecahedronGeometry(.085, 0).scale(1.2, .85, 1), new THREE.MeshStandardMaterial({ color: 0x8d8576, roughness: .95 }), { c: [.7, .66, .58], r: .12 }],
  football: () => [S(.2, 24), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: .45 }), { c: [.8, .8, .8], r: .2 }], arc: () => [new THREE.TorusGeometry(1.15, .05, 6, 28, 2.4).rotateZ(.37).rotateX(Math.PI / 2).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xffdc80, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), { c: [1, .85, .4], r: .9, flat: true }],
  gota: () => [S(.2, 12).scale(1, 1.7, 1), std(0x2f7f8a, .1, .1, 0x1c6a70, .8), { c: [.4, .85, .9], r: .2 }], capacho: () => [new THREE.LatheGeometry([[.09, -.05], [.46, -.05], [.52, 0], [.46, .05], [.09, .05], [.09, -.05]].map(([a, b]) => new THREE.Vector2(a, b)), 26), std(0x7d6330, 0, .95), { c: [.7, .55, .25], r: .4 }],
  cohete: () => [flat([new THREE.CylinderGeometry(.055, .055, .34, 9), new THREE.ConeGeometry(.075, .15, 9).translate(0, .24, 0)]), std(0xff3a70, 0, .5, 0xff2a60, 3), { c: [1, .45, .7], r: .12, hot: true, aim: true }], grajo: () => [flat([new THREE.ConeGeometry(.07, .36, 6), new THREE.ConeGeometry(.13, .42, 3).scale(1, 1, .12).rotateZ(1.9).translate(.22, 0, 0), new THREE.ConeGeometry(.13, .42, 3).scale(1, 1, .12).rotateZ(-1.9).translate(-.22, 0, 0)]), std(0x0c0c12, .2, .5, 0x3a2a08, .4), { c: [1, .75, .2], r: .2, aim: true }],
  aguja: () => [new THREE.OctahedronGeometry(1, 0).scale(.055, .62, .055), std(0xffe0a0, .6, .3, 0xffb648, 3), { c: [1, .85, .5], r: .16, hot: true, aim: true }],
}, KC = {}, kind = (k) => KC[k] ||= KINDS[k]();
const POOL = { oil: [0x2a1c04, [1, .5, .1]], mud: [0x3a1a0c, null], lime: [0xf2f0e8, [.9, .9, .86]], water: [0x2a5a78, [.5, .75, 1]], fire: [0x1a0a04, [1, .45, .1]], wine: [0x3a0612, [.75, .12, .25]] };

const ORI = V3(-2, 0, 3), UPV = V3(0, 1, 0);
export class FX {
  constructor(scene, k = 1) {
    this.scene = scene; this.dust = new Pool(scene, Math.round(900 * k), false); this.spark = new Pool(scene, Math.round(900 * k), true);
    this.sword = new Trail(scene, 0xcfd8ff); this.pole = new Trail(scene, 0xffa552, 30, .22);
    this.rings = []; this.spikes = []; this.shots = []; this.drops = []; this.pools = []; this.shake = 0; this.stop = 0; this.R = rng(9);
    this.ct = crackTex(); this.cracks = []; this.ci = 0;
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.ct, transparent: true, depthWrite: false, opacity: 0, color: 0x0c0906, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; scene.add(m); this.cracks.push(m); }
    const lt = new THREE.TextureLoader().load('tex/leaf.png'); lt.colorSpace = THREE.SRGBColorSpace;
    this.nL = Math.round(160 * k); this.lv = new THREE.InstancedMesh(new THREE.PlaneGeometry(.15, .15), new THREE.MeshStandardMaterial({ map: lt, alphaTest: .5, side: THREE.DoubleSide }), this.nL); this.lv.frustumCulled = false; scene.add(this.lv);
    this.feet = [0, 0, 1, 1, 0, 1].map((big, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.renderOrder = 2; { const u = m.geometry.attributes.uv; for (let q = 0; q < 4; q++) u.setX(q, .01 + u.getX(q) * .48); } m.userData = { big, n: i > 3 ? 'pelvis' : i % 2 ? 'foot_r' : 'foot_l', b: i % 2 ? 'ball_r' : 'ball_l' }; scene.add(m); return m; });
    this.L = Array.from({ length: this.nL }, () => ({ p: V3(this.R() * 28 - 16, this.R() * 8, this.R() * 40 - 16), v: V3(), a: this.R() * 6, s: 1 + this.R() * 2 })); this.o = new THREE.Object3D();
    this.rootGeo = [0, 1, 2].map((k) => { const R = rng(k + 20), g = []; for (let i = 0; i < 5; i++) { const a = R() * 6.3, d = R() * .35, h = .9 + R() * 1.2, q = R() * 6.3; g.push(limb([V3(Math.cos(a) * d, -.6, Math.sin(a) * d), V3(Math.cos(a) * d * 1.8, h * .3, Math.sin(a) * d * 1.8), V3(Math.cos(a) * d * .7 + (R() - .5) * .25, h * .65, Math.sin(a) * d * .7 + (R() - .5) * .25), V3(Math.cos(a) * d + Math.cos(q) * .45, h, Math.sin(a) * d + Math.sin(q) * .45)], .13, .012, 14, 9, .16)); } return g; });
  }
  crack(x, z, size, glow = false) { const m = this.cracks[this.ci++ % this.cracks.length]; m.visible = true; m.position.set(x, groundH(x, z) + .02, z); m.scale.set(size, 1, size); m.rotation.y = this.R() * 6; m.material.color.set(glow ? 0xff7a1e : 0x0c0906); m.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending; m.userData = { t: glow ? 1.4 : 14, max: glow ? 1.4 : 14 }; }
  impact(p, big = 1) { const R = this.R; for (let i = 0; i < 26 * big; i++) { const a = R() * 6.3, s = (1 + R() * 4) * big; this.dust.add(p.x, p.y + .1, p.z, Math.cos(a) * s, .4 + R() * 1.6, Math.sin(a) * s, .8 + R() * .9, .35 + R() * .5, [.42, .37, .31], .34, -.15, 2.6, .9); } for (let i = 0; i < 18 * big; i++) { const a = R() * 6.3, s = 1 + R() * 4; this.dust.add(p.x, p.y + .1, p.z, Math.cos(a) * s, 2 + R() * 4, Math.sin(a) * s, 1.1, .05 + R() * .06, [.3, .25, .2], 1, 11, .3); } this.shake = Math.max(this.shake, .5 * big); }
  sparks(p, n = 16, col = [1, .62, .25]) { const R = this.R; for (let i = 0; i < n; i++) this.spark.add(p.x, p.y, p.z, (R() - .5) * 7, R() * 5, (R() - .5) * 7, .25 + R() * .5, .03 + R() * .035, col, 1, 9, .8); }
  chips(p, dir) { const R = this.R; for (let i = 0; i < 16; i++) this.dust.add(p.x, p.y, p.z, dir.x * 2 + (R() - .5) * 3.5, .5 + R() * 3, dir.z * 2 + (R() - .5) * 3.5, .9, .04 + R() * .07, R() < .5 ? [.42, .33, .2] : [.7, .62, .4], 1, 10, .4); for (let i = 0; i < 7; i++) this.spark.add(p.x, p.y, p.z, (R() - .5) * 2, R() * 2, (R() - .5) * 2, .5, .1, [1, .45, .1], .8, 2, 1); }
  blood(p) { const R = this.R; for (let i = 0; i < 22; i++) this.dust.add(p.x, p.y, p.z, (R() - .5) * 4, R() * 3, (R() - .5) * 4, .6, .03 + R() * .06, [.22, .01, .01], .95, 9, .5); }
  puff(p, s = 1) { const R = this.R; for (let i = 0; i < 46; i++) { const a = R() * 6.3, q = R() * 1.6; this.dust.add(p.x + Math.cos(a) * R() * .6, p.y + R() * 2 * s, p.z + Math.sin(a) * R() * .6, Math.cos(a) * q, .2 + R() * .9, Math.sin(a) * q, 1 + R(), .5 + R() * .7, [.5, .53, .62], .42, -.1, 2, .8); } }
  ember(p, n = 1, c = [1, .5, .15]) { const R = this.R; for (let i = 0; i < n; i++) this.spark.add(p.x + (R() - .5) * .3, p.y, p.z + (R() - .5) * .3, (R() - .5) * .5, .4 + R() * .7, (R() - .5) * .5, 1 + R(), .025 + R() * .03, c, .9, 0, .3); }
  ring(p, max, dmg, glow, o = {}) { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: o.c || (glow ? 0xff8a30 : 0xcbb79c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(p.x, groundH(p.x, p.z) + .1, p.z); this.scene.add(m); this.rings.push({ m, r: .4, max, dmg, hit: !!o.mine, v: o.v || 11 }); }
  spike(x, z, delay, dmg, mat, kind, mine) { const g = new THREE.Group(); this.barGeo ||= [0, 1, 2].map((k) => { const R = rng(k + 50), g = []; for (let i = 0; i < 6; i++) { const h = 1.1 + R() * .9; g.push(new THREE.BoxGeometry(.055, h + .6, .055).translate(0, h / 2 - .3, 0).rotateZ((R() - .5) * .5).rotateX((R() - .5) * .5).translate((R() - .5) * .8, 0, (R() - .5) * .8), new THREE.ConeGeometry(.05, .16, 4).translate(0, -9, 0)); } return g; }); for (const q of (kind === 'iron' ? this.barGeo : this.rootGeo)[Math.floor(this.R() * 3)]) { const m = new THREE.Mesh(q, mat); m.castShadow = true; g.add(m); } g.rotation.y = this.R() * 6; g.position.set(x, -9, z); this.scene.add(g); this.spikes.push({ g, x, z, t: -delay, warned: false, up: false, dmg, mine }); }
  shot(p, v, o) { const [g, mt, k] = kind(o.kind), m = new THREE.Mesh(g, mt); m.position.copy(p); m.castShadow = !k.hot && !k.flat; if (k.flat) m.rotation.y = Math.atan2(v.x, v.z); this.scene.add(m); this.shots.push({ m, v: v.clone(), k, o, t: 0, b: 0, w: V3(this.R() - .5, this.R() - .5, this.R() - .5).multiplyScalar(14) }); }
  // agujas de luz que giran a ras de suelo desde el centro de la arena
  hands(x, z, R, o) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); for (let i = 0; i < o.n; i++) { const a = i / o.n * 6.283, b = new THREE.Mesh(new THREE.PlaneGeometry(.16, R).rotateX(-Math.PI / 2).translate(0, .06, R / 2), m), c = new THREE.Mesh(new THREE.PlaneGeometry(1.1, R).rotateX(-Math.PI / 2).translate(0, .04, R / 2), m), d = new THREE.Mesh(new THREE.PlaneGeometry(R, .55).rotateY(-Math.PI / 2).translate(0, .3, R / 2), m); for (const q of [b, c, d]) { q.rotation.y = a; g.add(q); } } g.position.set(x, groundH(x, z), z); this.scene.add(g); (this.sweeps ||= []).push({ g, m, x, z, R, o, t: 0, a: Math.random() * 6.283, d: Math.random() < .5 ? -1 : 1, hit: 0 }); }
  sweep(dt, W) { if (!this.sweeps?.length) return; const P = W.player; this.sweeps = this.sweeps.filter((q) => { q.t += dt; q.hit -= dt; const u = clamp((q.t - .9) / 1.2, 0, 1), f = clamp((q.o.t - q.t) / .6, 0, 1); q.a += q.d * q.o.w * u * dt; q.g.rotation.y = q.a; q.m.opacity = (.25 + .6 * u) * f * (.85 + .15 * Math.sin(q.t * 24)); if (u > .2 && f > .3 && q.hit < 0) { const dx = P.pos.x - q.x, dz = P.pos.z - q.z, l = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (l > 1 && l < q.R) for (let i = 0; i < q.o.n; i++) { const e = Math.atan2(Math.sin(a - q.a - i / q.o.n * 6.283), Math.cos(a - q.a - i / q.o.n * 6.283)) * l; if (Math.abs(e) < .42 && P.hurt(q.o.dmg, V3(q.x + Math.sin(q.a) * 0, P.pos.y, q.z), .7)) { q.hit = .8; break; } } } if (q.t < q.o.t) return true; this.scene.remove(q.g); q.m.dispose(); return false; }); }
  mark(x, z, r, c) { const m = new THREE.Mesh(this.mg ||= new THREE.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, groundH(x, z) + .05, z); m.scale.set(r, 1, r); this.scene.add(m); return m; }
  drop(x, z, delay, o) { const [g, mt, k] = kind(o.kind), G = new THREE.Group(), n = o.kind === 'olive' ? 9 : 1; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, mt); if (n > 1) m.position.set((this.R() - .5) * o.r * 1.5, this.R() * 1.6, (this.R() - .5) * o.r * 1.5); else m.scale.setScalar(o.kind === 'bell' ? 1.7 : 1.35); m.castShadow = true; G.add(m); } G.position.set(x, -50, z); this.scene.add(G); this.drops.push({ G, m: this.mark(x, z, o.r, new THREE.Color(...k.c)), x, z, t: -delay, d: delay, o, k }); }
  pool(x, z, o) { const [c, e] = POOL[o.kind], m = new THREE.Mesh(this.pg ||= new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: o.kind === 'lime' ? 1 : .12, metalness: 0, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, groundH(x, z) + .03, z); m.scale.setScalar(.1); m.receiveShadow = true; this.scene.add(m); this.pools.push({ m, ring: this.mark(x, z, o.r, e ? new THREE.Color(...e) : new THREE.Color(.8, .4, .2)), x, z, t: 0, o, e, life: o.life || 6.5, w: o.warm ?? .9 }); }
  burst(q, W) { const p = q.m.position, h = groundH(p.x, p.z); if (q.k.dust) for (let i = 0; i < 16; i++) this.dust.add(p.x, p.y, p.z, (this.R() - .5) * 4, this.R() * 2, (this.R() - .5) * 4, 1.2, .5, [.92, .92, .88], .5, -.1, 2, .9); else this.sparks(p, 18, q.k.c); if (q.k.c && !q.k.flat) W.audio.crunch(); if (q.o.fire && p.y < h + .6) this.pool(p.x, p.z, { kind: 'fire', r: q.o.mine ? 1.5 : .95, dps: q.o.mine ? 20 : 12, life: q.o.mine ? 4 : 2.6, warm: .15, mine: q.o.mine }); if (q.o.pool && p.y < h + .8) this.pool(p.x, p.z, { kind: q.o.pool, r: 1.7, dps: 0, slow: .5, life: 6, warm: .1 }); }
  flying(dt, W) {
    const P = W.player, pc = V3(P.pos.x, P.pos.y + .95, P.pos.z);
    this.shots = this.shots.filter((q) => {
      q.t += dt; const p = q.m.position, v = q.v, o = q.o; if (o.wait && q.t < o.wait) { q.m.quaternion.setFromUnitVectors(UPV, V3().subVectors(pc, p).normalize()); if (this.R() < dt * 12) this.ember(p, 1, q.k.c); return true; } if (o.wait && !q.go) { q.go = true; v.subVectors(pc, p).normalize().multiplyScalar(o.v); q.t = o.wait = .01; W.audio.swing(false); } // agujas que se quedan en el aire y luego salen
      v.y -= (o.g || 0) * dt; p.addScaledVector(v, dt); if (q.k.aim) q.m.quaternion.setFromUnitVectors(UPV, V3().copy(v).normalize()); else if (!q.k.flat) { q.m.rotation.x += q.w.x * dt; q.m.rotation.y += q.w.y * dt; } if (q.k.hot && this.R() < dt * 40) this.ember(p, 1, q.k.c); if (q.k.flat && this.R() < dt * 60) this.spark.add(p.x + (this.R() - .5) * 1.6, p.y, p.z + (this.R() - .5) * 1.6, 0, .3, 0, .4, .05, q.k.c, .8, 0, 1);
      const dx = p.x - pc.x, dz = p.z - pc.z, dy = Math.max(0, Math.abs(p.y - pc.y) - .75); let end = q.t > (o.bounce ? 4.5 : 3); if (!end && o.mine) end = W.struck(q); else if (!end && Math.hypot(dx, dz, dy) < q.k.r + .33) { if (P.hurt(o.dmg, V3(p.x - v.x * .1, p.y, p.z - v.z * .1), .7)) end = true; }
      const h = groundH(p.x, p.z) + (q.k.flat ? .4 : q.k.r), wall = (!o.mine && !o.free && !inRing(p.x, p.z)) || (W.town && W.town.clip(V3(p.x - v.x * dt, p.y, p.z - v.z * dt), V3(v.x, 0, v.z).normalize(), .4) < .35);
      if (p.y < h && !q.k.flat) { if (o.bounce && q.b++ < 4) { p.y = h; v.y = Math.abs(v.y) * .72 + 1; v.x *= .94; v.z *= .94; W.audio.tone?.(.12, 190, 90, .25, 'triangle'); } else end = true; } if (!end && wall) { if (o.bounce && !o.mine && q.b++ < 4) { const B = W.boss.home, nx = B[0] - p.x, nz = B[1] - p.z, l = Math.hypot(nx, nz) || 1, k = (v.x * nx + v.z * nz) / l; if (k < 0) { v.x -= 1.9 * k * nx / l; v.z -= 1.9 * k * nz / l; } p.x += nx / l * .3; p.z += nz / l * .3; } else end = true; }
      if (!end) return true; if (o.mine) W.landed(q); this.burst(q, W); this.scene.remove(q.m); return false; });
    this.drops = this.drops.filter((q) => { q.t += dt; const u = clamp(1 + q.t / q.d, 0, 1); q.m.material.opacity = .25 + .6 * u; q.m.scale.set(q.o.r * (1.25 - .25 * u), 1, q.o.r * (1.25 - .25 * u)); const h = groundH(q.x, q.z), F = .5; if (q.t > -F) { q.G.position.y = h + Math.max(0, -q.t / F) * 11; q.G.rotation.y += dt * 4; } if (q.t < 0) return true;
      this.impact(V3(q.x, h, q.z), .45); if (q.k.hot) this.sparks(V3(q.x, h + .2, q.z), 20, q.k.c); q.o.bell ? W.audio.bell(150 + this.R() * 90, .35) : W.audio.crunch(); if (q.o.mine) W.blast(V3(q.x, h, q.z), q.o.r, q.o.dmg, { quiet: true }); else if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < q.o.r) P.hurt(q.o.dmg, V3(q.x, 0, q.z), .6); if (q.o.fire) this.pool(q.x, q.z, { kind: 'fire', r: q.o.r, dps: 12, life: 2.6, warm: .15 }); this.scene.remove(q.G); this.scene.remove(q.m); q.m.material.dispose(); return false; });
    let wade = 1; this.pools = this.pools.filter((q) => { q.t += dt; const u = clamp(q.t / q.w, 0, 1), f = clamp((q.life - q.t) / 1.2, 0, 1), R = this.R; q.m.scale.set(q.o.r * u, 1, q.o.r * u); q.m.material.opacity = (q.o.kind === 'lime' ? .5 : .82) * f; q.ring.material.opacity = (1 - u) * .8 + .25 * f; if (u >= 1 && q.e && f > .1) for (let i = 0; i < 3; i++) if (R() < dt * 22 * q.o.r) { const a = R() * 6.3, r = Math.sqrt(R()) * q.o.r, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, y = q.m.position.y; if (q.o.kind === 'lime') this.dust.add(x, y + .1, z, 0, .35 + R() * .4, 0, 2, .7, q.e, .3, 0, .5, .5); else if (q.o.kind !== 'water') { this.spark.add(x, y, z, 0, 1 + R() * 1.2, 0, .5 + R() * .4, .1 + R() * .12, q.e, .75, 0, 1); } else this.spark.add(x, y + .02, z, 0, .2, 0, .5, .03, q.e, .5, 0, 1); }
      if (q.o.mine) { if (u >= 1 && f > .3) W.soak(q, dt); } else if (u >= 1 && f > .3 && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < q.o.r) { if (q.o.slow) wade = Math.min(wade, q.o.slow); if (q.o.dps && !(P.state === 'roll' && P.t < .43)) P.drain(q.o.dps * dt); } if (q.t < q.life) return true; this.scene.remove(q.m); this.scene.remove(q.ring); q.m.material.dispose(); q.ring.material.dispose(); return false; }); W.wade = wade;
  }
  contact(W) { // manchas bajo los pies, más tenues al levantarlos
    for (const m of this.feet) { const { big, n, b } = m.userData, o = big ? W.boss : W.player, B = o?.rig.bones; if (!B) continue; const p = this.o.position.setFromMatrixPosition(B[n].matrixWorld); if (big && !W.boss.rig.root.visible) { m.visible = false; continue; } let s = big ? W.boss.S : 1, k; const g = groundH(p.x, p.z);
      if (n === 'pelvis') { k = .5 * clamp(1.6 - (p.y - g) / s, 0, 1); s *= 1.5; } else { const q = V3().setFromMatrixPosition(B[b].matrixWorld); p.lerp(q, .45); k = .8 * clamp(1 - (p.y - g) / (.4 * s), 0, 1); s *= .62; }
      m.position.set(p.x, groundH(p.x, p.z) + .02, p.z); m.scale.set(s, 1, s); m.material.opacity = k; m.visible = k > .02; if (m.material.map !== W.soft) { m.material.map = W.soft; m.material.needsUpdate = true; } }
  }
  clear() { for (const q of this.sweeps || []) this.scene.remove(q.g); this.sweeps = []; for (const q of [...this.shots, ...this.drops, ...this.pools]) for (const m of [q.m, q.G, q.ring]) if (m) this.scene.remove(m); this.shots = []; this.drops = []; this.pools = []; for (const r of this.rings) this.scene.remove(r.m); for (const s of this.spikes) this.scene.remove(s.g); this.rings = []; this.spikes = []; }
  update(dt, t, W) {
    this.contact(W); this.flying(dt, W); this.sweep(dt, W);
    this.dust.mat.uniforms.uL.value = 1 - .72 * (W.night?.value || 0); this.dust.update(dt); this.spark.update(dt); this.shake = Math.max(0, this.shake - dt * 1.6);
    for (const m of this.cracks) if (m.visible) { const u = m.userData; u.t -= dt; m.material.opacity = Math.min(1, u.t / u.max * (u.max < 2 ? 1.6 : 3)) * .85; if (u.t <= 0) m.visible = false; }
    this.rings = this.rings.filter((r) => { r.r += dt * r.v; r.m.scale.set(r.r, 1, r.r); r.m.material.opacity = .5 * (1 - r.r / r.max); const a = this.R() * 6.3; for (let i = 0; i < 3; i++) this.dust.add(r.m.position.x + Math.cos(a + i * 2.1) * r.r, r.m.position.y, r.m.position.z + Math.sin(a + i * 2.1) * r.r, 0, .7, 0, .5, .35, [.42, .37, .31], .25, 0, 1, .8);
      const d = Math.hypot(W.player.pos.x - r.m.position.x, W.player.pos.z - r.m.position.z); if (!r.hit && Math.abs(d - r.r) < .35) r.hit = W.player.hurt(r.dmg, r.m.position, .6); if (r.r < r.max) return true; this.scene.remove(r.m); r.m.geometry.dispose(); return false; });
    this.spikes = this.spikes.filter((s) => { s.t += dt; if (!s.warned && s.t > -.75) { s.warned = true; this.crack(s.x, s.z, 1.9, true); } if (s.t < 0) return true;
      const h = groundH(s.x, s.z); if (!s.up) { s.up = true; this.impact(V3(s.x, h, s.z), .35); W.audio.crunch(); if (s.mine) W.blast(V3(s.x, h, s.z), 1, s.dmg, { quiet: true, po: 1.4 }); else if (Math.hypot(W.player.pos.x - s.x, W.player.pos.z - s.z) < .85) W.player.hurt(s.dmg, V3(s.x, 0, s.z), .7); }
      s.g.position.y = h - 1.9 * (1 - ss(0, .1, s.t)) - 2.2 * ss(1, 1.6, s.t); if (s.t < 1.7) return true; this.scene.remove(s.g); return false; });
    this.L.forEach((l, i) => { const w = Math.sin(t * .5 + l.a) * .5; l.p.x += (.5 + w) * dt; l.p.z += Math.sin(t * .7 + l.a * 2) * .5 * dt; const h = groundH(l.p.x, l.p.z) + .02; if (l.p.y > h) l.p.y -= (.55 + .25 * Math.sin(t * 2 + l.a)) * dt; else l.s -= dt * .25; const ce = W.playing ? W.player.pos : ORI, far = Math.abs(l.p.x - ce.x) + Math.abs(l.p.z - ce.z) > 48; if (far || l.s < 0) { l.p.set(ce.x + this.R() * 40 - 20, ce.y + (far ? this.R() * 7 : 5 + this.R() * 4), ce.z + this.R() * 40 - 20); l.s = 1 + this.R() * 2; } const fly = l.p.y > h; this.o.position.copy(l.p); this.o.rotation.set(fly ? t * 1.7 + l.a : -1.57, l.a, fly ? Math.sin(t * 2 + l.a) : l.a); this.o.updateMatrix(); this.lv.setMatrixAt(i, this.o.matrix); }); this.lv.instanceMatrix.needsUpdate = true;
  }
}
