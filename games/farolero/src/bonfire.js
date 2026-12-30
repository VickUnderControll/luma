// Hogueras: una junto al punto de llegada de cada zona. Descansar rellena vida y frascos y pone en pie otra vez a los guardianes vencidos.
// Solo existe un modelo: se muda a la hoguera más próxima al jugador, así doce hogueras cuestan lo mismo que una.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V3, rng, clamp, damp } from './util.js';
import { groundH, limb } from './stage.js';

const REACH = 2.5;
const paint = (g, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position; for (let i = 0; i < n; i++) a.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

function grain() { // grano de ceniza para color y relieve
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256), R = rng(41), A = [8, 16, 32, 64, 128].map((n) => [n, Float32Array.from({ length: n * n }, () => R())]);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { let v = 0; for (const [n, a] of A) { const u = i / 256 * n, w = j / 256 * n, p = u | 0, q = w | 0, f = u - p, g = w - q, s = (e, r) => a[(r % n) * n + e % n]; v += ((s(p, q) * (1 - f) + s(p + 1, q) * f) * (1 - g) + (s(p, q + 1) * (1 - f) + s(p + 1, q + 1) * f) * g) * .2; } const k = clamp(90 + v * 230 + (R() - .5) * 50, 0, 255), o = (j * 256 + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = k; d.data[o + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function pile() { // montón de ceniza, cantos de la calle, leña de olivo quemada y algún hueso
  const R = rng(12), G = [], hh = (x, z) => { const r = Math.hypot(x, z) / .8; return .19 * Math.max(0, 1 - r ** 1.5) + .022 * Math.sin(x * 19 + z * 7) * Math.cos(z * 17 - x * 5) * Math.max(0, 1 - r) - .012; };
  const m = new THREE.RingGeometry(.001, .86, 40, 11).rotateX(-Math.PI / 2), p = m.attributes.position, u = m.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), w = 1 + .08 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 7), x = p.getX(i) * w, z = p.getZ(i) * w; p.setXYZ(i, x, hh(x, z), z); u.setXY(i, x * 1.7, z * 1.7); } m.computeVertexNormals();
  G.push(paint(m, (x, y, z) => { const r = Math.hypot(x, z), k = .34 - .22 * clamp(1.5 - r * 3.2, 0, 1) + .07 * Math.sin(x * 23) * Math.sin(z * 21); return [k, k * .96, k * .9]; }));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + R() * .3, d = .68 + R() * .1, s = .085 + R() * .055, g = new THREE.SphereGeometry(1, 12, 8), q = g.attributes.position, o = R() * 9; for (let k = 0; k < q.count; k++) { const v = V3().fromBufferAttribute(q, k), n = 1 + .16 * Math.sin(v.x * 3.1 + o) * Math.cos(v.z * 2.7 + o) + .1 * Math.sin(v.y * 4.3 + o * 2); q.setXYZ(k, v.x * n, v.y * n, v.z * n); } g.scale(s * 1.35, s * .8, s).rotateY(R() * 6).translate(Math.cos(a) * d, s * .42, Math.sin(a) * d); g.computeVertexNormals(); const t = .24 + R() * .16; G.push(paint(g, (x, y, z) => { const b = clamp(Math.hypot(x, z) * 3.4 - 1.7, .28, 1); return [t * b, t * .95 * b, t * .86 * b]; })); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * .5, l = .26 + R() * .22, r = .018 + R() * .018, c = Math.cos(a), s = Math.sin(a), w = (R() - .5) * .12; G.push(paint(limb([V3(c * l, .05, s * l), V3(c * l * .55 - s * w, .15, s * l * .55 + c * w), V3(c * .05, .25 + R() * .06, s * .05)], r * 1.25, r * .8, 6, 7, .14), (x, y) => { const k = .02 + clamp(.16 - y, 0, .1) * .9; return [k * 1.2, k, k * .85]; })); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 1 + R() * .5, d = .36 + R() * .2, l = .11 + R() * .06, t = a + 1.2 + R() * .8, x = Math.cos(a) * d, z = Math.sin(a) * d, y = hh(x, z) + .022, c = Math.cos(t) * l, s = Math.sin(t) * l, e = (v) => new THREE.SphereGeometry(.024, 8, 6).translate(...v); for (const g of [limb([V3(x - c, y, z - s), V3(x, y + .008, z), V3(x + c, y + .012, z + s)], .015, .014, 5, 7), e([x - c, y, z - s - .01]), e([x - c + .014, y, z - s + .012]), e([x + c, y + .012, z + s]), e([x + c - .012, y + .012, z + s + .014])]) G.push(paint(g, () => [.52, .46, .36])); }
  return mergeGeometries(G);
}
function coals() { // trozos de carbón de aristas vivas; el color de vértice dice cuánto arde cada cara
  const R = rng(5), G = []; for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = .03 + R() ** .7 * .36, s = .02 + R() * .026, g = new THREE.IcosahedronGeometry(1, 0), q = g.attributes.position, o = R() * 9; for (let k = 0; k < q.count; k++) { const x = q.getX(k), y = q.getY(k), z = q.getZ(k), n = 1 + .28 * Math.sin(x * 5.3 + o) * Math.cos(z * 4.1 + y * 3.7 + o); q.setXYZ(k, x * n * 1.5, y * n * .8, z * n); }
    g.computeVertexNormals(); const c = new Float32Array(q.count * 3); for (let k = 0; k < q.count; k += 3) { const h = (.12 + .88 * R() ** 1.8) * (1 - d * 1.5); for (let m = 0; m < 3; m++) { const e = h * (.55 + .45 * R()); c.set([e, e * e * .8, e * e * e * .5], (k + m) * 3); } } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.push(g.scale(s, s, s).rotateZ(R() - .5).rotateY(R() * 6).translate(Math.cos(a) * d, .19 * (1 - (d / .8) ** 1.5) + .004, Math.sin(a) * d)); }
  return mergeGeometries(G);
}
function blade() { // espada retorcida: dos vástagos trenzados, cruz curva y pomo de anilla como el de una farola
  const G = [], turns = 4.5, H = [.02, .92]; for (const o of [0, Math.PI]) { const P = []; for (let i = 0; i <= 44; i++) { const t = i / 44, a = o + t * turns * 6.283, r = .009 + .027 * Math.min(1, t * 2.2) * (1 - .25 * t); P.push(V3(Math.cos(a) * r, H[0] + (H[1] - H[0]) * t, Math.sin(a) * r)); } G.push(limb(P, .011, .0155, 96, 7)); }
  G.push(limb([V3(-.19, .985, 0), V3(-.12, .935, .01), V3(0, .925, 0), V3(.12, .935, -.01), V3(.19, .985, 0)], .014, .014, 16, 8), new THREE.SphereGeometry(.03, 12, 9).scale(1, .8, 1).translate(0, .925, 0), new THREE.SphereGeometry(.019, 9, 7).translate(-.19, .985, 0), new THREE.SphereGeometry(.019, 9, 7).translate(.19, .985, 0), new THREE.CylinderGeometry(.0155, .018, .19, 10).translate(0, 1.03, 0), new THREE.TorusGeometry(.034, .01, 8, 18).translate(0, 1.165, 0)); for (let i = 0; i < 6; i++) G.push(new THREE.TorusGeometry(.0175, .0035, 5, 12).rotateX(Math.PI / 2).translate(0, .96 + i * .028, 0));
  return mergeGeometries(G).rotateZ(.1).rotateX(-.06);
}

