#!/usr/bin/env python3
"""Monta las hojas de sonido del juego a partir de grabaciones libres.

  python3 -I tools/recursos/sonidos.py <carpeta de grabaciones> [familia…]

Cada familia sale en un MP3 (public/son/<familia>.mp3; las armas y los fondos en estéreo) con todos sus cortes seguidos y un hueco
entre ellos; el índice (src/audio/muestras.json) guarda dónde empieza, cuánto dura y cuánto suena cada corte (dB de su golpe más
fuerte, medidos como oye el oído): con eso el juego pone cada cosa a su volumen. En el instante .05 de cada hoja hay un chasquido: el
juego lo busca al descodificar y así sabe cuánto ha retrasado el MP3. La procedencia de cada grabación está en docs/FUENTES.md."""
import sys, os, json, subprocess, glob, numpy as np, concurrent.futures as cf
SR = 44100; RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); S = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else '.'
ESC, EXT, BRU, COM = S + '/esc/', S + '/ext/', S + '/bruto/', S + '/com/'; ARM = EXT + 'the-free-firearm-sound-library/Prepared_SFX_Library/Prepared SFX Library/'; MED = EXT + 'medieval-sound-effects-weapon-textures/medieval_sfx_textures_'; M1, M2 = MED + '1_of_2/', MED + '2_of_2/'
NAT = EXT + 'nature-sounds-pack/nature_sounds_pack/Nature Sounds Pack/'; AUS = EXT + 'cc0-nature-rain-water-ambiences-11-long-field-reco/australwaves_cc0_ambience_pack/AustralWaves_CC0_Ambience_Pack/'; PAS = EXT + 'footsteps-on-different-surfaces/footsteps_0/footsteps/'; DIF = EXT + 'different-steps-on-wood-stone-leaves-gravel-and-mu/_kdd_DifferentSteps_0/'; FAN = EXT + 'fantozzis-footsteps-grasssand-stone/Fantozzi-footsteps/Fantozzi-footsteps/flac/Fantozzi-'
CAB = EXT + 'horse-gallop-on-different-surfaces/archive_2/'; GAL = EXT + 'horse-gallop-loop/gallop/'; FOL = EXT + 'super-foley-pack/foley_pack/'; IMP = EXT + 'impact/qubodupImpact/qubodupImpact/qubodupImpact'; CAR = EXT + 'fleshy-fight-sounds/fleshy_fight_sounds/'; ESCO = EXT + 'shotgun-reload-sound-effects/shotgunsounds/ShotgunSounds/'; PER = EXT + 'dog-sounds/dog/Dog/'; SWI = EXT + 'swishes-sound-pack/swishes/swishes/swish-'; JIL = EXT + 'birdsong-carduelis-carduelis-european-goldfinch/**/*Song'
AGU = EXT + 'bald-eagle-screams/pla1554alaska-ccby-gpl-eagle/'
_c = {}
def lee(p, den=0, ss=0, t=0):
    k = (p, den, ss, t)
    if k in _c: return _c[k]
    q = p
    if not os.path.exists(q):
        g = sorted(glob.glob(glob.escape(p).replace('[*]', '*').replace('[?]', '?') + '*', recursive=True)); assert g, 'no está ' + p; q = g[0]
    f = ['-af', f'afftdn=nr={den}:nf=-38:tn=1'] if den else []
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', *(['-ss', str(ss), '-t', str(t)] if t else []), '-i', q, *f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True); x = np.frombuffer(r.stdout, np.float32).astype(np.float64); assert len(x) > 100, 'vacío ' + q; _c[k] = x; return x
def banda(x, hp=0, lp=0, orden=4):
    if not hp and not lp: return x
    n = len(x) + 4096; F = np.fft.rfft(x, n); f = np.fft.rfftfreq(n, 1 / SR); g = np.ones_like(f)
    if hp: g *= 1 / np.sqrt(1 + (hp / np.maximum(f, 1e-3)) ** (2 * orden))
    if lp: g *= 1 / np.sqrt(1 + (f / lp) ** (2 * orden))
    return np.fft.irfft(F * g, n)[:len(x)]
def tono(x, st):
    if not st: return x
    r = 2 ** (st / 12); n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def env(x, ms=5):
    n = max(1, int(SR * ms / 1000)); c = np.cumsum(np.concatenate([[0], x * x])); i = np.arange(len(x)); a, b = np.maximum(0, i - n), np.minimum(len(x), i + n); return np.sqrt((c[b] - c[a]) / (b - a))
