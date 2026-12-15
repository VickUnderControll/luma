"""Coches: genera la carrocería (src/cars.json) y su atlas (public/tex/car_<tipo>_{c,n,m}). Diseño propio, sin marcas ni matrículas.
Atlas de 1024: lateral arriba, medio techo debajo, medio frontal, media trasera y rueda. Mapa m: R = pintura, G = rugosidad, B = metal."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(__file__), '..'); N = 1024; SS = 2; M = N * SS
TYPES = {
 'hatch': dict(L=3.98, W=1.74, R=.305, sill=.24, wh=(-1.24, 1.3), top=[(-1.99, .74), (-1.8, .8), (-1.0, .98), (-.28, 1.385), (.3, 1.455), (1.3, 1.4), (1.76, 1.05), (1.9, .97), (1.99, .9)], belt=[(-1.99, .7), (-1, .9), (1.99, 1.02)], cowl=-1.0, rf=-.26, rr=1.3, rb=1.76, B=.22, C=1.02, suv=0),
 'sedan': dict(L=4.62, W=1.82, R=.32, sill=.23, wh=(-1.42, 1.34), top=[(-2.31, .72), (-2.1, .79), (-1.15, .96), (-.32, 1.375), (.25, 1.435), (.95, 1.385), (1.72, 1.07), (2.2, 1.05), (2.31, .93)], belt=[(-2.31, .68), (-1.1, .89), (2.31, 1.0)], cowl=-1.15, rf=-.3, rr=.97, rb=1.7, B=.16, C=1.0, suv=0),
 'suv': dict(L=4.38, W=1.86, R=.355, sill=.32, wh=(-1.34, 1.32), top=[(-2.19, .94), (-2.02, 1.0), (-1.2, 1.13), (-.55, 1.565), (.1, 1.645), (1.55, 1.585), (1.98, 1.2), (2.1, 1.12), (2.19, 1.04)], belt=[(-2.19, .9), (-1.2, 1.05), (2.19, 1.17)], cowl=-1.2, rf=-.53, rr=1.55, rb=1.97, B=.1, C=.98, suv=1),
}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

class Shape:
    def __init__(s, T):
        s.T = T; L = T['L']; z = np.linspace(-L / 2, L / 2, 801); px, py = zip(*T['top']); y = np.interp(z, px, py); k = np.exp(-.5 * (np.arange(-40, 41) / 13.) ** 2); k /= k.sum()
        s.z = z; s.top_ = np.convolve(np.pad(y, 40, mode='edge'), k, 'valid'); bx, by = zip(*T['belt']); b = np.convolve(np.pad(np.interp(z, bx, by), 40, mode='edge'), k, 'valid')
        cab = ss(T['cowl'] - .1, T['cowl'] + .35, z) * (1 - ss(T['rb'] - .3, T['rb'] + .02, z)); s.drop_ = .05 + .035 * cab; s.belt_ = np.minimum(b, s.top_ - s.drop_ - .012)
    top = lambda s, z: np.interp(z, s.z, s.top_)
    drop = lambda s, z: np.interp(z, s.z, s.drop_)
    belt = lambda s, z: np.interp(z, s.z, s.belt_)
    edge = lambda s, z: s.top(z) - s.drop(z)
    def plan(s, z): L = s.T['L']; return 1 - .13 * np.clip((-z - (L / 2 - .8)) / .8, 0, 1) ** 2 - .09 * np.clip((z - (L / 2 - .7)) / .7, 0, 1) ** 2
    def half(s, z, y): # semiancho a una altura
        b, si, h = s.belt(z), s.T['sill'], s.T['W'] / 2; t = np.clip((y - si) / (b - si), 0, 1); lo = np.interp(t, [0, .12, .45, .8, .93, 1], [.93, .965, .992, 1, .985, .955]); q = np.maximum(0, y - b); return h * s.plan(z) * np.where(y <= b, lo, .955 - .42 * q - .5 * q * q)
    def warp(s, a, y, zc):
        L = s.T['L']; f = np.clip((-zc - (L / 2 - .75)) / .75, 0, 1) ** 2; r = np.clip((zc - (L / 2 - .6)) / .6, 0, 1) ** 2; tv = np.clip((y - s.T['sill']) / (s.top(-L / 2) - s.T['sill']), 0, 1)
        o = lambda t, up, dn, m: np.where(t > m, up * ((t - m) / (1 - m)) ** 2, dn * ((m - t) / m) ** 2)
        return zc + f * (.30 * np.abs(a) ** 3 + o(tv, .15, .07, .4)) - r * (.19 * np.abs(a) ** 3.4 + o(tv, .07, .09, .38))
    def point(s, a, b, c):
        T = s.T; z = c * T['L'] / 2; be, si, ed = s.belt(z), T['sill'], s.edge(z); y = np.where(b < 0, si + (b + 1) * (be - si), be + b * (ed - be)); w = s.half(z, y); y = np.where(b >= 1, ed + s.drop(z) * (1 - np.abs(a) ** 2.6), y)
        return np.stack([a * w, y, s.warp(a, y, z)], -1)

def charts(T): # metros -> píxeles del atlas
    k = 1016 / T['L']; q = 366.
    return dict(side=lambda z, y: (4 + (z + T['L'] / 2) * k, 404 - y * min(k, 240)), top=lambda z, x: (4 + (z + T['L'] / 2) * k, 412 + abs(x) * 230), front=lambda x, y: (4 + abs(x) * q, 1020 - (y - .12) * q), rear=lambda x, y: (364 + abs(x) * q, 1020 - (y - .12) * q), k=k)
WH = (868, 780, 146)  # centro y radio de la rueda en el atlas

LO = '--lejos' in sys.argv  # malla ligera para los coches de lejos del pueblo; las texturas son las mismas
def mesh(T):
    s = Shape(T); C = charts(T); P, NO, UV, I = [], [], [], []
    na, nb, nc = (5, 3, 17) if LO else (13, 7, 47); A = np.linspace(-1, 1, na); Bq = np.concatenate([np.linspace(-1, 0, nb), np.linspace(0, 1, nb)[1:]]); c = np.linspace(-1, 1, nc); c = .55 * c + .45 * np.sin(c * np.pi / 2)
    faces = [('side', -1, c, Bq, lambda u, v: (-np.ones_like(u), v, u), 1), ('side', 1, c, Bq, lambda u, v: (np.ones_like(u), v, u), 0), ('top', 0, c, A, lambda u, v: (v, np.ones_like(u), u), 0), ('front', 0, A, Bq, lambda u, v: (u, v, -np.ones_like(u)), 0), ('rear', 0, A, Bq, lambda u, v: (u, v, np.ones_like(u)), 1)]
    acc = {}; tmp = []
    for name, _, U, V, f, fl in faces:
        u, v = np.meshgrid(U, V, indexing='ij'); p = s.point(*f(u, v)); nu, nv = u.shape; p = p.reshape(-1, 3); idx = []
        for i in range(nu - 1):
            for j in range(nv - 1): a = i * nv + j; b, d, e = a + 1, a + nv, a + nv + 1; idx += [(a, b, d), (b, e, d)] if fl else [(a, d, b), (b, d, e)]
        idx = np.array(idx); n = np.cross(p[idx[:, 1]] - p[idx[:, 0]], p[idx[:, 2]] - p[idx[:, 0]]); keys = [tuple(np.round(q, 4)) for q in p]
        # orientación hacia fuera comprobada contra el centro
        cen = p[idx].mean(1) - np.array([0, .7, 0]); cen[:, 2] *= .3
        if (np.sum(n * cen, 1)).sum() < 0: idx = idx[:, [0, 2, 1]]; n = -n
        for t, m in zip(idx, n):
            for q in t: acc[keys[q]] = acc.get(keys[q], 0) + m
        tmp.append((name, p, idx, keys))
    for name, p, idx, keys in tmp:
        o = len(P); ch = C[name]
        for q, k in zip(p, keys):
            n = acc[k]; P.append(q); NO.append(n / (np.linalg.norm(n) + 1e-12)); x, y, z = q; UV.append(ch(z, y) if name == 'side' else ch(z, x) if name == 'top' else ch(x, y))
        I += [tuple(t + o) for t in idx]
    def solid(prof_or_pts, tris, nrm, uv): o = len(P); P.extend(prof_or_pts); NO.extend(nrm); UV.extend(uv); I.extend([tuple(np.array(t) + o) for t in tris])
    # ruedas: perfil girado, con la cara proyectada sobre su dibujo
    R = T['R']; prof = [(0, .035), (.2, .03), (.24, .012), (.6, .02), (.64, .038), (.68, .03), (.74, .046), (.88, .044), (.97, .02), (1, -.02), (1, -.19)]; S = 28
    if LO: prof = [(0, .03), (.74, .04), (1, -.02), (1, -.19)]; S = 10
    for zc in T['wh']:
        for sd in (-1, 1):
            x0 = sd * (T['W'] / 2 * float(s.plan(np.array(zc))) - .035); pts, nr, uv, tr = [], [], [], []
            for i, (r, d) in enumerate(prof):
                a, b = prof[max(0, i - 1)], prof[min(len(prof) - 1, i + 1)]; tx, ty = (b[0] - a[0]) * R, b[1] - a[1]; l = np.hypot(tx, ty)
                for j in range(S + 1):
                    t = j / S * 2 * np.pi; co, si = np.cos(t), np.sin(t); pts.append((x0 + sd * d, R + r * R * si, zc + r * R * co)); nr.append((sd * tx / l, -ty / l * si, -ty / l * co)); rr = min(r, 1) * WH[2]; uv.append((WH[0] + rr * co, WH[1] - rr * si))
                    if i and j < S: q = i * (S + 1) + j; w = [(q, q + 1, q - S - 1), (q + 1, q - S, q - S - 1)]; tr += w if sd < 0 else [(a_, c_, b_) for a_, b_, c_ in w]
            solid(pts, tr, nr, uv)
    # bajos y pasos de rueda en negro
    bx, y0, y1, bz = T['W'] * .37, .17, T['sill'] + .4, T['wh'][1] + R * 1.17; blk = (1016, 640)
    for ax in range(3):
        for sg in (-1, 1):
            q = []; n = [0, 0, 0]; n[ax] = sg
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): w = [u, v]; w.insert(ax, sg); q.append((w[0] * bx, (y0 + y1) / 2 + w[1] * (y1 - y0) / 2, w[2] * bz))
            solid(q, [(0, 1, 2), (0, 2, 3)] if (sg > 0) == (ax != 1) else [(0, 2, 1), (0, 3, 2)], [n] * 4, [blk] * 4)
    # retrovisores
    zm = T['cowl'] + .42; ym = float(s.belt(zm)) + .09; xm = float(s.half(zm, ym)); pu = C['top'](T['cowl'] - .35, .2)
    for sd in (-1, 1):
        g, n, tr, uv = [], [], [], []
        for i in range(7):
            for j in range(13):
                t, f = i / 6 * np.pi, j / 12 * 2 * np.pi; d = np.array([np.cos(t), np.sin(t) * np.cos(f), np.sin(t) * np.sin(f)]); e = np.sign(d) * np.abs(d) ** .75; g.append((sd * (xm + .115) + e[0] * .11, ym + .03 + e[1] * .07, zm + e[2] * .05 + abs(d[0]) * .02)); n.append(d); uv.append(blk if d[2] > .72 else pu)
                if i < 6 and j < 12: q = i * 13 + j; tr += [(q, q + 1, q + 13), (q + 1, q + 14, q + 13)]
        solid(g, tr, n, uv); q = [(sd * (xm - .02), ym - .03, zm - .02), (sd * (xm + .06), ym, zm - .02), (sd * (xm + .06), ym + .02, zm + .02), (sd * (xm - .02), ym, zm + .02)]; solid(q, [(0, 1, 2), (0, 2, 3), (0, 2, 1), (0, 3, 2)], [(0, 1, 0)] * 4, [blk] * 4)
    r = lambda a, k: np.round(np.array(a, float) * k).astype(int).reshape(-1).tolist()
    uv = np.array(UV, float); uv = np.stack([uv[:, 0] / N, 1 - uv[:, 1] / N], 1)
    return dict(p=r(P, 1000), n=r(NO, 127), u=r(uv, 8192), i=np.array(I).reshape(-1).tolist()), s, C

def local(im, flt, pad): # filtra solo donde hay algo: mismo resultado, mucho más rápido
    b = im.getbbox()
    if b: b = (max(0, b[0] - pad), max(0, b[1] - pad), min(M, b[2] + pad), min(M, b[3] + pad)); im.paste(im.crop(b).filter(flt), b[:2])
    return im
grow = lambda g, k: np.asarray(local(Image.fromarray((g * 255).astype('uint8')), ImageFilter.MaxFilter(k), k), np.float32) / 255

class Atlas:
    def __init__(s): s.c = np.ones((M, M, 3), np.float32); s.m = np.zeros((M, M, 3), np.float32); s.m[..., 0] = 1; s.m[..., 1] = .3; s.h = np.zeros((M, M), np.float32); s.a = np.ones((M, M), np.float32)
    def mask(s, polys, blur=0, line=0, ell=None):
        im = Image.new('L', (M, M), 0); d = ImageDraw.Draw(im)
        for p in polys:
            q = [(x * SS, y * SS) for x, y in p]
            if line: d.line(q, fill=255, width=max(1, round(line * SS)), joint='curve')
            else: d.polygon(q, fill=255)
        for cx, cy, r in ell or []: d.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], fill=255)
        if blur: im = local(im, ImageFilter.GaussianBlur(blur * SS), int(blur * SS * 4) + 2)
        return np.asarray(im, np.float32) / 255
    def put(s, k, col=None, paint=None, rough=None, metal=None, h=None):
        ys, xs = np.flatnonzero(k.any(1)), np.flatnonzero(k.any(0))
        if not len(ys): return
        q = np.s_[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]; k = k[q]
        if col is not None: s.c[q] = s.c[q] * (1 - k[..., None]) + np.array(col, np.float32) * k[..., None]
        for i, v in enumerate((paint, rough, metal)):
            if v is not None: w = v[q] if isinstance(v, np.ndarray) else v; s.m[q + (i,)] = s.m[q + (i,)] * (1 - k) + w * k
        if h is not None: s.h[q] += k * h
BLK, RUB, GLS = (.035, .036, .04), (.07, .07, .073), (.05, .058, .064)

def paint(T, s, C, seed):
    A = Atlas(); rng = np.random.default_rng(seed); S, Tp, F, B, L, hw = C['side'], C['top'], C['front'], C['rear'], T['L'], T['W'] / 2; suv = T['suv']; H = lambda pts, f: [f(*p) for p in pts]; seam = lambda pts, f, w=1.5: (A.put(A.mask([H(pts, f)], line=w + 1.4, blur=.6), (.3, .3, .3), h=-.5), A.put(A.mask([H(pts, f)], line=w), BLK, 0, .8, h=-1.2))
    rr = lambda x0, y0, x1, y1, r=.02: [(x0 + r, y0), (x1 - r, y0), (x1, y0 + r), (x1, y1 - r), (x1 - r, y1), (x0 + r, y1), (x0, y1 - r), (x0, y0 + r)]
    si, R = T['sill'], T['R']; zz = np.linspace(-L / 2, L / 2, 260); be = s.belt(zz); zB, zC = T['B'], T['C']; w1, w2 = T['wh']
    # arista del hombro y pliegue bajo de las puertas
    yy = np.linspace(0, 1.7, 5); A.h += 2.2 * A.mask([[S(z, b - .1) for z, b in zip(zz, be)] + [S(z, b - .3) for z, b in list(zip(zz, be))[::-1]]], blur=9) + 1.6 * A.mask([[S(z, si + .1) for z in zz] + [S(z, si + .26) for z in zz[::-1]]], blur=7)
    # ventanillas
    lim = np.array([min(s.edge(q) for q in np.linspace(z - .1, z + .1, 9)) for z in zz]) - .045; low = be + .022; ok = (lim > low + .02) & (zz > T['cowl']) & (zz < T['rb'])
    W = [S(z, y) for z, y in zip(zz[ok], low[ok])] + [S(z, y) for z, y in zip(zz[ok][::-1], lim[ok][::-1])]; g = A.mask([W]); seal = grow(g, 9)
    A.put(seal, BLK, 0, .45, 0, h=-.6); A.put(g, GLS, 0, .08, .1, h=-1.2)
    for z in ((-.12 + zB) if not suv else zB - .28, zB + .62): # reposacabezas en sombra tras el cristal
        q = A.mask([H(rr(z - .13, be.mean() - .1, z + .11, be.mean() + .13, .05), S), H(rr(z - .07, be.mean() + .15, z + .07, be.mean() + .3, .045), S)], blur=1.2) * g; A.put(q * .8, (.105, .105, .1))
    A.put(A.mask([[S(z, y) for z, y in zip(zz[ok], low[ok] + .16)] + [S(z, y) for z, y in zip(zz[ok][::-1], lim[ok][::-1] - .0)]], blur=10) * g * .35, (.16, .19, .22)) # claridad del otro lado
    for z, w in ((zB, .075), (zC, .05)): A.put(A.mask([[S(z - w / 2, .8), S(z + w / 2, .8), S(z + w / 2 - .03, 1.7), S(z - w / 2 - .03, 1.7)]]) * seal, BLK, 0, .25, h=.8)
    if not suv or T['L'] < 4.5: # montante trasero en color
        z = zC + .32; q = A.mask([[S(z, .8), S(z + .12, .8), S(z + .02, 1.7), S(z - .12, 1.7)]]) * seal; A.put(q, (1, 1, 1), 1, .3, 0, h=1.2)
    # puertas, tiradores, tapa del depósito
    b_ = lambda z: float(s.belt(z)); za = T['cowl'] + .2
    seam([(za + .1, b_(za) + .02), (za, b_(za) - .08), (za - .02, si + .32), (za + .05, si + .11), (zB, si + .1), (zB, b_(zB) + .02)], S); d1 = w2 - R * 1.24
    seam([(zB, si + .1), (d1 - .03, si + .1), (d1 + .0, R + .12), (d1 + .1, R + .3), (min(zC + .06, w2), b_(zC) - .1), (min(zC + .04, w2), b_(zC) + .02)], S)
    for z in (zB - .2, zC - .17): y = b_(z) - .1; A.put(A.mask([H(rr(z - .1, y - .025, z + .08, y + .025, .02), S)], blur=1), (.55, .55, .55), h=-1.5); A.put(A.mask([H(rr(z - .1, y - .004, z + .09, y + .02, .01), S)], blur=.5), (1, 1, 1), 1, .25, h=2.5)
    seam(rr(w2 + .12, b_(w2) - .28, w2 + .28, b_(w2) - .12, .03) + [(w2 + .14, b_(w2) - .28)], S, 1); seam([(-L / 2 + .55, b_(-L / 2 + .55) - .01), (za - .02, b_(za) - .02)], S, 1.2); seam([(w1 - R * 1.2, R + .22), (-L / 2 + .5, b_(-L / 2 + .5) - .22)], S); seam([(w2 + R * 1.2, R + .22), (L / 2 - .42, b_(L / 2 - .4) - .3)], S)
    # plástico inferior y pasos de rueda
    A.put(A.mask([[S(-L / 2, 0), S(L / 2, 0), S(L / 2, si + (.13 if suv else .055)), S(-L / 2, si + (.13 if suv else .055))]]), RUB, 0, .75, 0, h=1)
    k = C['k']; ky = min(k, 240)
    for w in (w1, w2):
        cx, cy = S(w, R); im = Image.new('L', (M, M)); d = ImageDraw.Draw(im); ell = lambda r, f: d.ellipse([(cx - r * k) * SS, (cy - r * ky) * SS, (cx + r * k) * SS, (cy + r * ky) * SS], fill=f); arr = lambda b=0: np.asarray(im.filter(ImageFilter.GaussianBlur(b)) if b else im, np.float32) / 255
        ell(R * 1.3, 255); ell(R * 1.16, 0); A.h += 1.5 * arr(4)
        if suv: im.paste(0, (0, 0, M, M)); ell(R * 1.33, 255); im.paste(0, (0, 402 * SS, M, M)); A.put(arr(), RUB, 0, .75, 0, h=1.5)
        im.paste(0, (0, 0, M, M)); ell(R * 1.19, 255); im.paste(0, (0, 408 * SS, M, M)); A.put(arr(), BLK, 0, .8); im.paste(0, (0, 0, M, M)); ell(R * 1.15, 255); im.paste(0, (0, 408 * SS, M, M)); A.a *= 1 - arr()
    # ---- techo, capó y lunas
    ww = lambda z: np.asarray(s.half(z, s.edge(z)))
    def screen(z0, z1, k0, k1):
        q = np.linspace(z0, z1, 24); p = [Tp(z, 0) for z in q] + [Tp(z, ww(z) * lerp_(k0, k1, (z - z0) / (z1 - z0))) for z in q[::-1]]; g = A.mask([p]); o = grow(g, 13); A.put(o, BLK, 0, .35, 0, h=-.5); A.put(g, GLS, 0, .08, .1, h=-.4); return g
    lerp_ = lambda a, b, t: a + (b - a) * t
    g = screen(T['cowl'] + .05, T['rf'] - .01, .93, .93); A.put(A.mask([[Tp(T['cowl'] + .3, 0), Tp(T['rf'], 0), Tp(T['rf'], .7), Tp(T['cowl'] + .3, .7)]], blur=16) * g * .5, (.15, .17, .19)); A.put(A.mask([H(rr(T['cowl'] + .18, .1, T['cowl'] + .36, .62, .06), Tp)], blur=5) * g * .7, (.13, .13, .13))
    A.put(A.mask([H([(T['cowl'] - .06, 0), (T['cowl'] + .07, 0), (T['cowl'] + .07, hw), (T['cowl'] - .03, hw)], Tp)]), BLK, 0, .7, h=-1); A.put(A.mask([H([(T['cowl'] + .04, .02), (T['cowl'] + .12, .55)], Tp)], line=2.5), (.02, .02, .02), 0, .5, h=2)
    g = screen(T['rr'] + .05, T['rb'] - .03, .86, .86)
    for x in np.arange(.06, .55, .055): pass
    for z in np.linspace(T['rr'] + .12, T['rb'] - .08, 8): A.put(A.mask([H([(z, 0), (z, .52)], Tp)], line=.8) * g * .5, (.2, .12, .08))
    seam([(-L / 2 + .05, hw * .7), (-L / 2 + .2, hw * .74), (T['cowl'] - .3, hw * .84), (T['cowl'] - .05, hw * .86)], Tp); A.h += 2 * A.mask([H([(-L / 2 + .15, .3), (T['cowl'], .42), (T['cowl'], .52), (-L / 2 + .15, .4)], Tp)], blur=5)
    seam([(T['rf'] + .06, hw * .67), (T['rr'] - .02, hw * .67)], Tp, 1.8); A.put(A.mask([], ell=[(*Tp(T['rr'] - .12, 0), 4)]), BLK, 0, .5, h=2)
    if suv: A.put(A.mask([H([(T['rf'] + .1, hw * .7), (T['rr'] - .1, hw * .7)], Tp)], line=7), (.5, .5, .5), 0, .35, .8, h=4)
    if T['rb'] < L / 2 - .5: seam([(T['rb'] + .02, hw * .82), (L / 2, hw * .8)], Tp)
    seam([(T['rb'] + .03, 0), (T['rb'] + .02, hw * .82)], Tp) if T['rb'] < L / 2 - .5 else None
    # ---- frontal
    yt = float(s.edge(-L / 2)); yb = si; X = hw * .87
    A.put(A.mask([H([(0, .1), (1, .1), (1, yb + .09), (0, yb + .09)], F)]), RUB, 0, .75, h=.5)
    gr = [(0, yt - .13), (X * .5, yt - .12), (X * .56, yt - .17), (X * .5, yt - .25), (0, yt - .26)]; A.put(A.mask([H([(x * 1.03, y + (.012 if y > yt - .2 else -.012)) for x, y in gr], F)]), (.62, .63, .64), 0, .18, .95, h=1.5); A.put(A.mask([H(gr, F)]), BLK, 0, .5, 0, h=-3)
    for y in np.arange(yt - .245, yt - .125, .026): A.put(A.mask([H([(0, y), (X * .52, y)], F)], line=2.6) * A.mask([H(gr, F)]), (.17, .17, .175), 0, .3, .5, h=2.5)
    A.put(A.mask([], ell=[(*F(0, yt - .19), 13)]), (.75, .76, .78), 0, .12, 1, h=3); A.put(A.mask([], ell=[(*F(0, yt - .19), 9)]), (.3, .31, .33), 0, .2, 1, h=-2)
    lo = [(0, yb + .13), (X * .62, yb + .13), (X * .7, yb + .2), (X * .62, yb + .27), (0, yb + .27)]; A.put(A.mask([H(lo, F)]), BLK, 0, .7, h=-3)
    for y in np.arange(yb + .15, yb + .27, .03): A.put(A.mask([H([(0, y), (X * .64, y)], F)], line=2) * A.mask([H(lo, F)]), (.12, .12, .12), h=1.5)
    A.put(A.mask([H(rr(X * .76, yb + .14, X * .98, yb + .26, .03), F)]), BLK, 0, .5, h=-2); A.put(A.mask([], ell=[(*F(X * .86, yb + .2), 14)]), (.33, .34, .35), 0, .1, .6, h=2); A.put(A.mask([], ell=[(*F(X * .86, yb + .2), 6)], blur=1), (.8, .8, .8))
    A.put(A.mask([H(rr(-.01, yb + .285, .27, yb + .39, .008), F)]), (.16, .16, .165), 0, .5, h=1); seam([(0, yt - .035), (X * .8, yt - .045), (X * 1.2, yt - .04)], F)
    def lamp(p, f, red):
        m = A.mask([H(p, f)]); o = grow(m, 9); A.put(o, BLK, 0, .5, 0, h=-1.5); A.put(m, (.36, .02, .02) if red else (.36, .38, .4), 0, .05, .15 if red else .55, h=1.5); return m
    hl = [(X * .6, yt - .17), (X * .66, yt - .095), (X * 1.3, yt - .03), (X * 1.3, yt - .15), (X * .85, yt - .215)]; m = lamp(hl, F, 0)
    for x, r in ((X * .74, 19), (X * .93, 21)): A.put(A.mask([], ell=[(*F(x, yt - .142 + (x - X * .74) * .12), r)]) * m, (.1, .11, .12), 0, .05, .6, h=-1); A.put(A.mask([], ell=[(*F(x, yt - .142 + (x - X * .74) * .12), r * .62)], blur=1.5) * m, (.62, .64, .67), 0, .08, .6, h=1)
    A.put(A.mask([H([(X * .62, yt - .185), (X * .87, yt - .2), (X * 1.3, yt - .14)], F)], line=4) * m, (.97, .97, .95), 0, .2, 0)
    yk = float(s.edge(-L / 2 + .3)); z0 = -L / 2; lat = [(z0, yt - .1), (z0 + .36, yt - .06), (z0 + .8, yk - .035), (z0 + .6, yt - .11), (z0 + .4, yt - .193), (z0, yt - .215)]; m = lamp(lat, S, 0); A.put(A.mask([H([(z0, yt - .19), (z0 + .38, yt - .17), (z0 + .62, yt - .085)], S)], line=3) * m, (.95, .95, .93), 0, .2, 0); A.put(A.mask([H(rr(z0 + .45, yt - .12, z0 + .55, yt - .075, .015), S)], blur=1.5) * m * .8, (.6, .27, .07))
    # ---- trasera
    q = np.s_[636 * SS:, 330 * SS:712 * SS]; A.c[q] = 1; A.m[q] = (1, .3, 0); A.h[q] = 0
    yt = float(s.edge(L / 2)); X = hw * .91
    A.put(A.mask([H([(0, .1), (1, .1), (1, yb + .14), (0, yb + .14)], B)]), RUB, 0, .75, h=.5); seam([(0, yb + .33), (X * .72, yb + .34), (X * .82, yb + .44), (X * .8, yt)], B); seam([(X * .82, yb + .4), (X * 1.2, yb + .38)], B)
    A.put(A.mask([H(rr(-.01, yb + .4, .3, yb + .53, .015), B)], blur=.6), (.4, .4, .4), 0, .6, h=-3); A.put(A.mask([H(rr(-.01, yb + .415, .265, yb + .52, .006), B)]), (.2, .2, .205), 0, .5, h=1.5); A.put(A.mask([H(rr(-.01, yb + .545, .33, yb + .565, .005), B)]), (.7, .7, .72), 0, .15, 1, h=2)
    A.put(A.mask([], ell=[(*B(0, yt - .1), 12)]), (.75, .76, .78), 0, .12, 1, h=3); A.put(A.mask([H(rr(X * .7, yb + .17, X * .92, yb + .205, .008), B)]), (.42, .015, .015), 0, .1, 0, h=1)
    tl = [(X * .56, yt - .06), (X * .62, yt - .015), (X * 1.3, yt + .02), (X * 1.3, yt - .24), (X * .86, yt - .22)]; m = lamp(tl, B, 1)
    A.put(A.mask([H([(X * .62, yt - .055), (X * .9, yt - .035), (X * .9, yt - .15), (X * .78, yt - .15)], B)], blur=1) * m, (.62, .03, .025), 0, .06, .1, h=1); A.put(A.mask([H(rr(X * .82, yt - .2, X * .99, yt - .165, .01), B)], blur=.8) * m, (.8, .78, .74), 0, .06, .4); A.put(A.mask([H([(X * .6, yt - .04), (X * 1.3, yt - .005)], B)], line=4, blur=.7) * m, (.85, .1, .07))
    z1 = L / 2; yk = float(s.edge(z1 - .2)); lat = [(z1, yt + .01), (z1 - .28, min(yk, yt + .06)), (z1 - .42, yt - .02), (z1 - .3, yt - .17), (z1, yt - .22)]; m = lamp(lat, S, 1); A.put(A.mask([H([(z1, yt - .03), (z1 - .36, yt - .02)], S)], line=4, blur=.7) * m, (.8, .09, .06))
    # ---- rueda
    cx, cy, r = WH; A.put(A.mask([[(712, 632), (1024, 632), (1024, 1024), (712, 1024)]]), (.012, .012, .013), 0, .95, 0); A.put(A.mask([], ell=[(cx, cy, r)]), (.075, .074, .072), 0, .85, 0)
    for q in (.96, .9, .82, .72): A.put(A.mask([[(cx + r * q * np.cos(t), cy + r * q * np.sin(t)) for t in np.linspace(0, 6.284, 90)]], line=1.6), (.1, .1, .098), h=-1.5)
    A.put(A.mask([], ell=[(cx, cy, r * .66)]), (.66, .67, .69), 0, .26, .9, h=2); A.put(A.mask([], ell=[(cx, cy, r * .61)]), (.022, .022, .024), 0, .8, 0, h=-3); A.put(A.mask([], ell=[(cx, cy, r * .4)]), (.14, .13, .125), 0, .5, .7)
    n = 5 if suv else 7 if T['L'] > 4.5 else 5; sp = []
    for i in range(n):
        for o in ((-.17, .17) if n == 5 else (0,)):
            t = i / n * 2 * np.pi - np.pi / 2; q = lambda rr_, a: (cx + r * rr_ * np.cos(t + a), cy + r * rr_ * np.sin(t + a)); w0, w1_ = (.17, .065) if n == 5 else (.3, .1); sp.append([q(.13, -.5), q(.35, o - w0), q(.625, o * 1.25 - w1_), q(.625, o * 1.25 + w1_), q(.35, o + w0), q(.13, .5)])
    m = A.mask(sp); A.put(m, (.68, .69, .71), 0, .24, .9, h=4); A.put(A.mask([], ell=[(cx, cy, r * .16)]), (.62, .63, .65), 0, .25, .9, h=2); A.put(A.mask([], ell=[(cx, cy, r * .085)]), (.08, .08, .085), 0, .3, .3, h=-1)
    for i in range(5): t = i / 5 * 6.283 + .3; A.put(A.mask([], ell=[(cx + r * .122 * np.cos(t), cy + r * .122 * np.sin(t), 2.6)]), (.05, .05, .05), h=-2)
    # ---- polvo de la calle, más abajo, y un poco por encima
    f = np.fft.fftfreq(M) * M; rad = np.hypot(*np.meshgrid(f, f)); rad[0, 0] = 1; nz = np.fft.ifft2(np.fft.fft2(rng.standard_normal((M, M))) * rad ** -1.1 * (rad > 3)).real; nz = np.clip(nz / nz.std() / 4 + .5, 0, 1).astype(np.float32); py = np.arange(M)[:, None] / SS; du = np.zeros((M, M), np.float32)
    lowd = lambda y: (1 - ss(si - .05, si + .55, y)); sd = py < 408; du += sd * lowd((404 - py) / ky) * (.25 + .75 * nz) * .62; fr = (py >= 636) & (np.arange(M)[None] / SS < 712); du += fr * lowd((1020 - py) / 366 + .12) * (.25 + .75 * nz) * .55; du += ((py >= 408) & (py < 636)) * nz ** 2 * .16; wh = A.mask([], ell=[(cx, cy, r)]); du += wh * (.12 + .3 * nz)
    du = np.clip(du, 0, .8); glass = (A.m[..., 1] < .09); du = np.where(glass, du * .35 + .02 * nz, du).astype(np.float32); A.put(du, (.5, .44, .36), None, .85, 0); A.m[..., 0] *= 1 - du * .85
    for X_ in (A.c, A.m, A.h): e = 4 * SS; y = 636 * SS; X_[y:, :e] = X_[y:, e:2 * e][:, ::-1]; X_[y:, 360 * SS:364 * SS] = X_[y:, 364 * SS:368 * SS][:, ::-1]; X_[408 * SS:412 * SS] = X_[412 * SS:416 * SS][::-1]
    dn = lambda a: a.reshape(N, SS, N, SS, -1).mean((1, 3)); c, m, h, al = dn(A.c), dn(A.m), dn(A.h[..., None])[..., 0], dn(A.a[..., None])
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; n = np.dstack([-gx, gy, np.ones_like(h) * 1.6]); n /= np.linalg.norm(n, axis=2, keepdims=True); I8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    return I8(np.dstack([c, al])), I8(n * .5 + .5), I8(m)

def one(a):
    i, k = a; T = TYPES[k]; g, s, C = mesh(T); c, n, m = paint(T, s, C, 5 + i); D = os.path.join(ROOT, 'public', 'tex', f'car_{k}')
    c.save(D + '_c.webp', quality=88, alpha_quality=95); n.save(D + '_n.jpg', quality=90, subsampling=0); m.save(D + '_m.jpg', quality=90, subsampling=0); print(k, len(g['p']) // 3, 'vertices', len(g['i']) // 3, 'triangulos'); return k, g

if __name__ == '__main__' and LO:
    json.dump({k: mesh(T)[0] for k, T in TYPES.items()}, open(os.path.join(ROOT, 'src', 'cars_lo.json'), 'w'), separators=(',', ':'))
elif __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(3) as p: out = dict(p.map(one, enumerate(TYPES)))
    json.dump(out, open(os.path.join(ROOT, 'src', 'cars.json'), 'w'), separators=(',', ':'))
