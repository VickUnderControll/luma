import { writeFileSync } from 'node:fs'; import { ACHS } from '../src/core/logros';
writeFileSync('steam/logros.csv', '\ufeffid;nombre;descripcion\n' + ACHS.map(a => [a.id, a.name, a.txt].map(x => `"${x.replace(/"/g, '""')}"`).join(';')).join('\n') + '\n'); console.log(ACHS.length, 'logros');
