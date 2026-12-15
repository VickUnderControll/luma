// Fachadas reales de la plaza, anotadas a mano mirando fotos y vistas de calle (solo como referencia visual).
// axis 'x': pared en x = at que recorre z; axis 'z': al revés. Huecos: [centro, y, ancho, alto, tipo, opciones].
const W = [1, 1, .99], TERRA = [.72, .36, .2], GREEN = [.085, .15, .06], RED = [.24, .045, .04], BLACK = [.03, .03, .035];
export const FACES = [
  // Oeste: casa larga con franja de ladrillo y zócalo teja
  { axis: 'x', at: -17.6, r: [-18.95, 1.4], tint: [.95, .97, 1], soc: ['plaster', TERRA, 1.15], band: 3.35, holes: [
    [-16.3, 3.55, 1.05, 2.1, 'balcon', { blind: .45 }], [-10.6, 4.15, 1.15, 1.35, 'win', { blind: 1 }], [-17.9, .95, .55, 1.3, 'vent'], [-.6, 3.55, 1.15, 2.1, 'balcon', { blind: .75, mat: 1 }]], ac: [[-14.9, 5.3]], pil: [[1.25, .28]] },
  { axis: 'x', at: -17.6, r: [1.4, 9.4], tint: W, soc: null, holes: [
    [3, .2, 1, 2.2, 'door', { c: [.7, .71, .7] }], [5.6, .2, 1, 2.2, 'door', { c: RED }], [7.9, 1.1, 1, 1.2, 'reja'], [2.6, 4.4, .7, .95, 'win'], [4.6, 3.6, 1.05, 2, 'balcon', { blind: .4 }], [7.6, 3.6, 1, 2, 'balcon', { blind: .5 }]] },
  { axis: 'x', at: -17.6, r: [9.4, 17], brick: 1, tint: [.93, .88, .8], soc: ['socle', [1, 1, 1], .9], band: 3.1, holes: [
    [11, .25, 2.4, 2.4, 'shut', { c: [.36, .3, .25] }], [13.4, .25, 1, 2.2, 'door'], [15.4, 1.2, 1.1, 1.3, 'reja']] },
  { axis: 'x', at: -17.6, r: [17, 26.7], tint: W, soc: ['plaster', [.4, .5, .62], 1], holes: [
    [18.5, 1.3, 1.1, 1.3, 'reja'], [20.4, .3, 1.05, 2.2, 'door'], [23, 1.3, 1.1, 1.3, 'reja'], [25.2, .3, 1.05, 2.2, 'door', { c: GREEN }]] },
  // Sur: nave de ladrillo con hastial y huecos cegados; casa blanca con cocheras
  { axis: 'z', at: 26.5, r: [-17.6, -5.4], brick: 1, soc: null, gable: 2.1, holes: [
    [-12.7, .3, 1.5, 2.5, 'blank'], [-9.3, 1.1, 1.5, 1.5, 'blank'], [-15.8, 1.1, 1.3, 1.5, 'blank']], pil: [[-17.3, .4], [-14.4, .3], [-11, .3], [-7.6, .3], [-5.7, .4]], pilBrick: 1 },
  { axis: 'z', at: 26.35, r: [1.9, 6.8], tint: [.9, .9, .88], soc: ['plaster', [.55, .5, .43], 1.35], holes: [[4.2, .9, 2.1, 2.1, 'shut', { awn: [.07, .24, .16] }]] },
  { axis: 'z', at: 26.35, r: [6.8, 12.8], tint: W, soc: ['plaster', [.8, .47, .38], 1], holes: [
    [8.1, .3, 1.35, 2.35, 'shut', { awn: [.5, .5, .48] }], [10, .3, 1.5, 2.6, 'shut', { c: [.045, .07, .06] }], [11.8, 1.5, .8, 1.2, 'reja']], sign: [[6.95, 0]] },
  // Este: toldos verdes, ojo de buey, casa verde y casa granate
  { axis: 'x', at: 12.6, r: [-18.95, -9.2], tint: W, soc: ['bricksoc', [1, 1, 1], 1.05], azulejo: 1, holes: [
    [-17.4, 3.55, 1.2, 2.1, 'balcon', { blind: .3, awn: GREEN }], [-14.7, 4, 1, 1.5, 'balconcito', { blind: .4 }], [-12.4, 4, 1, 1.5, 'balconcito', { blind: .4 }],
    [-17.2, 1.2, 1.7, 1.4, 'reja', { awn: GREEN }], [-14.6, .3, 1.1, 2.2, 'door', { awn: BLACK }], [-12.3, 1.2, 1.2, 1.4, 'reja', { awn: GREEN }], [-10.3, 1.2, 1, 1.4, 'reja']], ac: [[-11.2, 4.2], [-16.1, 5.4]] },
  { axis: 'x', at: 12.6, r: [-9.2, .8], tint: W, soc: null, band: 3.12, holes: [
    [-6.6, 3.6, 1.15, 2, 'jaula'], [-1.2, 3.6, 1.15, 2, 'jaula'], [-7, .75, 1.15, 1.9, 'jaula'], [-4, .4, 1.6, 2.25, 'shut', { c: [.05, .05, .05] }], [-1.8, .4, 1.15, 2.25, 'door', { c: [.07, .06, .055] }], [-.1, 1.35, .95, .95, 'ojo']], ac: [[-3.4, 4.2]] },
  { axis: 'x', at: 12.6, r: [.8, 9], tint: W, soc: ['socle', [.45, .45, .45], .85], edge: GREEN, holes: [
    [3, 3.6, 1.35, 2.15, 'balcon', { blind: 1, trim: GREEN }], [6.6, 3.6, 1.35, 2.15, 'balcon', { blind: .6, trim: GREEN }],
    [2.9, 1.2, 1.5, 1.45, 'reja', { trim: GREEN, awn: GREEN }], [5.4, .4, 1.05, 2.25, 'door', { trim: GREEN, c: [.06, .05, .05] }], [7.7, .4, 1.05, 2.25, 'door', { trim: GREEN, c: [.05, .07, .05] }]], ac: [[4.2, 2.15]] },
  { axis: 'x', at: 12.6, r: [9, 16.85], tint: W, soc: ['plaster', [.42, .2, .17], .95], edge: RED, holes: [
    [10.9, 3.6, 1.2, 2.2, 'balcon', { trim: RED }], [14.9, 3.6, 1.2, 2.2, 'balcon', { trim: RED }], [10.8, 1.15, 1.25, 1.45, 'reja', { trim: RED, awn: [.2, .05, .04] }], [12.9, .4, 1.2, 2.3, 'door', { trim: RED, c: [.1, .05, .035] }], [15, 1.15, 1.25, 1.45, 'reja', { trim: RED, awn: [.2, .05, .04] }]], long: [9.9, 15.9] },
  // Norte, al otro lado de la calle
  { axis: 'z', at: -31.1, r: [-31, -22.9], tint: W, soc: ['plaster', TERRA, .9], holes: [[-25, .1, 2.6, 2.6, 'shut', { c: [.25, .13, .07] }], [-28.4, 1.1, 1.2, 1.3, 'reja']] },
  { axis: 'z', at: -31.2, r: [-22.9, -14.5], tint: [.98, .78, .62], soc: ['plaster', TERRA, .9], holes: [[-20.8, .1, 1.5, 2.2, 'door', { c: [.1, .2, .16] }], [-18.2, .1, 1.4, 2.2, 'door', { c: [.06, .22, .14] }], [-15.9, 1.1, 1.1, 1.3, 'reja']] },
  { axis: 'z', at: -31.3, r: [-14.5, -6.6], brick: 1, soc: null, holes: [[-12.4, .1, 1.1, 2.2, 'door'], [-9.4, 1.2, 1.1, 1.2, 'reja']] },
];
export const faceOf = (a, b) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ax = Math.abs(a[0] - b[0]) < Math.abs(a[1] - b[1]) ? 'x' : 'z', p = ax === 'x' ? mx : mz, q = ax === 'x' ? mz : mx; return FACES.find((f) => f.axis === ax && Math.abs(f.at - p) < .3 && q > f.r[0] && q < f.r[1]); };
// Coches: [x, z, giro, modelo, color]. Modelos genéricos, sin marca ni matrícula.
export const CARS = [[2.4, 17.6, Math.PI, 'suv', [.86, .87, .88]], [5.3, 17.5, Math.PI, 'sedan', [.018, .02, .028]], [8.1, 17.6, Math.PI, 'suv', [.025, .026, .028]], [10.8, 17.4, Math.PI, 'suv', [.7, .71, .72]],
  [3.7, -16.6, 0, 'hatch', [.5, .025, .03]], [6.4, -16.5, 0, 'hatch', [.16, .23, .3]], [9, -16.6, 0, 'hatch', [.03, .04, .09]], [-15.4, 13.2, Math.PI, 'sedan', [.78, .78, .77]], [-15.3, -5.2, 0, 'suv', [.8, .8, .77]]];
