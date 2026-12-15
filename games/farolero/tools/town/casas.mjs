// Pasa las notas tomadas paseando (fachadas.txt) a src/town/casas.js. Si una casa sale dos veces, vale la última. Uso: node tools/town/casas.mjs
import fs from 'node:fs';
const at = (p) => new URL(p, import.meta.url), M = new Map();
for (const l of fs.readFileSync(at('./fachadas.txt'), 'utf8').split('\n')) { const t = l.trim().split(/\s+/), x = +t[0], z = +t[1]; if (t.length < 8 || !Number.isFinite(x) || !Number.isFinite(z)) continue; M.set(t[0] + ',' + t[1], `${x},${z},` + t.slice(2, 8).join('') + (t[8] || '').replace(/[^qkTSAPYFW2R]/g, '')); }
const L = [...M.values()], rows = []; for (let i = 0; i < L.length; i += 8) rows.push('  ' + L.slice(i, i + 8).join(' '));
fs.writeFileSync(at('../../src/town/casas.js'), `// Generado por tools/town/casas.mjs: una entrada por casa anotada a pie de calle. x,z y luego pared, recercado, zócalo, puerta (+ portón), planta alta, reja y extras.\nexport default \`\n${rows.join('\n')}\n\`;\n`); console.log(L.length, 'casas');
