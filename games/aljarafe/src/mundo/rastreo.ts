// Seguimiento del tiro: la estela que deja cada proyectil, la cámara que va detrás y las balas que se ven al seguirlas.
import * as THREE from 'three';
import { COM, mat } from './gl';
import { AGUA, altitud, clamp, lerp, smooth } from './mapa';
import { Taller, M } from './armas3d';
import type { Proy } from './balistica';
import type { Bicho } from './ia';
import { FORMAS } from './formas';
export type P3 = Proy & { id: number; malla?: THREE.Object3D; est?: number; tras?: number[]; /** último punto dejado en la estela */ ux?: number; uy?: number; uz?: number };
const MAXS = 900;
interface Cinta { k: number; p: number[]; t: number[]; vida: number; an: number; al: number }
/** cintas finas que miran a la cámara: se ven un instante y se deshacen */
export class Estelas {
  m: THREE.Mesh; private g = new THREE.InstancedBufferGeometry(); private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private L = new Map<number, Cinta>(); private n = 1;
  constructor() {
    const q = new THREE.PlaneGeometry(1, 1), g = this.g; g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv')); const f = (n: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = f('aA'); this.b = f('aB'); this.c = f('aC'); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, mat(`attribute vec4 aA,aB,aC;varying vec2 vU;varying vec2 vA;varying float vD;uniform vec3 uEye;void main(){float s=uv.y;vec3 p=mix(aA.xyz,aB.xyz,s);float ed=mix(aA.w,aB.w,s);vec3 d=aB.xyz-aA.xyz;d=normalize(d+vec3(1e-5));vec3 e=uEye-p;float L=length(e);vec3 q=normalize(cross(d,e/max(L,.01))+vec3(1e-6));float w=max(aC.x*(1.+ed*aC.z),L*.0011);vU=vec2(uv.x*2.-1.,s);vA=vec2(ed,aC.y*min(1.,aC.x*(1.+ed*aC.z)/max(w,1e-5)*1.6));vD=smoothstep(.25,1.1,L);p+=q*position.x*w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `varying vec2 vU;varying vec2 vA;varying float vD;${COM}void main(){float a=(1.-vU.x*vU.x);a*=a*pow(max(0.,1.-vA.x),1.6)*vA.y*vD;if(a<.004)discard;vec3 l=uSolC*.34+uCieA*1.25;gl_FragColor=vec4(vec3(.86,.90,.94)*l,a);}`, { mas: { transparent: true, depthWrite: false }, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false;
  }
  /** k: 0 flecha o lanza, 1 bala, 2 perdigón */
  nueva(k: number): number { const o = [{ vida: .62, an: .014, al: .5 }, { vida: 1.1, an: .018, al: .42 }, { vida: .16, an: .007, al: .30 }][k]; if (this.L.size > 90) this.L.delete(this.L.keys().next().value!); this.L.set(this.n, { k, p: [], t: [], ...o }); return this.n++; }
  punto(id: number, x: number, y: number, z: number) { const c = this.L.get(id); if (!c) return; c.p.push(x, y, z); c.t.push(0); if (c.t.length > 70) { c.p.splice(0, 3); c.t.shift(); } }
  paso(dt: number) {
    let n = 0; for (const [id, c] of this.L) { for (let i = 0; i < c.t.length; i++) c.t[i] += dt / c.vida; while (c.t.length && c.t[0] > 1) { c.t.shift(); c.p.splice(0, 3); } if (!c.t.length) { if ((c.al -= dt * .3) < 0) this.L.delete(id); continue; } for (let i = 0; i + 1 < c.t.length && n < MAXS; i++) { const j = i * 3; this.a.setXYZW(n, c.p[j], c.p[j + 1], c.p[j + 2], c.t[i]); this.b.setXYZW(n, c.p[j + 3], c.p[j + 4], c.p[j + 5], c.t[i + 1]); this.c.setXYZW(n++, c.an, c.al, c.k === 1 ? 5 : c.k ? 1 : 2.5, 0); } }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}
/** bala torneada, algo mayor que la de verdad para que se lea al seguirla */
export function geoBala(posta: boolean, cobre: boolean): THREE.BufferGeometry { const t = new Taller(); const m = cobre ? M.lat : M.met; if (posta) { t.tubo([[0, 0, -.011], [0, 0, -.006], [0, 0, .012]], u => u < .3 ? .0055 + u * .012 : .0092, m, 16); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; t.tubo([[Math.cos(a) * .0088, Math.sin(a) * .0088, .010], [Math.cos(a) * .0088, Math.sin(a) * .0088, .026]], .0016, M.pol, 5); } } else { t.tubo([[0, 0, -.026], [0, 0, -.017], [0, 0, -.006], [0, 0, .014]], u => .0048 * Math.min(1, Math.pow(u * 2.4 + .02, .62)), m, 18); } return t.geo(); }
export interface Plan { t: number; d: number; b: Bicho | null; vital: boolean }
/** La cámara que persigue el tiro. Va detrás, frena el tiempo para que dé tiempo a verlo y se queda un momento donde pega */
export class Sigue {
  fase: 'vuela' | 'mira' = 'vuela'; id: number; t = 0; dura: number; tope = 9; private pos: THREE.Vector3; private mira = new THREE.Vector3(); private dir = new THREE.Vector3(); private lado: number; private r = 1; b: Bicho | null = null; private c0 = new THREE.Vector3(); private ang = 0; private off: THREE.Vector3 | null = null; private mof: THREE.Vector3 | null = null; v = 0; d = 0; muerte = false; fin = false; private fov: number;
  constructor(public p: P3, public plan: Plan, cam: THREE.PerspectiveCamera) { this.id = p.id; this.pos = cam.position.clone(); this.dir.set(p.vx, p.vy, p.vz).normalize(); this.mira.copy(this.pos).addScaledVector(this.dir, 8); this.lado = Math.random() < .5 ? 1 : -1; this.dura = clamp(.62 + plan.d / 62, .85, 2.3); this.fov = cam.fov; }
  /** cuánto corre el tiempo */
  ritmo(): number { if (this.fase === 'vuela') { const k = clamp(this.plan.t / this.dura, .010, 1), u = clamp(this.p.d / Math.max(1, this.plan.d)); return this.plan.b ? k * lerp(1.15, .42, smooth(.72, .97, u)) : k; } return this.b ? lerp(this.muerte ? .30 : .42, 1, smooth(.25, this.tope * .8, this.t)) : 1; }
  /** ha dado: en un animal, en el suelo o en un árbol */
  toca(x: number, y: number, z: number, b: Bicho | null, muerte: boolean) { if (this.fase === 'mira') return; this.fase = 'mira'; this.t = 0; this.b = b; this.muerte = muerte; this.c0.set(x, y, z); this.tope = b ? muerte ? 2.3 : 1.25 : .8; this.r = b ? clamp((FORMAS[b.mod]?.largo ?? .6) * b.esc * 2.1, 1.1, 4.6) : 1.15; }
  paso(dt: number, cam: THREE.PerspectiveCamera) {
    this.t += dt; const P = this.p, up = new THREE.Vector3(0, 1, 0); if (this.fase === 'vuela') { this.v = Math.hypot(P.vx, P.vy, P.vz); this.d = P.d; this.dir.set(P.vx, P.vy, P.vz).normalize(); const la = new THREE.Vector3().crossVectors(this.dir, up).normalize(), largo = P.tipo === 'rifle' || P.tipo === 'escopeta'; const [D, L, A] = largo ? [.26, .085, .05] : P.tipo === 'lanza' ? [1.55, .75, .42] : P.tipo === 'arco' || P.tipo === 'ballesta' ? [.62, .36, .19] : [.42, .16, .11]; const q = new THREE.Vector3(P.x, P.y, P.z), c = q.clone(); /* se mira el centro del astil, no la punta */ if (!largo) c.addScaledVector(this.dir, P.tipo === 'arco' ? .05 : 0); this.off ??= this.pos.clone().sub(q); const o = new THREE.Vector3().addScaledVector(this.dir, -D).addScaledVector(up, A).addScaledVector(la, this.lado * L); this.off.lerp(o, 1 - Math.exp(-dt * 9)); this.pos.copy(q).add(this.off); const m = c.addScaledVector(this.dir, largo ? 1.6 : 2.6); this.mof ??= this.mira.clone().sub(q); this.mof.lerp(m.sub(q), 1 - Math.exp(-dt * 11)); this.mira.copy(q).add(this.mof); if (this.t > 5) this.fin = true; }
    else { const b = this.b; const al = b ? (FORMAS[b.mod]?.alto ?? .5) * b.esc : 0; const c = b ? new THREE.Vector3(b.x, b.y + al * (this.muerte ? .38 : .55), b.z) : this.c0.clone(); this.ang += dt * .16 * this.lado; const la = new THREE.Vector3(-this.dir.z, 0, this.dir.x).multiplyScalar(this.lado).addScaledVector(new THREE.Vector3(this.dir.x, 0, this.dir.z), -.75).normalize().applyAxisAngle(up, this.ang); const o = c.clone().addScaledVector(la, this.r); o.y += this.r * .24; this.pos.lerp(o, 1 - Math.exp(-dt * (b ? 5 : 7))); this.mira.lerp(c, 1 - Math.exp(-dt * 11)); if (this.t > this.tope) this.fin = true; }
    this.pos.y = Math.max(this.pos.y, altitud(this.pos.x, this.pos.z) + .16, AGUA + .12); this.fov = lerp(this.fov, this.fase === 'vuela' ? 60 : 46, 1 - Math.exp(-dt * 8)); cam.position.copy(this.pos); cam.up.set(0, 1, 0); cam.lookAt(this.mira); cam.fov = this.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
