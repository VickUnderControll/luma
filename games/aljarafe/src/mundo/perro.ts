// El perro: acompaña, se queda de muestra ante la caza escondida y cobra las piezas heridas.
import { cuerpo, type Cuerpo } from './fauna';
import { altitud, cerca, clamp, normal, tronco, AGUA } from './mapa';
import { PERFIL, ang, type Bicho, type Fauna } from './ia';
export type EstP = 'sigue' | 'busca' | 'muestra' | 'rastro' | 'ladra' | 'quieto' | 'cobra' | 'trae';
/** rumbo de la brújula: el norte es -z */
export const rosa = (dx: number, dz: number) => ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste'][(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
export class Perro {
  c: Cuerpo; est: EstP = 'sigue'; obj: Bicho | null = null; t = 0; private v = 0; private g = 0; activo = false; suena?: (n: string, x: number, z: number) => void; dice?: (t: string) => void; private lad = 0; /** qué piezas abatidas son del cazador y puede traer en la boca */ vale: (b: Bicho) => boolean = () => false; /** la deja en la mano; si no es buen momento devuelve falso y espera sentado */ entrega: (b: Bicho) => boolean = () => false; private tv = 0;
  constructor() { this.c = cuerpo('perro', 0, 0); }
  pon(x: number, z: number) { this.c.x = x; this.c.z = z; this.c.y = altitud(x, z); }
  /** la pieza menuda más cercana al perro que falta por cobrar */
  private caida(f: Fauna, x: number, z: number, r = 300): Bicho | null { let m = 1e9, o: Bicho | null = null; for (const b of f.bichos) { if (b.est !== 'muerto' || b.gesto !== 'muerto' || b.te < 1.2 || !this.vale(b) || Math.hypot(b.x - x, b.z - z) > r) continue; const d = Math.hypot(b.x - this.c.x, b.z - this.c.z); if (d < m) { m = d; o = b; } } return o; }
  private cobra(o: Bicho) { this.est = 'cobra'; this.obj = o; this.g = this.t; }
  /** dónde queda la boca: la pieza va cruzada, un palmo por delante de la cabeza */
  private enBoca(b: Bicho) { const c = this.c, k = .55 * c.esc; b.rumbo = c.rumbo + Math.PI / 2; b.x = c.x + Math.sin(c.rumbo) * k; b.z = c.z + Math.cos(c.rumbo) * k; b.y = c.y + .5 * c.esc - Math.sin(c.incl) * k; b.v = b.vel = 0; b.incl = b.alab = 0; }
  /** orden: busca heridos y caza escondida; si está de muestra, la levanta */
  manda(f: Fauna, x: number, z: number) {
    if (this.est === 'trae') { this.dice?.('Ya te la trae'); return; } { const o = this.caida(f, x, z, 420); if (o) { this.cobra(o); this.dice?.('Va a cobrar la pieza'); return; } }
    if (this.est === 'muestra' && this.obj) { f.huye(this.obj, this.c.x, this.c.z, 'vista'); this.est = 'sigue'; this.obj = null; this.suena?.('ladra', this.c.x, this.c.z); return; } let m = 1e9, o: Bicho | null = null; for (const b of f.bichos) if (b.heridoPor) { const d = Math.hypot(b.x - x, b.z - z); if (d < 320 && d < m) { m = d; o = b; } } if (o) { this.est = 'rastro'; this.obj = o; this.dice?.('Va tras el rastro de sangre'); return; }
    for (const b of f.bichos) { if (b.est === 'muerto' || b.est === 'refugio' || b.aire || PERFIL[b.esp].peso[1] > 14 || b.oy > 1) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < 150 && d > 4 && d < m) { m = d; o = b; } } if (o) { this.est = 'busca'; this.obj = o; this.dice?.('Ha cogido viento de algo'); } else { this.est = 'sigue'; let k = 1e9, q: Bicho | null = null; for (const b of f.bichos) { if (b.est === 'muerto' || b.est === 'refugio' || (b.esp !== 'conejo' && b.esp !== 'liebre')) continue; const d = Math.hypot(b.x - x, b.z - z); if (d > 4 && d < k) { k = d; q = b; } } this.dice?.(q ? `Aquí no hay nada. ${q.esp === 'conejo' ? 'Los conejos' : 'Las liebres'} más cercan${q.esp === 'conejo' ? 'o' : 'a'}s, a ${Math.max(10, Math.round(k / 10) * 10)} m hacia el ${rosa(q.x - x, q.z - z)}` : 'No encuentra nada por aquí'); }
  }
  private va(x: number, z: number, v: number, dt: number) { const c = this.c; const d = Math.hypot(x - c.x, z - c.z); let a = Math.atan2(x - c.x, z - c.z); cerca(c.x + Math.sin(c.rumbo) * 1.2, c.z + Math.cos(c.rumbo) * 1.2, 1.6, p => { const r = tronco(p); if (r <= 0) return; const l = (p.x - c.x) * Math.cos(c.rumbo) - (p.z - c.z) * Math.sin(c.rumbo); if (Math.abs(l) < r + .35) a += l > 0 ? -1.1 : 1.1; }); c.rumbo += clamp(ang(a - c.rumbo), -6 * dt, 6 * dt); this.v += clamp(v * clamp(d / 2, .3, 1) - this.v, -12 * dt, 9 * dt); c.x += Math.sin(c.rumbo) * this.v * dt; c.z += Math.cos(c.rumbo) * this.v * dt; c.vel = this.v; c.gesto = 'pie'; return d; }
  paso(dt: number, f: Fauna, x: number, z: number, vel: number, yaw: number) {
    if (!this.activo) return; const c = this.c, o = this.obj; this.t += dt; this.lad -= dt; const lj = Math.hypot(c.x - x, c.z - z); if (lj > 420 && this.est !== 'trae') { this.pon(x + 3, z + 3); this.est = 'sigue'; } if (o && !f.bichos.includes(o)) { this.obj = null; this.est = 'sigue'; }
    if ((this.tv -= dt) <= 0) { this.tv = .4; const suelto = this.est === 'sigue' || this.est === 'quieto' || ((this.est === 'busca' || this.est === 'muestra' || this.est === 'ladra' || this.est === 'rastro') && o?.est === 'muerto' && this.vale(o)); if (suelto) { const q = this.caida(f, x, z); if (q) { this.cobra(q); return; } } }
    switch (this.est) {
      case 'sigue': { const lx = x - Math.sin(yaw) * -1.5 + Math.cos(yaw) * 1.9, lz = z - Math.cos(yaw) * -1.5 - Math.sin(yaw) * 1.9; const d = Math.hypot(lx - c.x, lz - c.z); if (d > 1.4) this.va(lx, lz, d > 12 ? 9 : d > 4 ? Math.max(3.4, vel * 1.3) : Math.max(1.2, vel), dt); else { this.v = Math.max(0, this.v - 8 * dt); c.vel = this.v; c.gesto = 'pie'; c.mira = Math.sin(this.t * .5) * .7; } break; }
      case 'busca': if (o) { if (o.est === 'huida' || o.aire || o.est === 'refugio') { this.est = 'sigue'; this.obj = null; break; } const d = this.va(o.x, o.z, 4.2, dt); if (d < 6.5) { this.est = 'muestra'; this.g = this.t; this.dice?.('Está de muestra: hay algo delante'); } } break;
      case 'muestra': if (o) { c.gesto = 'alerta'; this.v = 0; c.vel = 0; c.mira = 0; c.rumbo += clamp(ang(Math.atan2(o.x - c.x, o.z - c.z) - c.rumbo), -3 * dt, 3 * dt); if (o.est === 'huida' || o.aire || o.est === 'refugio' || this.t - this.g > 45) { this.est = 'sigue'; this.obj = null; } } break;
      case 'rastro': if (o) { const d = this.va(o.x, o.z, o.est === 'muerto' ? 7 : 9, dt); if (d < 2.6) { this.est = 'ladra'; this.g = this.t; } } break;
      case 'ladra': if (o) { this.v = 0; c.vel = 0; c.gesto = 'alerta'; c.rumbo += clamp(ang(Math.atan2(o.x - c.x, o.z - c.z) - c.rumbo), -5 * dt, 5 * dt); if (this.lad <= 0) { this.lad = .7 + Math.random() * 1.3; this.suena?.('ladra', c.x, c.z); } if (o.est !== 'muerto' && Math.hypot(o.x - c.x, o.z - c.z) > 5) this.est = 'rastro'; if (o.est === 'muerto' && lj < 6) { this.est = 'sigue'; this.obj = null; } } break;
      case 'cobra': if (o) { if (altitud(c.x, c.z) < AGUA - .35) this.v = Math.min(this.v, 2.6); const d = this.va(o.x, o.z, 9, dt), t = this.t - this.g; /* si algo le estorba, alarga el cuello */ if (d < .85 + Math.max(0, t - 12) * .25) { this.est = 'trae'; this.g = this.t; this.suena?.('mata', c.x, c.z); } } break;
      case 'trae': if (o) { if (altitud(c.x, c.z) < AGUA - .35) this.v = Math.min(this.v, 2.2); const lx = x - Math.sin(yaw) * 1.1, lz = z - Math.cos(yaw) * 1.1; const d = lj > 420 ? (this.pon(x + 3, z + 3), 9) : lj > 2.1 ? this.va(lx, lz, Math.max(6.4, vel * 1.35), dt) : 0; if (d === 0) { this.v = 0; c.vel = 0; c.gesto = 'pie'; c.rumbo += clamp(ang(Math.atan2(x - c.x, z - c.z) - c.rumbo), -6 * dt, 6 * dt); if (this.entrega(o)) { this.est = 'sigue'; this.obj = null; this.tv = .2; } } } break;
      default: break;
    }
    c.y = Math.max(altitud(c.x, c.z), AGUA - .3); const n = normal(c.x, c.z, 1); c.incl = clamp(Math.asin(clamp(n[0] * Math.sin(c.rumbo) + n[2] * Math.cos(c.rumbo), -1, 1)), -.5, .5); if (altitud(c.x, c.z) < AGUA - .35) c.gesto = 'nada'; if (this.est === 'trae' && o) { c.mira = 0; this.enBoca(o); }
  }
}
