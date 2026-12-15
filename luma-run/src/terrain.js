// Relieve de fondo realista: anillo de terreno alrededor de la cámara con ruido fractal
// (crestas de montaña, mesetas escalonadas, dunas o copas de árboles), color por altura y pendiente.
import * as THREE from 'three';

// Ruido de gradiente 2D (tipo Perlin) con semilla
export function makeNoise(seed = 1) {
  const P = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (h, x, y) => { const g = G[h & 7]; return g[0] * x + g[1] * y; };
  const n2 = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const u = fade(xf), v = fade(yf);
    const a = dot(P[P[xi] + yi], xf, yf), b = dot(P[P[xi + 1] + yi], xf - 1, yf);
    const c = dot(P[P[xi] + yi + 1], xf, yf - 1), d = dot(P[P[xi + 1] + yi + 1], xf - 1, yf - 1);
    return (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v) * 0.7071 + 0.5; // ~0..1
  };
  const fbm = (x, y, oct = 5) => { let f = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { f += a * n2(x * fr + i * 17.3, y * fr - i * 9.1); n += a; a *= 0.5; fr *= 2.03; } return f / n; };
  const ridged = (x, y, oct = 5) => { let f = 0, a = 0.5, fr = 1, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(n2(x * fr + i * 31.7, y * fr + i * 7.7) * 2 - 1); v *= v * w; w = Math.min(1, v * 1.6); f += a * v; n += a; a *= 0.5; fr *= 2.1; } return f / n; };
  return { n2, fbm, ridged };
}

const _c = new THREE.Color();
// opts: rIn, rOut, segA, segR, y0, height(x, z, t) -> altura, color(h, ny, x, z, t) -> THREE.Color
export function terrainRing({ rIn, rOut, segA = 320, segR = 40, y0 = 0, height, color }) {
  const nV = (segA + 1) * (segR + 1);
  const pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), T = new Float32Array(nV);
  let k = 0;
  for (let j = 0; j <= segR; j++) {
    // más resolución cerca (anillos espaciados de forma no lineal)
    const t = Math.pow(j / segR, 1.35), r = rIn + (rOut - rIn) * t;
    for (let i = 0; i <= segA; i++) {
      const a = (i / segA) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos[k * 3] = x; pos[k * 3 + 1] = y0 + height(x, z, t); pos[k * 3 + 2] = z; T[k] = t; k++;
    }
  }
  const idx = [];
  for (let j = 0; j < segR; j++) for (let i = 0; i < segA; i++) {
    const a = j * (segA + 1) + i, b = a + 1, c = a + segA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // costura del anillo: misma normal en el primer y último vértice de cada fila
  const nr = g.attributes.normal;
  for (let j = 0; j <= segR; j++) {
    const a = j * (segA + 1), b = a + segA;
    for (let q = 0; q < 3; q++) { const m = (nr.array[a * 3 + q] + nr.array[b * 3 + q]) / 2; nr.array[a * 3 + q] = nr.array[b * 3 + q] = m; }
  }
  for (let v = 0; v < nV; v++) {
    const c = color(pos[v * 3 + 1] - y0, nr.array[v * 3 + 1], pos[v * 3], pos[v * 3 + 2], T[v], _c);
    col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
