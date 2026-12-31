import type { ComponentChildren } from 'preact';
import { FCOLS, FOTOS, FROWS } from '../assets/fotos';
import { COLS, ICONS, ROWS } from '../assets/icons';
import { din, uno } from '../core/dinero';
import { fmt } from '../core/format';
import { ERAS, GROUPS, HABITATS, METHODS, type Fx, type Group } from '../core/data';
import type { Play } from '../play';
const idx = new Map(ICONS.map((n, i) => [n, i]));
const fdx = new Map(FOTOS.map((n, i) => [n, i])); const ALIAS: Record<string, string> = { podenco: 'perro', alano: 'perro', rehala: 'perro' };
/** Retrato: si hay foto hecha con el motor, esa; si no, el icono dibujado */
export function Icon({ n, s = 48, c = '' }: { n: string; s?: number; c?: string }) { const f = fdx.get(ALIAS[n] ?? n), i = f ?? idx.get(n) ?? 0, C = f !== undefined ? FCOLS : COLS, R = f !== undefined ? FROWS : ROWS; return <span class={'ico ' + (f !== undefined ? 'foto ' : '') + c} aria-hidden="true" style={{ width: s + 'px', height: s + 'px', backgroundPosition: `${(i % C) / (C - 1) * 100}% ${Math.floor(i / C) / (R - 1) * 100}%`, backgroundSize: `${C * 100}% ${R * 100}%` }} />; }
export const coinIcon = (era: number) => era === 0 ? 'p_olla' : 'p_monedas';
export type Con = 'mon' | 'piel' | 'saber' | 'duro' | 'lin';
/** una cifra con su dibujo y su nombre: que nunca haya duda de si son pieles, dinero, saber o duros */
export function Precio({ p, k, n, mas, s = 24 }: { p: Play; k: Con; n: number; mas?: boolean; s?: number }) { const g = p.g, c = k === 'mon' || k === 'piel' ? din(g, n) : fmt(n), nom = k === 'mon' ? ERAS[g.s.era].coin1 : k === 'piel' ? 'pieles' : k === 'duro' ? 'duros' : k === 'saber' ? 'de saber' : 'de linaje'; const t = k === 'saber' || k === 'lin' ? c + ' ' + nom : uno(c, nom), i = t.indexOf(c) + c.length; return <span class={'precio ' + k}>{k === 'duro' ? <span class="duro"><i /></span> : <Icon n={k === 'mon' ? coinIcon(g.s.era) : k === 'piel' ? 'p_piel' : k === 'saber' ? 'p_candil' : 'h' + g.s.era} s={s} />}<b>{mas ? '+' : ''}{t.slice(0, i)}</b><em>{t.slice(i)}</em></span>; }
const x = (n: number) => '×' + (Math.round(n * 100) / 100).toString().replace('.', ',');
const gn = (g: Group) => GROUPS.find(q => q.id === g)!.name.toLowerCase();
export function fxText(f: Fx): string {
  switch (f.k) {
    case 'method': return `${METHODS.find(m => m.id === f.id)?.name ?? f.id} ${x(f.x)}`; case 'group': return `Rinde ${x(f.x)} ${gn(f.g) === 'pluma' ? 'la pluma' : gn(f.g) === 'acuáticas' ? 'la caza de agua' : 'la ' + gn(f.g)}`; case 'all': return `Toda la caza ${x(f.x)}`; case 'land': return `Cabida del campo ${x(f.x)}`; case 'hab': return `${HABITATS.find(h => h.id === f.id)?.name ?? f.id} ${x(f.x)}`;
    case 'click': return `Tus piezas valen ${x(Math.pow(f.x, .35))}`; case 'clean': return `El tiro limpio se paga ${x(Math.pow(f.x, .7))}`; case 'r': return `La caza cría ${x(f.x)}`; case 'cost': return `Oficios y campo cuestan un ${Math.round((1 - f.x) * 100)} % menos`; case 'saber': return `Saber ${x(f.x)}`; case 'unlock': return `Abre ${gn(f.g) === 'pluma' ? 'la pluma' : gn(f.g) === 'acuáticas' ? 'las acuáticas' : 'la ' + gn(f.g)}`;
    case 'rastro': return `Los rastros se ven un ${Math.round((f.x - 1) * 100)} % mejor`; case 'offline': return `+${f.h} h de caza en ausencia`; case 'reload': return `Armas el tiro un ${Math.round((1 - f.x) * 100)} % antes`; case 'piel': return `Pieles ${x(f.x)}`; case 'drought': return 'El verano ya no frena la cría'; case 'auto': return ''; case 'secs': return `Tus piezas valen ${x(f.x)}`;
  }
}
export function Btn({ on, dis, children, cls = '', title, id }: { on: () => void; dis?: boolean; children: ComponentChildren; cls?: string; title?: string; id?: string }) { return <button type="button" id={id} class={'btn ' + cls} title={title} aria-disabled={dis ? 'true' : undefined} onClick={on}>{children}</button>; }
export const Bar = ({ v, cls = '', mark }: { v: number; cls?: string; mark?: number }) => <span class={'bar ' + cls}><i style={{ width: Math.max(0, Math.min(1, v)) * 100 + '%' }} />{mark !== undefined && <u style={{ left: mark * 100 + '%' }} />}</span>;
export type P = { p: Play };
