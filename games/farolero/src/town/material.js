// Un solo material para todo el pueblo: las texturas van en dos «pilas» (color y normal+rugosidad) y cada vértice dice qué capa usa.
import * as THREE from 'three';
import { LAYER } from './field.js';

const NAMES = Object.keys(LAYER);
async function stack(dir, suf, size, srgb, tick) {
  const data = new Uint8Array(size * size * 4 * NAMES.length), c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true });
  await Promise.all(NAMES.map(async (n, i) => { let im; for (let k = 0; ; k++) try { im = new Image(); im.src = `${dir}/${n}_${suf}.webp`; await im.decode(); break; } catch (e) { if (k > 3) throw e; await new Promise((r) => setTimeout(r, 300 << k)); } x.setTransform(1, 0, 0, -1, 0, size); x.drawImage(im, 0, 0, size, size); data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4); tick?.(); }));
  const t = new THREE.DataArrayTexture(data, size, size, NAMES.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t;
}

// ---- Sombra lejana: un mapa grande y casi fijo que sigue donde acaba el de cerca
export const farU = { uFarT: { value: null }, uFarA: { value: new THREE.Vector4(0, 0, -9, -9) }, uFarB: { value: new THREE.Vector2(1, 0) } };
export function patchFar() {
  const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment'; if (C[k].includes('FAR_S')) return;
  C[k] = C[k].replace('float getShadow( sampler2D shadowMap,', `#ifdef FAR_S
    uniform sampler2D uFarT; uniform vec4 uFarA; uniform vec2 uFarB;
    float farShadow(vec3 c){ vec2 u=c.xy*uFarA.xy+uFarA.zw; if(min(u.x,u.y)<=0.||max(u.x,u.y)>=1.) return 1.; float z=c.z*uFarB.x+uFarB.y-.0011; vec2 S=vec2(textureSize(uFarT,0)), p=u*S-.5, f=fract(p), b=(floor(p)+.5)/S, d=1./S; vec4 q=step(vec4(z),vec4(texture2D(uFarT,b).r,texture2D(uFarT,b+vec2(d.x,0.)).r,texture2D(uFarT,b+vec2(0.,d.y)).r,texture2D(uFarT,b+d).r)); return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y); }
    #endif
    float getShadow( sampler2D shadowMap,`).replace('return mix( 1.0, shadow, shadowIntensity );', `#ifdef FAR_S
      if(!frustumTest) shadow=farShadow(shadowCoord.xyz); else { vec2 e=abs(shadowCoord.xy-.5); float w=smoothstep(.44,.5,max(e.x,e.y)); if(w>0.) shadow=mix(shadow,farShadow(shadowCoord.xyz),w); }
    #endif
    return mix( 1.0, shadow, shadowIntensity );`);
  if (!C[k].includes('farShadow(shadowCoord')) console.warn('sombra lejana: no encaja');
}
export function useFar(m) { if (m.defines?.FAR_S !== undefined) return m; m.defines = { ...m.defines, FAR_S: '' }; const k = m.customProgramCacheKey(), f = m.onBeforeCompile; m.onBeforeCompile = function (s, r) { Object.assign(s.uniforms, farU); f?.call(m, s, r); }; m.customProgramCacheKey = () => k + '|far'; return m; }

