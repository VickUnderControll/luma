// Guardianes que no son de los doce: cuatro más en plazas y parques, tres bajo tierra y el del final.
import { PLANOS } from './planos.js';
// need: paso de la historia a partir del cual está allí · once: no vuelve al descansar
export const CALLE = [
  { id: 'cohetero', n: 'Plaza de América', x: 1202, z: 733, r: 14.5, calle: 1 },
  { id: 'espantajo', n: 'Parque Al Ándalus', x: 665, z: 1115, r: 16, calle: 1 },
  { id: 'aprendiz', n: 'Plaza Blanca Paloma', x: -168, z: 877, r: 14.5, need: 20, once: true, calle: 1 },
  { id: 'toro', n: 'El Merendero', x: -572, z: 1291, r: 18, need: 17, calle: 1 },
];
export const hondo = (sub) => Object.keys(PLANOS).map((id) => { const P = PLANOS[id], S = sub.by[id], [x, z] = S.ents.B?.[0] || [S.ox + P.centro[0] * 4, S.oz + P.centro[1] * 4], e = S.ents.S?.[0], h = S.ents.H?.[0]; return { id: P.jefe, n: P.n, sub: id, x, z, r: P.r, home: [x, z], at: e ? [e[0] + 1.6, e[1]] : [x, z + P.r - 3], fire: h, once: id === 'esfera' }; });
