// Simulación pura: sin DOM ni gráficos, para poder probarla y equilibrarla con un bot.
import { ERAS, EVENTS, FINCAS, GROUPS, HABITATS, KIN, METHODS, PROTECTED, SP, SPECIES, TECHS, TOWNS, WEAPONS, type Fx, type Group, type HabId, type Species } from './data';
import { ACHS } from './logros';
import { nuevoEncargo, cumple, type Encargo } from './encargos';
import { MB2, MODOS, enSuTiempo, medModo, type Jornada, type MarcaModo, type ModoId, type PagaJornada } from './modos';
import { SB, precio, puesto, reventa, sirve } from './skins';
import { AV, AVIOS, BASE, MU, munsDe, type AvioId, type Municion } from './municion';
/** Una estación es un día de juego: veinte minutos de reloj */
export const SEASON_LEN = 1200; export const SEASONS = ['Primavera', 'Verano', 'Otoño', 'Invierno'];
export const SAVE_V = 3;
/** Hora del día (0 a 24) dentro de la estación: el día es largo y la noche pasa deprisa */
export const hora = (d: number) => d < .84 ? 6 + d / .84 * 15 : (21 + (d - .84) / .16 * 9) % 24;
export const horaInv = (h: number) => h >= 6 && h < 21 ? (h - 6) / 15 * .84 : .84 + ((h + 24 - 21) % 24) / 9 * .16;
/** Piezas por estación que el valle da sin resentirse */
export const CUPO: Record<Group, number> = { menor: 12, pluma: 14, mayor: 4, agua: 8 };
export interface Lance { esp: string; nota: number; med: number; peso: number; limpio: boolean; oculto: boolean; tiros: number; dist: number; clase: boolean; tinte: number; seguido: boolean; arma: string; organo: string; /** no dio un paso */ fulmin?: boolean; mun?: string }
export interface Cobro { v: number; min: number; partes: { n: string; x: number }[]; piel: number; saber: number; duros: number; med: number; record: boolean; primera: boolean; cupo: boolean; enc: Encargo[] }
export interface Record1 { nota: number; peso: number; dist: number; arma: string }
const XMED = [1, 1.5, 2.2, 4, 8], DMED = [0, 3, 8, 24, 80];
export interface State {
  v: number; t: number; clock: number; era: number; maxEra: number; coin: number; piel: number; saber: number; linaje: number; linajeTot: number; run: number; eraTot: number; allTot: number; relevos: number; bossDone: boolean; finals: number;
  m: Record<string, number>; h: Record<string, number>; w: string; wl: Record<string, number>; pop: Record<Group, number>; press: Record<Group, number>; tech: string[]; kin: Record<string, number>; towns: string[]; fincas: Record<string, { k: string; l: number }>; trophies: string[];
  caught: Record<string, number>; medals: Record<string, number>; seen: Record<string, number>; ach: string[]; clicks: number; clean: number; rastros: number; streak: number; bestStreak: number; events: number; buffs: { id: string; t: number; d: number }[]; nextEv: number; nextRastro: number; last: number; intro: number; tips: string[];
  cupo: Record<Group, number>; enc: Encargo[]; encN: number; duros: number; sk: Record<string, number>; eqA: Record<string, string>; eqR: string; comprado: string[]; rec: Record<string, Record1>; pos: [number, number, number] | null; km: number; tiros: number; lejos: number; cobradas: number; /** parajes ya pisados: se puede volver a ellos desde el plano */ sitios: string[]; /** marcas de cada modalidad */ modos: Record<string, MarcaModo>; /** munición que se lleva encima */ mun: Record<string, number>; /** la que va en cada arma */ munEn: Record<string, string>; /** avíos comprados y su nivel */ eq: Record<string, number>; /** flechas y lanzas recogidas */ recogidas: number; /** la presión de caza se ajusta sola */ auto: boolean; /** el capataz reinvierte solo */ capataz: boolean;
}
export const fresh = (): State => ({
  v: SAVE_V, t: 0, clock: SEASON_LEN * .16, era: 0, maxEra: 0, coin: 0, piel: 0, saber: 0, linaje: 0, linajeTot: 0, run: 0, eraTot: 0, allTot: 0, relevos: 0, bossDone: false, finals: 0, m: {}, h: { matorral: 1 }, w: 'piedra', wl: { piedra: 1 }, pop: { menor: 1, pluma: 1, mayor: 1, agua: 1 }, press: { menor: 1, pluma: 1, mayor: 1, agua: 1 }, tech: [], kin: {}, towns: [], fincas: {}, trophies: [],
  caught: {}, medals: {}, seen: {}, ach: [], clicks: 0, clean: 0, rastros: 0, streak: 0, bestStreak: 0, events: 0, buffs: [], nextEv: 420, nextRastro: 75, last: 0, intro: -1, tips: [],
  cupo: { ...CUPO }, enc: [], encN: 0, duros: 20, sk: { lana: 1 }, eqA: {}, eqR: 'lana', comprado: [], rec: {}, pos: null, km: 0, tiros: 0, lejos: 0, cobradas: 0, sitios: ['Cortijo'], modos: {}, mun: {}, munEn: {}, eq: {}, recogidas: 0, auto: true, capataz: false,
});
const TB = Object.fromEntries(TECHS.map(t => [t.id, t])), MB = Object.fromEntries(METHODS.map(m => [m.id, m])), HB = Object.fromEntries(HABITATS.map(h => [h.id, h])), WB = Object.fromEntries(WEAPONS.map(w => [w.id, w])), KB = Object.fromEntries(KIN.map(k => [k.id, k])), TWB = Object.fromEntries(TOWNS.map(t => [t.id, t]));
export { HB, KB, MB, TB, TWB, WB };
const env = (k: string) => ((globalThis as any).process?.env?.[k] as string | undefined)?.split(',').map(Number);
const CR = +((globalThis as any).process?.env?.CR ?? 10.8);
const tierCost = (t: number) => 14 * Math.pow(CR, t), tierPow = (t: number) => .115 * Math.pow(5.75, t);
/** Rendimiento de base de la cuadrilla en cada era, en la moneda de esa era. Baja mientras suben saberes, términos, trofeos y linaje, para que cada era empiece con brío y acabe por encima de la anterior. Medido con tools/balance.ts */
export const REND = env('REND') ?? [3.5, .36, .041, .0047, .0026, .0009, .00012, .0000024];
/** Parte de lo que gana la cuadrilla en un minuto que se suma a lo que vale un minuto de caza */
const PARTE = env('PARTE') ?? [.18, .14, .11, .08, .055, .045, .035, .018];
/** valor de la moneda de una era respecto a la primera */
export const escala = (era: number) => Math.pow(CR, era * 4);
const MI = Object.fromEntries(METHODS.map((m, i) => [m.id, i]));
/** Dinero que pide cada era, en su moneda */
export const META = env('META') ?? [6e5, 1.2e8, 1e9, 2e9, 3e10, 2.5e12, 5e12, 2e13];
export const eraGoal = (e: number) => META[e] * escala(e);
const SKINS4 = Object.values(SB).filter(k => k.r >= 3).map(k => k.id);
/** Población mínima: esquilmar deja el campo criando a un 40 % del óptimo */
export const FLOOR = .12;
const mile = (n: number) => { let x = 1; for (const k of [10, 25, 50, 75, 100, 150, 200, 250, 300, 400]) if (n >= k) x *= 2; return x; };
export const nextMile = (n: number) => [10, 25, 50, 75, 100, 150, 200, 250, 300, 400].find(k => k > n);

