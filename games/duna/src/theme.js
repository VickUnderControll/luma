// Tema de LUMA · Duna: calzadas de piedra arenisca por cañones del desierto al atardecer,
// perseguido por una tormenta de arena. Mecánicas propias: rampas de arena (grandes saltos) y arenas movedizas.
import { THREE, Bag } from '@luma/run';

const SECTORS = [
  { name: { es: 'Mar de Dunas', en: 'Sea of Dunes' }, intro: null, features: ['block', 'low'], dominant: null, key: 2, accent: '#ffb35c',
    sky: { top: '#3b6db8', mid: '#ffd6a0', bot: '#d9a070', clouds: 0.35, cloudCol: '#fff0dc' },
    sun: { color: '#ffd59a', glow: '#ffb060', dir: [0.5, 0.22, -1], intensity: 2.6, size: 1.4 },
    hemi: { sky: '#ffe6c4', ground: '#a0623a', intensity: 1.0 }, fog: { color: '#f0c896', near: 40, far: 180 }, weather: { kind: 'dust', amount: 0.35, color: '#ffe3b8' } },
  { name: { es: 'Arcos de Piedra', en: 'Stone Arches' }, intro: 'slide', features: ['block', 'low', 'high'], dominant: 'high', key: 7, accent: '#ffd27a',
    sky: { top: '#2f66c4', mid: '#ffe7bf', bot: '#d6a77a', clouds: 0.45, cloudCol: '#ffffff' },
    sun: { color: '#fff0d2', glow: '#ffd79a', dir: [-0.4, 0.45, -1], intensity: 2.8, size: 1 },
    hemi: { sky: '#fff1d8', ground: '#9a643e', intensity: 1.05 }, fog: { color: '#f1d4ae', near: 42, far: 185 }, weather: { kind: 'none' } },
  { name: { es: 'Rampas', en: 'Ramps' }, intro: 'ramp', features: ['block', 'low', 'high', 'ramp'], dominant: 'ramp', key: 9, accent: '#ffe36b',
    sky: { top: '#3570c0', mid: '#ffdcae', bot: '#d39a6c', clouds: 0.3, cloudCol: '#fff4e0' },
    sun: { color: '#ffe2ae', glow: '#ffc070', dir: [0.3, 0.3, -1], intensity: 2.7, size: 1.2 },
    hemi: { sky: '#ffe9cc', ground: '#a26a40', intensity: 1.0 }, fog: { color: '#efcb9c', near: 40, far: 180 }, weather: { kind: 'dust', amount: 0.3, color: '#ffe3b8' } },
  { name: { es: 'Arenas Movedizas', en: 'Quicksand' }, intro: 'sand', features: ['block', 'low', 'high', 'ramp', 'sand'], dominant: 'sand', key: 4, accent: '#ff9a5c',
    sky: { top: '#4b67a8', mid: '#ffc28c', bot: '#c58a5c', clouds: 0.5, cloudCol: '#ffe2c8' },
    sun: { color: '#ffc488', glow: '#ff9a4a', dir: [-0.6, 0.2, -1], intensity: 2.5, size: 1.4 },
    hemi: { sky: '#ffdcbc', ground: '#8f5534', intensity: 1.0 }, fog: { color: '#e9b588', near: 36, far: 170 }, weather: { kind: 'dust', amount: 0.5, color: '#ffd2a0' } },
  { name: { es: 'Rocas Rodantes', en: 'Rolling Rocks' }, intro: 'mover', features: ['block', 'low', 'high', 'ramp', 'sand', 'mover', 'gap'], dominant: 'mover', key: 0, accent: '#ff7a5c',
    sky: { top: '#3a4f9a', mid: '#ff9f78', bot: '#b46a4a', clouds: 0.55, cloudCol: '#ffc9b0' },
    sun: { color: '#ffae7a', glow: '#ff7f4a', dir: [0.6, 0.14, -1], intensity: 2.4, size: 1.7 },
    hemi: { sky: '#ffc8b0', ground: '#7a4028', intensity: 0.95 }, fog: { color: '#e09a78', near: 34, far: 165 }, weather: { kind: 'dust', amount: 0.4, color: '#ffc8a0' } },
  { name: { es: 'Tormenta de Arena', en: 'Sandstorm' }, intro: 'storm', features: ['block', 'low', 'high', 'mixed', 'ramp', 'sand', 'mover', 'gap'], dominant: 'mixed', key: 5, accent: '#ffcf8a',
    sky: { top: '#8a6a4a', mid: '#d9a874', bot: '#b0805a', clouds: 1, cloudCol: '#d8b089' },
    sun: { color: '#ffd8a8', glow: '#ffe0b0', dir: [0.2, 0.5, -1], intensity: 1.5, size: 0.5 },
    hemi: { sky: '#f0cfa8', ground: '#8a5a38', intensity: 1.25 }, fog: { color: '#d4a272', near: 14, far: 85 }, weather: { kind: 'sand', amount: 1, color: '#f2c892' } },
  { name: { es: 'El Oasis', en: 'The Oasis' }, intro: 'mix', features: ['block', 'low', 'high', 'mixed', 'ramp', 'sand', 'mover', 'gap'], dominant: null, key: 2, accent: '#c89bff',
    sky: { top: '#1d1f5c', mid: '#ff8f8a', bot: '#7a4a6a', clouds: 0.4, cloudCol: '#ffc0c8' },
    sun: { color: '#ffa07e', glow: '#ff6f6a', dir: [0.7, 0.07, -1], intensity: 2.0, size: 1.9 },
    hemi: { sky: '#ffbcd0', ground: '#5a3450', intensity: 0.95 }, fog: { color: '#d68f98', near: 32, far: 160 }, weather: { kind: 'none' } },
];

