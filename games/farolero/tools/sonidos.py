"""Prepara los sonidos del juego: recorta, limpia, iguala el volumen y los junta en una sola pista (public/snd/sonidos.ogg + sonidos.json).
Uso: python -I tools/sonidos.py CARPETA   (carpeta con un subdirectorio por paquete de opengameart.org, todos CC0; lista en public/snd/CREDITOS.txt)"""
import sys, os, json, subprocess, glob
import numpy as np
SR = 44100; SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'snd')
R = {'mw': '100-cc0-metal-and-wood-sfx', 's1': '100-cc0-sfx', 's2': '100-cc0-sfx-2', 'bf': '75-cc0-breaking-falling-hit-sfx', 'c1': '80-cc0-creature-sfx', 'c2': '80-cc0-creture-sfx-2', 'fw': 'fantasy-weapons-and-apparel-sfx-library/sfx', 'im': '10-impactshield-blocks', 'sw': '20-sword-sound-effects-attacks-and-clashes', 'wd': '35-wooden-crackshitsdestructions', 'gr': 'male-gruntyelling-sounds/yelling sounds', 'st': 'metal-footsteps-on-concrete', 'ft': 'fantozzis-footsteps-grasssand-stone', 'dg': 'dog-snarl-grunt-grumble', 'ds': 'dog-sounds/Dog', 'gh': 'ghost-monster-voice-moaning-growling', 'sn': 'monster-snarls', 'sh': 'swishes-sound-pack/swishes', 'cr': 'crickets-ambient-noise-loopable', 'fi': 'fireplace-sound-loop', 'fc': 'fire-crackling', 'mi': 'metal-impact-sounds'}
K = lambda p, n: [f'{p}/sword-knife-clash-{i:02d}.wav' for i in n]
N = lambda p, a, n, e='.ogg': [f'{p}/{a}{i:02d}{e}' for i in n]
# grupo: archivos, duración máxima, nivel, paso alto, paso bajo, (velocidad)
G = {
  'filo': (K('fw', (13, 14, 15, 16, 20, 30, 31, 33, 38, 43)), .55, .5, 180, 9500),            # hoja contra armadura
  'chapa': (N('s1', 'metal_', (3, 4, 5, 7, 8, 9, 10)) + ['mw/metal_slam_01.ogg', 's2/sfx100v2_metal_hit_01.ogg'], .7, .6, 45, 6000),  # armadura abollada
  'carne': (['bf/bfh1_hit_02.ogg', 'bf/bfh1_hit_07.ogg', 's2/sfx100v2_hit_02.ogg', 'mw/wood_hit_05.ogg', 'mw/wood_hit_09.ogg', 's1/hit_04.ogg'], .4, .6, 40, 3800),
  'tajo': (['c2/slime_02.ogg', 'c2/slime_03.ogg', 'c2/slime_04.ogg', 'fw/knife-sheathe-01.wav', 'fw/knife-sheathe-04.wav'], .4, .45, 90, 7000),
  'lena': (N('mw', 'wood_hit_', (3, 4, 6)) + ['mw/wood_slam_02.ogg', 'mw/wood_slam_03.ogg', 'bf/bfh1_wood_breaking_01.ogg', 'bf/bfh1_wood_breaking_04.ogg', 's2/sfx100v2_wood_hit_03.ogg'], .45, .55, 60, 8000),
  'tronco': ([f'wd/impactwood{i}.mp3.flac' for i in (11, 12, 13, 14, 22, 23)], 1.0, .6, 40, 8000),
  'cruje': ([f'wd/crack{i}.mp3.flac' for i in ('01', '03', '05', '08')] + ['mw/wood_squeak_01.ogg', 'mw/wood_squeak_02.ogg'], 1.1, .45, 60, 7000),
  'piedra': (['bf/bfh1_rock_hit_01.ogg', 'bf/bfh1_rock_breaking_03.ogg', 'bf/bfh1_rock_falling_02.ogg', 'bf/bfh1_rock_falling_08.ogg'] + N('s2', 'sfx100v2_stones_', (1, 3)), .5, .55, 60, 8000),
  'cascote': (['bf/bfh1_rock_breaking_01.ogg', 'bf/bfh1_rock_falling_01.ogg', 'bf/bfh1_rock_falling_03.ogg', 'bf/bfh1_falling_04.ogg'], 1.2, .5, 50, 8000),
  'golpazo': (['s1/slam_02.ogg', 's1/slam_03.ogg', 'c2/stomp_01.ogg', 'bf/bfh1_hit_06.ogg'], .7, .7, 28, 3000, .8),
  'para': (N('im', 'impact.', ()) + [f'im/impact.{i}.ogg' for i in (1, 6, 7, 8, 10)], .6, .6, 60, 7000),
  'desvia': ([f'sw/sword_clash.{i}.ogg' for i in (1, 2, 8)] + K('fw', (2, 27, 28)), 1.25, .55, 200, 11000),
  'aire': ([f'sh/swish-{i}.wav' for i in (1, 4, 7, 9, 10, 11)], .4, .5, 60, 5000, .62),
  'airon': ([f'sh/swish-{i}.wav' for i in (3, 5, 6, 8, 9)], .6, .6, 35, 2600, .36),
  'zumba': ([f'sw/sword.{i}.ogg' for i in (3, 4, 7)], .5, .4, 500, 9000),
  'pisa': ([f'ft/{a}.flac' for a in ('StoneL1', 'StoneL2', 'StoneL3', 'StoneR1', 'StoneR2', 'StoneR3')], .3, .4, 70, 5200),
  'hierba': ([f'ft/{a}.flac' for a in ('SandL1', 'SandL2', 'SandL3', 'SandR1', 'SandR2', 'SandR3')], .35, .4, 90, 6000),
  'arnes': (N('st', 'metal_steps_', (1, 4, 6, 9, 10, 11, 16, 20, 23, 24), '.wav'), .2, .35, 150, 7000),
  'pisada': (['c2/stomp_01.ogg', 'mw/wood_hit_09.ogg', 'bf/bfh1_wood_hit_02.ogg'], .45, .6, 28, 1800, .8),
  'cuero': (N('fw', 'quiver-leather-squeeze-', (5, 7, 8, 11, 13), '.wav') + N('fw', 'boots-leather-jump-', (1, 3), '.wav'), .5, .45, 60, 6000),
  'esfuerzo': (N('gr', '3grunt', ()) + [f'gr/3grunt{i}.wav' for i in range(1, 7)] + ['gr/1yell6.wav', 'gr/1yell8.wav', 'gr/2yell1.wav'], .6, .4, 110, 4200),  # quien juega, muy bajito
  'dolor': ([f'5-hit-sounds-dying/ogg/hit{i}.ogg' for i in (1, 2, 3, 5)], .5, .45, 100, 5000),
  'muere': (['5-hit-sounds-dying/ogg/die1.ogg'], .8, .5, 90, 5000),
  'alto': ([f'gr/{a}.wav' for a in ('3yell12', '3yell15', '3yell8', '1yell13', '2yell3', '3yell3')], .95, .5, 120, 3400, .84),  # voz dentro de un casco
  'queja': (N('c2', 'human_', (1, 2, 3, 5, 7)), .7, .45, 100, 3000, .84),
  'grune': (N('c1', 'grunt_', (1, 3, 4, 5)) + N('c1', 'troll_', (1, 2, 3)) + N('c2', 'grunt_', (6, 7, 9)), .9, .55, 50, 3600, .88),
  'ruge': (N('c2', 'roar_', (4, 5, 6)) + ['c2/monster_20.ogg', 'c1/monster_06.ogg'], 2.2, .65, 35, 5000, .66),
  'desenvaina': (N('fw', 'knife-unsheathe-', (2, 3, 4), '.wav') + ['fw/seax-unsheathe-01.wav', 'fw/seax-unsheathe-03.wav'], .6, .4, 200, 9500),
  'perro': (['dg/dog-growl.flac', 'dg/dog-grumble.flac', 'dg/dog-snarl.flac'], .75, .55, 60, 5000, .9),
  'ladra': (['ds/Dog Bark.wav', 'ds/Dog Bark 1.wav', 'ds/Dog Bark 2.wav', 'ds/Dog Bark 3.wav'], .4, .55, 90, 6500),
  'susurro': (['gh/qubodup-GhostMoan05.wav', 'c1/breath.ogg', 'c1/ooh.ogg'], 1.2, .45, 60, 4000, 1.3),
  'alas': (N('fw', 'arrow-feathers-', (1, 3), '.wav'), .5, .35, 400, 9000),
  'llaves': (N('mw', 'keys_', (2, 3, 6)), .5, .35, 300, 9000),
  'loza': (N('s1', 'pot_', (1, 2)) + N('bf', 'bfh1_breaking_', (1, 2)), .8, .5, 80, 9000),
}
L = {'fuego': ('fi/fire.wav', 1.0, 7.0, .35, 60, 7000), 'chisporroteo': ('fc/fire-1.wav', .1, 2.6, .3, 200, 9000), 'grillos': ('cr/crickets_1.mp3', .5, 9.0, .3, 1200, 9000)}  # bucles: desde, cuánto
IDX = {}
for d, _, fs in os.walk(SRC):
    for f in fs: IDX.setdefault(f, []).append(os.path.join(d, f))
