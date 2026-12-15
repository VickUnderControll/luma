// Recompensa diaria con racha de 7 días (si faltas un día, la racha vuelve al día 1).
function key(d) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

export class Daily {
  constructor(store, rewards) { this.store = store; this.rewards = rewards; }
  get d() { return this.store.data.daily; }

  status(now = new Date()) {
    const today = key(now);
    const y = new Date(now); y.setDate(y.getDate() - 1);
    const yesterday = key(y);
    const canClaim = this.d.last !== today;
    let streak = this.d.streak | 0;
    if (canClaim) streak = this.d.last === yesterday ? streak + 1 : 1;
    const dayIndex = (Math.max(1, streak) - 1) % this.rewards.length;
    return { canClaim, streak, dayIndex, reward: this.rewards[dayIndex], rewards: this.rewards };
  }

  claim(multiplier = 1) {
    const s = this.status();
    if (!s.canClaim) return 0;
    this.d.last = key(new Date());
    this.d.streak = s.streak;
    this.store.save();
    return s.reward * multiplier;
  }
}
