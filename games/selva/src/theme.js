// Tema de LUMA · Selva: pasarelas de madera entre árboles gigantes sobre un mar de niebla,
// perseguido por la Bruma. Mecánicas propias: lianas para cruzar abismos y troncos rodantes que se saltan.
import { THREE, Bag } from '@luma/run';

const SECTORS = [
  { name: { es: 'Bosque Dorado', en: 'Golden Wood' }, intro: null, features: ['block', 'low'], dominant: null, key: 2, accent: '#ffd36b',
    sky: { top: '#3f7fb0', mid: '#ffe3a6', bot: '#7d8f55', clouds: 0.5, cloudCol: '#fff6dc' },
    sun: { color: '#ffd994', glow: '#ffc060', dir: [0.5, 0.28, -1], intensity: 2.4, size: 1.3 },
    hemi: { sky: '#fff0c4', ground: '#4d5a2c', intensity: 1.05 }, fog: { color: '#dcd49c', near: 28, far: 150 }, weather: { kind: 'pollen', amount: 0.55, color: '#fff0a0' } },
  { name: { es: 'Raíces Altas', en: 'High Roots' }, intro: 'slide', features: ['block', 'low', 'high'], dominant: 'high', key: 7, accent: '#b6ff7a',
    sky: { top: '#2f6f9a', mid: '#d4ecb4', bot: '#6f8a5a', clouds: 0.6, cloudCol: '#ffffff' },
    sun: { color: '#fff3d0', glow: '#ffe6a8', dir: [-0.4, 0.4, -1], intensity: 2.5, size: 1 },
    hemi: { sky: '#e6f7d0', ground: '#3f5530', intensity: 1.1 }, fog: { color: '#bcd79e', near: 28, far: 150 }, weather: { kind: 'pollen', amount: 0.4, color: '#f4ffc0' } },
  { name: { es: 'Lianas', en: 'Vines' }, intro: 'vine', features: ['block', 'low', 'high', 'vine'], dominant: 'vine', key: 9, accent: '#7fffd0',
    sky: { top: '#2a6a7a', mid: '#bfe3cf', bot: '#5d8a72', clouds: 0.7, cloudCol: '#f0fff6' },
    sun: { color: '#eafff0', glow: '#c8ffe0', dir: [0.3, 0.45, -1], intensity: 2.2, size: 0.9 },
    hemi: { sky: '#d6f5e6', ground: '#2f5040', intensity: 1.15 }, fog: { color: '#a6cdb6', near: 24, far: 135 }, weather: { kind: 'pollen', amount: 0.5, color: '#d8fff0' } },
  { name: { es: 'Troncos Rodantes', en: 'Rolling Logs' }, intro: 'logs', features: ['block', 'low', 'high', 'vine', 'mover'], dominant: 'mover', key: 4, accent: '#ffb35c',
    sky: { top: '#3d6aa0', mid: '#ffcf96', bot: '#8a7048', clouds: 0.5, cloudCol: '#ffe9cc' },
    sun: { color: '#ffc886', glow: '#ff9f4a', dir: [-0.6, 0.2, -1], intensity: 2.4, size: 1.4 },
    hemi: { sky: '#ffe4bf', ground: '#5a4528', intensity: 1.0 }, fog: { color: '#e3b97e', near: 30, far: 150 }, weather: { kind: 'pollen', amount: 0.35, color: '#ffd69a' } },
  { name: { es: 'Pasarelas Rotas', en: 'Broken Bridges' }, intro: 'hole', features: ['block', 'low', 'high', 'mover', 'hole', 'vine'], dominant: 'hole', key: 0, accent: '#cfe6ff',
    sky: { top: '#5c7486', mid: '#c9d2cf', bot: '#7d8a82', clouds: 0.9, cloudCol: '#eef2f0' },
    sun: { color: '#f2f4ee', glow: '#ffffff', dir: [0.2, 0.55, -1], intensity: 1.6, size: 0.6 },
    hemi: { sky: '#e3ebe6', ground: '#46524a', intensity: 1.2 }, fog: { color: '#b7c2bd', near: 18, far: 110 }, weather: { kind: 'dust', amount: 0.5, color: '#ffffff' } },
  { name: { es: 'Noche de Luciérnagas', en: 'Firefly Night' }, intro: 'night', features: ['block', 'low', 'high', 'mixed', 'mover', 'hole', 'vine'], dominant: 'mixed', key: 5, accent: '#d7ff7a',
    sky: { top: '#070b24', mid: '#24375a', bot: '#14202c', clouds: 0.35, cloudCol: '#5a6a8a' },
    sun: { color: '#a8bcff', glow: '#cfdcff', dir: [0.4, 0.5, -1], intensity: 1.2, size: 0.7 },
    hemi: { sky: '#7088c8', ground: '#1c2a22', intensity: 1.0 }, fog: { color: '#1d2c3a', near: 16, far: 100 }, weather: { kind: 'fireflies', amount: 1, color: '#d7ff7a' } },
  { name: { es: 'Corazón del Bosque', en: 'Heart of the Forest' }, intro: 'mix', features: ['block', 'low', 'high', 'mixed', 'mover', 'hole', 'vine'], dominant: null, key: 2, accent: '#ff9ad5',
    sky: { top: '#2d2a66', mid: '#f1a8c8', bot: '#6a5a7a', clouds: 0.55, cloudCol: '#ffd6ea' },
    sun: { color: '#ffc6a8', glow: '#ff8fb0', dir: [0.7, 0.12, -1], intensity: 2.0, size: 1.6 },
    hemi: { sky: '#ffd0e4', ground: '#3d3350', intensity: 0.95 }, fog: { color: '#cfa2c4', near: 26, far: 140 }, weather: { kind: 'fireflies', amount: 0.5, color: '#ffd6f0' } },
];

