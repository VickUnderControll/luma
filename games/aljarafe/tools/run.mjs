// Ejecuta un script TypeScript de herramientas: node tools/run.mjs tools/x.ts [args]
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const [, , entry, ...args] = process.argv;
mkdirSync('node_modules/.tmp', { recursive: true });
const out = path.resolve('node_modules/.tmp', path.basename(entry).replace(/\.ts$/, '.mjs'));
await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.webp': 'dataurl' }, logLevel: 'error' });
process.argv = [process.argv[0], out, ...args];
await import(pathToFileURL(out).href);