def golpes(x, dur, hueco=.1, u=.12, pre=.006):
    """dónde empieza cada golpe: subidas bruscas de la envolvente"""
    e = env(x, 4); m = e.max(); out = []; i = 0; N = len(x); h = int(hueco * SR); atr = int(.02 * SR)
    pico = np.array([e[j:j + atr].max() for j in range(0, N, atr // 4)]); j = 0; paso = atr // 4
    while j < len(pico):
        if pico[j] > u * m and (j < 5 or pico[j] > 1.8 * pico[max(0, j - 5):j - 2].min()):
            z = j * paso; w = e[z:z + atr]; z += int(np.argmax(w > pico[j] * .25)); out.append(max(0, z - int(pre * SR))); j += max(1, h // paso)
        else: j += 1
    return [(a / SR, min(dur, (out[k + 1] - a) / SR - .008 if k + 1 < len(out) else dur, (N - a) / SR), e[a:a + int(.06 * SR)].max()) for k, a in enumerate(out)]
def cola(x, piso=.012):
    """recorta el final cuando ya no se oye nada"""
    e = env(x, 12); k = np.nonzero(e > e.max() * piso)[0]; return x[:min(len(x), (k[-1] if len(k) else len(x)) + int(.02 * SR))]
def cabeza(x, piso=.05):
    """quita el silencio de delante"""
    e = env(x, 4); k = np.nonzero(e > e.max() * piso)[0]; return x[max(0, (k[0] if len(k) else 0) - int(.008 * SR)):]
def _K(n):
    f = np.fft.rfftfreq(n, 1 / SR); return (1 / np.sqrt(1 + (60 / np.maximum(f, 1e-3)) ** 4)) * (1 + .585 / (1 + (1500 / np.maximum(f, 1e-3)) ** 4))
def oido(x):
    """lo fuerte que se oye: máximo en ventanas de 50 ms con la curva K de la norma BS.1770"""
    x = x if x.ndim == 2 else x[:, None]; n = len(x) + 4096; e = sum(np.fft.irfft(np.fft.rfft(x[:, k], n) * _K(n), n)[:len(x)] ** 2 for k in range(x.shape[1])) / x.shape[1]; w = min(len(x), int(.05 * SR)); q = np.cumsum(np.concatenate([[0], e])); return 10 * np.log10((q[w:] - q[:-w]).max() / w + 1e-12)
def remata(x, niv, a=.002, f=None, com=0):
    x = banda(x - x.mean(), 45)
    if com: e = np.maximum(env(x, 14), 1e-5); x = x * (e / e.max()) ** (-com)
    n = min(len(x), 8 + int(a * SR)); x[:n] *= np.linspace(0, 1, n) ** 1.5; k = min(len(x) // 2, int((f if f is not None else min(.12, len(x) / SR * .35)) * SR)); x[len(x) - k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    e = env(x, 25).max(); x = x * (niv / (e + 1e-6)); p = np.abs(x).max(); return np.tanh(x / .95) * .95 if p > .9 else x
def pronto(x, pre=.008, u=.35):
    """que el golpe llegue enseguida: quita la entrada lenta y deja solo pre segundos antes de que rompa"""
    e = env(x, 2.5); k = int(np.argmax(e > e.max() * u)); a = max(0, k - int(pre * SR)); x = x[a:].copy(); n = min(len(x), int(pre * SR)); x[:n] *= np.linspace(0, 1, n) ** 2 if a else 1; return x
def Q(L_, pre=.008, u=.35): return [pronto(x, pre, u) for x in L_]
_c2 = {}
def lee2(f):
    if f not in _c2: _c2[f] = np.frombuffer(subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return _c2[f]
def dos(f, x, *a): return np.stack([f(x[:, k], *a) for k in range(2)], 1)
def tiro(cerca, lejos, n=2, dur=1.6, st=0, gl=.8, cola_=.7, com=.12, cuerpo=0., lp=0, quiebra=.9, brillo=1.4):
    """un disparo: el micro cercano da el chasquido y el de lejos la cola del campo; en estéreo, sin aplastar"""
    out = []; A, B_ = lee2(ARM + cerca), lee2(ARM + lejos); g = [golpes(x.mean(1), 3, 1.5, .3) for x in (A, B_)]
    for i in range(min(n, len(g[0]), len(g[1]))):
        q = []
        for x, L_ in ((A, g[0]), (B_, g[1])):
            y = x[int(L_[i][0] * SR):int((L_[i][0] + dur * 1.5) * SR)]; y = dos(tono, y, st) if st else y; e = np.abs(y).max(1); k = max(0, int(np.argmax(e > .3 * e.max())) - int(.002 * SR)); y = y[k:k + int(dur * SR)]; q.append(y / np.abs(y).max())
        m = min(len(q[0]), len(q[1])); t = np.arange(m) / SR; x = q[0][:m] + q[1][:m] * gl * (1 + cola_ * np.minimum(1, t / .12))[:, None]; x = dos(banda, x, 48, lp, 2)
        x += dos(banda, x, 1500, 0, 1) * brillo
        if cuerpo: x += dos(banda, np.tanh(x * 2), 60, 190, 2) * cuerpo * np.exp(-t / .11)[:, None]
        e = np.maximum(env(x.mean(1), 14), 1e-5); x = x * ((e / e.max()) ** (-com))[:, None]; x[:int(.0015 * SR)] *= np.linspace(0, 1, int(.0015 * SR))[:, None]; k = int(dur * .55 * SR); x[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]; x /= np.abs(x).max(); out.append(np.tanh(x * 1.7) / np.tanh(1.7) * quiebra)
    return out
def paso(tex, pie, gt=.55, dur=.42, lp=420):
    """una pisada: el peso del pie debajo y lo que cruje encima, a la vez"""
    out = []
    for i, x in enumerate(tex):
        x = pronto(x, .007)[:int(dur * SR)]; y = pronto(banda(pie[i % len(pie)], 55, lp, 2), .005)[:int(.16 * SR)]; n = max(len(x), len(y)); z = np.zeros(n); z[:len(x)] = x / env(x, 25).max(); z[:len(y)] += y / env(y, 25).max() * gt * np.cos(np.linspace(0, np.pi / 2, len(y))); out.append(remata(z, .15, .003, .14))
    return out
def C(f, a=0., d=9., hp=0, lp=0, st=0, com=0, den=0, niv=.2, fi=None, at=.002, mez=None, piso=.012, max=None):
    """un corte a mano: fichero, principio y duración"""
    x = lee(f, den); x = banda(x, hp, lp)[int(a * SR):int((a + d) * SR)]; x = cola(cabeza(tono(x.copy(), st)), piso)
    if max: x = x[:int(max * SR)]
    if mez is not None:
        y, g, t0 = mez; t = int(t0 * SR); z = np.zeros(max(len(x), t + len(y))); z[:len(x)] = x / env(x, 25).max(); z[t:t + len(y)] += y / env(y, 25).max() * g; x = z
    return remata(x, niv, at, fi, com)
def G(f, n=6, dur=.3, hueco=.12, u=.12, salta=0, **o):
    """los n golpes más limpios de una grabación, buscados solos"""
    hp, lp, den = o.get('hp', 0), o.get('lp', 0), o.get('den', 0); x = banda(lee(f, den), hp, lp); g = golpes(x, dur, hueco, u)[salta:]; g = [q for q in g if q[1] > dur * .4] or g; g = sorted(sorted(g, key=lambda q: -q[2])[:n]); return [C(f, a, d, **o) for a, d, _ in g]
def V(fs, **o): return [C(f, **o) for f in fs]
def LL(f, a, d, hp=0, lp=0, x=2., niv=.1, ecua=1, abre=1.):
    """fondo en estéreo de verdad, con los dos micros de la grabación; la cola se funde con el principio"""
    y = np.frombuffer(subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(a), '-t', str(d + x), '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64); assert len(y) > (d + x - .2) * SR, (f, len(y) / SR); y = dos(banda, y, hp, lp); m = y.mean(1, keepdims=True); y = m + (y - m) * abre; e = env(y.mean(1), 500) + 1e-6; y *= ((np.median(e) / e) ** (.7 * ecua))[:, None]; k = int(x * SR); n = len(y) - k; t = np.linspace(0, np.pi / 2, k)[:, None]; z = y[:n].copy(); z[:k] = y[:k] * np.sin(t) + y[n:] * np.cos(t); z *= niv / np.sqrt(np.mean(z * z)); return np.tanh(z / .9) * .9
def L(f, a, d, hp=0, lp=0, x=1.5, niv=.12, den=0, ecua=1):
    """un fondo que se repite sin costura: la cola se funde con el principio; se iguala el volumen para que no se note la vuelta"""
    y = banda(lee(f, den, a, d + x), hp, lp).copy(); e = env(y, 500) + 1e-6; y *= (np.median(e) / e) ** (.75 * ecua); k = int(x * SR); n = len(y) - k; t = np.linspace(0, np.pi / 2, k); z = y[:n].copy(); z[:k] = y[:k] * np.sin(t) + y[n:] * np.cos(t); z *= niv / np.sqrt(np.mean(z * z)); return np.tanh(z / .9) * .9
T = lambda *p: [C(p[0], a, d, **(p[2] if len(p) > 2 else {})) for a, d in p[1]]
def arr(*q): return [x for p in q for x in (p if isinstance(p, list) else [p])]
def esc(n): return ESC + n
def BOTA(): return [C(PAS + f'boots/{i}.ogg', d=.3, niv=.2) for i in range(5)]
def curva(pts, t): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def canta(f0, vol, arm=(1, .3, .12, .05), am=(0, 0), soplo=.05, tiembla=.004, niv=.12, seed=1, formante=None):
    """voz casi pura (arrullos, silbos, aullidos): armónicos sobre una curva de tono, con temblor y soplo. No hay grabación libre a mano de estas especies"""
    d = f0[-1][0]; n = int(d * SR); t = np.arange(n) / SR; g = np.random.default_rng(seed); w = np.interp(t, np.linspace(0, d, max(4, int(d * 14))), g.standard_normal(max(4, int(d * 14)))); f = curva(f0, t) * (1 + tiembla * w); fa = np.cumsum(f) / SR * 2 * np.pi; x = np.zeros(n)
    for k, a in enumerate(arm, 1):
        q = f * k; h = a * np.ones(n) if formante is None else a * (.12 + sum(b * np.exp(-((q - c) / z) ** 2) for c, z, b in formante)); x += h * np.sin(fa * k + g.random() * 6) * (q < 15000)
    x *= 1 - am[1] * (.5 + .5 * np.sin(2 * np.pi * am[0] * t + 1)) if am[0] else 1; r = banda(g.standard_normal(n), max(150, float(np.mean(f)) * .8), float(np.mean(f)) * 2.6); x = (x + soplo * r / (np.abs(r).max() + 1e-6) * 3) * curva(vol, t); return remata(x, niv, .008, .03)
def ruge(f, a, d, st=0, rug=27, **o):
    """bramido: un mugido grabado, más grave, con la garganta rasgada"""
    x = C(f, a, d, st=st, **{**o, 'niv': .3}); n = len(x); t = np.arange(n) / SR; g = np.random.default_rng(int(a * 10) + 3); j = np.interp(t, np.linspace(0, t[-1], int(t[-1] * 30) + 2), g.standard_normal(int(t[-1] * 30) + 2)); y = np.tanh(x * 5) * (1 - .55 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(rug * (1 + .3 * j)) / SR)) ** 1.5) + .05 * banda(g.standard_normal(n), 300, 1600) * env(x, 40) * 6; return remata(banda(y, 75, 2600, 2), .22, .05, .35)
def une(*q):
    """varios trozos en una misma toma: (trozo, segundo en que entra, volumen)"""
    x = np.zeros(int(max(t * SR + len(y) for y, t, _ in q)) + 1)
    for y, t, v in q: k = int(t * SR); x[k:k + len(y)] += y * v
    return x
def co(st=5, d=.12, k=0): L = G(ESC + 'hen__2-120586-A', 8, d, .15, hp=500, den=8, st=st, niv=.16); return L[k % len(L)]
def cho(st=3, d=.17, k=0): L = G(ESC + 'hen__5-248341-C', 8, d, .15, hp=450, den=10, st=st, niv=.18); return L[k % len(L)]
OV = ESC + 'sheep__2-119161-A'
# ── qué lleva cada hoja ──
F = {
 'armas': lambda: {
  'tiro-escopeta': arr(tiro('Nova/O_21P.wav', 'Nova/O_17P.wav', 3, 1.7, cuerpo=.22), tiro('Mossberg/N_30P.wav', 'Mossberg/N_26P.wav', 2, 1.7, cuerpo=.22)),
  'tiro-rifle': arr(tiro('Mosin Nagant/M_21P.wav', 'Mosin Nagant/M_26P.wav', 2, 2.3, gl=.9, cuerpo=.2), tiro('Tikka/W_29P.wav', 'Tikka/W_24P.wav', 3, 2.3, gl=.9, cuerpo=.2)),
  'tiro-negra': arr(tiro('Model 12/K_22P.wav', 'Model 12/K_17P.wav', 3, 2.1, st=-4, lp=7000, cuerpo=.4, brillo=.8), tiro('Model 1894/L_23P.wav', 'Model 1894/L_17P.wav', 2, 2.1, st=-5, lp=6500, cuerpo=.4, brillo=.8)),
  'tiro-lejos': arr(G(ARM + 'Mosin Nagant/M_26P.wav', 1, 2.6, 1.5, com=.4, lp=1400, niv=.2, fi=1, piso=.002), G(ARM + 'Nova/O_17P.wav', 1, 2.2, 1.5, com=.4, lp=1200, niv=.2, fi=1, piso=.002), G(ARM + 'Tikka/W_24P.wav', 1, 2.4, 1.5, com=.4, lp=1200, niv=.2, fi=1, piso=.002)),
  'arco': arr(G(M1 + 'English Longbow Shoot.wav', 5, .34, .12, hp=70, niv=.2), G(M1 + 'Scythian Recurve Shoot.wav', 5, .3, .12, hp=70, niv=.2)),
  'ballesta': G(M1 + 'Crossbow Shoot.wav', 6, .42, .2, hp=45, niv=.24),
  'lanzar': arr(G(M2 + 'Spear Swing.wav', 5, .6, .3, hp=90, niv=.17, at=.02), V([SWI + f'{i}.wav' for i in (2, 5, 7, 9)], hp=120, niv=.15)),
  'vuelo': arr(G(M1 + 'Scythian Recurve Arrow Passby.wav', 4, .5, .3, hp=140, niv=.16, at=.03), G(M1 + 'Crossbow Bolt Pass.wav', 3, .45, .4, hp=140, niv=.16, at=.03)),
  'zumba': G(M1 + 'Scythian Recurve Heavy Arrow Pass.wav', 5, .6, .4, hp=200, niv=.15, at=.03)},
 'manejo': lambda: {
  'tensa': [C(M1 + 'English Longbow Draw.wav', a, d, hp=260, niv=.09, at=.08, fi=.2) for a, d in ((1.5, 1.6), (4.1, 1.5))] + [C(M1 + 'Scythian Recurve Draw.wav', a, d, hp=260, niv=.09, at=.08, fi=.2) for a, d in ((.4, 1.4), (2.5, 1.4), (4.5, 1.4))],
  'encaja': arr(G(M1 + 'English Longbow Nock Arrow.wav', 4, .3, .2, hp=140, niv=.13), G(M1 + 'Scythian Recurve Nock Arrow.wav', 4, .3, .2, hp=140, niv=.13)),
  'aljaba': arr(G(M1 + 'English Longbow Set Arrow.wav', 4, .3, .2, hp=140, niv=.12), G(M1 + 'Scythian Recurve Set Arrow.wav', 3, .35, .25, hp=140, niv=.12)),
  'cartucho': arr(G(ESCO + 'First_Shell', 2, .4, .2, niv=.13, hp=90), G(ESCO + 'Shell_in_Chamber', 2, .4, .2, niv=.13, hp=90), G(ESCO + 'Subsequent_Shells', 3, .4, .25, niv=.13, hp=90)),
  'corredera': arr(C(ESCO + 'Rack', niv=.17, hp=70), C(BRU + 'gun-reload-sounds/shotguncock_0.wav', niv=.17, hp=70)),
  'cerrojo': arr(C(BRU + 'gun-reload-sounds/assaultriflereload1_0.wav', 0, .7, niv=.16, hp=110), C(BRU + 'gun-reload-sounds/gunreload1.wav', 0, .8, niv=.16, hp=110)),
  'clic': G(BRU + 'equipment-clicks-iii/equipment_clicks3.wav', 8, .22, .15, niv=.12, hp=160),
  'nuez': arr(G(M1 + 'Crossbow Set Nut Against Sear.wav', 5, .22, .16, niv=.13, hp=160), G(M1 + 'Crossbow Lever Trigger.wav', 4, .25, .2, niv=.13, hp=160)),
  'virote': G(M1 + 'Crossbow Place Bolt.wav', 5, .3, .25, niv=.12, hp=160),
  'baqueta': [C(M2 + 'Seax Sheath Slow.wav', a, .55, hp=300, st=-3, niv=.11, at=.03, fi=.15) for a in (.6, 3.0, 5.5, 8.0)],
  'tela': [C(FOL + 'leather_rustling.wav', a, .5, hp=130, niv=.1, at=.05, fi=.2) for a in (.2, 1.0, 1.9)] + [C(FOL + 'shuffling_movement.wav', a, .5, hp=130, niv=.1, at=.05, fi=.2) for a in (.2, 1.1, 2.0)],
  'cuchillo': arr(G(M2 + 'Dagger Draw Fast.wav', 2, .5, .4, hp=300, niv=.12), G(M2 + 'Seax Draw Fast.wav', 2, .5, .4, hp=300, niv=.12))},
 'impactos': lambda: {
  'carne': arr(V([CAR + n for n in ('piercing-1a.wav', 'piercing-1b.wav', 'piercing-arm-2a.wav', 'piercing-arm-2b.wav')], niv=.24, hp=50), [C(IMP + f'Meat0{i}.flac', niv=.24, hp=50) for i in (1, 2)]),
  'bala': V([CAR + n for n in ('gun-1a.wav', 'gun-1b.wav', 'hammer-1a.wav', 'punch_1b.wav')], niv=.27, hp=40),
  'hueso': V([CAR + n for n in ('hammer-arm-2a.wav', 'hammer-arm-2b.wav', 'sword-arm-2a.wav', 'guns-arm-2a.wav')], niv=.25, hp=50),
  'madera': arr(C(IMP + 'Wood.flac', niv=.24), C(IMP + 'Wood.flac', st=3, niv=.24), C(IMP + 'Wood.flac', st=-3, niv=.24), C(BRU + 'crossbow-sounds/crossbow_shot_and_hit.flac', .25, 1, niv=.2, hp=60)),
  'piedra': arr(C(IMP + 'Stone.flac', niv=.22), C(IMP + 'Stone.flac', st=4, niv=.22), C(IMP + 'Stone.flac', st=-3, niv=.22)),
  'tierra': arr(G(FOL + 'heart_to_ground.wav', 3, .4, .3, niv=.22, hp=40), G(FOL + 'body_hit_on_ground.wav', 2, .35, .4, st=5, niv=.2)),
  'chof': arr(C(BRU + 'water-splash-and-sand-footsteps/splash1_0.wav', 0, 1.1, niv=.2, hp=90), C(BRU + 'water-splash-and-sand-footsteps/splash2_0.wav', 0, 1.1, niv=.2, hp=90)),
  'caida': arr(G(FOL + 'body_hit_on_ground.wav', 4, .9, .6, niv=.28, st=-3, hp=30, piso=.02), G(FOL + 'chest_hit.wav', 2, .5, .4, niv=.26, st=-5, hp=30)),
  'golpe': arr(G(FOL + 'body_hit_on_ground.wav', 3, .4, .6, niv=.2), G(FOL + 'heart_to_ground.wav', 3, .35, .3, niv=.2, st=-2)),
  'embiste': arr(V([CAR + 'hammer-1b.wav', CAR + 'punch_alt-2a.wav'], niv=.32, st=-3, hp=30), G(FOL + 'chest_hit.wav', 2, .5, .4, niv=.32, st=-2)),
  'rasga': [C(BRU + 'ripping-into-meat/rippingintomeat_0.mp3', a, 1.0, niv=.13, hp=90, at=.05, fi=.3) for a in (0, 1.2)]},
 'pasos': lambda: {
  'pasto': paso(V([NAT + f'Footstep/FootstepGrass0{i}.wav' for i in range(1, 10)], d=.9, hp=110, niv=.2), BOTA(), .8),
  'camino': paso(arr(G(esc('footsteps__4-117627'), 5, .34, .3, hp=90, den=8, niv=.2), G(esc('footsteps__3-94344'), 5, .34, .3, hp=90, den=8, niv=.2)), BOTA(), .7),
  'labrado': paso(arr(G(esc('footsteps__5-243025'), 4, .4, .3, hp=70, den=8, niv=.2), [C(FAN + f'Sand{k}{i}.flac', d=.5, hp=70, niv=.2) for k in 'LR' for i in (1, 2, 3)]), BOTA(), .85),
  'hojarasca': paso(arr([C(DIF + f'leaves0{i}.ogg', 0, .7, hp=160, st=t, niv=.2) for i in (1, 2) for t in (0, -2, 2)], G(esc('footsteps__4-117630'), 4, .4, .3, hp=120, den=8, niv=.2)), BOTA(), .5, .46),
  'cultivo': paso(arr(G(esc('footsteps__4-194979'), 8, .5, .35, hp=110, den=8, niv=.2)), BOTA(), .6),
  'barro': paso([C(DIF + 'mud02.ogg', 0, .45, hp=60, st=t, niv=.2) for t in (0, -2, 2, -4, 4)], BOTA(), .4),
  'agua': [remata(pronto(x, .02, .25), .15, .012, .12) for x in V([PAS + f'water/{i}.ogg' for i in range(5)], hp=80, niv=.14)],
  'ramita': [remata(pronto(C(AUS + '11_Footsteps_In_Forest.mp3', a, .16, hp=500, niv=.12), .003, .5), .12, .001, .06) for a in (1.02, 2.2, 3.96, 5.16, 7.0)],
  'mata': arr(V([NAT + f'Foliage/Foliage0{i}.wav' for i in range(1, 7)], d=.8, hp=160, niv=.12))},
 'pisadas': lambda: {
  'pezuna-dura': arr(G(CAB + 'ground.mp3', 7, .17, .07, u=.06, hp=60, niv=.18), G(GAL + 'gallop_01.ogg', 4, .15, .08, st=-3, hp=60, niv=.18)),
  'pezuna-blanda': arr(G(CAB + 'grass.mp3', 7, .2, .09, hp=40, niv=.18), G(CAB + 'muffled.mp3', 4, .18, .09, hp=40, niv=.18)),
  'pezuna-agua': arr([remata(pronto(x, .02, .25), .17, .012, .12) for x in V([PAS + f'water/{i}.ogg' for i in range(5)], hp=70, st=-3, niv=.17)], C(BRU + 'water-splash-and-sand-footsteps/splash2_0.wav', 0, .5, st=2, niv=.17, hp=80)),
  'zarpa': arr(V([EXT + f'dog-running-0/archive_0/{i}.ogg' for i in range(8)], hp=60, d=.2, niv=.13)),
  'tremor': [remata(pronto(banda(C(PAS + f'boots/{i}.ogg', d=.3, st=-4, niv=.3), 52, 170, 3), .004), .3, .003, .12) for i in range(5)],
  'mata-grande': arr([C(NAT + f'Foliage/Foliage0{i}.wav', d=1.1, hp=90, st=-3, niv=.15) for i in (1, 3, 4, 6)])},
 'fauna': lambda: {
  'grunido': arr(G(esc('pig__2-158746-A'), 3, .75, .5, hp=60, den=10, niv=.2), G(esc('pig__2-158746-B'), 2, .75, .5, hp=60, den=10, niv=.2), G(esc('pig__2-158746-C'), 2, .75, .5, hp=60, den=10, niv=.2), G(esc('pig__3-257858-A'), 2, .8, .5, hp=60, den=10, niv=.2)),
  'hoza': arr(G(esc('pig__5-127990-A'), 3, .7, .5, hp=60, den=10, niv=.16), G(esc('pig__4-147240'), 2, .8, .5, hp=60, den=10, niv=.16)),
  'bufa': arr(G(esc('pig__4-132383-A'), 2, 1.1, .8, hp=60, den=8, niv=.24, fi=.2), C(esc('pig__5-117250-A'), 0, .85, hp=60, niv=.24)),
  'chillido': arr(G(esc('pig__3-253084-A'), 2, 1.1, .9, hp=150, den=8, niv=.22, fi=.2), G(esc('pig__3-253084-B'), 1, 1.1, .9, hp=150, den=8, niv=.22, fi=.2)),
  'mugido': arr(C(esc('cow__1-202111-A'), .5, 1.6, hp=50, st=-3, den=10, niv=.22, at=.05, fi=.3), C(esc('cow__1-202111-A'), 2.9, 1.6, hp=50, st=-3, den=10, niv=.22, at=.05, fi=.3), C(esc('cow__3-163727-A'), 0, 2.1, hp=50, st=-2, den=10, niv=.22, at=.05, fi=.4)),
  'ladra': arr(G(esc('dog__4-199261-A'), 2, .55, .35, hp=110, den=8, niv=.22), G(esc('dog__4-191687-A'), 2, .5, .35, hp=110, den=8, niv=.22), G(esc('dog__5-203128-A'), 2, .5, .35, hp=110, den=8, niv=.22), G(esc('dog__1-59513-A'), 2, .5, .35, hp=110, den=8, niv=.22)),
  'latido': arr(G(esc('dog__2-116400-A'), 3, .5, .3, hp=140, den=8, niv=.2, st=2), G(esc('dog__3-155312-A'), 2, .5, .3, hp=140, den=8, niv=.2, st=2), G(esc('dog__5-212454-A'), 2, .5, .3, hp=140, den=8, niv=.2, st=1)),
  'gime': arr(C(PER + 'Sad_Dog.wav', 0, 1.4, hp=200, niv=.13, fi=.3), C(PER + 'Sad_Dog_1.wav', 0, 1.4, hp=200, niv=.13, fi=.3)),
  'alarma': arr(G(esc('dog__1-59513-A'), 2, .42, .35, hp=120, den=10, st=-6, niv=.24), G(esc('dog__5-203128-A'), 2, .4, .35, hp=120, den=10, st=-5, niv=.24))},
 'pajaros': lambda: {
  'jilguero': [C(JIL + f'{i}', 0, 2.6, hp=1700, den=8, niv=.11, at=.02, fi=.15) for i in range(1, 8)],
  'curruca': arr(C(esc('chirping_birds__4-159609-A'), 3.0, .95, hp=1700, den=10, niv=.11, at=.02), C(esc('chirping_birds__4-159609-B'), .55, 1.4, hp=1700, den=10, niv=.11, at=.02), C(esc('chirping_birds__4-159609-B'), 4.1, .85, hp=1700, den=10, niv=.11, at=.02)),
  'zorzal-canta': arr(C(esc('chirping_birds__2-122616-A'), 0, 2.4, hp=1500, den=10, niv=.11, at=.03, fi=.3), C(esc('chirping_birds__2-122616-A'), 2.5, 2.4, hp=1500, den=10, niv=.11, at=.03, fi=.3)),
  'chochin': [C(esc('chirping_birds__1-54918-A'), 0, 3.2, hp=1800, den=10, niv=.11, at=.03, fi=.3)],
  'canto': [C(esc(f'chirping_birds__5-24{n}'), 0, 2.6, hp=1400, den=10, niv=.11, at=.03, fi=.4) for n in ('2490-A', '2491-A', '3448', '3449', '3450')],
  'pajarillo': arr([C(esc(f'chirping_birds__{n}'), 0, 2.4, hp=1700, den=10, niv=.11, at=.03, fi=.4) for n in ('4-216211', '3-156581-A', '3-156581-B', '4-187769-B', '3-181132')]),
  'grajo': arr(G(esc('crow__1-96950'), 2, .8, .5, hp=500, den=10, niv=.14), G(esc('crow__1-75162'), 2, .8, .5, hp=500, den=10, niv=.14), G(esc('crow__4-188287'), 2, .8, .5, hp=500, den=10, niv=.14)),
  'ala-grande': G(EXT + 'large-wings-flap/wings_flap_large/wings_flap_large.flac', 3, .42, .25, hp=70, niv=.2),
  'ala': G(EXT + 'large-wings-flap/wings_flap_large/wings_flap_large.flac', 3, .3, .25, hp=140, st=7, niv=.2),
  'ala-chica': G(EXT + 'large-wings-flap/wings_flap_large/wings_flap_large.flac', 3, .2, .25, hp=300, st=14, niv=.18)},
 'voces': lambda: {
  'perdiz': [une(*[(co(5, .11, i), t, .55 + i * .1) for i, t in enumerate((0, .27, .5, .7))], *[q for i, t in enumerate((.92, 1.42, 1.93, 2.45)[:n]) for q in ((co(5, .1, i + 2), t, .9), (co(6, .1, i + 3), t + .13, .9), (cho(4, .2, i), t + .25, 1.25))]) for n in (4, 3, 2)],
  'berrea': [une((ruge(ESC + 'cow__3-163727-A', 0, 2.1, -3), 0, 1), (ruge(ESC + 'cow__1-202111-A', .5, 1.3, -2, 31), 2.75, .7)), une((ruge(ESC + 'cow__1-202111-A', 2.9, 1.5, -4, 24), 0, .8), (ruge(ESC + 'cow__3-163727-A', 0, 2.1, -4, 29), 1.9, 1)), ruge(ESC + 'cow__3-163727-A', .1, 1.9, -2, 33)],
  'ronca': [une(*[(C(ESC + f, a, .34, hp=50, den=10, st=-6, niv=.2, fi=.12), i * .52, .8 + .2 * (i % 2)) for i in range(n)]) for n, f, a in ((5, 'pig__2-158746-A', .25), (6, 'pig__3-257858-A', .1))],
  'cuac': [une(*[(C(OV, .42, .2, hp=250, den=6, st=s + i * -.2, niv=.18, fi=.09, max=.17), i * .235, .82 ** i) for i in range(n)]) for n, s in ((5, 2), (7, 3.2), (3, 1.4))],
  'ansar': [une(*[q for i in range(n) for q in ((C(OV, .42, .14, hp=300, den=6, st=s + i % 2, niv=.17, fi=.03, max=.1), i * .42, .8), (C(OV, .46, .2, hp=350, den=6, st=s + 6 + i % 2, niv=.2, fi=.08, max=.16), i * .42 + .095, 1))]) for n, s in ((4, 3), (5, 5), (3, 4))],
  'aguila': [une(*[(C(AGU + f'eagle{i}.flac', hp=900, den=12, st=-1.5 - .4 * k, niv=.15, at=.05, fi=.2), k * 1.35, .92 ** k) for k, i in enumerate(q)]) for q in ((1, 3), (2, 4, 1), (3,))],
  'zorro': [une(*[(c, i * .62, 1) for i, c in enumerate((G(ESC + 'dog__2-116400-A', 3, .32, .3, hp=250, den=8, st=6, niv=.17))[:3])]), une(*[(c, i * .55, 1) for i, c in enumerate((G(ESC + 'dog__3-155312-A', 3, .32, .3, hp=250, den=8, st=6, niv=.17))[:3])])],
  'aullido': [C(COM + 'lobo.ogg', a, d, hp=180, den=8, niv=.15, at=.7, fi=1.6) for a, d in ((2., 6.), (8.6, 6.2), (14.2, 5.4), (20.6, 6.4))],
  'arrullo': [une(*[(C(COM + 'torcaz2.ogg', 0, 3.1, hp=260, den=6, st=k, niv=.14, at=.02, fi=.1), t * 3.15, v) for t, v in q]) for k, q in ((0, ((0, .85), (1, 1))), (-.7, ((0, 1),)), (.5, ((0, 1), (1, .9))))],
  'tortola': [une(*[(canta([(0, 545 * k), (.35, 590 * k), (.8, 560 * k)], [(0, 0), (.12, .8), (.6, 1), (.8, 0)], (1, .16, .06), (22, .88), .05, .006, .12, i), i * 1.02, 1) for i in range(n)]) for n, k in ((3, 1), (4, .96), (2, 1.05))],
  'codorniz': [une(*[(canta([(0, f * .82), (.05, f), (d, f * 1.06)], [(0, 0), (.02, 1), (d * .7, .8), (d, 0)], (1, .08, .03), (0, 0), .03, .004, .13, i), r * .98 + t, 1) for r in range(n) for i, (t, d, f) in enumerate(((0, .1, 1750), (.2, .07, 2150), (.31, .11, 1950)))]) for n in (3, 4)],
  'zorzal': [une(*[(canta([(0, f), (d * .4, f * 1.22), (d, f * .92)], [(0, 0), (.01, 1), (d, 0)], (1, .05), (0, 0), .04, .003, .1, i), i * .32, 1) for i in range(n)]) for n, f, d in ((1, 5600, .06), (2, 5900, .055), (1, 7000, .2))],
  'chuchea': [une(*[(co(k, .1, i + j), i * .17, .7 + .3 * (i % 2)) for i in range(4)]) for j, k in enumerate((6, 7, 6.5))],
  'pinon': [une(*[(co(8, .06, i + j), i * .115, .8 + .2 * (i % 2)) for i in range(7)]) for j in range(2)],
  'titeo': [une(*[(co(12, .05, i + j), i * .1, 1 - i * .08) for i in range(6)]) for j in range(2)],
  'autillo': [canta([(0, 1290 * k), (.05, 1330 * k), (.24, 1270 * k)], [(0, 0), (.03, 1), (.16, .9), (.24, 0)], (1, .05, .02), (0, 0), .03, .002, .1, i) for i, k in enumerate((1, .985))],
  'chifle': [une(*[(canta([(0, 5200), (.07, 6700), (.14, 5600)], [(0, 0), (.015, 1), (.1, .8), (.14, 0)], (1, .06), (0, 0), .05, .004, .1, i), i * .22, 1) for i in range(n)]) for n in (2, 3)],
  'relincho': [canta([(0, 560 * k), (.2, 980 * k), (.6, 860 * k), (1.1, 560 * k), (1.7, 330 * k)], [(0, 0), (.1, 1), (.8, .9), (1.4, .6), (1.75, 0), (1.8, 0)], (1, .9, .8, .65, .5, .42, .34, .25, .2, .14), (11.5, .62), .12, .02, .17, s, ((950, 500, 1), (2300, 700, .7))) for k, s in ((1, 1), (.9, 2))]},
 'tiempo': lambda: {
  'trueno': arr(C(esc('thunderstorm__1-24524-C'), 0, 4.8, hp=30, niv=.26, at=.05, fi=1.6), C(esc('thunderstorm__3-144891-B'), 0, 4.8, hp=30, niv=.26, at=.05, fi=1.6), C(esc('thunderstorm__4-125070'), 0, 4.8, hp=30, niv=.26, at=.05, fi=1.6)),
  'racha': [C(esc(f'wind__{n}'), 0, 4.9, hp=70, niv=.15, at=1.2, fi=1.8) for n in ('2-104952-A', '4-163609-A', '1-51035')],
  'rana': arr(G(esc('frog__1-31836-A'), 2, .7, .5, hp=300, den=10, niv=.13), G(esc('frog__1-15689-A'), 2, .7, .5, hp=300, den=10, niv=.13), G(esc('frog__1-17970-A'), 2, .7, .5, hp=300, den=10, niv=.13)),
  'lumbre': [C(esc(f'crackling_fire__{n}'), 0, 4.8, hp=150, niv=.12, at=.4, fi=.6) for n in ('1-17150', '1-17565')]},
}
# fondos: cada uno en su fichero, para cargarlos solo cuando hacen falta
B = {
 'dia': lambda: LL(BRU + 'park-ambiences/park_ambience_birds.wav', 200, 32, hp=500), 'hojas': lambda: LL(AUS + '08_Autumn_Forest_Morasko.mp3', 40, 28, hp=150), 'noche': lambda: LL(AUS + '09_Night_River_Crickets_Frogs.mp3', 44, 30, hp=350),
 'cigarras': lambda: LL(BRU + 'cicada-sounds/082526-cicadasounds2_0.ogg', 9, 22, hp=1500), 'grillos': lambda: LL(BRU + 'cricket-sounds/cricketsounds090613.wav', 1, 20, hp=1800, ecua=0), 'agua': lambda: LL(AUS + '02_River_High_Flow.mp3', 50, 26, hp=110), 'lluvia': lambda: LL(NAT + 'Ambient/AmbientNatureNightRainy.wav', .5, 11, hp=150, x=1.)}
def mp3(x, sal, kb):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(1 if x.ndim < 2 else x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-write_xing', '0', '-map_metadata', '-1', sal], input=x.astype(np.float32).tobytes(), capture_output=True); assert r.returncode == 0, r.stderr.decode()[-400:]
def marca(): z = np.zeros(int(.2 * SR)); z[int(.05 * SR)] = .9; z[int(.05 * SR) + 1] = -.9; return z
ESTEREO = {'armas'}
# lo que no es un golpe entra a su aire; a todo lo demás se le quita la espera de delante
SUAVE = {'tensa', 'baqueta', 'tela', 'rasga', 'vuelo', 'zumba', 'trueno', 'racha', 'lumbre', 'mata', 'mata-grande', 'hoza', 'mugido', 'gime', 'ramita'}; GOLPE = {'armas', 'manejo', 'impactos', 'pisadas'}
def hoja(n):
    _c.clear(); d = F[n](); es = n in ESTEREO; f = (lambda x: x if x.ndim == 2 else np.stack([x, x], 1)) if es else (lambda x: x); trozos = [f(marca())]; t = len(trozos[0]); ind = {}; g = f(np.zeros(int(.07 * SR)))
    for k, L_ in d.items():
        assert L_, f'{n}/{k} sin cortes'; ind[k] = []
        for x in L_:
            if n in GOLPE and k not in SUAVE and x.ndim == 1: x = pronto(x, .02 if k == 'lanzar' else .008, .25 if k == 'lanzar' else .3)
            ind[k].append([round(t / SR, 4), round(len(x) / SR, 3), round(float(oido(x)), 1)]); x = f(x); trozos += [x, g]; t += len(x) + len(g)
    mp3(np.concatenate(trozos), f'{RAIZ}/public/son/{n}.mp3', 192 if es else 112); return n, ind
def fondo(n): x = B[n](); w = int(.25 * SR); m = marca(); mp3(np.concatenate([np.stack([m, m], 1), x[-w:], x, x[:w]]), f'{RAIZ}/public/son/f-{n}.mp3', 128); return n, [round(.2 + .25, 4), round(len(x) / SR, 4), round(float(10 * np.log10(np.mean([np.mean(np.fft.irfft(np.fft.rfft(x[:, k]) * _K(len(x)), len(x)) ** 2) for k in range(2)]))), 1)]
if __name__ == '__main__':
    q = sys.argv[2:]; os.makedirs(RAIZ + '/public/son', exist_ok=True); J = RAIZ + '/src/audio/muestras.json'; I = json.load(open(J)) if os.path.exists(J) else {'hojas': {}, 'fondos': {}}
    with cf.ProcessPoolExecutor(3) as ex:
        a = [ex.submit(hoja, n) for n in F if not q or n in q]; b = [ex.submit(fondo, n) for n in B if not q or n in q or 'fondos' in q]
        for r in a: n, i = r.result(); I['hojas'][n] = i; print(n, {k: len(v) for k, v in i.items()}, os.path.getsize(f'{RAIZ}/public/son/{n}.mp3') // 1024, 'KB', flush=True)
        for r in b: n, i = r.result(); I['fondos'][n] = i; print('f-' + n, i, os.path.getsize(f'{RAIZ}/public/son/f-{n}.mp3') // 1024, 'KB', flush=True)
    json.dump(I, open(J, 'w'), separators=(',', ':'))