const FLAME = {
  vertexShader: 'uniform vec2 uS; uniform float uO; varying vec2 u; void main(){ u=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz, d=cameraPosition-c; d.y=0.; d=normalize(d+vec3(1e-4,0.,0.)); vec3 r=vec3(d.z,0.,-d.x); gl_Position=projectionMatrix*viewMatrix*vec4(c+r*position.x*uS.x+vec3(0.,1.,0.)*(position.y*uS.y+.1)+d*uO,1.); }',
  fragmentShader: `uniform float uT,uK,uD; varying vec2 u;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    float fb(vec2 p){ return n(p)*.55+n(p*2.1+3.7)*.3+n(p*4.3+9.1)*.15; }
    void main(){ vec2 p=vec2((u.x-.5)*2.,u.y); float t=uT*1.15+uD; p.x+=(fb(vec2(p.x*1.4+uD,p.y*2.1-t*1.5))-.5)*1.1*p.y;
      float w=mix(.74,.16,pow(max(p.y,0.),.8)), q=fb(vec2(p.x*3.4+uD*7.,p.y*2.4-t*2.4)), a=(1.-abs(p.x)/w)*1.15+(q-.47)*2.1-p.y*p.y*1.05; a=smoothstep(.04,1.25,a)*smoothstep(0.,.1,p.y)*(1.-smoothstep(.82,1.,p.y));
      vec3 c=mix(vec3(1.,.13,.015),vec3(1.,.42,.07),smoothstep(.12,.55,a)); c=mix(c,vec3(1.,.78,.36),smoothstep(.55,1.,a)*(1.-p.y*.7)); gl_FragColor=vec4(c*a*uK,1.); }`,
};

