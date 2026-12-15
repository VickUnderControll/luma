// Bocas en la calle: por dónde se baja a cada subterráneo y dónde se sale. También la esfera del final cuando toca.
import * as THREE from 'three';
import { V3 } from './util.js';
import { groundH } from './stage.js';
import { BOCAS, PLANOS } from './planos.js';
import { boca } from './subsuelo.js';

export class Bocas {
  constructor(W, town, Q) {
    this.W = W; this.far = Q.lite ? 60 : 110; this.by = {}; const p = V3();
    this.L = Object.keys(BOCAS).map((id) => { const B = BOCAS[id], [x, z] = W.free(B.at[0], B.at[1], 40, 1.9), y = groundH(x, z); let yaw = 0, m = -1; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = [-.35, 0, .35].reduce((s, e) => Math.min(s, town.clip(V3(x, y + 1.2, z), V3(Math.sin(a + e), 0, Math.cos(a + e)), 16)), 16) + (Math.abs(groundH(x + Math.sin(a) * 2, z + Math.cos(a) * 2) - y) > .5 ? -9 : 0); if (q > m) { m = q; yaw = a; } }
      const g = boca(B.c); let lo = y; for (let i = 0; i < 8; i++) lo = Math.max(lo, groundH(x + Math.sin(i * .785) * 1.3, z + Math.cos(i * .785) * 1.3)); g.position.set(x, lo - .02, z); g.rotation.y = yaw; g.visible = false; W.scene.add(g); town.circle(x, z, 1.18, false, y + .6); for (const s of [-1, 1]) town.circle(x + Math.cos(yaw) * s * 1.2, z - Math.sin(yaw) * s * 1.2, .42, false, y + 1); p.set(x + Math.sin(yaw) * 2.5, 0, z + Math.cos(yaw) * 2.5); town.collide(p, .4);
      return this.by[id] = { id, ...B, x, z, y: lo, yaw, g, ax: p.x, az: p.z, jefe: PLANOS[id].jefe }; });
  }
  asks(put) { if (this.W.sub.on) return; for (const b of this.L) put(b.x, b.z, 2.6, `Bajar ${{ aljibe: 'al aljibe', bodega: 'a la bodega', almazara: 'a la almazara' }[b.id]}`, () => this.W.bajar(b.jefe)); }
  frame(dt, p) { if (this.W.sub.on) return; const R = Math.random; for (const b of this.L) { const d = Math.hypot(b.x - p.x, b.z - p.z); b.g.visible = d < this.far; if (d < 40 && R() < dt * 9) { const a = R() * 6.3, r = R() * .7; this.W.fx.spark.add(b.x + Math.cos(a) * r, b.y + .1, b.z + Math.sin(a) * r, (R() - .5) * .2, .5 + R() * .6, (R() - .5) * .2, 2, .035, b.c, .8, -.05, .3); } } }
}
void THREE;
