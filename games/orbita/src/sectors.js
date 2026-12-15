// Sectores = "escalones" de dificultad. Cada sector dura SECTOR_LEN planetas, tiene su paleta,
// su tonalidad musical y presenta UNA mecánica nueva (que luego se mezcla con las anteriores).
// Tras el sector 7 el ciclo se repite con más velocidad (tier) -> juego infinito.
export const SECTOR_LEN = 12;

export const SECTORS = [
  { name: { es: 'Aurora', en: 'Aurora' }, intro: null,
    bgTop: '#070b26', bgBot: '#1a0d3d', neb: ['#21d4b4', '#6c4dff'], accent: '#5ff3d6', planets: ['#4fd1c5', '#7f7cff', '#62b6ff'], key: 0 },
  { name: { es: 'Marea Coral', en: 'Coral Tide' }, intro: 'moving',
    bgTop: '#14061f', bgBot: '#3d0f33', neb: ['#ff5f97', '#ffad5e'], accent: '#ff8fb1', planets: ['#ff7aa2', '#ffb36b', '#ff5e7e'], key: 5 },
  { name: { es: 'Cinturón Ámbar', en: 'Amber Belt' }, intro: 'sats',
    bgTop: '#120a03', bgBot: '#33200a', neb: ['#ffae3d', '#b0602a'], accent: '#ffd27a', planets: ['#f2a65a', '#e5b45a', '#ffcf73'], key: 2 },
  { name: { es: 'Soles Moribundos', en: 'Dying Suns' }, intro: 'collapse',
    bgTop: '#160308', bgBot: '#3f0a14', neb: ['#ff3d5a', '#ff8a3d'], accent: '#ff7a6b', planets: ['#ff6b6b', '#ff9f43', '#e84a5f'], key: 7 },
  { name: { es: 'Lluvia de Cometas', en: 'Comet Rain' }, intro: 'comets',
    bgTop: '#020d1c', bgBot: '#073150', neb: ['#3fc8ff', '#a6f0ff'], accent: '#8ee8ff', planets: ['#7fdcff', '#4aa8ff', '#b9f3ff'], key: 9 },
  { name: { es: 'Horizonte Oscuro', en: 'Dark Horizon' }, intro: 'blackhole',
    bgTop: '#06020e', bgBot: '#210b3a', neb: ['#9b5cff', '#ff4fd8'], accent: '#c08bff', planets: ['#a77bff', '#ff6fd8', '#6a5cff'], key: 4 },
  { name: { es: 'Singularidad', en: 'Singularity' }, intro: 'mix',
    bgTop: '#010307', bgBot: '#0b1d28', neb: ['#5ff3d6', '#ff8fb1'], accent: '#ffffff', planets: ['#e0e7ff', '#5ff3d6', '#ff8fb1', '#ffd27a'], key: 0 },
];

const FEATURES = ['moving', 'sats', 'collapse', 'comets', 'blackhole'];
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

export function sectorInfo(id) {
  const si = Math.floor(id / SECTOR_LEN);
  const local = id % SECTOR_LEN;
  const def = SECTORS[si % SECTORS.length];
  const tier = Math.floor(si / SECTORS.length);
  return { si, local, def, tier, suffix: ROMAN[Math.min(tier, ROMAN.length - 1)] };
}

// Dificultad en escalera ("sierra"): sube dentro del sector y baja un poco al empezar
// el siguiente para dar un respiro antes de la mecánica nueva.
export function difficulty(id) {
  const { si, local } = sectorInfo(id);
  let d = si + (local / SECTOR_LEN) * 0.85;
  if (si > 0 && local < 2) d -= 0.75;
  return Math.max(0, d);
}

export function featureProbs(si) {
  const p = { moving: 0, sats: 0, collapse: 0, comets: 0, blackhole: 0 };
  FEATURES.forEach((f, i) => {
    const intro = i + 1;
    if (si >= intro) p[f] = 0.2 + Math.min(0.15, (si - intro) * 0.02);
  });
  const sig = si % SECTORS.length;
  if (sig >= 1 && sig <= 5) p[FEATURES[sig - 1]] = 0.62;
  if (sig === 6) FEATURES.forEach((f) => { p[f] = Math.max(p[f], 0.38); });
  return p;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function params(d, tier) {
  return {
    spin: clamp(1.45 + 0.13 * d, 1.45, 3.4) + tier * 0.15,
    gap: clamp(215 + 9 * d, 215, 315),
    o: clamp(50 - 1.4 * d, 33, 50),
    tol: clamp(18 - 0.7 * d, 10, 18),
    speed: clamp(560 + 12 * d, 560, 700) + tier * 20,
  };
}
