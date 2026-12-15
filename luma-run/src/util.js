// Utilidades de geometría procedural para el motor de carreras LUMA.
// Todo se construye con primitivas de Three.js + colores por vértice (sin texturas pesadas)
// y se fusiona por tramo para mantener pocas llamadas de dibujo en móviles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

// Generador pseudoaleatorio con semilla (xorshift32)
export function rngOf(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  return r;
}

// Ruido hash 3D estable (para deformar vértices compartidos igual)
function hash3(x, y, z) {
  let h = (Math.round(x * 97) * 374761393 + Math.round(y * 97) * 668265263 + Math.round(z * 97) * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Promedia la normal de los vértices que comparten posición si sus caras forman menos de ~65º
function smoothNormals(g, cosT) {
  const p = g.attributes.position.array, nor = g.attributes.normal.array, n = p.length / 3;
  const map = new Map();
  for (let i = 0; i < n; i++) {
    const k = (Math.round(p[i * 3] * 400) * 73856093) ^ (Math.round(p[i * 3 + 1] * 400) * 19349663) ^ (Math.round(p[i * 3 + 2] * 400) * 83492791);
    const a = map.get(k); if (a) a.push(i); else map.set(k, [i]);
  }
  const src = nor.slice();
  for (const idx of map.values()) {
    if (idx.length < 2) continue;
    for (const i of idx) {
      const ax = src[i * 3], ay = src[i * 3 + 1], az = src[i * 3 + 2];
      let x = 0, y = 0, z = 0;
      for (const j of idx) {
        const bx = src[j * 3], by = src[j * 3 + 1], bz = src[j * 3 + 2];
        if (ax * bx + ay * by + az * bz >= cosT) { x += bx; y += by; z += bz; }
      }
      const l = Math.hypot(x, y, z) || 1;
      nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
    }
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();

// "Bolsa" de geometrías con color por vértice que se fusionan en un único Mesh.
export class Bag {
  constructor() { this.list = []; }
  // opts: pos [x,y,z], rot [x,y,z], scl [x,y,z] | n, jitter (deformación), shade (variación de color por cara),
  //       grad: [colorAbajo, alturaInicio, alturaFin] degradado vertical, rng
  add(geo, color, opts = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    const pos = g.attributes.position;
    if (opts.jitter) {
      const j = opts.jitter;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        pos.setXYZ(i, x + (hash3(x, y, z) - 0.5) * j, y + (hash3(y, z, x) - 0.5) * j * (opts.jitterY ?? 1), z + (hash3(z, x, y) - 0.5) * j);
      }
    }
    const scl = opts.scl == null ? [1, 1, 1] : typeof opts.scl === 'number' ? [opts.scl, opts.scl, opts.scl] : opts.scl;
    const rot = opts.rot || [0, 0, 0];
    const p = opts.pos || [0, 0, 0];
    _m.compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scl[0], scl[1], scl[2]));
    g.applyMatrix4(_m);
    g.computeVertexNormals();
    // Normales suaves en superficies curvas (rocas, troncos, laderas) y aristas vivas en cajas
    if (!opts.flat) smoothNormals(g, opts.smooth ?? 0.42);
    const n = pos.count;
    const arr = new Float32Array(n * 3);
    const base = new THREE.Color(color);
    const rng = opts.rng || Math.random;
    const shade = opts.shade ?? 0.08;
    const grad = opts.grad ? [new THREE.Color(opts.grad[0]), opts.grad[1], opts.grad[2]] : null;
    for (let i = 0; i < n; i += 3) {
      const v = 1 + (rng() - 0.5) * shade * 2;
      for (let k = 0; k < 3 && i + k < n; k++) {
        _c.copy(base);
        if (grad) {
          const y = g.attributes.position.getY(i + k);
          const t = clamp((y - grad[1]) / (grad[2] - grad[1] || 1), 0, 1);
          _c.copy(grad[0]).lerp(base, t);
        }
        arr[(i + k) * 3] = _c.r * v; arr[(i + k) * 3 + 1] = _c.g * v; arr[(i + k) * 3 + 2] = _c.b * v;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.list.push(g);
    return g;
  }
  get empty() { return this.list.length === 0; }
  build(material, { cast = true, receive = true } = {}) {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list, false);
    this.list.forEach((x) => x.dispose());
    this.list = [];
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}

// Materiales compartidos (colores por vértice)
export function makeMaterials() {
  const detail = { value: 1 };
  const M = {
    std: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 }), detail, 1),
    glossy: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05 }), detail, 0.5),
    ice: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.92 }),
    lam: detailed(new THREE.MeshLambertMaterial({ vertexColors: true }), detail, 0.8),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glowAdd: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  Object.defineProperty(M, 'setDetail', { enumerable: false, value: (on) => { detail.value = on ? 1 : 0; } });
  return M;
}