def path(p):
    a, b = p.split('/', 1) if p.split('/')[0] in R else ('', p)
    base = os.path.join(SRC, R.get(a, ''), b)
    if os.path.exists(base): return base
    f = os.path.basename(b); pre = os.path.join(SRC, R.get(a, '')); c = [q for q in IDX.get(f, []) + IDX.get('Fantozzi-' + f, []) if q.startswith(pre)]
    if not c: raise SystemExit('falta ' + p)
    return c[0]
def load(p, hp, lp, rate=1):
    af = f'aresample={SR}' + (f',asetrate={int(SR*rate)},aresample={SR}' if rate != 1 else '') + f',highpass=f={hp},highpass=f={hp},lowpass=f={lp}'
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path(p), '-ac', '1', '-af', af, '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).copy()
def level(x):  # volumen de los 60 ms más fuertes
    w = int(.06 * SR); e = np.convolve(x * x, np.ones(w) / w, 'valid') if len(x) > w else np.array([np.mean(x * x)]); return float(np.sqrt(e.max()) + 1e-9)
def cut(x, dur):
    a = np.abs(x); pk = a.max(); w = int(.004 * SR); env = np.convolve(a, np.ones(w) / w, 'same')
    i0 = max(0, int(np.argmax(env > env.max() * .07)) - int(.004 * SR)); y = x[i0:i0 + int(dur * SR)].copy(); e2 = np.convolve(np.abs(y), np.ones(w) / w, 'same')
    last = len(y) - int(np.argmax(e2[::-1] > env.max() * .012)); y = y[:min(len(y), last + int(.03 * SR))]
    n = min(len(y), int(.003 * SR)); y[:n] *= np.linspace(0, 1, n); m = min(len(y), int(max(.03, len(y) / SR * .3) * SR)); y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; return y
