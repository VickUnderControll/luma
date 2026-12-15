"""Mapa ilustrado del pueblo a partir de public/town/town.json: noche, tejados con su color y volumen.  Uso: python tools/town/map.py"""
import os, json, math
import numpy as np, cv2
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); J = json.load(open(os.path.join(R, 'public/town/town.json'), encoding='utf8')); S = 1.25; SS = 2; K = S * SS
V = [v for c in J['C'].values() for v in c['v']]; P0 = np.concatenate([np.array(v[10]).reshape(-1, 2) for v in V]) / 100; x0, z0 = np.percentile(P0, .15, 0) - 90; x1, z1 = np.percentile(P0, 99.85, 0) + 90
for z in J['zones']: x0, z0, x1, z1 = min(x0, z['x'] - 90), min(z0, z['z'] - 90), max(x1, z['x'] + 90), max(z1, z['z'] + 90)
x0, z0, x1, z1 = (int(math.floor(v)) for v in (x0, z0, x1, z1)); W, H = int((x1 - x0) * K), int((z1 - z0) * K); print('zona', x0, z0, x1, z1, '->', W // SS, H // SS)
bgr = lambda h: tuple(int(h[i:i + 2], 16) for i in (5, 3, 1)); im = np.full((H, W, 3), bgr('#17140f'), np.uint8)
px = lambda a: np.round((np.asarray(a, float).reshape(-1, 2) / 100 - [x0, z0]) * K * 16).astype(np.int32)
fill = lambda p, c: cv2.fillPoly(im, [p], c, cv2.LINE_AA, 4)
def line(p, c, w): cv2.polylines(im, [p], False, c, max(1, int(round(w * K))), cv2.LINE_AA, 4)
g = np.random.default_rng(3); n = cv2.resize(g.random((H // 90 + 2, W // 90 + 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC); im[:] = np.clip(im * (.82 + .36 * n[..., None]), 0, 255)  # campo con manchas
urb = np.array([[0]])
AC = dict(plaza='#6b5638', park='#26351f', albero='#5b4a2c', water='#1e4356', pitch='#2c5230', grass='#24301c', cemetery='#33342f', parking='#2e2920')
col = {2: '#a98549', 1: '#5a4b35', 3: '#3a3022', 0: '#4a3f2e'}; edge = bgr('#0f0c09')
def road(r, grow=0): k = r[0]; a = np.array(r[2:], float).reshape(-1, 3); return px(a[:, :2]), k, np.median(a[:, 2]) / 100
for a in J['areas']:
    if a[0] == 'grass': fill(px(a[3:]), bgr(AC[a[0]]))
for r in J['roads']: p, k, w = road(r); line(p, edge, 2 * w + 1.6 if k in (1, 2) else 2)
for a in J['areas']:
    if a[0] != 'grass': fill(px(a[3:]), bgr(AC[a[0]])); cv2.polylines(im, [px(a[3:])], True, bgr('#0f0c09'), 2, cv2.LINE_AA, 4)
for k0 in (0, 3, 1, 2):
    for r in J['roads']:
        p, k, w = road(r)
        if k == k0: line(p, bgr(col[k]), max(2 * w, 3.2) if k in (1, 2) else 1.6 if k == 0 else 2.4)
def tree(c):
    for x, z, r, k in c: q = ((x / 100 - x0) * K, (z / 100 - z0) * K); rr = max(1.1, r / 100 * .8) * K; b = np.array(bgr(['#3f5a26', '#334d22', '#2a4023', '#4a5234', '#46612a', '#3a5224'][k])); cv2.circle(im, (int(q[0] * 16), int((q[1] + rr * .35) * 16)), int(rr * 16), edge, -1, cv2.LINE_AA, 4); cv2.circle(im, (int(q[0] * 16), int(q[1] * 16)), int(rr * 16), tuple(int(v) for v in b), -1, cv2.LINE_AA, 4); cv2.circle(im, (int((q[0] - rr * .25) * 16), int((q[1] - rr * .3) * 16)), int(rr * .5 * 16), tuple(int(min(255, v * 1.35)) for v in b), -1, cv2.LINE_AA, 4)
for c in J['C'].values(): tree(c['a'])
sh = np.zeros((H, W), np.uint8); L = np.array([.55, .42])  # sombra larga hacia el sureste
for v in V:
    p = px(v[10]); h = v[0] / 100 * .75; 
    for u in (.35, .7, 1): cv2.fillPoly(sh, [p + np.round(L * h * u * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
im[:] = np.clip(im * (1 - .5 * (cv2.GaussianBlur(sh, (0, 0), 1.2)[..., None] / 255.)), 0, 255)
V.sort(key=lambda v: (max(v[10][1::2]), v[0]))
for v in V:  # paredes y tejado levantado: vista oblicua desde el sur
    p = px(v[10]); up = np.array([0, -int(v[0] / 100 * .42 * K * 16)]); q = p + up; wall = np.array(bgr('#5d5240')) * (.8 + .4 * ((v[7] * 37 % 100) / 100))
    for a, b, c, d in zip(p, np.roll(p, -1, 0), np.roll(q, -1, 0), q): fill(np.array([a, b, c, d]), tuple(float(x) for x in wall * (.62 if abs(a[0] - b[0]) < abs(a[1] - b[1]) else 1)))
    r, gg, b = np.array(v[4:7], float); l = max(20, (r + gg + b) / 3); c = np.array([b, gg, r]) / l; t = np.clip(l / 150, .55, 1.15); base = np.array(bgr('#8a4a2c')) if v[3] == 0 else np.array(bgr('#6f6554')) if v[3] == 1 else np.array(bgr('#5d656a')); cc = np.clip(base * (.55 + .45 * c) * t, 0, 255); fill(q, tuple(float(x) for x in cc))
    if v[3] == 0 and len(q) >= 3:  # media agua clara y media oscura
        m = q.mean(0); a = v[8] / 1000; ux, uz = -math.sin(a), math.cos(a); s = (q - m) @ np.array([ux, uz]); 
        lo = [];
        for i in range(len(q)):
            j = (i + 1) % len(q)
            if s[i] >= 0: lo.append(q[i])
            if (s[i] >= 0) != (s[j] >= 0): lo.append(q[i] + (q[j] - q[i]) * (s[i] / (s[i] - s[j])))
        if len(lo) > 2: fill(np.round(np.array(lo)).astype(np.int32), tuple(float(x) for x in np.clip(cc * (1.22 if uz > 0 else .8), 0, 255)))
    cv2.polylines(im, [q], True, tuple(float(x) for x in np.clip(cc * .55, 0, 255)), 1, cv2.LINE_AA, 4)
o = cv2.resize(im, (W // SS, H // SS), interpolation=cv2.INTER_AREA).astype(np.float32); y = np.linspace(0, 1, o.shape[0])[:, None, None]; o *= .97 + .03 * np.sin(y * 9); f = os.path.join(R, 'public/town/map.webp'); cv2.imwrite(f, np.clip(o, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82]); print(os.path.getsize(f) // 1024, 'KB')
json.dump(dict(x=x0, z=z0, w=W // SS, h=H // SS, s=S), open(os.path.join(R, 'src/town/map.json'), 'w')); T = os.environ.get('SHEET')
if T: cv2.imwrite(T, cv2.resize(o, None, fx=.4, fy=.4, interpolation=cv2.INTER_AREA)); cx, cy = int((400 - x0) * S), int((760 - z0) * S); cv2.imwrite(T.replace('.jpg', '2.jpg'), o[cy - 400:cy + 400, cx - 500:cx + 500])
