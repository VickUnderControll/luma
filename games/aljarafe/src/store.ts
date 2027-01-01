// Guardado: carpeta del usuario en escritorio, localStorage en navegador, memoria si no hay nada.
const K = 'aljarafe.'; const mem: Record<string, string> = {};
export const store = {
  get(k: string): string | null { try { return localStorage.getItem(K + k); } catch { return mem[k] ?? null; } },
  set(k: string, v: string) { mem[k] = v; try { localStorage.setItem(K + k, v); } catch { /* modo privado */ } },
  hot: null as string | null,
  load(): string | null { return window.aljarafe?.load() || this.get('save') || this.hot; },
  save(j: string) { this.set('save', j); window.aljarafe?.save(j); },
};
