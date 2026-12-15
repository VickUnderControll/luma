// Quién puede recibir golpes, qué hace el golpe fuerte de cada arma y qué pasa con lo que se tira.
import { V3, angDiff, clamp } from './util.js';
import { groundH } from './stage.js';
import { spikeMat } from './foes.js';

export function combat(W, stage) {
  const out = [], list = () => { out.length = 0; const b = W.boss; if (b?.on && b.hp > 0 && !b.gone) out.push(b); if (W.mobs) for (const m of W.mobs.live) if (m.hp > 0) out.push(m); return out; };
  W.folk = () => (W.ally?.up ? [W.player, W.ally] : [W.player]); // a quién le pueden dar los enemigos
  W.targets = (p, r) => list().filter((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < r + (q.rad || .5));
  // el enemigo más a mano dentro de un cono; el jefe dormido no cuenta para no despertarlo de lejos
  W.aim = (P, r, cone, yaw = P.face) => { let best = null, bs = 1e9; for (const q of list()) { if (q.boss && !W.fight) continue; const dx = q.pos.x - P.pos.x, dz = q.pos.z - P.pos.z, d = Math.hypot(dx, dz) - (q.rad || .4), a = Math.abs(angDiff(yaw, Math.atan2(dx, dz))); if (d > r || a > cone) continue; const s = d + a * 2.4; if (s < bs) { bs = s; best = q; } } return best; };
  const sight = (P, q) => { const o = V3(P.pos.x, P.pos.y + 1.5, P.pos.z), d = V3(q.pos.x, q.pos.y + 1.3, q.pos.z).sub(o), l = d.length(); return !W.town || W.town.clip(o, d.normalize(), l) > l - .6; };
  W.lock = (side = 0) => { // fijar, soltar o pasar al de al lado
    const P = W.player, cy = W.cam.yaw; if (P.lock && !side) { P.lock = false; return; }
    if (side) { const a0 = Math.atan2(W.tgt.pos.x - P.pos.x, W.tgt.pos.z - P.pos.z); let b = null, m = 9; for (const q of list()) { if (q === W.tgt || (q.boss && !W.fight) || Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) > 24) continue; const a = angDiff(a0, Math.atan2(q.pos.x - P.pos.x, q.pos.z - P.pos.z)) * -side; if (a > .02 && a < m && sight(P, q)) { m = a; b = q; } } if (b) W.tgt = b; return; }
    let b = null, bs = 1e9; for (const q of list()) { const dx = q.pos.x - P.pos.x, dz = q.pos.z - P.pos.z, d = Math.hypot(dx, dz), a = Math.abs(angDiff(cy, Math.atan2(dx, dz))); if (d > 28 || a > 1.25) continue; if (q.boss && !W.fight && d > 24) continue; const s = d + a * 9; if (s < bs && sight(P, q)) { bs = s; b = q; } } if (b) { W.tgt = b; P.lock = true; } else W.look = cy !== undefined ? P.face : null;
  };
  W.keepLock = () => { const P = W.player; if (!P.lock) return; const q = W.tgt; if (q && q.hp > 0 && (q.boss ? q.on : q.act) && Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) < 32) return; P.lock = false; if (W.over) return; const n = W.aim(P, 14, 3.2, W.cam.yaw); if (n) { W.tgt = n; P.lock = true; } };
  // daño en área del jugador
  W.blast = (p, r, dmg, o = {}) => { let n = 0; for (const q of list()) { if (q.boss && !W.fight) continue; const dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz); if (d > r + (q.rad || .4) * .7 || o.skip?.has(q)) continue; o.skip?.add(q); n++; const dir = V3(dx, 0, dz).normalize(); if (dmg) q.damage(dmg, V3(q.pos.x, q.pos.y + 1, q.pos.z), dir, !!o.heavy, o.po || 1); if (q.hp > 0) { if (o.stun) q.boss ? q.jolt(q.max * .035) : q.daze(o.stun); if (o.slow) q.slow = o.slow; if (o.push && !q.boss) q.vel.addScaledVector(dir, o.push); } } if (!o.quiet) W.fx.impact(p, .8); return n; };
  W.struck = (q) => { const p = q.m.position; for (const e of list()) { if ((e.boss && !W.fight) || q.o.seen?.has(e)) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, h = e.tall || 2; if (Math.hypot(dx, dz) > (e.rad || .4) + q.k.r + .1 || p.y < e.pos.y - .3 || p.y > e.pos.y + h + .4) continue; (q.o.seen ||= new Set()).add(e); if (q.o.dmg) e.damage(q.o.dmg, p.clone(), q.v.clone().setY(0).normalize(), false, q.o.po || 1); if (q.o.pierce) return false;
      if (q.o.bounce) { let b = null, m = 9; for (const x of list()) if (!q.o.seen.has(x) && !(x.boss && !W.fight)) { const d = Math.hypot(x.pos.x - p.x, x.pos.z - p.z); if (d < m) { m = d; b = x; } } if (b) { const s = Math.max(9, Math.hypot(q.v.x, q.v.z)), T = Math.max(.2, m / s); q.v.set((b.pos.x - p.x) / T, (b.pos.y + 1 - p.y) / T + 4.5 * T, (b.pos.z - p.z) / T); q.t = 0; W.audio.tone(.12, 190, 90, .3, 'triangle'); return false; } } return true; } return false; };
  W.landed = (q) => { const p = q.m.position, o = q.o; if (o.blast) W.blast(p, o.blast, o.bd || 0, { stun: o.stun, quiet: true, po: o.po }); if (o.cloud) { for (let i = 0; i < 46; i++) { const a = Math.random() * 6.3, s = Math.random() * 3; W.fx.dust.add(p.x, p.y + .3, p.z, Math.cos(a) * s, .3 + Math.random() * 1.4, Math.sin(a) * s, 1.6 + Math.random(), .7 + Math.random() * .6, [.92, .92, .88], .5, -.05, 2.2, 1); } } };
  // charcos del jugador: queman o frenan a los demás
  W.soak = (q, dt) => { for (const e of list()) { if (e.boss && !W.fight) continue; if (Math.hypot(e.pos.x - q.x, e.pos.z - q.z) > q.o.r + (e.rad || .4) * .5) continue; if (q.o.slow) e.slow = .4; if (q.o.dps) e.fire = Math.max(e.fire || 0, q.o.dps); } }; // varios charcos juntos queman como el más fuerte, no como la suma
  W.wounds = (dt) => { for (const e of list()) { if (e.slow > 0) e.slow -= dt; if (e.fire) { e.sear = (e.sear || 0) + Math.min(e.fire, e.boss ? 26 : 90) * (e.boss ? .55 : 1) * dt; e.fire = 0; if (e.sear > 9) { const n = e.sear; e.sear = 0; e.damage(n, V3(e.pos.x, e.pos.y + .5, e.pos.z), V3(0, 0, 0), false, e.boss ? 0 : .3); } } // a los guardianes el fuego les hace menos y no los desequilibra
    if (e.bleed > 0) { e.bleed -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .5) { e.bt = 0; W.fx.blood(V3(e.pos.x, e.pos.y + 1, e.pos.z)); e.damage(e.boss ? 14 : 9, V3(e.pos.x, e.pos.y + 1, e.pos.z), V3(0, 0, 0), false, .2); } } } };

  // efecto de cada arma en su golpe fuerte; en los pesados, también el golpe de arriba levanta polvo
  W.strike = (P, A) => {
    const f = V3(Math.sin(P.face), 0, Math.cos(P.face)), reach = P.arm.hi + .25, at = P.pos.clone().addScaledVector(f, reach), pw = P.power(), fire = 1 + .05 * (W.saga?.lv.luz || 0), g = (p) => p.setY(groundH(p.x, p.z)), fx = W.fx, au = W.audio;
    if (P.arm.set === 'honda') { shoot('piedra', A.heavy ? 21 : 24, A.heavy ? 66 : 24, A.heavy ? { blast: 1.7, bd: 26 * pw, po: 2.2, big: 1 } : { po: .8 }); au.noise(.16, 900, 2600, .3, 'bandpass', 1.4); W.saga.rub(.2); return; }
    if (P.arm.set === 'pesada' && A.ev) { g(at); fx.impact(at, A.heavy ? .85 : .45); fx.crack(at.x, at.z, A.heavy ? 3 : 1.8); au.boom(A.heavy ? .6 : .3); W.blast(at, A.heavy ? 1.5 : 1, A.dmg * pw * .45, { quiet: true, push: 2, skip: new Set(P.hits) }); }
    if (!A.heavy || !P.arm.fx || P.st <= 0 || W.saga.dur(P.armId) <= 0) { if (P.arm.fx === 'luz' && A === P.S.l3) shoot('arc', 13, 26, { pierce: true }); return; }
    function shoot(kind, v, dmg, o = {}) { const y = kind === 'arc' ? .95 : 1.35, s = V3(P.pos.x + f.x * .7, P.pos.y + y, P.pos.z + f.z * .7), t = P.lock ? W.tgt : W.aim(P, 16, .5), a = (t ? Math.atan2(t.pos.x - s.x, t.pos.z - s.z) : P.face) + (o.da || 0), d = t ? Math.hypot(t.pos.x - s.x, t.pos.z - s.z) : 9, T = Math.max(.2, d / v), gr = kind === 'arc' ? 0 : 9; fx.shot(s, V3(Math.sin(a) * v, gr ? ((t ? t.pos.y + .8 : groundH(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d)) - s.y) / T + gr * T / 2 : 0, Math.cos(a) * v), { kind, g: gr, dmg: dmg * pw, mine: true, ...o }); }
    P.st = Math.max(0, P.st - 8);
    switch (P.arm.fx) {
      case 'fuego': fx.pool(at.x, at.z, { kind: 'fire', r: 1.9, dps: 20 * pw * fire, life: 5, warm: .15, mine: true }); fx.sparks(at, 40); break;
      case 'olivas': for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.random(), r = 1.6 + Math.random() * 2; fx.drop(P.pos.x + Math.sin(a) * r, P.pos.z + Math.cos(a) * r, .35 + i * .08, { kind: 'olive', r: 1.1, dmg: 17 * pw, mine: true }); } break;
      case 'farolillos': for (const q of [-.26, 0, .26]) shoot('lantern', 12, 18, { da: q, fire: true }); au.swing(true); break;
      case 'onda': fx.ring(P.pos, 5.5, 0, false, { mine: true, v: 12 }); W.blast(P.pos, 4.6, 30 * pw, { quiet: true, po: 2.4, push: 6, heavy: true, skip: new Set() }); au.boom(1); break;
      case 'niebla': break;
      case 'campana': fx.ring(P.pos, 6, 0, true, { mine: true, v: 9 }); au.bell(130, .5); W.blast(P.pos, 5.4, 16 * pw, { quiet: true, stun: 2.4 }); break;
      case 'agua': fx.pool(P.pos.x, P.pos.z, { kind: 'water', r: 3.2, slow: .5, dps: 0, life: 7, warm: .2, mine: true }); W.blast(P.pos, 3.2, 14 * pw, { quiet: true, push: 5 }); break;
      case 'tierra': spikes(5, (i) => [P.pos.x + f.x * (2 + i * 1.15), P.pos.z + f.z * (2 + i * 1.15), i * .06], 26 * pw, 'clay'); break;
      case 'hierro': spikes(7, (i) => [P.pos.x + Math.sin(P.face + (i - 3) * .75) * 2.3, P.pos.z + Math.cos(P.face + (i - 3) * .75) * 2.3, .05 + Math.abs(i - 3) * .05], 28 * pw * fire, 'iron'); break;
      case 'cal': fx.pool(at.x, at.z, { kind: 'lime', r: 2.4, dps: 20 * pw, life: 6, warm: .25, mine: true }); W.blast(at, 2.4, 0, { quiet: true, stun: .9 }); break;
      case 'tajo': case 'luz': shoot('arc', 15, P.arm.fx === 'luz' ? 46 : 40, { pierce: true }); au.swing(true); if (P.arm.fx === 'luz') fx.sparks(at.setY(P.pos.y + 1), 24, [1, .85, .5]); break;
      case 'marea': for (const q of W.targets(P.pos, 7)) if (!q.boss && q.hp > 0) { const dx = P.pos.x - q.pos.x, dz = P.pos.z - q.pos.z, l = Math.hypot(dx, dz) || 1; if ((dx * f.x + dz * f.z) / l < -.3) { q.vel?.set(dx / l * l * 4, 0, dz / l * l * 4); q.slow = 4; } } fx.ring(P.pos, 5, 0, false, { mine: true, c: 0x4fe0c8, v: 13 }); break;
      case 'tonel': W.sub.roll2(P.pos.x + f.x * 1.3, P.pos.z + f.z * 1.3, f.x, f.z, { v: 11, len: 15, dmg: 40 * pw }); au.hitWood(true); break;
      case 'barrena': setTimeout(() => { if (W.over) return; W.blast(at.clone(), 1.9, 30 * pw, { quiet: true, po: 1.2 }); fx.sparks(at, 26, [1, .8, .35]); au.hitWood(true); }, 170); break;
      case 'cohetes': for (const q of [-.5, -.25, 0, .25, .5]) shoot('cohete', 15, 15, { da: q }); au.noise(.3, 1800, 700, .25, 'bandpass', 1.2); break;
      case 'pajaros': for (const q of [-.3, 0, .3]) shoot('grajo', 13, 20, { da: q, po: .6 }); break;
      case 'encender': for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; fx.pool(P.pos.x + Math.sin(a) * 2.3, P.pos.z + Math.cos(a) * 2.3, { kind: 'fire', r: 1, dps: 22 * pw * fire, life: 4, warm: .2, mine: true }); } au.ignite(); break;
      case 'brasas': for (let i = 0; i < 4; i++) fx.pool(P.pos.x - f.x * i * .9, P.pos.z - f.z * i * .9, { kind: 'fire', r: .85, dps: 20 * pw * fire, life: 3.4, warm: .1 + i * .05, mine: true }); break;
      case 'hora': fx.ring(P.pos, 7, 0, true, { mine: true, c: 0xffe0a0, v: 14 }); au.bell(523, .4); W.blast(P.pos, 6.4, 12 * pw, { quiet: true, stun: 3 }); for (const q of W.targets(P.pos, 7)) q.slow = 5; break;
      case 'chispas': for (const q of [-.42, -.14, .14, .42]) shoot('ember', 13, 15, { da: q, po: .8 }); fx.pool(at.x, at.z, { kind: 'fire', r: 1.3, dps: 24 * pw * fire, life: 4, warm: .1, mine: true }); W.blast(at, 2.2, 14 * pw, { quiet: true, stun: 1.4 }); au.hitMetal(true); break;
      case 'sombra': P.ghost = .5; W.fx.puff(P.pos, .35); break;
      case 'astillas': W.blast(at, 1.8, 18 * pw, { quiet: true, po: 1.8, push: 5, heavy: true }); fx.crack(at.x, at.z, 2.4); au.hitWood(true); break;
      case 'ensarta': shoot('arc', 17, 22, { pierce: true }); break;
      case 'noria': fx.ring(P.pos, 4.6, 0, false, { mine: true, v: 11 }); for (const q of W.targets(P.pos, 5)) if (!q.boss && q.hp > 0) { const dx = P.pos.x - q.pos.x, dz = P.pos.z - q.pos.z, l = Math.hypot(dx, dz) || 1; q.vel?.set(dx / l * 7, 0, dz / l * 7); q.slow = 2.5; } au.hitMetal(true); break;
      case 'balon': shoot('football', 15, 28, { bounce: true, po: 1.4 }); au.tone(.14, 170, 80, .5, 'triangle'); break;
    }
    function spikes(n, at2, dmg, kind) { const m = (W.spk ||= {})[kind] ||= spikeMat(kind); for (let i = 0; i < n; i++) { const [x, z, t] = at2(i); fx.spike(x, z, t + .02, dmg, m, kind, true); } au.crunch(); }
  };
  W.useItem = (it, P) => {
    const fire = 1 + .05 * W.saga.lv.luz; if (it === 'mollete') { P.buff.mollete = 10; W.audio.heal(); } else if (it === 'mecha') { P.buff.mecha = 45; W.audio.ignite(); } else if (it === 'cafe') { P.buff.cafe = 60; W.audio.heal(); } else if (it === 'piedra') { W.saga.whet(); W.saga.save(); W.audio.hitMetal(false); W.fx.sparks(P.sword.localToWorld(V3(0, .6, 0)), 34, [1, .8, .4]); W.toast?.(P.arm.n, 'Afilada'); }
    else { const t = P.lock ? W.tgt : W.aim(P, 13, .7), s = V3(P.pos.x + Math.cos(P.face) * .3 + Math.sin(P.face) * .3, P.pos.y + 1.7, P.pos.z - Math.sin(P.face) * .3 + Math.cos(P.face) * .3), a = t ? Math.atan2(t.pos.x - s.x, t.pos.z - s.z) : P.face, d = t ? Math.hypot(t.pos.x - s.x, t.pos.z - s.z) : clamp(9 - W.cam.pitch * 8, 4, 13), v = 13, T = Math.max(.25, d / v), y1 = t ? t.pos.y + .7 : groundH(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d); W.audio.swing(false);
      W.fx.shot(s, V3(Math.sin(a) * v, (y1 - s.y) / T + 4.5 * T, Math.cos(a) * v), it === 'cal' ? { kind: 'lime', g: 9, dmg: 6, mine: true, cloud: true, blast: 2.8, bd: 8, stun: 3 } : { kind: 'lantern', g: 9, dmg: 24 * fire, mine: true, fire: true, blast: 1.9, bd: 34 * fire * (1 + .04 * W.lights) }); }
  };
  void stage;
}
