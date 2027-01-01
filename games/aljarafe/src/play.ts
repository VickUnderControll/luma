// Une la partida (Game), la sesión de caza (Caza), el sonido y la interfaz.
import { EVENTS, ERAS, METHODS, PROTECTED, SP, WEAPONS, type Ev } from './core/data';
import { MED, encTxt } from './core/encargos';
import { mon } from './core/dinero';
import { dur, fmt } from './core/format';
import { ACHS } from './core/logros';
import { Game, SEASONS, fresh, type Cobro, type Lance } from './core/sim';
import { MB2, MODOS, type Jornada, type ModoId, type PagaJornada } from './core/modos';
import { RAREZA, SB } from './core/skins';
import { Sound } from './audio/sound';
import { Caza, NOM, type ModoSigue, type Parte } from './mundo/caza';
import { TECLAS, type Accion } from './mundo/jugador';
import { CAL, type Calidad } from './mundo/motor';
import { ORG, VITAL } from './mundo/balistica';
import { U } from './mundo/gl';
import { AGUA, PARAJES, altitud, clamp, pisable } from './mundo/mapa';
import type { Bicho } from './mundo/ia';
import { store } from './store';
import { Hud } from './ui/hud';
export type Tab = 'valle' | 'modos' | 'caza' | 'tienda' | 'campo' | 'saber' | 'comarca' | 'linaje' | 'mercado' | 'cuaderno' | 'ajustes';
export const TABS: Tab[] = ['valle', 'modos', 'caza', 'tienda', 'campo', 'saber', 'comarca', 'linaje', 'mercado', 'cuaderno', 'ajustes'];
export interface Toast { id: number; icon?: string; title: string; txt?: string; cls?: string }
export type Modal = { k: 'era' } | { k: 'cobro'; c: Cobro; l: Lance; t?: Parte } | { k: 'trofeo'; skin: string | null } | { k: 'relevo' } | { k: 'paso' } | { k: 'fuera'; t: number; coin: number; saber: number; capped: boolean } | { k: 'borrar' } | { k: 'pausa' } | { k: 'fin' } | { k: 'caido' } | { k: 'modo'; id: ModoId } | { k: 'jornada'; j: Jornada; p: PagaJornada };
export interface Opts { q: string; music: number; fx: number; amb: number; big: boolean; sens: number; invY: boolean; fov: number; ayuda: boolean; enc: boolean; mudo?: boolean; /** se escucha por altavoces, no con auriculares */ alta?: boolean; /** sensibilidad al apuntar */ sensA: number; /** apuntar con un toque */ fija: boolean; /** cámara lenta en los tiros certeros */ lenta: boolean; /** cámara detrás del tiro */ segui: ModoSigue; /** reclamo elegido; vacío, automático */ voz?: string; /** versión de los gráficos para la que se eligió la calidad */ v?: number }
const defOpts = (): Opts => ({ q: '', music: .35, fx: .85, amb: .75, big: false, sens: 1, invY: false, fov: 60, ayuda: true, enc: true, sensA: 1, fija: false, lenta: true, segui: 'siempre' });
interface Tip { id: string; txt: string; tac?: string; on: (p: Play) => boolean; done: (p: Play) => boolean }
const TIPS: Tip[] = [
  { id: 'andar', txt: 'Muévete con W A S D y mira con el ratón. Con Mayúsculas corres.', tac: 'Muévete con el pulgar izquierdo y mira con el derecho.', on: () => true, done: p => p.g.s.km > .025 },
  { id: 'cerca', txt: 'En la pradera de enfrente comen conejos y el aire te viene de cara: no te huelen. Acércate despacio.', on: p => p.g.s.km > .02 && p.g.s.era === 0, done: p => p.tipT > 10 || p.g.s.era > 0 || p.g.s.tiros > 0 || p.g.s.km > .4 },
  { id: 'agacha', txt: 'Pulsa C para agacharte: haces menos ruido y te ven menos. Con Z te tumbas.', tac: 'Toca Agachar: haces menos ruido y te ven menos.', on: p => p.g.s.km > .025, done: p => p.usos.has('agacha') || p.usos.has('tumba') },
  { id: 'viento', txt: 'La pluma junto a la brújula marca adónde lleva el viento tu olor. Entra siempre con el aire en la cara.', on: p => p.usos.has('agacha') || p.usos.has('tumba'), done: p => p.tipT > 11 },
  { id: 'lupa', txt: 'Con B te haces sombra con la mano y ves de lejos. Aguanta la mirada sobre un animal para medirlo y dejarlo fijado.', tac: 'Toca Mirar para ver de lejos. Aguanta la mirada sobre un animal para medirlo y fijarlo.', on: p => p.tipT > 4, done: p => p.usos.has('lupa') },
  { id: 'huella', txt: 'Busca luces a ras de suelo: son huellas. Acércate y pulsa E para leerlas.', tac: 'Busca luces a ras de suelo: son huellas. Acércate y toca Leer.', on: () => true, done: p => p.leidas > 0 },
  { id: 'tiro', txt: 'Botón derecho para apuntar. Mantén el izquierdo para armar el brazo y suéltalo para lanzar.', tac: 'Toca Apuntar. Mantén Lanzar para armar el brazo y suelta.', on: () => true, done: p => p.g.s.tiros > 0 },
  { id: 'cobra', txt: 'Si aciertas, sigue la sangre hasta la pieza y cóbrala con E. Un conejo cae de una buena pedrada.', on: () => true, done: p => p.g.s.cobradas > 0 },
  { id: 'cuaderno', txt: 'Abre el cuaderno con el tabulador: gasta lo ganado en oficios que cazan mientras tú acechas.', tac: 'Toca Cuaderno: gasta lo ganado en oficios que cazan mientras tú acechas.', on: p => p.g.s.cobradas > 0, done: p => Object.keys(p.g.s.m).length > 0 },
  { id: 'modos', txt: 'En el cuaderno, pestaña Modos, tienes la red de pájaros, los palomos de muestra, el reclamo, el hurón y cinco más. Puedes probarlas todas desde ya.', on: p => p.g.s.km > .15 && p.tipT > 2, done: p => p.tipT > 16 || Object.keys(p.g.s.modos).length > 0 },
  { id: 'seguir', txt: 'La cámara va detrás de tu tiro. Muévete o haz clic para soltarla, y con V eliges si la quieres siempre, solo al acertar o nunca.', tac: 'La cámara va detrás de tu tiro. Toca la pantalla para soltarla; en Ajustes puedes quitarla.', on: p => p.g.s.tiros > 0 && p.c.sigueModo === 'siempre', done: p => p.tipT > 9 || p.g.s.tiros > 6 },
  { id: 'silba', txt: 'El perro espera tu orden. Con G le silbas y va a cobrar lo menudo que has abatido.', tac: 'El perro espera tu orden. Toca Silbar y va a cobrar lo menudo que has abatido.', on: p => p.c.h.silba > 0, done: p => p.usos.has('perro') },
  { id: 'municion', txt: 'Te queda poca munición. En el cuaderno, pestaña Tienda, compras más y de otras clases; con X cambias la que llevas. Lo que claves en el suelo se recoge con E.', tac: 'Te queda poca munición. En el cuaderno, pestaña Tienda, compras más. Lo que claves en el suelo se recoge.', on: p => p.c.h.quedan >= 0 && p.c.h.quedan <= 4 && !p.c.lan.act, done: p => p.tipT > 13 || p.usos.has('tienda') },
  { id: 'saber', txt: 'En Saber aprendes técnicas nuevas. Leer rastros y cobrar limpio enseña más.', on: p => p.g.s.saber >= 18, done: p => p.g.s.tech.length > 0 },
  { id: 'arma', txt: 'Con pieles suficientes puedes hacerte una azagaya. Con ella ya se puede ir a por un ciervo.', on: p => p.g.wCost('azagaya') <= p.g.s.piel && p.g.s.era === 0, done: p => Object.keys(p.g.s.wl).length > 1 || p.g.s.era > 0 },
];
declare global { interface Window { aljarafe?: { load(): string | null; save(s: string): void; achieve(id: string): void; fullscreen(): void; quit(): void; raton(): void; desktop: true }; claude?: any } }
let TID = 1;
export class Play {
  g: Game; c!: Caza; snd = new Sound(); hud!: Hud; tab: Tab | null = null; buy: 1 | 10 | 0 = 1; toasts: Toast[] = []; modal: Modal | null = null; ev: Ev | null = null; started = false; boot = { p: 0, t: 'Encendiendo la lumbre' }; opts = defOpts(); tip: Tip | null = null; tipT = 0; usos = new Set<string>(); leidas = 0; sel: Record<string, string> = {}; err = ''; fps = 60; bump: () => void = () => { }; tactil = false; cortijo = false; ultPestana: Tab = 'valle'; negro = 0; libre = false;
  private cv!: HTMLCanvasElement; private last = 0; private acc = 0; private sav = 0; private ms = 16; private lento = 0; private rap = 0; private uiT = 0; private espera = 0; private mx = 0; private my = 0; private pad: boolean[] = []; private bloq = false; private tBloq = 0; private quiere = false; private pide = false; private tPide = 0; private tFalta = 0; private crudo = true; private vetos = 0; private tMando = -1e9; /** jugando sin ratón: hay que hacer clic */ suelto = false;
  constructor() { const j = store.load(); this.g = (j && Game.load(j)) || new Game(); try { Object.assign(this.opts, JSON.parse(store.get('opts') || '{}')); } catch { /* valores por defecto */ } const v = this.opts.v ?? 0; if (!(this.opts.q in CAL) || v < 3) this.opts.q = ''; if (v < 4 && this.opts.fov === 68) this.opts.fov = 60; /* desde la 4 el campo visual de serie es más cerrado: la caza se ve mayor */ this.opts.v = 4; }
  get jugando() { return this.started && !this.tab && !this.modal && !this.espera; }
  async start(cv: HTMLCanvasElement, hud: HTMLElement) {
    this.cv = cv; this.tactil = matchMedia('(pointer: coarse)').matches; if (!this.opts.q) this.opts.q = this.guess(); this.c = new Caza(cv, this.opts.q as Calidad); this.hud = new Hud(hud); this.size(); await this.c.cargar((p, t) => { this.boot = { p: Math.min(p, .99), t }; this.bump(); }); this.c.suena = (n, v, pan, p) => this.snd.play(n, v, pan, p); this.c.pisan = (...a) => this.snd.pisa(...a); this.c.aletean = (...a) => this.snd.aletea(...a); this.c.empieza(this.g); this.size(); this.applyOpts(); this.boot = { p: 1, t: '' }; this.bind(); this.last = performance.now(); requestAnimationFrame(this.frame); this.bump();
  }
  private guess(): string { try { const c = document.createElement('canvas'), g = c.getContext('webgl2')!; const e = g.getExtension('WEBGL_debug_renderer_info'); const r = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)).toLowerCase(); g.getExtension('WEBGL_lose_context')?.loseContext(); if (/swiftshader|llvmpipe|software|basic render/.test(r)) return 'baja'; if (this.tactil || /mali|adreno|powervr|intel|uhd|iris|vega \d\b|radeon\(tm\) graphics|mx ?\d{3}|gtx (7|8|9|10[3-6]|16)|rx [45][5-8]0/.test(r)) return 'media'; if (/rtx [345]0[789]0|rx [79][89]00|m[2-9] (pro|max|ultra)/.test(r)) return 'ultra'; return 'alta'; } catch { return 'media'; } }
  private size = () => { const r = this.cv.parentElement!.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2); const k = Math.min(1, 2560 / (r.width * d)); if (r.width < 2) return; this.c.m.tam(r.width * d * k, r.height * d * k); this.hud?.tam(r.width, r.height, d); };
  applyOpts() { const o = this.opts; this.snd.level(o.mudo ? 0 : o.music, o.fx, o.amb, o.alta); store.set('opts', JSON.stringify(o)); document.documentElement.classList.toggle('grande', o.big); const c = this.c; if (!c) return; c.j.sens = o.sens; c.j.sensA = o.sensA; c.lenta = o.lenta; if (!['siempre', 'acierto', 'nunca'].includes(o.segui)) o.segui = 'siempre'; c.sigueModo = o.segui; c.voz = o.voz ?? ''; c.invY = o.invY; c.fov0 = o.fov; c.ayuda = o.ayuda; if (c.lista && c.m.cal !== o.q) { void c.m.calidad(o.q as Calidad); this.size(); } }
  // ── bucle ──
  private frame = (t: number) => {
    requestAnimationFrame(this.frame); if (document.hidden) { this.last = t; return; } const real = Math.max(.001, (t - this.last) / 1000), dt0 = Math.min(.06, real), dt = dt0 * (this.started && !this.parado && this.c ? this.c.ritmo(dt0) : 1); this.last = t; this.ms += (real * 1000 - this.ms) * .05; this.fps = 1000 / this.ms; const c = this.c, g = this.g;
    if (!this.started) { this.postal(dt); c.m.render(dt); return; } const alto = this.parado; if (alto) { /* en pausa no pasa el tiempo */ } else if (real > 30) this.ausente(real); else { g.step(dt); g.tickEvents(dt, !!this.ev || !!this.modal); } if (this.espera > 0) { this.espera -= dt; this.negro = clamp(1.4 - Math.abs(this.espera - .8) * 2); if (this.espera <= 0) { this.negro = 0; this.espera = 0; this.bump(); } }
    this.mando(dt); this.vigila(dt); if (this.libre && this.jugando && !this.tactil) this.borde(dt); this.tipT += dt; if (!alto) c.paso(dt, this.jugando); this.eventos(); this.salidas(); c.m.render(dt); this.hud.pinta(c.h, this, dt); this.hud.nodo.style.opacity = this.jugando ? '1' : '0'; if (this.jugando !== this.enCampo) { this.enCampo = this.jugando; this.snd.campo(this.jugando); }
    const e = this.c.m.hora; this.snd.world(g.season, ((e + 24 - 6) % 24) / 24 * .9, g.s.era, !!c.jefe && this.jugando, dt, c.m.w.viento, c.m.w.lluvia, Object.assign(c.entorno, { campo: this.jugando })); this.resol(dt); if ((this.acc += dt) > .5) { this.acc = 0; g.checkAch(); this.tips(); this.descubre(); const cj = c.h.cort > 0; if (cj !== this.cortijo) { this.cortijo = cj; } } if ((this.uiT += dt) > (this.tab ? .25 : .5)) { this.uiT = 0; this.bump(); } if ((this.sav += dt) > 12) { this.sav = 0; this.save(); }
  };
  /** ajusta la resolución para sostener la fluidez */
  private resol(dt: number) { const m = this.c.m; if (this.tipT < 3) return; if (this.ms > 24) this.lento += dt * (this.ms > 45 ? 2.5 : 1); else this.lento = Math.max(0, this.lento - dt * 2); if (this.ms < 13.5) this.rap += dt; else this.rap = 0; if (this.lento > 2.5) { this.lento = 0; const mn = this.opts.q === 'baja' ? .7 : Math.max(.55, .5 / CAL[this.opts.q as Calidad].esc); if (m.escala > mn + .01) { m.escala = Math.max(mn, m.escala - (this.ms > 45 ? .22 : .12)); this.size(); } else { const o = ['ultra', 'alta', 'media', 'baja'], i = o.indexOf(this.opts.q); if (i < 3) { this.opts.q = o[i + 1]; m.escala = .8; this.applyOpts(); this.toast({ title: 'Bajo la calidad gráfica', txt: 'Iba a tirones. Puedes cambiarla en Ajustes.' }); } } } if (this.rap > 8 && m.escala < 1) { this.rap = 0; m.escala = Math.min(1, m.escala + .08); this.size(); } }
  private pt = 0;
  /** portada: la caída de la tarde en el río, con unos venados recortados en la otra orilla */
  private venados: Bicho[] = [];
  private postal(dt: number) { const c = this.c, m = c.m, t = this.pt += dt; m.arma = null; m.hora = 18.36 + Math.sin(t * .012) * .12; m.est = this.g.season; Object.assign(m.obj, { nubes: .46, niebla: .10, lluvia: 0, viento: .16 }); if (t === dt) Object.assign(m.w, m.obj); m.tiempo(dt); const x = -573 - Math.sin(t * .021) * 1.6, z = 45 - Math.sin(t * .017) * 5; m.cam.position.set(x, 3.05 + Math.sin(t * .19) * .06, z); m.cam.rotation.order = 'YXZ'; m.cam.rotation.set(.055, 1.62 + Math.sin(t * .031) * .05, 0); m.cam.fov = innerWidth < innerHeight ? 58 : 40; m.cam.updateProjectionMatrix(); U.uYo.value.z = 0;
    if (!this.venados.length) for (const [zz, macho, ru] of [[31.6, true, .5], [28.4, false, -.35], [25.6, false, 2.6]] as const) { let xx = -606; while (xx > -640 && altitud(xx, zz) < AGUA + 2.45) xx -= .25; const b = c.f.crea('ciervo', xx - .8, zz, -77, { macho }); b.rumbo = ru; b.t = zz; this.venados.push(b); }
    const pos = this.venados.map(b => [b.x, b.z, b.rumbo]); c.fuera(dt, this.venados); this.venados.forEach((b, i) => { [b.x, b.z, b.rumbo] = pos[i]; b.y = altitud(b.x, b.z); b.est = 'calma'; b.al = b.v = b.vel = 0; b.gesto = Math.sin(t * .23 + i * 2.1) > -.2 ? i ? 'pie' : 'alerta' : 'come'; }); }
  private eventos() {
    const g = this.g, c = this.c; for (const e of c.ev.splice(0)) switch (e.t) {
      case 'aviso': if (c.lan.act && e.n === 'Pieza abatida') break; this.toast({ icon: e.icon, title: e.n, txt: e.txt, cls: e.cls }); if (/^Huella|^Excre|^Encame|^Tierra|Sangre|sangre/.test((e.txt ?? '') + e.n)) this.leidas++; break;
      case 'cobro': { const r = g.cobrar(e.l); this.snd.play(r.med >= 3 ? 'victoria' : e.l.limpio ? 'limpio' : 'cobro'); /* lo que trae el perro no corta la caza, salvo que sea para enmarcar */ if (e.perro && r.med < 3 && !r.primera) { this.toast({ icon: e.l.esp, title: `El perro te trae: ${SP[e.l.esp].name.toLowerCase()}`, txt: `+${mon(g, r.v)}${r.med ? `, medalla de ${MED[r.med]}` : ''}${r.enc.length ? '. Encargo cumplido' : ''}${r.cupo ? '' : '. Fuera de cupo'}`, cls: r.med ? 'logro' : undefined }); this.save(); break; } this.modal = { k: 'cobro', c: r, l: e.l, t: e.parte }; if (e.leyenda) this.leyenda = true; this.suelta(); this.save(); this.bump(); break; }
      case 'visto': { const p = PROTECTED.find(p => p.id === e.id)!; const r = g.see(e.id); g.observa(e.id); this.toast({ icon: e.id, title: p.name, txt: r.first ? `Primera vez que lo ves. +${fmt(r.n)} de saber` : `+${fmt(r.n)} de saber`, cls: 'ver' }); this.snd.play('saber'); break; }
      case 'cortijo': this.go('valle'); break; case 'sitio': this.modal = { k: 'modo', id: e.id }; this.suelta(); this.snd.play('hoja', .6); this.bump(); break; case 'jornada': { const p = g.jornada(e.j); this.snd.play(p.med >= 3 ? 'victoria' : p.med ? 'limpio' : 'cobro'); this.modal = { k: 'jornada', j: e.j, p }; this.suelta(); this.save(); g.checkAch(); this.bump(); break; } case 'caido': this.modal = { k: 'caido' }; g.s.coin *= .9; this.suelta(); this.bump(); break;
      case 'furtivo': { const m = g.furtivo(); this.toast({ icon: e.id, title: g.s.era === 7 ? 'Especie protegida' : 'Esa no se caza', txt: g.s.era === 7 ? `El Seprona te multa con ${mon(g, m)} y pierdes la racha.` : `Los tuyos te lo reprochan: pierdes ${mon(g, m)}.`, cls: 'mal' }); this.snd.play('error'); break; }
      case 'herida': this.hud.golpe(VITAL.has(e.org)); if (!c.lan.act && !c.h.parte) this.toast({ title: `Tocado: ${ORG[e.org as 'corazon'].n.toLowerCase()}`, txt: `A ${Math.round(e.d)} m. ${ORG[e.org as 'corazon'].rastro}.` }); break; case 'fallo': if (!c.lan.act) g.s.streak = 0; if (e.txt) this.hud.falla(e.txt); break;
    }
  }
  leyenda = false; private enCampo = false;
  private salidas() {
    const g = this.g; for (const o of g.out.splice(0)) switch (o.t) {
      case 'ach': { const a = ACHS.find(a => a.id === o.id)!; g.s.duros += 5; this.toast({ icon: 'p_monedas', title: a.name, txt: a.txt, cls: 'logro' }); window.aljarafe?.achieve(o.id); this.snd.play('logro', .7); break; }
      case 'medal': break; case 'first': break; case 'enc': this.toast({ icon: 'p_monedas', title: 'Encargo cumplido', txt: `${encTxt(o.e)}. +${mon(g, o.v)} y ${o.e.duros} duros${o.e.skin ? `, y el acabado ${SB[o.e.skin].n}` : ''}.`, cls: 'logro' }); this.snd.play('campana', .6); break;
      case 'event': this.ev = EVENTS.find(e => e.id === o.id) ?? null; if (this.ev && !this.tab) this.toast({ title: 'Tienes un recado', txt: `${this.ev.name}. Míralo en el cuaderno.` }); break; case 'season': this.toast({ title: SEASONS[o.s], txt: 'Cupo nuevo y mercado nuevo.' }); this.snd.play('campana', .5); break; default: break;
    }
  }
  private ausente(sec: number) { const r = this.g.offline(sec); if (r && !this.modal) { this.modal = { k: 'fuera', ...r }; this.suelta(); } }
  private tips() { if (this.tip?.done(this)) { this.g.s.tips.push(this.tip.id); this.tip = null; this.tipT = 0; } if (!this.tip) { const t = TIPS.find(t => { if (this.g.s.tips.includes(t.id)) return false; if (t.done(this)) { if (t.id !== 'viento' && t.id !== 'lupa' && t.id !== 'cerca') this.g.s.tips.push(t.id); else return true; return false; } return t.on(this); }) ?? null; if (t) { this.tip = t; this.tipT = 0; } } }
  skipTip() { if (this.tip) { this.g.s.tips.push(this.tip.id); this.tip = null; } }
  toast(t: Omit<Toast, 'id'>) { const x = { ...t, id: TID++ }; this.toasts.push(x); if (this.toasts.length > 4) this.toasts.shift(); setTimeout(() => { this.toasts = this.toasts.filter(q => q !== x); this.bump(); }, 5200); this.bump(); }
  // ── navegación ──
  enter() { this.snd.unlock(); this.started = true; { const f = this.c.f; f.bichos = f.bichos.filter(b => !this.venados.includes(b)); } const g = this.g; const l = g.s.last; if (l && g.s.t > 5) this.ausente((Date.now() - l) / 1000); if (g.s.intro < g.s.era) this.modal = { k: 'era' }; if (this.jugando) this.captura(); this.tipT = 0; this.bump(); }
  go(t: Tab | null, tg = false) { if (this.modal) return; const a = this.tab; this.tab = tg && this.tab === t ? null : t; if (this.tab) { this.usos.add(this.tab); this.ultPestana = this.tab; this.suelta(); } else { this.captura(); this.c.equipa(this.g.s.w); this.c.surte(); this.c.acabados(); this.c.ropa(); } if (a !== this.tab) this.snd.play('hoja', .6); this.bump(); }
  private tPausa = 0;
  pausa() { if (this.modal || this.tab) return; this.modal = { k: 'pausa' }; this.tPausa = performance.now(); this.suelta(); this.save(); this.bump(); }
  cierra() { this.modal = null; if (!this.tab) this.captura(); this.bump(); }
  act(ok: boolean, s = 'compra') { this.snd.play(ok ? s : 'error'); if (ok) { this.c.equipa(this.g.s.w); this.c.ropa(); this.g.checkAch(); } this.bump(); return ok; }
  choose(fx: string) { const t = this.g.event(fx); this.toast({ title: this.ev!.name, txt: t }); this.ev = null; this.snd.play('compra'); this.bump(); }
  /** tras ver la ficha de la pieza */
  cobrado() { if (this.leyenda) { this.leyenda = false; const sk = this.g.bossWin(); this.modal = { k: 'trofeo', skin: sk }; this.snd.play('victoria'); this.bump(); return; } this.cierra(); }
  startBoss() { if (this.c.jefe) return; this.c.lan.cierra(); this.c.sueltaJefe(); this.snd.play('cuerno'); this.toast({ icon: ERAS[this.g.s.era].boss.model, title: ERAS[this.g.s.era].boss.name, txt: 'La brújula marca dónde lo vieron por última vez. Busca sus huellas.' }); this.go(null); }
  closeEra() { this.g.s.intro = this.g.s.era; this.cierra(); this.snd.play('campana', .5); }
  private otra() { this.c.empieza(this.g); this.tab = null; this.ev = null; this.save(); }
  paso() { const fin = this.g.s.era === 7; this.g.nextEra(); this.otra(); this.modal = fin ? { k: 'fin' } : { k: 'era' }; this.snd.play('campana'); this.bump(); }
  relevo() { this.g.relevo(); this.otra(); this.modal = null; this.captura(); this.snd.play('campana'); this.bump(); }
  /** vuelve a casa, espera o duerme */
  descansa(h: number | null) { this.c.lan.cierra(); const g = this.g; this.espera = 1.6; this.tab = null; this.captura(); setTimeout(() => { if (h !== null) { g.esperar(h); this.c.j.vida = 1; } g.repon(); this.c.surte(); this.c.lleva(156, -50, .35); this.c.clima(true); this.c.m.hora = g.hora; }, 800); this.snd.play('hoja'); this.bump(); }
  private mPrev = -1; private mSalto: [number, number] | null = null;
  /** Chromium cuela a veces un movimiento falso de media ventana (al capturar el ratón y al recolocarlo): un tirón de verdad va creciendo, el falso sale de la nada */
  salto(dx: number, dy: number): boolean {
    const m = Math.hypot(dx, dy), p = this.mPrev; if (p < 0 && m > 60) { this.mPrev = 0; this.mSalto = [dx, dy]; return true; }
    if (m > 160) { const s = this.mSalto; if (s ? dx * s[0] + dy * s[1] < 0 : m > 8 * (Math.max(0, p) + 6)) { this.mSalto = s ? null : [dx, dy]; return true; } } this.mSalto = null; this.mPrev = m; return false;
  }
  /** apunta el paraje que se pisa por primera vez */
  private descubre() { if (!this.jugando) return; const j = this.c.j, S = this.g.s.sitios; for (const [n, x, z] of PARAJES) if (!S.includes(n) && Math.hypot(j.x - x, j.z - z) < 105) { S.push(n); this.toast({ title: `Has llegado: ${n}`, txt: 'Ya puedes volver aquí desde el plano del cuaderno.', cls: 'ver' }); this.snd.play('rastro', .7); } }
  /** vuelve a un paraje conocido: se tarda lo que cuesta andarlo */
  viaja(n: string) { const q = PARAJES.find(p => p[0] === n); if (!q || !this.g.s.sitios.includes(n) || this.espera) return; this.c.lan.cierra(); const g = this.g, d = Math.hypot(q[1] - this.c.j.x, q[2] - this.c.j.z); this.espera = 1.6; this.tab = null; this.captura(); setTimeout(() => { g.esperar((g.hora + Math.max(.15, d / 2600)) % 24); const [x, z] = n === 'Cortijo' ? [q[1], q[2]] : pisable(q[1], q[2]); this.c.lleva(x, z, q[3]); this.c.clima(true); this.c.m.hora = g.hora; }, 800); this.snd.play('paso-camino'); this.bump(); }
  // ── modalidades ──
  /** lleva al cazador al sitio y arranca la jornada */
  modo(id: ModoId) {
    if (this.espera) return; const g = this.g, m = MB2[id]; this.c.accion('fuego', false); this.espera = 1.6; this.tab = null; this.modal = null; this.captura(); setTimeout(() => { const h = g.hora, [a, b] = m.vent; if (h < a || h > b) g.esperar(Math.min(23.4, m.hora)); this.c.lan.empieza(id); this.c.m.hora = this.c.lan.act!.hora; }, 800); this.snd.play('hoja'); this.bump();
  }
  /** deja la jornada y vuelve al campo abierto */
  finModo(otra = false) { const id = this.c.lan.act?.m.id; if (otra && id) { this.c.lan.cierra(); this.modo(id); return; } this.espera = 1.6; this.modal = null; this.captura(); setTimeout(() => { this.c.lan.cierra(); this.c.m.hora = this.g.hora; }, 800); this.snd.play('hoja'); this.bump(); }
  /** desde la pausa: se recoge y se cuenta lo que haya */
  dejaModo() { this.modal = null; this.c.lan.termina(); this.captura(); this.bump(); }
  caido() { this.modal = null; this.descansa(this.g.hora < 15 ? 17 : 7); this.c.j.vida = 1; }
  // ── entrada ──
  /** El ratón es del juego mientras se caza. Si el sistema lo niega (pasa al pulsar Escape deprisa o al volver de otra ventana) se vuelve a pedir hasta tenerlo; nunca se deja el cursor suelto en plena partida */
  private captura() { if (this.tactil || !this.started) return; this.quiere = true; this.tFalta = 0; this.suelto = false; this.tPide = -1e9; this.pideRaton(); }
  private pideRaton() { if (!this.quiere || this.bloq || this.pide || this.libre) return; this.tPide = performance.now(); if (window.aljarafe) window.aljarafe.raton(); else this.bloquea(); }
  private bloquea = () => {
    if (!this.quiere || this.bloq || this.pide) return; const cv = this.cv as any; if (!cv.requestPointerLock) { this.libre = true; return; }
    const mal = (e: any) => { this.pide = false; if (e?.name === 'NotSupportedError' && this.crudo) { this.crudo = false; this.tPide = -1e9; } else if (!window.aljarafe && (e?.name === 'NotSupportedError' || /sandbox/i.test(e?.message ?? '') || (e?.name === 'SecurityError' && ++this.vetos > 24))) this.libre = true; };
    this.pide = true; try { const r = cv.requestPointerLock(this.crudo ? { unadjustedMovement: true } : undefined); if (r?.then) r.then(() => { this.pide = false; }, mal); else setTimeout(() => { this.pide = false; }, 200); } catch (e) { mal(e); }
  };
  /** clic en el aviso de «haz clic para seguir» */
  retoma() { this.captura(); this.bump(); }
  /** desde la pausa: abre el cuaderno por esa página */
  abre(t: Tab) { this.modal = null; this.go(t); }
  get parado() { return this.suelto || this.modal?.k === 'pausa' || (!!this.c?.lan?.act && (!!this.modal || !!this.tab)); }
  private vigila(dt: number) {
    const falta = this.jugando && this.quiere && !this.bloq && !this.libre && !this.tactil && performance.now() - this.tMando > 4000; if (!falta) { this.tFalta = 0; if (this.suelto) { this.suelto = false; this.bump(); } return; }
    this.tFalta += dt; const foco = document.hasFocus(); if (foco && performance.now() - this.tPide > 140 && (window.aljarafe || (navigator as any).userActivation?.isActive)) this.pideRaton(); const s = !foco || this.tFalta > (window.aljarafe || (navigator as any).userActivation?.isActive ? 2.6 : .25); if (s !== this.suelto) { this.suelto = s; this.bump(); }
  }
  private suelta() { this.quiere = false; this.suelto = false; if (document.pointerLockElement) document.exitPointerLock(); this.c.j.pul.clear(); this.c.accion('fuego', false); this.c.accion('mira', false); }
  private borde(dt: number) { const w = innerWidth, h = innerHeight; const e = (v: number, m: number) => v < m * .12 ? -(1 - v / (m * .12)) : v > m * .88 ? (v - m * .88) / (m * .12) : 0; this.c.j.mira(e(this.mx, w) * 900 * dt, e(this.my, h) * 420 * dt * (this.opts.invY ? -1 : 1), this.c.m.cam.fov); }
  /** girar la vista con el dedo */
  gira(dx: number, dy: number) { this.c.j.mira(dx * 2.4, dy * 2.4 * (this.opts.invY ? -1 : 1), this.c.m.cam.fov, this.c.apunta); }
  /** aviso de la versión instalable, en la portada */
  web = '';
  hace(a: Accion, on: boolean) { if (!this.jugando) return; if (on) this.usos.add(a); if (a === 'mira' && this.opts.fija && !this.tactil) { if (on) this.c.accion('mira', !this.c.apunta); return; } this.c.accion(a, on); if (a === 'reclamo+' && on) { this.opts.voz = this.c.voz; store.set('opts', JSON.stringify(this.opts)); } if (a === 'seguir' && on) { this.opts.segui = this.c.sigueModo; store.set('opts', JSON.stringify(this.opts)); } }
  private bind() {
    const cv = this.cv; addEventListener('resize', this.size); new ResizeObserver(this.size).observe(cv.parentElement!);
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === cv; this.pide = false; if (l) { this.bloq = true; this.vetos = 0; this.libre = false; this.tBloq = performance.now(); this.mPrev = -1; this.mSalto = null; if (!this.quiere) document.exitPointerLock(); } else if (this.bloq) { this.bloq = false; this.c.j.pul.clear(); this.c.accion('fuego', false); this.c.accion('mira', false); if (this.jugando && this.quiere) { const f = document.hasFocus(); /* dado y quitado en el acto: no es la persona, es el sistema, que lo suelta por el Escape con el que se vuelve de la pausa. Se pide otra vez */ if (f && performance.now() - this.tBloq < 450) { this.tFalta = 0; this.tPide = performance.now(); } else if (f) this.pausa(); else this.suelto = true; this.bump(); } } }); document.addEventListener('pointerlockerror', () => { this.pide = false; }); (window as any).__raton = this.bloquea; addEventListener('focus', () => { this.tPide = -1e9; });
    addEventListener('mousemove', e => { this.mx = e.clientX; this.my = e.clientY; if (!this.jugando || this.tactil || this.suelto || performance.now() - this.tBloq < 60) return; { const dx = e.movementX, dy = e.movementY; if (this.salto(dx, dy)) return; this.c.j.mira(dx, dy * (this.opts.invY ? -1 : 1), this.c.m.cam.fov, this.c.apunta); this.c.va.guiX += dx * .00022; this.c.va.guiY += dy * .00022; } });
    cv.addEventListener('mousedown', e => { if (!this.jugando || this.tactil) return; if (!this.bloq && !this.libre) { this.captura(); return; } e.preventDefault(); if (e.button === 0) this.hace('fuego', true); else if (e.button === 2) this.hace('mira', true); else if (e.button === 1) this.hace('lupa', true); }); addEventListener('mouseup', e => { if (e.button === 0) this.c.accion('fuego', false); else if (e.button === 2 && !this.opts.fija) this.c.accion('mira', false); }); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { if (this.jugando && !this.c.apunta) this.hace(e.deltaY > 0 ? 'arma+' : 'arma-', true); }, { passive: true });
    addEventListener('keydown', e => { if (!this.started || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea,select')) return; if (e.code === 'F11') { if (window.aljarafe) window.aljarafe.fullscreen(); return; } if (this.jugando) { if (this.c.lan.act && /^Digit/.test(e.code)) return; if (e.code === 'Escape') { e.preventDefault(); this.pausa(); return; } if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); this.go(this.ultPestana); return; } if (e.code === 'KeyM') { this.go('valle'); return; } const n = /^Digit([1-9])$/.exec(e.code); if (n) { const L = Object.keys(this.g.s.wl), w = L[+n[1] - 1]; if (w) { this.g.s.w = w; this.c.equipa(w); } return; } const a = TECLAS[e.code]; if (a) { e.preventDefault(); if (e.repeat) return; this.hace(a, true); } return; }
      if (this.modal) { if (e.code === 'Tab') { return; } if (this.modal.k === 'pausa') { if (e.code === 'Escape' && performance.now() - this.tPausa > 250) this.cierra(); return; } if (e.code === 'Escape' && ['relevo', 'borrar', 'paso', 'fuera', 'cobro', 'modo', 'jornada'].includes(this.modal.k)) { if (this.modal.k === 'cobro') this.cobrado(); else if (this.modal.k === 'jornada') this.finModo(); else this.cierra(); } else if ((e.code === 'KeyE' || e.code === 'Space') && this.modal.k === 'cobro' && !(e.target as HTMLElement).matches?.('button')) this.cobrado(); return; } if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); this.go(null); return; } const n = e.key === '0' ? 10 : +e.key; if (n >= 1 && n <= 10) this.go(TABS[n - 1]); else if (e.key === 'b') { this.buy = this.buy === 1 ? 10 : this.buy === 10 ? 0 : 1; this.bump(); } });
    addEventListener('keyup', e => { const a = TECLAS[e.code]; if (a) this.c.accion(a, false); }); /* iOS duerme el sonido tras una llamada y solo deja despertarlo al levantar el dedo */ for (const n of ['pointerdown', 'pointerup', 'touchend']) addEventListener(n, () => { if (this.started) this.snd.unlock(); }); addEventListener('blur', () => { this.c.j.pul.clear(); this.c.accion('fuego', false); this.c.accion('mira', false); }); document.addEventListener('visibilitychange', () => { this.snd.hush(document.hidden); if (document.hidden) this.save(); this.last = performance.now(); }); addEventListener('pagehide', () => this.save());
    // táctil: mitad izquierda anda, mitad derecha mira
    // portátiles con pantalla táctil: manda lo último que se haya usado, y tocar la pantalla no deja muerto el ratón
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.tactil) { this.tactil = true; this.bump(); } }, true); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && this.tactil && (e.movementX || e.movementY)) { this.tactil = false; this.c.j.jx = this.c.j.jz = 0; this.bump(); } }, true);
    const T = new Map<number, { x: number; y: number; lx: number; ly: number; izq: boolean }>(); cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; if (!this.jugando) return; T.set(e.pointerId, { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, izq: e.clientX < innerWidth * .42 }); }); cv.addEventListener('pointermove', e => { const t = T.get(e.pointerId); if (!t) return; if (t.izq) { this.c.j.jx = clamp((e.clientX - t.x) / 60, -1, 1); this.c.j.jz = clamp((e.clientY - t.y) / 60, -1, 1); const co = this.c.j.jz < -.98; if (co !== this.c.j.pul.has('corre')) this.c.accion('corre', co); } else { this.gira(e.clientX - t.lx, e.clientY - t.ly); t.lx = e.clientX; t.ly = e.clientY; } }); const fin = (e: PointerEvent) => { const t = T.get(e.pointerId); if (t?.izq) { this.c.j.jx = this.c.j.jz = 0; this.c.accion('corre', false); } T.delete(e.pointerId); }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
  }
  /** mando: pensado también para Steam Deck */
  private mandoOn = false;
  private mando(dt: number) {
    const p = navigator.getGamepads?.().find(q => q?.connected && q.mapping === 'standard'); if (!p) return; const z = (v: number) => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84; const [lx, ly, rx, ry] = p.axes.map(z); if (this.jugando) { const k = 760 * dt; if (rx || ry) this.c.j.mira(rx * Math.abs(rx) * k, ry * Math.abs(ry) * k * .7 * (this.opts.invY ? -1 : 1), this.c.m.cam.fov, this.c.apunta); if (lx || ly || this.mandoOn) { this.c.j.jx = lx; this.c.j.jz = ly; this.mandoOn = !!(lx || ly); } }
    if (p.buttons.some(b => b.pressed) || p.axes.some(v => Math.abs(v) > .3)) this.tMando = performance.now(); const B: [number, () => void, (() => void)?][] = [[7, () => this.hace('fuego', true), () => this.c.accion('fuego', false)], [6, () => this.hace('mira', true), () => { if (!this.opts.fija) this.c.accion('mira', false); }], [0, () => this.modal?.k === 'cobro' ? this.cobrado() : this.hace('salta', true), () => this.c.accion('salta', false)], [1, () => this.tab ? this.go(null) : this.hace('agacha', true)], [2, () => this.c.h.aviso ? this.hace('usa', true) : this.hace('recarga', true)], [3, () => this.hace('arma+', true)], [4, () => this.hace('lupa', true)], [5, () => this.hace('rastro', true)], [10, () => this.hace('corre', true), () => this.c.accion('corre', false)], [11, () => this.hace('tumba', true)], [12, () => this.hace('perro', true)], [13, () => this.hace('municion', true)], [15, () => this.hace('reclamo', true)], [14, () => this.hace('reclamo+', true)], [9, () => this.modal?.k === 'pausa' ? this.cierra() : this.tab ? this.go(null) : this.pausa()], [8, () => this.go(this.tab ? null : 'valle')]];
    for (const [i, on, off] of B) { const v = !!p.buttons[i] && p.buttons[i].value > .35; if (v && !this.pad[i]) on(); if (!v && this.pad[i]) off?.(); this.pad[i] = v; }
  }
  jefeN() { return ERAS[this.g.s.era].boss.name; }
  /** nombres de las armas que se llevan, en el orden de las teclas */
  armas() { return Object.keys(this.g.s.wl).slice(0, 9).map(w => WEAPONS.find(q => q.id === w)?.name ?? w); }
  arma() { const a = this.c.arma; return { n: WEAPONS.find(w => w.id === a.id)?.name ?? '', alc: this.c.ef.alc, fuego: a.tipo === 'escopeta' || a.tipo === 'rifle' }; }
  // ── guardado ──
  save() { store.save(this.g.save()); }
  private use(g: Game) { g.neighbours = this.g.neighbours; this.g = g; g.refresh(); this.c.empieza(g); this.tab = null; this.modal = null; this.ev = null; this.tip = null; this.save(); }
  exportar() { return btoa(unescape(encodeURIComponent(this.g.save()))); }
  importar(t: string): boolean { try { const j = t.trim().startsWith('{') ? t : decodeURIComponent(escape(atob(t.trim()))); const g = Game.load(j); if (!g) return false; this.use(g); this.captura(); this.bump(); return true; } catch { return false; } }
  borrar() { this.use(new Game(fresh())); this.modal = { k: 'era' }; this.leidas = 0; this.usos.clear(); this.bump(); }
}
export { MED, MODOS, NOM, RAREZA, SP, WEAPONS, METHODS, dur };
