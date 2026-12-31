// utilidades para guiones de tools/jugar.mjs
window.C = juego.c; juego.g.s.intro = juego.g.s.era; juego.g.s.km = 1; juego.g.s.tips = ['andar', 'cerca', 'agacha', 'viento', 'lupa', 'huella', 'tiro', 'cobra', 'cuaderno', 'saber', 'arma'];
window.avanza = (s, f) => { for (let i = 0; i < s * 20; i++) { f && f(i); juego.g.step(.05); C.paso(.05, true); } };
window.hora = h => { juego.g.esperar(h); C.clima(true); Object.assign(C.m.obj, { nubes: .4, niebla: .08, lluvia: 0, viento: .3 }); Object.assign(C.m.w, C.m.obj); };
window.arma = w => { juego.g.s.wl[w] ??= 1; juego.g.s.w = w; C.equipa(w); };
window.mira = (x, y, z) => { const c = C.m.cam.position, dx = x - c.x, dy = y - c.y, dz = z - c.z; C.j.yaw = Math.atan2(-dx, -dz); C.j.pitch = Math.atan2(dy, Math.hypot(dx, dz)); };
/** trae un animal de esa especie a d metros de frente */
window.trae = (e, d, lado = 0, rumbo) => { const j = C.j; let b = C.f.bichos.find(b => b.esp === e && b.est !== 'muerto'); if (!b) { const g = C.f.grupo(e, j.x, j.z); b = C.f.bichos.find(q => q.gr === g?.id); } const a = j.yaw + lado; b.x = j.x - Math.sin(a) * d; b.z = j.z - Math.cos(a) * d; b.y = window.alt(b.x, b.z); b.est = 'calma'; b.al = 0; b.aire = false; b.rumbo = rumbo ?? j.yaw + 1.5; b.v = 0; return b; };
0
// el bucle real queda en pausa: solo se avanza con avanza() y solo se pinta al hacer una foto
{ const pr = C.paso.bind(C), rr = C.m.render.bind(C.m); let mio = false; window.vivo = false; C.paso = (dt, j) => { if (mio || window.vivo) pr(dt, j); }; const av = window.avanza; window.avanza = (s, f) => { mio = true; av(s, f); mio = false; }; window.mio = fn => { mio = true; try { fn(); } finally { mio = false; } }; window.pinta = 0; C.m.render = dt => { if (window.vivo || window.pinta > 0) { rr(dt); if (window.pinta > 0) window.pinta--; } }; }
window.revela = () => { C.m.post.fr = 0; C.m.post.fijar(); };
window.quieto = b => { b.est = 'calma'; b.al = 0; b.te = 0; b.v = 0; b.nervio = .2; };
0
