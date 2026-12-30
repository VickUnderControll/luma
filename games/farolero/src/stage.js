// Escenario a escala 1:1 (1 unidad = 1 m). x = este, z = sur, alineado con las fachadas.
// Volúmenes de las casas: Dirección General del Catastro. Posición de árboles y bancos: ortofoto PNOA (IGN).
// Lo visual va en `group`; colisiones y alturas son independientes, para poder cambiarlo por un escaneo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import PLAZA from './plaza.json';
import { V3, clamp, ss, rng, nearFade } from './util.js';
import { faceOf, CARS } from './facades.js';
import { car, containers } from './street.js';
import { BOX } from './town/field.js';

// El pueblo entero (src/town) se engancha aquí; sin él, la plaza funciona sola
let TOWN = null, RING = null; export const setTown = (t) => { TOWN = t; }; export const setRing = (r) => { RING = r; }; // RING: arena cerrada durante el combate, {x,z,r} o 'plaza'
export const ARENA = { x0: -17.1, x1: 12.1, z0: -18.4, z1: 25.6 };
const TOP = 0.45, PX0 = -9.3, PX1 = 12.56, PZ0 = -10.5, PZ1 = 14.5;
const TREES = [ // x, z, radio de copa, altura, tipo (p = plátano en las esquinas, n = naranjo)
  [-8.1, -9.4, 2.6, 7.2, 'p'], [6.9, -9.4, 3.1, 8, 'p'], [8.4, -1.1, 1.35, 3.7, 'n'], [8.3, 4, 1.4, 3.8, 'n'], [-8.3, 4.3, 1.3, 3.6, 'n'],
  [-7.6, 12.9, 2.8, 7.8, 'p'], [-2.7, 13.5, 1.4, 3.7, 'n'], [3.2, 13.5, 1.4, 3.7, 'n'], [8, 13.2, 2.3, 6.6, 'p']];
const LAMPS = [[0.45, -10], [8.3, 9], [-8.5, 0.6], [0.25, 13.7], [-8.4, 9.4]];
const BENCHES = [[-8.4, -2.9, 0], [-8.4, 7, 0], [8.4, 6.6, Math.PI], [8.4, -4.2, Math.PI], [5.6, 13.7, Math.PI / 2], [-5.2, 13.7, Math.PI / 2]]; // giro: hacia dónde mira
const BINS = [[-8.3, 11.2], [8.4, 11.2], [-8.4, -5.4]];
const HUT = { x0: -5.1, x1: -0.4, z0: -15.2, z1: -10.7, h: 3.78 };

const road = (z) => 0.28 * ss(2, 17, z) - .15 * (1 - ss(-17, -9, z));
// Esquina noreste: los escalones doblan y bajan a la acera de las casas, que sube hasta enrasar con la plaza
const EX = 9.9, EZ = -2, NT = 1.1, ET = .32, RISE = .15, FENCE = 7.9;
const walk = (z) => road(z) + .1 + (TOP - .1 - road(z)) * clamp((z + 13.8) / (EZ + 13.8), 0, 1);
export function groundH(x, z) { if (x > 3000 && TOWN?.sub) return TOWN.sub.y(x, z); return TOWN && !(x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1) ? TOWN.F.y(x, z) : plazaH(x, z); }
function plazaH(x, z) {
  let h = road(z);
  if (x < -16.3) h += 0.12;
  if (x > HUT.x1 && x <= PX1 + .5 && z < EZ && (z < PZ0 || x > EX)) { // escalones norte y este
    const n = Math.max(Math.ceil((PZ0 - z) / NT), Math.ceil((x - EX) / ET), 1); return Math.max(x > EX && z > -19 ? walk(z) : h, TOP - RISE * n);
  }
  if (z >= PZ0 && z <= PZ1) {
    if (x >= PX0) return TOP;
    if (x >= PX0 - 0.6) h = Math.max(h, x >= PX0 - 0.3 ? 0.3 : 0.15);
  } else if (z < PZ0 && x >= PX0 - .6 && x < HUT.x0) h = Math.max(h, TOP - RISE * Math.max(Math.ceil((PZ0 - z) / .5), Math.ceil((PX0 - x) / .3)));
  return h;
}

const circles = [[-10.4, -17.6, .22], ...TREES.map(([x, z, r]) => [x, z, 0.12 + r * 0.05]), ...LAMPS.map(([x, z]) => [x, z, 0.2]), ...BINS.map(([x, z]) => [x, z, 0.24])];
const boxes = [[HUT.x0, HUT.z0, HUT.x1, HUT.z1], ...BENCHES.map(([x, z, a]) => Math.abs(Math.cos(a)) > .5 ? [x - 0.3, z - 0.9, x + 0.3, z + 0.9] : [x - 0.9, z - 0.3, x + 0.9, z + 0.3]),
  [PX0, PZ0 - .02, HUT.x0, PZ0 + .12], [HUT.x1, PZ0 - .02, FENCE, PZ0 + .12],
  ...CARS.map(([x, z, , k]) => { const l = k === 'sedan' ? 2.3 : 2.1; return [x - .9, z - l, x + .9, z + l]; }), [-7.8, -18.2, -2.2, -17.3], [-7.3, -17, -5.9, -15.6], [0, -17.3, 1.4, -15.9], [.3, -18.8, 1.9, -17.6]];
export function collide(p, r, big = false) {
  if (!TOWN || (p.x > BOX.x0 - 3 && p.x < BOX.x1 + 3 && p.z > BOX.z0 - 3 && p.z < BOX.z1 + 3)) props(p, r, big); if (TOWN) TOWN.collide(p, r, big); // en los subterráneos (x > 3000) responde el plano
  if (!TOWN || RING === 'plaza') { p.x = clamp(p.x, ARENA.x0 + r, ARENA.x1 - r); p.z = clamp(p.z, ARENA.z0 + r, ARENA.z1 - r); } else if (RING) { const dx = p.x - RING.x, dz = p.z - RING.z, d = Math.hypot(dx, dz), m = RING.r - r; if (d > m) { p.x = RING.x + dx / d * m; p.z = RING.z + dz / d * m; } }
}
export const inRing = (x, z) => !RING || (RING === 'plaza' ? x > ARENA.x0 && x < ARENA.x1 && z > ARENA.z0 && z < ARENA.z1 : Math.hypot(x - RING.x, z - RING.z) < RING.r);
function props(p, r, big) {
  for (const [x, z, cr] of circles) {
    const dx = p.x - x, dz = p.z - z, m = cr + r * (big ? 0.6 : 1), d = Math.hypot(dx, dz);
    if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; }
  }
  for (const [x0, z0, x1, z1] of boxes) {
    const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else {
      const e = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = e.indexOf(Math.min(...e));
      if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r;
    }
  }
}
// Acorta la cámara contra la caseta y las fachadas
export function camClip(from, dir, max) {
  if (from.x > 3000 && TOWN?.sub) return Math.max(.4, TOWN.sub.clip(from, dir, max));
  let t = max;
  const lim = (o, d, lo, hi) => { if (d > 1e-5) t = Math.min(t, (hi - o) / d); else if (d < -1e-5) t = Math.min(t, (lo - o) / d); };
  if (TOWN) t = TOWN.clip(from, dir, max); else { lim(from.x, dir.x, -17.35, 12.35); lim(from.z, dir.z, -30, 26.2); }
  let a = 0, b = t;
  for (const [o, d, lo, hi] of [[from.x, dir.x, HUT.x0 - 0.2, HUT.x1 + 0.2], [from.z, dir.z, HUT.z0 - 0.2, HUT.z1 + 0.2], [from.y, dir.y, -1, 5]]) {
    if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return Math.max(0.6, t); continue; }
    const u = (lo - o) / d, v = (hi - o) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v));
  }
  if (a < b && a > 0) t = Math.min(t, a);
  return Math.max(0.6, t);
}

const TL = new THREE.TextureLoader();
// cada imagen se carga una vez y se comparte. Mientras no ha llegado, el material va sin mapas: con el mapa vacío la rugosidad es cero y todo parece cromado
const TEX = {};
const tex = (url, srgb) => TEX[url] ||= (() => { const e = { ok: false, w: [] }; e.t = TL.load(url, () => { e.ok = true; e.w.splice(0).forEach((f) => f()); }); if (srgb) e.t.colorSpace = THREE.SRGBColorSpace; return e; })();
export function pbr(name, sx, sy, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...opts });
  for (const [k, s, srgb] of [['map', 'c', true], ['normalMap', 'n'], ['roughnessMap', 'r']]) {
    if (k in opts) continue; const e = tex(`tex/${name}_${s}.jpg`, srgb), put = () => { const x = e.t.clone(); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(1 / sx, 1 / sy); x.anisotropy = 8; m[k] = x; m.needsUpdate = true; };
    if (e.ok) put(); else e.w.push(put);
  }
  return m;
}

