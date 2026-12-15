// Personaje realista (modelo con esqueleto + animaciones capturadas). Sustituye a la figura procedural cuando carga.
// Recursos CC0 de Quaternius (Universal Base Characters, Modular Outfits, Universal Animation Library).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const HIP = 0.95; // altura del pivote de la voltereta (cadera)

export class HeroModel {
  // parent: grupo del héroe que mira a -Z. opts.tint: 'green' (traje verde) | 'light' (tela clara)
  constructor(parent, url, opts = {}) {
    this.parent = parent;
    this.tintMode = opts.tint || 'green';
    this.ready = false;
    this.pivot = new THREE.Group(); this.pivot.position.y = HIP;
    this.uTint = { value: new THREE.Color('#ffffff') };
    this.uTintK = { value: 0 };
    this.outfitMats = []; this.hairMats = [];
    this.cur = null; this.curName = ''; this.t = 0; this.airT = 0; this.slideT = 0; this.stum = 0; this.prevStumble = 0;
    this.onReady = null;
    new GLTFLoader().load(url, (g) => this._init(g), undefined, (e) => { console.warn('hero model', e); this.onError?.(); });
  }

  _init(g) {
    const m = g.scene;
    m.rotation.y = Math.PI;      // el modelo mira a +Z; el héroe a -Z
    m.position.y = -HIP;
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      const mt = o.material;
      if (/Hair|Brow/i.test(mt.name) || /Hair|Brow/i.test(o.name)) this.hairMats.push(mt);
      else if (!/Eye|Superhero/i.test(mt.name) && !this.outfitMats.includes(mt)) { this.outfitMats.push(mt); this._tintable(mt); }
      if (/Superhero/i.test(mt.name)) { mt.roughness = 1; mt.envMapIntensity = 0.8; }
    });
    this.pivot.add(m);
    this.parent.add(this.pivot);
    this.mixer = new THREE.AnimationMixer(m);
    this.actions = {};
    for (const c of g.animations) this.actions[c.name] = this.mixer.clipAction(c);
    for (const k of ['death', 'jumpLand', 'slideStart', 'slideExit', 'hit', 'jumpStart']) {
      const a = this.actions[k]; if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    }
    // Cuello: para colgar la bufanda de luz
    m.traverse((o) => { if (o.isBone && o.name === 'neck_01') this.neck = o; if (o.isBone && o.name === 'spine_03') this.chest = o; });
    this.ready = true;
    this._play('run', 0);
    if (this.skin) this.setSkin(this.skin);
    this.onReady?.();
  }

  // Recolorea solo la tela (zonas verdes o claras del atlas), conservando cuero, metal y piel
  _tintable(mt) {
    const uT = this.uTint, uK = this.uTintK, mode = this.tintMode;
    mt.onBeforeCompile = (sh) => {
      sh.uniforms.uTint = uT; sh.uniforms.uTintK = uK;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uTintK;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          ${mode === 'light'
            ? 'float k = smoothstep(0.12, 0.19, lum) * (1.0 - smoothstep(0.58, 0.7, (mx - mn) / max(mx, 0.001)));'
            : 'float k = smoothstep(0.012, 0.06, c.g - max(c.r, c.b));'}
          vec3 tl = uTint * clamp(lum * ${mode === 'light' ? '2.6' : '3.2'}, 0.0, 1.5);
          diffuseColor.rgb = mix(c, tl, k * uTintK);
        }`);
    };
    mt.customProgramCacheKey = () => 'herotint-' + mode;
    mt.needsUpdate = true;
  }

  setSkin(sk) {
    this.skin = sk;
    if (!this.ready) return;
    const natural = sk.unlock === 'free' || !sk.outfit;
    this.uTintK.value = natural ? 0 : 1;
    if (!natural && sk.outfit !== '#ffffff') this.uTint.value.set(sk.outfit);
    this.rainbow = sk.glow === 'rainbow';
    for (const h of this.hairMats) h.color.set(sk.hair || '#3a2618').multiplyScalar(1.6);
  }

  _play(name, fade = 0.15, ts = 1) {
    const a = this.actions[name];
    if (!a || this.curName === name) { if (a) a.timeScale = ts; return; }
    a.reset(); a.enabled = true; a.timeScale = ts; a.setEffectiveWeight(1);
    if (this.cur && fade > 0) { a.play(); this.cur.crossFadeTo(a, fade, false); }
    else { if (this.cur) this.cur.stop(); a.play(); }
    this.cur = a; this.curName = name;
  }

  // st igual que Hero.update; P = poses suavizadas de Hero
  update(dt, st, P) {
    if (!this.ready) return;
    this.t += dt;
    const done = (a) => a && a.time >= a.getClip().duration - 0.02;
    if (P.stumble > this.prevStumble + 0.5) this.stum = 0.3;
    this.prevStumble = P.stumble;
    this.stum = Math.max(0, this.stum - dt);
    if (st.air && !st.swing) this.airT += dt; else this.airT = 0;
    if (st.slide) this.slideT += dt; else this.slideT = 0;
    if (st.dead) this._play('death', 0.12);
    else if (st.swing) this._play('jumpLoop', 0.15);
    else if (st.air) this._play('jumpLoop', 0.1, 1.2);
    else if (st.slide) {
      if (this.curName !== 'slideStart' && this.curName !== 'slideLoop') this._play('slideStart', 0.08, 1.7);
      else if (this.curName === 'slideStart' && done(this.cur)) this._play('slideLoop', 0.1);
    } else if (this.stum > 0) this._play('hit', 0.06, 1.2);
    else if (st.idle) this._play('idle', 0.3);
    else this._play('run', this.curName === 'jumpLoop' ? 0.12 : 0.18, Math.max(0.85, Math.min(1.45, st.speed / 19)));
    this.mixer.update(dt);
    // Voltereta en rampas, hundimiento al aterrizar y ligera inclinación al correr rápido
    this.pivot.rotation.x = -(st.flip || 0) * Math.PI * 2;
    this.pivot.position.y = HIP - P.land * 0.12;
  }

  // Posición del cuello en el espacio del padre (para la bufanda)
  neckIn(obj, v) {
    if (!this.neck) return null;
    this.neck.getWorldPosition(v);
    return obj.worldToLocal(v);
  }
}
