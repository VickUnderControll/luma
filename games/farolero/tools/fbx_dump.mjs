// Vuelca un FBX a .json + .bin para tools/build_characters.py:  node tools/fbx_dump.mjs modelo.fbx salida
import fs from 'fs'; import * as THREE from 'three'; import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const [, , src, out] = process.argv, b = fs.readFileSync(src), o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), bufs = [], info = { meshes: [], bones: {} }; let off = 0;
const put = (a) => { const f = Float32Array.from(a); bufs.push(Buffer.from(f.buffer)); const r = [off, f.length]; off += f.byteLength; return r; };
o.updateMatrixWorld(true); const v = new THREE.Vector3(), nm = new THREE.Matrix3();
o.traverse((m) => {
  if (m.isBone) info.bones[m.name] ??= m.getWorldPosition(new THREE.Vector3()).toArray();
  if (!m.isMesh) return; const g = m.geometry, n = g.attributes.position.count, P = [], N = [], M = new Float32Array(n); nm.getNormalMatrix(m.matrixWorld); m.skeleton?.update();
  for (let i = 0; i < n; i++) { m.isSkinnedMesh ? m.getVertexPosition(i, v) : v.fromBufferAttribute(g.attributes.position, i); v.applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); }
  for (const q of g.groups) M.fill(q.materialIndex, q.start, q.start + q.count);
  info.meshes.push({ name: m.name, n, mats: [].concat(m.material).map((x) => x.name), pos: put(P), nor: put(N), uv: put(g.attributes.uv.array), mat: put(M), ...(m.isSkinnedMesh ? { bones: m.skeleton.bones.map((x) => x.name), si: put(g.attributes.skinIndex.array), sw: put(g.attributes.skinWeight.array) } : {}) });
});
fs.writeFileSync(out + '.json', JSON.stringify(info)); fs.writeFileSync(out + '.bin', Buffer.concat(bufs));
