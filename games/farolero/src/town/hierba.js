// Hierba, espigas secas y florecillas alrededor del jugador, y matojos al pie de las tapias. Todo por instancias y sin sombra propia.
import * as THREE from 'three';
import { useFar } from './material.js';
import { groundH } from '../stage.js';
import { settleMarks } from './landmarks.js';

const C = 4, hz = (x, z, k) => { const q = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return q - Math.floor(q); };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = smooth(0, 1, x - i), g = smooth(0, 1, z - j); return (hz(i, j, 0) * (1 - f) + hz(i + 1, j, 0) * f) * (1 - g) + (hz(i, j + 1, 0) * (1 - f) + hz(i + 1, j + 1, 0) * f) * g; };

// una mata: hojas curvas de tres tramos que nacen juntas; k 0 hierba, 1 espiga seca, 2 flor
function mata(k, n) {
  const P = [], N = [], H = [], K = [], I = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + hz(i, k, 1), r = .02 + hz(i, k, 2) * (k ? .11 : .2), h = (k ? .75 : .5) + hz(i, k, 3) * .5, b = (k ? .1 : .22) + hz(i, k, 4) * .22, w = k ? .008 : .021, ca = Math.cos(a), sa = Math.sin(a), o = P.length / 3;
    [[0, 1], [.4, .85], [.75, .5]].forEach(([t, s]) => { const d = r + b * t * t; for (const e of [-1, 1]) { P.push(ca * d - sa * w * s * e, h * t, sa * d + ca * w * s * e); N.push(ca * .35, 1, sa * .35); H.push(t); K.push(0); } });
    P.push(ca * (r + b), h * .97, sa * (r + b)); N.push(ca * .35, 1, sa * .35); H.push(1); K.push(0); I.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4, o + 4, o + 5, o + 6);
    if (k && i % 2 === 0) { const x = ca * (r + b), z = sa * (r + b), y = h * .97, q = P.length / 3, s = k === 1 ? .017 : .034, l = k === 1 ? .15 : .022; for (const [u, v, t] of [[-s, 0, 0], [s, 0, 0], [0, -s, 0], [0, s, 0], [0, 0, l], [0, 0, -l * .7]]) { P.push(x + u, y + t, z + v); N.push(0, 1, 0); H.push(1); K.push(1); } I.push(q, q + 2, q + 4, q + 2, q + 1, q + 4, q + 1, q + 3, q + 4, q + 3, q, q + 4, q + 2, q, q + 5, q + 1, q + 2, q + 5, q + 3, q + 1, q + 5, q, q + 3, q + 5); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}