export const THEME = {
  id: 'duna', laneW: 2.2, edge: 0.9, sectorLen: 600, speed0: 14, speedK: 1.35, speedMax: 29, speedCap: 34, moverSpeed: 8, floorColor: '#c48a57', floorY: -9, hero: { tint: 'light' },
  coinColor: '#ffe27a', coinEmissive: '#ffb21a', coinSpark: '#fff0b0', dustColor: '#f0c896', debrisColor: '#d29a62', exposure: 1.0,
  powers: ['magnet', 'shield', 'x2', 'boost'],
  sectors: SECTORS,

  makeBuilders(ctx) {
    const { mats, laneW: lw, W } = ctx;
    const edge = (W - lw * 3) / 2;
    const SLAB = ['#d9a46a', '#cf9a62', '#e0ae76', '#c99060'];
    const ROCK = '#b5683e', ROCK2 = '#c97f4c', SAND = '#efc58e', DARK = '#7a3f26', CACT = '#5f8a4a';
    const STRATA = ['#c47a48', '#b06438', '#d89058', '#a85a34', '#cf8650'];
    const std = mats.std, lam = mats.lam;
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffcf7a', toneMapped: false });
    const haloMat = new THREE.MeshBasicMaterial({ color: '#ffa94a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const haloGeo = new THREE.SphereGeometry(0.55, 10, 8);
    // Arenas movedizas: remolino lento, ondas concéntricas, centro húmedo que brilla y borde que se funde con el suelo
    const quickU = { value: 0 };
    const quickMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    quickMat.onBeforeCompile = (sh) => {
      sh.uniforms.qTime = quickU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vQ; uniform float qTime; float qWet = 0.0; float qRip = 0.0;
float qh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float qn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(qh(i), qh(i + vec2(1, 0)), f.x), mix(qh(i + vec2(0, 1)), qh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 qp = (vQ - 0.5) * 2.0; float qr = length(qp);
  float qa = atan(qp.y, qp.x) + qTime * 0.45 * (1.0 - qr) + qr * 3.0;
  vec2 qs = vec2(cos(qa), sin(qa)) * qr;
  float qno = qn(qs * 5.0 + qTime * 0.15) * 0.6 + qn(qs * 13.0 - qTime * 0.1) * 0.4;
  qRip = sin(qr * 11.0 - qTime * 1.6 + qno * 4.0) * 0.5 + 0.5;
  qWet = smoothstep(0.92, 0.2, qr + (qno - 0.5) * 0.25);
  vec3 qc = mix(vec3(0.9, 0.72, 0.5), vec3(0.45, 0.29, 0.16), qWet);
  qc *= 0.8 + 0.32 * mix(qno, qRip, 0.2 + qWet * 0.35);
  diffuseColor.rgb = qc * qc;
  diffuseColor.a = smoothstep(1.0, 0.72, qr + (qno - 0.5) * 0.18);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.95, 0.22, qWet);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + vec3(dFdx(qRip), dFdy(qRip), 0.0) * 0.7 * qWet);`);
    };

    const spans = (a, b, voids) => {
      const vs = voids.filter((v) => v.u1 > a && v.u0 < b).sort((x, y) => x.u0 - y.u0);
      const out = []; let s = a;
      for (const v of vs) { if (v.u0 > s) out.push([s, v.u0]); s = Math.max(s, v.u1); }
      if (s < b) out.push([s, b]);
      return out;
    };

    function slabs(bag, x, w, a, b, rng) {
      const tl = 2.0;
      for (let u = a; u < b - 0.05; u += tl) {
        const L = Math.min(tl, b - u);
        bag.add(new THREE.BoxGeometry(w - 0.1, 0.34 + rng() * 0.05, L - 0.1), rng.pick(SLAB), { pos: [x, -0.17, -(u + L / 2)], rng, shade: 0.09, jitter: 0.05, jitterY: 0.4 });
      }
    }
    function body(bag, x, w, a, b, rng) {
      const L = b - a;
      bag.add(new THREE.BoxGeometry(w, 9, L, 1, 3, Math.max(1, Math.round(L / 4))), ROCK, { pos: [x, -4.85, -(a + L / 2)], rng, jitter: 0.5, grad: ['#6a3220', -9, 0] });
    }
    function torch(x, z) {
      const g = new THREE.Group();
      const b = new Bag();
      b.add(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 6), '#8a5a3a', { pos: [0, 0.8, 0] });
      b.add(new THREE.CylinderGeometry(0.28, 0.16, 0.3, 8), '#5a3a24', { pos: [0, 1.7, 0] });
      g.add(b.build(std, { cast: true, receive: false }));
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 7), glowMat); fire.position.set(0, 2.05, 0); g.add(fire);
      const halo = new THREE.Mesh(haloGeo, haloMat); halo.userData.sharedGeo = true; halo.position.set(0, 2.0, 0); g.add(halo);
      g.position.set(x, 0, z);
      return g;
    }
    // Pared de cañón por estratos
    function wall(bag, s, u0, u1, rng, dist = 4, seg = null) {
      for (let u = u0; u < u1; u += 6 + rng() * 6) {
        const L = 7 + rng() * 6, h = 14 + rng() * 26, d = 6 + rng() * 6;
        if (seg && ctx.keepClear(seg, u + L / 2, dist, s, L / 2)) continue;
        const x = s * (W / 2 + dist + d / 2 + rng() * 3);
        let y = -8;
        const layers = 3 + Math.floor(rng() * 3);
        for (let k = 0; k < layers; k++) {
          const lh = (h + 8) / layers;
          bag.add(new THREE.BoxGeometry(d * (1 - k * 0.06), lh, L, 2, 2, 2), rng.pick(STRATA), { pos: [x + s * k * 0.3, y + lh / 2, -(u + L / 2)], rng, jitter: 1.0, shade: 0.06 });
          y += lh;
        }
      }
    }

    const B = {
      ground(seg, rng) {
        const bag = new Bag(), rock = new Bag(), sand = new Bag();
        const holesBy = (l) => seg.holes.filter((h) => h.lane === l);
        for (let l = 0; l < 3; l++) {
          const x = (l - 1) * lw;
          for (const [a, b] of spans(0, seg.len, seg.gaps.concat(holesBy(l)))) { slabs(bag, x, lw, a, b, rng); body(rock, x, lw, a, b, rng); }
        }
        for (const s of [-1, 1]) {
          const x = s * (W / 2 - edge / 2);
          for (const [a, b] of spans(0, seg.len, seg.gaps)) {
            sand.add(new THREE.BoxGeometry(edge + 0.3, 0.45, b - a, 1, 1, Math.max(1, Math.round((b - a) / 3))), SAND, { pos: [x, 0.02, -(a + (b - a) / 2)], rng, jitter: 0.3, shade: 0.04 });
            body(rock, x, edge, a, b, rng);
          }
        }
        for (const g of seg.gaps) for (const z of [g.u0, g.u1]) rock.add(new THREE.BoxGeometry(W, 6, 0.4), DARK, { pos: [0, -3.2, -z], rng, jitter: 0.3 });
        const grp = new THREE.Group();
        [bag.build(std), rock.build(std, { cast: false }), sand.build(std)].forEach((m) => m && grp.add(m));
        return grp;
      },

      corner(seg, rng) {
        const bag = new Bag(), rock = new Bag(), wl = new Bag();
        const h = W / 2;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) bag.add(new THREE.BoxGeometry(W / 4 - 0.1, 0.34, W / 4 - 0.1), rng.pick(SLAB), { pos: [-h + W / 8 + i * W / 4, -0.17, -h + W / 8 + j * W / 4], rng, jitter: 0.04, jitterY: 0.3 });
        rock.add(new THREE.BoxGeometry(W, 9, W, 2, 2, 2), ROCK, { pos: [0, -4.85, 0], rng, jitter: 0.6, grad: ['#6a3220', -9, 0] });
        const side = seg.turn === 'L' ? 1 : -1;
        // Pared del cañón en el fondo y en el lado contrario al giro
        for (let k = 0; k < 3; k++) {
          wl.add(new THREE.BoxGeometry(W + 14, 10, 6), STRATA[k], { pos: [side * 3, -4 + k * 10 + 5, -h - 6], rng, jitter: 1 });
          wl.add(new THREE.BoxGeometry(6, 10, W + 10), STRATA[k + 1], { pos: [side * (h + 8.5), -4 + k * 10 + 5, -2], rng, jitter: 1 });
        }
        // Arena alrededor del cruce (sin huecos entre el camino y las paredes)
        const dn = new Bag();
        dn.add(new THREE.BoxGeometry(14, 2, W + 12, 4, 1, 4), SAND, { pos: [side * (h + 6), -1.6, -1], rng, jitter: 0.8, jitterY: 0.5, shade: 0.04 });
        dn.add(new THREE.BoxGeometry(W + 16, 2, 8, 4, 1, 2), SAND, { pos: [side * 4, -1.6, -h - 4], rng, jitter: 0.8, jitterY: 0.5, shade: 0.04 });
        const arrow = new Bag(), dx = -side;
        arrow.add(new THREE.BoxGeometry(1.8, 0.2, 0.1), '#ffe0a0', { pos: [dx * 0.2, 2.2, -h - 2.9], rng, shade: 0 });
        arrow.add(new THREE.ConeGeometry(0.4, 0.7, 3), '#ffe0a0', { pos: [dx * 1.3, 2.2, -h - 2.9], rot: [0, 0, dx * -Math.PI / 2], rng, shade: 0 });
        const grp = new THREE.Group();
        [bag.build(std), rock.build(std, { cast: false }), wl.build(std, { cast: false }), arrow.build(glowMat, { cast: false }), dn.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        grp.add(torch(side * (h - 0.4), -h + 0.5));
        grp.add(torch(-side * (h - 0.4), -h + 0.5));
        return grp;
      },

      scenery(seg, rng) {
        const hi = ctx.quality !== 'low';
        const walls = new Bag(), deco = new Bag(), dunes = new Bag();
        const grp = new THREE.Group();
        for (const s of [-1, 1]) {
          const inner = seg.inTurn && ((seg.inTurn === 'R' && s === 1) || (seg.inTurn === 'L' && s === -1));
          const u0 = inner ? 22 : 0;
          // Suelo de arena entre la calzada y las paredes
          if (seg.len - u0 > 4) dunes.add(new THREE.BoxGeometry(14, 2, seg.len - u0, 4, 1, Math.max(1, Math.round((seg.len - u0) / 6))), SAND, { pos: [s * (W / 2 + 7), -1.6, -(u0 + (seg.len - u0) / 2)], rng, jitter: 0.9, jitterY: 0.6, shade: 0.04 });
          wall(walls, s, u0, seg.len - 4, rng, 5 + rng() * 3, seg);
          // Cactus, rocas y columnas antiguas
          for (let u = u0 + rng() * 6; u < seg.len - 3; u += (hi ? 7 : 12) + rng() * 8) {
            const x = s * (W / 2 + 1.5 + rng() * 4.5);
            if (ctx.keepClear(seg, u, Math.abs(x) - W / 2, s, 1.8)) continue;
            const r = rng();
            if (r < 0.4) {
              const h = 1.6 + rng() * 1.6;
              deco.add(new THREE.CylinderGeometry(0.22, 0.26, h, 7), CACT, { pos: [x, -0.6 + h / 2, -u], rng, shade: 0.08 });
              deco.add(new THREE.SphereGeometry(0.22, 7, 5), CACT, { pos: [x, -0.6 + h, -u], rng });
              for (const a of [-1, 1]) if (rng() < 0.7) {
                const ay = -0.6 + h * (0.4 + rng() * 0.3);
                deco.add(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 6), CACT, { pos: [x + a * 0.35, ay, -u], rot: [0, 0, Math.PI / 2], rng });
                deco.add(new THREE.CylinderGeometry(0.14, 0.15, 0.7, 6), CACT, { pos: [x + a * 0.6, ay + 0.35, -u], rng });
              }
            } else if (r < 0.75) {
              const rr = 0.5 + rng() * 1.3;
              deco.add(new THREE.DodecahedronGeometry(rr, 0), ROCK2, { pos: [x, -0.6 + rr * 0.5, -u], scl: [1, 0.7, 1], rot: [rng(), rng() * 3, 0], rng, jitter: rr * 0.35 });
            } else {
              const h = 2.5 + rng() * 3.5;
              deco.add(new THREE.CylinderGeometry(0.45, 0.5, h, 10), '#dcb27e', { pos: [x, -0.6 + h / 2, -u], rng, shade: 0.06 });
              deco.add(new THREE.BoxGeometry(1.2, 0.35, 1.2), '#cfa070', { pos: [x, -0.6 + h + 0.17, -u], rng });
            }
          }
        }
        for (let u = 16 + rng() * 10; u < seg.len - 6; u += 28 + rng() * 12) grp.add(torch((rng() < 0.5 ? -1 : 1) * (W / 2 + 0.4), -u));
        const abyss = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, seg.len), new THREE.MeshBasicMaterial({ color: '#3a1a10' }));
        abyss.rotation.x = -Math.PI / 2; abyss.position.set(0, -14, -seg.len / 2);
        grp.add(abyss);
        [walls.build(lam, { cast: false }), deco.build(lam, { cast: hi, receive: false }), dunes.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        return grp;
      },

      obstacle(o, seg, rng) {
        const w = o.lane === -1 ? W - 0.5 : lw * 0.92;
        const bag = new Bag();
        const grp = new THREE.Group();
        switch (o.kind) {
          case 'block': {
            if (rng() < 0.5) {
              bag.add(new THREE.CylinderGeometry(0.7, 0.75, 2.4, 10, 3), '#dcb27e', { pos: [0, 1.2, 0], rng, jitter: 0.08, shade: 0.06 });
              bag.add(new THREE.BoxGeometry(1.7, 0.4, 1.4), '#cfa070', { pos: [0, 2.6, 0], rot: [0, rng(), 0.08], rng, jitter: 0.05 });
              bag.add(new THREE.BoxGeometry(1.6, 0.3, 1.4), '#c99a68', { pos: [0, 0.15, 0], rng });
            } else {
              bag.add(new THREE.DodecahedronGeometry(1, 1), ROCK2, { pos: [0, 1.15, 0], scl: [w * 0.5, 1.35, 0.9], rot: [0, rng() * 3, 0], rng, jitter: 0.3, grad: ['#8a4a2a', 0, 2.2] });
            }
            break;
          }
          case 'low': {
            if (rng() < 0.5) {
              bag.add(new THREE.CylinderGeometry(0.4, 0.42, w, 12, 2), '#dcb27e', { pos: [0, 0.4, 0], rot: [0, 0, Math.PI / 2], rng, jitter: 0.04 });
              for (let i = 0; i < Math.round(w / 0.5); i++) bag.add(new THREE.BoxGeometry(0.04, 0.8, 0.05), '#b88a58', { pos: [-w / 2 + 0.25 + i * 0.5, 0.4, 0.4], rng, shade: 0 });
            } else {
              bag.add(new THREE.BoxGeometry(w, 0.8, 0.6, 4, 1, 1), '#c99060', { pos: [0, 0.4, 0], rng, jitter: 0.08 });
              bag.add(new THREE.BoxGeometry(w + 0.1, 0.12, 0.7), '#e0ae76', { pos: [0, 0.82, 0], rng });
            }
            break;
          }
          case 'high': {
            const bw = o.lane === -1 ? W - 0.1 : lw * 1.04;
            bag.add(new THREE.BoxGeometry(bw + 0.4, 0.55, 0.7), '#d8a670', { pos: [0, 1.48, 0], rng, jitter: 0.05 });
            bag.add(new THREE.BoxGeometry(bw + 0.8, 0.3, 0.9), '#c99060', { pos: [0, 1.9, 0], rng });
            for (const s of [-1, 1]) bag.add(new THREE.BoxGeometry(0.4, 2.2, 0.6), '#cf9a62', { pos: [s * (bw / 2), 0.95, 0], rng, jitter: 0.06 });
            for (let i = 0; i < Math.round(bw / 0.6); i++) bag.add(new THREE.BoxGeometry(0.3, 0.12, 0.05), '#8a4a2a', { pos: [-bw / 2 + 0.3 + i * 0.6, 1.48, 0.36], rng, shade: 0 });
            break;
          }
          case 'mover': {
            const roller = new THREE.Group();
            const rb = new Bag();
            rb.add(new THREE.DodecahedronGeometry(1.0, 1), ROCK2, { rng, jitter: 0.22, grad: ['#8a4a2a', -1, 1] });
            roller.add(rb.build(std));
            roller.position.y = 1.0;
            grp.add(roller); grp.userData.roller = roller;
            break;
          }
          case 'ramp': {
            const d = o.depth, h = o.h;
            const a = Math.atan2(h, d), L = Math.hypot(d, h);
            bag.add(new THREE.BoxGeometry(W - 0.6, 0.3, L, 4, 1, 4), SAND, { pos: [0, h / 2 - 0.1, 0], rot: [a, 0, 0], rng, jitter: 0.08 });
            bag.add(new THREE.BoxGeometry(W - 0.8, h * 0.9, d * 0.45), '#e4b680', { pos: [0, h * 0.45 - 0.05, -d * 0.24], rng });
            for (const s of [-1, 1]) bag.add(new THREE.BoxGeometry(0.25, 0.5, L * 0.9), '#c99060', { pos: [s * (W / 2 - 0.4), h / 2 + 0.15, 0], rot: [a, 0, 0], rng });
            break;
          }
          case 'sand': {
            // Arenas movedizas: disco hundido que gira lentamente
            const d = o.depth || 8;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(lw * 1.05, d + 0.8), quickMat);
            m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.receiveShadow = true; m.renderOrder = 2;
            grp.add(m);
            // Montoncitos de arena seca en el borde
            const rim = new Bag();
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * Math.PI * 2 + rng() * 0.3;
              rim.add(new THREE.SphereGeometry(0.28 + rng() * 0.22, 8, 5), '#e6bd86', { pos: [Math.cos(a) * lw * 0.5, -0.06, Math.sin(a) * (d / 2 + 0.3)], scl: [1.4, 0.35, 1.4], rng, shade: 0.05 });
            }
            const rimM = rim.build(lam, { cast: false }); if (rimM) grp.add(rimM);
            break;
          }
        }
        const m = bag.build(std); if (m) grp.add(m);
        return grp;
      },

      backdrop() {
        // Desierto: mesetas de arenisca con estratos (paredes verticales y cimas planas) y campo de dunas delante
        const N = ctx.makeNoise(31), sm = ctx.smooth;
        const bands = ['#e9b98f', '#d79a6c', '#f1cba3', '#c98760', '#e4ad82'].map((c) => new THREE.Color(c));
        const top = new THREE.Color('#d9a477'), sand = new THREE.Color('#f0c79a'), sandSh = new THREE.Color('#d6a173');
        const mesa = (H) => (x, z, t) => {
          const env = sm(0, 0.2, t);
          const n = N.fbm(x / 150, z / 150, 5);
          const lvl = sm(0.5, 0.53, n) * 0.55 + sm(0.6, 0.625, n) * 0.45; // dos escalones con paredes casi verticales
          const er = N.fbm(x / 18, z / 18, 3);
          return env * (lvl * H * (0.85 + 0.3 * er) + N.fbm(x / 60, z / 60, 3) * 14);
        };
        const paintMesa = (H) => (h, ny, x, z, t, c) => {
          if (ny > 0.8) return c.copy(top).multiplyScalar(0.9 + 0.2 * N.n2(x / 20, z / 20));
          const b = Math.floor((h + N.n2(x / 40, z / 40) * 6) / 7);
          return c.copy(bands[((b % 5) + 5) % 5]).multiplyScalar(0.72 + 0.35 * ny);
        };
        const dunes = (x, z, t) => {
          const env = sm(0, 0.3, t);
          const w = N.fbm(x / 90, z / 90, 2) * 6;
          const crest = 1 - Math.abs(Math.sin((x * 0.8 + z * 0.6) / 22 + w));
          return env * (Math.pow(crest, 2.5) * 16 + N.fbm(x / 50, z / 50, 3) * 14);
        };
        const paintDune = (h, ny, x, z, t, c) => c.copy(sandSh).lerp(sand, sm(0.6, 0.95, ny)).multiplyScalar(0.85 + 0.25 * N.n2(x / 15, z / 15));
        const farG = ctx.terrainRing({ rIn: 240, rOut: 460, segA: 360, segR: 46, y0: -10, height: mesa(110), color: paintMesa(110) });
        const nearG = ctx.terrainRing({ rIn: 130, rOut: 235, segA: 300, segR: 24, y0: -10, height: dunes, color: paintDune });
        this.farMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
        this.nearMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
        const g = new THREE.Group();
        g.add(new THREE.Mesh(farG, this.farMat), new THREE.Mesh(nearG, this.nearMat));
        g.children.forEach((m) => { m.frustumCulled = false; });
        return g;
      },

      onSector(info) {
        const fog = new THREE.Color(info.def.fog.color);
        if (this.farMat) {
          this.farMat.color.setScalar(1 - 0.6 * 0.8); this.farMat.emissive.copy(fog).multiplyScalar(0.6 * 0.8);
          this.nearMat.color.setScalar(1 - 0.4 * 0.8); this.nearMat.emissive.copy(fog).multiplyScalar(0.4 * 0.8);
          this.farMat.visible = info.def.weather?.kind !== 'sand';
        }
      },

      update(dt, t, game) {
        // Las arenas movedizas giran despacio
        quickU.value = t;
      },

      chaser() {
        const obj = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: '#c8925a', roughness: 1, transparent: true, opacity: 0.8 });
        const balls = [];
        const r = ctx.rngOf(3);
        for (let i = 0; i < 24; i++) {
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
          obj.add(m); balls.push({ m, x: (r() - 0.5) * 14, y: r() * 5, z: r() * 5, s: 1.8 + r() * 2, ph: r() * 6 });
        }
        obj.visible = false;
        return {
          obj,
          update(dt, t, { pos, yaw, amount }) {
            obj.visible = amount > 0.02;
            if (!obj.visible) return;
            obj.position.copy(pos); obj.rotation.y = yaw;
            mat.opacity = Math.min(0.85, amount * 1.2);
            for (const b of balls) {
              const sw = t * 2.4 + b.ph;
              b.m.position.set(b.x + Math.sin(sw) * 1.2, b.y * amount + Math.cos(sw * 0.7) * 0.5, b.z + Math.sin(sw * 1.3) * 0.8);
              b.m.scale.setScalar(b.s * (0.85 + Math.sin(sw) * 0.1) * (0.5 + amount * 0.5));
              b.m.rotation.set(sw, sw * 0.5, 0);
            }
          },
        };
      },

      coinGeometry() { const g = new THREE.OctahedronGeometry(0.3, 0); g.scale(1, 1.45, 1); return g; },
    };
    return B;
  },
};
