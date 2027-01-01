// Las modalidades de la comarca en el valle: dónde están, qué aparejos hay plantados y la jornada en marcha.
import { MB2, MODOS, type Jornada as Cuenta, type ModoId } from '../core/modos';
import { Taller } from './armas3d';
import type { Caza, Pieza3 } from './caza';
import { geoCosa, matCosa } from './cosas';
import { cuerpo, type Cuerpo } from './fauna';
import { Fauna } from './ia';
import { PUESTOS, altitud, frente, rng } from './mapa';
import { Cosa, T, canto, jaula, lugar, matTinta, rustico, type HModo, type Jornada } from './modos/base';
import { Galgos, Huron, Vivar } from './modos/campo';
import { Paños, Red } from './modos/red';
import { Aguardo, Cabresto, Cimbeles, Monteria, Palomos, Reclamo, Zorzales } from './modos/tiro';
export type { HModo };
type P3 = [number, number, number];
export class Lances {
  act: Jornada | null = null; private pn: Paños; private ci: Cimbeles; private vi: Vivar; private mira: Cuerpo[] = []; private aper: Cosa[] = []; private antes: { f: Fauna; p: Map<number, Pieza3> } | null = null; /** arma prestada mientras dura la jornada */ arma = '';
  constructor(private c: Caza) { this.pn = new Paños(c); this.ci = new Cimbeles(c); this.vi = new Vivar(c); this.planta(); }
  // ── lo que queda siempre puesto en el campo ──
  private planta() {
    const c = this.c, t = new Taller(), q = new Taller(), R = rng(88);
    // puestos de ramas: varas hincadas en corro con ramaje seco trenzado, abiertos por delante a la altura de los ojos
    const puesto = (p: P3, h: number, r = 1.25) => { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; const del = Math.cos(a) > .55, atr = Math.cos(a) < -.86; if (atr) continue; const k = (del ? h * .72 : h) * (.85 + R() * .3), x = Math.sin(a) * r, d = Math.cos(a) * r; const b = lugar(p, x, -.15, d), e = lugar(p, x * (1 + (R() - .5) * .16), 0, d * (1 + (R() - .5) * .16)); e[1] = altitud(b[0], b[2]) + k; t.tubo([b, [(b[0] + e[0]) / 2 + (R() - .5) * .07, (b[1] + e[1]) / 2, (b[2] + e[2]) / 2 + (R() - .5) * .07], e], u => .011 - u * .005, 0, 5); for (let j = 0; j < 3; j++) { const u = .25 + R() * .7, o = [b[0] + (e[0] - b[0]) * u, b[1] + (e[1] - b[1]) * u, b[2] + (e[2] - b[2]) * u] as P3, w = R() * 6.28, L = .22 + R() * .22; q.tubo([o, [o[0] + Math.cos(w) * L * .5, o[1] + .05 + R() * .08, o[2] + Math.sin(w) * L * .5], [o[0] + Math.cos(w) * L, o[1] + R() * .1, o[2] + Math.sin(w) * L]], v => .0045 - v * .003, R() < .5 ? T.seca : T.paja, 4); } } for (const k of [.32, .62]) for (let s = 0; s < 20; s++) { const a = -2.45 + s / 20 * 4.9, b = a + .28; const A = lugar(p, Math.sin(a) * r, h * k + Math.sin(s * 2.4) * .03, Math.cos(a) * r), B = lugar(p, Math.sin(b) * r, h * k + Math.sin(s * 2.4 + 2.4) * .03, Math.cos(b) * r); t.tubo([A, B], .0085, 0, 5); } };
    puesto(PUESTOS.red as P3, 1.62); puesto(PUESTOS.palomos as P3, 1.66); puesto(PUESTOS.reclamo as P3, 1.62);
    // tanto del reclamo: pila de piedras con ramaje y la jaula encima
    { const p = PUESTOS.reclamo as P3, o = lugar(p, 0, 0, 14); for (let n = 0; n < 6; n++) { const k = Math.max(4, 9 - n), r = .40 - n * .035; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + n * .7, w = r * 6.283 / k * .5, r2 = r * (.70 + R() * .14); canto(q, o[0] + Math.cos(a) * r2, o[1] + n * .128 + .03 + R() * .045, o[2] + Math.sin(a) * r2, w * (.75 + R() * .4), .05 + R() * .032, .10 + R() * .06, -a - Math.PI / 2 + (R() - .5) * .5, R); } canto(q, o[0], o[1] + n * .128 + .05, o[2], .17, .07, .16, n, R); } canto(q, o[0], o[1] + .765, o[2], .22, .03, .2, .4, R); jaula(t, o[0], o[1] + .785, o[2], .165, .36, 16, 1, .0028); for (let i = 0; i < 34; i++) { const a = R() * 6.28, r = .3 + R() * .2, h = R() * .7, b: P3 = [o[0] + Math.cos(a) * r, o[1] + h, o[2] + Math.sin(a) * r], L = .18 + R() * .25; q.tubo([b, [b[0] + Math.cos(a + .6) * L * .5, b[1] + L * .5, b[2] + Math.sin(a + .6) * L * .5], [b[0] + Math.cos(a + 1) * L, b[1] + L * .7, b[2] + Math.sin(a + 1) * L]], v => .005 - v * .003, R() < .6 ? T.cardo : T.seca, 4); } }
    // paradas del zorzal: media luna de piedra seca
    { const p = PUESTOS.zorzales as P3; for (let n = 0; n < 6; n++) { const k = 12; for (let i = 0; i < k; i++) { const a = -1.5 + (i + (n % 2) * .5) / k * 3, b = lugar(p, Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4); const L = .17 + R() * .05; canto(q, b[0], b[1] + n * .145 + .05, b[2], L, .075 + R() * .02, .13 + R() * .04, p[2] - a, R); if (n < 5 && R() < .5) canto(q, b[0] + (R() - .5) * .2, b[1] + n * .145 + .11, b[2] + (R() - .5) * .2, .06, .04, .06, R() * 6, R); } } }
    // montería: tablilla con el número y las dos banderas que cierran el tiradero
    { const p = PUESTOS.monteria as P3, tab = lugar(p, -1.5, 0, .9); t.tubo([[tab[0], tab[1] - .3, tab[2]], [tab[0], tab[1] + 1.2, tab[2]]], .03, 0, 8); t.caja([tab[0], tab[1] + 1.08, tab[2]], [.36, .26, .025], 0); for (const s of [-1, 1]) { const a = p[2] - s * .82, x = p[0] - Math.sin(a) * 15, z = p[1] - Math.cos(a) * 15, y = altitud(x, z); t.tubo([[x, y - .3, z], [x, y + 2.3, z]], .016, 0, 7); const o = q.p.length / 3; for (let i = 0; i <= 6; i++) for (const v of [0, 1]) { q.p.push(x + Math.cos(a) * i * .08, y + 2.26 - v * .32 + Math.sin(i) * .015, z - Math.sin(a) * i * .08 + Math.sin(i * 1.3) * .03); q.n.push(Math.sin(a), 0, Math.cos(a)); q.u.push(i / 6, v); q.m.push(T.trapo); if (i < 6) { const k = o + i * 2 + v; if (!v) q.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } }
    // aguardo: tocón para sentarse y rodal de barro pisado
    { const p = PUESTOS.aguardo as P3, s = lugar(p, .1, -.1, -.75); t.tubo([s, [s[0], s[1] + .52, s[2]]], u => .2 - u * .02, 0, 14); }
    // mojón con trapo en cada sitio, para dar con él
    for (const m of MODOS) { const p = PUESTOS[m.id] as P3; const [x, z] = m.id === 'huron' ? frente(p, -7.6, 1) : m.id === 'cabresto' || m.id === 'galgos' ? frente(p, -1.6, -1.6) : frente(p, -2.2, 1.7); const y = altitud(x, z); t.tubo([[x, y - .3, z], [x + .02, y + 1.55, z]], u => .032 - u * .008, 0, 8); const o = q.p.length / 3; for (let i = 0; i <= 5; i++) for (const v of [0, 1]) { q.p.push(x + .02 + i * .055, y + 1.5 - v * .17 - i * i * .009, z + Math.sin(i * 1.4) * .025); q.n.push(0, .2, 1); q.u.push(i, v); q.m.push(T.trapo); if (i < 5 && !v) { const k = o + i * 2; q.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
    new Cosa(c, rustico(t).geo(), matTinta()); new Cosa(c, q.geo(), matTinta());
    // aperos de cada puesto: dónde se sienta, qué lleva y en qué guarda lo cazado [id, lado, frente, giro, escala]
    const LL: Partial<Record<ModoId, [string, number, number, number, number][]>> = { red: [['nasa', .95, .1, .4, 1.5], ['banqueta', -.95, -.45, .8, .85], ['cesta', .85, -.6, 1.2, 1.1]], palomos: [['caja', .95, -.2, 1.4, .9], ['banqueta', -.9, -.5, .3, .9], ['cesta', .95, .55, .2, 1]], reclamo: [['banqueta', -.9, -.4, 1.1, .9], ['cesta', .9, .1, .7, 1.1]], huron: [['nasa', .7, -7, .2, 1.7], ['caja', 1.7, -7.4, 1, .8], ['cubo', -.4, -7.6, 0, .8]], zorzales: [['cesta', .8, .3, .5, 1.2], ['banqueta', -.7, -.8, 2, .85]], monteria: [['banqueta', -.8, -.7, .4, .95], ['caja', .95, .2, 1.3, .8]], aguardo: [['farol', .75, -.75, .6, .62], ['cesta', -.7, -.5, 1.4, 1]], cabresto: [['nasa', -1.9, -1.2, .4, 1.8], ['cubo', -2.4, -.7, 1, .85]], galgos: [['cubo', -2.1, 1.2, .6, .8]] };
    for (const id in LL) for (const [k, l, d, r, e] of LL[id as ModoId]!) { const p = PUESTOS[id] as P3, [x, z] = frente(p, d, l), o = new Cosa(c, geoCosa(k), matCosa(k), 2); o.m.scale.setScalar(e); o.pon(x, altitud(x, z) - .01, z, p[2] + r); this.aper.push(o); }
    // animales que esperan en su sitio cuando no hay jornada
    const pon = (m: string, id: ModoId, l: number, h: number, d: number, o: Partial<Cuerpo> = {}) => { const a = lugar(PUESTOS[id] as P3, l, h, d); this.mira.push(cuerpo(m, a[0], a[2], { y: a[1], ...o })); }; pon('jaca', 'cabresto', 2.4, 0, .5, { gesto: 'come', rumbo: 1 }); pon('galgo', 'galgos', -1.4, 0, 1.5, { rumbo: 2 }); pon('galgo', 'galgos', -.3, 0, 2.1, { rumbo: 3.2, tinte: 1, gesto: 'echado' }); pon('perdiz', 'reclamo', 0, .815, 14, { esc: .92 }); this.pn.reclamos.forEach((q, i) => this.mira.push(cuerpo(['jilguero', 'pardillo', 'verderon'][i], q[0], q[2], { y: q[1] })));
  }
  // ── jornada ──
  /** con qué se practica: lo propio si vale, y si no, prestado */
  apano(id: ModoId): { arma: string; prestada: boolean } { const s = this.c.g.s, m = MB2[id]; const antes = s.era < m.de; if (!m.armas.length) return { arma: '', prestada: antes }; if (m.armas.includes(s.w) && s.wl[s.w]) return { arma: s.w, prestada: antes }; const mias = m.armas.filter(w => s.wl[w]); return mias.length ? { arma: mias[mias.length - 1], prestada: antes } : { arma: m.presta, prestada: true }; }
  empieza(id: ModoId) {
    if (this.act) this.cierra(); const c = this.c, P = PUESTOS[id] as P3, { arma, prestada } = this.apano(id); this.antes = { f: c.f, p: c.piezas }; const f = new Fauna(); f.calidad = c.salud(); c.f = f; c.piezas = new Map(); c.fijos.clear(); c.lleva(P[0], P[1], P[2]); const J = { red: () => new Red(c, prestada, this.pn), palomos: () => new Palomos(c, prestada, this.ci), reclamo: () => new Reclamo(c, prestada), huron: () => new Huron(c, prestada, this.vi), galgos: () => new Galgos(c, prestada), zorzales: () => new Zorzales(c, prestada), cabresto: () => new Cabresto(c, prestada), monteria: () => new Monteria(c, prestada), aguardo: () => new Aguardo(c, prestada) }[id]();
    this.act = J; this.arma = ''; const w = arma || J.util; c.equipa(w, true); this.arma = w; if (c.arma.bala && MB2[id].grupo === 'mayor') c.conBala(); c.lupaOn = c.focoOn = false; c.apunta = false; Object.assign(c.m.obj, J.clima); Object.assign(c.m.w, J.clima); c.m.vAng = P[2] === undefined ? c.m.vAng : Math.atan2(Math.cos(P[2]), Math.sin(P[2])) + .5; J.monta();
  }
  /** recoge la jornada y devuelve el valle a como estaba */
  cierra() { const c = this.c; if (!this.act) return; this.act.quita(); this.act = null; this.arma = ''; if (this.antes) { c.f = this.antes.f; c.piezas = this.antes.p; this.antes = null; } c.fijos.clear(); c.sigue = 0; c.equipa(c.g.s.w, true); c.clima(true); }
  termina() { const a = this.act; if (a && !a.fin) a.fin = true; }
  paso(dt: number): Cuenta | null { const a = this.act; if (!a) return null; a.tic(dt); return a.fin ? a.cuenta() : null; }
  /** cuerpos que añadir a la escena */
  cuerpos(): Cuerpo[] { for (const o of this.aper) o.ver(Math.hypot(o.m.position.x - this.c.j.x, o.m.position.z - this.c.j.z) < 130); if (this.act) { const id = this.act.m.id; return [...this.act.cs, ...(id === 'red' ? [] : this.cerca('red')), ...(id === 'palomos' ? [] : [])]; } const j = this.c.j; return this.mira.filter(m => Math.hypot(m.x - j.x, m.z - j.z) < 160); }
  private cerca(_: string): Cuerpo[] { return []; }
  /** sitio que se tiene al lado, fuera de jornada */
  sitio(r = 4.5): ModoId | null { if (this.act) return null; const j = this.c.j; let m = r, k: ModoId | null = null; for (const o of MODOS) { const p = PUESTOS[o.id], d = Math.hypot(p[0] - j.x, p[1] - j.z) - (o.id === 'huron' ? 5 : 0); if (d < m) { m = d; k = o.id; } } return k; }
}