const MAYOR = ['azagaya', 'arco', 'jabalina', 'compuesto', 'venablo', 'arcus', 'azcona', 'ballesta', 'chispa', 'piston', 'paralela', 'superpuesta', 'rifle'];
export interface Mods { method: Record<string, number>; group: Record<Group, number>; all: number; land: number; hab: Record<string, number>; click: number; clean: number; r: number; cost: number; saber: number; veda: boolean; unlock: Set<Group>; rastro: number; offline: number; reload: number; piel: number; drought: boolean; secs: number }
export type Out = { t: 'ach'; id: string } | { t: 'medal'; sp: string; lvl: number } | { t: 'first'; sp: string } | { t: 'event'; id: string } | { t: 'enc'; e: Encargo; v: number } | { t: 'season'; s: number } | { t: 'log'; s: string };

export class Game {
  s: State; mods!: Mods; out: Out[] = []; rate = 0; gRate: Record<Group, number> = { menor: 0, pluma: 0, mayor: 0, agua: 0 }; popOpt: Record<Group, { P: number; K: number; opt: number; used: number }> = {} as any; rnd: () => number = Math.random; private seasonI = -1;
  constructor(s?: State) { this.s = s ?? fresh(); this.refresh(); this.step(0); this.llenaEnc(); this.repon(); }
  // ── estación ──
  get season() { return (this.s.clock / SEASON_LEN) % 4; } get day() { return (this.s.clock / SEASON_LEN) % 1; } get year() { return Math.floor(this.s.clock / SEASON_LEN / 4) + 1; }
  // ── modificadores ──
  refresh() {
    const s = this.s; const m: Mods = { method: {}, group: { menor: 1, pluma: 1, mayor: 1, agua: 1 }, all: 1, land: 1, hab: {}, click: 1, clean: 3, r: 1, cost: 1, saber: 1, veda: false, unlock: new Set(['menor']), rastro: 1, offline: 3, reload: 1, piel: 1, drought: false, secs: 1 }; m.veda = s.auto;
    const ap = (f: Fx) => { switch (f.k) { case 'method': m.method[f.id] = (m.method[f.id] ?? 1) * f.x; break; case 'group': m.group[f.g] *= f.x; break; case 'hab': m.hab[f.id] = (m.hab[f.id] ?? 1) * f.x; break; case 'unlock': m.unlock.add(f.g); break; case 'offline': m.offline += f.h; break; case 'drought': m.drought = true; break; case 'auto': break; default: m[f.k] *= f.x; } };
    for (const t of s.tech) TB[t]?.fx.forEach(ap); for (const t of s.towns) TWB[t]?.fx.forEach(ap);
    const k = (id: string) => s.kin[id] ?? 0; m.all *= Math.pow(1.2, k('sangre')); m.click *= Math.pow(1.35, k('pulso')); m.land *= Math.pow(1.2, k('tierra')); m.clean *= Math.pow(1.15, k('ojo')); m.saber *= Math.pow(1.25, k('memoria')); m.rastro *= Math.pow(1.15, k('olfato')); m.cost *= Math.pow(.96, k('cuadrilla')); m.offline += 3 * k('guarda'); if (k('veda')) m.r *= 1.25;
    m.all *= 1 + .02 * s.linajeTot; const T = (i: number) => s.trophies.includes('b' + i); if (T(0)) m.all *= 1.3; if (T(1)) m.group.mayor *= 1.6; if (T(2)) m.clean *= 1.5; if (T(3)) m.r *= 1.25; if (T(4)) m.cost *= .88; if (T(5)) { m.group.menor *= 1.6; m.group.pluma *= 1.6; } if (T(6)) m.all *= 2; if (T(7)) m.all *= 3;
    for (const [sp, l] of Object.entries(s.medals)) if (SP[sp]) m.group[SP[sp].g] *= [1, 1.03, 1.08, 1.18, 1.35][l] ?? 1; m.all *= 1 + .01 * s.ach.length; m.land *= 1 + .03 * Object.keys(s.seen).length;
    // museo: cada método prohibido aporta conocimiento en la era actual
    if (s.era === 7) m.all *= 1 + .08 * METHODS.filter(x => x.banned).length;
    for (const [t, f] of Object.entries(s.fincas)) { const b = this.fincaBonus(t); if (f.k === 'aceite') m.all *= 1 + b * .45; else if (f.k === 'reserva') m.land *= 1 + b; else m.group[f.k as Group] *= 1 + b; }
    m.land *= 1; this.mods = m;
  }
  neighbours: Record<string, string[]> = {};
  fincaBonus(t: string) { const f = this.s.fincas[t]; if (!f) return 0; const n = (this.neighbours[t] ?? []).filter(o => this.s.fincas[o]?.k === f.k).length; return .12 * f.l * (1 + n * (.2 + .1 * (this.s.kin.concordia ?? 0))); }
  fincaCost(l: number, t: string) { const owned = Object.values(this.s.fincas).reduce((a, f) => a + f.l, 0); void t; return tierCost(21.6) * Math.pow(2.7, owned) * Math.pow(1.12, l); }
  finca(t: string, k?: string) { const s = this.s; const f = s.fincas[t]; if (f && k) { if (f.k !== k) { f.k = k; this.refresh(); } return true; } const c = this.fincaCost(f?.l ?? 0, t); if (s.era < 5 || !s.towns.includes(t) || s.coin < c) return false; s.coin -= c; if (f) f.l++; else s.fincas[t] = { k: k ?? 'menor', l: 1 }; this.refresh(); return true; }
  // ── costes ──
  /** Escalón de precio de un oficio o de un campo. Lo de eras pasadas se pone al día: cuesta y rinde en la moneda de hoy, intercalado entre lo nuevo */
  mTier(id: string) { const m = MB[id], e = Math.max(this.s.era, m.era); return 4 * e + MI[id] % 4 + (e - m.era) / (e + 1); }
  hTier(id: string) { const t = HB[id].tier, k = Math.floor(t / 4), e = Math.max(this.s.era, k); return 4 * e + t - 4 * k + .8 * (e - k) / (e + 1); }
  mCost(id: string, n = 1) { const b = tierCost(this.mTier(id)) * this.mods.cost, o = this.s.m[id] ?? 0, g = 1.14; return b * Math.pow(g, o) * (Math.pow(g, n) - 1) / (g - 1); }
  hCost(id: string, n = 1) { const b = tierCost(this.hTier(id)) * 1.1 * this.mods.cost, o = (this.s.h[id] ?? 0) - (id === 'matorral' ? 1 : 0), g = 1.145; return b * Math.pow(g, o) * (Math.pow(g, n) - 1) / (g - 1); }
  maxBuy(kind: 'm' | 'h', id: string) { let n = 0; const f = (k: number) => kind === 'm' ? this.mCost(id, k) : this.hCost(id, k); while (n < 400 && f(n + 1) <= this.s.coin) n++; return n; }
  wCost(id: string) { const w = WB[id], l = this.s.wl[id] ?? 0; const b = tierCost(Math.max(-.4, w.tier)) * .16; return l === 0 ? b * 2.4 : b * Math.pow(1.62, l - 1); }
  wDmg(id: string) { return WB[id].dmg * Math.pow(1.28, Math.max(0, (this.s.wl[id] ?? 0) - 1)); }
  tCost(id: string) { const t = TWB[id]; const i = TOWNS.filter(x => x.era === t.era).indexOf(t); return tierCost(t.era * 4 + [1.1, 2.2, 3.4, 4.7][i]) * 5; }
  kCost(id: string) { const k = KB[id]; return Math.ceil(k.cost * Math.pow(k.grow, this.s.kin[id] ?? 0)); }
  banned(id: string) { return this.s.era === 7 && !!MB[id].banned; }
  /** del más barato al más caro; se ve hasta el siguiente que no tienes */
  shownMethods() { const s = this.s; const list = METHODS.filter(m => m.era <= s.era && !this.banned(m.id)).sort((a, b) => this.mTier(a.id) - this.mTier(b.id)); let last = -1; list.forEach((m, i) => { if ((s.m[m.id] ?? 0) > 0) last = i; }); return list.filter((m, i) => i <= last + 1 || s.run > tierCost(this.mTier(m.id)) * .25); }
  shownHabs() { const s = this.s; return HABITATS.filter(h => h.tier < s.era * 4 + 4 && ((s.h[h.id] ?? 0) > 0 || s.run > tierCost(this.hTier(h.id)) * .2 || this.hTier(h.id) < s.era * 4 + 1.6)).sort((a, b) => this.hTier(a.id) - this.hTier(b.id)); }
  // ── acciones ──
  buyM(id: string, n = 1) { const c = this.mCost(id, n); if (n < 1 || this.s.coin < c || MB[id].era > this.s.era || this.banned(id)) return false; this.s.coin -= c; this.s.m[id] = (this.s.m[id] ?? 0) + n; this.calc(); return true; }
  buyH(id: string, n = 1) { const c = this.hCost(id, n); if (n < 1 || this.s.coin < c) return false; const before = this.caps(); this.s.coin -= c; this.s.h[id] = (this.s.h[id] ?? 0) + n; const a = this.caps(); for (const g of GROUPS) if (a[g.id] > 0) this.s.pop[g.id] = Math.max(FLOOR, this.s.pop[g.id] * before[g.id] / a[g.id] * .55 + this.s.pop[g.id] * .45); this.calc(); return true; }
  buyW(id: string) { const c = this.wCost(id); if (this.s.piel < c || WB[id].era > this.s.era) return false; this.s.piel -= c; this.s.wl[id] = (this.s.wl[id] ?? 0) + 1; if (this.s.wl[id] === 1) { this.s.w = id; this.repon(1); } return true; }
  techOk(id: string) { const t = TB[id]; return t.era <= this.s.era && !this.s.tech.includes(id) && (!t.req?.length || t.req.some(r => this.s.tech.includes(r)) || (t.era === this.s.era && t.col === 0)); }
  buyT(id: string) { if (!this.techOk(id) || this.s.saber < TB[id].cost) return false; this.s.saber -= TB[id].cost; this.s.tech.push(id); this.refresh(); this.calc(); return true; }
  buyTown(id: string) { const c = this.tCost(id); if (this.s.towns.includes(id) || TWB[id].era > this.s.era || this.s.coin < c) return false; this.s.coin -= c; this.s.towns.push(id); this.refresh(); this.calc(); return true; }
  kinOk(id: string) { const k = KB[id]; return (this.s.kin[id] ?? 0) < k.max && (!k.req || (this.s.kin[k.req[0]] ?? 0) >= k.req[1]); }
  buyK(id: string) { const c = this.kCost(id); if (!this.kinOk(id) || this.s.linaje < c) return false; this.s.linaje -= c; this.s.kin[id] = (this.s.kin[id] ?? 0) + 1; this.refresh(); this.calc(); return true; }
  // ── producción ──
  /** con solera: un oficio rinde un 30 % más por cada era que lleva pasando de padres a hijos */
  private mPow(id: string, n: number) { return Math.pow(1.3, Math.max(0, this.s.era - MB[id].era)) * tierPow(this.mTier(id) - 4 * this.s.era) * n * mile(n) * (this.mods.method[id] ?? 1); }
  private hPow(id: string, n: number) { return tierPow(this.hTier(id) - 4 * this.s.era) * 60 * n * mile(n) * (this.mods.hab[id] ?? 1); }
  caps(): Record<Group, number> { const o = { menor: 0, pluma: 0, mayor: 0, agua: 0 }; for (const h of HABITATS) { const n = this.s.h[h.id] ?? 0; if (!n) continue; const p = this.hPow(h.id, n); for (const g in h.aff) o[g as Group] += p * h.aff[g as Group]!; } for (const g of GROUPS) o[g.id] = this.mods.unlock.has(g.id) ? (o[g.id] + 60) * this.mods.land * .06 / g.r : 0; return o; }
  power(): Record<Group, number> { const o = { menor: 0, pluma: 0, mayor: 0, agua: 0 }; const un = this.mods.unlock; for (const id in this.s.m) { const n = this.s.m[id]; if (!n || this.banned(id)) continue; const m = MB[id]; const p = this.mPow(id, n); let tot = 0; for (const g in m.g) if (un.has(g as Group)) tot += m.g[g as Group]!; if (!tot) continue; for (const g in m.g) if (un.has(g as Group)) o[g as Group] += p * m.g[g as Group]!; } return o; }
  /** Factor estacional de la cría de cada grupo */
  seasonR(g: Group) { const i = Math.floor(this.season); const b = [1.7, this.mods.drought ? 1 : .65, 1, .85][i]; return b * (g === 'agua' ? [.8, .6, 1.2, 1.7][i] : g === 'pluma' ? [1.1, 1, 1.15, .9][i] : 1); }
  /** lo que vale, en moneda de la era, una pieza de las que trae la cuadrilla */
  get rend() { return escala(this.s.era) * REND[this.s.era]; }
  /** Lo que se gana por segundo cuando el campo se asienta, sin contar sucesos pasajeros */
  regimen(P = this.power(), K = this.caps()) { let y = 0; for (const g of GROUPS) { const rk = g.r * this.mods.r * this.seasonR(g.id) * K[g.id]; if (rk <= 0) continue; const p = Math.min(P[g.id] * (this.mods.veda ? 1 : this.s.press[g.id]), this.mods.veda ? rk / 2 : rk * (1 - FLOOR)); y += p * (1 - p / rk) * this.mods.group[g.id]; } return y * this.mods.all * this.rend; }
  /** cuánto sube lo que ganas por segundo si compras esto */
  gana(kind: 'm' | 'h', id: string, n = 1) { const o = kind === 'm' ? this.s.m : this.s.h, b = o[id], y0 = this.regimen(); o[id] = (b ?? 0) + n; const y = this.regimen(); if (b === undefined) delete o[id]; else o[id] = b; return Math.max(0, y - y0); }
  /** cierto si la compra casi no rinde: al oficio le falta campo, o al campo oficio */
  frena(kind: 'm' | 'h', id: string, n = 1) { const o = kind === 'm' ? this.s.m : this.s.h, b = o[id], todo = { menor: 1e30, pluma: 1e30, mayor: 1e30, agua: 1e30 }, y = () => kind === 'm' ? this.regimen(this.power(), todo) : this.regimen(todo, this.caps()); const y0 = y(); o[id] = (b ?? 0) + n; const y1 = y(); if (b === undefined) delete o[id]; else o[id] = b; return this.gana(kind, id, n) <= (y1 - y0) * .03; }
  /** la compra que más sube por lo que cuesta, entre las que caben en el gasto */
  mejor(gasto = this.s.coin): { kind: 'm' | 'h'; id: string; c: number } | null {
    const s = this.s, un = this.mods.unlock, P0 = this.power(), K0 = this.caps(), y0 = this.regimen(P0, K0); let best: { kind: 'm' | 'h'; id: string; c: number } | null = null, v = 0;
    const ve = (kind: 'm' | 'h', id: string) => { const M = kind === 'm', c = M ? this.mCost(id) : this.hCost(id); if (c > gasto) return; const n = (M ? s.m : s.h)[id] ?? 0, f = M ? this.mPow(id, n + 1) - this.mPow(id, n) : this.hPow(id, n + 1) - this.hPow(id, n), N = { ...(M ? P0 : K0) }, w = M ? MB[id].g : HB[id].aff; for (const g of GROUPS) if (w[g.id] && un.has(g.id)) N[g.id] += f * w[g.id]! * (M ? 1 : this.mods.land * .06 / g.r); const y = (M ? this.regimen(N, K0) : this.regimen(P0, N)) - y0; if (y / c > v) { v = y / c; best = { kind, id, c }; } };
    for (const m of this.shownMethods()) ve('m', m.id); for (const h of this.shownHabs()) ve('h', h.id); return best;
  }
  /** gasta en lo que más renta, de uno en uno */
  invierte(gasto = this.s.coin, max = 300) { let n = 0; while (n < max) { const b = this.mejor(gasto); if (!b || !(b.kind === 'm' ? this.buyM(b.id) : this.buyH(b.id))) break; gasto -= b.c; n++; } return n; }
  calc() { const K = this.caps(), P = this.power(), U = this.rend; let tot = 0; for (const g of GROUPS) { const r = g.r * this.mods.r * this.seasonR(g.id), k = K[g.id], opt = r * k / 2; let p = P[g.id]; const want = this.mods.veda ? Math.min(1, p > 0 ? opt * 1.02 * (this.s.pop[g.id] > .5 ? 1.25 : .82) / p : 1) : this.s.press[g.id]; p *= want; this.popOpt[g.id] = { P: P[g.id], K: k, opt, used: want }; const b = this.s.pop[g.id]; const inc = Math.min(p * b, r * k * b * (1 - b) + k * (b - FLOOR) / 2); this.gRate[g.id] = inc * U * this.mods.group[g.id] * this.mods.all * this.buffMul('frenzy') * this.buffMul('plunder'); tot += this.gRate[g.id]; } this.rate = tot; return tot; }
  buffMul(id: string) { const b = this.s.buffs.find(x => x.id === id); return b ? ({ frenzy: 4, plunder: 2, click: 3, rastro: 5 } as Record<string, number>)[id] ?? 1 : 1; }
  buff(id: string, t: number) { const b = this.s.buffs.find(x => x.id === id); if (b) { b.t = Math.max(b.t, t); b.d = b.t; } else this.s.buffs.push({ id, t, d: t }); }
  earn(x: number) { this.s.coin += x; this.s.run += x; this.s.eraTot += x; this.s.allTot += x; }
  get saberRate() { return (.03 + .012 * this.s.tech.length) * this.mods.saber * (1 + this.s.era * .55); }
  species(todas = false): Species[] { return SPECIES.filter(s => this.s.era >= s.eras[0] && this.s.era <= s.eras[1] && (todas || this.mods.unlock.has(s.g))); }
  share(sp: Species) { const i = Math.floor(this.season); return sp.share * sp.season[i]; }
  private capT = 0;
  step(dt: number) {
    if (this.s.capataz && this.s.era > 0 && (this.capT += dt) >= 3) { this.capT = 0; this.invierte(this.s.coin * .5, 25); }
    const s = this.s; s.t += dt; s.clock += dt; const inc = this.calc();
    for (const g of GROUPS) { const o = this.popOpt[g.id]; if (o.K <= 0) { s.pop[g.id] = 1; continue; } const r = g.r * this.mods.r * this.seasonR(g.id); const b = s.pop[g.id]; const d = r * b * (1 - b) - o.P * o.used * b / o.K; s.pop[g.id] = Math.min(1, Math.max(FLOOR, b + d * dt)); }
    if (inc > 0) { this.earn(inc * dt); s.piel += inc * .05 * this.mods.piel * dt; const list = this.species(); for (const g of GROUPS) { const gr = list.filter(x => x.g === g.id); const w = gr.reduce((a, x) => a + this.share(x), 0); if (w > 0 && this.gRate[g.id] > 0) for (const x of gr) { const n = Math.pow(this.gRate[g.id], .55) * .12 * this.share(x) / w * dt; if (n > 0) s.caught[x.id] = (s.caught[x.id] ?? 0) + n; } } }
    s.saber += this.saberRate * dt; for (const b of s.buffs) b.t -= dt; if (s.buffs.some(b => b.t <= 0)) s.buffs = s.buffs.filter(b => b.t > 0);
    const si = Math.floor(this.season); if (si !== this.seasonI) { if (this.seasonI >= 0 && dt > 0) { this.out.push({ t: 'season', s: si }); this.estacion(); } this.seasonI = si; }
  }
  /** Reloj de sucesos: solo en juego activo */
  tickEvents(dt: number, busy: boolean) { const s = this.s; if (busy) return; if (s.tech.length >= 3 && (s.nextEv -= dt) <= 0) { s.nextEv = 330 + this.rnd() * 240; const l = EVENTS.filter(e => s.era >= e.from && s.era <= e.to); this.out.push({ t: 'event', id: l[Math.floor(this.rnd() * l.length)].id }); } }
  event(fx: string): string {
    const s = this.s; s.events++; const inc = Math.max(this.rate, 1 + s.run * .0004); switch (fx) {
      case 'heal': { const c = Math.min(s.coin, inc * 25); s.coin -= c; for (const g of GROUPS) s.pop[g.id] = 1; return 'El campo vuelve a estar lleno.'; } case 'plunder': this.buff('plunder', 60); for (const g of GROUPS) s.pop[g.id] = Math.max(s.pop[g.id], .9); return 'Un minuto a doble rendimiento.';
      case 'saber': case 'saber2': { const n = Math.round((fx === 'saber2' ? 60 : 32) * this.mods.saber * Math.pow(2.4, s.era)); s.saber += n; return `+${n} de saber`; } case 'click': this.buff('click', 420); return 'Durante siete minutos, cada pieza vale el triple.'; case 'frenzy': this.buff('frenzy', 30); return 'Treinta segundos con la cuadrilla a ×4.';
      case 'gold': this.earn(inc * 180); return 'Tres minutos de caza en la bolsa.'; case 'rastro': this.buff('rastro', 600); return 'Durante diez minutos, los rastros se ven de lejos.'; case 'gamble': if (this.rnd() < .5) { this.earn(inc * 300); return '¡Salió bien! Cinco minutos de caza de golpe.'; } s.coin *= .7; return 'Salió mal. Pierdes un 30 % de lo guardado.';
    } return '';
  }
  // ── caza en primera persona ──
  /** qué puede cazar el cazador con lo que tiene */
  armas() { const L = Object.keys(this.s.wl); return { mayor: L.some(w => MAYOR.includes(w)), lejos: L.some(w => !['piedra', 'azagaya', 'jabalina', 'venablo', 'azcona'].includes(w)) }; }
  pesos: (esp: string) => [number, number] = () => [1, 2];
  /** mejora del arma por su nivel y los saberes */
  tacto(id = this.s.w) { const l = Math.min(25, Math.max(0, (this.s.wl[id] ?? 1) - 1)); return { pulso: Math.pow(.945, l), carga: Math.pow(.97, l) * this.mods.reload, v: 1 + .008 * l, dano: 1 + .03 * l }; }
  minutos(val: number) { return 1.3 * Math.pow(val, 1.05); }
  /** lo que vale hoy un minuto de caza */
  porMinuto() { return tierCost(this.s.era * 4) * .8 + this.rate * 60 * PARTE[this.s.era]; }
  valor(l: Lance, conCupo: boolean) {
    const sp = SP[l.esp]; const partes: Cobro['partes'] = []; const X = (n: string, x: number) => { if (Math.abs(x - 1) > .005) partes.push({ n, x }); }; const min = this.minutos(sp.val);
    X(['', 'Medalla de bronce', 'Medalla de plata', 'Medalla de oro', 'Diamante'][l.med] || '', XMED[l.med]); if (l.limpio) X('Un solo tiro, limpio', 1 + .5 * Math.pow(this.mods.clean / 3, .7)); if (l.fulmin) X('Muerto en el sitio', 1.2); if (l.oculto) X('No te sintió', 1.25); if (l.dist > 30) X(`A ${Math.round(l.dist)} m`, 1 + Math.min(.5, (l.dist - 30) / 300)); if (!l.clase) X('Arma poco adecuada', .6); if (l.tiros > 2) X('Muchos impactos', .8); if (l.tinte) X(['', 'Pelaje oscuro', 'Albino', 'Pío'][l.tinte], [1, 2.5, 5, 3][l.tinte]); if (this.buffMul('click') > 1) X('Suceso', 3); if (!conCupo) X('Fuera de cupo', .2);
    const m = this.mods.click ** .35 * this.mods.secs; if (this.eq('morral')) X('Morral de cobro', 1 + .06 * this.eq('morral')); X('Oficio de cazador', m); return { min, partes, v: this.porMinuto() * min * partes.reduce((a, p) => a * p.x, 1) };
  }
  cobrar(l: Lance): Cobro {
    const s = this.s, sp = SP[l.esp], g = sp.g; const cupo = s.cupo[g] > 0; if (!cupo) l.med = 0; const { v, min, partes } = this.valor(l, cupo); const primera = !s.cobradas || !s.rec[l.esp]; s.clicks++; s.cobradas++; if (l.limpio) { s.clean++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); } else s.streak = 0; s.lejos = Math.max(s.lejos, l.dist);
    this.earn(v); const piel = v * .3 * this.mods.piel * (MU[l.mun ?? '']?.piel ?? 1); s.piel += piel; const saber = (l.limpio ? 1.5 : 1) * (4 + sp.val * 1.5) * XMED[l.med] ** .5 * this.mods.saber * Math.pow(1.85, s.era) * (primera ? 3 : 1); s.saber += saber; if (cupo) s.cupo[g]--; else s.pop[g] = Math.max(FLOOR, s.pop[g] - .06); s.caught[l.esp] = (s.caught[l.esp] ?? 0) + 1; if (primera) this.out.push({ t: 'first', sp: l.esp });
    let duros = DMED[l.med] + (primera ? 6 : 0) + (l.tinte ? 25 : 0); if (l.med > (s.medals[l.esp] ?? 0)) { s.medals[l.esp] = l.med; this.refresh(); this.out.push({ t: 'medal', sp: l.esp, lvl: l.med }); } const R = s.rec[l.esp]; const record = !R || l.nota > R.nota; if (record) s.rec[l.esp] = { nota: l.nota, peso: l.peso, dist: l.dist, arma: l.arma };
    const enc: Encargo[] = []; for (const e of [...s.enc]) if (cumple(e, l)) { e.k++; if (e.k >= e.n) { this.hecho(e); enc.push(e); } } if (l.seguido) s.rastros++; s.duros += duros; return { v, min, partes, piel, saber, duros, med: l.med, record: record && !!R, primera, cupo, enc };
  }
  // ── modalidades ──
  /** una jornada se cobra entera una vez por estación; las demás, a la cuarta parte */
  jornada(j: Jornada): PagaJornada {
    const s = this.s, m = MB2[j.id], p = Math.max(0, Math.round(j.puntos)), med = medModo(m, p), R = s.modos[j.id] ?? { n: 0, best: 0, med: 0, dia: -1, tot: 0 }; const partes: PagaJornada['partes'] = []; const X = (n: string, x: number) => { if (Math.abs(x - 1) > .005) partes.push({ n, x }); };
    X(['Por debajo del bronce', 'Medalla de bronce', 'Medalla de plata', 'Medalla de oro', 'Diamante'][med], med ? XMED[med] : Math.min(.9, p / m.cortes[0])); if (enSuTiempo(m, this.season)) X('En su tiempo', 1.5); if (j.prestada) X('A medias: aparejo prestado', .5); const rep = R.dia === this.dia; if (rep) X('Ya has hecho una esta estación', .25); X('Oficio de cazador', this.mods.click ** .35 * this.mods.secs); if (this.buffMul('click') > 1) X('Suceso', 3);
    const v = this.porMinuto() * m.min * partes.reduce((a, q) => a * q.x, 1); this.earn(v); const piel = v * (m.grupo === 'mayor' ? .4 : .25) * this.mods.piel; s.piel += piel; const saber = (p > 0 ? 1 : 0) * (12 + m.min) * XMED[med] ** .6 * (rep ? .35 : 1) * this.mods.saber * Math.pow(1.85, s.era); s.saber += saber; const duros = Math.max(0, DMED[med] - DMED[R.med]) + (R.n ? 0 : 6); s.duros += duros; const record = p > R.best;
    for (const e in j.piezas) if (SP[e]) s.caught[e] = (s.caught[e] ?? 0) + j.piezas[e]; if (!rep && p > 0) R.dia = this.dia; R.n++; R.tot += j.total; R.best = Math.max(R.best, p); R.med = Math.max(R.med, med); s.modos[j.id] = R; return { v, piel, saber, duros, med, record, partes, min: m.min, sig: m.cortes[med] ?? 0 };
  }
  marca(id: ModoId): MarcaModo { return this.s.modos[id] ?? { n: 0, best: 0, med: 0, dia: -1, tot: 0 }; }
  // ── encargos ──
  llenaEnc() { const s = this.s; s.enc = s.enc.filter(e => e.t === 'ver' || this.species(true).some(x => x.id === e.esp)); while (s.enc.length < 3) s.enc.push(nuevoEncargo(this, s.enc.map(e => e.esp))); }
  cambiaEnc(id: number) { const s = this.s; if (s.duros < 3) return false; s.duros -= 3; s.enc = s.enc.filter(e => e.id !== id); this.llenaEnc(); return true; }
  valorEnc(e: Encargo) { return this.porMinuto() * e.min; }
  private hecho(e: Encargo) { const s = this.s; const v = this.valorEnc(e); this.earn(v); s.piel += v * .15; s.saber += (6 + e.min * 1.2) * this.mods.saber * Math.pow(1.85, s.era); s.duros += e.duros; s.encN++; if (e.skin) s.sk[e.skin] = (s.sk[e.skin] ?? 0) + 1; s.enc = s.enc.filter(x => x !== e); this.out.push({ t: 'enc', e, v }); this.llenaEnc(); }
  observa(id: string) { for (const e of [...this.s.enc]) if (e.t === 'ver' && e.esp === id) { e.k = 1; this.hecho(e); } }
  /** disparar a una especie protegida sale caro */
  furtivo() { const s = this.s; const m = s.era === 7 ? s.coin * .3 : s.coin * .1; s.coin -= m; s.streak = 0; if (s.era === 7) s.duros = Math.max(0, s.duros - 40); return m; }
  // ── tiempo ──
  estacion() { const s = this.s; this.repon(); for (const g of GROUPS) s.cupo[g.id] = Math.round(CUPO[g.id] * (.5 + .75 * s.pop[g.id])); s.comprado = []; this.llenaEnc(); }
  get dia() { return Math.floor(this.s.clock / SEASON_LEN); } get hora() { return hora(this.day); }
  /** duerme o espera hasta una hora; solo mueve el reloj, no la producción */
  esperar(h: number) { const s = this.s; const d = horaInv(h); let c = (Math.floor(s.clock / SEASON_LEN) + d) * SEASON_LEN; if (c <= s.clock + 1) c += SEASON_LEN; s.clock = c; this.step(1e-6); }
  // ── mercado ──
  puesto() { return puesto(this.dia, 7); }
  compraSkin(id: string) { const s = this.s, c = precio(id, this.dia); if (s.duros < c || !this.puesto().includes(id) || s.comprado.includes(id)) return false; s.duros -= c; s.sk[id] = (s.sk[id] ?? 0) + 1; s.comprado.push(id); return true; }
  vendeSkin(id: string) { const s = this.s; if (!s.sk[id] || (id === 'lana' && s.sk[id] < 2)) return false; s.duros += reventa(id, this.dia); if (--s.sk[id] <= 0) { delete s.sk[id]; for (const k in s.eqA) if (s.eqA[k] === id) delete s.eqA[k]; if (s.eqR === id) s.eqR = 'lana'; } return true; }
  ponSkin(id: string, arma = this.s.w) { const s = this.s, k = SB[id]; if (!k || !s.sk[id]) return false; if (k.de === 'ropa') { s.eqR = id; return true; } if (!sirve(k, arma)) return false; if (s.eqA[arma] === id) delete s.eqA[arma]; else s.eqA[arma] = id; return true; }
  see(id: string) { const s = this.s; const first = !s.seen[id]; s.seen[id] = (s.seen[id] ?? 0) + 1; const n = (first ? 30 : 9) * this.mods.saber * Math.pow(2.1, s.era); s.saber += n; if (first) this.refresh(); return { n, first }; }
  // ── munición y avíos ──
  eq(id: AvioId) { return this.s.eq[id] ?? 0; }
  /** efectos de los avíos sobre el cazador */
  avios() { const l = (i: AvioId) => this.eq(i); return { ruido: Math.pow(.88, l('calzado')), bulto: Math.pow(.9, l('capa')), olor: Math.pow(.86, l('ceniza')), pulso: Math.pow(.84, l('horquilla')), vista: [1, 1.35, 1.8, 2.4][l('catalejo')] ?? 2.4 }; }
  aCoste(id: AvioId) { const a = AV[id], l = this.eq(id); return tierCost(a.t + a.dt * l) * .9 * this.mods.cost; }
  buyA(id: AvioId) { const a = AV[id]; if (!a || this.eq(id) >= a.max || this.s.coin < this.aCoste(id)) return false; this.s.coin -= this.aCoste(id); this.s.eq[id] = this.eq(id) + 1; return true; }
  tope(m: Municion) { return m.libre ? Infinity : Math.max(m.tope, Math.round(m.tope * (1 + .35 * this.eq('aljaba')))); }
  hayMun(id: string) { return MU[id]?.libre ? Infinity : this.s.mun[id] ?? 0; }
  /** munición que se puede llevar en un arma: la de su tiempo y la que ya se tenga */
  muns(arma: string) { return munsDe(arma).filter(m => m.era <= Math.max(this.s.era, this.s.maxEra) || this.hayMun(m.id) > 0); }
  /** la que está puesta en el arma; si se ha acabado, la siguiente que quede */
  munEn(arma: string): Municion | null { const L = this.muns(arma); if (!L.length) return null; const p = MU[this.s.munEn[arma]]; if (p && L.includes(p)) { if (this.hayMun(p.id) > 0) return p; } const b = MU[BASE[arma]]; if (b && this.hayMun(b.id) > 0) return b; return L.find(m => this.hayMun(m.id) > 0) ?? p ?? b; }
  ponMun(arma: string, id: string) { if (!MU[id]?.armas.includes(arma)) return false; this.s.munEn[arma] = id; return true; }
  gasta(id: string) { const m = MU[id]; if (!m || m.libre) return true; if (this.hayMun(id) < 1) return false; this.s.mun[id]--; return true; }
  recoge(id: string, n = 1) { const m = MU[id]; if (!m || m.libre) return; this.s.mun[id] = this.hayMun(id) + n; this.s.recogidas += n; }
  munCoste(id: string, n = 1) { return this.porMinuto() * MU[id].min * n; }
  /** cuántos paquetes caben y se pueden pagar */
  munCabe(id: string) { const m = MU[id]; if (m.libre) return 0; return Math.max(0, Math.ceil((this.tope(m) - this.hayMun(id)) / m.pack)); }
  buyMun(id: string, n = 1) { const m = MU[id]; if (!m || m.libre || m.era > this.s.era) return false; n = Math.min(n, this.munCabe(id)); const c = this.munCoste(id, n); if (n < 1 || this.s.coin < c) return false; this.s.coin -= c; this.s.mun[id] = Math.min(this.tope(m), this.hayMun(id) + n * m.pack); return true; }
  /** en casa siempre queda algo de la corriente: nadie se queda sin poder cazar */
  repon(f = .5) { const s = this.s; let n = 0; for (const w in s.wl) { const m = MU[BASE[w]]; if (!m || m.libre) continue; const q = Math.ceil(this.tope(m) * f); if (this.hayMun(m.id) < q) { n += q - this.hayMun(m.id); s.mun[m.id] = q; } } return n; }
  // ── jefes y eras ──
  eraReq() { const s = this.s; const n = s.tech.filter(t => TB[t].era === s.era).length; return { goal: eraGoal(s.era), tot: s.eraTot, okTot: s.eraTot >= eraGoal(s.era), tech: n, okTech: n >= 5, boss: s.bossDone }; }
  bossReady() { const r = this.eraReq(); return r.okTot && r.okTech && !this.s.bossDone; }
  bossWin() { const s = this.s; s.bossDone = true; const id = 'b' + s.era; if (!s.trophies.includes(id)) s.trophies.push(id); this.refresh(); this.calc(); this.earn(this.porMinuto() * 45); s.duros += 80; const L = SKINS4.filter(k => !s.sk[k]); const k = L[Math.floor(this.rnd() * L.length)]; if (k) s.sk[k] = 1; return k ?? null; }
  relevoGain(next = false) { const s = this.s; const x = s.run / (eraGoal(s.era) * .04); const b = x < 1 ? 0 : Math.floor((3 + s.era * 5) * Math.pow(Math.min(x, 100), .3) * Math.pow(Math.max(1, x / 100), .1)); return b + (next ? 4 + s.era * 3 : 0); }
  private resetRun() { const s = this.s, k = (i: string) => s.kin[i] ?? 0; s.coin = 0; s.piel = 0; s.run = 0; s.m = {}; s.h = { matorral: 1 + 5 * k('semilla') }; if (k('semilla')) { s.h.ribera = 5 * k('semilla'); s.h.encinar = 5 * k('semilla'); } if (k('ajuar')) for (const m of METHODS.slice(0, 3)) s.m[m.id] = 5 * k('ajuar'); s.pop = { menor: 1, pluma: 1, mayor: 1, agua: 1 }; s.buffs = []; s.streak = 0; const w0 = WEAPONS.filter(w => w.era === s.era)[0]; s.wl = { [w0.id]: 1 }; s.w = w0.id; const h = this.heredada(); if (h) s.wl[h] = 1; this.repon(1); this.arranque(); }
  /** nadie empieza de la nada: la familia ya anda al oficio y trae algo en la bolsa */
  private arranque() { const s = this.s, m = METHODS.find(m => m.era === s.era && Object.keys(m.g).some(g => this.mods.unlock.has(g as Group)) && !this.banned(m.id))!; s.m[m.id] = Math.max(s.m[m.id] ?? 0, 5); for (const h of HABITATS) if (this.hTier(h.id) < s.era * 4 + 1.6 && h.tier < s.era * 4 + 4) s.h[h.id] = Math.max(s.h[h.id] ?? 0, 3); s.coin = tierCost(s.era * 4) * 5; }
  /** el arma de caza mayor que deja la generación de la era anterior */
  heredada(era = this.s.era) { return WEAPONS.filter(w => w.era < era && MAYOR.includes(w.id)).pop()?.id ?? null; }
  relevo() { const g = this.relevoGain(); if (g < 1) return 0; this.s.pos = null; const s = this.s; s.linaje += g; s.linajeTot += g; s.relevos++; this.resetRun(); this.refresh(); this.calc(); return g; }
  nextEra() { const s = this.s; if (!s.bossDone) return 0; s.pos = null; const g = this.relevoGain(true); s.linaje += g; s.linajeTot += g; if (s.era === 7) { s.finals++; s.bossDone = false; s.eraTot = 0; this.resetRun(); this.refresh(); this.calc(); return g; } s.era++; s.maxEra = Math.max(s.maxEra, s.era); s.eraTot = 0; s.bossDone = false; this.resetRun(); this.refresh(); this.calc(); s.enc = []; this.estacion(); return g; }
  offline(sec: number) { const cap = this.mods.offline * 3600, t = Math.min(sec, cap); if (t < 60) return null; const c0 = this.s.coin, s0 = this.s.saber; const n = Math.min(1500, Math.ceil(t / 2)), dt = t / n; for (let i = 0; i < n; i++) this.step(dt); this.out = []; return { t, coin: this.s.coin - c0, saber: this.s.saber - s0, capped: sec > cap }; }
  checkAch() { for (const a of ACHS) if (!this.s.ach.includes(a.id) && a.ok(this)) { this.s.ach.push(a.id); this.out.push({ t: 'ach', id: a.id }); this.refresh(); } }
  save() { this.s.last = Date.now(); return JSON.stringify(this.s); }
  /** Partidas de antes de la 5.3: mismo tramo de era ya hecho con las metas nuevas, y los oficios y campos viejos, que no costaban ni daban nada, al nivel que se habrían podido pagar hoy */
  private pasaA3() {
    const s = this.s, x = eraGoal(s.era) / (tierCost(s.era * 4 + 3.3) * [18, 24, 14, 18, 26, 14, 14, 4000][s.era]); s.eraTot *= x; s.run *= x; const tope = s.run * .002;
    const baja = (o: Record<string, number>, id: string, c: (n: number) => number) => { const n = o[id] ?? 0; if (!n) return; delete o[id]; let k = 0; while (k < n && c(k + 1) <= tope) k++; if (k) o[id] = k; };
    if (s.era) { for (const m of METHODS) if (m.era < s.era) baja(s.m, m.id, n => this.mCost(m.id, n)); for (const h of HABITATS) if (h.tier < s.era * 4) baja(s.h, h.id, n => this.hCost(h.id, n)); for (const h of HABITATS) if (h.tier < s.era * 4 + 4) { let k = s.h[h.id] ?? 0; const n0 = k; while (k < 15 && this.hCost(h.id, k + 1 - n0) <= tope) k++; if (k) s.h[h.id] = k; } const c = s.coin; this.arranque(); s.coin = Math.max(c, s.coin); }
    for (const g of GROUPS) { s.press[g.id] = 1; s.pop[g.id] = Math.max(.5, s.pop[g.id]); } this.refresh(); this.calc();
  }
  static load(j: string): Game | null { try { const o = JSON.parse(j); if (typeof o !== 'object' || !o || typeof o.v !== 'number') return null; const b = fresh(); const s = { ...b, ...o } as State; if (o.v < 2) { s.clock = Math.floor(s.clock / 150) * SEASON_LEN + SEASON_LEN * .1; }  for (const k in s.sk) if (!SB[k]) delete s.sk[k]; s.sk.lana ??= 1; if (!s.sk[s.eqR]) s.eqR = 'lana'; for (const k in s.eqA) if (!s.sk[s.eqA[k]]) delete s.eqA[k]; s.enc = (Array.isArray(s.enc) ? s.enc : []).filter(e => e && typeof e.esp === 'string'); for (const k of ['coin', 'piel', 'saber', 'run', 'eraTot', 'allTot'] as const) if (!Number.isFinite(s[k])) s[k] = 0; s.tech = s.tech.filter(t => TB[t]); s.towns = s.towns.filter(t => TWB[t]); s.sitios = Array.isArray(s.sitios) ? s.sitios.filter(n => typeof n === 'string') : ['Cortijo']; { const o2 = s.modos && typeof s.modos === 'object' ? s.modos : {}; s.modos = {}; for (const m of MODOS) { const r = o2[m.id]; if (r && ['n', 'best', 'med', 'dia', 'tot'].every(k => Number.isFinite((r as any)[k]))) s.modos[m.id] = r; } } if (!WB[s.w]) s.w = 'piedra'; { const lim = (o: any, ok: (k: string) => number) => { const r: Record<string, number> = {}; if (o && typeof o === 'object') for (const k in o) { const t = ok(k), v = Math.floor(+o[k]); if (t && Number.isFinite(v) && v > 0) r[k] = Math.min(v, t); } return r; }; s.eq = lim(s.eq, k => AV[k as AvioId]?.max ?? 0); s.mun = lim(s.mun, k => MU[k] && !MU[k].libre ? 999 : 0); s.munEn = s.munEn && typeof s.munEn === 'object' ? Object.fromEntries(Object.entries(s.munEn).filter(([w, m]) => MU[m as string]?.armas.includes(w))) as Record<string, string> : {}; if (!Number.isFinite(s.recogidas)) s.recogidas = 0; } for (const k in s.m) if (!MB[k]) delete s.m[k]; for (const k in s.h) if (!HB[k as HabId]) delete s.h[k]; s.auto = s.auto !== false; s.capataz = s.capataz === true; const g = new Game(s); if (o.v < 3) g.pasaA3(); s.v = SAVE_V; return g; } catch { return null; } }
}
export { AVIOS, ERAS, FINCAS, PROTECTED };
