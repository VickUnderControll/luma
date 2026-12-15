// Retoques a mano sobre public/town/town.json, después de build.py: calles cuyo trazado se mete dentro de una casa. Se puede repetir sin miedo.
import fs from 'fs';
const file = new URL('../../public/town/town.json', import.meta.url), J = JSON.parse(fs.readFileSync(file, 'utf8')), cm = (L, r) => L.flatMap(([x, z]) => [Math.round(x * 100), Math.round(z * 100), r]), near = (r, x, z) => Math.hypot(r[2] / 100 - x, r[3] / 100 - z) < 1; let n = 0;
for (const r of J.roads) if (J.names[r[1]] === 'Virgen de la Soledad' && near(r, 428.31, 822.28)) { // la boca de la calle pasa bajo un arco (landmarks: pasaje)
  const i = r.findIndex((v, k) => k > 1 && (k - 2) % 3 === 0 && Math.abs(v / 100 - 423.44) < .1 && Math.abs(r[k + 1] / 100 - 852.17) < .1); if (i > 0) { r.splice(2, i - 2, ...cm([[422.35, 821.2], [422.1, 827], [421.2, 833], [420.4, 838.5], [420.3, 844], [421.2, 848.5]], 170)); n++; } }
const len = J.roads.length; J.roads = J.roads.filter((r) => !(r[1] < 0 && (near(r, 1677.82, 729.1) || near(r, 1678.77, 741.94)))); n += len - J.roads.length; // caminos por dentro de una nave
if (n) fs.writeFileSync(file, JSON.stringify(J)); console.log(n + ' arreglos');
