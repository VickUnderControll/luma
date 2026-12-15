// Ejecuta Gradle en android/ de forma compatible con Windows, macOS y Linux.
// Uso: node tools/gradle.mjs assembleDebug | bundleRelease
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'android');
const win = process.platform === 'win32';
// Ruta absoluta: algunas instalaciones de Windows no buscan ejecutables en la carpeta actual
const cmd = win ? `"${path.join(dir, 'gradlew.bat')}"` : path.join(dir, 'gradlew');
const r = spawnSync(cmd, process.argv.slice(2), { cwd: dir, stdio: 'inherit', shell: win });
process.exit(r.status ?? 1);