// Tubo con grosor variable; uv en metros
let detail = 1; // < 1 solo en móvil: menos segmentos en troncos, ramas y hierros
export function limb(pts, r0, r1, seg = 8, rad = 9, wob = 0) {
  if (detail < 1) { seg = Math.max(2, Math.round(seg * detail)); rad = Math.max(4, Math.round(rad * detail)); }
  const cv = new THREE.CatmullRomCurve3(pts), fr = cv.computeFrenetFrames(seg), len = cv.getLength(), P = [], N = [], U = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = cv.getPointAt(t), r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2, k = r * (1 + wob * Math.sin(a * 3 + t * 5) + wob * Math.sin(a * 2 - t * 9));
      const n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      P.push(c.x + n.x * k, c.y + n.y * k, c.z + n.z * k); N.push(n.x, n.y, n.z); U.push(j / rad * Math.max(0.35, r0 * 6.3), t * len);
      if (i < seg && j < rad) { const q = i * (rad + 1) + j; I.push(q, q + 1, q + rad + 1, q + 1, q + rad + 2, q + rad + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

export function lampPost(withHead = true) { // farola fernandina de 3,9 m; devuelve geometrías
  const prof = [[.2, 0], [.2, .12], [.15, .16], [.15, .5], [.18, .54], [.11, .64], [.1, .95], [.13, 1], [.07, 1.08], [.055, 1.6], [.075, 1.64], [.05, 1.7], [.04, 2.75], [.07, 2.8], [.035, 2.88], [.035, 3.05], [.11, 3.1], [.12, 3.14]];
  const iron = [new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 14)], glass = [];
  if (withHead) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, b = new THREE.BoxGeometry(.018, .5, .018); b.rotateZ(-.2); b.translate(.175, 3.38, 0); b.rotateY(a); iron.push(b);
      const e = new THREE.BoxGeometry(.33, .025, .02); e.translate(0, 3.62, .16); e.rotateY(i * Math.PI / 2); iron.push(e);
    }
    const cap = new THREE.ConeGeometry(.3, .2, 4); cap.rotateY(Math.PI / 4); cap.translate(0, 3.73, 0); iron.push(cap);
    const c2 = new THREE.ConeGeometry(.12, .16, 4); c2.rotateY(Math.PI / 4); c2.translate(0, 3.88, 0); iron.push(c2);
    const f = new THREE.SphereGeometry(.03, 8, 6); f.translate(0, 3.99, 0); iron.push(f);
    const g = new THREE.CylinderGeometry(.2, .125, .46, 4, 1, true); g.rotateY(Math.PI / 4); g.translate(0, 3.38, 0); glass.push(g);
  }
  return { iron: mergeGeometries(iron.map((g) => (g.index ? g.toNonIndexed() : g))), glass: glass[0] };
}

