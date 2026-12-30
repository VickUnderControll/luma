// Cofre hueco de verdad: tablas, forro, tapa curva con su grosor y algo dentro. Sirve para los subterráneos y para los arcones de la calle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from './stage.js';
import { rng } from './util.js';

const W = .94, D = .58, H = .42, T = .045, R = D / 2, CA = {}, cm = (k, f) => (CA[k] ||= f()), std = (c, m, r, o) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...o });
// la veta corre siempre a lo largo de la cara, medida en metros
const uv = (g) => { const h = g.index ? g.toNonIndexed() : g, p = h.attributes.position, n = h.attributes.normal, u = h.attributes.uv; for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); if (x > y && x > z) u.setXY(i, p.getY(i), p.getZ(i)); else if (y > z) u.setXY(i, p.getZ(i), p.getX(i)); else u.setXY(i, p.getY(i), p.getX(i)); } return h; };
const box = (w, h, d, x, y, z) => uv(new THREE.BoxGeometry(w, h, d).translate(x, y, z)), mesh = (L, m, sh = true) => { const o = new THREE.Mesh(mergeGeometries(L), m); o.castShadow = sh; o.receiveShadow = true; return o; };
// arco de medio punto con grosor, a lo largo de x; el eje queda en y=0, z=0
const arco = (r1, r0, w, x) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); if (r0) s.absarc(0, 0, r0, Math.PI, 0, true); return uv(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(x, 0, 0)); };
// la tapa pesa: arranca despacio, cae hacia atrás y rebota un poco en el tope
const giro = (k) => { if (k <= 0) return 0; if (k >= 1) return 1; const a = k / .72; return a < 1 ? a * a * (3 - 2 * a) * (.55 + .45 * a) : 1 - .07 * Math.sin((a - 1) / .389 * Math.PI) ** 2 * (1 - (a - 1)); };

export function cofre() {
  const wood = cm('w', () => pbr('wood', .9, .9, { color: 0xa67c54 })), iron = cm('i', () => std(0x2a2c2f, .85, .42)), brass = cm('b', () => std(0xb98a3c, 1, .3)), forro = cm('f', () => std(0x4a1518, 0, .95, { side: THREE.DoubleSide })), oro = cm('o', () => std(0xe0a93a, 1, .28, { emissive: 0x6a3a08, emissiveIntensity: .55 })), g = new THREE.Group(), tapa = new THREE.Group(), i = W - 2 * T, j = D - 2 * T, y0 = .03;
  g.add(mesh([box(W, H - y0, T, 0, (H + y0) / 2, R - T / 2), box(W, H - y0, T, 0, (H + y0) / 2, -R + T / 2), box(T, H - y0, j, -W / 2 + T / 2, (H + y0) / 2, 0), box(T, H - y0, j, W / 2 - T / 2, (H + y0) / 2, 0), box(W, T, D, 0, y0 + T / 2, 0)], wood));
  const e = .004, hh = H - T - y0; g.add(mesh([box(i - e, .01, j - e, 0, y0 + T + .006, 0), box(i, hh - .03, .006, 0, y0 + T + hh / 2 - .015, j / 2 - .004), box(i, hh - .03, .006, 0, y0 + T + hh / 2 - .015, -j / 2 + .004), box(.006, hh - .03, j, i / 2 - .004, y0 + T + hh / 2 - .015, 0), box(.006, hh - .03, j, -i / 2 + .004, y0 + T + hh / 2 - .015, 0)], forro, false));
  const fl = [], b = .012; for (const x of [-.31, .31]) fl.push(box(.06, H - .02, b, x, H / 2, R + b / 2), box(.06, H - .02, b, x, H / 2, -R - b / 2), box(.06, b, D + 2 * b, x, .022, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) fl.push(box(.07, .08, .07, x * (W / 2 - .025), .035, z * (R - .025))); for (const x of [-1, 1]) { fl.push(box(b, .035, D, x * (W / 2 + b / 2), H - .03, 0)); fl.push(uv(new THREE.TorusGeometry(.055, .009, 6, 16, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(x * (W / 2 + .018), .27, 0))); } fl.push(box(W, .035, b, 0, H - .03, R + b / 2)); g.add(mesh(fl, iron));
  // tapa: el eje de giro está en la arista de atrás
  const c = [mesh([arco(R, R - T, i, 0), arco(R, 0, T, -W / 2 + T / 2), arco(R, 0, T, W / 2 - T / 2)], wood), mesh([arco(R - T - .002, R - T - .008, i - .004, 0)], forro, false), mesh([arco(R + b, R - .002, .06, -.31), arco(R + b, R - .002, .06, .31), arco(R + .008, R - .02, .03, -W / 2 + .013), arco(R + .008, R - .02, .03, W / 2 - .013)], iron), mesh([box(.1, .13, .022, 0, -.005, R + .022), uv(new THREE.TorusGeometry(.026, .008, 6, 14).translate(0, -.045, R + .036))], brass)];
  for (const o of c) o.position.z = R; tapa.add(...c); tapa.position.set(0, H + .002, -R); g.add(tapa); g.add(mesh([box(.12, .1, .014, 0, H - .1, R + .012)], brass));
  // el montón de dentro: se lo lleva quien abre
  const q = rng(17), L = [uv(new THREE.SphereGeometry(1, 20, 8, 0, 6.283, 0, 1.57).scale(i * .44, .13, j * .43))]; for (let n = 0; n < 46; n++) { const a = q() * 6.283, r = Math.sqrt(q()) * .92, x = Math.cos(a) * r, z = Math.sin(a) * r; L.push(uv(new THREE.CylinderGeometry(.026, .026, .007, 12).rotateX((q() - .5) * 1.1 + z * .5).rotateZ((q() - .5) * 1.1 - x * .5).translate(x * i * .43, .13 * Math.sqrt(Math.max(0, 1 - r * r)) + .008, z * j * .42))); }
  const m = mesh(L, oro, false); m.position.y = y0 + T + .1; const saco = mesh([uv(new THREE.CylinderGeometry(.5, .5, 1, 4, 1).rotateY(Math.PI / 4).scale(i * 1.38, .1, j * 1.38).translate(0, y0 + T + .055, 0))], forro, false); g.add(m, saco);
  // `on(k)` abre a mano; con true o false se anima solo si ya se estaba viendo
  let k = 0, to = 0, last = 0; const pon = (v) => { k = v; tapa.rotation.x = -1.95 * giro(v); const s = 1 - THREE.MathUtils.smoothstep(v, .8, 1); m.visible = saco.visible = v > 0 && s > .02; m.scale.setScalar(Math.max(.02, s)); m.position.y = y0 + T + .1 * s; saco.scale.y = Math.max(.02, s); };
  g.on = (v) => { if (typeof v === 'number') { to = v; pon(v); } else { to = v ? 1 : 0; if (!last) pon(to); } };
  c[0].onBeforeRender = () => { const n = performance.now(), dt = Math.min(.05, (n - last) / 1000); last = n; if (k !== to) pon(to > k ? Math.min(to, k + dt / 1.25) : Math.max(to, k - dt / .6)); };
  pon(0); return g;
}
