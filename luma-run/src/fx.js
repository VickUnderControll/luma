// Partículas 3D (polvo, destellos, chispas) con un único draw call por sistema.
import * as THREE from 'three';
import { dotTexture } from './util.js';

const VS = `
attribute float size; attribute float alpha; attribute vec3 color;
varying float vA; varying vec3 vC;
void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * (320.0 / max(0.5, -mv.z)); }`;
const FS = `uniform sampler2D map; varying float vA; varying vec3 vC;
void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }`;

export class Particles3D {
  constructor(scene, { max = 500, additive = false } = {}) {
    this.max = max;
    this.p = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.g = g;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: dotTexture() } }, vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.obj = new THREE.Points(g, mat);
    this.obj.frustumCulled = false;
    scene.add(this.obj);
    this._c = new THREE.Color();
  }
  // o: { n, color, speed, up, life, size, gravity, spread, drag, vel:[x,y,z] }
  emit(at, o = {}) {
    const n = o.n || 8;
    this._c.set(o.color || '#ffffff');
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * Math.PI;
      const sp = (o.speed ?? 3) * (0.4 + Math.random() * 0.8);
      const v = o.vel || [0, 0, 0];
      this.p.push({
        x: at.x + (Math.random() - 0.5) * (o.spread ?? 0.3), y: at.y + (Math.random() - 0.5) * (o.spread ?? 0.3) * 0.6, z: at.z + (Math.random() - 0.5) * (o.spread ?? 0.3),
        vx: Math.cos(a) * Math.cos(e) * sp + v[0], vy: Math.abs(Math.sin(e)) * sp * (o.up ?? 1) + v[1], vz: Math.sin(a) * Math.cos(e) * sp + v[2],
        life: (o.life ?? 0.7) * (0.6 + Math.random() * 0.6), age: 0, size: (o.size ?? 0.25) * (0.6 + Math.random() * 0.8),
        r: this._c.r, g: this._c.g, b: this._c.b, grav: o.gravity ?? 4, drag: o.drag ?? 1.5, grow: o.grow ?? 0.6,
      });
    }
  }
  update(dt) {
    const P = this.p;
    let w = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      q.age += dt;
      if (q.age >= q.life) continue;
      const d = Math.exp(-q.drag * dt);
      q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      P[w++] = q;
    }
    P.length = w;
    for (let i = 0; i < w; i++) {
      const q = P[i], k = q.age / q.life;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 3] = q.r; this.col[i * 3 + 1] = q.g; this.col[i * 3 + 2] = q.b;
      this.size[i] = q.size * (1 + k * q.grow);
      this.alpha[i] = (1 - k) * Math.min(1, q.age * 12);
    }
    const g = this.g;
    g.setDrawRange(0, w);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
  }
  clear() { this.p.length = 0; this.g.setDrawRange(0, 0); }
}
