// Tema de LUMA · Cumbre: sendas de piedra sobre crestas nevadas al amanecer, perseguido por un alud.
import { THREE, Bag } from '@luma/run';

const SECTORS = [
  { name: { es: 'Sendero del Alba', en: 'Dawn Trail' }, intro: null, features: ['block', 'low'], dominant: null, key: 2, accent: '#ffc27a',
    sky: { top: '#3d64b5', mid: '#ffcfa3', bot: '#d9b6b8', clouds: 0.55, cloudCol: '#fff1e6' },
    sun: { color: '#ffd2a1', glow: '#ffb070', dir: [0.55, 0.16, -1], intensity: 2.3, size: 1.4 },
    hemi: { sky: '#d8e4ff', ground: '#8f7c86', intensity: 1.0 }, fog: { color: '#f0cdbb', near: 35, far: 170 }, weather: { kind: 'none' } },
  { name: { es: 'Puerta de Piedra', en: 'Stone Gate' }, intro: 'slide', features: ['block', 'low', 'high'], dominant: 'high', key: 7, accent: '#9fd2ff',
    sky: { top: '#2a63c9', mid: '#cfe3fb', bot: '#a9bcd4', clouds: 0.7, cloudCol: '#ffffff' },
    sun: { color: '#fff3dc', glow: '#ffe6b8', dir: [0.4, 0.42, -1], intensity: 2.6, size: 1 },
    hemi: { sky: '#d6e8ff', ground: '#7d8494', intensity: 1.05 }, fog: { color: '#d3e2f2', near: 40, far: 180 }, weather: { kind: 'none' } },
  { name: { es: 'Glaciar', en: 'Glacier' }, intro: 'ice', features: ['block', 'low', 'high', 'ice'], dominant: 'ice', key: 9, accent: '#7fe6ff',
    sky: { top: '#1f5aa8', mid: '#bfe6f5', bot: '#8fb6cc', clouds: 0.45, cloudCol: '#eefaff' },
    sun: { color: '#e8f6ff', glow: '#cfeeff', dir: [-0.5, 0.35, -1], intensity: 2.4, size: 1 },
    hemi: { sky: '#cdeeff', ground: '#6f8aa0', intensity: 1.1 }, fog: { color: '#c4e2f0', near: 35, far: 165 }, weather: { kind: 'snow', amount: 0.35, color: '#ffffff' } },
  { name: { es: 'Aludes', en: 'Snowslides' }, intro: 'mover', features: ['block', 'low', 'high', 'ice', 'mover'], dominant: 'mover', key: 4, accent: '#ffe0a6',
    sky: { top: '#5a6f8f', mid: '#d9dde4', bot: '#a7adba', clouds: 0.9, cloudCol: '#f2f2f4' },
    sun: { color: '#f4eee4', glow: '#ffffff', dir: [0.3, 0.5, -1], intensity: 1.7, size: 0.6 },
    hemi: { sky: '#e6ecf5', ground: '#8a8f99', intensity: 1.2 }, fog: { color: '#d6dbe3', near: 30, far: 150 }, weather: { kind: 'snow', amount: 0.75, color: '#ffffff' } },
  { name: { es: 'Grietas', en: 'Crevasses' }, intro: 'gap', features: ['block', 'low', 'high', 'mover', 'gap', 'hole'], dominant: 'gap', key: 0, accent: '#ffb35c',
    sky: { top: '#2e5ab0', mid: '#ffd9a8', bot: '#c7a790', clouds: 0.5, cloudCol: '#fff0dc' },
    sun: { color: '#ffd59a', glow: '#ffb45f', dir: [-0.6, 0.22, -1], intensity: 2.5, size: 1.3 },
    hemi: { sky: '#ffe9cf', ground: '#86705e', intensity: 1.0 }, fog: { color: '#f2d4b3', near: 38, far: 175 }, weather: { kind: 'none' } },
  { name: { es: 'Ventisca', en: 'Blizzard' }, intro: 'storm', features: ['block', 'low', 'high', 'mixed', 'ice', 'mover', 'gap', 'hole'], dominant: 'mixed', key: 5, accent: '#cfe0ff',
    sky: { top: '#5d6b80', mid: '#c3cbd6', bot: '#9aa3b0', clouds: 1.0, cloudCol: '#dfe4ea' },
    sun: { color: '#e9eef5', glow: '#ffffff', dir: [0.2, 0.6, -1], intensity: 1.4, size: 0.4 },
    hemi: { sky: '#e1e7f0', ground: '#7c838f', intensity: 1.25 }, fog: { color: '#c7ced8', near: 14, far: 88 }, weather: { kind: 'blizzard', amount: 1, color: '#ffffff' } },
  { name: { es: 'La Cima', en: 'The Summit' }, intro: 'mix', features: ['block', 'low', 'high', 'mixed', 'ice', 'mover', 'gap', 'hole'], dominant: null, key: 2, accent: '#ff9ad5',
    sky: { top: '#2b2a6b', mid: '#ff9e9a', bot: '#a7739a', clouds: 0.6, cloudCol: '#ffd0d6' },
    sun: { color: '#ffb48f', glow: '#ff7f73', dir: [0.7, 0.09, -1], intensity: 2.1, size: 1.8 },
    hemi: { sky: '#ffc9d6', ground: '#6f5470', intensity: 0.95 }, fog: { color: '#e6a9b0', near: 32, far: 160 }, weather: { kind: 'snow', amount: 0.3, color: '#ffe6ef' } },
];

