// Empaqueta el juego: node tools/pack.mjs win32|linux|darwin  →  release/Aljarafe-<plataforma>-x64
import { packager } from '@electron/packager'; import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'; import path from 'node:path';
const platform = process.argv[2] ?? 'win32'; if (!existsSync('dist/index.html')) { console.error('Falta dist/: ejecuta antes npm run build'); process.exit(1); } const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
// steamworks.js es el único módulo que se usa en ejecución; todo lo demás ya va dentro de dist/
const so = { win32: 'win64', linux: 'linux64', darwin: 'osx' }[platform]; const ajeno = p => /^\/node_modules\/steamworks\.js\/dist\/(win64|linux64|osx)(\/|$)/.exec(p)?.[1];
const keep = p => !(ajeno(p) && ajeno(p) !== so) && ( p === '' || /^\/(dist|electron|package\.json)(\/|$)/.test(p) || p === '/node_modules' || /^\/node_modules\/steamworks\.js(\/|$)/.test(p) || p === '/steam' || p === '/steam/steam_appid.txt');
const out = await packager({ dir: '.', out: 'release', name: 'Aljarafe', executableName: 'Aljarafe', platform, arch: 'x64', overwrite: true, asar: { unpack: '**/*.{node,dll,so,dylib}' }, prune: false, ignore: p => !keep(p), appVersion: v, icon: platform === 'win32' ? 'electron/icon.ico' : undefined, win32metadata: { FileDescription: 'Aljarafe', ProductName: 'Aljarafe' } }); 
// Chromium trae unos 50 idiomas: bastan español e inglés
for (const o of out) { const l = path.join(o, 'locales'); if (existsSync(l)) for (const f of readdirSync(l)) if (!/^(es|es-419|en-US)\.pak$/.test(f)) rmSync(path.join(l, f)); }
console.log(out.join('\n'));