export class Bonfires {
  constructor(W, quest, town, Q) {
    this.W = W; this.q = quest; this.Q = Q; this.far = Q.lite ? 90 : 150; this.L = [...quest.zones.map((z) => ({ id: z.id, zone: z, ...this.spot(z, town) })), ...quest.subs.filter((z) => z.fire).map((z) => ({ id: z.id, zone: z, x: z.fire[0], z: z.fire[1] }))]; for (const f of this.L) { f.y = groundH(f.x, f.z); if (f.zone.sub) W.sub.by[f.zone.sub].fix.push([f.x, f.z, .5]); else town.circle(f.x, f.z, .5, true, f.y + .6); }
    const g = this.g = new THREE.Group(), T = grain(), M = (o, m) => { const x = new THREE.Mesh(o, m); x.receiveShadow = true; g.add(x); return x; };
    this.ash = M(pile(), new THREE.MeshStandardMaterial({ map: T, bumpMap: T, bumpScale: 1.6, vertexColors: true, roughness: 1 })); this.ash.castShadow = true;
    const emb = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1, emissive: 0xff5a1c, emissiveIntensity: 0 }); emb.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; varying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=color;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vE;'); }; emb.customProgramCacheKey = () => 'brasas';
    this.hot = M(coals(), emb);
    const iron = new THREE.MeshStandardMaterial({ color: 0x5b554e, metalness: .85, roughness: .5, roughnessMap: T, bumpMap: T, bumpScale: .5, emissive: 0xff3c08 }); this.uH = { value: 0 }; // la hoja se pone al rojo cerca de las brasas
    iron.onBeforeCompile = (s) => { s.uniforms.uH = this.uH; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY=position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY; uniform float uH;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=uH*pow(1.-smoothstep(.12,.6,vY),2.);'); }; iron.customProgramCacheKey = () => 'espada-hoguera';
    this.sword = M(blade(), iron); this.sword.position.y = .1; this.sword.castShadow = true;
    const pl = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); this.fl = [[1.05, 1.12, -.14, 0], [1.3, .92, -.22, 4.3], [.95, .62, .26, 8.7]].slice(0, Q.lite ? 2 : 3).map(([w, h, o, d]) => { const m = new THREE.Mesh(pl, new THREE.ShaderMaterial({ ...FLAME, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uS: { value: new THREE.Vector2(w, h) }, uO: { value: o }, uT: { value: 0 }, uK: { value: 0 }, uD: { value: d } } })); m.frustumCulled = false; m.renderOrder = 4; m.userData.h = h; g.add(m); return m; });
    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of [[0, 1], [.15, .62], [.4, .2], [.72, .04], [1, 0]]) q.addColorStop(t, `rgba(255,255,255,${a})`); x.fillStyle = q; x.fillRect(0, 0, 128, 128); const map = new THREE.CanvasTexture(c);
      this.pool = new THREE.Mesh(new THREE.PlaneGeometry(7, 7, 18, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: 0xff7a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3 })); this.pool.renderOrder = 1; this.pool.frustumCulled = false; W.scene.add(this.pool);
      this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xff7a30, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.halo.position.y = .55; this.halo.scale.setScalar(3.2); g.add(this.halo); }
    if (!Q.lite) { this.light = new THREE.PointLight(0xff8a3c, 0, 13, 1.6); W.scene.add(this.light); } W.scene.add(g); this.k = 0; this.cur = null; this.near = null; this.t = 0; this.acc = 0; this.move(this.L.find((f) => f.id === quest.p.at) || this.L[0]);
  }
  lit(f) { return !!this.q.p.fires[f.id]; }
  // al lado del punto de llegada, a la vista, fuera de la arena y sin estorbar el paso
  spot(z, T) {
    const [x, zz, yaw] = z.at, s = Math.sin(yaw), c = Math.cos(yaw), p = V3(); let best = null, bs = -1e9;
    for (let f = -3; f <= 5; f += .5) for (let l = -4; l <= 4; l += .5) { const d = Math.hypot(f, l); if (d < 1.7 || d > 5) continue; const a = x + s * f - c * l, b = zz + c * f + s * l; if (z.id !== 'farolero' && Math.hypot(a - z.x, b - z.z) < z.r + 1.6) continue; if (T.inside(a, b)) continue; p.set(a, 0, b); T.collide(p, .95); if (Math.hypot(p.x - a, p.z - b) > .02) continue; const g = groundH(a, b); let st = 0; for (const [u, v] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) st = Math.max(st, Math.abs(groundH(a + u, b + v) - g)); if (st > .16 || Math.abs(g - groundH(x, zz)) > .9) continue; const o = V3(x, groundH(x, zz) + 1, zz), e = V3(a - x, 0, b - zz).normalize(); if (T.clip(o, e, d) < d - .05) continue; const q = -Math.abs(d - 2.9) - Math.abs(Math.abs(l) - 1.6) * .7 + (f > 0 ? 1.5 : 0) - st * 6 + (l > 0 ? .1 : 0); if (q > bs) { bs = q; best = { x: a, z: b }; } }
    return best || { x: x + s * 2.2 - c * 1.4, z: zz + c * 2.2 + s * 1.4, bad: true };
  }
  move(f) {
    this.cur = f; const g = this.g, e = .7, n = V3(groundH(f.x - e, f.z) - groundH(f.x + e, f.z), 2 * e, groundH(f.x, f.z - e) - groundH(f.x, f.z + e)).normalize(); g.position.set(f.x, f.y, f.z); this.ash.quaternion.setFromUnitVectors(V3(0, 1, 0), n); this.hot.quaternion.copy(this.ash.quaternion); this.k = this.lit(f) ? 1 : 0; this.ash.material.color.setScalar(f.zone.sub ? .42 : 1); this.light?.position.set(f.x, f.y + .95, f.z);
    const p = this.pool.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundH(f.x + p.getX(i), f.z + p.getZ(i)) - f.y + .035); p.needsUpdate = true; this.pool.position.set(f.x, f.y, f.z);
  }
  frame(dt) {
    const W = this.W, p = W.player.pos; this.t += dt; let b = null, m = 1e9; for (const f of this.L) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < m) { m = d; b = f; } } if (b !== this.cur) this.move(b); const on = m < this.far; this.g.visible = this.pool.visible = on; if (this.light) this.light.visible = true;
    this.near = m < REACH && !W.fight && !W.over && !W.fade && Math.abs(p.y - b.y) < 1.2 ? b : null; const lit = this.lit(b); this.k = damp(this.k, lit ? 1 : 0, 2.6, dt); const t = this.t, k = this.k, fl = k * (.86 + .08 * Math.sin(t * 11.3) + .06 * Math.sin(t * 23.7 + 1) + .05 * Math.sin(t * 5.1 + 2)), ns = 1 + .35 * (W.night?.value || 0);
    for (const q of this.fl) { const u = q.material.uniforms; u.uT.value = t; u.uK.value = 1.05 * k; u.uS.value.y = q.userData.h * (.35 + .65 * k) * (.94 + .1 * fl); q.visible = k > .01; } this.hot.material.emissiveIntensity = .5 + (this.light ? 2.6 : 1.9) * fl; this.uH.value = .15 + 2.6 * fl; this.halo.material.opacity = .2 * fl * ns; this.pool.material.opacity = (this.light ? .16 : .75) * fl * ns; if (this.light) this.light.intensity = on ? 15 * fl : 0;
    if (W.audio.mapa && Math.abs(p.y - b.y) < 6) { const v = m < 15 ? (1 - m / 15) ** 1.6 * k : 0; W.audio.bucle('fuego', .55 * v); W.audio.bucle('chisporroteo', .3 * v); } if (!on || m > 45 || k < .05) return; const R = W.fx.R; if (R() < dt * (this.Q.lite ? 7 : 14) * k) W.fx.spark.add(b.x + (R() - .5) * .4, b.y + .25 + R() * .4, b.z + (R() - .5) * .4, (R() - .5) * .5, .7 + R() * 1.1, (R() - .5) * .5, 1 + R() * 1.4, .018 + R() * .022, [1, .5, .14], .95, -.25, .5); if (R() < dt * 2.2 * k) W.fx.dust.add(b.x + (R() - .5) * .2, b.y + 1, b.z + (R() - .5) * .2, (R() - .5) * .2, .6 + R() * .3, (R() - .5) * .2, 2.4, .25, [.2, .19, .18], .1, -.06, .4, .35);
    if (!W.audio.mapa && m < 14 && (this.acc -= dt) < 0) { this.acc = .05 + R() * .32; const v = (1 - m / 14) ** 2 * k; W.audio.noise(.025 + R() * .05, 2600 + R() * 2600, 900, .16 * v * (.3 + R()), 'bandpass', 1.5); if (R() < .3) W.audio.noise(.5, 220, 140, .12 * v, 'lowpass', 1, 0, .15); }
  }
  // prende la hoguera la primera vez; true si es nueva
  kindle(f) { if (this.lit(f)) return false; this.q.p.fires[f.id] = 1; this.q.save(); const W = this.W, R = W.fx.R; for (let i = 0; i < 46; i++) W.fx.spark.add(f.x + (R() - .5) * .5, f.y + .2, f.z + (R() - .5) * .5, (R() - .5) * 1.8, 1.2 + R() * 2.6, (R() - .5) * 1.8, .9 + R() * 1.3, .02 + R() * .035, [1, .5, .14], 1, .3, .6); W.audio.ignite(); return true; }
}