def norm(y, g):
    y = y * (g * .5 / level(y)); return np.tanh(y * 1.05) / 1.05 if np.abs(y).max() > .8 else y
T = [np.zeros(int(.05 * SR), np.float32)]; J = {}; at = len(T[0]); gap = int(.045 * SR)
def put(y): 
    global at
    s = at / SR; T.extend([y.astype(np.float32), np.zeros(gap, np.float32)]); at += len(y) + gap; return [round(s, 4), round(len(y) / SR, 4)]
for k, v in G.items():
    fs, dur, g, hp, lp = v[:5]; J[k] = [put(norm(cut(load(f, hp, lp, v[5] if len(v) > 5 else 1), dur), g)) for f in fs]
for k, (f, a, d, g, hp, lp) in L.items():
    x = load(f, hp, lp); c = int(.35 * SR); y = x[int(a * SR):int((a + d) * SR)].copy(); y = y[:max(c * 3, len(y))]; q = np.linspace(0, 1, c); b = y[:-c].copy(); b[:c] = b[:c] * np.sqrt(q) + y[-c:] * np.sqrt(1 - q); b *= g * .3 / level(b); s, n = put(np.concatenate([b, b[:int(.05 * SR)]])); J['~' + k] = [[s, round(len(b) / SR, 4)]]
X = np.concatenate(T); os.makedirs(OUT, exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', '-map_metadata', '-1', os.path.join(OUT, 'sonidos.ogg')], input=np.clip(X, -1, 1).tobytes(), check=True)
json.dump(J, open(os.path.join(OUT, 'sonidos.json'), 'w'), separators=(',', ':'))
print(f'{sum(len(v) for v in J.values())} sonidos, {len(X)/SR:.1f} s, {os.path.getsize(os.path.join(OUT, "sonidos.ogg"))/1e3:.0f} KB')