// Textura de ruido repetible generada una vez: R = grano (fbm), G = grietas (ruido "ridged"), B = motas finas
let _noise = null;
function noiseTexture() {
  if (_noise) return _noise;
  const S = 256, d = new Uint8Array(S * S * 4), r = rngOf(4242);
  const octave = (cells) => { const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r(); return g; };
  const sample = (g, cells, x, y) => {
    const fx = x / S * cells, fy = y / S * cells, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = g[(iy % cells) * cells + ix % cells], b = g[(iy % cells) * cells + (ix + 1) % cells];
    const c = g[((iy + 1) % cells) * cells + ix % cells], e = g[((iy + 1) % cells) * cells + (ix + 1) % cells];
    return (a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty;
  };
  const fb = [[4, 0.42], [8, 0.26], [16, 0.16], [32, 0.09], [64, 0.05], [128, 0.02]].map(([c, a]) => [octave(c), c, a]);
  const rd = [[6, 0.6], [12, 0.3], [24, 0.1]].map(([c, a]) => [octave(c), c, a]);
  const sp = octave(128);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let f = 0; for (const [g, c, a] of fb) f += a * sample(g, c, x, y);
    let k = 0; for (const [g, c, a] of rd) { const v = 1 - Math.abs(sample(g, c, x, y) * 2 - 1); k += a * Math.pow(v, 6); }
    const i = (y * S + x) * 4;
    d[i] = Math.round(clamp(f, 0, 1) * 255); d[i + 1] = Math.round(clamp(k * 1.6, 0, 1) * 255); d[i + 2] = Math.round(sample(sp, 128, x, y) * 255); d[i + 3] = 255;
  }
  _noise = new THREE.DataTexture(d, S, S);
  _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping;
  _noise.magFilter = THREE.LinearFilter; _noise.minFilter = THREE.LinearMipmapLinearFilter; _noise.generateMipmaps = true;
  _noise.anisotropy = 4;
  _noise.needsUpdate = true;
  return _noise;
}

// Detalle de superficie en espacio de mundo (proyección triplanar): grano, grietas y relieve real
// (perturba la normal con la altura del ruido) sin UVs ni texturas grandes. "strength" = cuánto se nota.
const _detailMap = { value: null }, _detailPhoto = { value: 0 };
// Textura de detalle fotográfica del juego (R = luminancia, G = relieve, B = grano fino). Sustituye al ruido al cargar.
export function setDetailTexture(url) {
  new THREE.TextureLoader().load(url, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace;
    _detailMap.value = t; _detailPhoto.value = 1;
  });
}
function detailed(mat, detail, strength) {
  mat.onBeforeCompile = (sh) => {
    if (!_detailMap.value) _detailMap.value = noiseTexture();
    sh.uniforms.detailMap = _detailMap;
    sh.uniforms.detailPhoto = _detailPhoto;
    sh.uniforms.detailOn = detail;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNrm; uniform sampler2D detailMap; uniform float detailOn; uniform float detailPhoto; float dtH = 0.0; float dtK = 0.0;
vec3 dtPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 vSigmaX = normalize(dFdx(surf_pos)); vec3 vSigmaY = normalize(dFdy(surf_pos));
  vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (detailOn > 0.5) {
        vec3 bw = pow(abs(vWNrm), vec3(4.0)); bw /= (bw.x + bw.y + bw.z + 1e-4);
        vec3 tA = texture2D(detailMap, vWPos.zy * 0.17).rgb * bw.x + texture2D(detailMap, vWPos.xz * 0.17).rgb * bw.y + texture2D(detailMap, vWPos.xy * 0.17).rgb * bw.z;
        float fine = texture2D(detailMap, (vWPos.xz + vWPos.y * 0.7) * 1.7).b;
        dtK = ${strength.toFixed(2)} * smoothstep(60.0, 8.0, length(vWPos - cameraPosition));
        if (detailPhoto > 0.5) {
          // foto real: color y relieve del material (grietas oscuras donde el relieve es bajo)
          vec3 tB = texture2D(detailMap, vWPos.zy * 0.43 + 0.37).rgb * bw.x + texture2D(detailMap, vWPos.xz * 0.43 + 0.37).rgb * bw.y + texture2D(detailMap, vWPos.xy * 0.43 + 0.37).rgb * bw.z;
          float lum = mix(tA.r, tB.r, 0.35);
          float cav = smoothstep(0.42, 0.2, tA.g);
          diffuseColor.rgb *= mix(1.0, (0.45 + 1.1 * lum) * (0.88 + 0.24 * fine) * (1.0 - cav * 0.35), dtK * 0.95);
          dtH = tA.g * 1.1 + tB.g * 0.4 + fine * 0.2;
        } else {
          float crack = tA.g * smoothstep(0.42, 0.7, tA.r) * 0.8;
          diffuseColor.rgb *= mix(1.0, (0.7 + 0.6 * tA.r) * (0.84 + 0.32 * fine) * (1.0 - crack * 0.3), dtK * 0.8);
          dtH = tA.r * 0.9 + fine * 0.35 - crack * 0.35;
        }
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (detailOn > 0.5) normal = dtPerturb(-vViewPosition, normal, vec2(dFdx(dtH), dFdy(dtH)) * dtK * 1.1, faceDirection);`);
  };
  mat.customProgramCacheKey = () => 'detail3-' + strength;
  return mat;
}

// Liberar memoria de un objeto (geometrías; los materiales compartidos se conservan)
export function disposeTree(obj, keepMaterials = true) {
  obj.traverse((o) => {
    if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
    if (!keepMaterials && o.material) [].concat(o.material).forEach((m) => m.dispose());
  });
}

// Textura radial suave (para partículas y destellos)
let _dot = null;
export function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}

// Etiqueta de texto como sprite (marcador de récord, etc.)
export function textSprite(text, { color = '#ffffff', size = 64, glow = '#ffffff', scale = 4 } = {}) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  x.font = `800 ${size}px system-ui, sans-serif`;
  const w = Math.ceil(x.measureText(text).width) + size;
  c.width = w; c.height = size * 1.6;
  x.font = `800 ${size}px system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = glow; x.shadowBlur = size * 0.35;
  x.fillStyle = color; x.fillText(text, w / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(scale * (w / c.height), scale, 1);
  return s;
}
