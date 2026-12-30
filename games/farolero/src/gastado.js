// Que las cosas parezcan usadas: óxido y arañazos en el metal, desconchones en la pintura, mugre en la tela y el cuero. Y hojas de verdad, con lomo, vaceo y filo.
import * as THREE from 'three';

const RUIDO = `
varying vec3 vGp; varying vec2 vGu; uniform vec3 uGc; uniform float uGk; float gA,gB;
float gH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float gN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.); return mix(mix(mix(gH(i),gH(i+e.yxx),f.x),mix(gH(i+e.xyx),gH(i+e.yyx),f.x),f.y),mix(mix(gH(i+e.xxy),gH(i+e.yxy),f.x),mix(gH(i+e.xyy),gH(i+e.yyy),f.x),f.y),f.z); }
`;
const COLOR = {
  // a: manchas grandes de óxido · b: arañazos a lo largo
  metal: `gA=smoothstep(.52,.78,gN(vGp*13.)*.62+gN(vGp*47.)*.38)*uGk; gB=gN(vGp*vec3(210.,17.,210.)); diffuseColor.rgb*=.78+.36*gB; diffuseColor.rgb=mix(diffuseColor.rgb,uGc*(.6+.8*gB),gA*.8);`,
  pintura: `{ float q=gN(vGp*19.)*.6+gN(vGp*71.)*.4; gA=smoothstep(.57,.61,q+uGk*.06); gB=gN(vGp*vec3(150.,14.,150.)); float su=gN(vGp*5.); diffuseColor.rgb*=(.6+.5*su)*(.88+.2*gB)*(1.-.35*smoothstep(.5,.57,q+uGk*.06)); diffuseColor.rgb=mix(diffuseColor.rgb,uGc*(.55+.8*gB),gA); }`,
  tela: `gA=gN(vGp*9.); gB=gN(vGp*vec3(190.,190.,190.)); diffuseColor.rgb*=(.62+.55*gA)*(.78+.42*gB); diffuseColor.rgb=mix(diffuseColor.rgb,uGc,smoothstep(.5,.9,1.-gA)*uGk);`,
  paja: `gA=gN(vGp*11.); gB=.5+.5*sin(length(vGp.xz)*620.+gN(vGp*40.)*5.); { float an=atan(vGp.z,vGp.x); gB=mix(gB,gN(vec3(an*46.,length(vGp.xz)*30.,1.)),.45); } diffuseColor.rgb*=(.6+.5*gA)*(.45+.75*gB); diffuseColor.rgb=mix(diffuseColor.rgb,uGc,smoothstep(.55,.95,1.-gA)*uGk);`,
};
const RUGO = { metal: 'roughnessFactor=clamp(roughnessFactor*(.75+.6*gB)+gA*.5,.08,1.);', pintura: 'roughnessFactor=clamp(roughnessFactor*(.8+.35*gB)+gA*.35,.1,1.);', tela: 'roughnessFactor=clamp(roughnessFactor*(.86+.2*gB),.1,1.);', paja: '' };
const METAL = { metal: 'metalnessFactor*=1.-gA*.8;', pintura: 'metalnessFactor*=1.-gA*.5;', tela: '', paja: '' };
const BULTO = { metal: .07, pintura: .1, tela: .22, paja: .3 };
/** @param debajo color de lo que asoma (óxido, madera, mugre) · k cuánto · filo: la geometría viene de hoja() y el borde va pulido */
export function gasta(m, tipo = 'metal', debajo = 0x4a2412, k = .7, filo = false) {
  const U = { uGc: { value: new THREE.Color(debajo) }, uGk: { value: k } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp; varying vec2 vGu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position; vGu=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + RUIDO)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR[tipo] + (filo ? ' { float e=smoothstep(.7,.8,vGu.x+(gN(vGp*90.)-.5)*.03); gA*=1.-e; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.9)*(.82+.25*gB),e); }' : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + RUGO[tipo]).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + METAL[tipo])
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal=normalize(normal+(vec3(gN(vGp*83.),gN(vGp*83.+7.3),gN(vGp*83.+13.7))-.5)*${BULTO[tipo].toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'gasta' + tipo + filo; return m;
}

// secciones de una hoja: [de un canto al otro, medio grosor, cuánto filo]
const SEC = { doble: [[0, 0, 1], [.17, .62, .72], [.35, 1, 0], [.42, .5, 0], [.58, .5, 0], [.65, 1, 0], [.83, .62, .72], [1, 0, 1]], rombo: [[0, 0, 1], [.5, 1, 0], [1, 0, 1]], uno: [[0, .8, 0], [.05, 1, 0], [.62, .8, 0], [.74, .62, .72], [1, 0, 1]], cuna: [[0, 1, 0], [1, 1, 0]] };
/** Hoja en el plano YZ con grosor en X. f(t) da [y,z de un canto, y,z del otro (el filo), medio grosor] */
export function hoja(f, n = 24, sec = 'uno', filoFin = false) {
  const Q = SEC[sec], P = [], U = [], V = (t, [u, h, e], s) => { const [y0, z0, y1, z1, g] = f(t); return [s * h * g, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u, filoFin ? Math.max(e, t) : e, t]; };
  const tri = (a, b, c) => { for (const q of [a, b, c]) { P.push(q[0], q[1], q[2]); U.push(q[3], q[4]); } }, quad = (a, b, c, d, s) => { if (s > 0) { tri(a, b, c); tri(a, c, d); } else { tri(a, c, b); tri(a, d, c); } };
  for (let i = 0; i < n; i++) for (let j = 0; j < Q.length - 1; j++) for (const s of [1, -1]) quad(V(i / n, Q[j], s), V((i + 1) / n, Q[j], s), V((i + 1) / n, Q[j + 1], s), V(i / n, Q[j + 1], s), s);
  for (const j of [0, Q.length - 1]) if (Q[j][1] > 0) for (let i = 0; i < n; i++) quad(V(i / n, Q[j], -1), V((i + 1) / n, Q[j], -1), V((i + 1) / n, Q[j], 1), V(i / n, Q[j], 1), j ? -1 : 1);
  for (const t of [0, 1]) for (let j = 0; j < Q.length - 1; j++) quad(V(t, Q[j], -1), V(t, Q[j], 1), V(t, Q[j + 1], 1), V(t, Q[j + 1], -1), t ? -1 : 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
// lo mismo siguiendo una curva: puntos [y, z] del centro, ancho y grosor según t; el filo queda a la izquierda del avance (lado = -1, a la derecha)
export function corva(pts, ancho, grosor, n = 30, lado = 1, sec = 'uno') {
  const c = new THREE.SplineCurve(pts.map(([y, z]) => new THREE.Vector2(y, z)));
  return hoja((t) => { const p = c.getPoint(t), d = c.getTangent(t), w = ancho(t) / 2 * lado; return [p.x + d.y * w, p.y - d.x * w, p.x - d.y * w, p.y + d.x * w, grosor(t)]; }, n, sec);
}
