// Cómo se nombran y se cuentan la bolsa y las pieles. Por dentro cada era vale unas trece mil veces más que la anterior; en pantalla cada moneda empieza desde poco, así un arma cuesta cientos o miles y no trillones.
import { ERAS } from './data';
import { fmt } from './format';
import { escala, type Game } from './sim';
/** la cifra de la bolsa o de las pieles, sin nombre */
export const din = (g: Game, n: number) => { const v = n / escala(g.s.era); return v > 0 && v < .95 ? 'menos de 1' : fmt(v, v < 10 ? 1 : 0); };
/** con el nombre de la moneda de la era: 1.250 pesetas */
export const mon = (g: Game, n: number) => uno(din(g, n), ERAS[g.s.era].coin1);
export const pie = (g: Game, n: number) => uno(din(g, n), 'pieles');
export const uno = (c: string, n: string) => (/millón$|illones$/.test(c) ? c + ' de ' : c + ' ') + (c === '1' || c === 'menos de 1' ? SING[n] ?? n : n);
const SING: Record<string, string> = { pieles: 'piel', duros: 'duro', 'raciones de carne': 'ración de carne', 'siclos de plata': 'siclo de plata', sestercios: 'sestercio', 'dírhams': 'dírham', 'maravedíes': 'maravedí', reales: 'real', pesetas: 'peseta', euros: 'euro' };
