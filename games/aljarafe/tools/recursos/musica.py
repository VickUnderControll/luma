#!/usr/bin/env python3
"""Toca la música y los avisos del juego con instrumentos grabados nota a nota.

  python3 -I tools/recursos/musica.py <carpeta con guitar/ harp/ flute/ french-horn/> <carpeta de grabaciones oga2> [pieza…]

Las partituras antiguas (partituras.json) vienen de Mutopia Project, CC0. Las demás piezas están escritas aquí. Cada pieza sale en
public/son/m-<pieza>.mp3 y los avisos, juntos, en public/son/avisos.mp3 con su índice en src/audio/muestras.json."""
import sys, os, json, glob, re, subprocess, importlib.util, numpy as np, concurrent.futures as cf
AQUI = os.path.dirname(os.path.abspath(__file__)); q = importlib.util.spec_from_file_location('sonidos', AQUI + '/sonidos.py'); S = importlib.util.module_from_spec(q); INS, OGA = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]) + '/'; ARG = sys.argv; sys.argv = [ARG[0], os.path.dirname(OGA[:-1])]; q.loader.exec_module(S); sys.argv = ARG; SR, RAIZ = S.SR, S.RAIZ
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def num(s): m = re.fullmatch(r'([A-G])(#|b|s)?(-?\d)', s); return N[m[1]] + (0 if not m[2] else -1 if m[2] == 'b' else 1) + 12 * int(m[3]) + 12
_i = {}
def ins(k):
    """las notas grabadas de un instrumento, con su desafinación medida"""
    if k in _i: return _i[k]
    d = {}
    for f in sorted(glob.glob(f'{INS}/{k}/*.wav')):
        n = num(os.path.basename(f)[:-4]); x = np.frombuffer(subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64); fo = 440 * 2 ** ((n - 69) / 12); p = np.abs(x).max(); a = int(np.argmax(np.abs(x) > .12 * p)); x = x[max(0, a - int(.004 * SR)):]; y = x[int(.08 * SR):int(.08 * SR) + 65536]; F = np.abs(np.fft.rfft(y * np.hanning(len(y)), 262144)); fr = np.fft.rfftfreq(262144, 1 / SR); z = (fr > fo * .935) & (fr < fo * 1.07); c = 12 * np.log2(fr[z][np.argmax(F[z])] / fo); d[n] = (S.banda(x, 40) / S.env(x, 30).max(), c)
    _i[k] = d; return d
def nota(k, n, dur, v, suelta=.35, at=0.):
    d = ins(k); b = min(d, key=lambda m: abs(m + d[m][1] - n)); x, c = d[b]; r = 2 ** ((n - b - c) / 12); L = min(len(x) / r, (dur + suelta) * SR); i = np.arange(int(L)) * r; y = np.interp(i, np.arange(len(x)), x) * v
    if at: m = min(len(y), int(at * SR)); y[:m] *= np.linspace(0, 1, m) ** 1.3
    m = min(len(y), int(suelta * SR)); y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; y = y if v > .8 else S.banda(y, 0, 1500 + 9000 * v ** 1.5, 1); return y
def sala(x, seg=1.5, mez=.16, sem=1):
    """la habitación: una cola corta y cálida"""
    g = np.random.default_rng(sem); n = int(seg * SR); t = np.arange(n) / SR; o = np.zeros((len(x) + n, 2)); o[:len(x)] = x
    for k in range(2): h = S.banda(g.standard_normal(n), 180, 4200, 1) * np.exp(-t * 6.9 / seg) * np.minimum(1, t / .012); h /= np.sqrt((h * h).sum()); m = len(o) + n; o[:, k] += np.fft.irfft(np.fft.rfft(np.pad(x[:, k], (0, m - len(x)))) * np.fft.rfft(h, m), m)[:len(o)] * mez * 2.2
    return o
