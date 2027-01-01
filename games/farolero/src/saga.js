// Lo que el jugador gana y guarda: lumbre, niveles, armas, hierro, objetos y amuletos. Va dentro de la partida de siempre (`farolero-p`).
import { ARMAS } from './arms.js';
import { MATS, PIEZAS, HIERRO, TEMPLE, TOPE, MELLA } from './oficio.js';

export const LV = { vida: ['Vida', '9 más de vida'], brio: ['Brío', '5 más de aguante'], fuerza: ['Fuerza', '3,5 % más de daño con todas las armas'], luz: ['Luz', 'El aceite cura 3 más y los fuegos queman un 5 % más'] };
export const ITEMS = {
  farolillo: { n: 'Farolillo de aceite', d: 'Se tira. Estalla y deja fuego en el suelo.', p: 45, max: 10, thr: true },
  cal: { n: 'Puñado de cal viva', d: 'Se tira. Ciega un momento a los que pille la nube.', p: 60, max: 8, thr: true },
  mollete: { n: 'Mollete con aceite', d: 'Devuelve la mitad de la vida poco a poco. Se corta si te dan.', p: 70, max: 6 },
  mecha: { n: 'Mecha encendida', d: 'El arma arde 45 segundos y hace un cuarto más de daño.', p: 90, max: 5 },
  piedra: { n: 'Piedra de afilar', d: 'Le devuelve casi medio filo al arma que llevas.', p: 80, max: 6 },
  cafe: { n: 'Café de puchero', d: 'El aguante vuelve mucho más deprisa durante un minuto.', p: 55, max: 5 },
};
export const AMUS = {
  naranjo: { n: 'Hoja de naranjo', d: '20 más de vida.' }, cordel: { n: 'Cordel de esparto', d: 'El aguante vuelve un 18 % antes.' }, alpargata: { n: 'Alpargata del cartero', d: 'Andas y corres un poco más deprisa.' },
  aceite: { n: 'Gota de aceite', d: 'Cada frasco cura 20 más.' }, cal: { n: 'Costra de cal', d: 'Recibes un 12 % menos de daño.' }, brasa: { n: 'Brasa dormida', d: 'Con poca vida pegas un 30 % más.' },
  moneda: { n: 'Real de a ocho', d: 'Un cuarto más de lumbre por enemigo.' }, candil: { n: 'Candil ciego', d: 'Las sombras tardan más en verte.' }, trompo: { n: 'Trompo sin punta', d: 'El golpe por la espalda se nota más: suelta una llamarada.' },
  cubo: { n: 'Cubo sin fondo', d: 'Ni el agua ni el barro te frenan.' }, corcho: { n: 'Corcho de la madre', d: 'Rodar cuesta un cuarto menos de aguante.' }, capacho: { n: 'Capacho viejo', d: 'Recuperas 6 de vida con cada enemigo que cae.' },
  traca: { n: 'Mecha de la traca', d: 'El tercer golpe de una cadena prende al enemigo.' }, pluma: { n: 'Pluma de gorrión', d: 'Al rodar tardan un poco más en poder tocarte.' }, tomillo: { n: 'Manojo de tomillo', d: 'Bebes los frascos en la mitad de tiempo.' }, negativo: { n: 'Negativo sin revelar', d: 'Ves en el minimapa a las sombras que aún no te han visto.' }, cabo: { n: 'Cabo de pértiga', d: 'Tienes más margen para desviar golpes.' }, cencerro: { n: 'Cencerro mudo', d: 'Un 12 % más de daño a los guardianes.' }, azulejo: { n: 'Azulejo que falta', d: 'Un frasco más en cada hoguera.' }, gota: { n: 'Gota de la madre', d: 'Un 8 % más de daño y 10 más de aguante.' }, plomo: { n: 'Plomo de repuesto', d: 'El filo de tus armas dura el doble.' }, espina: { n: 'Espina seca', d: 'Quien te pega de cerca se lleva un pinchazo.' }, placa: { n: 'Placa del Alguacil', d: 'Un 15 % más de daño a los que tienen nombre propio.' }, panuelo: { n: 'Pañuelo de Candela', d: 'Una vez por descanso, el golpe que te iba a matar te deja en pie.' },
};
const NEW = () => ({ lum: 0, tot: 0, lv: { vida: 0, brio: 0, fuerza: 0, luz: 0 }, arms: { espada: 0 }, eq: ['espada', null, null], cur: 0, it: { farolillo: 3, mollete: 2, piedra: 1 }, sel: 'farolillo', iron: 0, amu: [], am: [null, null], drop: null, kills: 0, ng: 0, mis: {}, fin: {}, lamps: {}, pag: {}, elite: {}, track: null, ronda: 0, start: 0, bes: {}, azu: {}, log: {}, sta: {}, fins: {}, dur: {}, mat: {}, rel: {}, caen: {}, mundo: {}, ali: null });

