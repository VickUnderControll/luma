"""Atlas de ramas del pueblo (2x2): frondosa, olivo, pino y palma, con transparencia.  Uso: python tools/town/foliage.py"""
import os, math
import numpy as np, cv2
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'town'); S = 1024; g = np.random.default_rng(7)
def leaf(im, a, p, ang, L, w, c, k):  # hoja lanceolada con nervio
    n = 9; t = np.linspace(0, 1, n); s = np.sin(t * math.pi) ** .8 * w * (1 - .25 * t); d = np.array([math.cos(ang), math.sin(ang)]); o = np.array([-d[1], d[0]]); cv = np.stack([p + d * L * u + o * math.sin(u * 2) * L * .08 for u in t]); P = np.concatenate([cv + o * s[:, None], (cv - o * s[:, None])[::-1]]); Q = np.round(P * 16).astype(np.int32)
    cv2.fillPoly(a, [Q], 255, cv2.LINE_AA, 4); cv2.fillPoly(im, [Q], tuple(float(v) for v in c), cv2.LINE_AA, 4); H = np.round(np.concatenate([cv + o * s[:, None], cv[::-1]]) * 16).astype(np.int32); cv2.fillPoly(im, [H], tuple(float(min(1, v * k)) for v in c), cv2.LINE_AA, 4); cv2.polylines(im, [np.round(cv * 16).astype(np.int32)], False, tuple(float(min(1, v * 1.35)) for v in c), 1, cv2.LINE_AA, 4)
def base(c): return np.ones((S, S, 3), np.float32) * np.array(c, np.float32), np.zeros((S, S), np.uint8)
def twig(im, a, p, q, w, c): cv2.line(im, tuple(int(v) for v in p), tuple(int(v) for v in q), c, w, cv2.LINE_AA); cv2.line(a, tuple(int(v) for v in p), tuple(int(v) for v in q), 255, w, cv2.LINE_AA)
def spray(col, nb, nl, L, w, var, back):  # rama con hojas alternas
    im, a = base(col); C = np.array([S / 2, S * .97]);
    for b in sorted(range(nb), key=lambda _: g.random()):
        ang = -math.pi / 2 + (b / (nb - 1) - .5) * 2.5; ln = S * (.56 + g.random() * .32) * (1 - .22 * abs(b / (nb - 1) - .5) * 2); q = C + np.array([math.cos(ang), math.sin(ang)]) * ln * .92; twig(im, a, C, q, 5, (.11, .15, .19))
        for i in range(nl):
            u = .16 + .84 * i / nl; p = C + (q - C) * u; s = 1 if i % 2 else -1; an = ang + s * (.55 + g.random() * .55); k = .72 + .5 * g.random(); c = np.array(col) * k * (1 + (g.random(3) - .5) * var); leaf(im, a, p, an, L * (.75 + g.random() * .5) * (1.1 - .35 * u), w * (.8 + .4 * g.random()), np.clip(c if g.random() > back else c * 1.0 + .16, 0, 1), .78)
    return im, a
def pine():
    im, a = base((.10, .19, .14)); C = np.array([S / 2, S * .9]); tips = [C + np.array([math.cos(t), math.sin(t)]) * S * r for t, r in [(-1.57, .62), (-1.05, .5), (-2.1, .5), (-.5, .42), (-2.65, .42), (-1.3, .33), (-1.85, .33), (-.75, .25), (-2.4, .25)]]
    for q in tips: twig(im, a, C, q, 7, (.12, .18, .24))
    for q in tips:
        for _ in range(230): t = g.random() * 6.283; L = S * (.10 + g.random() * .09); k = .5 + g.random() * .75; c = (.09 * k, .235 * k, .155 * k); e = q + np.array([math.cos(t), math.sin(t)]) * L; o = q + (g.random(2) - .5) * 40; cv2.line(im, tuple(map(int, o)), tuple(map(int, e)), c, 2, cv2.LINE_AA); cv2.line(a, tuple(map(int, o)), tuple(map(int, e)), 255, 2, cv2.LINE_AA)
    return im, a
def palm():  # hoja de abanico: pecíolo abajo, segmentos radiales
    im, a = base((.12, .30, .24)); C = np.array([S / 2, S * .56]); twig(im, a, C, (S / 2, S), 16, (.16, .33, .30))
    for i in range(38): t = -math.pi / 2 + (i / 37 - .5) * 4.5 + (g.random() - .5) * .03; L = S * (.42 + .09 * math.cos(t + math.pi / 2)) * (.82 + .2 * g.random()); k = .7 + .5 * g.random(); leaf(im, a, C, t, L, 10.5, np.array([.12, .30, .22]) * k, .7)
    return im, a
def cell(im, a):  # extiende el color bajo el borde para que no asome un filo claro
    m = (a > 40).astype(np.float32); n = im * m[..., None]; d = m.copy()
    for s in (3, 9, 27): b = cv2.GaussianBlur(im * m[..., None], (0, 0), s); w = cv2.GaussianBlur(m, (0, 0), s); f = (d < .5) & (w > .02); n[f] = (b / (w[..., None] + 1e-6))[f]; d[f] = 1
    n[d < .5] = (im * m[..., None]).sum((0, 1)) / m.sum(); r = np.dstack([n, a / 255.]); r[:3] = r[-3:] = 0; r[:, :3] = r[:, -3:] = 0; return cv2.resize(r.astype(np.float32), (512, 512), interpolation=cv2.INTER_AREA)
A = [cell(*spray((.10, .30, .16), 7, 13, 150, 34, .25, .1)), cell(*spray((.29, .37, .33), 9, 22, 118, 11, .12, .35)), cell(*pine()), cell(*palm())]
o = np.vstack([np.hstack(A[:2]), np.hstack(A[2:])]); o = (np.clip(o, 0, 1) * 255).astype(np.uint8); cv2.imwrite(OUT + '/ramas.png', o); bg = np.full((1024, 1024, 3), 210, np.uint8); al = o[..., 3:] / 255.; cv2.imwrite(os.environ.get('SHEET', 'r.jpg'), (bg * (1 - al) + o[..., :3] * al).astype(np.uint8)); print(os.path.getsize(OUT + '/ramas.png') // 1024, 'KB')