// Ruido de valores 2D barato y estable
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const THEME = {
  id: 'cumbre', laneW: 2.2, edge: 0.9, sectorLen: 600, speed0: 14, speedK: 1.35, speedMax: 29, speedCap: 34, moverSpeed: 7.5,
  floorColor: '#a3a0b4', floorY: -15, coinColor: '#ffd36b', coinEmissive: '#ff9a1a', coinSpark: '#ffe6a0', dustColor: '#f4f7ff', debrisColor: '#d9dfeb', exposure: 1.0,
  powers: ['magnet', 'shield', 'x2', 'boost'],
  sectors: SECTORS,

  makeBuilders(ctx) {
    const { mats, laneW: lw, W } = ctx;
    const edge = (W - lw * 3) / 2;
    const STONE = ['#a39c9a', '#b0a8a2', '#988f8e', '#b8aea6'];
    const ROCK = '#6d6874', SNOW = '#f3f6fc', WOOD = '#6b4a32', DARKWOOD = '#4a3322', PINE = '#2f5a43', PINE2 = '#3b6b4e';
    const terr = (dx, u, s) => -0.35 - Math.pow(dx, 1.32) * 0.42 + (vnoise(u * 0.07 + s * 17, dx * 0.16) - 0.5) * 2.4 * Math.min(1, dx / 4);
    const iceMat = mats.ice, std = mats.std, lam = mats.lam;
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd08a', toneMapped: false });
    const haloMat = new THREE.MeshBasicMaterial({ color: '#ffb86b', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const haloGeo = new THREE.SphereGeometry(0.55, 10, 8);

    const spans = (a, b, voids) => {
      const vs = voids.filter((v) => v.u1 > a && v.u0 < b).sort((x, y) => x.u0 - y.u0);
      const out = []; let s = a;
      for (const v of vs) { if (v.u0 > s) out.push([s, v.u0]); s = Math.max(s, v.u1); }
      if (s < b) out.push([s, b]);
      return out;
    };
    const inIce = (seg, u) => seg.zones.some((z) => z.kind === 'ice' && u >= z.u0 && u <= z.u1);

    function paveStrip(bag, iceBag, seg, x, w, a, b, rng, tileL = 2.3) {
      for (let u = a; u < b - 0.05; u += tileL) {
        const L = Math.min(tileL, b - u);
        const ice = inIce(seg, u + L / 2);
        if (ice) iceBag.add(new THREE.BoxGeometry(w - 0.04, 0.3, L - 0.02), '#bfeaff', { pos: [x, -0.15, -(u + L / 2)], rng, shade: 0.06 });
        else bag.add(new THREE.BoxGeometry(w - 0.1, 0.32 + rng() * 0.05, L - 0.1), rng.pick(STONE), { pos: [x + (rng() - 0.5) * 0.04, -0.16, -(u + L / 2)], rng, shade: 0.1, jitter: 0.04, jitterY: 0.4 });
      }
    }

    function body(bag, x, w, a, b, rng) {
      const L = b - a;
      bag.add(new THREE.BoxGeometry(w, 7, L, 1, 2, Math.max(1, Math.round(L / 4))), ROCK, { pos: [x, -3.85, -(a + L / 2)], rng, shade: 0.12, jitter: 0.5, grad: ['#3c3a46', -7, 0] });
    }

    const B = {
      ground(seg, rng) {
        const bag = new Bag(), iceBag = new Bag(), rock = new Bag(), snow = new Bag();
        const holesBy = (l) => seg.holes.filter((h) => h.lane === l);
        for (let l = 0; l < 3; l++) {
          const x = (l - 1) * lw;
          for (const [a, b] of spans(0, seg.len, seg.gaps.concat(holesBy(l)))) {
            paveStrip(bag, iceBag, seg, x, lw, a, b, rng);
            body(rock, x, lw, a, b, rng);
          }
        }
        for (const s of [-1, 1]) {
          const x = s * (W / 2 - edge / 2);
          for (const [a, b] of spans(0, seg.len, seg.gaps)) {
            snow.add(new THREE.BoxGeometry(edge + 0.2, 0.55, b - a, 1, 1, Math.max(1, Math.round((b - a) / 3))), SNOW, { pos: [x, 0.05, -(a + (b - a) / 2)], rng, jitter: 0.25, shade: 0.04 });
            body(rock, x, edge, a, b, rng);
          }
        }
        // Grietas: paredes de hielo azulado dentro del hueco
        for (const g of seg.gaps) {
          for (const z of [g.u0, g.u1]) iceBag.add(new THREE.BoxGeometry(W, 4, 0.25), '#7fb8d6', { pos: [0, -2.2, -z], rng, jitter: 0.2 });
        }
        const grp = new THREE.Group();
        const m1 = bag.build(std); if (m1) grp.add(m1);
        const m2 = iceBag.build(iceMat); if (m2) grp.add(m2);
        const m3 = rock.build(std, { cast: false }); if (m3) grp.add(m3);
        const m4 = snow.build(std); if (m4) grp.add(m4);
        return grp;
      },

      corner(seg, rng) {
        const bag = new Bag(), rock = new Bag(), snow = new Bag();
        const h = W / 2;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          bag.add(new THREE.BoxGeometry(W / 4 - 0.1, 0.33, W / 4 - 0.1), rng.pick(STONE), { pos: [-h + W / 8 + i * W / 4, -0.16, -h + W / 8 + j * W / 4], rng, jitter: 0.04, jitterY: 0.3 });
        }
        rock.add(new THREE.BoxGeometry(W, 7, W, 2, 2, 2), ROCK, { pos: [0, -3.85, 0], rng, jitter: 0.6, grad: ['#3c3a46', -7, 0] });
        // Muro de nieve en los lados exteriores (fondo y lado contrario al giro) + mojón con farol
        const side = seg.turn === 'L' ? 1 : -1;
        snow.add(new THREE.BoxGeometry(W + 0.8, 0.8, 0.9, 4, 1, 1), SNOW, { pos: [0, 0.2, -h - 0.2], rng, jitter: 0.35 });
        snow.add(new THREE.BoxGeometry(0.9, 0.8, W, 1, 1, 4), SNOW, { pos: [side * (h + 0.2), 0.2, 0], rng, jitter: 0.35 });
        rock.add(new THREE.DodecahedronGeometry(1.1, 0), ROCK, { pos: [side * (h + 0.6), 0.9, -h - 0.6], scl: [1, 1.5, 1], rng, jitter: 0.4 });
        snow.add(new THREE.DodecahedronGeometry(0.75, 0), SNOW, { pos: [side * (h + 0.6), 2.25, -h - 0.6], scl: [1.1, 0.5, 1.1], rng, jitter: 0.25 });
        // Flecha tallada en la nieve del fondo (orientación del giro)
        const arrow = new Bag();
        const dx = -side;
        arrow.add(new THREE.BoxGeometry(1.6, 0.18, 0.1), '#ffc46b', { pos: [dx * 0.2, 1.05, -h + 0.28], rng, shade: 0 });
        arrow.add(new THREE.ConeGeometry(0.35, 0.6, 3), '#ffc46b', { pos: [dx * 1.15, 1.05, -h + 0.28], rot: [0, 0, dx * -Math.PI / 2], rng, shade: 0 });
        // Ladera en el lado exterior del cruce (antes quedaba un hueco en el suelo)
        const fill = new Bag();
        fill.add(cornerSlope(side, h), SNOW, { rng, shade: 0.05, grad: ['#8b8796', -9, -3] });
        const grp = new THREE.Group();
        [bag.build(std), rock.build(std, { cast: false }), snow.build(std), arrow.build(glowMat, { cast: false }), fill.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        grp.add(lantern(side * (h + 0.55), -h + 0.9));
        return grp;
      },

      scenery(seg, rng) {
        const hi = ctx.quality !== 'low';
        const ter = new Bag(), trees = new Bag(), snowB = new Bag(), rocks = new Bag();
        const grp = new THREE.Group();
        for (const s of [-1, 1]) {
          const inner = seg.inTurn && ((seg.inTurn === 'R' && s === 1) || (seg.inTurn === 'L' && s === -1));
          const u0 = inner ? 26 : 0, u1 = seg.len;
          if (u1 - u0 < 4) continue;
          // Ladera nevada (malla con relieve)
          const cols = 8, rows = Math.max(2, Math.round((u1 - u0) / 5));
          const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const cx = (pos.getX(i) + 0.5), cz = (pos.getY(i) + 0.5);
            const dx = cx * cx * 30;
            const u = u0 + cz * (u1 - u0);
            pos.setXYZ(i, s * (W / 2 + dx - 0.2), terr(dx, u, s), -u);
          }
          if (s < 0) geo.index.array.reverse();
          ter.add(geo, SNOW, { rng, shade: 0.05, grad: ['#8b8796', -9, -3] });
          // Pinos y rocas sobre la ladera
          const n = Math.round((u1 - u0) / (hi ? 5.5 : 9));
          for (let k = 0; k < n; k++) {
            const u = u0 + rng() * (u1 - u0);
            const dx = 2.5 + Math.pow(rng(), 0.8) * 24;
            if (ctx.keepClear(seg, u, dx, s, 2.6)) continue;
            const y = terr(dx, u, s);
            const x = s * (W / 2 + dx);
            if (rng() < 0.72) {
              const hgt = 3 + rng() * 5;
              trees.add(new THREE.CylinderGeometry(0.12, 0.18, hgt * 0.3, 5), DARKWOOD, { pos: [x, y + hgt * 0.15, -u], rng });
              for (let t = 0; t < 3; t++) {
                const r = (1.25 - t * 0.33) * hgt * 0.26, h = hgt * (0.42 - t * 0.06);
                const yy = y + hgt * (0.25 + t * 0.22);
                trees.add(new THREE.ConeGeometry(r, h, 7), t % 2 ? PINE2 : PINE, { pos: [x, yy + h / 2, -u], rot: [0, rng() * 3, 0], rng, jitter: 0.12 });
                snowB.add(new THREE.ConeGeometry(r * 0.75, h * 0.35, 7), SNOW, { pos: [x, yy + h * 0.86, -u], rot: [0, rng() * 3, 0], rng, shade: 0.03 });
              }
            } else {
              const r = 0.6 + rng() * 1.6;
              rocks.add(new THREE.DodecahedronGeometry(r, 0), ROCK, { pos: [x, y + r * 0.4, -u], scl: [1, 0.7 + rng() * 0.5, 1], rot: [rng(), rng() * 3, 0], rng, jitter: r * 0.35 });
              snowB.add(new THREE.DodecahedronGeometry(r * 0.7, 0), SNOW, { pos: [x, y + r * 0.85, -u], scl: [1.1, 0.4, 1.1], rng, jitter: r * 0.2 });
            }
          }
        }
        // Faroles en el borde del camino
        for (let u = 14 + rng() * 10; u < seg.len - 6; u += 26 + rng() * 10) {
          const s = rng() < 0.5 ? -1 : 1;
          grp.add(lantern(s * (W / 2 + 0.35), -u));
        }
        // Abismo bajo la pista (se ve en grietas y agujeros)
        const abyss = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, seg.len), new THREE.MeshBasicMaterial({ color: '#1c2236' }));
        abyss.rotation.x = -Math.PI / 2; abyss.position.set(0, -12, -seg.len / 2);
        grp.add(abyss);
        [ter.build(lam, { cast: false }), trees.build(lam, { cast: hi, receive: false }), snowB.build(lam, { cast: false }), rocks.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        return grp;
      },

      obstacle(o, seg, rng) {
        const w = o.lane === -1 ? W - 0.5 : lw * 0.92;
        const bag = new Bag(), snow = new Bag(), wood = new Bag();
        const grp = new THREE.Group();
        switch (o.kind) {
          case 'block': {
            if (seg.sector.si % 7 >= 2 && rng() < 0.4) {
              const ice = new Bag();
              ice.add(new THREE.CylinderGeometry(0.75, 0.95, 2.9, 6), '#9ee3ff', { pos: [0, 1.45, 0], rng, jitter: 0.15 });
              ice.add(new THREE.ConeGeometry(0.6, 0.9, 6), '#c8f1ff', { pos: [0.2, 3.2, 0], rng, jitter: 0.1 });
              grp.add(ice.build(iceMat));
            } else {
              bag.add(new THREE.DodecahedronGeometry(1, 1), ROCK, { pos: [0, 1.15, 0], scl: [w * 0.5, 1.35, 0.85], rot: [0, rng() * 3, 0], rng, jitter: 0.32, grad: ['#4a4652', 0, 2] });
              snow.add(new THREE.DodecahedronGeometry(0.8, 1), SNOW, { pos: [0, 2.35, 0], scl: [w * 0.45, 0.35, 0.75], rng, jitter: 0.2 });
            }
            break;
          }
          case 'low': {
            wood.add(new THREE.CylinderGeometry(0.34, 0.38, w, 9, 3), WOOD, { pos: [0, 0.4, 0], rot: [0, 0, Math.PI / 2], rng, jitter: 0.06, shade: 0.12 });
            for (const s of [-1, 1]) wood.add(new THREE.CylinderGeometry(0.39, 0.39, 0.06, 9), '#c49a6c', { pos: [s * w / 2, 0.4, 0], rot: [0, 0, Math.PI / 2], rng, shade: 0 });
            snow.add(new THREE.BoxGeometry(w * 0.9, 0.12, 0.36, 4, 1, 1), SNOW, { pos: [0, 0.76, 0], rng, jitter: 0.08 });
            break;
          }
          case 'high': {
            const bw = o.lane === -1 ? W - 0.2 : lw * 1.02;
            wood.add(new THREE.BoxGeometry(bw, 0.42, 0.42), WOOD, { pos: [0, 1.42, 0], rng, shade: 0.1 });
            wood.add(new THREE.BoxGeometry(bw + 0.6, 0.18, 1.1), DARKWOOD, { pos: [0, 1.95, 0], rng });
            snow.add(new THREE.BoxGeometry(bw + 0.5, 0.22, 1.0, 4, 1, 1), SNOW, { pos: [0, 2.12, 0], rng, jitter: 0.08 });
            for (const s of [-1, 1]) wood.add(new THREE.BoxGeometry(0.24, 2.0, 0.24), DARKWOOD, { pos: [s * (bw / 2 - 0.05), 1.0, 0], rng });
            // Banderines colgantes por encima del hueco
            for (let i = 0; i < Math.round(bw / 0.7); i++) {
              const x = -bw / 2 + 0.35 + i * 0.7;
              bag.add(new THREE.BoxGeometry(0.42, 0.24, 0.02), ['#e8584a', '#f2c14e', '#4aa3df', '#5cc28a', '#f4f1e8'][i % 5], { pos: [x, 1.3, 0.24], rng, shade: 0 });
            }
            break;
          }
          case 'mover': {
            const roller = new THREE.Group();
            const sb = new Bag();
            sb.add(new THREE.IcosahedronGeometry(1.0, 2), SNOW, { rng, jitter: 0.18, shade: 0.04 });
            sb.add(new THREE.DodecahedronGeometry(0.35, 0), ROCK, { pos: [0.5, 0.6, 0.5], rng, jitter: 0.1 });
            sb.add(new THREE.DodecahedronGeometry(0.3, 0), ROCK, { pos: [-0.6, -0.3, 0.6], rng, jitter: 0.1 });
            roller.add(sb.build(std));
            roller.position.y = 1.0;
            grp.add(roller); grp.userData.roller = roller;
            break;
          }
          case 'ramp': {
            const d = o.depth, h = o.h;
            const a = Math.atan2(h, d), L = Math.hypot(d, h);
            snow.add(new THREE.BoxGeometry(W - 0.6, 0.3, L, 4, 1, 4), SNOW, { pos: [0, h / 2 - 0.1, 0], rot: [a, 0, 0], rng, jitter: 0.06 });
            snow.add(new THREE.BoxGeometry(W - 0.8, h * 0.9, d * 0.45), '#e4ebf6', { pos: [0, h * 0.45 - 0.05, -d * 0.24], rng });
            for (const s of [-1, 1]) wood.add(new THREE.BoxGeometry(0.15, 0.5, L * 0.9), WOOD, { pos: [s * (W / 2 - 0.4), h / 2 + 0.15, 0], rot: [a, 0, 0], rng });
            break;
          }
        }
        [bag.build(std), snow.build(std), wood.build(std)].forEach((m) => m && grp.add(m));
        return grp;
      },

      backdrop() {
        // Cordillera real: crestas fractales, nieve en cumbres y laderas suaves, roca en paredes
        const N = ctx.makeNoise(42), sm = ctx.smooth;
        const rock = new THREE.Color('#5b5f70'), rock2 = new THREE.Color('#7a7684'), snow = new THREE.Color('#f5f7fc'), snowSh = new THREE.Color('#c9d3e6');
        const ridge = (H, f) => (x, z, t) => {
          const env = sm(0, 0.3, t) * (0.75 + 0.25 * N.fbm(x / 400, z / 400, 2));
          const r = N.ridged(x / f, z / f, 6), d = N.fbm(x / (f * 0.35), z / (f * 0.35), 4);
          return env * (Math.pow(r, 1.25) * H + d * H * 0.22);
        };
        const paint = (H) => (h, ny, x, z, t, c) => {
          const line = H * (0.42 + 0.18 * N.fbm(x / 60, z / 60, 3));
          const s = sm(line - 6, line + 6, h) * sm(0.45, 0.7, ny) + sm(0.82, 0.95, ny) * sm(H * 0.2, H * 0.35, h);
          c.copy(rock).lerp(rock2, N.fbm(x / 25, z / 25, 3));
          c.multiplyScalar(0.75 + 0.5 * ny);
          return c.lerp(ny > 0.7 ? snow : snowSh, Math.min(1, s));
        };
        const farG = ctx.terrainRing({ rIn: 250, rOut: 470, segA: 420, segR: 48, y0: -16, height: ridge(165, 260), color: paint(165) });
        const nearG = ctx.terrainRing({ rIn: 150, rOut: 245, segA: 360, segR: 30, y0: -16, height: ridge(60, 120), color: paint(60) });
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
          this.farMat.color.setScalar(1 - 0.68 * 0.55); this.farMat.emissive.copy(fog).multiplyScalar(0.68 * 0.55);
          this.nearMat.color.setScalar(1 - 0.5 * 0.5); this.nearMat.emissive.copy(fog).multiplyScalar(0.5 * 0.5);
          const blizzard = info.def.weather?.kind === 'blizzard';
          this.farMat.visible = !blizzard;
        }
      },

      chaser() {
        const obj = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: '#f4f7ff', roughness: 1, transparent: true, opacity: 0.95 });
        const balls = [];
        const r = ctx.rngOf(5);
        for (let i = 0; i < 22; i++) {
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
          const b = { m, x: (r() - 0.5) * 13, y: r() * 3.5, z: r() * 4, s: 1.6 + r() * 1.8, ph: r() * 6 };
          m.castShadow = false;
          obj.add(m); balls.push(b);
        }
        obj.visible = false;
        return {
          obj,
          update(dt, t, { pos, yaw, amount, state }) {
            obj.visible = amount > 0.02;
            if (!obj.visible) return;
            obj.position.copy(pos); obj.rotation.y = yaw;
            mat.opacity = Math.min(0.95, amount * 1.3);
            for (const b of balls) {
              const k = 0.75 + Math.sin(t * 3 + b.ph) * 0.15;
              b.m.position.set(b.x, b.y * amount + Math.abs(Math.sin(t * 4 + b.ph)) * 0.8, b.z + Math.sin(t * 2 + b.ph) * 0.6);
              b.m.scale.setScalar(b.s * k * (0.5 + amount * 0.5));
              b.m.rotation.set(t * 2 + b.ph, t * 1.5, 0);
            }
          },
        };
      },

      coinGeometry() { const g = new THREE.OctahedronGeometry(0.3, 0); g.scale(1, 1.45, 1); return g; },
    };

    // Malla de ladera para la esquina exterior: misma caída que las laderas de los tramos
    function cornerSlope(side, h) {
      const N = 18, a0 = -h - 6, a1 = h + 32;
      const geo = new THREE.PlaneGeometry(1, 1, N, N);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const xo = a0 + (pos.getX(i) + 0.5) * (a1 - a0);       // hacia fuera (lado exterior)
        const zf = a0 + (pos.getY(i) + 0.5) * (a1 - a0);       // hacia el fondo
        const x = side * xo, z = -zf;
        const xt = -xo;                                         // hacia el lado del giro
        const dOld = Math.max(Math.abs(x) - h, -z - h, 0);     // distancia al camino que llega
        const dNew = Math.max(Math.abs(z) - h, -xt - h, 0);    // distancia al camino que sale
        const dx = Math.min(dOld, dNew);
        pos.setXYZ(i, x, dx < 0.01 ? -0.6 : terr(dx, 0, side), z);
      }
      geo.computeVertexNormals();
      let ny = 0; const nr = geo.attributes.normal; for (let i = 0; i < nr.count; i++) ny += nr.getY(i);
      if (ny < 0) geo.index.array.reverse();
      return geo;
    }

    function lantern(x, z) {
      const g = new THREE.Group();
      const b = new Bag();
      b.add(new THREE.CylinderGeometry(0.07, 0.09, 1.9, 6), DARKWOOD, { pos: [0, 0.95, 0] });
      b.add(new THREE.BoxGeometry(0.5, 0.08, 0.08), DARKWOOD, { pos: [0.18, 1.85, 0] });
      b.add(new THREE.BoxGeometry(0.32, 0.1, 0.32), '#3a2a1e', { pos: [0.38, 1.64, 0] });
      g.add(b.build(std, { cast: true, receive: false }));
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), glowMat); lamp.position.set(0.38, 1.45, 0); g.add(lamp);
      const halo = new THREE.Mesh(haloGeo, haloMat); halo.userData.sharedGeo = true; halo.position.copy(lamp.position); g.add(halo);
      g.position.set(x, 0, z);
      if (x > 0) g.scale.x = -1;
      return g;
    }

    return B;
  },
};
