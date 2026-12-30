// Cómo se mueven los demás cuerpos: andan con el mismo paso que quien juega (el pie que apoya no resbala, y de lado van de lado),
// acusan los golpes hacia donde los empujan y, si les desvías el arma, el brazo sale rebotado. Todo esto es solo postura: no cambia alcances ni tiempos.
import * as THREE from 'three';
import { V3, angDiff, clamp, damp } from './util.js';
import { paso, preparaPaso, zancada, bracea } from './paso.js';

const UP = V3(0, 1, 0), q = new THREE.Quaternion(), ax = V3(), PESO = [['spine_01', .3], ['spine_02', .35], ['spine_03', .35], ['neck_01', .35], ['Head', .5]];
export class Anda {
  constructor(rig) { this.R = rig; preparaPaso(rig); this.ph = Math.random(); this.quieto(); }
  quieto() { this.w = this.v = this.ty = 0; this.rev = 1; this.ox = null; this.fx = this.fz = this.gx = this.gz = 0; this.reb = 9; }
  // hacia dónde y a qué velocidad va de verdad (un salto de golpe no cuenta); devuelve cuánto se gira la cadera respecto a la mirada
  mide(pos, yaw, dt, on) {
    if (this.ox === null || dt <= 0) { this.ox = pos.x; this.oz = pos.z; return this.ty; } const x = pos.x - this.ox, z = pos.z - this.oz, S = this.R.scale; this.ox = pos.x; this.oz = pos.z; const v = Math.hypot(x, z) / dt / S; if (v > 14) return this.ty; const go = on && v > .18; let r = 0;
    this.v = damp(this.v, go ? v : 0, 11, dt); this.w = damp(this.w, go ? 1 : 0, on ? 9 : 14, dt);
    if (go) { r = angDiff(yaw, Math.atan2(x, z)); if (this.rev > 0 ? Math.abs(r) > 1.85 : Math.abs(r) > 1.3) { this.rev = -1; r = angDiff(0, r + Math.PI); } else this.rev = 1; r = clamp(r, -1.15, 1.15); } this.ty = damp(this.ty, r, on ? 8 : 16, dt); return this.ty;
  }
  // mueve las piernas; true cada vez que un pie llega al suelo
  pisa(dt, lh = 0, er = .5, suelo) {
    if (this.w < .01) return false; const o = this.ph; this.ph += this.rev * Math.max(this.v, .3) / zancada(this.v) * dt; paso(this.R, { ph: this.ph, v: this.v, w: this.w, rev: this.rev, er, lh, suelo }); return this.w > .4 && Math.floor(o * 2) !== Math.floor(this.ph * 2);
  }
  brazos(c, br = .5) { return this.w > .02 ? bracea(c, this.ph, this.v, br, this.w) : c; }
  // empujón en la dirección del golpe: muelle que se vence y vuelve
  golpe(dir, k) { const l = Math.hypot(dir.x, dir.z) || 1; this.gx += dir.x / l * k * 15; this.gz += dir.z / l * k * 15; }
  rebote() { this.reb = 0; }
  // k: cuánto se deja ver (poco mientras ataca)
  sacude(dt, k = 1) {
    for (let n = Math.ceil(dt / .012), h = dt / n; n-- > 0;) { this.gx += (-190 * this.fx - 15 * this.gx) * h; this.gz += (-190 * this.fz - 15 * this.gz) * h; this.fx += this.gx * h; this.fz += this.gz * h; } const a = Math.min(.5, Math.hypot(this.fx, this.fz)) * k; if (a < .004) return;
    ax.set(this.fx, 0, this.fz).normalize(); ax.crossVectors(UP, ax).normalize(); for (const [n, w] of PESO) if (this.R.bones[n]) this.R.rotW(this.R.bones[n], q.setFromAxisAngle(ax, a * w));
  }
  // el arma rebotada: sube y se va hacia fuera, el pecho se abre; suave a la vuelta
  desviado(c, dt, k) {
    if (this.reb > .5) return c; this.reb += dt; const t = this.reb, w = k * (t < .09 ? t / .09 : Math.max(0, 1 - (t - .09) / .41) ** 1.6); if (w < .01) return c; const m = (a, b) => a.map((x, i) => x + (b[i] - x) * w); return { ...c, g: m(c.g, [.56, .52, -.06]), d: m(c.d, [.55, .75, -.4]), tw: c.tw - .62 * w, p: c.p - .34 * w, lh: (c.lh || 0) * (1 - w) };
  }
}
