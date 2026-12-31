// Acabados de armas y ropa, y el mercado del juego. Puro: sirve también para generar el catálogo de Steam.
export interface Acabado { mad?: number; met?: number; cue?: number; lat?: number; pat?: number; cPat?: number; esc?: number; enMad?: boolean }
export interface Ropa { col: number; col2?: number; pat?: number; esc?: number }
/** Dibujos: 1 aguas de damasco, 2 roleos, 3 lacería de ocho, 4 mimetizado, 5 lunares, 6 grecas incisas, 7 plumas, 8 bandas, 9 rosetas, 10 azulejo */
export interface Skin { id: string; n: string; de: 'arma' | 'ropa'; r: 0 | 1 | 2 | 3 | 4; para?: 'fuego' | 'antiguas'; a?: Acabado; ro?: Ropa; era?: number; txt: string }
export const RAREZA = [{ n: 'Común', c: '#8b8f98', p: 14 }, { n: 'Fina', c: '#3f8f5c', p: 36 }, { n: 'Rara', c: '#2f74c9', p: 90 }, { n: 'Notable', c: '#8b46b8', p: 220 }, { n: 'Legendaria', c: '#d08a12', p: 560 }];
const A = (id: string, n: string, r: Skin['r'], a: Acabado, txt: string, para?: Skin['para']): Skin => ({ id, n, de: 'arma', r, a, txt, para });
const R = (id: string, n: string, r: Skin['r'], ro: Ropa, txt: string): Skin => ({ id, n, de: 'ropa', r, ro, txt });
export const SKINS: Skin[] = [
  A('acebuche', 'Acebuche encerado', 0, { mad: 0x9a6a36, met: 0x55585d }, 'Madera clara y nudosa del olivo silvestre.'),
  A('encina', 'Encina ahumada', 0, { mad: 0x3c2a1e, met: 0x3d4045 }, 'Curada al humo de la candela.'),
  A('ribera', 'Verde ribera', 0, { mad: 0x46523a, met: 0x4a5048, cue: 0x4a4a34 }, 'Del color del soto en marzo.'),
  A('albero', 'Tierra de albero', 0, { mad: 0xb27a30, met: 0x5a5348, cue: 0x8f6430 }, 'Amarillo de las canteras de Alcalá.'),
  A('almagra', 'Almagra', 0, { mad: 0x7a2a1a, met: 0x4a4648 }, 'El rojo de los zócalos de cortijo.'),
  A('ganadera', 'Pinta de ganadera', 0, { mad: 0xc9b89a, pat: 4, cPat: 0x2a1c14, enMad: true, esc: .9 }, 'Manchas de vaca retinta.'),
  A('monte', 'Mimetizado de monte', 1, { mad: 0x55583a, pat: 4, cPat: 0x23281a, enMad: true, esc: .7, met: 0x33372f }, 'Jara, lentisco y sombra.'),
  A('marisma', 'Mimetizado de marisma', 1, { mad: 0xa38f5c, pat: 4, cPat: 0x5a5128, enMad: true, esc: .6, met: 0x5a5444 }, 'Para desaparecer entre la enea.'),
  A('grecas', 'Grecas campaniformes', 1, { mad: 0x8a4a2a, pat: 6, cPat: 0xf0e4cc, enMad: true, esc: .8 }, 'La cerámica incisa de Valencina, llevada al asta.'),
  A('lunares', 'Lunares de feria', 1, { mad: 0xb01e2a, pat: 5, cPat: 0xffffff, enMad: true, esc: .8, met: 0x6a6c70 }, 'Rojo con lunar blanco. En abril no desentona.'),
  A('pavon', 'Pavonado azul', 1, { mad: 0x5a3320, met: 0x24344f, lat: 0xc9a052 }, 'Acero azulado al fuego lento.', 'fuego'),
  A('niquel', 'Niquelada', 1, { mad: 0x2c1c14, met: 0xb9bdc2, lat: 0xd8dbe0 }, 'Brilla más de lo prudente.', 'fuego'),
  A('hueso', 'Hueso y tendón', 1, { mad: 0xd8c8a4, met: 0x6a6258, cue: 0xa88a5c }, 'Como los arcos llegados de Oriente.', 'antiguas'),
  A('fenicia', 'Rosetas fenicias', 2, { mad: 0x4a1c3c, pat: 9, cPat: 0xe8c878, enMad: true, met: 0x8a6a34 }, 'Púrpura de Tiro y flor de loto.'),
  A('cobalto', 'Azulejo trianero', 2, { mad: 0xf0ece0, pat: 10, cPat: 0x1f49a0, enMad: true, met: 0x3c4a66, lat: 0xe0a030 }, 'Cobalto sobre blanco, cocido en Triana.'),
  A('perdigana', 'Pluma de perdiz', 2, { mad: 0x9a7a64, pat: 7, cPat: 0x7a1e18, enMad: true, met: 0x5a5a62 }, 'El flanco de la patirroja, pluma a pluma.'),
  A('roleos', 'Roleos de Éibar', 2, { mad: 0x6a3a20, met: 0x8a8d92, pat: 2, cPat: 0x34373c }, 'Grabado inglés a buril.', 'fuego'),
  A('bandas', 'Bandas de montería', 2, { mad: 0x5e3a22, met: 0x4a4d52, pat: 8, cPat: 0xd8a838 }, 'Anillos de latón por cada temporada.'),
  A('laceria', 'Lacería del Alcázar', 3, { mad: 0x3a2418, pat: 3, cPat: 0xe6c47a, enMad: true, met: 0x4c4a48, lat: 0xe0b050 }, 'Taracea de ocho puntas, como un techo de Sevilla.'),
  A('damasco', 'Acero de Damasco', 3, { mad: 0x33221a, met: 0x80848a, pat: 1, cPat: 0x2c2f35 }, 'Aguas de forja que nunca se repiten.'),
  A('nazari', 'Verde nazarí', 3, { mad: 0x1f5a48, pat: 3, cPat: 0xf2e2b2, enMad: true, met: 0x6a6a58, lat: 0xe6c060 }, 'Vidriado verde y estrella blanca.'),
  A('carambolo', 'Oro de El Carambolo', 4, { mad: 0x4a2a18, met: 0xe0a83c, pat: 9, cPat: 0xfff0b8, lat: 0xffd870 }, 'Rosetas y púas del tesoro tartésico.'),
  A('montelirio', 'Marfil de Montelirio', 4, { mad: 0xf2e8d2, pat: 6, cPat: 0xc23a1c, enMad: true, met: 0xc9b07a, lat: 0xe8c060 }, 'Marfil y cinabrio del tholos.'),
  A('giralda', 'La Giralda', 4, { mad: 0xc98a5a, pat: 3, cPat: 0xffe9c0, enMad: true, met: 0xd8a848, lat: 0xffd060, esc: 1.3 }, 'Paño de sebka en ladrillo y oro de Giraldillo.'),
  R('lana', 'Sayo de lana', 0, { col: 0x6a5a40 }, 'Lana parda sin teñir.'),
  R('pano', 'Paño verde', 0, { col: 0x3f4a30 }, 'El paño de campo de toda la vida.'),
  R('gris', 'Gris de aguardo', 0, { col: 0x4c4d50 }, 'Para las noches de luna.'),
  R('azulmahon', 'Mahón azul', 0, { col: 0x2e4468 }, 'Mono de jornalero, lavado mil veces.'),
  R('raya', 'Raya ganadera', 1, { col: 0xd8d2c4, col2: 0x5a5c60, pat: 8, esc: 3 }, 'Rayadillo de los domingos.'),
  R('jara', 'Mimetizado de jara', 1, { col: 0x5c6040, col2: 0x2c3220, pat: 4, esc: 1 }, 'Hojas y sombra.'),
  R('enea', 'Mimetizado de enea', 1, { col: 0xa8935e, col2: 0x5e5230, pat: 4, esc: .8 }, 'Para la orilla de la laguna.'),
  R('gitanilla', 'Lunares', 2, { col: 0x9a1c2c, col2: 0xffffff, pat: 5, esc: 2 }, 'Los conejos te verán venir. Tú, tan a gusto.'),
  R('almohade', 'Lana almohade', 2, { col: 0x23493f, col2: 0xd8b868, pat: 3, esc: 1.4 }, 'Estrellas de ocho bordadas.'),
  R('romana', 'Túnica de villa', 2, { col: 0xe6dcc6, col2: 0x8c2a22, pat: 6, esc: 1.2 }, 'Cenefa roja de dueño de tierras.'),
  R('montero', 'Librea de montero', 3, { col: 0x5a1a1c, col2: 0xe0b050, pat: 2, esc: 1 }, 'De los monteros del rey don Alfonso.'),
  R('trianera', 'Azulejo de Triana', 3, { col: 0xf0ece2, col2: 0x1f49a0, pat: 10, esc: 1.2 }, 'Un zócalo entero en las mangas.'),
  R('luces', 'Traje de luces', 4, { col: 0x1c3f7c, col2: 0xffce5a, pat: 9, esc: 1.6 }, 'Azul y oro. Nadie ha cazado nunca con menos disimulo.'),
];
export const SB = Object.fromEntries(SKINS.map(s => [s.id, s])) as Record<string, Skin>;
export const FUEGO = new Set(['ballesta', 'chispa', 'piston', 'paralela', 'superpuesta', 'rifle']);
export const sirve = (s: Skin, arma: string) => s.de === 'arma' && (!s.para || (s.para === 'fuego') === FUEGO.has(arma));
const h = (s: string, n: number) => { let a = 2166136261 ^ n; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); } a ^= a >>> 13; a = Math.imul(a, 1540483477); a ^= a >>> 15; return (a >>> 0) / 4294967296; };
/** Precio del día: sube y baja con suavidad, y nunca tanto como para ganar solo esperando */
export function precio(id: string, dia: number): number { const s = SB[id]; const t = (dia + 40) / 5, k = Math.floor(t), f = t - k; const v = h(id, k) * (1 - f) + h(id, k + 1) * f, w = h(id, 9999 + dia); return Math.max(1, Math.round(RAREZA[s.r].p * (.84 + .3 * v + .08 * w))); }
export const reventa = (id: string, dia: number) => Math.max(1, Math.floor(precio(id, dia) * .6));
/** Puesto del día: seis piezas, con las raras más raras */
export function puesto(dia: number, semilla = 1): string[] { const o: string[] = []; const L = SKINS.map(s => ({ id: s.id, k: h(s.id, dia * 31 + semilla) ** (1 / [6, 5, 3, 1.4, .5][s.r]) })).sort((a, b) => b.k - a.k); for (const x of L) { if (o.length >= 6) break; o.push(x.id); } return o; }
export const historial = (id: string, dia: number, n = 14) => Array.from({ length: n }, (_, i) => precio(id, dia - n + 1 + i));