class Toma:
    def __init__(s, seg): s.x = np.zeros((int((seg + 6) * SR), 2)); s.g = np.random.default_rng(7)
    def pon(s, y, t, pan=0.): a = max(0, int(t * SR)); y = y[:len(s.x) - a]; w = (pan + 1) * np.pi / 4; s.x[a:a + len(y), 0] += y * np.cos(w) * 1.2; s.x[a:a + len(y), 1] += y * np.sin(w) * 1.2
    def fin(s, sal, seg=1.5, mez=.16, niv=-20., cierra=0): x = sala(s.x, seg, mez); e = S.env(x.mean(1), 40); k = np.nonzero(e > e.max() * .004)[0][-1]; x = x[:k + int(.2 * SR)]; n = int(.4 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]; x = vol(x, niv); S.mp3(x, sal, 128); return len(x) / SR
def vol(x, niv):
    r = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode(); I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]); x = x * 10 ** ((niv - I) / 20); p = np.abs(x).max(); return np.tanh(x / .9) * .9 if p > .85 else x
def guitarra(P):
    """una partitura tocada con dedos: acordes arpegiados a mano, el canto por encima, respiración al final de cada frase y notas que quedan sonando"""
    L = P['notas']
    if 'forma' in P:
        M, t = [], 0
        for a, z in P['forma']: M += [[q[0] - a + t, q[1], q[2]] for q in L if a <= q[0] < z]; t += z - a
        L = M
    b = 60 / P['bpm']; T = Toma(max(a + d for a, d, _ in L) * b * 1.06); g = T.g; tot = max(a + d for a, d, _ in L); pas = sorted({a for a, _, _ in L}); rel = {}; t = .15
    for i, a in enumerate(pas): rel[a] = t; s = (pas[i + 1] if i + 1 < len(pas) else a) - a; fr = (a % 16) / 16; t += s * b * (1 + .035 * np.cos(fr * 2 * np.pi) + (.22 * max(0, (a - tot + 5) / 5))) + g.normal(0, .003)
    for a in pas:
        ns = sorted([q for q in L if q[0] == a], key=lambda q: q[2]); top = ns[-1][2]; fr = .92 + .12 * np.sin((a % 16) / 16 * np.pi)
        for j, (_, d, p) in enumerate(ns): canto = p == top and p >= 57; v = (.86 if canto else .6 if j == 0 else .46) * fr * (1.07 if abs(a % 1) < .01 else .94) * (1 + g.normal(0, .035)); nx = [q[0] for q in L if q[0] > a + .01 and abs(q[2] - p) < 3]; son = min(max(d * b * 1.05, .5) + (.9 if not canto else .3), (min(nx) - a) * b if nx else 9); T.pon(nota('guitar', p, son, v, .16 if nx and son < .9 else .5), rel[a] + (j * .013 if len(ns) > 1 else 0), (p - 57) / 60)
    return T
def lee(s): return [(None if n == '-' else [num(m) for m in n.split('+')], float(d)) for n, d in (q.split(':') for q in s.replace('|', ' ').split())]
def voz(T, k, s, b, t0=0., v=.7, pan=0., oct=0, lig=1., suelta=.5, at=0., graz=0):
    t = t0
    for ns, d in lee(s):
        for j, n in enumerate(ns or []):
            tt = t0 + (t - t0) * b + j * .016 + T.g.normal(0, .006) + .15
            if graz and d >= 1 and T.g.random() < graz: T.pon(nota(k, n + oct + 1, .06, v * .6, .05), tt - .075, pan)
            T.pon(nota(k, n + oct, d * b * lig, v * (1 + T.g.normal(0, .05)) * (1.08 if abs((t - t0) % 2) < .01 else .95), suelta, at), tt, pan)
        t += d
    return t0 + (t - t0) * b
def caja(T, pat, b, t0, n, v=.5):
    """golpes con los dedos en la tapa de la guitarra"""
    for c in range(n):
        for i, q in enumerate(pat):
            if q != '.': g = T.g; m = int(.16 * SR); t = np.arange(m) / SR; f = 98 if q == 'D' else 240; y = np.sin(2 * np.pi * f * t * (1 + .25 * np.exp(-t * 60))) * np.exp(-t * (26 if q == 'D' else 48)) + S.banda(g.standard_normal(m), 300 if q == 'D' else 900, 2600, 2) * np.exp(-t * 130) * .9; T.pon(y * v * (1 if q == 'D' else .5) * (1 + g.normal(0, .08)), t0 + (c * len(pat) + i) * b + .15 + g.normal(0, .004), .1)
