// Líneas de velocidad: estelas finas alrededor de los bordes de la pantalla cuando vas muy rápido.
// Van colgadas de la cámara (espacio de vista) y se actualizan en CPU: son muy pocas.
import * as THREE from 'three';

const N = 64;

export class SpeedLines {
  constructor(camera, color = '#ffffff') {
    this.pos = new Float32Array(N * 6);
    this.col = new Float32Array(N * 6);
    this.p = [];
    const c = new THREE.Color(color);
    for (let i = 0; i < N; i++) {
      this.p.push(this._spawn({}, true));
      // Cabeza con color, cola negra (con mezcla aditiva el negro no se ve: degradado gratis)
      this.col.set([c.r, c.g, c.b, 0, 0, 0], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false });
    this.obj = new THREE.LineSegments(g, this.mat);
    this.obj.frustumCulled = false; this.obj.renderOrder = 50;
    this.obj.visible = false;
    camera.add(this.obj);
    this.k = 0;
  }

  _spawn(o, anyZ) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.6 + Math.random() * 2.6; // fuera del centro: no tapa al personaje
    o.x = Math.cos(a) * r * 1.1; o.y = Math.sin(a) * r * 0.9 + 0.3;
    o.z = anyZ ? -2 - Math.random() * 30 : -26 - Math.random() * 6;
    o.v = 0.8 + Math.random() * 0.6;
    return o;
  }

  update(dt, amount, speed) {
    this.k += (amount - this.k) * Math.min(1, dt * 3);
    this.obj.visible = this.k > 0.01;
    if (!this.obj.visible) return;
    this.mat.opacity = this.k;
    const len = 0.6 + speed * 0.09;
    for (let i = 0; i < N; i++) {
      const o = this.p[i];
      o.z += speed * 1.7 * o.v * dt;
      if (o.z > -1) this._spawn(o, false);
      this.pos.set([o.x, o.y, o.z, o.x, o.y, o.z - len * o.v], i * 6);
    }
    this.obj.geometry.attributes.position.needsUpdate = true;
  }
}
