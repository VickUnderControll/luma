// Aspecto real de los edificios que rodean cada plaza (visto desde la calle): [x, z] del centro del edificio y qué se cambia del reparto al azar.
const BLA = [1.05, 1.05, 1.03], OCR = [.95, .6, .18], ALM = [.62, .2, .12], GRI = [.5, .5, .5], LAD = [1.42, 1.8, 1.9], LADO = [1.15, 1.4, 1.4], VER = [.05, .16, .08];
const blanca = (soc = GRI, trim = [1, 1, 1], x) => ({ tint: BLA, trim, soc: ['plaster', soc], br: false, ...x }), ladrillo = (x) => ({ br: true, wc: LAD, trim: LADO, soc: ['brick', LAD], ...x });
export const SKINS = [
  // Torre de Resinas
  ...[[338.2, 560.3], [335.8, 549.6], [335.4, 561.2], [332.1, 564.6]].map((c) => [c, ladrillo()]), [[316.5, 561.2], blanca(BLA, [1, 1, 1], { few: true })], [[319, 534.9], blanca([.8, .74, .62], [.8, .74, .62], { few: true, door: VER })],
  [[307.6, 526.8], ladrillo({ plain: true })],
  // Depósito
  [[-116.3, 674], { plain: true, tint: [.98, .95, .88], trim: [.86, .82, .74], soc: ['plaster', [.98, .95, .88]], br: false, few: true }], ...[[-110.9, 630.5], [-118.4, 638.9]].map((c) => [c, blanca()]),
  // Plaza de Andalucía
  [[-34.9, 1004.2], blanca(LAD, OCR, { soc: ['brick', LAD], socH: 3.1, few: true, brickLow: true })], ...[[-60.5, 977.7], [-61.5, 990.1], [-58.2, 988.2]].map((c) => [c, blanca([.9, .88, .84], [1, 1, 1])]), [[-96.7, 1041], { tint: ALM, trim: [1, 1, 1], soc: ['plaster', ALM], br: false }], [[-114.1, 1041.1], { tint: ALM, trim: [1, 1, 1], soc: ['plaster', ALM], br: false }], [[-87, 1043.4], blanca(BLA, [1, 1, 1], { few: true })],
  // Recinto ferial
  ...[[-230.6, 289.6], [-251.1, 292.9]].map((c) => [c, blanca(ALM, ALM, { few: true })]),
  // Belén y mercado
  ...[[477.2, 580.7], [452.8, 577.5]].map((c) => [c, { tint: [1.06, .9, .64], trim: [.72, .3, .2], soc: ['plaster', [.72, .3, .2]], socH: 1.25, br: false }]), ...[[491, 629.5], [488.2, 627.9]].map((c) => [c, blanca(GRI, [1, 1, 1])]), [[434.7, 598], blanca(ALM, [1, 1, 1])],
  // Plaza Mayor
  ...[[469.9, 792.6], [467.4, 801.4], [466.5, 791.4]].map((c) => [c, blanca(ALM, [1, 1, 1], { socH: .9 })]),
];
export function skin(p) { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } x /= p.length; z /= p.length; let b = null, m = 1.2; for (const [c, s] of SKINS) { const d = Math.hypot(c[0] - x, c[1] - z); if (d < m) { m = d; b = s; } } return b; }
