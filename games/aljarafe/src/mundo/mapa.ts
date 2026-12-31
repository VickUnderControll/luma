// El valle: alturas, suelos, vegetación y zonas. Puro (sin gráficos) para que lo usen también la fauna y las pruebas.
// x crece al este (cornisa y Sevilla), z crece al sur (marisma). 2048 m de lado.
export const LADO = 2048, MED = LADO / 2, N = 1024, CEL = LADO / N, AGUA = 2;
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash2 = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x: number, y: number) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash2(X, Y), b = hash2(X + 1, Y), c = hash2(X, Y + 1), d = hash2(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const fbm = (x: number, y: number, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += vnoise(x, y) * a; t += a; a *= .5; const q = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 + 9.1; x = q; } return s / t; };
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type P2 = [number, number];
/** Puestos fijos de cada modalidad: [x, z, rumbo]. El monte se aclara y se tapa a su alrededor al crear el mapa */
export const PUESTOS: Record<string, [number, number, number]> = { red: [120, 85, 3.46], palomos: [49, -116, .92], reclamo: [445, -11, 3.52], huron: [73, -174, 2.22], galgos: [296, 785, 5.9], zorzales: [257, 30, 1], cabresto: [101, 840, 1.4], monteria: [-187, -575, 3.19], aguardo: [-493, 135, 1.83] };
/** punto a d metros delante de un puesto y l a su derecha */
export const frente = (p: [number, number, number] | number[], d: number, l = 0): P2 => [p[0] - Math.sin(p[2]) * d + Math.cos(p[2]) * l, p[1] - Math.cos(p[2]) * d - Math.sin(p[2]) * l];
export const CORTIJO: P2 = [150, -70], LAGUNA: P2 = [-130, 800];
/** Caminos: [ancho, puntos] */
export const CAMINOS: [number, P2[]][] = [
  [2.6, [[150, -40], [120, 40], [40, 120], [-30, 220], [-120, 300], [-210, 420], [-250, 560], [-240, 690], [-330, 800]]],
  [2.4, [[118, -80], [20, -120], [-110, -110], [-240, -160], [-380, -140], [-500, -180], [-585, -170]]],
  [2.6, [[185, -80], [300, -110], [430, -60], [560, -90], [690, -40], [735, 90], [720, 260], [640, 420], [600, 600], [520, 800], [500, 980]]],
  [2, [[20, -120], [-20, -260], [40, -420], [20, -600], [80, -780], [60, -980]]],
  [1.8, [[40, 120], [200, 190], [380, 200], [520, 260], [640, 420]]], [1.6, [[-240, -160], [-270, -330], [-400, -460], [-420, -640]]],
];
/** Arroyo de ribera que baja del monte al río */
export const ARROYO: P2[] = [[430, -640], [330, -520], [250, -400], [140, -330], [20, -330], [-90, -240], [-190, -30], [-300, 60], [-420, 90], [-560, 150], [-660, 190]];
export const rio = (z: number) => -650 + 86 * Math.sin(z / 215) + 44 * Math.sin(z / 93 + 1.2);
/** distancia a una polilínea y su posición a lo largo */
export function aLinea(p: P2[], x: number, z: number): [number, number] { let m = 1e9, s = 0, at = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, L = Math.hypot(dx, dz); const t = clamp(((x - ax) * dx + (z - az) * dz) / (L * L)); const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < m) { m = d; at = s + t * L; } s += L; } return [m, at]; }
const curva = (p: P2[]): P2[] => { const o: P2[] = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < 5; k++) { const t = k / 5, q = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([q(0), q(1)]); } } o.push(p[p.length - 1]); return o; };
export const caminos = CAMINOS.map(([w, p]) => ({ w, p: curva(p) })); export const arroyo = curva(ARROYO);
function altura(x: number, z: number): number {
  const n1 = fbm(x / 420 + 7, z / 420 + 3, 3), n2 = fbm(x / 150 + 31, z / 150 + 11, 4);
  const sur = smooth(400, 700, z + (n1 - .5) * 220) * smooth(760, 460, x + (n2 - .5) * 120);
  let h = lerp(7.5, 46, smooth(-540, 640, x + (n1 - .5) * 260)); h += (n1 - .5) * 62 * smooth(-560, -260, x) + (n2 - .5) * 27 + (fbm(x / 38, z / 38, 3) - .5) * 3.4;
  // lomas y crestas: el Aljarafe se ondula hacia poniente
  const lo = 1 - Math.abs(fbm(x / 210 + 61, z / 210 + 17, 3) * 2 - 1); h += (lo * lo - .55) * 17 * smooth(-480, -160, x); h = h < 5.2 ? 5.2 - (5.2 - h) * .12 : h;
  // la cornisa: el borde del Aljarafe sobre la vega
  const bor = 800 + (fbm(z / 90 + 5, 2.2, 3) - .5) * 120; const c = smooth(bor, bor + 95 + n2 * 40, x); h = lerp(h, 7 + (n2 - .5) * 3, c);
  h = lerp(h, 2.55 + (n2 - .5) * 1.5 + (fbm(x / 26, z / 26, 2) - .5) * .5, sur);
  // valle y cauce del Guadiamar
  const dr = Math.abs(x - rio(z)); h = lerp(4.6 + (n2 - .5) * 2.4, h, smooth(36, 230, dr)); h = lerp(-.6, h, smooth(8, 24 + n2 * 8, dr));
  // laguna de marisma: contorno irregular, muy somera
  const dl = Math.hypot((x - LAGUNA[0]) / 1.5, z - LAGUNA[1]) + (fbm(x / 70 + 3, z / 70, 3) - .5) * 150; h = lerp(1.1 + (n2 - .5) * .7, h, smooth(105, 175, dl));
  return h;
}
export const H = new Float32Array(N * N);
/** Mapas de suelo: A = [camino, albero, labrado, roca], B = [hojarasca, barro, seco, pasto] C = [cultivo, bosque, humedad, flores] */
export const A8 = new Uint8Array(N * N * 4), B8 = new Uint8Array(N * N * 4), C8 = new Uint8Array(N * N * 4);
export const at = (i: number) => (i + .5) * CEL - MED;
export function altitud(x: number, z: number): number { const u = clamp((x + MED) / CEL - .5, 0, N - 1.001), v = clamp((z + MED) / CEL - .5, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = i + j * N; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; }
export function normal(x: number, z: number, e = 2): [number, number, number] { const dx = altitud(x + e, z) - altitud(x - e, z), dz = altitud(x, z + e) - altitud(x, z - e), l = Math.hypot(dx, 2 * e, dz); return [-dx / l, 2 * e / l, -dz / l]; }
const mapa = (M: Uint8Array, c: number, x: number, z: number) => { const i = clamp(Math.floor((x + MED) / CEL), 0, N - 1), j = clamp(Math.floor((z + MED) / CEL), 0, N - 1); return M[(i + j * N) * 4 + c] / 255; };
export type Suelo = 'pasto' | 'camino' | 'hojarasca' | 'barro' | 'agua' | 'labrado' | 'cultivo';
export const en = { camino: (x: number, z: number) => mapa(A8, 0, x, z), hoja: (x: number, z: number) => mapa(B8, 0, x, z), barro: (x: number, z: number) => mapa(B8, 1, x, z), pasto: (x: number, z: number) => mapa(B8, 3, x, z), cultivo: (x: number, z: number) => mapa(C8, 0, x, z), bosque: (x: number, z: number) => mapa(C8, 1, x, z), labrado: (x: number, z: number) => mapa(A8, 2, x, z) };
export function suelo(x: number, z: number): Suelo { if (altitud(x, z) < AGUA) return 'agua'; if (en.camino(x, z) > .5) return 'camino'; if (en.cultivo(x, z) > .3) return 'cultivo'; if (en.labrado(x, z) > .5) return 'labrado'; if (en.barro(x, z) > .5) return 'barro'; return en.hoja(x, z) > .45 ? 'hojarasca' : 'pasto'; }
export type Planta = 'encina' | 'olivo' | 'pino' | 'alamo' | 'alcornoque' | 'lentisco' | 'jara' | 'adelfa' | 'retama' | 'palmito' | 'romero' | 'roca' | 'leno' | 'tocon';
export const ARBOLES: Planta[] = ['encina', 'olivo', 'pino', 'alamo', 'alcornoque']; export const MATAS: Planta[] = ['lentisco', 'jara', 'adelfa', 'retama', 'palmito', 'romero'];
export interface Pie { t: Planta; x: number; y: number; z: number; s: number; r: number; v: number }
export const pies: Pie[] = [];
/** Rejilla de 32 m para buscar plantas cercanas */
export const RJ = 32, NR = LADO / RJ; const cubo: number[][] = Array.from({ length: NR * NR }, () => []);
export function cerca(x: number, z: number, r: number, f: (p: Pie, d: number) => void) { const a = clamp(Math.floor((x - r + MED) / RJ), 0, NR - 1), b = clamp(Math.floor((x + r + MED) / RJ), 0, NR - 1), c = clamp(Math.floor((z - r + MED) / RJ), 0, NR - 1), d = clamp(Math.floor((z + r + MED) / RJ), 0, NR - 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const k of cubo[i + j * NR]) { const p = pies[k], q = Math.hypot(p.x - x, p.z - z); if (q < r) f(p, q); } }
/** radio del tronco para chocar */
export const tronco = (p: Pie) => ({ encina: .42, olivo: .38, pino: .3, alamo: .32, alcornoque: .42, roca: .9, lentisco: 0, jara: 0, adelfa: 0, retama: 0, palmito: 0, romero: 0, leno: .6, tocon: .55 })[p.t] * p.s;
/** zonas de vegetación (0..1) */
export function zona(x: number, z: number) {
  const n = fbm(x / 170 + 50, z / 170 + 20, 3), m = fbm(x / 60 + 9, z / 60 + 77, 3), h = altitud(x, z); const dr = Math.abs(x - rio(z)), da = aLinea(ARROYO, x, z)[0]; const pl = smooth(4.2, 7, h); const dc = Math.hypot(x - CORTIJO[0], z - CORTIJO[1]);
  const pinar = smooth(.0, .22, 1 - Math.hypot((x + 330) / 300, (z - 400) / 230) + (n - .5) * .9) * pl;
  const olivar = Math.max(smooth(0, .06, 1 - Math.max(Math.abs(x - 430) / 170, Math.abs(z + 290) / 150)), smooth(0, .06, 1 - Math.max(Math.abs(x - 300) / 110, Math.abs(z - 60) / 105)), smooth(0, .06, 1 - Math.max(Math.abs(x + 60) / 120, Math.abs(z + 560) / 170))) * pl;
  const trigo = Math.max(smooth(0, .05, 1 - Math.max(Math.abs(x - 420) / 150, Math.abs(z - 420) / 110)), smooth(0, .05, 1 - Math.max(Math.abs(x - 60) / 78, Math.abs(z - 200) / 55) * (z > 0 ? 1 : 9))) * pl; const girasol = smooth(0, .05, 1 - Math.max(Math.abs(x - 235) / 95, Math.abs(z - 340) / 70)) * pl; const labrado = smooth(0, .05, 1 - Math.max(Math.abs(x + 30) / 90, Math.abs(z + 20) / 62)) * pl;
  const ribera = Math.max(smooth(74, 26, dr) * smooth(8, 20, dr), smooth(20, 6, da) * smooth(760, 560, Math.abs(z))); const libre = (1 - Math.max(olivar, trigo, girasol, labrado)) * smooth(48, 70, dc);
  const monte = smooth(.44, .62, m * .55 + n * .45 + .06 * smooth(-100, -500, z)) * pl * (1 - pinar * .6); return { pinar, olivar, trigo, girasol, labrado, ribera, monte, libre, n, m, h, dr, da, dc, pl };
}
let hecho = false;
export function crearMapa() {
  if (hecho) return; hecho = true;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[i + j * N] = altura(at(i), at(j));
  // cauces y explanaciones a lo largo de las líneas
  const alo = (p: P2[], R: number, f: (k: number, d: number, s: number) => void) => { let s0 = 0; const best = new Map<number, [number, number]>(); for (let q = 0; q < p.length - 1; q++) { const [ax, az] = p[q], [bx, bz] = p[q + 1], L = Math.hypot(bx - ax, bz - az); const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + MED) / CEL)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R + MED) / CEL)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - R + MED) / CEL)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + R + MED) / CEL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = at(i), z = at(j), t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L)), d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t); if (d > R) continue; const k = i + j * N, o = best.get(k); if (!o || d < o[0]) best.set(k, [d, s0 + t * L]); } s0 += L; } for (const [k, [d, s]] of best) f(k, d, s); };
  alo(arroyo, 26, (k, d) => { const x = at(k % N), z = at((k / N) | 0), w = (vnoise(x / 14, z / 14) - .5) * 4; const y = H[k]; H[k] = Math.max(Math.min(y, 1.4), y - 3.4 * smooth(17 + w, 3 + w * .5, d)); });
  const cy = altitud(...CORTIJO) + .4; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at(i), z = at(j), d = Math.max(Math.abs(x - CORTIJO[0]) * .82, Math.abs(z - CORTIJO[1])); if (d < 80) H[i + j * N] = lerp(cy, H[i + j * N], smooth(34, 78, d)); }
  const vial = new Float32Array(N * N); for (const { w, p } of caminos) { const prev = H.slice(); alo(p, w + 7, (k, d) => { const i = k % N, j = (k / N) | 0; let m = 0, c = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = clamp(i + a, 0, N - 1) + clamp(j + b, 0, N - 1) * N; m += prev[q]; c++; } H[k] = lerp(Math.max(m / c, AGUA + .35) - .12, H[k], smooth(w, w + 6, d)); vial[k] = Math.max(vial[k], smooth(w + 1.3, w - .6, d + (vnoise(at(i) / 3, at(j) / 3) - .5) * 1.4)); }); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = i + j * N, x = at(i), z = at(j), q = zona(x, z), h = H[k]; const [, ny] = normal(x, z, 3); const pend = 1 - ny; const v = vial[k]; const cul = Math.max(q.trigo, q.girasol); const inn = 1 - v;
    const patio = smooth(31, 21, Math.hypot((x - CORTIJO[0]) * .84, z - CORTIJO[1] + 9) + (q.m - .5) * 16); const orilla = smooth(AGUA + 1.1, AGUA + .15, h + (q.m - .5) * .5); const roca = smooth(.1, .2, pend + (q.m - .5) * .07);
    const alb = clamp(patio + smooth(.05, .13, pend + (q.n - .5) * .1) * smooth(560, 760, x) * .9); const lab = Math.max(q.labrado, q.olivar * .62 * smooth(.3, .6, q.m), q.trigo * .25);
    const hoj = clamp(Math.max(q.pinar * .85, q.ribera * .7, q.monte * .32) * (1 - lab)); const seco = clamp(smooth(.38, .7, q.m) * .75 + smooth(.03, .1, pend) * .35 + q.pinar * .25 - q.ribera * .6 - orilla);
    let pasto = clamp(1 - hoj * .5 - lab * .8 - patio * 1.3 - roca * .8) * inn * smooth(AGUA - .15, AGUA + .15, h); if (cul > .5) pasto *= .15;
    const o = k * 4; const W = (M: Uint8Array, c: number, val: number) => { M[o + c] = Math.round(clamp(val) * 255); };
    W(A8, 0, v); W(A8, 1, alb * inn); W(A8, 2, lab * inn); W(A8, 3, roca * (1 - alb)); W(B8, 0, hoj * inn); W(B8, 1, orilla); W(B8, 2, seco); W(B8, 3, pasto);
    W(C8, 0, q.trigo > .5 ? .5 * inn : q.girasol > .5 ? inn : 0); W(C8, 1, Math.max(q.pinar, q.ribera * .8)); W(C8, 2, smooth(6.5, 2.6, h) * inn * (1 - cul)); W(C8, 3, clamp((q.n - .42) * 3) * (1 - lab) * (1 - q.pinar));
  }
  // plantación
  const R = rng(1965); const pon = (t: Planta, x: number, z: number, s: number) => { if (Math.abs(x) > MED - 6 || Math.abs(z) > MED - 6 || pies.length > 60000) return; const y = altitud(x, z); if (y < AGUA + (t === 'adelfa' ? -.2 : .25) || en.camino(x, z) > .08) return; if (Math.max(Math.abs(x - CORTIJO[0]) * .82, Math.abs(z - CORTIJO[1] + 9)) < 29) return; cubo[Math.floor((x + MED) / RJ) + Math.floor((z + MED) / RJ) * NR].push(pies.length); pies.push({ t, x, y, z, s, r: R() * 6.283, v: R() }); };
  const libre = (x: number, z: number, r: number) => { let ok = true; cerca(x, z, r, p => { if (ARBOLES.includes(p.t)) ok = false; }); return ok; };
  // olivar en marco real de 9 m
  for (let x = -MED; x < MED; x += 9) for (let z = -MED; z < MED; z += 9) { const q = zona(x, z); if (q.olivar > .7 && R() > .04) pon('olivo', x + (R() - .5) * 1.2, z + (R() - .5) * 1.2, .8 + R() * .45); }
  for (let i = 0; i < 34000; i++) { const x = (R() - .5) * LADO, z = (R() - .5) * LADO, q = zona(x, z), u = R(); const L = q.libre;
    if (u < q.ribera * 1.5 && L > .3 && q.h > AGUA + .4) { if (libre(x, z, 5.5)) pon(R() < .72 ? 'alamo' : 'alcornoque', x, z, .75 + R() * .5); }
    else if (u < q.pinar * .9 && L > .5) { if (libre(x, z, 6 + R() * 3)) pon('pino', x, z, .75 + R() * .5); }
    else if (u < (.16 + q.monte * .55) * q.pl * L) { if (libre(x, z, 9 + (1 - q.monte) * 13)) pon(R() < .84 ? 'encina' : 'alcornoque', x, z, .72 + R() * .55); } }
  for (let i = 0; i < 96000; i++) { const x = (R() - .5) * LADO, z = (R() - .5) * LADO, q = zona(x, z), u = R(), L = q.libre; if (L < .2) continue; const g = fbm(x / 17, z / 17, 2);
    if (q.ribera > .25 && u < q.ribera * .75) pon(R() < .5 ? 'adelfa' : 'lentisco', x, z, .75 + R() * .6);
    else if (u < q.monte * .85 * smooth(.42, .62, g) * L) { const c = R(); pon(c < .34 ? 'lentisco' : c < .62 ? 'jara' : c < .78 ? 'retama' : c < .9 ? 'romero' : 'palmito', x, z, .7 + R() * .7); }
    else if (u < q.pinar * .22 * smooth(.45, .65, g) * L) pon(R() < .5 ? 'jara' : R() < .5 ? 'romero' : 'lentisco', x, z, .7 + R() * .5);
    else if (u < .035 * q.pl * L) pon(R() < .4 ? 'palmito' : R() < .5 ? 'retama' : 'lentisco', x, z, .65 + R() * .6);
    else if (u > .994 && q.pl > .5) pon('roca', x, z, .4 + R() * R() * 1.5); }
  puestos();
}
/** Aclara el tiradero de cada puesto y lo tapa con monte. Va al final para no alterar el resto del valle */
function puestos() {
  const R = rng(71), fuera: { x: number; z: number; r: number; arb?: boolean }[] = [], P = PUESTOS; const cel = (x: number, z: number, r: number, f: (k: number, d: number) => void) => { const i0 = Math.max(0, Math.floor((x - r + MED) / CEL)), i1 = Math.min(N - 1, Math.ceil((x + r + MED) / CEL)), j0 = Math.max(0, Math.floor((z - r + MED) / CEL)), j1 = Math.min(N - 1, Math.ceil((z + r + MED) / CEL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(at(i) - x, at(j) - z); if (d <= r) f(i + j * N, d); } };
  const claro = (q: P2, r: number, pasto: number, tierra = 0) => { fuera.push({ x: q[0], z: q[1], r }); cel(q[0], q[1], r + 2, (k, d) => { const t = smooth(r + 2, r - 1.5, d + (vnoise(at(k % N) / 3, at((k / N) | 0) / 3) - .5) * 3); B8[k * 4 + 3] = Math.round(lerp(B8[k * 4 + 3], Math.min(B8[k * 4 + 3], pasto * 255), t)); A8[k * 4 + 2] = Math.round(Math.max(A8[k * 4 + 2], tierra * 255 * t)); C8[k * 4 + 3] = Math.round(C8[k * 4 + 3] * (1 - t)); }); };
  const llano = (q: P2, r: number, dy = 0) => { let m = 0, n = 0; cel(q[0], q[1], r, k => { m += H[k]; n++; }); m = m / Math.max(1, n) + dy; cel(q[0], q[1], r * 1.7, (k, d) => { H[k] = lerp(m, H[k], smooth(r * .75, r * 1.7, d)); }); };
  llano(frente(P.red, 13.5), 7.5); claro(frente(P.red, 13.5), 8.5, .05, .5); fuera.push({ x: frente(P.red, 11)[0], z: frente(P.red, 11)[1], r: 21, arb: true }); for (let d = 1; d < 8; d += 2) claro(frente(P.red, d), 2.4 + d * .22, .09, .12); claro(frente(P.palomos, 2), 4, .1); for (let d = 6; d < 19; d += 3) claro(frente(P.palomos, d), 4, .13);
  llano(frente(P.reclamo, 14), 4); claro(frente(P.reclamo, 14), 6.5, .07, .25); for (let d = 1; d < 10; d += 2) claro(frente(P.reclamo, d), 2.2 + d * .15, .1); claro([P.huron[0], P.huron[1]], 9, .1, .3); claro([P.zorzales[0], P.zorzales[1]], 4, .1);
  for (let d = 4; d < 96; d += 6) claro(frente(P.monteria, d), 5 + d * .05, d < 12 ? .12 : .3); const ba = frente(P.aguardo, 38); llano(ba, 3.2, 0); { let y = 0; cel(ba[0], ba[1], .9, k => { y = H[k]; }); cel(ba[0], ba[1], 5, (k, d) => { H[k] = lerp(Math.min(y, AGUA - .22), H[k], smooth(1.8, 4.6, d + (vnoise(at(k % N), at((k / N) | 0)) - .5) * 1.4)); B8[k * 4 + 1] = Math.max(B8[k * 4 + 1], Math.round(255 * smooth(5, 3.4, d))); }); } claro(ba, 7, .05, .2); for (let d = 5; d < 32; d += 5) claro(frente(P.aguardo, d), 4, .14); claro([P.aguardo[0], P.aguardo[1]], 3, .1);
  for (let k = 0; k < H.length; k++) if (H[k] < AGUA + 1.1 && B8[k * 4 + 3] < 12) B8[k * 4 + 3] = 12; for (let d = -6; d < 56; d += 4) claro(frente(P.cabresto, d), 9 + Math.max(0, d) * .3, 0);
  const L = pies.filter(p => !fuera.some(f => (!f.arb || ARBOLES.includes(p.t)) && Math.hypot(p.x - f.x, p.z - f.z) < f.r + (ARBOLES.includes(p.t) ? 1 : 0))); pies.length = 0; for (const p of L) { p.y = altitud(p.x, p.z); pies.push(p); }
  const mata = (q: [number, number, number], d: number, l: number, s: number, t: Planta = 'lentisco') => { const [x, z] = frente(q, d, l); pies.push({ t, x, y: altitud(x, z), z, s, r: R() * 6.283, v: R() }); }; const tapa = (q: [number, number, number], del = .34) => { for (const l of [-1.15, 1.15]) mata(q, 1.55, l, del); mata(q, 1.75, 0, del * .82); for (const [d, l] of [[.5, -1.95], [.5, 1.95], [-.9, -1.75], [-.9, 1.75], [-1.8, -.7], [-1.8, .75]]) mata(q, d, l, .62 + R() * .22, R() < .3 ? 'jara' : 'lentisco'); };
  tapa(P.red); tapa(P.palomos, .4); tapa(P.reclamo, .33); mata(P.zorzales, 1.5, -.9, .4, 'jara'); mata(P.zorzales, 1.5, .9, .4, 'jara'); mata(P.monteria, 1.6, -1.1, .4); mata(P.monteria, 1.6, 1.2, .38, 'jara'); mata(P.aguardo, 1.6, -1, .4); mata(P.aguardo, 1.6, 1, .38); mata(P.aguardo, -1.4, .2, .8);
  // troncos caídos y tocones al pie de los árboles, atravesados a la pendiente para que asienten
  const R3 = rng(4711); for (const p of [...pies]) { if (!ARBOLES.includes(p.t) || p.t === 'olivo') continue; const u = R3(), a = R3() * 6.283, d = 2.6 + R3() * 4, v = R3(); if (u > .06) continue; const t: Planta = u < .038 ? 'leno' : 'tocon', x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (altitud(x, z) < AGUA + .4 || en.camino(x, z) > .05 || en.cultivo(x, z) > .2 || fuera.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 3) || Object.values(P).some(q => Math.hypot(x - q[0], z - q[1]) < 12)) continue; let ok = true; for (const o of pies) if (Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3 && ARBOLES.includes(o.t) && Math.hypot(o.x - x, o.z - z) < 1.6) { ok = false; break; } if (!ok) continue; const gx = altitud(x + 1, z) - altitud(x - 1, z), gz = altitud(x, z + 1) - altitud(x, z - 1); if (Math.hypot(gx, gz) > .7) continue; pies.push({ t, x, y: altitud(x, z), z, s: t === 'leno' ? .62 + v * .5 : .7 + v * .5, r: Math.atan2(-gx, -gz), v }); }
  for (const c of cubo) c.length = 0; pies.forEach((p, i) => cubo[clamp(Math.floor((p.x + MED) / RJ), 0, NR - 1) + clamp(Math.floor((p.z + MED) / RJ), 0, NR - 1) * NR].push(i));
}
/** Cobertura vegetal 0..1 que tapa a quien está en un punto a cierta altura del suelo (m) */
export function cobertura(x: number, z: number, alto: number): number { let c = en.pasto(x, z) * .62 * smooth(1.05, .25, alto); const cu = en.cultivo(x, z); if (cu > .3) c = Math.max(c, .9 * smooth(cu > .7 ? 2 : 1.25, .5, alto)); cerca(x, z, 2.6, (p, d) => { if (MATAS.includes(p.t)) c = Math.max(c, .85 * smooth(2.4 * p.s, .7, d) * smooth(2.1 * p.s, .5, alto)); else if (p.t !== 'roca') c = Math.max(c, .5 * smooth(1.8, .5, d)); }); return c; }
/** Cuánto deja ver el monte entre dos puntos (1 = despejado) */
export function vista(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
  const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.ceil(L / 5); let v = 1;
  for (let i = 1; i < n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = lerp(y0, y1, t), g = altitud(x, z); if (y < g - .15) return 0; const h = y - g; if (h > 3.2) continue; if (en.cultivo(x, z) > .3 && h < 1.1) v *= .72; else if (h < .55 && en.pasto(x, z) > .4) v *= .93; if (i > 1 && i < n - 1) cerca(x, z, 2.4, (p, d) => { if (MATAS.includes(p.t) && d < 1.25 * p.s + .5 && h < 1.7 * p.s) v *= .62; else if (tronco(p) > d && p.t !== 'olivo') v *= .75; }); if (v < .03) return 0; }
  return v;
}

/** Sitios con nombre a los que se puede volver una vez pisados: [nombre, x, z, rumbo] */
export const PARAJES: [string, number, number, number][] = [['Cortijo', 156, -50, 1.9], ['Olivar viejo', 430, -290, .6], ['Monte alto', 60, -760, 2.6], ['Pinar', -330, 400, .4], ['La campiña', 420, 420, 2.4], ['Laguna', -130, 690, 3.4], ['Río', -572, 40, 1.6], ['Marisma', -430, 700, 4], ['Arroyo', ARROYO[2][0] + 46, ARROYO[2][1] - 40, 1]];
/** el punto seco, llano y despejado más cercano */
export function pisable(x: number, z: number): [number, number] { for (let r = 0; r < 160; r += 4) for (let k = 0, n = Math.max(1, Math.round(r * .8)); k < n; k++) { const a = k / n * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (Math.abs(X) > 950 || Math.abs(Z) > 950 || altitud(X, Z) < AGUA + .5 || normal(X, Z, 3)[1] < .9) continue; let ok = true; cerca(X, Z, 3, () => { ok = false; }); if (ok) return [X, Z]; } return [x, z]; }
