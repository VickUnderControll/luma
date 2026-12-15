// Personaje procedural: explorador/a con bufanda de luz (seña de identidad LUMA).
// Mira hacia -Z. Animaciones: carrera, salto (encogido), deslizamiento, tropiezo, caída y columpio.
import * as THREE from 'three';
import { HeroModel } from './model.js';

const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

export class Hero {
  constructor() {
    this.root = new THREE.Group();
    this.m = {
      cloth: new THREE.MeshStandardMaterial({ color: '#3b6e8f', roughness: 0.78 }),
      cloth2: new THREE.MeshStandardMaterial({ color: '#2a3442', roughness: 0.9 }),
      skin: new THREE.MeshStandardMaterial({ color: '#e0b394', roughness: 0.62 }),
      hair: new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.55 }),
      boot: new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: 0.6 }),
      sole: new THREE.MeshStandardMaterial({ color: '#221a15', roughness: 0.9 }),
      pack: new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.72 }),
      leather: new THREE.MeshStandardMaterial({ color: '#3b2a1f', roughness: 0.55 }),
      metal: new THREE.MeshStandardMaterial({ color: '#d8bf7a', roughness: 0.3, metalness: 0.8 }),
      eyeW: new THREE.MeshStandardMaterial({ color: '#f6f1ea', roughness: 0.3 }),
      eye: new THREE.MeshStandardMaterial({ color: '#2a1b12', roughness: 0.2 }),
      lips: new THREE.MeshStandardMaterial({ color: '#b86f62', roughness: 0.6 }),
      scarf: new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff8a1f', emissiveIntensity: 1.2, roughness: 0.6 }),
    };
    const M = this.m;
    const mesh = (g, m, parent, x = 0, y = 0, z = 0, shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; parent.add(o); return o; };
    const pivot = (parent, x = 0, y = 0, z = 0) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
    const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

    // tilt: pivote propio para la caída al morir (la raíz la controla SOLO el motor: posición y orientación)
    this.tilt = pivot(this.root);
    this.body = pivot(this.tilt, 0, 0.92, 0);
    // Cadera + cinturón con hebilla
    mesh(sph(1, 16, 10), M.cloth2, this.body, 0, 0.0, 0).scale.set(0.165, 0.11, 0.115);
    const belt = mesh(new THREE.CylinderGeometry(0.168, 0.17, 0.05, 18, 1, true), M.leather, this.body, 0, 0.06, 0, false);
    belt.scale.z = 0.7;
    mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), M.metal, this.body, 0, 0.06, -0.122, false);
    // Piernas: muslo, rodillera, espinilla y bota con suela y caña
    this.legs = [-1, 1].map((s) => {
      const hip = pivot(this.body, s * 0.092, -0.03, 0);
      mesh(cap(0.083, 0.26), M.cloth2, hip, 0, -0.2, 0);
      const knee = pivot(hip, 0, -0.42, 0);
      mesh(sph(0.066, 10, 8), M.cloth2, knee, 0, 0.0, -0.03, false).scale.set(1, 0.85, 0.7);
      mesh(cap(0.068, 0.25), M.cloth2, knee, 0, -0.19, 0);
      mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.13, 12), M.boot, knee, 0, -0.35, -0.005);
      const foot = mesh(cap(0.062, 0.13), M.boot, knee, 0, -0.42, -0.05);
      foot.rotation.x = Math.PI / 2; foot.scale.set(1.05, 1, 0.85);
      mesh(new THREE.BoxGeometry(0.12, 0.035, 0.27), M.sole, knee, 0, -0.475, -0.05, false);
      mesh(new THREE.BoxGeometry(0.1, 0.012, 0.05), M.scarf, knee, 0, -0.38, -0.11, false);
      return { hip, knee };
    });
    // Tronco: chaqueta con forma (torno), cremallera, bajo y bolsillos
    this.spine = pivot(this.body, 0, 0.07, 0);
    const prof = [[0.135, 0], [0.165, 0.05], [0.175, 0.16], [0.19, 0.3], [0.2, 0.38], [0.165, 0.45], [0.09, 0.5], [0.06, 0.52]].map(([r, y]) => new THREE.Vector2(r, y));
    const torso = mesh(new THREE.LatheGeometry(prof, 18), M.cloth, this.spine, 0, -0.02, 0);
    torso.scale.set(1, 1, 0.74);
    mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.06, 18), M.cloth2, this.spine, 0, 0.0, 0, false).scale.z = 0.76;
    mesh(new THREE.BoxGeometry(0.014, 0.3, 0.008), M.metal, this.spine, 0, 0.2, -0.13, false).rotation.x = -0.07;
    // Mochila: cuerpo redondeado, tapa, saco de dormir enrollado y cantimplora
    const pk = mesh(cap(0.14, 0.14), M.pack, this.spine, 0, 0.27, 0.175); pk.scale.set(1.05, 1, 0.6);
    mesh(new THREE.BoxGeometry(0.27, 0.09, 0.16), M.leather, this.spine, 0, 0.39, 0.19, false).rotation.x = 0.15;
    const roll = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 12), M.cloth2, this.spine, 0, 0.47, 0.17); roll.rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.018, 12), M.leather, this.spine, sx * 0.1, 0.47, 0.17, false).rotation.z = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), M.metal, this.spine, 0.17, 0.2, 0.17);
    // Cabeza
    this.neck = pivot(this.spine, 0, 0.53, 0);
    mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), M.skin, this.neck, 0, 0.02, 0, false);
    const head = mesh(sph(0.125, 24, 18), M.skin, this.neck, 0, 0.13, 0); head.scale.set(0.95, 1.04, 1);
    for (const sx of [-1, 1]) {
      mesh(sph(0.028, 8, 6), M.skin, this.neck, sx * 0.118, 0.125, 0.005, false).scale.set(0.5, 1, 0.8);
      const ew = mesh(sph(0.022, 10, 8), M.eyeW, this.neck, sx * 0.044, 0.142, -0.108, false); ew.scale.set(1, 0.85, 0.6);
      mesh(sph(0.0125, 8, 6), M.eye, this.neck, sx * 0.044, 0.142, -0.121, false);
      const brow = mesh(new THREE.BoxGeometry(0.052, 0.013, 0.014), M.hair, this.neck, sx * 0.046, 0.18, -0.114, false);
      brow.rotation.z = sx * -0.16;
    }
    mesh(new THREE.ConeGeometry(0.019, 0.05, 8), M.skin, this.neck, 0, 0.115, -0.13, false).rotation.x = -Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.045, 0.011, 0.012), M.lips, this.neck, 0, 0.075, -0.117, false);
    // Pelo: casquete, flequillo y coleta que se balancea
    const hair = mesh(new THREE.SphereGeometry(0.134, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), M.hair, this.neck, 0, 0.143, 0.012);
    hair.rotation.x = -0.28;
    const bang = mesh(sph(0.07, 12, 8), M.hair, this.neck, 0.03, 0.215, -0.085, false); bang.scale.set(1.4, 0.45, 0.8); bang.rotation.z = 0.3;
    this.tail = pivot(this.neck, 0, 0.19, 0.11);
    let tp = this.tail;
    for (let i = 0; i < 3; i++) {
      const r = 0.045 - i * 0.01;
      mesh(sph(r, 10, 8), M.hair, tp, 0, -0.03, 0.03).scale.set(1, 1.5, 1);
      tp = pivot(tp, 0, -0.06, 0.04);
      this['tail' + i] = tp;
    }
    // Brazos: manga, puño, guante con pulgar
    this.arms = [-1, 1].map((s) => {
      const sh = pivot(this.spine, s * 0.228, 0.43, 0);
      mesh(sph(0.075, 12, 10), M.cloth, sh, 0, 0.0, 0);
      mesh(cap(0.06, 0.2), M.cloth, sh, 0, -0.14, 0);
      const el = pivot(sh, 0, -0.3, 0);
      mesh(cap(0.052, 0.17), M.cloth, el, 0, -0.12, 0);
      mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 12), M.cloth2, el, 0, -0.22, 0, false);
      const hand = mesh(sph(0.052, 12, 10), M.leather, el, 0, -0.285, 0); hand.scale.set(0.9, 1.1, 0.8);
      mesh(cap(0.018, 0.035), M.leather, el, s * -0.035, -0.27, -0.03, false).rotation.z = s * 0.6;
      return { sh, el, s };
    });
    // Bufanda de luz (cadena de tramos que ondean)
    this.scarf = [];
    const sg = new THREE.BoxGeometry(0.11, 0.025, 0.13);
    mesh(new THREE.TorusGeometry(0.095, 0.042, 8, 18), M.scarf, this.neck, 0, -0.01, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const o = new THREE.Mesh(sg, M.scarf); o.castShadow = true;
      this.spine.add(o); this.scarf.push(o);
    }
    this.light = new THREE.PointLight('#ffb347', 1.4, 5, 2);
    this.light.position.set(0, 0.5, 0.2);
    this.spine.add(this.light);

    this.phase = 0; this.t = 0;
    this.pose = { slide: 0, air: 0, stumble: 0, dead: 0, swing: 0, takeoff: 0, land: 0 };
  }

  // Carga el personaje realista; la figura procedural se queda solo mientras carga (o si falla)
  useModel(url, opts) {
    this.model = new HeroModel(this.tilt, url, opts);
    // sin fotograma del muñeco provisional: solo reaparece si el modelo no se puede cargar
    this.body.visible = false;
    this.model.onError = () => { this.body.visible = true; };
    this.model.onReady = () => {
      this.body.visible = false;
      const g = this.mScarf = new THREE.Group();
      this.tilt.add(g);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.028, 8, 20), this.m.scarf);
      collar.rotation.x = Math.PI / 2; collar.visible = false; g.add(collar); // solo la cinta: el aro se veía como una mancha
      // cola de la bufanda: cinta continua que ondea (vértices actualizados cada fotograma)
      const NS = 12, rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 2 * 3), 3));
      const ix = []; for (let i = 0; i < NS - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      rg.setIndex(ix);
      this.mScarfMat = this.m.scarf.clone(); this.mScarfMat.side = THREE.DoubleSide;
      this.mRibbon = new THREE.Mesh(rg, this.mScarfMat); this.mRibbon.castShadow = true; this.mRibbon.frustumCulled = false; g.add(this.mRibbon);
      this.mTrail = { NS };
      this.light.parent?.remove(this.light); g.add(this.light); this.light.position.set(0, -0.45, 0.35); this.light.intensity = 0.9;
      if (this.lastSkin) this.model.setSkin(this.lastSkin);
    };
  }

  setSkin(sk) {
    this.lastSkin = sk;
    this.model?.setSkin(sk);
    const M = this.m;
    M.cloth.color.set(sk.outfit || '#3b6e8f');
    M.cloth2.color.set(sk.pants || '#2a3442');
    M.scarf.color.set(sk.scarf || sk.glow || '#ffb347');
    M.scarf.emissive.set(sk.glow || sk.scarf || '#ff8a1f');
    M.hair.color.set(sk.hair || '#3a2618');
    M.skin.color.set(sk.skin || '#e0b394');
    M.pack.color.set(sk.pack || '#8a5a32');
    M.boot.color.set(sk.boot || '#4a3324');
    this.light.color.set(sk.glow || '#ffb347');
    this.rainbow = sk.glow === 'rainbow';
  }

  // st: { speed, air, vy, slide, stumble, dead, swing, idle }
  update(dt, st) {
    this.t += dt;
    const P = this.pose;
    const k = Math.min(1, dt * 14);
    P.slide += ((st.slide ? 1 : 0) - P.slide) * k;
    P.air += ((st.air && !st.swing ? 1 : 0) - P.air) * Math.min(1, dt * 10);
    P.swing += ((st.swing ? 1 : 0) - P.swing) * k;
    P.stumble = Math.max(0, P.stumble - dt * 2.2);
    if (st.stumbleNow) P.stumble = 1;
    P.dead += ((st.dead ? 1 : 0) - P.dead) * Math.min(1, dt * 5);
    P.takeoff = Math.max(0, P.takeoff - dt * 4.5);
    P.land = Math.max(0, P.land - dt * 6);
    if (this.model?.ready) { this._updateModel(dt, st); return; }
    const run = st.idle ? 0.25 : 1;
    this.phase += dt * (st.speed * 0.62 + 2) * (st.air || st.slide ? 0.3 : 1);
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph);
    const A = 0.85 * run;
    const air = P.air, sl = P.slide, sw = P.swing;
    // Piernas
    this.legs.forEach((L, i) => {
      const sgn = i === 0 ? 1 : -1;
      const ss = s * sgn;
      const runHip = ss * A, runKnee = -Math.max(0, -Math.sin(ph * 1 + (i ? Math.PI : 0) - 0.6)) * 1.5 * run - 0.15;
      const rise = clamp01((st.vy ?? 0) / 8), fall = clamp01(-(st.vy ?? 0) / 8);
      const airHip = 1.25 + sgn * 0.3 - fall * 0.75 - rise * 0.25, airKnee = -2.0 + fall * 1.2 + rise * 0.4;
      const slHip = 1.45, slKnee = -0.25 - (i ? 0.5 : 0);
      const swHip = 0.5 + sgn * 0.3, swKnee = -0.6;
      L.hip.rotation.x = mix4(runHip, airHip, slHip, swHip, air, sl, sw);
      L.knee.rotation.x = mix4(runKnee, airKnee, slKnee, swKnee, air, sl, sw);
    });
    // Brazos
    this.arms.forEach((a, i) => {
      const sgn = i === 0 ? -1 : 1;
      const runSh = s * sgn * A * 0.9, runEl = 1.1 + Math.max(0, s * sgn) * 0.4;
      const airSh = 2.6 - clamp01(-(st.vy ?? 0) / 8) * 1.0, airEl = 0.35;
      const slSh = -0.6, slEl = 0.3;
      const swSh = 2.9, swEl = 0.1;
      a.sh.rotation.x = mix4(runSh, airSh, slSh, swSh, air, sl, sw);
      a.el.rotation.x = mix4(runEl, airEl, slEl, swEl, air, sl, sw);
      a.sh.rotation.z = a.s * (0.12 + air * 0.35 + sl * 0.5 - sw * 0.05);
    });
    // Tronco
    const lean = -0.22 - Math.min(0.15, st.speed * 0.006);
    this.spine.rotation.x = mix4(lean + Math.abs(c) * 0.03, -0.35, 0.95, 0.05, air, sl, sw) + P.stumble * Math.sin(this.t * 30) * 0.25;
    this.spine.rotation.y = s * 0.12 * run * (1 - air) * (1 - sl);
    this.body.position.y = 0.92 + Math.abs(s) * 0.07 * run * (1 - air) * (1 - sl) - sl * 0.52 - air * 0.12;
    this.body.position.z = sl * 0.25;
    // Estirón al despegar, aplastado al aterrizar y voltereta en saltos grandes
    const stretch = P.takeoff * 0.16 - P.land * 0.2;
    this.body.scale.set(1 - stretch * 0.45, 1 + stretch, 1 - stretch * 0.45);
    this.body.position.y -= P.land * 0.18;
    this.body.rotation.x = -(st.flip || 0) * Math.PI * 2;
    this.neck.rotation.x = -this.spine.rotation.x * 0.5 - sl * 0.4;
    // Muerte: cae hacia delante
    this.tilt.rotation.x = -P.dead * 1.35;
    // Bufanda
    const flut = 8 + st.speed * 0.6;
    // Coleta: se balancea con la carrera y se levanta al caer
    const tw = Math.sin(this.t * flut * 0.5) * 0.18;
    this.tail.rotation.set(0.5 + Math.abs(s) * 0.15 * run - air * 0.5 + clamp01(-(st.vy ?? 0) / 10) * -0.9 + sl * 0.6, 0, tw);
    this.tail0.rotation.x = 0.25 + Math.sin(this.t * flut * 0.5 - 1) * 0.12; this.tail1.rotation.x = 0.2 + Math.sin(this.t * flut * 0.5 - 2) * 0.15;
    for (let i = 0; i < this.scarf.length; i++) {
      const o = this.scarf[i];
      const f = i / this.scarf.length;
      o.position.set(Math.sin(this.t * flut - i * 0.9) * 0.05 * f + 0.03, 0.5 - i * 0.022 + Math.sin(this.t * flut * 0.8 - i * 1.1) * 0.035 * f + sl * i * 0.04, 0.14 + i * 0.12);
      o.rotation.set(-0.15 + Math.sin(this.t * flut - i) * 0.3 * f, Math.sin(this.t * flut * 0.7 - i) * 0.25 * f, 0);
      o.scale.setScalar(1 - f * 0.35);
    }
    if (this.rainbow) {
      const h = (this.t * 0.15) % 1;
      this.m.scarf.color.setHSL(h, 0.9, 0.6); this.m.scarf.emissive.setHSL(h, 0.95, 0.5); this.light.color.setHSL(h, 0.9, 0.6);
    }
  }
}