// Interior tras los cristales: cuatro variantes en una tira (visillos corridos, medio abiertos, visillo bajo y cuarto a oscuras)
const room = (g, v) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (v + .02 + u.getX(i) * .96) / 4); };
function rooms(glow) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  for (let v = 0; v < 4; v++) {
    const X = v * 256, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, glow ? '#c9a070' : '#0b0d0f'); g.addColorStop(1, glow ? '#6a4a2c' : '#1b1a18'); x.fillStyle = g; x.fillRect(X, 0, 256, 256);
    x.fillStyle = glow ? '#4a301a' : '#262019'; if (v !== 0) { x.fillRect(X + 150, 150, 70, 106); x.fillRect(X + 40, 190, 80, 66); }
    const cloth = (a, b, y) => { for (let i = a; i < b; i++) { const k = .62 + .26 * Math.sin(i * .37 + Math.sin(i * .11) * 2) + .12 * Math.sin(i * .93 + v), q = glow ? [255 * k, 226 * k, 180 * k] : [104 * k, 101 * k, 93 * k]; x.fillStyle = `rgba(${q.map(Math.round).join()},.93)`; x.fillRect(X + i, y, 1, 256 - y); } };
    if (v === 0) cloth(0, 256, 0); if (v === 1) { cloth(0, 78, 0); cloth(182, 256, 0); } if (v === 2) cloth(0, 256, 120);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildStage(scene, Q) {
  detail = Q.detail || 1; const group = new THREE.Group(); scene.add(group);
  const time = { value: 0 }, sunDir = V3(-0.66, 0.46, 0.6).normalize();
  const R = rng(41), st0 = {};
  const wet = (m) => m;
  const M = {
    plaster: pbr('plaster', 2.6, 2.6, { vertexColors: true }),
    brick: pbr('brick', 1.05, 1.05), brickY: pbr('brick', 1.05, 1.05, { color: new THREE.Color(1.75, 1.6, 1.15) }), step: pbr('step', .62, .36), tile: pbr('tile', 2.4, 2.4),
    hut: pbr('hut', 1, 1), socle: pbr('socle', 1.3, .8), bricksoc: pbr('bricksoc', 1.3, .7), door: pbr('door', 1, 1), orange: pbr('orange', 1.5, 1, { color: 0x9aa08c }), fruit: new THREE.MeshStandardMaterial({ color: 0xf07a12, roughness: .55 }),
    bin: new THREE.MeshStandardMaterial({ map: TL.load('tex/bin.png'), alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: .3 }), bag: new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: .35, side: THREE.DoubleSide }),
    asphalt: pbr('asphalt', 5, 5), roof: pbr('roof', 1.15, 1.7, { side: THREE.DoubleSide }), bark: pbr('bark', 0.9, 0.9), wood: pbr('wood', 0.9, 2),
    iron: new THREE.MeshStandardMaterial({ color: 0x16181a, metalness: 0.75, roughness: 0.48 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.6 }),
    blind: new THREE.MeshStandardMaterial({ color: 0x8f8b7c, roughness: 0.8 }),
    dark: new THREE.MeshPhysicalMaterial({ map: rooms(), roughness: .06, ior: 2.1, envMapIntensity: 1.5 }),
    lit: new THREE.MeshPhysicalMaterial({ map: rooms(), emissiveMap: rooms(true), roughness: .06, ior: 2.1, envMapIntensity: 1.5, emissive: 0xffc58a, emissiveIntensity: 0 }),
    col: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), plast: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }),
    rub: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: .82 }), steel: new THREE.MeshStandardMaterial({ color: 0x9a9c9b, roughness: .38, metalness: .8 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xd8d2c0, roughness: 0.25, emissive: 0xffb45e, emissiveIntensity: 2.2, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  };
  // Coches: el atlas separa pintura (R del mapa m) de cristal, faros y plásticos; en PC la pintura lleva barniz
  for (const k of ['hatch', 'sedan', 'suv']) {
    const t = (n, x, srgb) => { const q = TL.load(`tex/car_${k}_${n}.${x}`); q.anisotropy = 8; if (srgb) q.colorSpace = THREE.SRGBColorSpace; return q; }, mm = t('m', 'jpg');
    const o = { vertexColors: true, map: t('c', 'webp', true), normalMap: t('n', 'jpg'), normalScale: new THREE.Vector2(.7, .7), roughnessMap: mm, metalnessMap: mm, metalness: 1, roughness: 1, alphaTest: .5, envMapIntensity: 1.25 };
    const m = M['car_' + k] = Q.lite ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: .09 });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'float pm=texture2D(roughnessMap,vRoughnessMapUv).r; diffuseColor.rgb*=mix(vec3(1.),vColor,smoothstep(.1,.9,pm));')
      .replace('#include <clearcoat_normal_fragment_maps>', '').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=smoothstep(.3,.9,pm);\n#endif'); };
  }
  // Desgaste en coordenadas de mundo, para que no se note la repetición: manchas, chorreones, grietas y suciedad a ras de suelo
  const grime = { value: TL.load('tex/grime.jpg') }; grime.value.wrapS = grime.value.wrapT = THREE.RepeatWrapping; grime.value.anisotropy = 4;
  const mojado = { value: 0 }, gotea = { value: 0 }; // suelo mojado y gotas sobre los charcos
  const GOTA = 'float hW(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } vec2 gota(vec2 p){ vec2 i=floor(p),f=fract(p)-.5; float h=hW(i),t=fract(uTw*1.25+h); f-=vec2(h-.5,fract(h*7.3)-.5)*.5; float d=length(f); return f/max(d,.01)*sin((d-t*.42)*60.)*smoothstep(.07,0.,abs(d-t*.42))*(1.-t); }';
  const worn = (m, code, rough = '', agua) => {
    if (agua) { code += 'float up=smoothstep(.75,.95,abs(normalize(cross(dFdx(vW),dFdy(vW))).y)); wt=uWet*up; pd=wt*smoothstep(.5,.62,texture2D(uG,vW.xz*.027+.4).r); diffuseColor.rgb*=mix(1.,.56,wt)*mix(1.,.72,pd);'; rough += 'roughnessFactor=mix(roughnessFactor,mix(.34,.05,pd),wt);'; }
    m.customProgramCacheKey = () => code + rough; m.onBeforeCompile = (s) => {
      s.uniforms.uG = grime; if (agua) Object.assign(s.uniforms, { uWet: mojado, uGo: gotea, uTw: time }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uG; float gr;' + (agua ? 'uniform float uWet,uGo,uTw; float wt,pd; ' + GOTA : '')).replace('#include <color_fragment>', '#include <color_fragment>\n{' + code + '}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough);
      if (agua) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),pd*.93)' + (Q.lite ? '' : '+(viewMatrix*vec4(gota(vW.xz*3.1).x,0.,gota(vW.xz*3.1).y,0.)).xyz*pd*uGo*.3') + ');');
    }; };
  worn(M.plaster, `float h=vW.x+vW.z; vec3 a=texture2D(uG,vec2(h,vW.y)*.085).rgb, b=texture2D(uG,vec2(h*.31,vW.y*.045)+.37).rgb; gr=a.r;
    diffuseColor.rgb*=mix(vec3(.84,.82,.79),vec3(1.07,1.06,1.04),a.r); diffuseColor.rgb*=1.-smoothstep(.6,1.,b.g)*(.07+.18*smoothstep(.35,.9,a.r))*vec3(.8,.95,1.15);
    diffuseColor.rgb*=1.-.4*a.b*smoothstep(.45,.75,b.r); diffuseColor.rgb*=mix(vec3(.55,.48,.4),vec3(1.),smoothstep(.0,.85,vW.y+(b.r+a.g)*.5-.5));`);
  for (const k of ['brick', 'brickY']) worn(M[k], `float h=vW.x+vW.z; vec3 a=texture2D(uG,vec2(h,vW.y)*.11).rgb; diffuseColor.rgb*=mix(.68,1.16,a.r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.47,.42),smoothstep(.82,1.,a.g)*.3); diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.8,vW.y+a.g*.4-.3));`);
  worn(M.tile, `vec3 a=texture2D(uG,vW.xz*.052).rgb; gr=a.r; diffuseColor.rgb*=mix(vec3(.76,.74,.72),vec3(1.1,1.08,1.05),a.r)*(1.-.35*smoothstep(.8,1.,a.g)*(1.-a.r))*vec3(.92,.85,.74);`, 'roughnessFactor*=mix(1.12,.72,smoothstep(.45,.95,gr));', true);
  worn(M.asphalt, `vec3 a=texture2D(uG,vW.xz*.041).rgb, b=texture2D(uG,vW.zx*.19+.5).rgb; gr=b.r; diffuseColor.rgb*=mix(.72,1.3,a.r)*mix(.9,1.08,b.r); diffuseColor.rgb*=1.-.6*a.b; diffuseColor.rgb*=1.-.4*smoothstep(.8,.95,b.r*(1.-a.r*.5));`, 'roughnessFactor*=mix(1.05,.8,gr);', true);
  const VC = ['plaster', 'col', 'plast', 'car_hatch', 'car_sedan', 'car_suv'], L = {}; const push = (m, g) => { const h = g.index ? g.toNonIndexed() : g; if (VC.includes(m) && !h.attributes.color) paint(h, [1, 1, 1]); (L[m] ||= []).push(h); };
  const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const boxUV = (g) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.7) u.setXY(i, p.getX(i), p.getZ(i)); else if (ax > 0.7) u.setXY(i, p.getZ(i), p.getY(i)); else u.setXY(i, p.getX(i), p.getY(i)); } return g; };
  const swap = (g) => { const n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < u.count; i++) if (Math.abs(n.getY(i)) > .7) u.setXY(i, u.getY(i), u.getX(i)); return g; };
  const diag = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const x = u.getX(i), y = u.getY(i); u.setXY(i, (x + y) * .7071, (y - x) * .7071); } return g; };
  const stepBox = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); push('step', swap(boxUV(g))); };
  const box = (m, x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); boxUV(g); push(m, g); return g; };

  // ---- Suelo
  const gr = new THREE.PlaneGeometry(BOX.x1 - BOX.x0, BOX.z1 - BOX.z0, Q.lite ? 4 : 20, 60); gr.rotateX(-Math.PI / 2); gr.translate((BOX.x0 + BOX.x1) / 2, 0, (BOX.z0 + BOX.z1) / 2);
  { const p = gr.attributes.position, u = gr.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, road(p.getZ(i))); u.setXY(i, p.getX(i), p.getZ(i)); } gr.computeVertexNormals(); }
  push('asphalt', gr);
  for (const [x0, x1, z0, z1] of [[PX0, EX, PZ0, PZ1], [EX, PX1 - .02, EZ, PZ1]]) { const g = new THREE.BoxGeometry(x1 - x0, TOP + 1, z1 - z0); g.translate((x0 + x1) / 2, TOP / 2 - .5, (z0 + z1) / 2); push('tile', diag(boxUV(g))); }
  { const g = new THREE.BoxGeometry(PX1 - EX, .6, 17, 1, 1, 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + EZ - 8.5; p.setXYZ(i, p.getX(i) + (EX + PX1) / 2, p.getY(i) - .3 + walk(z), z); } g.computeVertexNormals(); push('tile', boxUV(g)); }
  { // peldaños de ladrillo a sardinel: el canto en ladrillo y la huella de baldosa
    const tread = (x0, x1, z0, z1, y) => { box('step', (x0 + x1) / 2, y - .4, (z0 + z1) / 2, x1 - x0, .8, z1 - z0); };
    for (let i = 3; i >= 1; i--) { const y = TOP - RISE * i, zf = PZ0 - NT * i, xe = EX + ET * i; const nose = .34;
      box('tile', (HUT.x1 + xe - nose) / 2, y - .41, (zf + nose + PZ0) / 2, xe - nose - HUT.x1, .8, PZ0 - zf - nose); tread(HUT.x1, xe, zf, zf + nose, y); stepBox(xe - ET / 2, y - .4, (zf + EZ) / 2, ET, .8, EZ - zf);
      tread(PX0 - .3 * i, HUT.x0, PZ0 - .5 * i, PZ0 - .5 * (i - 1), y); if (i < 3) stepBox(PX0 - .3 * i + .15, y - .4, PZ0 - .25 * i, .3, .8, .5 * i); }
    box('step', (PX0 + EX) / 2, TOP - .245, PZ0 + .1, EX - PX0, .5, .3); stepBox(EX - .1, TOP - .245, (PZ0 + EZ) / 2, .3, .5, EZ - PZ0); box('step', (EX + PX1) / 2, TOP - .245, EZ + .1, PX1 - EX, .5, .3);
  }
  for (let i = 0; i < 2; i++) stepBox(PX0 - .15 - i * .3, .3 - i * .15 - .25, (PZ0 + PZ1) / 2, .3, .5, PZ1 - PZ0);
  stepBox(PX0 + .06, TOP - .245, (PZ0 + PZ1) / 2, .3, .5, PZ1 - PZ0 + .01);
  box('step', (PX0 + PX1) / 2, TOP - .245, PZ1 - .1, PX1 - PX0, .5, .24);
  { const zc = (BOX.z0 + BOX.z1) / 2, g = new THREE.BoxGeometry(1.3, .5, BOX.z1 - BOX.z0, 1, 1, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - 16.95, p.getY(i) - .13 + road(p.getZ(i) + zc), p.getZ(i) + zc); boxUV(g); push('tile', g); }

  // ---- Casas
  const area = (p) => p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0);
  const vols = PLAZA.map((b) => {
    let p = b.p.filter((q, i, a) => { const o = a[(i + a.length - 1) % a.length], n = a[(i + 1) % a.length], c = (q[0] - o[0]) * (n[1] - q[1]) - (q[1] - o[1]) * (n[0] - q[0]); return faceOf(o, q) !== faceOf(q, n) || Math.abs(c) > 0.12 * Math.hypot(n[0] - o[0], n[1] - o[1]); }); // el vértice donde cambia la fachada no se quita: por eso faltaba la casa de la esquina sureste
    if (p.length < 3) p = b.p; if (area(p) < 0) p = [...p].reverse();
    return { p, f: b.f, H: b.f === 1 ? 3.6 : b.f * 3.05 + 0.5, r: b.r };
  }).filter((v) => { const cx = v.p.reduce((s, q) => s + q[0], 0) / v.p.length, cz = v.p.reduce((s, q) => s + q[1], 0) / v.p.length; return !(cx > -7 && cx < 1 && cz > -17 && cz < -9); });
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > z) !== (v > z) && x < (u - a) * (z - b) / (v - b) + a) c = !c; } return c; };
  const at = (x, z, not) => vols.find((v) => v !== not && inside(v.p, x, z));
  const pub = (x, z) => (x > -17.7 && x < 12.7 && z > -34 && z < 27) || (z > -32 && z < -19.5) || (x > -5.7 && x < 2.3 && z > 20);
  const tints = [[1, 1, 1], [1, .985, .95], [1, .96, .87], [.97, .98, 1], [1, .93, .8]], socle = [[.78, .55, .28], [.5, .5, .5], [.62, .36, .25], [.85, .68, .4]];

  const own = vols.filter((v) => v.p.some((a, i) => faceOf(a, v.p[(i + 1) % v.p.length])));
  const solids = [], polys = own.map((v) => v.p.flatMap(([x, z]) => [x * 100, z * 100])); // contorno de las casas de la plaza: por aquí no se entra
  for (const v of own) {
    const rr = rng(v.r * 977 + 5), tint = tints[Math.floor(rr() * tints.length)], soc = socle[Math.floor(rr() * socle.length)], n = v.p.length, isBrick = v.p.every((q) => q[1] > 14) ? rr() < .55 : rr() < .1, sm = ['plaster', 'bricksoc', 'socle', 'bricksoc'][Math.floor(rr() * 4)], trim = [[.2, .42, .24], [.78, .53, .2], [.6, .3, .2], [1, 1, 1]][Math.floor(rr() * 4)];
    const E = v.p.map((a, i) => {
      const b = v.p[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], nn = [t[1], -t[0]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const o = at(mx + nn[0] * .25, mz + nn[1] * .25, v);
      return { a, b, len, t, n: nn, o, street: !o && len > 1.6 && pub(mx + nn[0] * 2.5, mz + nn[1] * 2.5) && !at(mx + nn[0] * 3, mz + nn[1] * 3, v) };
    });
    const FV = E.map((e) => e.street && faceOf(e.a, e.b)).find(Boolean);
    const main = E.filter((e) => e.street).sort((a, b) => b.len - a.len)[0];
    const depth = main ? Math.max(...v.p.map(([x, z]) => -(x - main.a[0]) * main.n[0] - (z - main.a[1]) * main.n[1])) : 0, sl = depth > 9 ? .14 : .3;
    const top = (x, z) => v.H + (main ? sl * Math.max(0, -(x - main.a[0]) * main.n[0] - (z - main.a[1]) * main.n[1]) : 0);
    // tejado
    const tri = THREE.ShapeUtils.triangulateShape(v.p.map(([x, z]) => new THREE.Vector2(x, z)), []), P = [], U = [];
    const T = main ? main.t : [1, 0], O = main ? main.a : v.p[0], NN = main ? main.n : [0, 1];
    const vert = (x, z, lift = 0) => { P.push(x, top(x, z) + .04 + lift, z); U.push((x - O[0]) * T[0] + (z - O[1]) * T[1], -(x - O[0]) * NN[0] - (z - O[1]) * NN[1]); };
    for (const f of tri) { const [i, j, k] = f, A = v.p[i], B = v.p[j], C = v.p[k], cr = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); for (const q of cr < 0 ? [A, B, C] : [A, C, B]) vert(q[0], q[1]); }
    if (main && !FV?.gable) { // alero
      const o = .38, a = main.a, b = main.b, y = v.H + .04, c = [a[0] + NN[0] * o, a[1] + NN[1] * o], d = [b[0] + NN[0] * o, b[1] + NN[1] * o], y2 = y - sl * o;
      for (const [q, yy] of [[a, y], [b, y], [d, y2], [a, y], [d, y2], [c, y2]]) { P.push(q[0], yy, q[1]); U.push((q[0] - O[0]) * T[0] + (q[1] - O[1]) * T[1], yy === y ? 0 : -o); }
      for (let s = .1; s < main.len; s += .23) { const g = new THREE.CylinderGeometry(.095, .1, .3, 7, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(Math.atan2(-NN[1], NN[0])); g.translate(a[0] + T[0] * s + NN[0] * .33, y2 + .03, a[1] + T[1] * s + NN[1] * .33); push('roof', g); }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); rg.computeVertexNormals(); push(main || R() < .5 ? 'roof' : 'asphalt', rg);

    for (const e of E) {
      if (!e.o) solids.push([...e.a, ...e.b, v.H]);
      else { // medianera a medias: el trozo que da al aire se pinta y choca
        const P = (t, o = 0) => [e.a[0] + e.t[0] * t + e.n[0] * o, e.a[1] + e.t[1] * t + e.n[1] * o]; let t0 = -1; for (let t = .1; t <= e.len + .19; t += .2) { const free = t < e.len && !at(...P(t, .25), v); if (free && t0 < 0) t0 = Math.max(0, t - .1); if (!free && t0 >= 0) { const t1 = Math.min(e.len, t - .1); if (t1 - t0 > .5) { const A = P(t0), B = P(t1), g = new THREE.PlaneGeometry(t1 - t0, v.H + 1.2).rotateY(Math.atan2(e.n[0], e.n[1])).translate((A[0] + B[0]) / 2, v.H / 2 - .1, (A[1] + B[1]) / 2); solids.push([...A, ...B, v.H]); push('plaster', paint(boxUV(g), [.95, .93, .9])); } t0 = -1; } }
      }
      const h0 = top(...e.a), h1 = top(...e.b); if (e.o && e.o.H >= Math.max(h0, h1) - .3) continue;
      const base = e.o ? e.o.H - .3 : -.5, F = e.street ? faceOf(e.a, e.b) : null, wm = (FV ? FV.brick : isBrick) ? (FV?.gable ? 'brickY' : 'brick') : 'plaster', ft = FV?.tint;
      const X = new THREE.Matrix4().makeBasis(V3(e.t[0], 0, e.t[1]), V3(0, 1, 0), V3(e.n[0], 0, e.n[1])).setPosition(e.a[0], 0, e.a[1]);
      // El recorrido (x hacia +t, n hacia fuera) puede quedar espejado: se corrige invirtiendo caras
      const mir = X.determinant() < 0;
      const add = (m, g, c) => { if (g.index) g = g.toNonIndexed(); g.applyMatrix4(X); if (mir) flip(g); if (VC.includes(m)) paint(g, c || ft || tint); push(m, g); };
      const bx = (m, x, y, z, w, h, d, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); boxUV(g); add(m, g, c); };
      const gb = F?.gable ? [[e.len * .72, h1 + F.gable * .45], [e.len * .56, h1 + F.gable], [e.len * .44, h1 + F.gable], [e.len * .28, h1 + F.gable * .45]] : [];
      const s = new THREE.Shape([[0, base], [e.len, base], [e.len, h1], ...gb, [0, h0]].map(([x, y]) => new THREE.Vector2(x, y))), holes = [];
      const along = (w) => F.axis === 'x' ? (w - e.a[1]) * e.t[1] : (w - e.a[0]) * e.t[0];
      if (F) {
        const lift = road((e.a[1] + e.b[1]) / 2);
        for (const [w0, y0, w, h, k, o = {}] of F.holes) {
          const cx = along(w0), y = y0 + (y0 < 3 ? lift * .5 : 0); if (cx - w / 2 < .1 || cx + w / 2 > e.len - .1 || y + h > Math.min(h0, h1) - .1) continue;
          s.holes.push(k === 'ojo' ? new THREE.Path().absarc(cx, y + h / 2, w / 2, 0, Math.PI * 2, true) : new THREE.Path([[cx - w / 2, y], [cx - w / 2, y + h], [cx + w / 2, y + h], [cx + w / 2, y]].map(([a, b]) => new THREE.Vector2(a, b)))); holes.push([cx, y, w, h, k, o]);
        }
        const bot = holes.filter((q) => q[1] < 1.1 && q[4] !== 'balcon').sort((a, b) => a[0] - b[0]);
        if (F.soc) { const [m, c, sh] = F.soc; let x = 0; for (const [cx, y, w] of [...bot.filter((q) => q[1] < lift + sh), [e.len, 0, 0]]) { const x2 = cx - w / 2; if (x2 - x > .05) { bx(m, (x + x2) / 2, lift + sh / 2 - .2, .012, x2 - x, sh + .4, .035, c); if (F.azulejo) bx('col', (x + x2) / 2, lift + sh + .04, .016, x2 - x, .09, .04, [.05, .16, .1]); } x = cx + w / 2; } }
        if (F.band && F.band < h0 - .1) { bx('brick', e.len / 2, F.band, .04, e.len, .17, .09); bx('iron', e.len / 2, F.band - .12, .06, e.len, .025, .025); }
        for (const [w0, w] of F.pil || []) { const x = along(w0); if (x > 0 && x < e.len) bx('brick', x, h0 / 2, .04, w, h0, .09); }
        if (F.edge) for (const [x, y, w, h] of [[.11, v.H / 2, .22, v.H], [e.len - .11, v.H / 2, .22, v.H], [e.len / 2, v.H - .22, e.len, .2], [e.len / 2, 3.2, e.len, .12]]) bx('plaster', x, y, .02, w, h, .045, F.edge);
        for (const [w0, y] of F.ac || []) { const x = along(w0); if (x > .5 && x < e.len - .5 && y < h0) { bx('frame', x, y, .2, .82, .56, .3); const g = new THREE.CircleGeometry(.21, 20); g.translate(x - .13, y, .353); add('rub', g); } }
        if (F.long) { const a = along(F.long[0]), b = along(F.long[1]), c = (a + b) / 2, w = Math.abs(a - b); bx('plaster', c, 3.5, .32, w, .14, .64, [.5, .25, .2]); bx('iron', c, 4.5, .6, w, .04, .04); bx('iron', c, 3.62, .6, w, .03, .03); for (let q = 0; q <= w; q += .11) bx('iron', c - w / 2 + q, 4.05, .6, .014, .9, .014); for (const q of [-w / 2, w / 2]) bx('iron', c + q, 4.5, .3, .04, .04, .6); }
        if (!F.gable) { bx('plaster', e.len / 2, v.H - .07, .08, e.len, .14, .16); }
        if (v.H > 5 && !F.band && !F.edge) bx('plaster', e.len / 2, 3.2, .025, e.len, .1, .06);
      } else if (e.street && e.len > 2.2) {
        const g0 = road((e.a[1] + e.b[1]) / 2) + (e.a[0] > 12 && e.a[1] > -11 && e.a[1] < 16 ? TOP - .1 : .1);
        const bays = Math.max(1, Math.round(e.len / 2.9)), bw = e.len / bays, door = Math.floor(rr() * bays);
        for (let i = 0; i < bays; i++) for (let f = 0; f < v.f; f++) {
          const cx = (i + .5) * bw; let w, h, y, k;
          if (f === 0 && i === door) { const gar = rr() < .3 && bw > 2.7; w = gar ? 2.3 : 1.05; h = gar ? 2.35 : 2.25; y = g0 + .02; k = 'door'; }
          else if (f === 0) { w = 1.15; h = 1.35; y = g0 + 1; k = 'reja'; }
          else { k = rr() < .55 ? 'balcon' : 'win'; w = 1.1; h = k === 'balcon' ? 2.1 : 1.25; y = f * 3.05 + (k === 'balcon' ? .45 : 1.25); }
          if (cx - w / 2 < .25 || y + h > Math.min(h0, h1) - .25) continue;
          s.holes.push(new THREE.Path([[cx - w / 2, y], [cx - w / 2, y + h], [cx + w / 2, y + h], [cx + w / 2, y]].map(([a, b]) => new THREE.Vector2(a, b)))); holes.push([cx, y, w, h, k]);
        }
        // zócalo entre puertas y cornisa
        let x = 0; for (const [cx, , w, , k] of [...holes.filter((q) => q[4] === 'door'), [e.len, 0, 0, 0]]) { const x2 = cx - w / 2; if (x2 - x > .05) bx(sm, (x + x2) / 2, g0 + .2, .015, x2 - x, 1.5, .05, soc); x = cx + w / 2; }
        bx('plaster', e.len / 2, v.H - .12, .08, e.len, .16, .16); bx('plaster', e.len / 2, v.H - .24, .04, e.len, .1, .08);
        if (v.f > 1) bx('plaster', e.len / 2, 3.2, .025, e.len, .12, .06);
      }
      add(wm, new THREE.ShapeGeometry(s));
      for (const [cx, y, w, h, k, o] of holes) {
        const D = .2, x0 = cx - w / 2, cy = y + h / 2;
        bx('plaster', x0 - .02, cy, -D / 2 - .002, .04, h, D); bx('plaster', x0 + w + .02, cy, -D / 2 - .002, .04, h, D); bx('plaster', cx, y + h + .02, -D / 2 - .002, w, .04, D); bx('plaster', cx, y - .02, -D / 2 - .002, w, .04, D);
        if (o) {
          if (o.awn) { const g = new THREE.BoxGeometry(w + .35, .03, .75); g.rotateX(.62); g.translate(cx, y + h + .02, .3); add('col', g, o.awn); bx('col', cx, y + h - .26, .6, w + .35, .16, .015, o.awn); }
          if (o.trim) { for (const q of [-.5, .5]) bx('plaster', cx + q * (w + .16), y + h / 2, .015, .16, h + .16, .045, o.trim); bx('plaster', cx, y + h + .08, .015, w + .32, .16, .045, o.trim); }
          if (k === 'door' && o.c) { bx('col', cx, cy, -D, w, h, .05, o.c); for (const q of [-.25, .25]) for (const [u, hh] of [[.28, .32], [.68, .36]]) bx('col', cx + q * w, y + h * u, -D + .03, w * .36, h * hh, .025, o.c.map((n) => n * 1.35 + .004)); bx('steel', cx + w * .4, y + 1.05, -D + .05, .04, .14, .05); continue; }
          if (k === 'shut') { const c = o.c || [.3, .3, .29]; for (let q = 0; q < h; q += .09) bx('col', cx, y + q + .045, -D + (Math.round(q / .09) % 2) * .008, w, .086, .03, c.map((n) => n * (.92 + .16 * rr()))); continue; }
          if (k === 'blank') { bx('brick', cx, cy, -.16, w, h, .04); bx('step', cx, y + h + .1, .02, w + .3, .2, .06); continue; }
          if (k === 'vent') { bx('rub', cx, cy, -D, w, h, .02); for (let q = .05; q < h; q += .09) bx('steel', cx, y + q, -.06, w, .03, .06); continue; }
          if (k === 'ojo') { const g = new THREE.CircleGeometry(w / 2, 28); g.translate(cx, cy, -.12); room(g, 3); add('dark', g); const t = new THREE.TorusGeometry(w / 2, .035, 8, 32); t.translate(cx, cy, .02); add('iron', t); bx('iron', cx, cy, .03, w * 1.25, .025, .025); bx('iron', cx, cy, .03, .025, w * 1.25, .025); continue; }
        }
        if (k === 'door') { if (w < 2) { const g = new THREE.PlaneGeometry(w, h); g.translate(cx, cy, -D + .02); add('door', g); } else bx('wood', cx, cy, -D, w, h, .05); bx('iron', cx + w * .36, y + 1.05, -D + .05, .05, .16, .05); bx('iron', cx, y + h * .8, -D + .03, w * .5, .3, .02); continue; }
        { const m = rr() < .4 ? 'lit' : 'dark', g = new THREE.PlaneGeometry(w, h); g.translate(cx, cy, -D + .012); room(g, Math.floor(Math.abs(cx * 7.3 + cy * 3.1 + w * 11)) % 4); add(m, g); }
        for (const q of [-.5, 0, .5]) bx('frame', cx + q * (w - .06), cy, -D + .03, .06, h, .05); for (const q of [-.5, .5]) bx('frame', cx, cy + q * (h - .06), -D + .03, w, .06, .05);
        const bl = o ? (o.blind || 0) * h : rr() * rr() * h; if (bl > .15) for (let q = 0; q < bl; q += .05) bx('blind', cx, y + h - q, -D + .07, w - .02, .044, .02);
        if (o) { if (!['balcon', 'balconcito'].includes(k)) bx('plaster', cx, y - .05, .05, w + .2, .07, .18); } else { if (k !== 'balcon') bx('plaster', cx, y - .05, .05, w + .24, .08, .2, trim); for (const q of [-.5, .5]) bx('plaster', cx + q * (w + .12), cy, .012, .12, h + .12, .03, trim); bx('plaster', cx, y + h + .06, .012, w + .24, .12, .03, trim); }
        if (k === 'reja' || k === 'jaula' || (!o && k === 'win' && rr() < .3)) {
          for (let q = 0; q <= 8; q++) bx('iron', x0 + q * w / 8, cy, .12, .016, h + .2, .016);
          for (const q of [-.5, -.1, .5]) bx('iron', cx, cy + q * (h + .1), .12, w + .08, .03, .02); for (const q of [-.5, .5]) for (const u of [-.5, .5]) bx('iron', cx + q * w, cy + u * h, .06, .02, .03, .14);
        }
        if (k === 'balconcito') { for (let q = 0; q <= 9; q++) bx('iron', x0 + q * w / 9, y + .3, .1, .015, .6, .015); for (const u of [0, .6]) bx('iron', cx, y + u, .1, w + .06, .03, .03); }
        if (o?.mat) bx('wood', cx, y + .5, .425, w + .36, .86, .012);
        if (k === 'balcon' && !F?.long) {
          bx('plaster', cx, y - .06, .22, w + .5, .12, .46); for (let q = 0; q <= 12; q++) bx('iron', cx - (w + .4) / 2 + q * (w + .4) / 12, y + .48, .4, .015, .95, .015);
          for (const u of [0, .95]) { bx('iron', cx, y + u, .4, w + .42, .035, .035); for (const q of [-.5, .5]) bx('iron', cx + q * (w + .4), y + u, .2, .025, .03, .42); }
          for (const q of [-.5, .5]) for (const u of [.12, .27]) bx('iron', cx + q * (w + .4), y + .48, u, .015, .95, .015);
        }
      }
    }
  }
  function flip(g) { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], s = a.itemSize, r = a.array; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < s; c++) { const x = r[(i + 1) * s + c]; r[(i + 1) * s + c] = r[(i + 2) * s + c]; r[(i + 2) * s + c] = x; } } }

  { // muro de ladrillo con portón, al sureste
    const x = 12.75, z0 = 16.85, z1 = 26.35, d0 = 20.6, d1 = 23.6, H = 3.35; for (const [a, b, y, h] of [[z0, d0, H / 2, H], [d1, z1, H / 2, H], [d0, d1, H - .2, .4]]) box('brick', x, y, (a + b) / 2, .3, h, b - a);
    for (const q of [0, 1]) { const g = new THREE.BoxGeometry(.06, 2.7, 1.47); g.translate(x - .02, 1.6, d0 + .75 + q * 1.5); push('col', paint(g, [.42, .37, .27])); } box('steel', x - .1, 1.5, 22.1, .04, .2, .05); { const g = new THREE.BoxGeometry(.03, .5, .32); g.translate(x - .17, 1.95, 24.4); push('col', paint(g, [.05, .14, .1])); } box('step', x, H + .04, (z0 + z1) / 2, .4, .09, z1 - z0);
  }
  for (const [x, z, a, k, c] of CARS) { const g = car(k, c), zf = -Math.cos(a) * 1.3; g.rotateX(Math.atan2(road(z + zf) - road(z - zf), 2.6)); g.rotateY(a); g.translate(x, road(z), z); push('car_' + k, g); }
  containers((m, g, c) => { const q = g.index ? g.toNonIndexed() : g; push(m, VC.includes(m) ? paint(q, c || [1, 1, 1]) : q); }, road(-17.7));

  // ---- Caseta blanca con zócalo ocre
  {
    const { x0, x1, z0, z1, h } = HUT, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
const g0 = new THREE.BoxGeometry(w, h - TOP, d); g0.translate(cx, (h + TOP) / 2, cz); push('hut', g0); box('step', cx, .1, cz, w + .3, .75, d + .3);
    for (let i = 0; i < 2; i++) box('brick', cx, h - .04 - i * .11, cz, w + .22 - i * .12, .1, d + .22 - i * .12);
    for (const [ax, L0] of [['x', w], ['z', d]]) for (const sd of [-1, 1]) for (let q = -L0 / 2; q <= L0 / 2; q += .2) { const b = new THREE.BoxGeometry(.13, .07, .13); b.rotateY(Math.PI / 4); b.translate(...(ax === 'x' ? [cx + q, h - .09, cz + sd * (d / 2 + .1)] : [cx + sd * (w / 2 + .1), h - .09, cz + q])); push('brick', boxUV(b)); }
    { const T = [cx, h + 1.02, cz]; for (const [x, z] of [[x0 - .35, z0 - .35], [x1 + .35, z0 - .35], [x1 + .35, z1 + .35], [x0 - .35, z1 + .35]]) push('asphalt', limb([V3(x, h + .02, z), V3((x + T[0]) / 2, h + .55, (z + T[2]) / 2), V3(T[0], T[1] + .05, T[2])], .11, .11, 8, 7)); }
    const g = new THREE.BufferGeometry(), o = .35, A = [x0 - o, h, z0 - o], B = [x1 + o, h, z0 - o], C = [x1 + o, h, z1 + o], D = [x0 - o, h, z1 + o], T = [cx, h + 1.02, cz], P = [], U = [];
    for (const [a, b] of [[B, A], [C, B], [D, C], [A, D]]) { const l = Math.hypot(b[0] - a[0], b[2] - a[2]); P.push(...a, ...b, ...T); U.push(0, 0, l, 0, l / 2, 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); push('roof', g);
    box('iron', cx, TOP + 1.05, z0 - .01, .95, 2.1, .06);
  }

  // ---- Mobiliario
  const post = lampPost(), lights = [];
  for (const [x, z] of LAMPS) {
    push('iron', post.iron.clone().translate(x, TOP + .12, z)); push('lamp', post.glass.clone().translate(x, TOP + .12, z)); box('step', x, TOP + .06, z, .5, .12, .5);
    const l = new THREE.PointLight(0xffb066, 0, 15, 1.6); l.position.set(x, TOP + 3.5, z); if (Q.lamps !== false) scene.add(l); lights.push(l);
  }
  for (const [x, z, a] of BENCHES) { // hierro fundido: asiento y respaldo calados
    const it = (g) => { g.rotateY(-a); g.translate(x, TOP, z); push('iron', g); }, bar = (X, Y, Zz, w, h, d, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateZ(rz); g.translate(X, Y, Zz); it(g); };
    for (const q of [-.8, .8]) { for (const pts of [[[-.3, 0], [-.2, .2], [-.18, .42], [-.27, .86]], [[.3, 0], [.18, .12], [.22, .3], [.2, .43]], [[-.2, .42], [0, .4], [.2, .43]], [[-.24, .66], [0, .7], [.2, .64], [.24, .54], [.18, .43]], [[-.18, .3], [-.02, .1], [.16, .14], [.06, .32], [-.1, .28]]]) it(limb(pts.map(([X, Y]) => V3(X, Y, q)), .021, .021, 12, 6)); }
    for (let i = 0; i < 4; i++) bar(-.13 + i * .1, .43, 0, .03, .022, 1.62); for (let i = 0; i < 22; i++) bar(.02, .43, -.8 + i * 1.6 / 21, .36, .014, .022);
    for (const [y0, y1] of [[.52, .64], [.7, .84]]) { for (const y of [y0, y1]) bar(-.2 - (y - .42) * .17, y, 0, .025, .022, 1.62); for (let i = 0; i < 22; i++) bar(-.2 - ((y0 + y1) / 2 - .42) * .17, (y0 + y1) / 2, -.8 + i * 1.6 / 21, .014, y1 - y0, .022, .17); }
  }
  for (const [x, z] of BINS) { const g = new THREE.CylinderGeometry(.24, .17, .68, 20, 1, true); g.translate(x, TOP + .44, z); push('bin', g); const b = new THREE.CylinderGeometry(.255, .15, .7, 20, 4, true), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) > .1 ? 1 + Math.sin(i * 7.3) * .03 : .93; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.computeVertexNormals(); b.translate(x, TOP + .47, z); push('bag', b); const c = new THREE.CylinderGeometry(.12, .15, .1, 14); c.translate(x, TOP + .05, z); push('iron', c); }
  // Valla con aspa y aro central, como la real
  const rail = (x0, x1, z) => {
    const n = Math.round((x1 - x0) / 1.9), w = (x1 - x0) / n, B = (a, b, r = .012) => { const A = V3(a[0], TOP + a[1], z), C = V3(b[0], TOP + b[1], z), g = new THREE.BoxGeometry(A.distanceTo(C), r * 2, r * 2); g.rotateZ(Math.atan2(C.y - A.y, C.x - A.x)); g.translate((A.x + C.x) / 2, (A.y + C.y) / 2, z); push('iron', g); };
    for (let i = 0; i <= n; i++) B([x0 + i * w, 0], [x0 + i * w, 1], .03); const top = new THREE.CylinderGeometry(.03, .03, x1 - x0, 10); top.rotateZ(Math.PI / 2); top.translate((x0 + x1) / 2, TOP + 1.02, z); push('iron', top);
    for (let i = 0; i < n; i++) { const a = x0 + i * w + .14, b = a + w - .28, c = (a + b) / 2, r = .09, y0 = .14, y1 = .86, m = .5; for (const [p, q] of [[[a, y0], [b, y0]], [[a, y1], [b, y1]], [[a, y0], [a, y1]], [[b, y0], [b, y1]]]) B(p, q, .014); for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const L = Math.hypot(b - c, y1 - m), ux = sx * (b - c) / L, uy = sy * (y1 - m) / L; B([c + ux * r, m + uy * r], [sx < 0 ? a : b, sy < 0 ? y0 : y1]); } const t = new THREE.TorusGeometry(r, .013, 6, 24); t.translate(c, TOP + m, z); push('iron', t); for (const y of [.25, .75]) { B([a - .14, y], [a, y]); B([b, y], [b + .14, y]); } }
  };
  rail(PX0 + .1, HUT.x0 - .05, PZ0 + .05); rail(HUT.x1 + .05, FENCE, PZ0 + .05);
  // La base rota de la que el jefe arrancó su farola
  { const g = new THREE.CylinderGeometry(.2, .21, .3, 12); g.translate(0, TOP + .12, -8.4); push('iron', g); for (let i = 0; i < 26; i++) { const a = R() * 6.3, d = .25 + R() * .9, s = .06 + R() * .16, c = new THREE.DodecahedronGeometry(s, 0); c.scale(1, .55, 1); c.rotateY(R() * 6); c.translate(Math.cos(a) * d, TOP + s * .2, -8.4 + Math.sin(a) * d); push('step', c); } }
  // Cables: sin sombra, que tan finos no la dejan
  M.cable = M.iron;
  for (const [a, b] of [[[-17.6, 6.3, -15], [12.6, 6.1, -17]], [[-17.6, 6.1, 18], [12.6, 6.4, 16]], [[-5.6, 5, 27], [2.1, 5.4, 28]], [[-17.6, 5.9, -18.5], [12.6, 5.8, -19.5]]]) { const A = V3(...a), B = V3(...b), m = A.clone().lerp(B, .5); m.y -= .9; push('cable', limb([A, A.clone().lerp(m, .55).add(V3(0, -.12, 0)), m, B.clone().lerp(m, .55).add(V3(0, -.12, 0)), B], .014, .014, 24, 4)); }

  // ---- Árboles: troncos encalados como en la plaza
  const planeL = [], orangeL = [];
  for (const [x, z, r, H, kind] of TREES) {
    // alcorque de ladrillo
    for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(1.1, .07, .16); g.translate(0, 0, .47); g.rotateY(i * Math.PI / 2 + Math.PI / 4); g.translate(x, TOP + .02, z); push('step', boxUV(g)); }
    if (kind === 'n') {
      const t0 = .1, yb = TOP + H - r * 1.45, F = V3(x + (R() - .5) * .1, yb - .25, z); push('bark', limb([V3(x, TOP - .1, z), V3(x + .03, TOP + .9, z - .02), F], t0 * 1.1, t0 * .85, 12, 12, .1));
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(); push('bark', limb([F.clone().add(V3(0, -.08, 0)), F.clone().add(V3(Math.cos(a) * .22, .3, Math.sin(a) * .22)), F.clone().add(V3(Math.cos(a) * .7, .75, Math.sin(a) * .7))], t0 * .62, .03, 8, 8, .08)); }
      const C = V3(x, TOP + H - r * .78, z), sp = (u, a) => { const s = Math.sqrt(1 - u * u), f = Math.pow(Math.abs(u), .75) * Math.sign(u); const k = r * (1 + .06 * Math.sin(a * 3 + x + u * 4) + .05 * Math.sin(a * 5 - u * 6 + z)); return V3(Math.cos(a) * Math.pow(s, .55) * k, f * k * .74, Math.sin(a) * Math.pow(s, .55) * k); };
      { const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = sp(clamp(p.getY(i), -1, 1), Math.atan2(p.getZ(i), p.getX(i))).multiplyScalar(.86 + .05 * Math.sin(p.getX(i) * 9 + x) * Math.cos(p.getZ(i) * 8)); p.setXYZ(i, C.x + v.x, C.y + v.y, C.z + v.z); uv.setXY(i, uv.getX(i) * 7.5, uv.getY(i) * 2.6); } g.computeVertexNormals(); push('orange', g); }
      const n = Math.round(1500 * (Q.canopy || .45 + .55 * Q.leaves)); for (let i = 0; i < n; i++) { const v = sp(R() * 2 - 1, R() * 6.283); const q = v.clone().multiplyScalar(.86 + R() * .13); orangeL.push([C.clone().add(q), v.clone().normalize(), .34 + R() * .16]); }
      for (let i = 0; i < 34; i++) { const v = sp(R() * 1.7 - 1, R() * 6.283).multiplyScalar(.94 + R() * .05), g = new THREE.SphereGeometry(.036 + R() * .008, Q.lite ? 5 : 8, Q.lite ? 4 : 6); g.translate(C.x + v.x, C.y + v.y, C.z + v.z); push('fruit', g); }
      continue;
    }
    // plátano otoñal: ramas a la vista, copa rala, tronco encalado
    const t0 = .1 + r * .025, fork = H - r * 1.75, B = V3(x, TOP - .1, z), F = V3(x + (R() - .5) * .2, TOP + fork, z + (R() - .5) * .2), mid = B.clone().lerp(F, .5).add(V3((R() - .5) * .12, 0, (R() - .5) * .12));
    push('bark', limb([B, mid, F], t0 * 1.15, t0 * .8, 14, 14, .06)); push('plaster', paint(limb([B, B.clone().lerp(mid, .5), mid.clone().add(V3(0, .3, 0))], t0 * 1.19, t0 * 1.0, 10, 14, .06), [1.05, 1.05, 1.02]));
    const grow = (a, dir, len, rad, d) => {
      const m = a.clone().addScaledVector(dir, len * .5).add(V3((R() - .5) * .16 * len, R() * .06, (R() - .5) * .16 * len)), e = a.clone().addScaledVector(dir, len).add(V3(0, .1 * len, 0)); push('bark', limb([a, m, e], rad, rad * .55, d > 1 ? 7 : 4, d > 1 ? 8 : 5));
      if (d < 3) { const n = Math.round((d === 0 ? 1.6 : 1) * (.5 + .5 * Q.leaves)); for (let i = 0; i < n; i++) { const p = a.clone().lerp(e, .35 + R() * .7); planeL.push([p.add(V3((R() - .5) * .25, (R() - .5) * .25, (R() - .5) * .25)), dir.clone().add(V3((R() - .5), (R() - .2), (R() - .5))).normalize(), .55 + R() * .3]); } }
      if (d > 0) for (let i = 0; i < 3; i++) grow(i ? e : m, dir.clone().multiplyScalar(1.1).add(V3((R() - .5) * 1.5, .15 + R() * .6, (R() - .5) * 1.5)).normalize(), len * (.62 + R() * .14), rad * .55, d - 1);
    };
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + R() * .7; grow(F.clone().add(V3(0, -.12 * i / 5, 0)), V3(Math.cos(a) * .62, 1, Math.sin(a) * .62).normalize(), r * .62, t0 * .5, 3); }
  }
  const sunU = { value: sunDir }, sunK = { value: 1 }, dm = new THREE.Object3D(), col = new THREE.Color(), zz = V3(0, 0, 1);
  const foliage = (list, tex, atlas, tr, tint) => {
    const map = TL.load(`tex/${tex}.png`); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const lm = new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .78 });
    lm.customProgramCacheKey = () => tex; lm.onBeforeCompile = (s) => { nearFade(s);
      Object.assign(s.uniforms, { uT: time, uSun: sunU, uSK: sunK });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN; varying vec3 vLN; varying vec3 vLW; uniform float uT;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>${atlas ? '\n{ float k=floor(fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*4375.)*4.); vMapUv=uv*.5+.5*vec2(mod(k,2.),floor(k*.5)); }' : ''}`)
        .replace('#include <project_vertex>', 'vLN=aN; vec3 ip=instanceMatrix[3].xyz; transformed.x+=sin(uT*1.7+ip.x*1.3+ip.z)*.035*(position.y+.5); transformed.z+=sin(uT*2.3+ip.z*1.9)*.03*(position.y+.5); vLW=ip;\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLN; varying vec3 vLW; uniform vec3 uSun; uniform float uSK;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vLN),0.)).xyz,.7));')
        .replace('#include <emissivemap_fragment>', `vec3 vd=normalize(vLW-cameraPosition); float tr=pow(max(dot(vd,uSun),0.),2.)*1.15+.14; vec3 lt=diffuseColor.rgb*diffuseColor.rgb*2.2+diffuseColor.rgb*.35; totalEmissiveRadiance+=lt*vec3(1.25,.95,.45)*tr*uSK*${(tr * 1.25).toFixed(2)}+diffuseColor.rgb*vec3(.05,.075,.13)*(1.-uSK);`);
    };
    const lg = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(lg, lm, list.length), an = new Float32Array(list.length * 3);
    list.forEach(([p, n, s], i) => { dm.position.copy(p); dm.quaternion.setFromUnitVectors(zz, atlas ? n : V3(R() - .5, R() * .4, R() - .5).normalize()); dm.rotateX((R() - .5) * 1.1); dm.rotateY((R() - .5) * 1.1); dm.rotateZ(atlas ? R() * 6.28 : (R() - .5) * 1.6); dm.scale.setScalar(s); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); an.set([n.x, n.y, n.z], i * 3); im.setColorAt(i, tint(col)); });
    lg.setAttribute('aN', new THREE.InstancedBufferAttribute(an, 3)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  };
  foliage(planeL, 'leaves', false, .9, (c) => c.setHSL(.04 + R() * .06, .25 + R() * .3, .66 + R() * .2));
  foliage(orangeL, 'orange_leaves', true, .12, (c) => c.setHSL(.2 + R() * .1, .12, .62 + R() * .3));

  // Hojas secas en el suelo
  const lt = TL.load('tex/leaf.png'); lt.colorSpace = THREE.SRGBColorSpace;
  const P0 = TREES.filter((t) => t[4] === 'p'), fm = new THREE.MeshStandardMaterial({ map: lt, alphaTest: .5, side: THREE.DoubleSide, roughness: .85 }), nF = Math.round(900 * Q.leaves), fl = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .2), fm, nF);
  for (let i = 0; i < nF; i++) { const [tx, tz, r] = P0[Math.floor(R() * P0.length)], a = R() * 6.28, d = r * (.2 + R() * R() * 3.2), x = clamp(tx + Math.cos(a) * d, -17, 12.3), z = clamp(tz + Math.sin(a) * d, -18, 26); dm.position.set(x, groundH(x, z) + .012 + R() * .012, z); dm.rotation.set(-Math.PI / 2 + (R() - .5) * .35, (R() - .5) * .35, R() * 6.28, 'XYZ'); dm.scale.setScalar(.6 + R() * .6); dm.updateMatrix(); fl.setMatrixAt(i, dm.matrix); fl.setColorAt(i, col.setHSL(.06 + R() * .05, .2 + R() * .3, .6 + R() * .35)); }
  fl.receiveShadow = true; group.add(fl);

  for (const [k, list] of Object.entries(L)) {
    const keep = ['position', 'normal', 'uv', ...(VC.includes(k) ? ['color'] : [])];
    for (const g of list) for (const a of Object.keys(g.attributes)) if (!keep.includes(a)) g.deleteAttribute(a);
    const m = new THREE.Mesh(mergeGeometries(list), M[k]); m.castShadow = !['asphalt', 'lamp', 'dark', 'lit', 'door', 'fruit', 'frame', 'blind', 'cable'].includes(k); m.receiveShadow = true; m.name = k; group.add(m);
  }

  // ---- Sombras de contacto: lo que toca el suelo, y el suelo junto a las paredes
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), im = x.createImageData(128, 64); // izquierda: rectángulo difuso · derecha: degradado
    for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) { const u = Math.abs((i % 64) / 63 * 2 - 1), v = j / 63, w = Math.abs(v * 2 - 1); im.data[(j * 128 + i) * 4 + 3] = 255 * (i < 64 ? (1 - ss(.35, 1, u)) * (1 - ss(.45, 1, w)) : Math.pow(v, 2.2)); } x.putImageData(im, 0, 0);
    const P = [], U = [], C = [], quad = (q, uv, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { const [X, Z] = q[i]; P.push(X, Math.max(groundH(X, Z), road(Z)) + .014, Z); U.push(...uv[i]); C.push(0, 0, 0, Array.isArray(k) ? k[i] : k); } };
    const spot = (X, Z, w, d, k, a = 0) => { const s = Math.sin(a), o = Math.cos(a); quad([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => [X + p * w / 2 * o + q * d / 2 * s, Z - p * w / 2 * s + q * d / 2 * o]), [[.01, 0], [.01, 1], [.49, 1], [.49, 0]], k); };
    for (const [X, Z, a, k] of CARS) { spot(X, Z, 2.7, k === 'sedan' ? 5.6 : 5.1, .95, a); spot(X, Z, 2, 4, .8, a); }
    for (const [X, Z, a] of BENCHES) spot(X, Z, 1.15, 2.3, .5, a); for (const [X, Z] of BINS) spot(X, Z, 1, 1, .7); for (const [X, Z] of LAMPS) spot(X, Z, 1.15, 1.15, .6); for (const [X, Z, r] of TREES) spot(X, Z, .7 + r * .2, .7 + r * .2, .7);
    for (const [X, Z, w, d] of [[-5.1, -17.75, 7.4, 2], [-6.6, -16.3, 2.2, 2.2], [.7, -16.6, 2.2, 2.2], [1.1, -18.2, 2.3, 1.9]]) spot(X, Z, w, d, .8);
    const foot = (ax, az, bx, bz, nx, nz, k = .55) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i < n; i++) { const A = i / n, B = (i + 1) / n, p = (t, o) => [ax + (bx - ax) * t + nx * o, az + (bz - az) * t + nz * o]; quad([p(A, .02), p(B, .02), p(B, 1), p(A, 1)], [[.6, 0], [.9, 0], [.9, 1], [.6, 1]], k); } };
    for (const v of own) v.p.forEach((a, i) => { const b = v.p[(i + 1) % v.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], m = [(a[0] + b[0]) / 2 + n[0] * .3, (a[1] + b[1]) / 2 + n[1] * .3]; if (l > 1 && !at(m[0], m[1], v) && pub(m[0] + n[0] * 2, m[1] + n[1] * 2)) foot(a[0], a[1], b[0], b[1], n[0], n[1]); });
    const { x0, x1, z0, z1 } = HUT; foot(x0, z1, x1, z1, 0, 1); foot(x0, z0, x1, z0, 0, -1); foot(x0, z0, x0, z1, -1, 0); foot(x1, z0, x1, z1, 1, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    const tx = new THREE.CanvasTexture(c); st0.soft = tx; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; m.name = 'contacto'; group.add(m);
  }

  // ---- Cielo, sol y ambiente
  const night = { value: 0 }, alba = { value: 0 }; // alba: cuánto ha amanecido, solo al final del juego
  const nu = { value: 0 }, ry = { value: 0 }, br = { value: 0 }, bc = { value: new THREE.Color(0x9a948a) }; // niebla cerrada: también tapa el cielo
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: sunU, uN: night, uT: time, uAl: alba, uBr: br, uBc: bc, uNu: nu, uRy: ry },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uN,uT,uAl,uBr,uNu,uRy; uniform vec3 uBc;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      float C(vec2 q){ return fb(q+fb(q*1.7)); }
      float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      vec3 astros(vec3 d,float k){ vec3 p=d*k, i=floor(p), f=fract(p)-.5; float r=h3(i); if(r<.93) return vec3(0.); vec3 o=(vec3(h3(i+7.),h3(i+13.),h3(i+29.))-.5)*.5; float m=length(f-o), b=pow((r-.93)/.07,5.)*1.5+.1; return mix(vec3(1.,.82,.62),vec3(.7,.84,1.),h3(i+3.))*b*smoothstep(.17,.03,m)*(.8+.2*sin(uT*(2.+r*40.)+r*900.)); }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.);
        float az=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz)); vec3 day=mix(mix(mix(vec3(.92,.66,.52),vec3(1.25,.66,.26),az*az),mix(vec3(.52,.62,.78),vec3(.86,.70,.56),az*az),smoothstep(0.,.2,y)),mix(vec3(.055,.20,.60),vec3(.15,.31,.64),az),pow(y,.5)); day+=vec3(1.,.5,.18)*s*s*s*s*s*.7+vec3(1.,.78,.46)*exp(max(-40.,(s-1.)*900.))*22.+vec3(1.,.62,.3)*pow(s,60.)*.5;
        vec2 q=d.xz/(y+.16)*1.1+uT*.004; float c=C(q), c2=C(q+normalize(uSun.xz)*.16), cl=smoothstep(.46-.34*uNu,.80-.24*uNu,c)*smoothstep(.0,.16-.13*min(1.,uNu),d.y), lit=clamp(.5+(c-c2)*3.6+.45*s*s-.55*smoothstep(.62,.95,c),0.,1.);
        day=mix(day,mix(vec3(.40,.35,.42),mix(vec3(1.18,.84,.70),vec3(1.95,1.05,.50),az),lit),cl*.9); { float ci=n(vec2(q.x*.8+q.y*2.6,q.y*.7-q.x*.25)*2.6)*n(q*1.3+4.); day=mix(day,mix(vec3(.95,.80,.80),vec3(1.5,.98,.62),az),smoothstep(.2,.62,ci)*.42*smoothstep(.04,.3,d.y)*(1.-cl)*(1.-min(1.,uNu))); }
        if(uNu>0.){ vec3 g=mix(vec3(.20,.205,.235),vec3(.50,.47,.47),smoothstep(.25,.85,c+(c-c2)*1.6)); g=mix(g,vec3(.62,.54,.48),(1.-smoothstep(0.,.3,y))*(.35+.5*az)); day=mix(day,g*(1.12-.34*uNu),min(1.,uNu)*(.55+.45*cl)); }
        if(uAl>0.){ vec3 m=mix(vec3(1.02,.93,.80),vec3(.22,.46,.88),pow(y,.45)); m+=vec3(1.,.8,.5)*s*s*s*.5; m=mix(m,mix(vec3(.75,.8,.9),vec3(1.5,1.42,1.3),lit),cl*.8); day=mix(day,m,uAl); }
        vec3 ni=mix(vec3(.054,.064,.092),vec3(.012,.018,.038),pow(y,.45));
        if(uN>.01){ float cla=(1.-cl*.92)*(1.-min(1.,uNu)); ni+=vec3(.12,.145,.21)*pow(s,5.)*.5; vec3 mw=normalize(vec3(.42,.55,.72)); float vl=dot(d,mw), via=exp(-vl*vl*20.)*(.45+.9*smoothstep(.35,.75,c)); ni+=vec3(.030,.034,.052)*via*cla*smoothstep(.05,.4,y);
          ni+=(astros(d,64.)*1.5+astros(d.zxy,120.)*(.35+.9*via))*cla*smoothstep(.02,.3,y)*(1.-smoothstep(.985,.998,s));
          ni=mix(ni,mix(vec3(.020,.026,.042),vec3(.17,.20,.28),pow(s,4.)*lit),cl*.85);
          vec3 lx=normalize(cross(uSun,vec3(0.,1.,0.))), ly=cross(lx,uSun); vec2 l=vec2(dot(d,lx),dot(d,ly))/.034; float r2=dot(l,l); { float mar=smoothstep(.35,.7,n(l*1.7+3.)*.6+n(l*4.1)*.4), bo=sqrt(max(0.,1.-r2)); ni=mix(ni,vec3(1.5,1.44,1.28)*mix(1.,.55,mar)*(.55+.45*bo),smoothstep(1.,.93,r2)*(1.-min(1.,uNu)*.9)*(1.-cl*.55)); ni+=vec3(.36,.42,.56)*(exp(-max(0.,sqrt(r2)-1.)*.75)*.5+exp(-max(0.,sqrt(r2)-1.)*.18)*.13)*(1.-min(1.,uNu)*.7); } }
        gl_FragColor=vec4(mix(mix(day,ni,uN),uBc,min(1.,uBr*1.5)*(1.-.35*y))+vec3(.5,.56,.72)*uRy*(.35+.65*smoothstep(.3,.8,c)),1.); }`,
  })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffcf9f, 4.4); sun.position.copy(sunDir).multiplyScalar(60); sun.target.position.set(-2, 0, 3); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(0x8796b8, 0x23242e, 0); scene.add(hemi); // claridad azul de la noche
  sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); { const h = Q.lite ? 28 : 36; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 150 }); sun.shadow.camera.updateProjectionMatrix(); } sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 3;
  scene.fog = new THREE.FogExp2(0xc0a48c, .0085);
  const cA = new THREE.Color(0xc0a48c), cB = new THREE.Color(0x141b28), sA = new THREE.Color(0xffc184), sB = new THREE.Color(0xa9bde4);

  // Muros de niebla en las salidas
  const fogWall = (P) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: time, uN: night }, vertexShader: 'varying vec2 u; varying float d; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(position,1.); d=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: `varying vec2 u; varying float d; uniform float uT,uN; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p,float P){ vec2 i=floor(p),f=fract(p),e=vec2(mod(i.x+1.,P),i.y); i.x=mod(i.x,P); f=f*f*(3.-2.*f); return mix(mix(h(i),h(e),f.x),mix(h(i+vec2(0,1)),h(e+vec2(0,1)),f.x),f.y); }
    void main(){ vec2 p=vec2(u.x*${P}.,u.y*3.); p+=.32*vec2(sin(p.y*4.1+uT*.7),sin(p.x*6.2832*${Math.round(P * .4)}./${P}.-uT*.6)); float a=n(p+vec2(uT*.3,-uT*.5),${P}.)*.6+n(p*vec2(3.,2.7)-vec2(uT*.4,uT*.7),${P * 3}.)*.4; a=smoothstep(.2,.95,a)*(1.-smoothstep(.35,1.,u.y))*.75*smoothstep(3.5,9.,d); gl_FragColor=vec4(mix(vec3(.95,.82,.68),vec3(.16,.19,.27),uN),a); }` }), fogMat = fogWall(14);
  const gates = []; for (const [x, z, w] of [[-2.5, ARENA.z0 - .3, 30], [-1.7, ARENA.z1 + .5, 8.2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 5), fogMat); m.position.set(x, 2.5, z); m.visible = false; scene.add(m); gates.push(m); }

  let N = 0, NL = 0, target = 0; const nA = new THREE.Color(0x77757b); const lampK = LAMPS.map(() => 0.35);
  const bA = new THREE.Color(0x9a948a), bB = new THREE.Color(0x10141b), wA = new THREE.Color(0xfff0dc), fA = new THREE.Color(0xa9bccb);
  const st = {
    get alba() { return alba.value; }, set alba(v) { alba.value = v; }, group, sun, sky, night, sunDir, sunK, time, lights, gates, solids, polys, fogRing: fogWall(40), mats: M, soft: st0.soft, fogD: .0085, mojado, gotea, lampOn: () => 1 - ss(.1, .7, NL),
    // Con todo cargado, la propia plaza pasa a ser el entorno: cristales, chapa y armadura reflejan las casas, y el suelo al sol rebota luz
    capture(renderer, hide = []) {
      const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); st.setNight(0, true); st.update(0, 0); scene.environmentIntensity = .75;
      const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 500, rt); cc.position.set(1.4, TOP + 2.1, 2.2); renderer.shadowMap.needsUpdate = true; cc.update(renderer, scene);
      const p = new THREE.PMREMGenerator(renderer), old = scene.environment; scene.environment = st.envD = p.fromCubemap(rt.texture).texture; old?.dispose?.(); p.dispose(); rt.dispose(); hide.forEach((o, i) => { o.visible = vis[i]; });
    },
    piso: 0, setNight(v, instant) { v = Math.max(v, st.piso); target = v; if (instant) { N = NL = v; } },
    update(dt, t) {
      if (st.under) { // bajo tierra: ni sol ni cielo, y cada personaje recibe la luz que hay donde está
        if (st.envD) scene.environment = st.envD; const P = st.under, k = Math.min(1.7, st.uK || 0), f = P.fuego; time.value = t; night.value = 1; sunK.value = 0; sun.intensity = P.cielo ? 2.2 : 0; sun.color.copy(P.cielo ? sA : sB); sky.visible = !!P.cielo; hemi.color.setRGB(f[0], f[1] * .95, f[2] * 1.15); hemi.intensity = P.cielo ? 1.5 : 2.6 + 2 * k; scene.fog.color.setRGB(...(P.niebla || [.012, .011, .012])); scene.fog.density = P.nd ?? .014; scene.environmentIntensity = P.cielo ? .75 : .95 + .5 * k; lights.forEach((l, i) => { l.intensity = P.cielo ? 0 : 4.5 * (.92 + .08 * Math.sin(t * 13 + i * 7)) * (l.userData.k ?? 1); }); st.was = true; return;
      } if (st.was) { st.was = false; sky.visible = true; hemi.color.setHex(0x8796b8); }
      time.value = t; { const g = Math.max(target, st.sombra || 0), f = Math.max(g, st.cerrado || 0); N += clamp(f - N, -dt / 4, dt / 4); NL += clamp(g - NL, -dt / 4, dt / 4); } const k = ss(0, 1, N); night.value = k; sunK.value = 1 - k;
      sun.intensity = 5.6 * (1 - k) + 2.1 * k; hemi.intensity = .95 * k; { const e = k > .5 && st.envN ? st.envN : st.envD; if (e && scene.environment !== e) scene.environment = e; } sun.color.lerpColors(sA, sB, k); scene.fog.color.lerpColors(cA, cB, k); scene.fog.density = st.fogD + .012 * k; scene.environmentIntensity = k > .5 && st.envN ? .5 + 1.1 * k : 1.05 - k * .7;
      { const c = Math.min(1, nu.value = st.nubes || 0), h = st.rayo || 0; ry.value = h; if (c > 0) { sun.intensity *= 1 - .86 * c; scene.environmentIntensity *= 1 - .42 * c; hemi.intensity += .62 * c * (1 - k); scene.fog.color.lerp(nA, c * .85 * (1 - k)); scene.fog.density += .0035 * c + .006 * (gotea.value || 0); sunK.value *= 1 - .9 * c; } if (h) hemi.intensity += 4.5 * h; }
      { const b = br.value = Math.max(st.bruma || 0, st.calima || 0); if (b > 0) { bc.value.copy(bA).lerp(bB, k); scene.fog.color.lerp(bc.value, Math.min(1, b * 1.6)); scene.fog.density += .075 * b * b + .02 * b; sun.intensity *= 1 - .82 * b; scene.environmentIntensity *= 1 - .3 * b; hemi.intensity += .5 * b * (1 - k); } }
      if (alba.value) { const a = alba.value * (1 - k); sun.intensity *= 1 + .12 * a; sun.color.lerp(wA, a * .8); scene.fog.color.lerp(fA, a); scene.fog.density *= 1 - .35 * a; scene.environmentIntensity *= 1 + .2 * a; }
      M.lit.emissiveIntensity = .15 + .55 * k; M.lamp.emissiveIntensity = 2.2 * (1 - ss(0, 1, NL)) + .02;
      lights.forEach((l, i) => { l.intensity = 9 * (1 - ss(i * .15, i * .15 + .3, NL)) * (.92 + .08 * Math.sin(t * 13 + i * 7)) * (l.userData.k ?? 1); });
    },
    env(renderer) { const p = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), m = sky.clone(); s.add(m, new THREE.Mesh(new THREE.CircleGeometry(200, 24).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: 0x6e5b48 }))); scene.environment = st.envD = p.fromScene(s, 0, .1, 600).texture;
      s.children[1].material.color.setHex(0x0b1018); const n0 = night.value; night.value = 1; st.envN = p.fromScene(s, 0, .1, 600).texture; night.value = n0; p.dispose(); }, // la noche tiene su propio entorno: antes la armadura reflejaba un atardecer apagado
  };
  return st;
}
