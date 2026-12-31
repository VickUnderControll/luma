// Encargos: pocos, concretos y bien pagados. Cada uno pide cazar de una manera, no cazar mucho.
import { PROTECTED, SP, type Species } from './data';
import type { Game, Lance } from './sim';
import { SKINS } from './skins';
export type TipoEnc = 'pieza' | 'limpia' | 'lejos' | 'oculto' | 'cerca' | 'medalla' | 'peso' | 'ver' | 'rastro';
export interface Encargo { id: number; t: TipoEnc; esp: string; n: number; k: number; x: number; min: number; duros: number; skin?: string; de: string }
const QUIEN = [['La anciana del poblado', 'El jefe de Valencina', 'El tallador de sílex'], ['El mercader fenicio', 'La sacerdotisa de El Carambolo', 'El aristócrata del cerro'], ['El dueño de la villa', 'El cocinero de Itálica', 'El veterano de la legión'], ['El cadí de Aznalfarache', 'El halconero del emir', 'La dueña de la alquería'], ['El montero mayor', 'El prior de San Isidoro', 'El alcaide de Aznalcázar'], ['El marqués', 'El capataz de la hacienda', 'La marquesa viuda'], ['El recovero', 'La tabernera de Umbrete', 'El inglés de Doñana'], ['El gestor del coto', 'La bióloga', 'El cocinero de Sanlúcar']];
const pl = (s: Species) => s.pl, un = (s: Species) => (/a$|z$|^Liebre/.test(s.name.split(' ')[0]) && !['ánade'].includes(s.name) ? 'una ' : 'un ') + s.name.toLowerCase();
const nom = (id: string) => SP[id] ? un(SP[id]) : (['aguila', 'ciguena', 'nutria'].includes(id) ? 'una ' : 'un ') + PROTECTED.find(p => p.id === id)!.name.toLowerCase();
export const MED = ['sin medalla', 'bronce', 'plata', 'oro', 'diamante'];
export function encTxt(e: Encargo): string {
  const s = SP[e.esp]; switch (e.t) {
    case 'pieza': return e.n > 1 ? `Trae ${e.n} ${pl(s)}` : `Trae ${un(s)}`; case 'limpia': return `Cobra ${un(s)} de un solo tiro en zona vital`; case 'lejos': return `Cobra ${un(s)} a ${e.x} m o más`; case 'cerca': return `Cobra ${un(s)} a menos de ${e.x} m`;
    case 'oculto': return `Cobra ${un(s)} sin que llegue a notar que estás`; case 'medalla': return `Consigue ${un(s)} con medalla de ${MED[e.x]} o mejor`; case 'peso': return `Trae ${un(s)} de más de ${String(e.x).replace('.', ',')} kg`; case 'ver': return `Observa ${nom(e.esp)} con calma, sin espantar nada`; case 'rastro': return `Cobra ${un(s)} siguiendo su rastro desde la primera huella`;
  }
}
let ID = Date.now() % 1e6;
const ALC = [26, 34, 38, 60, 45, 32, 38, 90]; const LIM = [9, 12, 12, 20, 14, 15, 16, 25];
export function nuevoEncargo(g: Game, evita: string[] = []): Encargo {
  const R = g.rnd, e = g.s.era; const grande = (s: Species) => s.val >= 9; const pueden = g.armas(); const L = g.species(true).filter(s => g.share(s) > .25 && !evita.includes(s.id) && (!grande(s) || pueden.mayor)); const s = L[Math.floor(R() * L.length)] ?? SP.conejo; const pesoB = 1.5 + Math.pow(s.val, .7) * 1.4;
  const T: TipoEnc[] = ['pieza', 'limpia', 'oculto', 'medalla', 'rastro', 'ver']; if (s.g !== 'agua' && s.kind !== 'bird') T.push('cerca', 'peso'); if (pueden.lejos) T.push('lejos'); let t = T[Math.floor(R() * T.length)]; if (t === 'rastro' && (s.kind === 'bird' || s.kind === 'duck')) t = 'limpia';
  const enc: Encargo = { id: ++ID, t, esp: s.id, n: 1, k: 0, x: 0, min: pesoB, duros: 10, de: QUIEN[e][Math.floor(R() * 3)] };
  switch (t) { case 'pieza': enc.n = grande(s) ? 1 : 2 + Math.floor(R() * 2); enc.min *= grande(s) ? 1.3 : 1.2 * enc.n; break; case 'limpia': enc.min *= 1.6; enc.duros = 14; break; case 'oculto': enc.min *= 1.9; enc.duros = 18; break; case 'cerca': enc.x = LIM[e]; enc.min *= 1.8; enc.duros = 16; break; case 'lejos': enc.x = ALC[e]; enc.min *= 1.9; enc.duros = 18; break; case 'rastro': enc.min *= 2; enc.duros = 20; break; case 'peso': { const P = g.pesos(s.id); enc.x = Math.round((P[0] + (P[1] - P[0]) * (.5 + R() * .22)) * (P[1] < 10 ? 10 : 1)) / (P[1] < 10 ? 10 : 1); enc.min *= 2; enc.duros = 20; break; } case 'medalla': enc.x = R() < .7 ? 1 : 2; enc.min *= enc.x === 1 ? 2.1 : 3.4; enc.duros = enc.x === 1 ? 20 : 40; break; case 'ver': { const p = PROTECTED[Math.floor(R() * PROTECTED.length)]; enc.esp = p.id; enc.min = 7; enc.duros = 14; break; } }
  if (R() < .2) { const c = SKINS.filter(q => q.r <= 2 && !g.s.sk[q.id]); if (c.length) { enc.skin = c[Math.floor(R() * c.length)].id; enc.duros = 4; } } return enc;
}
/** ¿Cuenta esta pieza para el encargo? */
export function cumple(e: Encargo, l: Lance): boolean { if (e.t === 'ver' || e.esp !== l.esp) return false; switch (e.t) { case 'pieza': return true; case 'limpia': return l.limpio; case 'lejos': return l.dist >= e.x; case 'cerca': return l.dist <= e.x; case 'oculto': return l.oculto; case 'medalla': return l.med >= e.x; case 'peso': return l.peso >= e.x; case 'rastro': return l.seguido; } return false; }
