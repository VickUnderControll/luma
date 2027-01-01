// Munición y avíos: qué se le mete a cada arma, qué cambia y qué cuesta. Sin gráficos ni balística: solo los números de la tienda.
export interface Municion {
  id: string; n: string; /** en la mira y en los avisos */ corto: string; armas: string[]; era: number; /** unidades por compra */ pack: number; /** cuántas caben sin aljaba mayor */ tope: number; /** precio del paquete en minutos de lo que gana el valle */ min: number;
  /** multiplicadores sobre la ficha del arma */ x: Partial<Record<'v' | 'k' | 'pen' | 'dano' | 'disp' | 'perd' | 'pulso', number>>; clase?: [number, number]; alc?: number; /** usa la ficha de bala del arma */ bala?: boolean; /** probabilidad de recogerla entera */ entera: number; /** no se agota: está por el suelo */ libre?: boolean; /** estropea menos la piel */ piel?: number; plomo?: boolean; txt: string; para: string; dib: Dibujo;
}
export type Dibujo = 'canto' | 'glande' | 'lanza' | 'silex' | 'roma' | 'aletas' | 'pasador' | 'bronce' | 'virote' | 'virote-pas' | 'virote-romo' | 'polvora' | 'postas' | 'bala' | 'cart7' | 'cart5' | 'acero' | 'cartbala' | 'punta' | 'cobre' | 'unida';
const ARCOS = ['arco', 'compuesto', 'arcus'], AVAN = ['chispa', 'piston'], CART = ['paralela', 'superpuesta'];
export const MUNS: Municion[] = [
  { id: 'canto', n: 'Canto rodado', corto: 'Canto', armas: ['piedra', 'honda'], era: 0, pack: 0, tope: 0, min: 0, x: {}, entera: 0, libre: true, txt: 'Del arroyo. Los hay por todas partes.', para: 'Conejo y pluma', dib: 'canto' },
  { id: 'glande', n: 'Glande de plomo', corto: 'Glande', armas: ['honda'], era: 1, pack: 12, tope: 36, min: .25, x: { v: 1.14, k: .62, pen: 1.8, dano: 1.55, disp: .68 }, clase: [0, 22], alc: 52, entera: .45, plomo: true, txt: 'Fundido en molde de arcilla. Silba, vuela recto y pega el doble que un canto.', para: 'Hasta zorro y corzo joven', dib: 'glande' },
  { id: 'azagayas', n: 'Azagaya de sílex', corto: 'Azagaya', armas: ['azagaya'], era: 0, pack: 1, tope: 3, min: .3, x: {}, entera: .86, txt: 'Llevas unas cuantas al hombro. La que lances, recógela.', para: 'Jabalí y ciervo', dib: 'lanza' },
  { id: 'jabalinas', n: 'Jabalina de bronce', corto: 'Jabalina', armas: ['jabalina'], era: 1, pack: 1, tope: 4, min: .35, x: {}, entera: .92, txt: 'Asta de fresno y regatón. Se dobla antes que romperse.', para: 'Jabalí y ciervo', dib: 'lanza' },
  { id: 'venablos', n: 'Venablo', corto: 'Venablo', armas: ['venablo'], era: 2, pack: 1, tope: 3, min: .4, x: {}, entera: .94, txt: 'Hierro ancho con topes. Pesa, y se nota.', para: 'Caza mayor', dib: 'lanza' },
  { id: 'azconas', n: 'Azcona montera', corto: 'Azcona', armas: ['azcona'], era: 4, pack: 1, tope: 3, min: .4, x: {}, entera: .95, txt: 'La del montero de a pie.', para: 'Caza mayor', dib: 'lanza' },
  { id: 'f_silex', n: 'Flecha de sílex', corto: 'Sílex', armas: ARCOS, era: 0, pack: 8, tope: 16, min: .3, x: {}, entera: .62, txt: 'Aletas largas y pedúnculo, como las de Valencina. Corta como nada, pero se astilla en la piedra.', para: 'De conejo a ciervo', dib: 'silex' },
  { id: 'f_roma', n: 'Flecha roma', corto: 'Roma', armas: ARCOS, era: 0, pack: 8, tope: 16, min: .2, x: { v: .97, pen: .16, dano: .40, disp: 1.05 }, clase: [.08, 5], entera: .95, piel: 1.4, txt: 'Cabeza de madera dura. Atonta y no agujerea: la piel vale más.', para: 'Conejo, liebre y pluma', dib: 'roma' },
  { id: 'f_bronce', n: 'Punta de bronce', corto: 'Bronce', armas: ARCOS, era: 1, pack: 8, tope: 18, min: .35, x: { pen: 1.14, dano: 1.08, disp: .94 }, entera: .9, txt: 'Fundida de tres en tres. Se vuelve a afilar cien veces.', para: 'De conejo a ciervo', dib: 'bronce' },
  { id: 'f_barbada', n: 'Punta barbada de hierro', corto: 'Barbada', armas: ARCOS, era: 2, pack: 6, tope: 18, min: .5, x: { v: .96, k: 1.12, pen: .92, dano: 1.5, disp: 1.12 }, clase: [8, 600], entera: .9, txt: 'Dos dedos de filo. Abre una herida que no se cierra.', para: 'Jabalí, ciervo y más', dib: 'aletas' },
  { id: 'f_pasador', n: 'Punta de pasador', corto: 'Pasador', armas: ARCOS, era: 2, pack: 6, tope: 18, min: .5, x: { v: 1.03, k: .82, pen: 1.55, dano: .92, disp: .82 }, clase: [8, 900], entera: .93, txt: 'Un clavo con plumas. Atraviesa la paletilla y llega dentro.', para: 'Piezas de hueso duro', dib: 'pasador' },
  { id: 'v_monte', n: 'Virote de monte', corto: 'Virote', armas: ['ballesta'], era: 4, pack: 6, tope: 14, min: .4, x: {}, entera: .85, txt: 'Corto, gordo y con dos plumas de ganso.', para: 'De zorro a ciervo', dib: 'virote' },
  { id: 'v_pasador', n: 'Virote pasador', corto: 'Pasador', armas: ['ballesta'], era: 4, pack: 5, tope: 14, min: .55, x: { v: 1.03, k: .85, pen: 1.5, dano: .94, disp: .85 }, clase: [20, 900], entera: .9, txt: 'Punta cuadrada de acero. No hay escápula que lo pare.', para: 'Jabalí viejo y venado', dib: 'virote-pas' },
  { id: 'v_romo', n: 'Virote romo', corto: 'Romo', armas: ['ballesta'], era: 4, pack: 6, tope: 14, min: .25, x: { pen: .12, dano: .30, v: .95 }, clase: [.2, 8], entera: .95, piel: 1.4, txt: 'Como el de tirar a las aves en la rama: tumba y no destroza.', para: 'Liebre y pluma', dib: 'virote-romo' },
  { id: 'c_perdigon', n: 'Carga de perdigón', corto: 'Perdigón', armas: AVAN, era: 5, pack: 10, tope: 24, min: .3, x: {}, entera: 0, plomo: true, txt: 'Pólvora, taco de esparto, plomo menudo y otro taco.', para: 'Caza menor', dib: 'polvora' },
  { id: 'c_postas', n: 'Carga de postas', corto: 'Postas', armas: AVAN, era: 5, pack: 6, tope: 14, min: .45, x: { v: .98, k: .42, pen: 4.2, dano: 17, disp: .92, perd: .36 }, clase: [10, 160], alc: 32, entera: 0, plomo: true, txt: 'Nueve bolas gordas. De cerca no se escapa nada. Hoy están prohibidas.', para: 'Jabalí a menos de 30 m', dib: 'postas' },
  { id: 'c_bala', n: 'Bala de plomo', corto: 'Bala', armas: AVAN, era: 5, pack: 6, tope: 14, min: .45, x: {}, bala: true, entera: 0, plomo: true, txt: 'Una sola, ajustada con un parche de sebo.', para: 'Caza mayor hasta 60 m', dib: 'bala' },
  { id: 'e_5', n: 'Cartucho de quinta', corto: 'Quinta', armas: CART, era: 6, pack: 10, tope: 30, min: .3, x: {}, entera: 0, plomo: true, txt: 'El que vale para casi todo.', para: 'Liebre, perdiz y pato', dib: 'cart5' },
  { id: 'e_7', n: 'Cartucho de séptima', corto: 'Séptima', armas: CART, era: 6, pack: 10, tope: 30, min: .25, x: { v: .97, k: 1.16, pen: .74, dano: .62, perd: 1.62, disp: 1.06 }, clase: [0, 1.4], alc: 34, entera: 0, plomo: true, piel: 1.1, txt: 'Muchos y menudos: una nube para lo que vuela.', para: 'Zorzal, tórtola y codorniz', dib: 'cart7' },
  { id: 'e_acero', n: 'Acero sin plomo', corto: 'Acero', armas: CART, era: 7, pack: 10, tope: 30, min: .3, x: { v: 1.07, k: 1.14, pen: .94, dano: .94, disp: .88 }, clase: [.2, 8], entera: 0, txt: 'El único que se permite en el humedal. Tiro más cerrado.', para: 'Pato y ganso', dib: 'acero' },
  { id: 'e_bala', n: 'Bala de caza', corto: 'Bala', armas: CART, era: 6, pack: 5, tope: 15, min: .45, x: {}, bala: true, entera: 0, plomo: true, txt: 'Con aletas y taco. Para el puesto de montería.', para: 'Jabalí y venado', dib: 'cartbala' },
  { id: 'r_blanda', n: 'Punta blanda', corto: 'Blanda', armas: ['rifle'], era: 7, pack: 5, tope: 20, min: .4, x: {}, entera: 0, plomo: true, txt: 'Se abre al entrar. La de toda la vida.', para: 'Caza mayor', dib: 'punta' },
  { id: 'r_cobre', n: 'Cobre monolítico', corto: 'Cobre', armas: ['rifle'], era: 7, pack: 5, tope: 20, min: .6, x: { v: 1.03, k: .9, pen: 1.4, dano: .92, disp: .72 }, entera: 0, piel: 1.12, txt: 'Una pieza, sin plomo. No se rompe y agrupa mejor.', para: 'Tiros largos y hueso', dib: 'cobre' },
  { id: 'r_unida', n: 'Punta unida', corto: 'Unida', armas: ['rifle'], era: 7, pack: 5, tope: 20, min: .7, x: { v: .97, pen: 1.12, dano: 1.32, disp: 1.05 }, clase: [40, 900], entera: 0, plomo: true, txt: 'Más peso y más golpe. Para el guarro que no quiere caerse.', para: 'Jabalí grande y venado', dib: 'unida' },
];
export const MU = Object.fromEntries(MUNS.map(m => [m.id, m]));
/** la que siempre hay en casa para cada arma */
export const BASE: Record<string, string> = { piedra: 'canto', honda: 'canto', azagaya: 'azagayas', jabalina: 'jabalinas', venablo: 'venablos', azcona: 'azconas', arco: 'f_silex', compuesto: 'f_bronce', arcus: 'f_barbada', ballesta: 'v_monte', chispa: 'c_perdigon', piston: 'c_perdigon', paralela: 'e_5', superpuesta: 'e_5', rifle: 'r_blanda' };
export const munsDe = (arma: string, era = 7) => MUNS.filter(m => m.armas.includes(arma) && m.era <= era);

