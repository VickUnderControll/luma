// Escenas preparadas para las imágenes de la tienda (las usa tools/steam-art.mjs)
window.pon=(era,h,x,z,yaw,w,est)=>{ const g=juego.g; if(g.s.era!==era){ g.s.era=era; g.s.intro=era; g.refresh(); C.empieza(g); } juego.modal=null; juego.tab=null; juego.bump(); C.lleva(x,z,yaw); hora(h); arma(w); if(est!=null){ const L=g.s.clock/(g.season+4*(g.year-1)); g.s.clock+=((Math.floor(est)-Math.floor(g.season)+4)%4)*L; C.m.est=g.season; } C.j.pul.clear(); avanza(.5); };
window.en=(esp,d,lado,rumbo,gesto,alza=.5)=>{ const b=trae(esp,d,lado,rumbo); quieto(b); b.gesto=gesto||'pie'; const y=C.j.yaw; mira(b.x,b.y+alza,b.z); return b; };
document.head.insertAdjacentHTML('beforeend','<style>.toasts,.avisos,.toast{display:none!important}</style>');
// un macho a d metros y otros dos detrás, sin nadie más de su especie alrededor
window.cerca=(esp,d,lado,rumbo,gesto)=>{ const f=C.f, j=C.j; f.bichos=f.bichos.filter(o=>o.esp!==esp||Math.hypot(o.x-j.x,o.z-j.z)>160); const en=(a,q,r,g,macho)=>{ const x=j.x-Math.sin(j.yaw+a)*q, z=j.z-Math.cos(j.yaw+a)*q, b=f.crea(esp,x,z,9000+(q|0),{macho}); b.y=alt(x,z); b.rumbo=r; quieto(b); b.gesto=g; b.t=1; b.tinte=0; return b; }; const o=[en(lado+.13,d*1.9+3,rumbo+.9,'come',false),en(lado-.09,d*2.3+5,rumbo-2,'pie',false)]; const b=en(lado,d,rumbo,gesto,true); b.amigos=o; return b; };
window.foto=(b,alza,mx=0,my=0)=>{ mira(b.x,b.y+alza,b.z); C.j.yaw+=mx; C.j.pitch+=my; const Q=[b,...b.amigos].map(o=>[o,o.x,o.z,o.rumbo,o.gesto]); const paso=C.f.paso; C.f.paso=()=>{}; avanza(1.6,()=>{ for(const [o,x,z,r,g] of Q){ quieto(o); o.x=x; o.z=z; o.rumbo=r; o.gesto=g; } }); C.f.paso=paso; };
// disparo de verdad para las capturas del seguimiento y del parte: tira(bicho, órgano) y a correr el tiempo
window.anda=(s,f)=>mio(()=>{ for(let t=0;t<s;t+=1/30){ f&&f(t); const r=C.ritmo(1/30); juego.g.step(1/30); C.paso(r/30,true); C.sinc(); } });
window.tira=async(b,org='corazon')=>{ const F=(await import(performance.getEntriesByType('resource').map(r=>r.name).find(x=>x.includes('/src/mundo/formas.ts'))??'/src/mundo/formas.ts')).FORMAS[b.mod], o=F.e[org]; C.accion('mira',true); const g=C.g.tacto; C.g.tacto=()=>({...g.call(C.g),pulso:0}); const ap=()=>{ quieto(b); C.tens=1; C.temb=0; const s=Math.sin(b.rumbo),c=Math.cos(b.rumbo),e=b.esc; mira(b.x+(o[0]*c+o[2]*s)*e, b.y+o[1]*e, b.z+(-o[0]*s+o[2]*c)*e); }; anda(.7,ap); C.tens=1; C.dispara(); C.g.tacto=g; };

0