export async function townMaterial({ relieve = 0, size, aniso, lite, origin, night, lamps, dark, dark2, wet, go, time, tick }) {
  const dir = size > 512 ? 'town/tex' : 'town/tex512', [tc, tm] = await Promise.all([stack(dir, 'c', size, true, tick), stack(dir, 'm', size, false, tick)]); tc.anisotropy = aniso; tm.anisotropy = Math.max(1, aniso >> 1);
  const L = new THREE.TextureLoader(), mac = await L.loadAsync('town/ground.webp'); mac.colorSpace = THREE.SRGBColorSpace; mac.flipY = false; const gr = L.load('tex/grime.jpg'); gr.wrapS = gr.wrapT = THREE.RepeatWrapping; gr.anisotropy = 2;
  const U = { uTC: { value: tc }, uTM: { value: tm }, uMac: { value: mac }, uG: { value: gr }, uMo: { value: new THREE.Vector4(origin[0], origin[1], 1 / 2700, 1 / 3250) }, uN: night, uLamp: lamps, uDk: dark, uDk2: dark2, uWet: wet, uGo: go, uTw: time };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.shadowSide = THREE.DoubleSide; const is = (k) => `L==${LAYER[k]}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aU; attribute vec4 aC,aD; varying vec3 vU,vW; varying vec4 vT; flat varying vec4 vD;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=(normal*255.-128.)/127.;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU; vT=vec4(aC.rgb*aC.rgb*2.,aC.a); vD=aD; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uTC,uTM; uniform sampler2D uMac,uG; uniform vec4 uMo; uniform float uN,uLamp; uniform vec3 uDk,uDk2; uniform float uWet,uGo,uTw; float wt,pd; float hW(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } vec2 gota(vec2 p){ vec2 i=floor(p),f=fract(p)-.5; float h=hW(i),t=fract(uTw*1.25+h); f-=vec2(h-.5,fract(h*7.3)-.5)*.5; float d=length(f); return f/max(d,.01)*sin((d-t*.42)*60.)*smoothstep(.07,0.,abs(d-t*.42))*(1.-t); } varying vec3 vU,vW; varying vec4 vT; flat varying vec4 vD; int L; vec3 tM; float gr; vec2 pU;`)
      .replace('#include <map_fragment>', `L=int(vD.x+.5); gr=.5; vec3 tn=vT.rgb; pU=vU.xy; vec2 gx=dFdx(pU), gy=dFdy(pU); float hueco=1.;
      ${relieve ? `{ float hm=${is('cobble')}?.034:${is('stone')}?.02:${is('brick')}?.016:${is('pave')}?.012:0., dq=length(vViewPosition), kq=1.-smoothstep(9.,17.,dq);
        if(hm*kq>0.){ vec3 e0=dFdx(-vViewPosition), e1=dFdy(-vViewPosition), N=normalize(cross(e0,e1)), p1=cross(e1,N), p0=cross(N,e0), V=normalize(vViewPosition); float D=dot(e0,p1); if(abs(D)>1e-12){ vec3 gu=(p1*gx.x+p0*gy.x)/D, gv=(p1*gx.y+p0*gy.y)/D, dP=-(V-N*dot(N,V))/max(dot(N,V),.22)*hm*kq; vec2 st=vec2(dot(dP,gu),dot(dP,gv))/float(${relieve}), q=pU; float lq=.5*log2(max(min(dot(gx,gx),dot(gy,gy))*${size * size}.,1.))+.5, z=0., dz=1./float(${relieve}), a=0., b=0.;
          #define ALT(w) (1.-smoothstep(.05,.42,dot(textureLod(uTC,vec3(w,vD.x),lq).rgb,vec3(.4,.45,.15))))
          for(int i=0;i<${relieve};i++){ a=ALT(q)-z; if(a<=0.) break; b=a; q+=st; z+=dz; } float t=a<0.?a/(a-b):0.; q-=st*clamp(t,0.,1.); pU=q; hueco=1.-.5*kq*clamp(z,0.,1.)*ALT(q); } } }` : ''}
      vec3 A=texture(uTC,vec3(vU.xy,vD.x)).rgb; tM=texture(uTM,vec3(vU.xy,vD.x)).rgb; ${relieve ? 'if(hueco<.999){ A=textureGrad(uTC,vec3(pU,vD.x),gx,gy).rgb*hueco; tM=textureGrad(uTM,vec3(pU,vD.x),gx,gy).rgb; }' : ''}
      ${lite ? '' : `{ float cq=1.-smoothstep(2.,11.,length(vViewPosition)); if(cq>0.&&(${['asphalt', 'cobble', 'pave', 'slab', 'stone', 'brick', 'plaster'].map(is).join('||')})){ vec3 fi=texture(uTC,vec3(pU*5.3+.17,vD.x)).rgb, me=textureLod(uTC,vec3(pU*5.3+.17,vD.x),6.).rgb; A*=mix(vec3(1.),clamp(fi/max(me,.02),.55,1.6),cq*(${is('plaster')}?.3:.5)); } }`}
      if(${is('plaster')}){ float h=vW.x+vW.z; vec3 a=texture2D(uG,vec2(h,vW.y)*.085).rgb, b=texture2D(uG,vec2(h*.31,vW.y*.045)+.37).rgb; A*=mix(vec3(.91,.9,.88),vec3(1.09,1.085,1.07),a.r); A*=1.-smoothstep(.6,1.,b.g)*(.04+.11*smoothstep(.35,.9,a.r))*vec3(.8,.95,1.15); A*=1.-.24*a.b*smoothstep(.45,.75,b.r); A*=mix(vec3(.55,.48,.4),vec3(1.),smoothstep(0.,.85,vU.z+(b.r+a.g)*.5-.5)); }
      else if(${is('brick')}){ vec3 a=texture2D(uG,vec2(vW.x+vW.z,vW.y)*.11).rgb; A*=mix(.68,1.16,a.r); A=mix(A,vec3(.5,.47,.42),smoothstep(.82,1.,a.g)*.3); A*=mix(.6,1.,smoothstep(0.,.8,vU.z+a.g*.4-.3)); }
      else if(${is('asphalt')}||${is('cobble')}){ vec3 a=texture2D(uG,vW.xz*.041).rgb, b=texture2D(uG,vW.zx*.19+.5).rgb; gr=b.r; A*=mix(.72,1.3,a.r)*mix(.9,1.08,b.r); A*=1.-(${is('asphalt')}?.6:.2)*a.b; A*=1.-.4*smoothstep(.8,.95,b.r*(1.-a.r*.5)); A*=1.3; }
      else if(${is('pave')}||${is('slab')}||${is('stone')}||${is('flat')}){ vec3 a=texture2D(uG,vW.xz*.052).rgb; gr=a.r; if(vD.z>9.){ vec2 g=vU.xy*8., w=fwidth(g), t=clamp((abs(fract(g*.5)-.5)*2.-.5)/max(w,vec2(1e-3)),-.5,.5); float c=.5+2.*t.x*t.y; A*=vD.z<60.?mix(vec3(1.02,.4,.3),vec3(1.62,1.6,1.56),c):mix(vec3(.82,.84,.88),vec3(1.42,1.34,1.18),c); } A*=vec3(.95,.9,.82)*mix(vec3(.76,.74,.72),vec3(1.1,1.08,1.05),a.r)*(1.-.35*smoothstep(.8,1.,a.g)*(1.-a.r)); }
      else if(${is('shop')}){ float f=fract(sin(floor(vW.x*.2)*12.9+floor(vW.z*.2)*78.2)*43758.5); A=mix(A,vec3(dot(A,vec3(.33))),.35+.4*f)*mix(vec3(.62,.5,.4),vec3(.45,.55,.66),f); }
      else if(${is('roof')}||${is('sheet')}){ vec3 a=texture2D(uG,vW.xz*.06).rgb; A*=mix(.8,1.12,a.r); }
      else if(${is('soil')}||${is('grass')}){ vec3 g=texture2D(uMac,(vW.xz-uMo.xy)*uMo.zw).rgb, a=texture2D(uG,vW.xz*.033).rgb; float gn=vD.w>.5?1.:smoothstep(-.004,.03,g.g-g.r+.012*(a.r-.5));
        if(${is('grass')}&&vD.w>.5){ vec3 so=texture(uTC,vec3(vW.xz*.25,${LAYER.soil}.)).rgb*g*1.75; so*=vec3(.98,1.08,1.1); float k=smoothstep(.3,.56,a.r*.75+smoothstep(-.02,.03,g.g-g.r)*.6); A=mix(so,A*vec3(1.12,1.12,.85),k*.88); } else if(${is('grass')}) { A*=mix(.8,1.15,a.r); } else { vec3 f=texture(uTC,vec3(vU.xy*3.7+.31,vD.x)).rgb; A*=mix(vec3(1.),clamp(f*2.6,.45,1.7),.55); A*=g*2.05*vec3(.94,1.05,1.08); A=mix(A,A*vec3(.86,1.02,.8),gn*.5); A*=mix(.9,1.1,a.r); } }
      wt=0.; pd=0.; if(uWet>.01&&(${['asphalt', 'cobble', 'pave', 'slab', 'stone', 'flat', 'soil', 'grass'].map(is).join('||')})){ float up=smoothstep(.75,.95,abs(normalize(cross(dFdx(vW),dFdy(vW))).y)); wt=uWet*up; bool so=${is('soil')}||${is('grass')}; pd=so?0.:wt*smoothstep(.5,.62,texture2D(uG,vW.xz*.027+.4).r); if(so) wt*=.55; tn*=mix(1.,.56,wt)*mix(1.,.72,pd); }
      diffuseColor.rgb=A*tn*mix(.45,1.,vT.a);`)
      .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', `float roughnessFactor=abs(vD.y-128.)<.6?tM.b:vD.y/255.; if(${is('asphalt')}||${is('cobble')}) roughnessFactor*=mix(1.05,.8,gr); if(${is('slab')}) roughnessFactor*=mix(1.12,.72,smoothstep(.45,.95,gr)); if(${is('rooms')}||${is('shop')}) roughnessFactor=.07; roughnessFactor=mix(roughnessFactor,mix(.34,.05,pd),wt);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor='+'L=='+LAYER.pave+'?0.:vD.z/255.;')
      .replace('#include <normal_fragment_maps>', `{ vec3 e0=dFdx(-vViewPosition), e1=dFdy(-vViewPosition); vec2 s0=dFdx(vU.xy), s1=dFdy(vU.xy); vec3 N=normal, p1=cross(e1,N), p0=cross(N,e0), T=p1*s0.x+p0*s1.x, B=p1*s0.y+p0*s1.y; float dt=max(dot(T,T),dot(B,B)), sc=dt==0.?0.:inversesqrt(dt); vec2 n=tM.rg*2.-1.; ${lite ? '' : `if(${is('asphalt')}||${is('pave')}||${is('cobble')}) n*=1.25;`} n*=1.-pd*.93; ${lite ? '' : 'if(pd>.02&&uGo>.02) n+=gota(vW.xz*3.1)*pd*uGo*.35;'} normal=normalize(T*(n.x*sc)+B*(n.y*sc)+N*sqrt(max(.02,1.-dot(n,n)))); }`)
      .replace('#include <emissivemap_fragment>', `if(vD.w>239.) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.26)*uLamp*4.5*(distance(vW.xz,uDk.xy)<uDk.z||distance(vW.xz,uDk2.xy)<uDk2.z?.0:1.); else if(${is('rooms')}&&vD.w>1.) totalEmissiveRadiance+=texture(uTC,vec3(vU.xy,${LAYER.roomsl}.)).rgb*vec3(1.,.55,.26)*(.08+uN)*vD.w*.0085; else if(${is('shop')}) totalEmissiveRadiance+=A*vec3(1.,.85,.6)*(.12+.9*uN)*vD.w*.012;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif(${is('rooms')}||${is('shop')}){ vec3 rd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float sk=mix(.16,1.,smoothstep(.06,.42,rd.y+(gr-.5)*.05)); material.specularColor=vec3(.11)*sk; material.specularF90=sk; }`);
  };
  return { m: useFar(m), U };
}
