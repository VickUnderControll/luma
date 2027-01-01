// Compilación para alojar en una web: node tools/web.mjs  ->  dist-pagina/
import { execFileSync } from 'node:child_process'; import { readFileSync, rmSync, writeFileSync } from 'node:fs';
execFileSync('npx', ['vite', 'build', '--mode', 'web', '--outDir', 'dist-pagina', '--emptyOutDir'], { stdio: 'inherit' });
for (const n of ['fauna', 'manos', 'arboles', 'cosas']) { writeFileSync(`dist-pagina/m/${n}.json`, JSON.stringify([readFileSync(`dist-pagina/m/${n}.bin`).toString('base64')])); rmSync(`dist-pagina/m/${n}.bin`); }
