// Mapa esquemático de la comarca: teselas de Voronoi sobre la posición real de cada pueblo, con lindes irregulares compartidas.
import { Delaunay } from 'd3-delaunay';
import { TOWNS } from '../core/data';
const K = 1500, LAT0 = 37.3, LON0 = -6.17, C = Math.cos(37.35 * Math.PI / 180);
export const proj = (lat: number, lon: number): [number, number] => [(lon - LON0) * C * K, -(lat - LAT0) * K * 1.02];
const geo = TOWNS.map(t => proj(t.lat, t.lon)); const med = (k: 0 | 1) => geo.map(p => p[k]).sort((a, b) => a - b)[geo.length >> 1]; const mx = med(0), my = med(1);
// Compresión radial: acerca los términos lejanos (Isla Mayor, Aznalcóllar) para que la comarca quepa en el panel
const raw = geo.map(([x, y]) => { const r = Math.hypot(x - mx, y - my) || 1, q = 95 * Math.log(1 + r / 95) * 1.35; return [mx + (x - mx) / r * q, my + (y - my) / r * q] as [number, number]; }); const pts = raw.map(p => [...p] as [number, number]);
// Relajación suave: separa los pueblos que casi se tocan sin perder el orden geográfico
for (let k = 0; k < 160; k++) for (let i = 0; i < pts.length; i++) { for (let j = 0; j < i; j++) { const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1], d = Math.hypot(dx, dy) || 1, m = 56; if (d < m) { const f = (m - d) / d * .25; pts[i][0] += dx * f; pts[i][1] += dy * f; pts[j][0] -= dx * f; pts[j][1] -= dy * f; } } pts[i][0] += (raw[i][0] - pts[i][0]) * .02; pts[i][1] += (raw[i][1] - pts[i][1]) * .02; }
const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const x0 = Math.min(...xs) - 95, x1 = Math.max(...xs) + 95, y0 = Math.min(...ys) - 95, y1 = Math.max(...ys) + 95;
const ghosts: [number, number][] = []; for (let x = x0; x <= x1; x += 30) for (let y = y0; y <= y1; y += 30) { const q: [number, number] = [x + Math.sin(y * 7.1 + x) * 9, y + Math.cos(x * 5.3 + y) * 9]; const d = Math.min(...pts.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (d > 56) ghosts.push(q); }
const all = pts.concat(ghosts); const del = Delaunay.from(all); const vor = del.voronoi([x0 - 40, y0 - 40, x1 + 40, y1 + 40]);
const h = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) - .5; };
function edge(a: number[], b: number[], d: number): number[][] { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d === 0 || L < 7) return [b]; const sw = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]); const p = sw ? b : a, q = sw ? a : b; const k = h(Math.round((p[0] + q[0]) * 10), Math.round((p[1] + q[1]) * 10)) * L * .3; const m = [(p[0] + q[0]) / 2 - (q[1] - p[1]) / L * k, (p[1] + q[1]) / 2 + (q[0] - p[0]) / L * k]; return [...edge(a, m, d - 1), ...edge(m, b, d - 1)]; }
const rd = (v: number) => Math.round(v * 10) / 10;
export const cells = TOWNS.map((t, i) => { const poly = vor.cellPolygon(i) as [number, number][]; const out: number[][] = []; for (let k = 0; k < poly.length - 1; k++) out.push(...edge(poly[k].map(rd), poly[k + 1].map(rd), 3)); return { id: t.id, x: pts[i][0], y: pts[i][1], d: 'M' + out.map(p => rd(p[0]) + ' ' + rd(p[1])).join('L') + 'Z' }; });
export const neighbours: Record<string, string[]> = Object.fromEntries(TOWNS.map((t, i) => [t.id, [...vor.neighbors(i)].filter(j => j < TOWNS.length).map(j => TOWNS[j].id)]));
export const view = [Math.min(...xs) - 60, Math.min(...ys) - 58, Math.max(...xs) - Math.min(...xs) + 120, Math.max(...ys) - Math.min(...ys) + 116];
/** Rótulo corto de cada pueblo, partido en dos líneas si es largo */
const corto = (id: string, n: string) => id === 'guzman' ? ['C. de', 'Guzmán'] : id === 'castilleja' ? ['C. de la', 'Cuesta'] : /^Castilleja/.test(n) ? ['C. del', 'Campo'] : ((n = n.replace(/ (del|de la|de) .*/, '')), n.length > 11 && n.includes(' ') ? [n.slice(0, n.lastIndexOf(' ')), n.slice(n.lastIndexOf(' ') + 1)] : [n]);
/** Separa en vertical los rótulos que se pisan */
export const labels = (() => { const L = TOWNS.map((t, i) => { const l = corto(t.id, t.name); return { id: t.id, l, x: pts[i][0], y: pts[i][1], y0: pts[i][1], w: Math.max(...l.map(q => q.length)) * 6.6 + 4, h: l.length * 12 + 3 }; }); for (let k = 0; k < 80; k++) for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i], b = L[j]; const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y); if (ox > 0 && oy > 0) { const d = Math.min(oy, 2) / 2 * (a.y >= b.y ? 1 : -1); a.y = Math.max(a.y0 - 15, Math.min(a.y0 + 15, a.y + d)); b.y = Math.max(b.y0 - 15, Math.min(b.y0 + 15, b.y - d)); } } return Object.fromEntries(L.map(q => [q.id, q])); })();