def cobre():
    b = 60 / 66; T = Toma(100); A = 'A2:.5 E3:.5 A3:.5 C4:.5 E4:.5 C4:.5 A3:.5 E3:.5'; C = 'C3:.5 G3:.5 C4:.5 E4:.5 G4:.5 E4:.5 C4:.5 G3:.5'; G = 'G2:.5 D3:.5 G3:.5 D4:.5 G4:.5 D4:.5 G3:.5 D3:.5'; D = 'D3:.5 A3:.5 D4:.5 A4:.5 D5:.5 A4:.5 D4:.5 A3:.5'
    f1 = 'A4:1.5 C5:.5 D5:1 E5:1 | E5:3 -:1 | G5:1 E5:.5 D5:.5 C5:1 D5:1 | A4:3 -:1 | A4:1.5 C5:.5 D5:1 E5:1 | G5:2 A5:2 | G5:.5 E5:.5 D5:1 C5:1 D5:1 | A4:3.5 -:.5'; f2 = 'A5:2 G5:1 E5:1 | G5:1.5 E5:.5 D5:2 | E5:1 D5:.5 C5:.5 D5:1 E5:1 | A4:3 -:1 | C5:1 D5:1 E5:1 G5:1 | A5:1.5 G5:.5 E5:2 | D5:1 E5:.5 D5:.5 C5:1 G4:1 | A4:4'
    voz(T, 'harp', ' '.join([A, A] + [A, A, C, A, A, C, D, A] + [A, G, C, A, C, A, G, A] + [A, A]) + ' A2+E3+A3+E4:4', b, 0, .55, -.15, suelta=1.4); t = 8 * b; t = voz(T, 'flute', f1, b, t, .3, .18, lig=.96, suelta=.12, at=.05); voz(T, 'flute', f2, b, t, .32, .18, lig=.96, suelta=.12, at=.05); return T
def italica():
    b = 60 / 104; T = Toma(100); p = lambda a, c, d, e: f'{a}:1 {c}:.5 {d}:.5 {e}:.5 {c}:.5'; Dm, C, G, Am, F = p('D3', 'A3', 'D4', 'F4'), p('C3', 'G3', 'C4', 'E4'), p('G2', 'D3', 'B3', 'D4'), p('A2', 'E3', 'C4', 'E4'), p('F2', 'C3', 'A3', 'C4')
    m1 = 'D5:1 E5:.5 F5:.5 E5:1 | D5:2 A4:1 | C5:1 D5:.5 E5:.5 D5:1 | C5:1 A4:2 | D5:1 E5:.5 F5:.5 G5:1 | A5:2 G5:1 | F5:.5 E5:.5 D5:1 C5:1 | D5:3'; m2 = 'A5:1.5 G5:.5 F5:1 | G5:1.5 F5:.5 E5:1 | F5:1 E5:.5 D5:.5 C5:1 | D5:2 A4:1 | A5:1 B5:.5 A5:.5 G5:1 | F5:1 E5:1 D5:1 | E5:1 C5:.5 D5:.5 E5:1 | D5:3'
    ac = [Dm, Dm, C, Am, Dm, F, C, Dm]; ad = [F, C, Dm, Dm, F, Dm, Am, Dm]; voz(T, 'harp', ' '.join([Dm, Dm, C, Dm] + ac + ad + ac + ad + [Dm]) + ' D2+A2+D3+A3+D4:3', b, 0, .5, -.2, suelta=1.3); t = 12 * b; t = voz(T, 'harp', m1, b, t, .75, .1, suelta=1.2); t = voz(T, 'harp', m2, b, t, .75, .1, suelta=1.2); t = voz(T, 'flute', m1, b, t, .3, .25, lig=.95, suelta=.1, at=.05); voz(T, 'flute', m2, b, t, .32, .25, lig=.95, suelta=.1, at=.05); return T
