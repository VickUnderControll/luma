// Versión ligera para móvil. En PC no se ejecuta nada de esto.
import * as THREE from 'three';
import { groundH } from './stage.js';

// pr/minPr: resolución de partida y suelo del ajuste automático · ev: cada cuántos fotogramas se rehacen las sombras
export const LITE = {
  alta: { lite: true, hierba: .3, leaves: .7, canopy: .6, shadow: 2048, pr: 2, minPr: 1, detail: .8, lamps: true, fx: .7, ev: 2, aniso: 4 },
  media: { lite: true, hierba: .15, leaves: .5, canopy: .5, shadow: 2048, pr: 1.75, minPr: .85, detail: .65, lamps: false, fx: .55, ev: 2, aniso: 4 },
  baja: { lite: true, leaves: .25, canopy: .3, shadow: 1024, pr: 1.1, minPr: .65, detail: .45, lamps: false, fx: .35, ev: 3, aniso: 1 },
};

// Antes de compilar ningún material: sombra de 4 muestras y el mismo tratamiento de color del PC, pero dentro de cada material
export function patchShaders(renderer) {
  const C = THREE.ShaderChunk, sub = (k, a, b) => { if (!C[k].includes(a)) console.warn('lite: no encaja', k); C[k] = C[k].replace(a, b); };
  sub('shadowmap_pars_fragment', 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', `
    vec2 sp=shadowCoord.xy*shadowMapSize-.5, sf=fract(sp), s0=(floor(sp)+.5)/shadowMapSize, sd=1./shadowMapSize;
    shadow=mix(mix(texture2DCompare(shadowMap,s0,shadowCoord.z),texture2DCompare(shadowMap,s0+vec2(sd.x,0.),shadowCoord.z),sf.x),mix(texture2DCompare(shadowMap,s0+vec2(0.,sd.y),shadowCoord.z),texture2DCompare(shadowMap,s0+sd,shadowCoord.z),sf.x),sf.y);`);
  sub('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', `
    vec3 CustomToneMapping( vec3 color ) { vec3 c=pow(ACESFilmicToneMapping(color),vec3(.4545)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12)*mix(vec3(.97,1.,1.04),vec3(1.03,1.,.955),l); c=clamp(c*1.1,0.,1.); c=mix(c,c*c*(3.-2.*c),.15)+vec3(.008,.011,.02)*(1.-l); return pow(clamp(c,0.,1.),vec3(2.2)); }`);
  renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.type = THREE.BasicShadowMap;
}

// Las nubes son una función fija que el cielo recorre: se calcula una vez en una textura en lugar de 12 ruidos por píxel
export function bakeSky(renderer, sky) {
  const m = sky.material, src = m.fragmentShader, cut = src.indexOf('void main()'), rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: m.uniforms, vertexShader: 'varying vec3 vD; void main(){ vD=vec3(uv,0.); gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: src.slice(0, cut) + 'void main(){ vec2 q=(vD.xy-.5)*18.; gl_FragColor=vec4(vec3(fb(q+fb(q*1.7))),1.); }' })), s = new THREE.Scene(); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); q.material.dispose(); q.geometry.dispose();
  m.uniforms.uC = { value: rt.texture }; m.fragmentShader = src.replace('uniform vec3 uSun;', 'uniform sampler2D uC; uniform vec3 uSun;').replace('return fb(q+fb(q*1.7));', 'return texture2D(uC,q/18.+.5).r;'); m.needsUpdate = true;
}

// Retoques sobre la escena ya montada
export function tune(scene, Q) {
  const noCast = ['rub', 'steel', 'glass', 'plast', 'col', 'blind', 'rim', 'step'], seen = new Set();
  scene.traverse((o) => {
    if (noCast.includes(o.name)) o.castShadow = false; const m = o.material; if (!m || seen.has(m)) return; seen.add(m);
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) m[k].anisotropy = k === 'map' ? Q.aniso * 2 : Q.aniso;
  });
  screenShaders(scene);
}
// Sin composer (móvil y calidad Baja en PC), cielo, nieblas y partículas tienen que convertir ellos mismos el color a pantalla
export function screenShaders(scene) {
  scene.traverse(({ material: m }) => { if (m?.isShaderMaterial && !m.fragmentShader.includes('tonemapping_fragment')) { const i = m.fragmentShader.lastIndexOf('}'); m.fragmentShader = m.fragmentShader.slice(0, i) + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'; m.needsUpdate = true; } });
}

// Halos en faroles y charcos de luz en el suelo, en lugar del resplandor y las cinco luces puntuales
export class Glow {
  constructor(scene, stage, boss, Q) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of [[0, 1], [.12, .55], [.35, .17], [.7, .035], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c), mat = (o) => ({ map, color: o, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.boss = boss; this.lamps = stage.lights.map((l) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(mat(0xffa850))); s.position.copy(l.position); s.scale.setScalar(2.1); scene.add(s); let d;
      if (!Q.lamps) { d = new THREE.PlaneGeometry(9, 9, 26, 26).rotateX(-Math.PI / 2).translate(l.position.x, 0, l.position.z); const p = d.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i)) + .035); d = new THREE.Mesh(d, new THREE.MeshBasicMaterial(mat(0xff9a48))); d.renderOrder = 1; scene.add(d); }
      return { l, s, d };
    });
    this.b = new THREE.Sprite(new THREE.SpriteMaterial(mat(0xffa04a))); this.b.position.set(0, 2.08, 0); this.b.scale.setScalar(2.6); this.setBoss(boss);
  }
  setBoss(b) { this.boss = b; this.b.position.set(0, b.arm.lt, 0); this.b.material.color.copy(b.lc); b.pole.add(this.b); }
  // las luces se mudan con el jugador: el charco se vuelve a posar en el suelo del sitio nuevo
  update() { for (const q of this.lamps) { const { l, s, d } = q, k = l.intensity / 9; if (q.x !== l.position.x || q.z !== l.position.z) { if (d && q.x !== undefined) { const p = d.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + l.position.x - q.x, z = p.getZ(i) + l.position.z - q.z; p.setXYZ(i, x, groundH(x, z) + .045, z); } p.needsUpdate = true; d.geometry.computeBoundingSphere(); } q.x = l.position.x; q.z = l.position.z; s.position.copy(l.position); } s.material.opacity = .62 * k; s.visible = k > .01; if (d) { d.material.opacity = .3 * k; d.visible = s.visible; } } this.b.material.opacity = Math.min(1, this.boss.light.intensity / 30); }
}
