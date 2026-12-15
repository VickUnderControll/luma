import { Field } from './field.js';
import { buildChunk } from './mesh.js';
import { dress } from './calles.js';
let J, F, o;
onmessage = async ({ data: m }) => {
  if (m.url) { o = m.o; J = await (await fetch(m.url)).json(); F = new Field(J); dress(J, F); postMessage({ ready: true }); return; }
  const t = performance.now(); let r; try { r = buildChunk(J, F, m.i, m.j, m.lod, o); } catch (e) { postMessage({ key: m.i + '_' + m.j, lod: m.lod, fail: String(e?.message || e) }); return; } r.key = m.i + '_' + m.j; r.lod = m.lod; r.ms = performance.now() - t; postMessage(r, [r.V.buffer, r.D.buffer, r.I.buffer]);
};