def ajarafe():
    b = 60 / 92; T = Toma(110); D, Eb, Gm, Cm = 'D3:.5 A3:.5 D4:.5 F#4:.5 A3:.5 D4:.5', 'Eb3:.5 Bb3:.5 Eb4:.5 G4:.5 Bb3:.5 Eb4:.5', 'G2:.5 D3:.5 G3:.5 Bb3:.5 D4:.5 G3:.5', 'C3:.5 G3:.5 C4:.5 Eb4:.5 G3:.5 C4:.5'
    m1 = 'D4:.5 Eb4:.5 F#4:1 G4:1 | A4:2 G4:.5 F#4:.5 | G4:.5 A4:.5 Bb4:.5 A4:.5 G4:.5 F#4:.5 | Eb4:1 D4:2 | A4:.5 Bb4:.5 C5:1 Bb4:1 | A4:1.5 G4:.5 F#4:1 | G4:.5 F#4:.5 Eb4:.5 F#4:.5 Eb4:.5 D4:.5 | D4:3'; m2 = 'D5:1.5 C5:.5 Bb4:.5 A4:.5 | Bb4:1.5 A4:.5 G4:1 | A4:.5 Bb4:.5 A4:.5 G4:.5 F#4:.5 G4:.5 | A4:3 | C5:1 Bb4:.5 A4:.5 G4:1 | A4:.5 G4:.5 F#4:1 G4:.5 A4:.5 | G4:.5 F#4:.5 Eb4:1 F#4:.5 Eb4:.5 | D4:3'
    a1 = [D, D, Gm, D, D, D, Cm, D]; a2 = [Gm, Gm, D, D, Cm, D, Eb, D]; voz(T, 'guitar', ' '.join([D, D, Eb, D] + a1 + a2 + a1 + a2 + [Eb, D]) + ' D2+A2+D3+F#3+A3+D4:3', b, 0, .42, -.18, suelta=.7); t = 12 * b; caja(T, 'D..T.T', b / 2, t, 34, .16); t = voz(T, 'guitar', m1, b, t, .85, .1, graz=.45, suelta=.4); t = voz(T, 'guitar', m2, b, t, .85, .1, graz=.45, suelta=.4); t = voz(T, 'flute', m1, b, t, .28, .25, 12, .95, .08, .04); voz(T, 'guitar', m2, b, t, .9, .1, graz=.45, suelta=.4); return T
def jefe():
    b = 60 / 126; T = Toma(60); E, F, G, Am = 'E2+B2+E3+G#3+B3+E4', 'F2+C3+F3+A3+C4+F4', 'G2+D3+G3+B3+D4+G4', 'A2+E3+A3+C4+E4+A4'; c = lambda q, r: f'{q}:1 {r}:.5 {r}:.5 {q}:.5 {r}:.5'; cv = [c(E, 'E3'), c(F, 'F3'), c(E, 'E3'), c(F, 'F3'), c(Am, 'A3'), c(G, 'G3'), c(F, 'F3'), c(E, 'E3')]; t = voz(T, 'guitar', ' '.join(cv * 3), b, 0, .55, -.15, suelta=.3); caja(T, 'D.T.D.', b / 2, 0, 24, .5)
    voz(T, 'guitar', ' '.join(['-:24', 'B4:1.5 C5:.5 B4:1 | A4:1.5 B4:.5 A4:1 | G#4:1 A4:.5 G#4:.5 F4:1 | E4:3 | C5:1 B4:.5 A4:.5 B4:1 | B4:.5 A4:.5 G4:1 A4:1 | A4:.5 G4:.5 F4:1 G4:1 | G#4:3', 'E5:1.5 F5:.5 E5:1 | D5:1 C5:1 B4:1 | C5:.5 B4:.5 A4:.5 B4:.5 G#4:1 | A4:1.5 G4:.5 F4:1 | E5:1 D5:.5 C5:.5 D5:1 | D5:.5 C5:.5 B4:1 C5:1 | C5:.5 B4:.5 A4:1 F4:1 | E4:3']), b, 0, .9, .12, graz=.3, suelta=.25); T.x = T.x[:int((t + .15) * SR)]; return T