export class Hierba {
  constructor(town, U, { d = .6, lite, sun, sunK }) {
    this.town = town; this.R = lite ? 13 : 18 + 10 * d; this.den = lite ? 6 : 11 + 13 * d; this.cells = new Map(); this.todo = []; this.at = [1e9, 1e9]; this.pie = { value: new THREE.Vector3() }; // solerías de monumentos y corros de pelea: ahí no crece nada
    this.obra = [...town.zones.map((z) => [z.x, z.z, z.r + 4]), ...settleMarks(town.F).map((m) => [m.x, m.z, Math.max(3, ...(m.solid || []).map((s) => Math.hypot(s[0], s[1]) + Math.max(s[2], s[3] || 0) + 2.5))])];
    const m = this.m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: .55 }); m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uMac: U.uMac, uMo: U.uMo, uT: U.uTw, uP: this.pie, uR: { value: this.R }, uSun: { value: sun }, uSK: sunK });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH,aK; uniform float uT,uR; uniform vec3 uP; varying float vH,vK; varying vec3 vC,vL; uniform sampler2D uMac; uniform vec4 uMo;')
        .replace('#include <begin_vertex>', `vec3 ip=instanceMatrix[3].xyz, transformed=position; float di=distance(ip.xz,uP.xz), sz=length(instanceMatrix[1].xyz); transformed*=1.-smoothstep(uR*.62,uR,di); vH=aH; vK=aK;
          float on=sin(uT*1.1+ip.x*.32+ip.z*.21)*.5+sin(uT*2.7+ip.x*1.7+ip.z*1.1)*.22; vec2 em=ip.xz-uP.xz; float pi=(1.-smoothstep(.25,.95,length(em)))*step(abs(ip.y-uP.y),1.2);
          vec3 mc=texture2D(uMac,(ip.xz-uMo.xy)*uMo.zw).rgb; vC=mc;`)
        .replace('#include <project_vertex>', `vec4 wp=instanceMatrix*vec4(transformed,1.); wp.xz+=vec2(.8,.5)*on*aH*aH*.13*sz+normalize(em+1e-3)*pi*aH*.3; wp.y-=pi*aH*.16*sz; vL=(modelMatrix*wp).xyz; vec4 mvPosition=viewMatrix*modelMatrix*wp; gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH,vK; varying vec3 vC,vL; uniform vec3 uSun; uniform float uSK;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vC*1.1,vColor,.72)*mix(.35,1.3,vH); if(vK>.5) diffuseColor.rgb=vColor.b>vColor.g*.9?vColor*1.5:vColor.r>vColor.g*2.?vColor*1.2:vColor*1.35;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', 'vec3 vd=normalize(vL-cameraPosition); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,1.,.42)*(pow(max(dot(vd,uSun),0.),2.)*.6+.04)*vH*uSK;');
    }; m.customProgramCacheKey = () => 'hierba'; useFar(m);
    this.sets = [[0, 13], [1, 8], [2, 6]].map(([k, n], i) => { const cap = Math.round((lite ? 1100 : 3500 + 8000 * d) * [1, .35, .12][i]), im = new THREE.InstancedMesh(mata(k, lite ? n - 3 : n), m, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.name = 'hierba'; town.scene.add(im); return im; });
  }
  // qué crece en un punto: 0 nada, 1 parque, 2 campo
  suelo(x, z) {
    const T = this.town, F = T.F; if (T.lim(x, z) < -30) return 0; const r = F.road(x, z); if (r.d < .55 || r.path < .7) return 0; if (F.areaAt(x, z, ['plaza', 'albero', 'pitch', 'water', 'cemetery', 'parking'])) return 0; for (const m of this.obra) if (Math.hypot(m[0] - x, m[1] - z) < m[2]) return 0; if (F.areaAt(x, z, ['park', 'grass'])) return 1; return F.urb(x, z) < -14.5 || r.d > 12.6 ? 2 : 0;
  }
  celda(i, j) {
    const L = [[], [], []], T = this.town, x0 = i * C, z0 = j * C, n = Math.round(this.den * C), put = (k, x, z, s, c) => L[k].push(x, groundH(x, z) - .02, z, s, hz(x, z, 9) * 6.283, ...c);
    if ([[0, 0], [C, 0], [0, C], [C, C], [2, 2]].some(([a, b]) => this.suelo(x0 + a, z0 + b))) for (let q = 0; q < n; q++) {
      const x = x0 + hz(i + q * 3.1, j, 1) * C, z = z0 + hz(i, j + q * 2.7, 2) * C, m = noise(x * .19, z * .19) * .65 + noise(x * .7 + 9, z * .7) * .35, h = hz(x, z, 3), s = this.suelo(x, z); if (!s || h > smooth(s === 1 ? .1 : .27, s === 1 ? .42 : .6, m) || T.inside(x, z)) continue;
      const v = hz(x, z, 4), seco = s === 2 ? .35 + .5 * noise(x * .06 + 40, z * .06) : .12, dry = v < seco, big = (s === 1 ? .26 : .4) * (.6 + h * .4 + m * .7);
      if (hz(x, z, 5) < (s === 1 ? .05 : .035)) put(2, x, z, big * .95, [[.62, .06, .03], [.8, .78, .72], [.75, .5, .04]][Math.floor(hz(x, z, 6) * 3)]); else if (s === 2 && dry && hz(x, z, 7) < .5) put(1, x, z, big * 1.25, [.52 + v * .3, .4 + v * .2, .19]); else put(0, x, z, big, dry ? [.33, .26, .11] : [.085 + v * .06, .15 + v * .05, .03]);
    }
    // al pie de los muros, donde nadie pisa
    const D = T.J, ci = Math.floor((x0 - D.o[0]) / 64), cj = Math.floor((z0 - D.o[1]) / 64), W = D.C[ci + '_' + cj]; if (W) for (const v of W.v) { const w = v[12]; for (let q = 0; q < w.length; q += 6) { if (w[q + 4] === 2) continue; const ax = w[q] / 100, az = w[q + 1] / 100, bx = w[q + 2] / 100, bz = w[q + 3] / 100; if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x0 + C || Math.max(az, bz) < z0 || Math.min(az, bz) > z0 + C) continue; const l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
      for (let t = .2, k = 0; t < l - .2; t += .35 + hz(ax + t, bz, 11) * 1.1, k++) { const e = .05 + hz(ax, az + t, 12) * .07, x = ax + tx * t + tz * e, z = az + tz * t - tx * e; if (x < x0 || x >= x0 + C || z < z0 || z >= z0 + C || noise(x * .33 + 70, z * .33) < .56) continue; const r = T.F.road(x, z); if (r.d < .1 || T.inside(x, z)) continue; const g = hz(x, z, 13); put(0, x, z, .12 + g * .17, g > .55 ? [.33, .27, .12] : [.09, .16, .035]); } } }
    return L.map((a) => new Float32Array(a));
  }
  update(P, big) {
    const u = this.pie.value; u.copy(P); const on = P.x < 3000; for (const s of this.sets) s.visible = on && s.count > 0; if (!on) return;
    if (Math.hypot(P.x - this.at[0], P.z - this.at[1]) > 2.5) { this.at = [P.x, P.z]; this.todo = []; const n = Math.ceil(this.R / C), ci = Math.floor(P.x / C), cj = Math.floor(P.z / C); if (this.cells.size > 900) this.cells.clear(); this.L = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.hypot((ci + i + .5) * C - P.x, (cj + j + .5) * C - P.z); if (d > this.R + 2) continue; const k = (ci + i) * 10007 + cj + j; this.L.push([d, k]); if (!this.cells.has(k)) this.todo.push([d, ci + i, cj + j, k]); } this.L.sort((a, b) => a[0] - b[0]); this.todo.sort((a, b) => a[0] - b[0]); this.sucio = true; }
    if (this.todo.length) { const t = performance.now(); while (this.todo.length && (big || performance.now() - t < 1.2)) { const [, i, j, k] = this.todo.shift(); this.cells.set(k, this.celda(i, j)); } this.sucio = true; if (this.todo.length && !big && (this.f = (this.f || 0) + 1) % 8) return; }
    if (this.sucio) { this.sucio = false; this.monta(); }
  }
  monta() {
    this.sets.forEach((s, q) => { let n = 0; const cap = s.instanceMatrix.count, M = s.instanceMatrix.array, K = s.instanceColor.array; for (const [, k] of this.L) { const a = this.cells.get(k)?.[q]; if (a) for (let i = 0; i < a.length && n < cap; i += 8, n++) { const e = a[i + 3], c = Math.cos(a[i + 4]) * e, z = Math.sin(a[i + 4]) * e, p = n * 16; M[p] = c; M[p + 1] = 0; M[p + 2] = -z; M[p + 3] = 0; M[p + 4] = 0; M[p + 5] = e; M[p + 6] = 0; M[p + 7] = 0; M[p + 8] = z; M[p + 9] = 0; M[p + 10] = c; M[p + 11] = 0; M[p + 12] = a[i]; M[p + 13] = a[i + 1]; M[p + 14] = a[i + 2]; M[p + 15] = 1; K[n * 3] = a[i + 5]; K[n * 3 + 1] = a[i + 6]; K[n * 3 + 2] = a[i + 7]; } } s.count = n; s.visible = n > 0; s.instanceMatrix.needsUpdate = s.instanceColor.needsUpdate = true; });
  }
}
