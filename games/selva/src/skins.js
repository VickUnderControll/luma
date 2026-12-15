// Aspectos del explorador (tienda). glow = color de la bufanda de luz. unlock: 'free' | 'gems' | 'ads' | 'best'
export const SKINS = [
  { id: 'spark', name: { es: 'Exploradora', en: 'Explorer' }, outfit: '#c9a46a', pants: '#4a3a2a', scarf: '#7affc8', glow: '#2fe0a0', hair: '#5a2e1a', skin: '#d9a07c', unlock: 'free' },
  { id: 'alpine', name: { es: 'Botánica', en: 'Botanist' }, outfit: '#c4392f', pants: '#2b2b33', scarf: '#ffe08a', glow: '#ffd23d', hair: '#1f1712', unlock: 'gems', price: 150 },
  { id: 'nomad', name: { es: 'Nómada', en: 'Nomad' }, outfit: '#b0895a', pants: '#5a4632', scarf: '#5ff3d6', glow: '#3df5c8', hair: '#6b4a2a', skin: '#c68e6a', unlock: 'gems', price: 300 },
  { id: 'ranger', name: { es: 'Guardabosques', en: 'Ranger' }, outfit: '#3f6b3a', pants: '#3a3226', scarf: '#ff8a3d', glow: '#ff7a1a', hair: '#2a1d12', unlock: 'gems', price: 450 },
  { id: 'aurora', name: { es: 'Aurora', en: 'Aurora' }, outfit: '#2e2a5e', pants: '#1c1a33', scarf: '#c08bff', glow: '#a45bff', hair: '#e8d8c0', unlock: 'ads', ads: 3 },
  { id: 'frost', name: { es: 'Musgo', en: 'Moss' }, outfit: '#5f8a3a', pants: '#3a4a26', scarf: '#d7ff7a', glow: '#b6ff3a', hair: '#2a1d12', unlock: 'gems', price: 650 },
  { id: 'ember', name: { es: 'Brasa', en: 'Ember' }, outfit: '#2a2222', pants: '#151212', scarf: '#ff5a3d', glow: '#ff3d1f', hair: '#120c0a', unlock: 'gems', price: 850 },
  { id: 'night', name: { es: 'Medianoche', en: 'Midnight' }, outfit: '#1d2b4a', pants: '#121a2c', scarf: '#5ff3d6', glow: '#2ff5d0', hair: '#0d0d12', skin: '#8d5e44', unlock: 'gems', price: 1100 },
  { id: 'rose', name: { es: 'Orquídea', en: 'Orchid' }, outfit: '#f3c6d6', pants: '#7a4a62', scarf: '#ff6fb0', glow: '#ff4f9e', hair: '#5a2a1a', unlock: 'gems', price: 1400 },
  { id: 'crown', name: { es: 'Reina del Bosque', en: 'Forest Queen' }, outfit: '#f2f0ea', pants: '#a88a3c', scarf: '#ffd23d', glow: '#ffc21a', hair: '#e9c36b', unlock: 'best', best: 1500 },
  { id: 'prism', name: { es: 'Arcoíris', en: 'Rainbow' }, outfit: '#ffffff', pants: '#3a3f55', scarf: '#ffffff', glow: 'rainbow', hair: '#3a2618', unlock: 'gems', price: 2500 },
  { id: 'nova', name: { es: 'Leyenda', en: 'Legend' }, outfit: '#121216', pants: '#0a0a0d', scarf: '#ffd23d', glow: '#ff3df0', hair: '#f5f5f5', unlock: 'best', best: 4000 },
];
export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