PZ = {'cobre': cobre, 'italica': italica, 'ajarafe': ajarafe, 'jefe': jefe}; PA = json.load(open(AQUI + '/partituras.json'))
def pieza(k):
    T = PZ[k]() if k in PZ else guitarra(PA[k]); return k, T.fin(f'{RAIZ}/public/son/m-{k}.mp3', 2.2 if k in ('cobre', 'italica') else 1.5, .22 if k in ('cobre', 'italica') else .15)
# ── avisos ──
def fr(k, ns, paso, v=.7, dur=1.6, ult=0.):
    T = Toma(len(ns) * paso + dur + 1)
    for i, n in enumerate(ns): T.pon(nota(k, num(n), dur + (ult if i == len(ns) - 1 else 0), v * (.85 + .15 * i / max(1, len(ns) - 1)), .5), .003 + i * paso)
    return S.cola(sala(T.x, 1.1, .12).mean(1), .01)
def junta(*q): return S.une(*[(y / S.env(y, 30).max(), t, v) for y, t, v in q])
def campana(f, seg=4.5, v=1):
    """campana de espadaña: los parciales de una campana fundida (bordón, prima, tercera menor, quinta, nominal…), cada uno con su batido y su caída"""
    n = int(seg * SR); t = np.arange(n) / SR; x = np.zeros(n); g = np.random.default_rng(3)
    for r, a, d in ((.5, .5, 4.5), (1, .55, 3.2), (1.19, .75, 2.6), (1.5, .3, 1.8), (2, 1, 2.1), (2.52, .4, 1.1), (2.66, .35, 1.), (3.01, .45, .8), (4.17, .4, .55), (5.43, .25, .35), (6.8, .18, .22), (8.2, .12, .15)): x += a * np.exp(-t * 3 / d) * (np.sin(2 * np.pi * f * r * t + g.random() * 6) + .5 * np.sin(2 * np.pi * f * r * (1 + .0016 * g.random() + .0006) * t + g.random() * 6))
    x += S.banda(g.standard_normal(n), 1500, 7000, 2) * np.exp(-t * 90) * 1.2; return x * v