export type AvioId = 'aljaba' | 'calzado' | 'capa' | 'ceniza' | 'horquilla' | 'catalejo' | 'morral';
export interface Avio { id: AvioId; n: string; max: number; /** nivel de precio de la primera mejora y cuánto sube cada una */ t: number; dt: number; txt: string; ef: (l: number) => string }
const pc = (v: number) => Math.round(v * 100) + ' %';
export const AVIOS: Avio[] = [
  { id: 'aljaba', n: 'Aljaba y canana', max: 4, t: 1.1, dt: 5.4, txt: 'Cuero cosido, y sitio para no volver a casa a media mañana.', ef: l => `Llevas un ${pc(.35 * l)} más de munición` },
  { id: 'calzado', n: 'Suela de esparto', max: 4, t: 1.7, dt: 5.6, txt: 'Pisas y no cruje.', ef: l => `Tus pasos suenan un ${pc(1 - Math.pow(.88, l))} menos` },
  { id: 'capa', n: 'Capa de monte', max: 4, t: 2.3, dt: 5.6, txt: 'Parda, sin brillo y con el filo deshilachado: rompe la figura.', ef: l => `Se te ve un ${pc(1 - Math.pow(.9, l))} menos` },
  { id: 'ceniza', n: 'Lavado de ceniza', max: 4, t: 2.8, dt: 5.6, txt: 'Ropa hervida con ceniza y colgada entre jaras. Ni humo ni sudor.', ef: l => `Te huelen un ${pc(1 - Math.pow(.86, l))} menos` },
  { id: 'horquilla', n: 'Horquilla de apoyo', max: 4, t: 3.4, dt: 5.6, txt: 'Una vara con horca. Quieto y con ella plantada, el pulso se calma.', ef: l => `Parado tiemblas un ${pc(1 - Math.pow(.84, l))} menos` },
  { id: 'catalejo', n: 'Vista larga', max: 3, t: 4.4, dt: 7.4, txt: 'Primero un canuto de caña, luego un catalejo y al final unos prismáticos.', ef: l => `Al mirar de lejos ves ${nf([1, 1.35, 1.8, 2.4][l])} veces más cerca` },
  { id: 'morral', n: 'Morral de cobro', max: 5, t: 2, dt: 5.2, txt: 'La pieza llega entera, limpia y a la sombra.', ef: l => `Cada pieza vale un ${pc(.06 * l)} más` },
];
const nf = (v: number) => String(v).replace('.', ',');
export const AV = Object.fromEntries(AVIOS.map(a => [a.id, a])) as Record<AvioId, Avio>;
