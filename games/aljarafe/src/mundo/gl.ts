// Base común de los materiales: uniformes compartidos, luz, sombras en cascada y ruido.
import * as THREE from 'three';
import { A8, B8, C8, H, LADO, N } from './mapa';
export const CASC = 3, RADIOS = [15, 60, 240];
const tex0 = () => ({ value: null as any });
export const U = {
  uT: { value: 0 }, /** fotograma, para que el ruido cambie y el antialias temporal lo promedie */ uFr: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uSolC: { value: new THREE.Color() }, uCieA: { value: new THREE.Color() }, uHorA: { value: new THREE.Color() }, uSueA: { value: new THREE.Color() },
  uNoche: { value: 0 }, uMoj: { value: 0 }, uVien: { value: new THREE.Vector4(1, 0, .4, 0) }, uEst: { value: new THREE.Vector4(1, 1, 0, 0) }, uNub: { value: .4 }, uDesv: { value: new THREE.Vector2() },
  uSM: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uS0: tex0(), uS1: tex0(), uS2: tex0(), uSombra: { value: 1 },
  tH: tex0(), tA: tex0(), tB: tex0(), tC: tex0(), tN3: tex0(), tOla: tex0(), tCielo: tex0(), uNie: { value: new THREE.Vector4(.00028, 40, 1, 0) }, uYo: { value: new THREE.Vector4() }, /** aves en el suelo cerca del cazador: la hierba se abre entre ellas y quien mira */ uPos: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uPoN: { value: 0 }, /** de cada ave al ojo: dirección, distancia y pendiente de la vista */ uPoD: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
};
export type Uni = Record<string, { value: any }>;
export const RUIDO = `uniform float uFr;vec4 azar(vec2 c,uint s){uvec4 v=uvec4(uint(int(c.x)+65536),uint(int(c.y)+65536),s,s*7u+3u);v=v*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return vec4(v>>8u)/16777216.;}float h11(float n){return fract(sin(n)*43758.5453);}float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+7.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float ign(vec2 p){p+=5.588238*uFr;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
/** Altura del terreno en el shader, idéntica a la de la CPU */
export const ALTURA = `uniform highp sampler2D tH;float alt(vec2 p){vec2 q=clamp((p+${LADO / 2}.)/${LADO / N}.-.5,0.,${N - 1.001});ivec2 i=ivec2(q);vec2 f=q-vec2(i);float a=texelFetch(tH,i,0).r,b=texelFetch(tH,i+ivec2(1,0),0).r,c=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec3 altN(vec2 p){const float e=2.;return normalize(vec3(alt(p-vec2(e,0.))-alt(p+vec2(e,0.)),2.*e,alt(p-vec2(0.,e))-alt(p+vec2(0.,e))));}`;
export const NUBE = `uniform highp sampler3D tN3;uniform float uNub;uniform vec2 uDesv;
float nubD(vec3 p,bool fino){float h=(p.y-1300.)/1500.;if(h<0.||h>1.)return 0.;vec3 q=p+vec3(uDesv.x,0.,uDesv.y);vec2 n=texture(tN3,vec3(q.x,p.y*1.6,q.z)*.000135).rg;float per=smoothstep(0.,.12,h)*smoothstep(1.,.35,h);float d=n.r*.75+n.g*.25;d=clamp((d-(1.-uNub*per*1.04))/max(.05,uNub),0.,1.);if(fino&&d>0.){vec2 m=texture(tN3,q*.0009).rg;d=clamp(d-(1.-m.g)*.34*(1.-d),0.,1.);}return d;}
float nubSombra(vec3 p,vec3 s){if(s.y<.04)return 1.;vec3 q=p+s*((1750.-p.y)/s.y);return mix(1.,.24,smoothstep(.02,.32,nubD(q,false)));}`;
export const LUZ = `uniform float uT,uNoche,uMoj,uSombra;uniform vec3 uEye,uSol,uSolC,uCieA,uHorA,uSueA;uniform vec4 uVien,uEst;uniform highp sampler2DShadow uS0,uS1,uS2;uniform mat4 uSM[3];
float pcf(highp sampler2DShadow s,vec3 q,float r,float a){float o=0.;float c=cos(a),n=sin(a);mat2 m=mat2(c,n,-n,c);const vec2 K[6]=vec2[6](vec2(-.33,-.18),vec2(.35,.12),vec2(-.08,.66),vec2(.21,-.72),vec2(.86,.33),vec2(-.85,.41));for(int i=0;i<6;i++)o+=texture(s,vec3(q.xy+m*K[i]*r,q.z));return o/6.;}
float sombra(vec3 p,vec3 n,vec2 fc){if(uSombra<.5)return 1.;float d=length(p-uEye);float a=ign(fc)*6.283;vec3 q;float s=1.;
 if(d<${RADIOS[0]}.*.86){q=(uSM[0]*vec4(p+n*.02,1.)).xyz;s=pcf(uS0,q,.0011,a);}else if(d<${RADIOS[1]}.*.88){q=(uSM[1]*vec4(p+n*.07,1.)).xyz;s=pcf(uS1,q,.0009,a);}else if(d<${RADIOS[2]}.*.94){q=(uSM[2]*vec4(p+n*.35,1.)).xyz;s=mix(pcf(uS2,q,.0009,a),1.,smoothstep(${RADIOS[2]}.*.78,${RADIOS[2]}.*.94,d));}return s;}
float sombra1(vec3 p,vec2 fc){if(uSombra<.5)return 1.;float d=length(p-uEye);float a=ign(fc)*6.283;vec2 j=vec2(cos(a),sin(a));if(d<${RADIOS[0]}.*.86)return texture(uS0,(uSM[0]*vec4(p,1.)).xyz+vec3(j*.0009,0.));if(d<${RADIOS[1]}.*.88)return texture(uS1,(uSM[1]*vec4(p,1.)).xyz+vec3(j*.0007,0.));if(d<${RADIOS[2]}.*.94)return texture(uS2,(uSM[2]*vec4(p,1.)).xyz+vec3(j*.0007,0.));return 1.;}
vec3 amb(vec3 n){float u=n.y;vec3 c=mix(uHorA,uCieA,smoothstep(-.1,1.,u));c=mix(c,uSueA,.92*smoothstep(1.05,-1.1,u));vec2 s=normalize(uSol.xz+1e-4);return c*(1.+.22*dot(n.xz,s));}
float ggx(vec3 n,vec3 v,vec3 l,float r,float f0){vec3 h=normalize(v+l);float a=r*r,a2=a*a;float nh=max(dot(n,h),0.),nv=max(dot(n,v),.02),nl=max(dot(n,l),0.);float d=nh*nh*(a2-1.)+1.;float D=a2/(3.1416*d*d);float k=(r+1.)*(r+1.)/8.;float G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);float F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);return min(D*G*F,40.);}
/** superficie opaca: difusa + especular + ambiente */
vec3 luz(vec3 al,vec3 n,vec3 v,float ru,float ao,float sh,float f0){float nl=max(dot(n,uSol),0.);vec3 o=al*(uSolC*nl*sh+amb(n)*ao);o+=uSolC*nl*sh*ggx(n,v,uSol,max(ru,.09),f0);float fr=f0+(1.-f0)*pow(max(1.-max(dot(n,v),0.),0.),5.)*(1.-ru);vec3 r=reflect(-v,n);o+=mix(uHorA,uCieA,smoothstep(0.,.7,r.y))*fr*ao*(1.-ru*.75)*step(-.3,r.y);return o;}
/** hoja o brizna: luz envolvente y luz que la atraviesa */
vec3 luzHoja(vec3 al,vec3 n,vec3 v,float ao,float sh,float tr){float nl=dot(n,uSol);float w=clamp((nl+.45)/1.45,0.,1.);float bk=pow(clamp(dot(-v,uSol)*.5+.5,0.,1.),5.);vec3 t=al*vec3(1.25,1.3,.55)*tr*(bk*1.7+.22*clamp(-nl,0.,1.));return al*(uSolC*w*sh*mix(.55,1.,ao)+amb(n)*(ao*.85+.25))+t*uSolC*sh*ao;}
vec2 viento(vec3 p,float f){float g=vn(p.xz*.045-uVien.xy*uT*.55);float r=sin(uT*(1.6+f)+dot(p.xz,vec2(.31,.23))*3.)*.5+sin(uT*(3.1+f)+dot(p.xz,vec2(-.4,.7))*4.)*.25;return uVien.xy*uVien.z*(g*g*1.5+.12+r*.22)+vec2(-uVien.y,uVien.x)*r*.12*uVien.z;}`;
export const COM = RUIDO + LUZ;
export function mat(vs: string, fs: string, o: { u?: Uni; def?: Record<string, any>; side?: THREE.Side; mas?: THREE.ShaderMaterialParameters } = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...(o.u ?? {}) } as any, ...(o.def ? { defines: o.def } : {}), side: o.side ?? THREE.FrontSide, ...(o.mas ?? {}) });
}
export function datos() {
  const h = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); h.needsUpdate = true; U.tH.value = h;
  for (const [k, d] of [['tA', A8], ['tB', B8], ['tC', C8]] as const) { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U[k].value = t; }
}
const imgs = new Map<string, Promise<HTMLImageElement>>();
export const imagen = (n: string) => { let p = imgs.get(n); if (!p) { p = new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('No se pudo cargar ' + n)); i.src = `./t/${n}.webp`; }); imgs.set(n, p); } return p; };
export async function textura(n: string, srgb = false, rep = true, aniso = 8): Promise<THREE.Texture> { const t = new THREE.Texture(await imagen(n)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; }
export async function capas(ns: string[], s: number, srgb: boolean, aniso = 8): Promise<THREE.DataArrayTexture> {
  const d = new Uint8Array(s * s * 4 * ns.length), c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true })!; const im = await Promise.all(ns.map(imagen));
  im.forEach((i, k) => { x.clearRect(0, 0, s, s); x.drawImage(i, 0, 0, s, s); d.set(x.getImageData(0, 0, s, s).data, k * s * s * 4); }); const t = new THREE.DataArrayTexture(d, s, s, ns.length); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** Rizo del agua: pendientes de una suma de olas que encaja consigo misma */
export function olas(s = 256) {
  let a = 77; const r = () => { a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((a ^ (a >>> 13)) >>> 0) / 4294967296; }; const W: number[][] = []; for (let i = 0; i < 46; i++) { const k = 1 + Math.floor(r() ** 1.7 * 26), an = (r() + r() - 1) * 1.25; const kx = Math.round(Math.cos(an) * k) || 1, kz = Math.round(Math.sin(an) * k); W.push([kx, kz, r() * 6.283, Math.pow(Math.hypot(kx, kz), -.42)]); }
  const g = new Float32Array(s * s * 2); let m = 0; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { let u = 0, v = 0; for (const [kx, kz, f, am] of W) { const c = Math.cos((kx * x + kz * y) / s * 6.2832 + f), l = Math.hypot(kx, kz); u += c * am * kx / l; v += c * am * kz / l; } const o = (x + y * s) * 2; g[o] = u; g[o + 1] = v; m = Math.max(m, Math.abs(u), Math.abs(v)); }
  const d = new Uint8Array(s * s * 4); for (let i = 0; i < s * s; i++) { d[i * 4] = (g[i * 2] / m * .5 + .5) * 255; d[i * 4 + 1] = (g[i * 2 + 1] / m * .5 + .5) * 255; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.tOla.value = t;
}
/** Ruido 3D repetible para las nubes: R = Perlin-Worley, G = Worley fino */
export function ruido3(s = 48) {
  const h = (x: number, y: number, z: number, k: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(k, 974711); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const m = (a: number, f: number) => ((a % f) + f) % f; const wor = (x: number, y: number, z: number, f: number, k: number) => { x *= f; y *= f; z *= f; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let b = 9; for (let c = -1; c < 2; c++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = m(X + i, f), q = m(Y + j, f), r = m(Z + c, f); const dx = X + i + h(a, q, r, k) - x, dy = Y + j + h(a, q, r, k + 1) - y, dz = Z + c + h(a, q, r, k + 2) - z; b = Math.min(b, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(b)); };
  const val = (x: number, y: number, z: number, f: number) => { x *= f; y *= f; z *= f; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s3 = (t: number) => t * t * (3 - 2 * t), u = s3(x - X), v = s3(y - Y), w = s3(z - Z); let o = 0; for (let i = 0; i < 8; i++) o += h(m(X + (i & 1), f), m(Y + ((i >> 1) & 1), f), m(Z + (i >> 2), f), 9) * ((i & 1) ? u : 1 - u) * ((i >> 1) & 1 ? v : 1 - v) * (i >> 2 ? w : 1 - w); return o; };
  const d = new Uint8Array(s * s * s * 2); let o = 0; for (let z = 0; z < s; z++) for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = x / s, b = y / s, c = z / s; const p = val(a, b, c, 4) * .55 + val(a, b, c, 8) * .3 + val(a, b, c, 16) * .15, w = wor(a, b, c, 4, 1) * .65 + wor(a, b, c, 8, 5) * .35; d[o++] = Math.max(0, Math.min(255, (p * .5 + w * .62) * 255)); d[o++] = Math.max(0, Math.min(255, (wor(a, b, c, 7, 11) * .6 + wor(a, b, c, 14, 17) * .4) * 285)); }
  const t = new THREE.Data3DTexture(d, s, s, s); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.tN3.value = t;
}
/** Modelos comprimidos. En la compilación web van en base64 dentro de un .json, porque hay alojamientos que no sirven .bin a todo el mundo */
export async function modelo(url: string): Promise<ArrayBuffer> {
  const web = import.meta.env.MODE === 'web', r = await fetch(web ? url.replace('.bin', '.json') : url); if (!r.ok) throw new Error('No se pudo cargar ' + url); let c: Blob;
  if (web) { const t = atob((await r.json())[0]), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); c = new Blob([u]); } else c = await r.blob();
  return new Response(c.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
