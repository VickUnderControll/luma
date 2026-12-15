// Zonas del pueblo: qué guardián despierta cerca de ti, arena cerrada con niebla, viajes entre farolas y progreso guardado.
import * as THREE from 'three';
import { V3, clamp } from './util.js';
import { Boss } from './boss.js';
import { Toro } from './toro.js';
import { FOES } from './foes.js';
import { ARENA, groundH, setRing } from './stage.js';
import { CALLE, hondo } from './zonas.js';

export const slotKey = (n) => 'farolero-p' + (n > 1 ? n : ''), slot = () => clamp(+localStorage.getItem('farolero-slot') || 1, 1, 3); const KEY = slotKey(slot());
export class Quest {
  constructor(W, town, models, ready) {
    this.W = W; this.town = town; this.models = models; let p = {}; try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* partida nueva */ }
    this.p = { done: {}, at: 'farolero', mark: null, fires: {}, back: [], ...p }; this.redo = new Set(this.p.back); this.bosses = {};
    const mk = (z) => ({ ...z, foe: FOES[z.id], home: z.id === 'farolero' ? [1.6, -3, 0] : [...(z.home || [z.x, z.z]), 0] }); this.twelve = town.zones.map((z) => z.id); this.zones = [...town.zones, ...CALLE].map(mk); this.subs = hondo(W.sub).map(mk); this.all = [...this.zones, ...this.subs]; this.by = Object.fromEntries(this.all.map((z) => [z.id, z]));
    for (const z of this.all) { z.at = this.spot(z); z.home[2] = Math.atan2(z.at[0] - z.home[0], z.at[1] - z.home[1]); }
    const m = this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5.5, 72, 1, true), W.stage.fogRing); m.visible = false; m.renderOrder = 3; W.scene.add(m);
    // columna de luz sobre el destino marcado
    const b = this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 90, 20, 1, true).translate(0, 45, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 n,v; varying float y; void main(){ y=position.y/90.; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float k; varying vec3 n,v; varying float y; void main(){ float a=pow(abs(dot(n,v)),2.2)*pow(max(0.,1.-y),1.6)*k*.5; gl_FragColor=vec4(vec3(1.,.66,.3)*a,1.); }' })); b.visible = false; b.frustumCulled = false; b.renderOrder = 6; W.scene.add(b);
    this.by.apagador = { ...this.by.farolero, foe: FOES.apagador, home: [...this.by.farolero.home] }; ready?.(this); W.lights = this.doce; W.near = (boss, d) => this.inside(boss, d); if (!this.by[this.p.at]) this.p.at = 'farolero'; this.activate(this.p.at);
  }
  save() { if (this.W.borrada) return; this.p.back = [...this.redo]; try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch { /* sin almacenamiento */ } }
  get doce() { return this.twelve.filter((id) => this.p.done[id]).length; }
  avail(z) { return !z.need || (this.W.mis ? this.W.mis.step('principal') >= z.need : !!this.p.fires[z.id]) || !!this.p.done[z.id]; } get shown() { return this.zones.filter((z) => this.avail(z)); } // los que ya están en su sitio
  get last() { return !!this.W.mis?.final; } // con las doce encendidas, en la plaza espera otro
  alive(id) { const z = this.by[id]; if (z?.once && this.p.done[id]) return false; return (id === 'farolero' && this.last) || !this.p.done[id] || this.redo.has(id); }
  get zone() { return this.by[this.act]; }
  // punto de llegada: libre, en la calle y con el centro de la zona a la vista
  spot(z) {
    if (z.id === 'farolero') return [-1.7, 22, Math.PI]; if (z.at) return [...z.at, Math.atan2(z.home[0] - z.at[0], z.home[1] - z.at[1])]; const T = this.town, p = V3(); let best = null, bs = -1e9;
    for (let r = z.r + 2; r < z.r + 13; r += 1.5) for (let i = 0; i < 40; i++) {
      const a = i / 40 * 6.283, x = z.x + Math.sin(a) * r, zz = z.z + Math.cos(a) * r; if (T.inside(x, zz)) continue; p.set(x, 0, zz); T.collide(p, .7); const mv = Math.hypot(p.x - x, p.z - zz); if (mv > .05) continue;
      const d = V3(z.x - x, 0, z.z - zz).normalize(), y = groundH(x, zz) + 1.5, see = T.clip(V3(x, y, zz), d, r - 1) > r - 1.2, back = T.clip(V3(x, y, zz), d.clone().negate(), 6), rd = T.F.road(x, zz), s = (see ? 6 : 0) + Math.min(5, back) + (Math.abs(rd.d) < 2 ? 1 : 0) - Math.abs(r - z.r - 5) * .35; if (s > bs) { bs = s; best = [x, zz, Math.atan2(d.x, d.z)]; }
    }
    return best || [z.x, z.z + z.r + 3, Math.PI];
  }
  inside(b, d) { const z = this.by[b.id], p = this.W.player.pos; if (this.W.over || this.W.fade || this.W.wave || (b.id === 'farolero' && this.last)) return false; if (z.id === 'farolero') return d < 13 && p.x > ARENA.x0 + .3 && p.x < ARENA.x1 - .3 && p.z > ARENA.z0 + .6 && p.z < ARENA.z1 - .3; return Math.hypot(p.x - z.x, p.z - z.z) < Math.min(z.r - .8, 13); }
  activate(id) {
    const who = id === 'farolero' && this.last ? 'apagador' : id; if (this.act === id && this.boss?.id === who) return; const W = this.W, z = this.by[who]; if (this.boss) this.boss.show(false); this.act = id;
    let b = this.bosses[who]; if (!b) { b = this.bosses[who] = new (z.foe.rig === 'toro' ? Toro : Boss)(who, this.models[z.foe.rig], W, z.home); b.homeR = z.r; W.onBoss?.(b); } this.boss = W.boss = b; if (this.alive(id)) { b.show(true); b.reset(); } else { b.show(false); b.hp = 0; b.solid = false; } W.onActive?.(b, z); this.dark();
  }
  // con el guardián en pie, las farolas de su zona están apagadas
  dark() { const z = this.zone, u = this.town.dark.value; if (z.id !== 'farolero' && !z.sub && this.alive(z.id)) u.set(z.x, z.z, z.id === 'feriante' ? 52 : z.r + 9); else u.set(0, 0, 0); this.town.pa.set(1e9, 0, 0); }
  get fight() { return this.boss.on && this.boss.hp > 0 && this.boss.state !== 'wait'; }
  update(dt) {
    const W = this.W, p = W.player.pos, b = this.boss; { const f = this.fight, c = f && !!W.ally?.on; if (f !== W.fight && b.on && (b.crew || false) !== c && b.hp > 0) { const k = b.hp / b.max; b.crew = c; b.hp = Math.round(b.max * k); } } W.fight = this.fight;
    if (b.on) { const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z); if (d < 120 || W.fight) b.update(dt); else W.blight.intensity = 0; }
  }
  frame(dt) { // una vez por fotograma
    const W = this.W, p = W.player.pos; if (!W.fight && !W.over && (this.nt = (this.nt || 0) - dt) < 0) { this.nt = .4; let q = null, m = 95; const on = W.sub.on?.id; for (const z of on ? this.subs.filter((k) => k.sub === on) : this.shown) { const d = Math.hypot(z.x - p.x, z.z - p.z) - z.r; if (d < m) { m = d; q = z; } } if (q) this.activate(q.id); if (q && !q.sub && m < 14 && this.seen !== q.id) { this.seen = q.id; W.onArrive?.(q.id); } if (!q) this.seen = null; }
    const z = !W.sub.on && this.p.mark && this.pin(this.p.mark), bm = this.beam; bm.visible = false; if (z && this.act !== undefined) { const d = Math.hypot(z.x - p.x, z.z - p.z); if (d < z.r + 6) { this.p.mark = null; this.save(); } else { bm.visible = true; const f = Math.min(1, 240 / d); bm.position.set(p.x + (z.x - p.x) * f, groundH(z.x, z.z) * f + p.y * (1 - f) - 1, p.z + (z.z - p.z) * f); bm.scale.set(1 + f * d * .008, 1, 1 + f * d * .008); bm.material.uniforms.k.value = clamp((d - 14) / 30, 0, 1); } }
  }
  close(b) { const z = this.by[b.id], pl = z.id === 'farolero'; setRing(pl ? 'plaza' : { x: z.x, z: z.z, r: z.r }); for (const g of this.W.stage.gates) g.visible = pl; this.wall.visible = !pl; if (!pl) { this.wall.scale.set(z.r + .25, 1, z.r + .25); this.wall.position.set(z.x, groundH(z.x, z.z) + 2.1, z.z); } }
  open() { setRing(null); this.wall.visible = false; for (const g of this.W.stage.gates) g.visible = false; }
  win(b) { if (b.id === 'apagador') { this.save(); this.dark(); return; } this.p.done[b.id] = (this.p.done[b.id] || 0) + 1; this.redo.delete(b.id); this.W.lights = this.doce; this.save(); this.dark(); }
  // reaparecer o viajar: jugador en la farola de la zona y guardián en su sitio
  respawn(id = this.p.at, soft) { const z = this.by[id] || this.by.farolero; this.open(); z.sub ? this.W.sub.enter(z.sub) : this.W.sub.leave(); if (!soft) this.p.at = id; this.save(); this.activate(id); if (this.alive(id)) { this.boss.show(true); this.boss.reset(); } this.W.player.reset(...z.at); return z; }
  // en el mapa, lo de abajo se dibuja en su boca
  pin(id) { const z = this.by[id], b = z?.sub && this.W.bocas?.by[z.sub]; return b ? (this.pins ||= {})[id] ||= { ...z, x: b.x, z: b.z, r: 3 } : z; }
  get onMap() { return [...this.shown, ...this.subs.filter((z) => z.fire).map((z) => this.pin(z.id))]; }
  // salir a la calle por la boca
  leave(b) { this.open(); this.W.sub.leave(); let q = this.by.farolero, m = 1e9; for (const z of this.shown) { const d = Math.hypot(z.x - b.x, z.z - b.z); if (d < m) { m = d; q = z; } } this.act = null; this.activate(q.id); const P = this.W.player, k = [P.hp, P.flask, P.st]; P.reset(b.ax, b.az, b.yaw); [P.hp, P.flask, P.st] = k; }
  // descansar en una hoguera: vuelven los guardianes vencidos (sus farolas siguen contando) y aquí se reaparece al morir
  rest(id) { let n = 0; for (const z of this.all) if (!this.alive(z.id) && !z.once && this.p.done[z.id]) { this.redo.add(z.id); n++; } this.p.at = id; this.save(); if (this.alive(this.act)) { this.boss.show(true); this.boss.reset(); } this.dark(); return n; }
  again(id) { this.redo.add(id); this.save(); if (this.act === id) { this.boss.show(true); this.boss.reset(); this.dark(); } }
}
