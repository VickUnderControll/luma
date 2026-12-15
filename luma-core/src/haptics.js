// Vibración háptica (Capacitor Haptics en Android, navigator.vibrate como respaldo).
import { Capacitor } from '@capacitor/core';

export class Haptics {
  constructor(enabled = true) { this.enabled = enabled; this.h = null; this.native = Capacitor.isNativePlatform(); }
  async init() {
    if (!this.native) return;
    try { const m = await import('@capacitor/haptics'); this.h = m.Haptics; this.Style = m.ImpactStyle; this.Notif = m.NotificationType; } catch { /* sin háptica */ }
  }
  _web(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch { /* */ } }
  light() { if (!this.enabled) return; if (this.h) this.h.impact({ style: this.Style.Light }).catch(() => {}); else this._web(8); }
  medium() { if (!this.enabled) return; if (this.h) this.h.impact({ style: this.Style.Medium }).catch(() => {}); else this._web(16); }
  heavy() { if (!this.enabled) return; if (this.h) this.h.impact({ style: this.Style.Heavy }).catch(() => {}); else this._web([30, 40, 60]); }
  success() { if (!this.enabled) return; if (this.h) this.h.notification({ type: this.Notif.Success }).catch(() => {}); else this._web([10, 30, 10]); }
}