Hero.prototype._updateModel = function (dt, st) {
  const P = this.pose;
  this.model.update(dt, st, P);
  this.tilt.rotation.x = 0;
  const v = this._nv || (this._nv = new THREE.Vector3());
  const a = this.model.neckIn(this.tilt, v);
  if (a) this.mScarf.position.set(a.x, a.y + 0.03, a.z + 0.015);
  const flut = 8 + st.speed * 0.6, sl = P.slide;
  {
    const NS = this.mTrail.NS, pa = this.mRibbon.geometry.attributes.position, sp = Math.min(1, st.speed / 20);
    for (let i = 0; i < NS; i++) {
      const f = i / (NS - 1), L = f * 0.62;
      const x = Math.sin(this.t * flut - f * 6) * 0.06 * f + 0.02;
      const y = -0.01 - L * (0.55 - sp * 0.35) + Math.sin(this.t * flut * 0.8 - f * 7) * 0.05 * f + sl * L * 0.3;
      const z = 0.07 + L * (0.6 + sp * 0.4);
      const w = 0.05 * (1 - f * 0.45), tw = Math.sin(this.t * flut * 0.6 - f * 5) * 0.6 * f;
      pa.setXYZ(i * 2, x - Math.cos(tw) * w, y - Math.sin(tw) * w, z);
      pa.setXYZ(i * 2 + 1, x + Math.cos(tw) * w, y + Math.sin(tw) * w, z);
    }
    pa.needsUpdate = true; this.mRibbon.geometry.computeVertexNormals();
    this.mScarfMat.color.copy(this.m.scarf.color); this.mScarfMat.emissive.copy(this.m.scarf.emissive);
  }
  if (this.rainbow) {
    const h = (this.t * 0.15) % 1;
    this.m.scarf.color.setHSL(h, 0.9, 0.6); this.m.scarf.emissive.setHSL(h, 0.95, 0.5); this.light.color.setHSL(h, 0.9, 0.6);
    if (this.model.uTintK.value) this.model.uTint.value.setHSL((h + 0.5) % 1, 0.7, 0.5);
  }
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
function mix4(run, air, sl, sw, ka, ks, kw) {
  let v = run + (air - run) * ka;
  v = v + (sl - v) * ks;
  return v + (sw - v) * kw;
}
