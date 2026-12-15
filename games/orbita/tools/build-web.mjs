// Genera la versión web para cada portal y la comprime en un ZIP listo para subir.
// Uso: npm run web            (todos)
//      npm run web -- crazygames itch
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const all = ['crazygames', 'gamedistribution', 'poki', 'itch'];
const list = process.argv.slice(2).filter((p) => all.includes(p));
const portals = list.length ? list : all;

for (const p of portals) {
  console.log(`\n== ${p} ==`);
  execSync(`npx vite build --mode ${p}`, { cwd: root, stdio: 'inherit' });
  const dir = path.join(root, 'web-builds', p);
  const zip = path.join(root, 'web-builds', `luma-orbita-${p}.zip`);
  fs.rmSync(zip, { force: true });
  if (process.platform === 'win32') {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${dir}\\*' -DestinationPath '${zip}'"`, { stdio: 'inherit' });
  } else {
    execSync(`cd "${dir}" && zip -qr "${zip}" .`, { stdio: 'inherit', shell: '/bin/sh' });
  }
  console.log(`ZIP: web-builds/luma-orbita-${p}.zip`);
}
