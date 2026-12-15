// Aspectos del núcleo de luz del prisma (tienda). unlock: 'free' | 'gems' | 'ads' | 'best'
export const SKINS = [
  { id: 'spark', name: { es: 'Destello', en: 'Flash' }, glow: '#9fe9ff', core: '#ffffff', trail: 'line', unlock: 'free' },
  { id: 'mint', name: { es: 'Menta', en: 'Mint' }, glow: '#3df5b8', core: '#f2fffa', trail: 'line', unlock: 'gems', price: 150 },
  { id: 'ember', name: { es: 'Ámbar', en: 'Amber' }, glow: '#ff8a3d', core: '#fff2e0', trail: 'line', unlock: 'gems', price: 250 },
  { id: 'rose', name: { es: 'Nebulosa', en: 'Nebula' }, glow: '#ff5fa8', core: '#ffe9f4', trail: 'sparkle', unlock: 'gems', price: 400 },
  { id: 'neon', name: { es: 'Neón', en: 'Neon' }, glow: '#7dff3a', core: '#f6ffe8', trail: 'wide', unlock: 'ads', ads: 3 },
  { id: 'ice', name: { es: 'Escarcha', en: 'Frost' }, glow: '#8ad8ff', core: '#ffffff', trail: 'sparkle', unlock: 'gems', price: 600 },
  { id: 'sun', name: { es: 'Topacio', en: 'Topaz' }, glow: '#ffd23d', core: '#fffbe6', trail: 'wide', unlock: 'gems', price: 800 },
  { id: 'void', name: { es: 'Obsidiana', en: 'Obsidian' }, glow: '#b06bff', core: '#1a0f2e', trail: 'line', unlock: 'gems', price: 1000 },
  { id: 'twin', name: { es: 'Dicroico', en: 'Dichroic' }, glow: '#5ff3d6', glow2: '#ff6fd8', core: '#ffffff', trail: 'dual', unlock: 'gems', price: 1400 },
  { id: 'crown', name: { es: 'Diamante', en: 'Diamond' }, glow: '#ffcf5a', core: '#ffffff', trail: 'sparkle', unlock: 'best', best: 150 },
  { id: 'prism', name: { es: 'Espectro', en: 'Spectrum' }, glow: 'rainbow', core: '#ffffff', trail: 'rainbow', unlock: 'gems', price: 2500 },
  { id: 'nova', name: { es: 'Aurora Boreal', en: 'Northern Lights' }, glow: '#ff3df0', glow2: '#ffd23d', core: '#ffffff', trail: 'dual', unlock: 'best', best: 350 },
];
export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
