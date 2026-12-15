// Sectores = "escalones" de dificultad de LUMA · Marea.
// Cada sector dura SECTOR_LEN unidades de distancia, tiene su paleta (cielo + mar),
// su tonalidad musical y presenta UNA amenaza nueva que luego se mezcla con las anteriores.
// Tras el sector 7 el ciclo se repite más rápido (tier) -> juego infinito.
export const SECTOR_LEN = 6500;

export const SECTORS = [
  { name: { es: 'Bahía Lunar', en: 'Moon Bay' }, intro: null,
    skyTop: '#050a24', skyBot: '#1b2a6b', seaTop: '#0c4b7a', seaBot: '#020b1f', accent: '#6ff0ff', glow: '#7fd8ff', coral: '#ff7ab8', key: 2 },
  { name: { es: 'Jardín de Medusas', en: 'Jelly Garden' }, intro: 'jelly',
    skyTop: '#12061f', skyBot: '#4a1859', seaTop: '#3a1a6b', seaBot: '#07041a', accent: '#ff9cf0', glow: '#d58bff', coral: '#ff6fd8', key: 7 },
  { name: { es: 'Corrientes', en: 'Currents' }, intro: 'current',
    skyTop: '#03141c', skyBot: '#0f4b57', seaTop: '#0a6f76', seaBot: '#011418', accent: '#5fffd0', glow: '#62ffd8', coral: '#ffd36b', key: 9 },
  { name: { es: 'Cielo Espinoso', en: 'Thorn Sky' }, intro: 'urchin',
    skyTop: '#1c0a05', skyBot: '#6b2c12', seaTop: '#6a2a3a', seaBot: '#12050c', accent: '#ffb36b', glow: '#ff9a5a', coral: '#ffd27a', key: 4 },
  { name: { es: 'Paso de Anguilas', en: 'Eel Pass' }, intro: 'eel',
    skyTop: '#020f12', skyBot: '#0b3a2c', seaTop: '#0e5a3e', seaBot: '#010d08', accent: '#b6ff6b', glow: '#8dff8a', coral: '#5fffd0', key: 0 },
  { name: { es: 'Tormenta Eléctrica', en: 'Thunderstorm' }, intro: 'storm',
    skyTop: '#05050f', skyBot: '#2a2c4a', seaTop: '#232c5a', seaBot: '#03040e', accent: '#fff36b', glow: '#bfc8ff', coral: '#9fb4ff', key: 5 },
  { name: { es: 'Abismo', en: 'Abyss' }, intro: 'mix',
    skyTop: '#000207', skyBot: '#081a2a', seaTop: '#0b2a45', seaBot: '#000105', accent: '#ffffff', glow: '#6ff0ff', coral: '#ff7ab8', key: 2 },
];

const FEATURES = ['jelly', 'current', 'urchin', 'eel', 'storm'];
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

export function sectorInfo(dist) {
  const si = Math.floor(Math.max(0, dist) / SECTOR_LEN);
  const local = Math.max(0, dist) % SECTOR_LEN;
  const def = SECTORS[si % SECTORS.length];
  const tier = Math.floor(si / SECTORS.length);
  return { si, local, def, tier, suffix: ROMAN[Math.min(tier, ROMAN.length - 1)] };
}

// Dificultad en escalera ("sierra"): sube dentro del sector y baja un poco al empezar el siguiente.
export function difficulty(dist) {
  const { si, local } = sectorInfo(dist);
  let d = si + (local / SECTOR_LEN) * 0.85;
  if (si > 0 && local < SECTOR_LEN * 0.15) d -= 0.75;
  return Math.max(0, d);
}

// Probabilidad de cada amenaza en un tramo: la del sector actual domina, las anteriores siguen apareciendo.
export function featureProbs(si) {
  const p = { jelly: 0, current: 0, urchin: 0, eel: 0, storm: 0 };
  FEATURES.forEach((f, i) => {
    const intro = i + 1;
    if (si >= intro) p[f] = 0.16 + Math.min(0.12, (si - intro) * 0.02);
  });
  const sig = si % SECTORS.length;
  if (sig >= 1 && sig <= 5) p[FEATURES[sig - 1]] = 0.55;
  if (sig === 6) FEATURES.forEach((f) => { p[f] = Math.max(p[f], 0.32); });
  return p;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function params(d, tier) {
  return {
    speed: clamp(250 + 13 * d, 250, 380) + tier * 18, // avance horizontal
    gap: clamp(330 - 10 * d, 240, 330),                 // distancia entre elementos
    ring: clamp(56 - 1.8 * d, 38, 56),                  // radio de los aros
    wave: clamp(9 + 1.2 * d, 9, 20),                    // altura de las olas
  };
}
