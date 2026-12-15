// Sectores = "escalones" de dificultad de LUMA · Prisma.
// Cada sector dura SECTOR_LEN cristales absorbidos, tiene su paleta, sus 3 colores de cara,
// su tonalidad musical y presenta UNA novedad que luego se mezcla con las anteriores.
// Tras el sector 7 el ciclo se repite más rápido (tier) -> juego infinito.
export const SECTOR_LEN = 24;

export const SECTORS = [
  { name: { es: 'Alba', en: 'Dawn' }, intro: null,
    bgTop: '#0d0618', bgBot: '#2a1040', neb: ['#ff6fd8', '#5f9bff'], accent: '#ffd27a', faces: ['#ff4f7a', '#3ff0d0', '#ffd23d'], key: 0 },
  { name: { es: 'Rosa de los Vientos', en: 'Compass Rose' }, intro: 'wide',
    bgTop: '#04121a', bgBot: '#0e3346', neb: ['#3fc8ff', '#5fffd0'], accent: '#8ee8ff', faces: ['#ff6b6b', '#4ad8ff', '#b6ff5f'], key: 7 },
  { name: { es: 'Gemelos', en: 'Twins' }, intro: 'pairs',
    bgTop: '#150616', bgBot: '#45123a', neb: ['#ff4fa8', '#ffad5e'], accent: '#ff9bd0', faces: ['#ff5fb0', '#5fe8ff', '#ffe15f'], key: 2 },
  { name: { es: 'Camaleón', en: 'Chameleon' }, intro: 'swap',
    bgTop: '#061408', bgBot: '#163c1c', neb: ['#7dff3a', '#3dd6ff'], accent: '#b6ff6b', faces: ['#ff7a45', '#45ffb5', '#c77dff'], key: 9 },
  { name: { es: 'Remolino', en: 'Whirlpool' }, intro: 'spiral',
    bgTop: '#070722', bgBot: '#1c1c5a', neb: ['#7f7cff', '#ff6fd8'], accent: '#b9b6ff', faces: ['#ff6fd8', '#6ff0ff', '#fff06f'], key: 4 },
  { name: { es: 'Estampida', en: 'Stampede' }, intro: 'rush',
    bgTop: '#1a0606', bgBot: '#4a1408', neb: ['#ff5f3d', '#ffd23d'], accent: '#ffb36b', faces: ['#ff3d5a', '#3dc8ff', '#ffe03d'], key: 5 },
  { name: { es: 'Espectro', en: 'Spectrum' }, intro: 'mix',
    bgTop: '#030308', bgBot: '#16102a', neb: ['#ff6fd8', '#5ff3d6'], accent: '#ffffff', faces: ['#ff4f7a', '#3ff0d0', '#ffd23d'], key: 0 },
];

const FEATURES = ['wide', 'pairs', 'swap', 'spiral', 'rush'];
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

export function sectorInfo(id) {
  const si = Math.floor(Math.max(0, id) / SECTOR_LEN);
  const local = Math.max(0, id) % SECTOR_LEN;
  const def = SECTORS[si % SECTORS.length];
  const tier = Math.floor(si / SECTORS.length);
  return { si, local, def, tier, suffix: ROMAN[Math.min(tier, ROMAN.length - 1)] };
}

// Dificultad en escalera ("sierra"): sube dentro del sector y baja un poco al empezar el siguiente.
export function difficulty(id) {
  const { si, local } = sectorInfo(id);
  let d = si + (local / SECTOR_LEN) * 0.85;
  if (si > 0 && local < 3) d -= 0.75;
  return Math.max(0, d);
}

// Probabilidad de cada novedad. 'wide' (llegar desde cualquier dirección) se queda fija tras presentarse.
export function featureProbs(si) {
  const p = { wide: si >= 1 ? 1 : 0, pairs: 0, swap: 0, spiral: 0, rush: 0 };
  FEATURES.slice(1).forEach((f, i) => {
    const intro = i + 2;
    if (si >= intro) p[f] = 0.14 + Math.min(0.12, (si - intro) * 0.02);
  });
  const sig = si % SECTORS.length;
  if (sig >= 2 && sig <= 5) p[FEATURES[sig - 1]] = 0.45;
  if (sig === 6) FEATURES.slice(1).forEach((f) => { p[f] = Math.max(p[f], 0.24); });
  return p;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function params(d, tier) {
  return {
    speed: clamp(170 + 13 * d, 170, 300) + tier * 12,      // velocidad de los cristales
    gap: clamp(1.15 - 0.085 * d, 0.46, 1.15) - tier * 0.03, // segundos mínimos entre impactos
    change: clamp(0.5 + 0.04 * d, 0.5, 0.8),                // probabilidad de tener que girar
  };
}
