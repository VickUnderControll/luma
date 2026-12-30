// Desvío con botón propio y golpes críticos: por la espalda y al que se ha quedado abierto. Quien los sufre se queda sujeto hasta que acaba.
import { V3, angDiff, clamp, damp, turn } from './util.js';

const k = (t, g, d, tw = 0, p = 0, lh = 0, e) => ({ t, g, d, tw, p, lh, e });
// el desvío barre de dentro afuera; solo cuenta el tramo de en medio y fallarlo deja vendido
export const PARRY = { dur: .74, on: [.05, .29], st: 12, keys: (I) => [{ t: 0, ...I }, k(.06, [-.2, .24, .4], [-.8, .55, .25], .55, .08), k(.2, [.44, .44, .42], [.62, .74, .25], -.45, 0, 0, 'out'), k(.36, [.5, .4, .28], [.8, .55, 0], -.6, 0), { t: .74, ...I }] };
const CLAVA = (I, lh) => [{ t: 0, ...I }, k(.26, [.36, .16, -.24], [0, .03, 1], -.85, .04, lh), k(.37, [.06, .2, .64], [0, .04, 1], .45, .32, lh * .6, 'in'), k(.8, [.07, .24, .56], [0, .12, 1], .35, .22, lh * .6), k(.97, [.38, .22, -.06], [.12, .12, 1], -.8, -.04, lh, 'out'), k(1.12, [.4, .16, -.04], [.3, -.1, .95], -.7, 0, lh), { t: 1.42, ...I }];
const MAZA = (I) => [{ t: 0, ...I }, k(.25, [.46, .34, -.1], [.8, .4, -.5], -1.05, 0, .9), k(.37, [.1, .14, .54], [.15, .1, 1], .1, .26, 1, 'in'), k(.5, [.06, .12, .5], [0, .1, 1], .15, .24, 1), k(.8, [.14, .88, -.02], [0, .58, -.82], -.25, -.34, 1), k(.95, [.08, -.06, .56], [0, -.38, .92], .05, .6, 1, 'in'), k(1.12, [.08, -.1, .54], [0, -.45, .88], .05, .55, 1), { t: 1.42, ...I }];
const PUNTA = { espada: 0, corta: 0, estoque: 0, lanza: .85 }, T1 = .37, T2 = .95, FIN = 1.42;
export const criticas = (set, I) => (set in PUNTA ? CLAVA(I, PUNTA[set]) : MAZA(I));

// ¿hay alguien a quien rematar? `boton` fuerte sirve para los dos; el ligero, solo para el que está abierto
export function presa(W, P, heavy) {
  let best = null, bd = 9; for (const q of W.targets?.(P.pos, 1.6) || []) {
    if (q.hp <= 0 || (q.boss && !W.fight) || Math.abs(q.pos.y - P.pos.y) > 1.2 || (q.y || 0) > .3) continue; const to = Math.atan2(q.pos.x - P.pos.x, q.pos.z - P.pos.z); if (Math.abs(angDiff(P.face, to)) > 1) continue;
    const abierto = !!q.open && q.stunned, espalda = heavy && !abierto && q.sujeta && q.rig && !q.wild && q.state !== 'crit' && !q.lf && Math.cos(q.yaw - to) > .6; if (!abierto && !espalda) continue;
    const d = Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) - q.rad; if (d < bd) { bd = d; best = { q, to, espalda }; }
  } return best;
}
export function empieza(P, { q, to, espalda }) {
  P.pre = { q, espalda, to, d0: Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z), d1: q.rad + (q.boss ? .75 : .5), n: 0 }; q.open = false; q.sujeta?.(); P.set('crit'); P.gd = 0; P.vel.set(0, 0, 0); P.use(18); P.rig.play('idle', .1, 1); P.lf = -1; P.ck = criticas(P.arm.set, P.S.idle);
}
// devuelve true al terminar
export function remata(P, dt) {
  const W = P.W, c = P.pre, q = c.q, t = P.t; P.inv = Math.max(P.inv, .3); P.face = P.yaw = turn(P.yaw, c.to, 16 * dt);
  if (c.n < 2 && q.hp > 0) {
    const u = clamp(t / .3, 0, 1), d = c.d0 + (c.d1 - c.d0) * u * u * (3 - 2 * u); P.pos.x = q.pos.x - Math.sin(c.to) * d; P.pos.z = q.pos.z - Math.cos(c.to) * d; if (q.boss) { if (q.state === 'stun') q.t = Math.min(q.t, .6); } else q.yaw = turn(q.yaw, c.espalda ? c.to : c.to + Math.PI, 12 * dt);
    if (!q.boss) q.lean = damp(q.lean || 0, t < T1 ? 0 : c.espalda ? -.16 : .2, 14, dt);
  }
  if (!P.sw && t > T1 - .1) { P.sw = true; W.audio.swing(true); }
  const at = () => { const p = q.spot(V3()); if (q.boss) p.set(q.pos.x, Math.min(p.y, P.pos.y + 1.25), q.pos.z); return p.addScaledVector(V3(Math.sin(c.to), 0, Math.cos(c.to)), -q.rad * .6); };
  if (c.n === 0 && t > T1) { c.n = 1; if (q.hp > 0) { const p = at(); W.fx.blood(p); W.fx.chips(p, V3(0, 0, 0)); W.fx.sparks(p, 16, [1, .75, .4]); W.fx.stop = .13; W.fx.shake = Math.max(W.fx.shake, .35); W.audio.stab(); } }
  if (c.n === 1 && t > T2) {
    c.n = 2; if (q.hp > 0) {
      const A = P.arm, dir = V3(Math.sin(c.to), 0, Math.cos(c.to)), p = at(), n = Math.max(P.S.hv.dmg, 60) * P.power() * (q.boss ? 2 : c.espalda ? 2.2 : 2.6) * (A.crit || 1) ** .6 * (q.boss && W.saga.on('cencerro') ? 1.12 : 1);
      if (q.boss) { q.damage(n, p, dir, true, .2); if (q.state === 'stun') q.t = Math.max(q.t, 1.1); } else q.suelta(n, p, dir);
      if (W.saga.on('trompo')) W.blast(q.pos.clone(), 2.2, 20); W.saga.rub(.7); W.onHit?.(q, n); W.fx.blood(p); W.fx.blood(p); W.fx.sparks(p, 30, [1, .7, .3]); W.fx.stop = .15; W.fx.shake = Math.max(W.fx.shake, .5); W.audio.stab(true);
    }
  }
  return t > FIN;
}