export class Saga {
  constructor(W, quest) {
    this.W = W; this.q = quest; const old = quest.p.s, s = this.s = { ...NEW(), ...(old || {}) }; s.lv = { ...NEW().lv, ...s.lv }; quest.p.s = s;
    if (!old) { const d = Object.keys(quest.p.done); for (const id of d) for (const a in ARMAS) if (ARMAS[a].from === id) s.arms[a] ??= 0; s.lum = d.length * 400; s.iron = Math.floor(d.length / 2); this.legacy = d.length; } // partidas de antes: las armas de los guardianes ya vencidos
    s.eq = s.eq.map((a) => (a in s.arms ? a : null)); if (!s.eq[s.cur]) s.cur = Math.max(0, s.eq.findIndex(Boolean));
  }
  get lv() { return this.s.lv; } get arms() { return this.s.arms; } get level() { return 1 + Object.values(this.s.lv).reduce((a, b) => a + b, 0); }
  get hard() { return 1 + .45 * this.s.ng; } get hurts() { return 1 + .25 * this.s.ng; }
  on(a) { return this.s.am.includes(a); }
  save() { if (this.W.borrada) return; this.W.resumen?.(); this.q.save(); }
  cost(n = this.level) { return Math.round((110 * 1.105 ** (n - 1) + 18 * (n - 1)) / 5) * 5; }
  up(k) { const c = this.cost(); if (this.s.lum < c) return false; this.s.lum -= c; this.s.lv[k]++; const p = this.W.player; if (k === 'vida') p.hp = p.max; if (k === 'brio') p.st = p.maxSt; this.save(); return true; }
  gain(n) { n = Math.round(n * (this.on('moneda') ? 1.25 : 1) * (1 + .3 * this.s.ng)); this.s.lum += n; this.s.tot += n; this.W.onLum?.(n); return n; }
  pay(n) { if (this.s.lum < n) return false; this.s.lum -= n; return true; }
  // al morir la lumbre se queda donde caíste; si vuelves a morir antes de recogerla, se pierde
  fall(p) { this.s.drop = this.s.lum > 0 ? { x: +p.x.toFixed(1), z: +p.z.toFixed(1), n: this.s.lum } : null; this.s.lum = 0; this.save(); }
  take(it) { const s = this.s; if (!(s.it[it] > 0)) return false; s.it[it]--; if (!s.it[it]) this.next(0); return true; }
  thrown(it) { return !!ITEMS[it]?.thr; }
  give(it, n = 1) { const s = this.s; s.it[it] = Math.min(ITEMS[it].max, (s.it[it] || 0) + n); if (!s.sel || !s.it[s.sel]) s.sel = it; }
  get item() { return this.s.it[this.s.sel] > 0 ? this.s.sel : null; }
  get luego() { const L = Object.keys(ITEMS).filter((k) => this.s.it[k] > 0); return L.length > 1 ? L[(L.indexOf(this.item) + 1) % L.length] : null; }
  next(d = 1) { const L = Object.keys(ITEMS).filter((k) => this.s.it[k] > 0), i = L.indexOf(this.s.sel); this.s.sel = L.length ? L[(i + (i < 0 ? 1 : d) + L.length) % L.length] : null; return this.s.sel; }
  // ---- armas
  get cur() { return this.s.eq[this.s.cur] || 'espada'; }
  hold(i) { const s = this.s; if (!s.eq[i] || i === s.cur) return false; s.cur = i; return this.W.player.equip(this.cur); }
  swap(d = 1) { const s = this.s; for (let k = 1; k < 3; k++) { const i = (s.cur + d * k + 3) % 3; if (s.eq[i]) return this.hold(i); } return false; }
  put(i, a) { const s = this.s, j = s.eq.indexOf(a); if (j >= 0) s.eq[j] = s.eq[i]; s.eq[i] = a; if (!s.eq[s.cur]) s.cur = i; this.W.player.equip(this.cur); this.save(); }
  arm(a) { const s = this.s; if (a in s.arms) { s.iron += 2; this.save(); return false; } s.arms[a] = 0; const i = s.eq.indexOf(null); if (i >= 0) s.eq[i] = a; this.save(); return true; }
  amu(a) { const s = this.s; if (s.amu.includes(a)) return false; s.amu.push(a); const i = s.am.indexOf(null); if (i >= 0) s.am[i] = a; this.save(); return true; }
  wear(a) { const s = this.s, i = s.am.indexOf(a); if (i >= 0) s.am[i] = null; else { const j = s.am.indexOf(null); if (j >= 0) s.am[j] = a; else { s.am.shift(); s.am.push(a); } } const p = this.W.player; p.hp = Math.min(p.hp, p.max); this.save(); }
  // temple: hierro, lumbre y, desde el tercero, materiales; el Afilador enseña el cuarto y el quinto, la Herrera los tres últimos
  has(m) { return Object.keys(m).every((k) => (this.s.mat[k] || 0) >= m[k]); }
  spend(m) { for (const k in m) this.s.mat[k] -= m[k]; }
  forge(a) { const s = this.s, l = s.arms[a]; if (l >= TOPE) return null; const ir = HIERRO[l + 1], lum = Math.round(120 + 160 * l + (l > 4 ? 500 * (l - 4) : 0)), m = TEMPLE[l + 1], lock = l >= 5 && !s.fin.herrera ? 'herrera' : l >= 3 && !s.fin.afilador ? 'afilador' : null; return { ir, lum, m, lock, ok: s.iron >= ir && s.lum >= lum && this.has(m) && !lock }; }
  temper(a) { const f = this.forge(a); if (!f?.ok) return false; this.s.iron -= f.ir; this.s.lum -= f.lum; this.spend(f.m); this.s.arms[a]++; delete this.s.dur[a]; this.save(); return true; }
  // ---- filo: baja con cada golpe; mellada pega menos y rota pierde el golpe fuerte, pero nunca te deja sin arma
  dur(a = this.cur) { return this.s.dur[a] ?? 100; }
  edge(a = this.cur) { const d = this.dur(a); return d > MELLA ? 1 : d > 0 ? .86 : .5; }
  rub(n, a = this.cur) { const d = this.dur(a); if (d <= 0) return; const v = Math.max(0, +(d - n * (this.W.dif?.w ?? 1) * (this.on('plomo') ? .5 : 1)).toFixed(2)); this.s.dur[a] = v; if (v <= 0) { this.W.toast?.(`${ARMAS[a].n}: rota`, 'Llévala a la Herrera'); this.W.audio.crunch(); } else if (d > MELLA && v <= MELLA) this.W.toast?.(`${ARMAS[a].n}: mellada`, 'Pega menos'); }
  fixCost(a) { const d = this.dur(a); return d >= 99.5 ? 0 : Math.ceil((100 - d) * (.8 + .45 * (this.s.arms[a] || 0)) / 5) * 5; }
  fix(a) { const c = this.fixCost(a); if (!c || !this.pay(c)) return false; delete this.s.dur[a]; this.save(); return true; }
  whet(a = this.cur) { this.s.dur[a] = Math.min(100, this.dur(a) + 45); }
  // ---- piezas y moldes: con ellos la Herrera forja el arma
  relic(a) { const s = this.s; if (a in s.arms || s.rel[a]) { s.iron += 2; this.save(); return false; } s.rel[a] = 1; this.save(); return true; }
  recipe(a) { const s = this.s, [n, m, ir, lum] = PIEZAS[a]; return { n, m, ir, lum, got: !!s.rel[a], ok: !!s.rel[a] && s.iron >= ir && s.lum >= lum && this.has(m) }; }
  make(a) { const r = this.recipe(a); if (!r.ok || a in this.s.arms) return false; this.s.iron -= r.ir; this.s.lum -= r.lum; this.spend(r.m); delete this.s.rel[a]; this.arm(a); return true; }
  // lo que tocaba por encargos o guardianes de antes y no se llegó a dar
  deuda(M, done) { const s = this.s, k = (a) => { if (a && !(a in s.arms) && !s.rel[a]) s.rel[a] = 1; }; for (const m of M) { if (s.fin[m.id]) k(m.rew?.rel); const n = s.fin[m.id] ? 99 : s.mis[m.id]?.s || 0; m.steps.slice(0, n).forEach((c) => k(c.rew?.rel)); } for (const a in ARMAS) if (done[ARMAS[a].from]) k(a); }
  mat(k, n = 1) { this.s.mat[k] = (this.s.mat[k] || 0) + n; }
  // premio de misión o de guardián; devuelve las líneas que se enseñan
  reward(r) {
    const out = [], s = this.s; if (r.lum) out.push(`${this.gain(r.lum)} de lumbre`); if (r.iron) { s.iron += r.iron; out.push(r.iron === 1 ? '1 pieza de hierro' : `${r.iron} piezas de hierro`); }
    if (r.arm) out.push(this.arm(r.arm) ? ARMAS[r.arm].n : `${ARMAS[r.arm].n} repetida: 2 de hierro`); if (r.rel) out.push(this.relic(r.rel) ? `${PIEZAS[r.rel][0]}, para la Herrera` : `${PIEZAS[r.rel][0]}: ya no te hace falta, 2 de hierro`); if (r.frasco) { s.fr = (s.fr || 0) + r.frasco; this.W.player.flask += r.frasco; out.push('Un frasco más'); } if (r.hueco && s.am.length < 3) { s.am.push(null); out.push('Sitio para un tercer amuleto'); } for (const k in r.mat || {}) { this.mat(k, r.mat[k]); out.push(`${r.mat[k]} × ${MATS[k].n}`); } if (r.amu && this.amu(r.amu)) out.push(AMUS[r.amu].n); for (const k in r.it || {}) { this.give(k, r.it[k]); out.push(`${r.it[k]} × ${ITEMS[k].n}`); } this.save(); return out;
  }
  // otra noche: los guardianes vuelven más duros y conservas lo aprendido
  again() { const s = this.s, q = this.q; s.ng++; s.mis = {}; s.fin = { ...Object.fromEntries(Object.keys(s.fin).filter((k) => ['afilador', 'herrera'].includes(k)).map((k) => [k, 1])) }; s.mundo = {}; s.caen = {}; s.ali = null; s.elite = {}; s.drop = null; s.end = null; s.sub = {}; s.v = 2; q.p.done = {}; q.p.back = []; q.redo.clear(); q.p.fin = false; q.p.mark = null; q.W.lights = 0; this.save(); }
}
