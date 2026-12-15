// Entorno: cielo con degradado + sol + nubes, luces, niebla y clima (nieve, arena, luciérnagas…).
import * as THREE from 'three';
import { dotTexture, rngOf } from './util.js';

const SKY_VS = `
varying vec3 vDir;
void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunSize; uniform float clouds; uniform vec3 cloudCol; uniform float time;
varying vec3 vDir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = y > 0.0 ? mix(mid, top, pow(smoothstep(0.0, 0.62, y), 0.8)) : mix(mid, bot, smoothstep(0.0, -0.25, y));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(s, 900.0/sunSize) * 2.2 + pow(s, 12.0) * 0.32 + pow(s, 3.0) * 0.12);
  if (clouds > 0.0 && y > -0.02) {
    vec2 uv = d.xz / (y + 0.18) * 1.6 + vec2(time*0.004, time*0.002);
    float c = smoothstep(0.52, 0.85, fbm(uv)) * smoothstep(-0.02, 0.18, y) * clouds;
    vec3 cc = cloudCol + sunCol * pow(s, 6.0) * 0.6;
    col = mix(col, cc, c * 0.75);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const C = (v) => new THREE.Color(v);

export class Environment {
  constructor(scene, quality, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.u = {
      top: { value: C('#3a6fb0') }, mid: { value: C('#cfe2f2') }, bot: { value: C('#8aa0b8') },
      sunDir: { value: new THREE.Vector3(0.4, 0.25, -1) }, sunCol: { value: C('#ffd9a0') }, sunSize: { value: 1 },
      clouds: { value: 0.6 }, cloudCol: { value: C('#ffffff') }, time: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), mat);
    this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    scene.add(this.sky);

    scene.fog = new THREE.Fog('#cfe2f2', 40, 170);
    this.hemi = new THREE.HemisphereLight('#bcd6ff', '#5a4a3a', 0.9);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -18; sc.right = 18; sc.top = 26; sc.bottom = -14; sc.near = 1; sc.far = 120;
    this.sun.shadow.mapSize.set(quality === 'low' ? 1024 : 2048, quality === 'low' ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun); scene.add(this.sun.target);
    this.weather = new Weather(scene);
    this.setQuality(quality);
    this.from = null; this.to = null; this.k = 1;
  }

  setQuality(q) {
    this.q = q;
    this.sun.castShadow = q !== 'low'; this.weather.setDensity(q === 'low' ? 0.5 : 1);
    if (q === 'low') { this.scene.environment = null; this.envRT?.dispose(); this.envRT = null; }
  }

  // Reflejos del cielo (mapa de entorno filtrado): los materiales recogen el color del cielo
  // y el brillo del sol. Se genera una vez por sector, no en cada fotograma.
  _envFor(t) {
    if (!this.renderer || this.q === 'low') return;
    if (!this.pmrem) {
      this.pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envU = {
        top: { value: C('#000') }, mid: { value: C('#000') }, bot: { value: C('#000') }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: C('#000') },
        sunSize: { value: 1 }, clouds: { value: 0 }, cloudCol: { value: C('#fff') }, time: { value: 0 },
      };
      this.envScene = new THREE.Scene();
      this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ uniforms: this.envU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false })));
    }
    const u = this.envU;
    u.top.value.copy(t.top); u.mid.value.copy(t.mid); u.bot.value.copy(t.hg).lerp(t.bot, 0.5); u.sunDir.value.copy(t.sunDir);
    u.sunCol.value.copy(t.sunCol); u.sunSize.value = t.sunSize * 2.5; u.clouds.value = t.clouds; u.cloudCol.value.copy(t.cloudCol);
    try {
      const rt = this.pmrem.fromScene(this.envScene, 0.03);
      this.envRT?.dispose(); this.envRT = rt;
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = 0.42;
    } catch (e) { this.scene.environment = null; }
  }

  // Paleta del sector: { sky:{top,mid,bot,clouds,cloudCol}, sun:{color,dir,intensity,size}, hemi:{sky,ground,intensity}, fog:{color,near,far}, weather:{kind,amount,color} }
  setPalette(def, instant = false) {
    const snap = () => ({
      top: this.u.top.value.clone(), mid: this.u.mid.value.clone(), bot: this.u.bot.value.clone(),
      sunCol: this.u.sunCol.value.clone(), sunDir: this.u.sunDir.value.clone(), clouds: this.u.clouds.value, cloudCol: this.u.cloudCol.value.clone(), sunSize: this.u.sunSize.value,
      fog: this.scene.fog.color.clone(), near: this.scene.fog.near, far: this.scene.fog.far,
      hs: this.hemi.color.clone(), hg: this.hemi.groundColor.clone(), hi: this.hemi.intensity, sc: this.sun.color.clone(), si: this.sun.intensity,
    });
    const t = {
      top: C(def.sky.top), mid: C(def.sky.mid), bot: C(def.sky.bot), sunCol: C(def.sun.glow || def.sun.color),
      sunDir: new THREE.Vector3(...def.sun.dir).normalize(), clouds: def.sky.clouds ?? 0.5, cloudCol: C(def.sky.cloudCol || '#ffffff'), sunSize: def.sun.size ?? 1,
      fog: C(def.fog.color), near: def.fog.near, far: def.fog.far,
      hs: C(def.hemi.sky), hg: C(def.hemi.ground), hi: def.hemi.intensity, sc: C(def.sun.color), si: def.sun.intensity,
    };
    this.from = instant ? t : snap(); this.to = t; this.k = instant ? 1 : 0;
    this._envFor(t);
    this._apply(1);
    if (!instant) this._apply(0);
    this.weather.set(def.weather || { kind: 'none' }, instant);
  }

  _apply(k) {
    const a = this.from, b = this.to;
    if (!a || !b) return;
    const lc = (o, x, y) => o.copy(x).lerp(y, k);
    lc(this.u.top.value, a.top, b.top); lc(this.u.mid.value, a.mid, b.mid); lc(this.u.bot.value, a.bot, b.bot);
    lc(this.u.sunCol.value, a.sunCol, b.sunCol); lc(this.u.cloudCol.value, a.cloudCol, b.cloudCol);
    this.u.sunDir.value.copy(a.sunDir).lerp(b.sunDir, k).normalize();
    this.u.clouds.value = a.clouds + (b.clouds - a.clouds) * k;
    this.u.sunSize.value = a.sunSize + (b.sunSize - a.sunSize) * k;
    lc(this.scene.fog.color, a.fog, b.fog);
    this.scene.fog.near = a.near + (b.near - a.near) * k; this.scene.fog.far = a.far + (b.far - a.far) * k;
    lc(this.hemi.color, a.hs, b.hs); lc(this.hemi.groundColor, a.hg, b.hg); this.hemi.intensity = a.hi + (b.hi - a.hi) * k;
    lc(this.sun.color, a.sc, b.sc); this.sun.intensity = a.si + (b.si - a.si) * k;
  }

  update(dt, t, camera, focus) {
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / 3); const e = this.k * this.k * (3 - 2 * this.k); this._apply(e); }
    this.u.time.value = t;
    this.sky.position.copy(camera.position);
    const d = this.u.sunDir.value;
    this.sun.position.set(focus.x + d.x * 50, focus.y + Math.max(0.35, d.y) * 50, focus.z + d.z * 50);
    this.sun.target.position.copy(focus);
    this.weather.update(dt, t, camera);
  }
}

// Partículas de clima alrededor de la cámara (envolventes)
const W_VS = `
attribute float seed; uniform float time; uniform float size; uniform vec3 box; uniform vec3 cam; uniform vec3 vel; uniform float sway; uniform float twinkle;
varying float vA;
void main(){
  vec3 p = position + vel * time + vec3(sin(time*1.3+seed*6.0), cos(time*0.9+seed*4.0), sin(time*1.1+seed*3.0)) * sway;
  p = mod(p - cam + box*0.5, box) - box*0.5 + cam;
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * mv;
  float tw = twinkle > 0.0 ? (0.35 + 0.65*abs(sin(time*2.0 + seed*20.0))) : 1.0;
  vA = tw * smoothstep(60.0, 8.0, -mv.z) * smoothstep(0.5, 3.0, -mv.z);
  gl_PointSize = size * (0.6 + seed*0.8) * (300.0 / -mv.z);
}`;
const W_FS = `uniform sampler2D map; uniform vec3 color; uniform float opacity; varying float vA;
void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color, t.a * vA * opacity); }`;

export class Weather {
  constructor(scene) {
    const N = 1400;
    const r = rngOf(7);
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    this.box = new THREE.Vector3(60, 30, 60);
    for (let i = 0; i < N; i++) { pos[i * 3] = r() * 60; pos[i * 3 + 1] = r() * 30; pos[i * 3 + 2] = r() * 60; seed[i] = r(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.N = N; this.g = g;
    this.u = {
      time: { value: 0 }, size: { value: 0.12 }, box: { value: this.box }, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3(0, -2, 0) },
      sway: { value: 0.6 }, twinkle: { value: 0 }, map: { value: dotTexture() }, color: { value: C('#ffffff') }, opacity: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: W_VS, fragmentShader: W_FS, transparent: true, depthWrite: false });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false;
    scene.add(this.pts);
    this.target = 0; this.density = 1; this.amount = 0;
  }
  setDensity(d) { this.density = d; }
  set(w, instant) {
    const k = w.kind || 'none';
    const P = {
      snow: { vel: [1.5, -2.6, 0], size: 0.16, sway: 0.8, tw: 0, add: false },
      blizzard: { vel: [9, -4, 2], size: 0.18, sway: 1.2, tw: 0, add: false },
      sand: { vel: [11, -0.6, 3], size: 0.11, sway: 0.5, tw: 0, add: false },
      dust: { vel: [1.2, 0.15, 0.4], size: 0.09, sway: 1.5, tw: 0, add: false },
      fireflies: { vel: [0, 0.2, 0], size: 0.22, sway: 1.6, tw: 1, add: true },
      pollen: { vel: [0.6, -0.3, 0.2], size: 0.1, sway: 1.4, tw: 1, add: true },
      none: { vel: [0, 0, 0], size: 0.1, sway: 0, tw: 0, add: false },
    }[k] || { vel: [0, 0, 0], size: 0.1, sway: 0, tw: 0 };
    this.u.vel.value.set(...P.vel); this.u.size.value = P.size; this.u.sway.value = P.sway; this.u.twinkle.value = P.tw;
    this.mat.blending = P.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.u.color.value.set(w.color || '#ffffff');
    this.target = k === 'none' ? 0 : (w.amount ?? 1);
    if (instant) this.amount = this.target;
  }
  update(dt, t, camera) {
    this.amount += (this.target - this.amount) * Math.min(1, dt * 0.8);
    this.u.time.value = t;
    this.u.cam.value.copy(camera.position);
    this.u.opacity.value = Math.min(1, this.amount);
    const n = Math.floor(this.N * Math.min(1, this.amount) * this.density);
    this.g.setDrawRange(0, n);
    this.pts.visible = n > 0;
  }
}
