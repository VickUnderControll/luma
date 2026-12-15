// Copia el APK y el AAB firmados (con anuncios REALES) a games/orbita/release/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const gradle = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8');
const ver = (gradle.match(/versionName\s+"([^"]+)"/) || [])[1] || '0';
const code = (gradle.match(/versionCode\s+(\d+)/) || [])[1] || '0';
const out = path.join(root, 'release');
fs.mkdirSync(out, { recursive: true });
const items = [
  ['android/app/build/outputs/apk/release/app-release.apk', `luma-orbita-${ver}-${code}.apk`],
  ['android/app/build/outputs/bundle/release/app-release.aab', `luma-orbita-${ver}-${code}.aab`],
];
for (const [src, dst] of items) {
  const s = path.join(root, src);
  if (fs.existsSync(s)) { fs.copyFileSync(s, path.join(out, dst)); console.log('->', path.join('release', dst)); }
}
console.log('Versión de TIENDA con anuncios REALES. No la instales para jugar tú ni pulses sus anuncios.');
