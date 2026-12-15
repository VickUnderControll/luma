// Moneda blanda del juego (gemas). Emite 'change' para refrescar la interfaz.
import { Emitter } from './events.js';

export class Wallet extends Emitter {
  constructor(store, field = 'gems') { super(); this.store = store; this.field = field; }
  get balance() { return this.store.data[this.field] | 0; }
  add(n, reason = '') {
    n = Math.max(0, Math.round(n));
    if (!n) return;
    this.store.data[this.field] = this.balance + n;
    this.store.data.stats.gemsEarned = (this.store.data.stats.gemsEarned | 0) + n;
    this.store.save();
    this.emit('change', this.balance, n, reason);
  }
  canAfford(n) { return this.balance >= n; }
  spend(n) {
    if (!this.canAfford(n)) return false;
    this.store.data[this.field] = this.balance - n;
    this.store.save();
    this.emit('change', this.balance, -n, 'spend');
    return true;
  }
}
