// Lo que el juego recuerda de ti: tiempo, pasos, logros, porcentaje y consejos la primera vez que pasa algo.
import { LOGROS } from './historia2.js';
import { TOUCH, MANDO, alCambiar } from './touch.js';
import { tecla as T } from './mando.js';

// [clave, cuándo, en PC, en el móvil]
const PISTAS = [
  ['mover', (c) => c.t > 1.2, '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> para andar, el ratón para mirar y <kbd>Mayús</kbd> para correr. Candela te espera junto a la hoguera.', 'Pulgar izquierdo para andar, derecho para mirar. Candela te espera junto a la hoguera.'],
  ['pelea', (c) => c.W.mobs.hot && !c.W.fight, '<kbd>Q</kbd> fija al enemigo, clic izquierdo pega y <kbd>Espacio</kbd> rueda. Rodar a tiempo no quita vida.', 'La diana fija al enemigo, el botón grande pega y la flecha redonda rueda. Rodar a tiempo no quita vida.'],
  ['cura', (c) => c.p.hp > 0 && c.p.hp < c.p.max * .5 && c.p.flask > 0, 'Vas justo de vida. <kbd>E</kbd> para beber del frasco, y hazlo lejos del enemigo.', 'Vas justo de vida. Toca el frasco para beber, y hazlo lejos del enemigo.'],
  ['aguante', (c) => c.p.st < 6 && c.p.state !== 'dead', 'La barra verde es el aguante. Vacía, ni pegas ni ruedas: suéltalo todo un segundo.', 'La barra verde es el aguante. Vacía, ni pegas ni ruedas: suéltalo todo un segundo.'],
  ['guardia', (c) => c.s.kills > 3 && c.W.hot, 'Mantén <kbd>C</kbd> para cubrirte. Si la pulsas justo cuando llega el golpe, lo desvías y se queda vendido.', 'Mantén el escudo para cubrirte. Si lo tocas justo cuando llega el golpe, lo desvías y se queda vendido.'],
  ['desvio', (c) => c.s.kills > 1 && c.s.log && c.W.mobs.hot && !c.W.fight, '<kbd>V</kbd> desvía si la pulsas cuando el golpe ya baja. El enemigo queda abierto y soltando chispas: pégale para rematarlo.', 'El escudo con rayas desvía si lo tocas cuando el golpe ya baja. El enemigo queda abierto y soltando chispas: pégale para rematarlo.'],
  ['espalda', (c) => !c.W.hot && c.W.mobs.live.some((m) => m.hp > 0 && !m.seen && m.rig && Math.hypot(m.pos.x - c.p.pos.x, m.pos.z - c.p.pos.z) < 14), 'Ese no te ha visto. Acércate por detrás sin correr y dale con clic derecho: por la espalda es un golpe crítico.', 'Ese no te ha visto. Acércate por detrás sin correr y dale con el ataque fuerte: por la espalda es un golpe crítico.'],
  ['remate', (c) => c.W.fight && c.W.boss.open, 'El guardián está aturdido. Acércate y pega: el golpe crítico le hace mucho más daño.', 'El guardián está aturdido. Acércate y pega: el golpe crítico le hace mucho más daño.'],
  ['objeto', (c) => c.s.kills > 6 && c.W.saga.item && c.W.hot, '<kbd>G</kbd> usa el objeto que llevas y <kbd>X</kbd> pasa al siguiente. El farolillo de aceite prende fuego al suelo.', 'El farolillo tira aceite ardiendo. El botón pequeño de al lado pasa al siguiente objeto.'],
  ['muerte', (c) => c.s.drop && !c.W.over && c.p.state === 'move', 'Tu lumbre se ha quedado donde caíste. Busca la llama verde antes de volver a caer.', 'Tu lumbre se ha quedado donde caíste. Busca la llama verde antes de volver a caer.'],
  ['arma', (c) => Object.keys(c.s.arms).length > 1 && !c.W.hot, 'Tienes un arma nueva. Mírala en la bolsa con <kbd>I</kbd> y cámbiala con <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> o la rueda.', 'Tienes un arma nueva. Mírala en la bolsa y cámbiala con las flechas cruzadas.'],
  ['mapa', (c) => c.W.lights > 0 && !c.W.hot, '<kbd>M</kbd> abre el mapa. Desde él viajas a cualquier hoguera que hayas encendido.', 'Toca el minimapa para abrir el mapa y viajar a otra hoguera.'],
  ['nivel', (c) => c.s.lum >= c.W.saga.cost() && c.s.kills > 2 && !c.W.hot, 'Ya tienes lumbre para subir de nivel. Se gasta descansando en una hoguera.', 'Ya tienes lumbre para subir de nivel. Se gasta descansando en una hoguera.'],
  ['filo', (c) => c.W.saga.dur(c.p.armId) <= 35 && !c.W.hot, 'Tu arma está mellada y pega menos. Repárala en la fragua, junto a la primera hoguera, o con una piedra de afilar.', 'Tu arma está mellada y pega menos. Repárala en la fragua, junto a la primera hoguera, o con una piedra de afilar.'],
  ['pieza', (c) => Object.keys(c.s.rel).length > 0 && !c.W.hot, 'Llevas una pieza de arma. La Herrera la forja en la primera plaza si le traes hierro y materiales de las sombras.', 'Llevas una pieza de arma. La Herrera la forja en la primera plaza si le traes hierro y materiales de las sombras.'],
  ['rojo', (c) => c.W.fight && c.W.boss.red > 0, 'Si el arma del guardián se pone roja, ese golpe no se para ni se desvía. Rueda.', 'Si el arma del guardián se pone roja, ese golpe no se para ni se desvía. Rueda.'],
  ['plano', (c) => c.W.lights > 0 && !c.s.fin.obra1 && !c.s.mis.obra1 && !c.W.hot, 'La Aparejadora tiene un plano con cinco sitios que ya no son como eran. Está en la primera plaza, cerca de la fragua.', 'La Aparejadora tiene un plano con cinco sitios que ya no son como eran. Está en la primera plaza, cerca de la fragua.'],
  ['gente', (c) => c.W.ally.lista().length > 0 && !c.s.ali && !c.W.hot, 'Ya hay quien quiere acompañarte. Elige a quién al descansar en una hoguera, en Compañía.', 'Ya hay quien quiere acompañarte. Elige a quién al descansar en una hoguera, en Compañía.'],
  ['abajo', (c) => c.W.sub.on && !c.W.hot, 'Aquí solo se ve lo que alumbra tu farol. Mira por las paredes: hay palancas, cofres y puertas.', 'Aquí solo se ve lo que alumbra tu farol. Mira por las paredes: hay palancas, cofres y puertas.'],
  ['espantajo', (c) => c.W.mobs.live.some((m) => m.type === 'espantajo' && m.hp > 0 && Math.hypot(m.pos.x - c.p.pos.x, m.pos.z - c.p.pos.z) < 18), 'Ese solo anda cuando no lo miras. No le des la espalda.', 'Ese solo anda cuando no lo miras. No le des la espalda.'],
];

