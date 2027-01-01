// Bot que juega la partida para medir el ritmo.
//   node tools/run.mjs tools/balance.ts [minutos por pieza] [horas] [-v]      juega y cuenta cada era
//   node tools/run.mjs tools/balance.ts [minutos por pieza] -ajusta [semillas] busca rendimiento y precio del saber para que cada era dure lo que dice DURA
import { Game, HB, MB, META, REND, WB, eraGoal, escala, hora } from '../src/core/sim';
import { ERAS, KIN, METHODS, TECHS, TOWNS, WEAPONS } from '../src/core/data';
import { fmt, dur } from '../src/core/format';
const cada = +(process.argv[2] ?? 4) * 60, horas = +(process.argv[3] ?? 60) || 60, v = process.argv.includes('-v'), solo = process.argv.includes('-idle');
/** minutos en juntar el dinero de cada era (luego viene el jefe) */
/** lo que da por segundo la primera compra de cada era */
const PRIMERA = [.4, .2, .2, .2, .2, .2, .2, .2];
const DURA = [22, 28, 34, 40, 46, 52, 60, 80];
class Bot {
  g: Game; seed: number; sig = cada; jefeT = 0; t0 = 0; relT = 0; piezas = 0; deCaza = 0; mitad = 0; ini = 0; diez = 0; tDin = 0; tSab = 0; dinero = 0; rel0 = 0; compras = 0; vis: Record<string, number> = {};
  constructor(g: Game, seed = 1) { this.g = g; this.seed = seed; g.rnd = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }; this.empieza(); }
  empieza() { const s = this.g.s; this.t0 = this.relT = s.t; this.piezas = this.deCaza = this.mitad = this.ini = this.diez = this.tDin = this.tSab = this.jefeT = this.compras = 0; this.rel0 = s.relevos; }
  note(k: string) { if (this.vis[k]) return; this.vis[k] = this.g.s.t; if (v) console.log(dur(this.g.s.t).padEnd(12), k); }
  /** un segundo de juego; cierto cuando cae el jefe */
  paso(): boolean {
    const g = this.g, s = g.s, R = g.rnd, dt = 1, T = s.t - this.t0; g.step(dt); g.tickEvents(dt, false); for (const o of g.out) if (o.t === 'event') g.event(['heal', 'frenzy', 'click', 'saber'][Math.floor(R() * 4)]); g.out = [];
    if (!solo && (this.sig -= dt) <= 0) {
      this.sig = cada * (.5 + R()); const L = g.species(); const h = hora(g.day); if (h > 21 || h < 6) g.esperar(6.5); let r = R() * L.reduce((a, x) => a + g.share(x), 0); const sp = L.find(x => (r -= g.share(x)) <= 0) ?? L[0]; const grande = sp.val >= 9; const x = R(), med = x < .45 ? 0 : x < .75 ? 1 : x < .91 ? 2 : x < .98 ? 3 : 4;
      if (WEAPONS.filter(w => s.wl[w.id]).some(w => WB[w.id].dmg >= (grande ? 2 : 0))) { const c = g.cobrar({ esp: sp.id, nota: R(), med, peso: 5, limpio: R() < .6, oculto: R() < .55, tiros: R() < .7 ? 1 : 2, dist: 12 + R() * 60, clase: true, tinte: 0, seguido: R() < .3, arma: s.w, organo: 'pulmones' }); this.piezas++; this.deCaza += c.v; this.note('primera pieza ' + sp.name); }
      if (R() < .22 && s.enc.length) { const e = s.enc[Math.floor(R() * s.enc.length)]; const c0 = s.coin; e.k = e.n - 1; if (e.t === 'ver') g.observa(e.esp); else (g as any).hecho(e); this.deCaza += Math.max(0, s.coin - c0); }
    }
    if (T >= 300 && !this.ini) this.ini = g.rate; if (T >= 600 && !this.diez) this.diez = g.rate; if (s.eraTot < eraGoal(s.era) * .5) this.mitad = g.rate; if (s.t % 4 >= dt) return false;
    for (const t of TECHS) if (g.techOk(t.id) && s.saber >= t.cost) { g.buyT(t.id); this.note('saber ' + t.name); }
    for (const t of TOWNS) if (t.era <= s.era && !s.towns.includes(t.id) && g.tCost(t.id) < s.coin * .8) { g.buyTown(t.id); this.note('término ' + t.name); }
    if (s.era >= 5) for (const t of s.towns) if (g.fincaCost(s.fincas[t]?.l ?? 0, t) < s.coin * .4) g.finca(t, s.fincas[t] ? undefined : 'mayor');
    for (const w of WEAPONS) if (w.era === s.era && !s.wl[w.id] && g.wCost(w.id) <= s.piel) { g.buyW(w.id); s.w = w.id; this.note('arma ' + w.name); } if (s.piel > g.wCost(s.w) * 1.5) g.buyW(s.w);
    for (let n = 0; n < 40; n++) { const q = g.mejor(); if (!q) break; this.compras++; if (q.kind === 'm') { g.buyM(q.id); this.note('oficio ' + MB[q.id].name); } else { g.buyH(q.id); this.note('campo ' + HB[q.id].name); } }
    for (let n = 0; n < 5; n++) { const k = KIN.filter(k => g.kinOk(k.id) && g.kCost(k.id) <= s.linaje).sort((a, b) => g.kCost(a.id) - g.kCost(b.id))[0]; if (!k) break; g.buyK(k.id); }
    const q = g.eraReq(); if (q.okTot && !this.tDin) this.tDin = T; if (q.okTech && !this.tSab) this.tSab = T;
    if (g.bossReady() && (this.jefeT += 4) > 600) { this.jefeT = 0; this.dinero = s.eraTot; g.bossWin(); this.note('jefe ' + ERAS[s.era].boss.name); return true; }
    const rg = g.relevoGain(); if (s.t - this.relT > 1500 && rg >= Math.max(5, s.linajeTot * .35) && !g.bossReady()) { if (v) console.log(dur(s.t).padEnd(12), '— relevo +' + rg); g.relevo(); this.relT = s.t; }
    if (v && s.t % 600 < 4) console.log(dur(s.t).padEnd(12), `bolsa ${fmt(s.coin / escala(s.era))} ${fmt(g.rate / escala(s.era))}/s total ${fmt(q.tot / escala(s.era))}/${fmt(META[s.era])} saberes ${q.tech}`);
    return false;
  }
  ficha() { const g = this.g, s = g.s, e = s.era, E = escala(e), T = s.t - this.t0; return `Era ${e + 1} ${ERAS[e].name.padEnd(18)} ${dur(T).padEnd(12)} dinero ${dur(this.tDin)}, saber ${dur(this.tSab)} | por segundo: 5 min ${fmt(this.ini / E)}, 10 min ${fmt(this.diez / E)}, mitad ${fmt(this.mitad / E)}, final ${fmt(g.rate / E)} | meta ${fmt(META[e])} | caza a mano ${(this.deCaza / this.dinero * 100).toFixed(0)} % en ${this.piezas} piezas | compras ${this.compras} relevos ${s.relevos - this.rel0} linaje +${g.relevoGain(true)} (${s.linajeTot}) arma ${s.wl[s.w]}`; }
}
const media = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
if (process.argv.includes('-ajusta')) {
  const N = +(process.argv[process.argv.indexOf('-ajusta') + 1] ?? 3) || 3, C0 = TECHS.map(t => t.cost), fs = ERAS.map(() => 1); let ini = Array.from({ length: N }, () => new Game().save());
  for (let e = 0; e < ERAS.length; e++) {
    const juega = (): Bot[] => ini.map((j, i) => { const b = new Bot(Game.load(j)!, 7 + i * 131); while (!b.paso() && b.g.s.t - b.t0 < DURA[e] * 60 * 4); return b; }); const tope = DURA[e] * 240, T = (b: Bot, k: 'tDin' | 'tSab') => b[k] || tope; let B: Bot[] = [];
    { const G = ini.map(j => { const g = Game.load(j)!, m = g.shownMethods()[0].id; const U = { menor: 1e30, pluma: 1e30, mayor: 1e30, agua: 1e30 }; g.s.m = { [m]: 1 }; return g.regimen(g.power(), U) / escala(e); }); REND[e] = +(REND[e] * PRIMERA[e] / media(G)).toPrecision(2); }
    for (let vuelta = 0; vuelta < 4; vuelta++) { META[e] = 1e40; const fin = DURA[e] * 60; B = ini.map((j, i) => { const b = new Bot(Game.load(j)!, 7 + i * 131); while (b.g.s.t - b.t0 < fin || !b.tSab) if (b.paso() || b.g.s.t - b.t0 > fin * 3) break; else if (b.g.s.t - b.t0 < fin) b.dinero = b.g.s.eraTot; return b; }); META[e] = +(Math.exp(media(B.map(b => Math.log(b.dinero / escala(e))))).toPrecision(1)); const x = media(B.map(b => T(b, 'tSab'))) / (fin * .85); if (Math.abs(x - 1) < .06) break; fs[e] /= x ** .9; TECHS.forEach((t, i) => { if (t.era === e) t.cost = C0[i] * fs[e]; }); }
    B = juega(); console.log(B[0].ficha(), '| REND', REND[e].toPrecision(2), 'saber ×' + fs[e].toFixed(2)); ini = B.map(b => { b.g.nextEra(); return b.g.save(); });
  }
  console.log('REND', REND.join(','), 'META', META.join(',')); console.log('saber ×', fs.map(x => x.toFixed(2)).join(',')); process.exit(0);
}
const b = new Bot(new Game(), +(process.env.SEED ?? 1)), t0 = Date.now(); let fin = false;
while (b.g.s.t < horas * 3600 && Date.now() - t0 < 50000) if (b.paso()) { console.log(b.ficha()); b.g.nextEra(); b.empieza(); if (b.g.s.finals) { fin = true; break; } }
const s = b.g.s; if (fin) console.log('Total', dur(s.t)); else { const r = b.g.eraReq(); console.log(`SIN TERMINAR: era ${s.era + 1} tras ${dur(s.t - b.t0)}; ${fmt(r.tot / escala(s.era))}/${fmt(META[s.era])} saberes ${r.tech} ${fmt(b.g.rate / escala(s.era))}/s`); }
