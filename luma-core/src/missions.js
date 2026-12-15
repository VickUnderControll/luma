// Motor genérico de misiones. Cada juego define plantillas:
//   { id, stat, mode: 'sum' | 'best', target: (nivel)=>n, reward: (nivel)=>gemas }
// El juego informa estadísticas con report(stat, valor). Siempre hay `slots` misiones activas;
// al reclamar una, sube de nivel esa plantilla y se genera otra nueva (progresión infinita).
import { Emitter } from './events.js';

export class Missions extends Emitter {
  constructor(store, templates, wallet, slots = 3) {
    super();
    this.store = store; this.templates = templates; this.wallet = wallet; this.slots = slots;
    this.byId = Object.fromEntries(templates.map((t) => [t.id, t]));
    const m = this.m;
    m.active = (m.active || []).filter((x) => this.byId[x.tid]);
    while (m.active.length < slots) m.active.push(this._create());
    store.save();
  }
  get m() { return this.store.data.missions; }

  _create() {
    const used = new Set((this.m.active || []).map((x) => x.tid));
    const pool = this.templates.filter((t) => !used.has(t.id));
    const tpl = pool[Math.floor(Math.random() * pool.length)] || this.templates[0];
    const level = this.m.levels[tpl.id] | 0;
    return { tid: tpl.id, level, target: tpl.target(level), reward: tpl.reward(level), progress: 0, done: false };
  }

  report(stat, value) {
    let changed = false;
    for (const mi of this.m.active) {
      const tpl = this.byId[mi.tid];
      if (!tpl || tpl.stat !== stat || mi.done) continue;
      mi.progress = tpl.mode === 'best' ? Math.max(mi.progress, value) : mi.progress + value;
      changed = true;
      if (mi.progress >= mi.target) {
        mi.progress = mi.target; mi.done = true;
        this.emit('complete', mi, tpl);
      }
    }
    if (changed) { this.store.save(); this.emit('change'); }
  }

  claimable() { return this.m.active.filter((x) => x.done).length; }

  claim(index) {
    const mi = this.m.active[index];
    if (!mi || !mi.done) return 0;
    this.wallet.add(mi.reward, 'mission');
    this.m.levels[mi.tid] = (this.m.levels[mi.tid] | 0) + 1;
    this.m.completed = (this.m.completed | 0) + 1;
    this.m.active.splice(index, 1, this._create());
    this.store.save();
    this.emit('change');
    return mi.reward;
  }
}
