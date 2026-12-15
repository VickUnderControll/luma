// Emisor de eventos minimalista compartido por todos los módulos de la serie.
export class Emitter {
  constructor() { this._h = {}; }
  on(evt, fn) { (this._h[evt] ||= []).push(fn); return () => this.off(evt, fn); }
  off(evt, fn) { const a = this._h[evt]; if (!a) return; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  emit(evt, ...args) { (this._h[evt] || []).slice().forEach((fn) => { try { fn(...args); } catch (e) { console.error(e); } }); }
}