// los mismos consejos con los botones del mando
const CON = {
  mover: () => 'Palo izquierdo para andar, derecho para mirar y ' + T(1) + ' sin soltar para correr. Candela te espera junto a la hoguera.',
  pelea: () => T(11) + ' (pulsa el palo derecho) fija al enemigo, ' + T(5) + ' pega y ' + T(1) + ' rueda. Rodar a tiempo no quita vida.',
  cura: () => 'Vas justo de vida. ' + T(2) + ' para beber del frasco, y hazlo lejos del enemigo.',
  guardia: () => 'Mantén ' + T(4) + ' para cubrirte. Si lo pulsas justo cuando llega el golpe, lo desvías y se queda vendido.',
  desvio: () => T(6) + ' desvía si lo pulsas cuando el golpe ya baja. El enemigo queda abierto y soltando chispas: pégale para rematarlo.',
  espalda: () => 'Ese no te ha visto. Acércate por detrás sin correr y dale con ' + T(7) + ': por la espalda es un golpe crítico.',
  objeto: () => T(3) + ' usa el objeto que llevas y cruceta abajo pasa al siguiente. El farolillo de aceite prende fuego al suelo.',
  arma: () => 'Tienes un arma nueva. Mírala en la bolsa con cruceta arriba y cámbiala con cruceta izquierda y derecha.',
  mapa: () => T(8) + ' abre el mapa. Desde él viajas a cualquier hoguera que hayas encendido.',
};
for (const p of PISTAS) p[4] = CON[p[0]];

export function logros(W, quest) {
  const el = document.querySelector('#hint'); let pinta = null; alCambiar(() => pinta?.()); let t = 0, ch = 0, ht = 0, gap = 0, px = null, pz = 0, sv = 0;
  const n = (o) => Object.keys(o || {}).length, ctx = () => ({ W, t, s: W.saga.s, p: W.player, done: quest.p.done, doce: quest.doce, paso: W.mis.step('principal'), enc: W.mis.enc, de: W.mis.de });
  const D = ['alba', 'noche', 'reparto', 'otra'];
  W.logros = () => { const c = ctx(); return Object.entries(LOGROS).map(([k, [nm, how, , pr]]) => ({ k, n: nm, how, ok: !!c.s.log[k], pr: pr?.(c), extra: D.includes(k) })); };
  W.resumen = () => { if (!W.mis || !W.player) return; const c = ctx(), s = c.s, st = Math.min(32, c.paso); s.pct = Math.min(100, Math.floor(45 * st / 32 + 20 * n(c.done) / 20 + 20 * c.enc / c.de + 5 * n(s.lamps) / 24 + 5 * n(s.azu) / 28 + 5 * n(s.pag) / 12)); s.act = c.paso === 99 ? 'Historia terminada' : W.mis.cur('principal')?.act || s.act; };
  W.pasa = (k) => { const a = W.saga.s.sta; a[k] = (a[k] || 0) + 1; };
  return (dt) => {
    const s = W.saga.s, p = W.player; t += dt; s.sta.t = (s.sta.t || 0) + dt; if (px !== null) { const d = Math.hypot(p.pos.x - px, p.pos.z - pz); if (d < 2) s.sta.m = (s.sta.m || 0) + d; } px = p.pos.x; pz = p.pos.z; if ((sv += dt) > 40 && !W.over) { sv = 0; W.saga.save(); }
    if (ht > 0 && (ht -= dt) <= 0) el.classList.remove('on'); if ((ch -= dt) > 0) return; ch = .8; if (W.over || W.talking() || W.fade) return; const c = ctx();
    for (const k in LOGROS) if (!s.log[k] && LOGROS[k][2](c)) { s.log[k] = 1; W.toast(LOGROS[k][0], 'Logro'); W.audio.lum(); W.saga.save(); break; }
    if (!W.op.pis || ht > 0 || (gap -= .8) > 0) return; const h = s.hint ||= {}; for (const [k, f, a, b, m] of PISTAS) if (!h[k] && f(c)) { h[k] = 1; pinta = () => { el.innerHTML = MANDO ? (m ? m() : a) : TOUCH ? b : a; }; pinta(); el.classList.add('on'); ht = 5 + a.length * .035; gap = 5; break; }
  };
}