def avisos():
    w = lambda p, **o: S.C(p, **{'niv': .15, 'hp': 120, **o}); P = [w(OGA + f'paginas/x/book_flip.{i}.ogg', d=.7) for i in range(1, 11)]; M = sorted(glob.glob(glob.escape(OGA) + 'monedas/x/*/*.ogg')); mo = [w(f, d=1.1) for f in M]; ac = OGA + 'acc/x/sfx/'; sac = [w(ac + f'coins-shake-0{i}.wav', d=.9) for i in (1, 3, 5, 7)]; r = S.remata
    toque = lambda p: junta((S.C(S.IMP + 'Wood.flac', st=p, niv=.2, d=.12, hp=150), 0, 1))
    return {'hoja': [r(S.pronto(x, .03, .2), .15, .01) for x in P], 'compra': [r(junta((S.pronto(x, .01, .25), 0, 1)), .15) for x in mo + sac], 'cobro': [r(junta((S.pronto(x, .01, .25), .0, .9), (fr('guitar', (a, b), .09, .7, .9), .12, .55)), .15, f=.4) for x, a, b in zip(mo, ('A3', 'C4', 'D4', 'E4', 'G3'), ('E4', 'G4', 'A4', 'B4', 'D4'))],
     'limpio': [r(junta((S.pronto(mo[i], .01, .25), 0, .6), (fr('guitar', a, .085, .85, 1.5), .06, 1)), .15, f=.6) for i, a in enumerate((('A3', 'E4', 'A4', 'C5'), ('E3', 'B3', 'E4', 'G#4'), ('D3', 'A3', 'D4', 'F#4')))], 'saber': [r(fr('harp', a, .075, .7, 1.4), .15, f=.7) for a in (('E5', 'B5', 'E6'), ('D5', 'A5', 'D6'))],
     'logro': [r(fr('guitar', ('E3', 'B3', 'E4', 'G#4', 'B4', 'E5'), .07, .8, 2., .6), .16, f=1.)], 'victoria': [r(junta((fr('guitar', ('E2', 'B2', 'E3', 'G#3', 'B3', 'E4', 'G#4', 'B4', 'E5'), .075, .9, 2.8, .8), 0, 1), (trompa((('E3', .32), ('B3', .32), ('E4', 1.5))), .55, .65)), .17, f=1.2)], 'rastro': [r(fr('guitar', a, .13, .6, 1.3), .14, f=.7) for a in (('A3', 'C4', 'E4'), ('G3', 'B3', 'E4'))], 'error': [r(junta((S.C(S.IMP + 'Wood.flac', st=-5, niv=.2, d=.2, hp=60), 0, 1), (S.C(S.IMP + 'Wood.flac', st=-8, niv=.2, d=.2, hp=60), .13, .8)), .15)],
     'fija': [r(toque(k), .13) for k in (9, 10)], 'campana': [r(junta((campana(392), 0, 1), (campana(392), 1.35, .8)), .15, f=2.)], 'campana-lejos': [r(S.banda(junta(*[(campana(f, 3.5), t, v) for f, t, v in q]), 120, 2600, 1), .14, .01, 2.) for q in (((349, 0, 1), (349, 1.7, .9), (349, 3.4, 1)), ((440, 0, .8), (349, .8, 1), (440, 1.6, .8), (349, 2.4, 1), (440, 3.2, .8)))],
     'campanilla': [r(S.banda(junta(*[(campana(f * (1 + .01 * (i % 2)), .5), i * .1 + .02 * (i % 3), 1 - .12 * i) for i in range(5)]), 900), .12, f=.3) for f in (1250, 1320)], 'cascabel': [r(S.banda(junta(*[(campana(2300 * (1 + .12 * ((i * 7) % 5) / 5), .16), i * .072 + .012 * ((i * 3) % 4), .6 + .4 * ((i * 5) % 3) / 2) for i in range(9)]), 1800), .11, f=.15) for _ in (1,)],
     'cuerno': [r(junta((trompa((('D3', .5), ('A3', 1.4))), 0, .9), (trompa((('D3', .3), ('A3', .3), ('D4', 1.5))), 2.0, 1)), .17, f=.8)], 'silbido': [w(OGA + f'silbos/x/whistle_{i}.wav', hp=500, d=1.2) for i in (1, 2, 3, 4)], 'huella': [r(fr('guitar', (n,), .1, .75, 1.1), .14, f=.6) for n in ('E4', 'F4', 'G#4', 'A4', 'B4', 'E5')], 'lento': [r(S.banda(S.canta([(0, 74), (.9, 40)], [(0, 0), (.02, 1), (.9, 0)], (1, .5, .25), soplo=.0), 45, 400, 1), .2, f=.4)]}
def trompa(q):
    T = Toma(sum(d for _, d in q) + 1.5); t = 0
    for n, d in q: T.pon(nota('french-horn', num(n), d, 1, .14, .02), t); t += d
    return S.cola(sala(T.x, 1.6, .2).mean(1), .01)
if __name__ == '__main__':
    q = sys.argv[3:]; J = RAIZ + '/src/audio/muestras.json'
    with cf.ProcessPoolExecutor(3) as ex:
        R = [ex.submit(pieza, k) for k in [*PZ, *PA] if not q or k in q]
        if not q or 'avisos' in q: S.F['avisos'] = avisos; n, i = S.hoja('avisos'); I = json.load(open(J)); I['hojas'][n] = i; print(n, {k: [c[2] for c in v] for k, v in i.items()}, os.path.getsize(f'{RAIZ}/public/son/avisos.mp3') // 1024, 'KB', flush=True); json.dump(I, open(J, 'w'), separators=(',', ':'))
        for r in R: k, d = r.result(); print(f'm-{k}: {d:.0f} s, {os.path.getsize(f"{RAIZ}/public/son/m-{k}.mp3") // 1024} KB', flush=True)
