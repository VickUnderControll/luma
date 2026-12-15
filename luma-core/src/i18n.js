// Traducciones sencillas. El juego registra diccionarios { es:{...}, en:{...} }.
let dicts = {}, lang = 'es', dict = {};

export function setupI18n(all, forced) {
  dicts = all;
  const nav = (navigator.language || 'es').slice(0, 2).toLowerCase();
  lang = forced && dicts[forced] ? forced : (dicts[nav] ? nav : (dicts.en ? 'en' : Object.keys(dicts)[0]));
  dict = dicts[lang];
  document.documentElement.lang = lang;
  applyI18n();
  return lang;
}
export function getLang() { return lang; }
export function languages() { return Object.keys(dicts); }

export function t(key, vars) {
  let s = dict[key] ?? dicts.es?.[key] ?? key;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
  return s;
}
// Para textos con variante por idioma dentro de datos: { es:'Hola', en:'Hi' }
export function tr(obj) { return typeof obj === 'string' ? obj : (obj?.[lang] ?? obj?.es ?? ''); }

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
}
