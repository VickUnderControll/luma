// Guardado persistente. En Android usa @capacitor/preferences (SharedPreferences, sobrevive
// a limpiezas de caché del WebView) y localStorage como respaldo / en navegador.
import { Capacitor } from '@capacitor/core';

function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

// Mezcla los datos guardados sobre los valores por defecto (así las versiones nuevas
// del juego pueden añadir campos sin romper partidas antiguas).
function merge(def, val) {
  if (val === undefined || val === null) return clone(def);
  if (def && typeof def === 'object' && !Array.isArray(def)) {
    if (typeof val !== 'object' || Array.isArray(val)) return clone(def);
    const out = { ...val };
    for (const k of Object.keys(def)) out[k] = merge(def[k], val[k]);
    return out;
  }
  if (Array.isArray(def)) return Array.isArray(val) ? val : clone(def);
  if (def !== undefined && def !== null && typeof val !== typeof def) return clone(def);
  return val;
}

export class Store {
  constructor(key, defaults) {
    this.key = key;
    this.defaults = defaults;
    this.data = clone(defaults);
    this._timer = null;
    this._prefs = null;
  }

  async load() {
    let raw = null;
    if (Capacitor.isNativePlatform()) {
      try {
        const { Preferences } = await import('@capacitor/preferences');
        this._prefs = Preferences;
        const r = await Preferences.get({ key: this.key });
        if (r && r.value) raw = JSON.parse(r.value);
      } catch (e) { console.warn('Preferences no disponible', e); }
    }
    if (!raw) {
      try { raw = JSON.parse(localStorage.getItem(this.key)); } catch { raw = null; }
    }
    this.data = merge(this.defaults, raw || undefined);
    return this;
  }

  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    clearTimeout(this._timer);
    const json = JSON.stringify(this.data);
    try { localStorage.setItem(this.key, json); } catch { /* lleno o bloqueado */ }
    if (this._prefs) this._prefs.set({ key: this.key, value: json }).catch(() => {});
  }

  reset() {
    this.data = clone(this.defaults);
    this.flush();
  }
}