export const THEME = {
  id: 'selva', laneW: 2.2, edge: 0.7, sectorLen: 600, speed0: 14, speedK: 1.35, speedMax: 29, speedCap: 34, moverSpeed: 6.5, moverH: 0.95, floorColor: '#22342a', floorY: -26,
  coinColor: '#9dffcf', coinEmissive: '#2fe0a0', coinSpark: '#c8ffe8', dustColor: '#d9c9a0', debrisColor: '#8a6a44', exposure: 1.0, vineColor: '#4f6b2a',
  powers: ['magnet', 'shield', 'x2', 'boost'],
  sectors: SECTORS,

  makeBuilders(ctx) {
    const { mats, laneW: lw, W } = ctx;
    const edge = (W - lw * 3) / 2;
    const PLANK = ['#9a6b42', '#a8774b', '#8d603a', '#b07f52', '#946a44'];
    const BARK = '#5b4330', MOSS = '#5f8a3a', LEAF = ['#3f7a35', '#4e8a3c', '#356b30', '#5c9a45'], ROPE = '#c9b07a';
    const std = mats.std, lam = mats.lam;
    const glowMat = new THREE.MeshBasicMaterial({ color: '#d7ff9a', toneMapped: false });
    const haloMat = new THREE.MeshBasicMaterial({ color: '#c6ff7a', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const haloGeo = new THREE.SphereGeometry(0.5, 10, 8);
    const shroomMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

    const spans = (a, b, voids) => {
      const vs = voids.filter((v) => v.u1 > a && v.u0 < b).sort((x, y) => x.u0 - y.u0);
      const out = []; let s = a;
      for (const v of vs) { if (v.u0 > s) out.push([s, v.u0]); s = Math.max(s, v.u1); }
      if (s < b) out.push([s, b]);
      return out;
    };

    function planks(bag, x, w, a, b, rng) {
      const step = 0.95;
      for (let u = a; u < b - 0.1; u += step) {
        const L = Math.min(step, b - u);
        bag.add(new THREE.BoxGeometry(w - 0.06, 0.18, L - 0.08), rng.pick(PLANK), { pos: [x, -0.09 - rng() * 0.03, -(u + L / 2)], rot: [0, (rng() - 0.5) * 0.03, 0], rng, shade: 0.08 });
      }
    }

    function lantern(x, z) {
      const g = new THREE.Group();
      const b = new Bag();
      b.add(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), BARK, { pos: [0, 0.95, 0] });
      b.add(new THREE.BoxGeometry(0.5, 0.06, 0.06), BARK, { pos: [0.18, 1.85, 0] });
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 4), ROPE, { pos: [0.38, 1.72, 0] });
      g.add(b.build(std, { cast: true, receive: false }));
      const jar = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowMat); jar.position.set(0.38, 1.5, 0); g.add(jar);
      const halo = new THREE.Mesh(haloGeo, haloMat); halo.userData.sharedGeo = true; halo.position.copy(jar.position); g.add(halo);
      g.position.set(x, 0, z);
      if (x > 0) g.scale.x = -1;
      return g;
    }

    // Copa natural: racimo de masas de hojas de distinto tamaño y tono (silueta irregular, no una bola)
function crown(leaves, x, y, z, R, n, rng) {
  const base = rng.pick(LEAF);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.8, d = i === 0 ? 0 : R * (0.45 + rng() * 0.35);
    const rr = R * (i === 0 ? 0.75 : 0.45 + rng() * 0.25);
    leaves.add(new THREE.IcosahedronGeometry(rr, 1), i === 0 ? base : rng.pick(LEAF), { pos: [x + Math.cos(a) * d, y + (i === 0 ? R * 0.15 : (rng() - 0.6) * R * 0.4), z + Math.sin(a) * d], scl: [1.25, 0.7, 1.25], rng, jitter: rr * 0.3, shade: 0.15 });
  }
}
function trunk(bag, leaves, glows, x, z, r, rng, { top = 38, bottom = -70 } = {}) {
      const h = top - bottom;
      bag.add(new THREE.CylinderGeometry(r * 0.85, r * 1.15, h, 9, 8), BARK, { pos: [x, bottom + h / 2, z], rng, jitter: r * 0.25, shade: 0.12, grad: ['#3a2a1e', bottom, bottom + h * 0.5] });
      // Raíces/contrafuertes y musgo
      for (let i = 0; i < 3; i++) {
        const a = rng() * Math.PI * 2;
        bag.add(new THREE.CylinderGeometry(0.25 * r, 0.5 * r, r * 2.2, 5), MOSS, { pos: [x + Math.cos(a) * r * 0.9, -6 - rng() * 8, z + Math.sin(a) * r * 0.9], rot: [Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], rng, jitter: 0.3 });
      }
      // Ramas y copa
      const nb = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < nb; i++) {
        const a = rng() * Math.PI * 2, y = 10 + rng() * 22, L = r * 2.5 + rng() * 8;
        const ex = x + Math.cos(a) * (r + L * 0.5), ez = z + Math.sin(a) * (r + L * 0.5);
        bag.add(new THREE.CylinderGeometry(0.25 * r, 0.4 * r, L, 6), BARK, { pos: [ex, y, ez], rot: [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], rng, jitter: 0.25 });
        const lr = 3 + rng() * 4;
        crown(leaves, x + Math.cos(a) * (r + L), y + 2 + rng() * 3, z + Math.sin(a) * (r + L), lr, 3, rng);
      }
      crown(leaves, x, top - 2, z, r * 2.8, 5, rng);
      // Setas luminosas
      if (glows) for (let i = 0; i < 3; i++) {
        const a = rng() * Math.PI * 2, y = -2 + rng() * 10;
        glows.add(new THREE.SphereGeometry(0.35 + rng() * 0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), rng.pick(['#7affd6', '#d8ff7a', '#ff9ad5']), { pos: [x + Math.cos(a) * r * 1.02, y, z + Math.sin(a) * r * 1.02], scl: [1, 0.5, 1], rng, shade: 0 });
      }
    }

    const B = {
      ground(seg, rng) {
        const bag = new Bag(), logs = new Bag(), rope = new Bag();
        const holesBy = (l) => seg.holes.filter((h) => h.lane === l);
        for (let l = 0; l < 3; l++) for (const [a, b] of spans(0, seg.len, seg.gaps.concat(holesBy(l)))) planks(bag, (l - 1) * lw, lw, a, b, rng);
        const solid = spans(0, seg.len, seg.gaps);
        for (const s of [-1, 1]) {
          const x = s * (W / 2 - edge / 2);
          for (const [a, b] of solid) {
            planks(bag, x, edge, a, b, rng);
            // Vigas longitudinales bajo los bordes
            logs.add(new THREE.CylinderGeometry(0.28, 0.3, b - a, 7, 1), BARK, { pos: [s * (W / 2 - 0.2), -0.45, -(a + (b - a) / 2)], rot: [Math.PI / 2, 0, 0], rng, shade: 0.08 });
            // Barandilla: postes + cuerda
            for (let u = a + 0.5; u < b - 0.3; u += 3.2) logs.add(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 5), BARK, { pos: [s * (W / 2 - 0.12), 0.5, -u], rng });
            rope.add(new THREE.CylinderGeometry(0.035, 0.035, b - a, 4), ROPE, { pos: [s * (W / 2 - 0.12), 1.0, -(a + (b - a) / 2)], rot: [Math.PI / 2, 0, 0], rng, shade: 0 });
          }
        }
        // Travesaños de soporte bajo la pasarela
        for (const [a, b] of solid) for (let u = a + 2; u < b - 1; u += 7) logs.add(new THREE.CylinderGeometry(0.22, 0.24, W + 0.6, 6), BARK, { pos: [0, -0.4, -u], rot: [0, 0, Math.PI / 2], rng });
        for (const g of seg.gaps) for (const z of [g.u0, g.u1]) logs.add(new THREE.CylinderGeometry(0.3, 0.32, W + 0.8, 7), BARK, { pos: [0, -0.3, -z], rot: [0, 0, Math.PI / 2], rng });
        const grp = new THREE.Group();
        [bag.build(std), logs.build(std, { cast: false }), rope.build(std, { cast: false })].forEach((m) => m && grp.add(m));
        return grp;
      },

      corner(seg, rng) {
        // Plataforma redonda alrededor de un tronco gigante (en el lado exterior del giro)
        const bag = new Bag(), logs = new Bag(), leaves = new Bag(), glows = new Bag();
        const h = W / 2;
        for (let i = 0; i < 9; i++) {
          const z = -h + 0.48 + i * (W / 9);
          bag.add(new THREE.BoxGeometry(W, 0.2, W / 9 - 0.06), rng.pick(PLANK), { pos: [0, -0.1, z], rng, shade: 0.08 });
        }
        logs.add(new THREE.CylinderGeometry(0.3, 0.3, W, 7), BARK, { pos: [0, -0.4, 0], rot: [0, 0, Math.PI / 2], rng });
        logs.add(new THREE.CylinderGeometry(0.3, 0.3, W, 7), BARK, { pos: [0, -0.4, 0], rot: [Math.PI / 2, 0, 0], rng });
        const side = seg.turn === 'L' ? 1 : -1;
        trunk(logs, leaves, glows, side * (h + 3.2), -h - 3.2, 3.2, rng);
        // Barandilla exterior
        for (let i = 0; i < 5; i++) {
          logs.add(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 5), BARK, { pos: [-h + i * (W / 4), 0.5, -h + 0.12], rng });
          logs.add(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 5), BARK, { pos: [side * (h - 0.12), 0.5, -h + i * (W / 4)], rng });
        }
        logs.add(new THREE.CylinderGeometry(0.035, 0.035, W, 4), ROPE, { pos: [0, 1.0, -h + 0.12], rot: [0, 0, Math.PI / 2], rng, shade: 0 });
        logs.add(new THREE.CylinderGeometry(0.035, 0.035, W, 4), ROPE, { pos: [side * (h - 0.12), 1.0, 0], rot: [Math.PI / 2, 0, 0], rng, shade: 0 });
        // Flecha de luciérnagas hacia el giro
        const arrow = new Bag(), dx = -side;
        arrow.add(new THREE.BoxGeometry(1.5, 0.16, 0.08), '#d7ff7a', { pos: [dx * 0.2, 1.4, -h + 0.05], rng, shade: 0 });
        arrow.add(new THREE.ConeGeometry(0.32, 0.55, 3), '#d7ff7a', { pos: [dx * 1.1, 1.4, -h + 0.05], rot: [0, 0, dx * -Math.PI / 2], rng, shade: 0 });
        const grp = new THREE.Group();
        [bag.build(std), logs.build(std, { cast: false }), leaves.build(lam, { cast: false, receive: false }), glows.build(shroomMat, { cast: false }), arrow.build(glowMat, { cast: false })].forEach((m) => m && grp.add(m));
        grp.add(lantern(side * (h - 0.4), -h + 0.6));
        return grp;
      },

      scenery(seg, rng) {
        const hi = ctx.quality !== 'low';
        const bark = new Bag(), leaves = new Bag(), glows = new Bag(), vines = new Bag();
        const grp = new THREE.Group();
        for (const s of [-1, 1]) {
          const inner = seg.inTurn && ((seg.inTurn === 'R' && s === 1) || (seg.inTurn === 'L' && s === -1));
          const u0 = inner ? 24 : 4;
          for (let u = u0 + rng() * 10; u < seg.len - 4; u += (hi ? 15 : 24) + rng() * 14) {
            const r = 1.6 + rng() * 2.6;
            const dx = W / 2 + r + 2.5 + rng() * 16;
            if (ctx.keepClear(seg, u, dx - W / 2, s, r)) continue;
            trunk(bark, leaves, hi ? glows : null, s * dx, -u, r, rng);
          }
          // Lianas colgando cerca del camino
          for (let u = u0 + rng() * 8; u < seg.len - 4; u += 9 + rng() * 12) {
            const x = s * (W / 2 + 0.8 + rng() * 2.5), L = 4 + rng() * 6;
            if (ctx.keepClear(seg, u, Math.abs(x) - W / 2, s, 0.4)) continue;
            vines.add(new THREE.CylinderGeometry(0.04, 0.05, L, 4), '#4f6b2a', { pos: [x, 9 - L / 2, -u], rot: [rng() * 0.1, 0, rng() * 0.1], rng });
            // hojas alargadas a lo largo de la liana (sin bolas en la punta)
            for (let h = 1.2; h < L - 0.3; h += 0.9 + rng() * 0.7) {
              const side = rng() < 0.5 ? -1 : 1, a = rng() * Math.PI * 2;
              vines.add(new THREE.IcosahedronGeometry(1, 0), LEAF[(h * 7 | 0) % LEAF.length], { pos: [x + Math.cos(a) * 0.14, 9 - h, -u + Math.sin(a) * 0.14], scl: [0.13, 0.28, 0.025], rot: [side * 0.5, a, side * 0.7], rng, flat: true });
            }
          }
        }
        for (let u = 12 + rng() * 10; u < seg.len - 6; u += 24 + rng() * 10) grp.add(lantern((rng() < 0.5 ? -1 : 1) * (W / 2 - 0.15), -u));
        // Mar de niebla bajo la pasarela
        const mist = new THREE.Mesh(new THREE.PlaneGeometry(90, seg.len + 20), new THREE.MeshBasicMaterial({ color: '#1e2b22' }));
        mist.rotation.x = -Math.PI / 2; mist.position.set(0, -26, -seg.len / 2);
        grp.add(mist);
        [bark.build(std, { cast: false }), leaves.build(lam, { cast: hi, receive: false }), glows.build(shroomMat, { cast: false }), vines.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        return grp;
      },

      obstacle(o, seg, rng) {
        const w = o.lane === -1 ? W - 0.5 : lw * 0.92;
        const bag = new Bag(), leaves = new Bag();
        const grp = new THREE.Group();
        switch (o.kind) {
          case 'block': {
            if (rng() < 0.55) {
              bag.add(new THREE.CylinderGeometry(0.8, 0.95, 2.5, 9, 3), BARK, { pos: [0, 1.25, 0], rng, jitter: 0.12, grad: ['#3a2a1e', 0, 2.2] });
              bag.add(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 9), '#c49a6c', { pos: [0, 2.52, 0], rng, shade: 0 });
              for (let i = 0; i < 3; i++) { const a = i * 2.1 + rng(); bag.add(new THREE.CylinderGeometry(0.12, 0.3, 1.1, 5), BARK, { pos: [Math.cos(a) * 0.85, 0.3, Math.sin(a) * 0.85], rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], rng }); }
              leaves.add(new THREE.IcosahedronGeometry(0.5, 0), MOSS, { pos: [0.3, 2.6, 0.2], scl: [1.2, 0.5, 1], rng, jitter: 0.15 });
            } else {
              bag.add(new THREE.DodecahedronGeometry(1, 1), '#7c7466', { pos: [0, 1.15, 0], scl: [w * 0.5, 1.3, 0.85], rng, jitter: 0.3, grad: ['#4a463c', 0, 2] });
              leaves.add(new THREE.DodecahedronGeometry(0.85, 1), MOSS, { pos: [0, 2.2, 0], scl: [w * 0.45, 0.35, 0.75], rng, jitter: 0.2 });
            }
            break;
          }
          case 'low': {
            bag.add(new THREE.CylinderGeometry(0.34, 0.38, w, 9, 3), BARK, { pos: [0, 0.4, 0], rot: [0, 0, Math.PI / 2], rng, jitter: 0.08, shade: 0.12 });
            leaves.add(new THREE.BoxGeometry(w * 0.8, 0.12, 0.4, 4, 1, 1), MOSS, { pos: [0, 0.74, 0], rng, jitter: 0.1 });
            for (let i = 0; i < 3; i++) leaves.add(new THREE.IcosahedronGeometry(0.2, 0), rng.pick(['#ff9ad5', '#ffe36b', '#ffffff']), { pos: [(rng() - 0.5) * w * 0.8, 0.8, 0.1], rng });
            break;
          }
          case 'high': {
            const bw = o.lane === -1 ? W + 0.6 : lw * 1.1;
            bag.add(new THREE.CylinderGeometry(0.3, 0.38, bw, 8, 3), BARK, { pos: [0, 1.5, 0], rot: [0, 0, Math.PI / 2 + (rng() - 0.5) * 0.06], rng, jitter: 0.06 });
            for (let i = 0; i < Math.max(2, Math.round(bw / 1.4)); i++) leaves.add(new THREE.IcosahedronGeometry(0.55 + rng() * 0.3, 1), rng.pick(LEAF), { pos: [-bw / 2 + 0.5 + i * 1.4 + rng() * 0.4, 1.95 + rng() * 0.3, (rng() - 0.5) * 0.4], scl: [1.2, 0.7, 1], rng, jitter: 0.2 });
            for (let i = 0; i < Math.round(bw / 0.9); i++) leaves.add(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 3), '#4f6b2a', { pos: [-bw / 2 + 0.4 + i * 0.9, 1.25, 0], rng });
            break;
          }
          case 'mover': {
            const roller = new THREE.Group();
            const lb = new Bag();
            lb.add(new THREE.CylinderGeometry(0.47, 0.47, lw * 0.9, 10, 2), BARK, { rot: [0, 0, Math.PI / 2], rng, jitter: 0.05, shade: 0.12 });
            for (const s of [-1, 1]) lb.add(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 10), '#c49a6c', { pos: [s * lw * 0.45, 0, 0], rot: [0, 0, Math.PI / 2], rng, shade: 0 });
            lb.add(new THREE.BoxGeometry(0.2, 0.1, 0.96), '#3a2a1e', { pos: [0.3, 0, 0], rng });
            roller.add(lb.build(std));
            roller.position.y = 0.47;
            grp.add(roller); grp.userData.roller = roller;
            break;
          }
        }
        [bag.build(std), leaves.build(lam, { cast: true })].forEach((m) => m && grp.add(m));
        return grp;
      },

      // Liana: rama gruesa por encima del abismo con lianas colgando en cada carril
      vine(g, seg, rng) {
        const bag = new Bag(), v = new Bag(), leaves = new Bag();
        const L = g.u1 - g.u0, mid = -L / 2;
        bag.add(new THREE.CylinderGeometry(0.45, 0.55, W + 10, 8, 3), BARK, { pos: [0, 8, mid], rot: [0, 0, Math.PI / 2], rng, jitter: 0.15 });
        for (let l = 0; l < 3; l++) {
          const x = (l - 1) * lw;
          v.add(new THREE.CylinderGeometry(0.05, 0.06, 5.6, 5), '#5a7a2a', { pos: [x, 5.2, mid], rng });
          v.add(new THREE.CylinderGeometry(0.085, 0.07, 0.28, 6), '#4a6624', { pos: [x, 2.5, mid], rng });
        }
        for (let i = 0; i < 5; i++) leaves.add(new THREE.IcosahedronGeometry(1 + rng(), 1), rng.pick(LEAF), { pos: [(rng() - 0.5) * (W + 6), 8.8, mid + (rng() - 0.5) * 1.5], scl: [1.3, 0.6, 1], rng, jitter: 0.4 });
        const grp = new THREE.Group();
        [bag.build(std, { cast: false }), v.build(std, { cast: false }), leaves.build(lam, { cast: false })].forEach((m) => m && grp.add(m));
        return grp;
      },

      backdrop() {
        // Selva lejana: colinas cubiertas de copas (bultos de árboles), claros y nieblas en los valles
        const N = ctx.makeNoise(77), sm = ctx.smooth;
        const g1 = new THREE.Color('#3f6a3a'), g2 = new THREE.Color('#7fa55a'), g3 = new THREE.Color('#2b4a2c'), tr = new THREE.Color('#c4b89c');
        const hills = (H, f, crown) => (x, z, t) => {
          const env = sm(0, 0.25, t);
          const base = N.fbm(x / f, z / f, 4) * H;
          const c = Math.pow(1 - Math.abs(N.n2(x / crown, z / crown) * 2 - 1), 2) * crown * 0.55 + N.n2(x / (crown * 0.45), z / (crown * 0.45)) * crown * 0.25;
          return env * (base + c);
        };
        const paint = (H) => (h, ny, x, z, t, c) => {
          const v = N.fbm(x / 30, z / 30, 3);
          c.copy(g1).lerp(g2, sm(0.45, 0.75, v)).lerp(g3, sm(0.6, 0.3, ny) * 0.8);
          if (N.fbm(x / 90 + 3, z / 90, 2) > 0.66) c.lerp(tr, 0.35); // árboles en flor / claros
          return c.multiplyScalar(0.7 + 0.4 * Math.min(1, h / H));
        };
        const farG = ctx.terrainRing({ rIn: 230, rOut: 460, segA: 360, segR: 40, y0: -27, height: hills(150, 160, 14), color: paint(150) });
        const nearG = ctx.terrainRing({ rIn: 140, rOut: 225, segA: 320, segR: 26, y0: -27, height: hills(30, 60, 9), color: paint(40) });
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
          this.farMat.color.setScalar(1 - 0.72 * 0.8); this.farMat.emissive.copy(fog).multiplyScalar(0.72 * 0.8);
          this.nearMat.color.setScalar(1 - 0.55 * 0.8); this.nearMat.emissive.copy(fog).multiplyScalar(0.55 * 0.8);
        }
      },

      chaser() {
        const obj = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: '#2a1f3a', roughness: 1, transparent: true, opacity: 0.85, emissive: '#1a0f2a', emissiveIntensity: 0.6 });
        const eyeMat = new THREE.MeshBasicMaterial({ color: '#c47aff', toneMapped: false });
        const balls = [];
        const r = ctx.rngOf(9);
        for (let i = 0; i < 20; i++) {
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
          obj.add(m); balls.push({ m, x: (r() - 0.5) * 12, y: r() * 4, z: r() * 4, s: 1.6 + r() * 1.8, ph: r() * 6 });
        }
        const eyes = [];
        for (let i = 0; i < 14; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), eyeMat); obj.add(e); eyes.push({ e, x: (r() - 0.5) * 10, y: 0.5 + r() * 4, ph: r() * 6 }); }
        obj.visible = false;
        return {
          obj,
          update(dt, t, { pos, yaw, amount }) {
            obj.visible = amount > 0.02;
            if (!obj.visible) return;
            obj.position.copy(pos); obj.rotation.y = yaw;
            mat.opacity = Math.min(0.88, amount * 1.2);
            for (const b of balls) {
              b.m.position.set(b.x + Math.sin(t * 1.3 + b.ph) * 0.6, b.y * amount + Math.sin(t * 2 + b.ph) * 0.6, b.z + Math.cos(t * 1.7 + b.ph) * 0.8);
              b.m.scale.setScalar(b.s * (0.8 + Math.sin(t * 2.5 + b.ph) * 0.12) * (0.5 + amount * 0.5));
            }
            for (const e of eyes) { e.e.position.set(e.x, e.y * amount, -0.5); e.e.visible = Math.sin(t * 1.5 + e.ph) > -0.6; }
          },
        };
      },

      coinGeometry() { const g = new THREE.OctahedronGeometry(0.3, 0); g.scale(1, 1.45, 1); return g; },
    };
    return B;
  },
};
