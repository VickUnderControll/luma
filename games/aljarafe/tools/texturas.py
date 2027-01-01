"""Prepara las texturas del mundo a partir de material CC0/MIT (ver docs/FUENTES.md).
Uso: python3 tools/texturas.py <carpeta con env/, ez/ y t3/ desempaquetados>   ->  public/t/*.webp"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC = sys.argv[1]; OUT = 'public/t'; os.makedirs(OUT, exist_ok=True); solo = sys.argv[2:]
E = SRC + '/env/package/asset/'; Z = SRC + '/ez/package/src/lib/assets/'; T = SRC + '/t3/Terrain3D-main/project/demo/assets/textures/'
N = 1024
def im(p, s=N, mode='RGB'): return np.asarray(Image.open(p).convert(mode).resize((s, s), Image.LANCZOS)).astype(np.float32) / 255
def save(a, n, q=84, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=5, **k); print(n, os.path.getsize(f'{OUT}/{n}.webp') // 1024, 'KB')
def lum(a): return (a[..., :3] * [.3, .59, .11]).sum(-1, keepdims=True)
def tint(a, c, k=1., g=1.):
    """lleva el color medio hacia c conservando el detalle"""
    c = np.array(c, np.float32); l = lum(a); m = l.mean(); d = (l / m) ** g; return a * (1 - k) + np.clip(d * c, 0, 1) * k
def pack(nor, rough, ao=None):
    o = np.zeros((*nor.shape[:2], 3), np.float32); o[..., 0] = nor[..., 0]; o[..., 1] = nor[..., 1]; o[..., 2] = rough[..., 0]; return o
def per_noise(s, f, seed, oct=4):
    r = np.random.default_rng(seed); out = np.zeros((s, s), np.float32); amp = 1; tot = 0
    for o in range(oct):
        g = r.random((f, f)).astype(np.float32); u = np.arange(s) * f / s; i = u.astype(int); t = u - i; t = t * t * (3 - 2 * t); j = (i + 1) % f
        a = g[np.ix_(i, i)]; b = g[np.ix_(i, j)]; c = g[np.ix_(j, i)]; d = g[np.ix_(j, j)]; tx = t[None, :]; ty = t[:, None]
        out += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty); tot += amp; amp *= .55; f *= 2
    return out / tot
def wrap_paste(base, spr, x, y):
    w, h = base.size
    for dx in (-w, 0, w):
        for dy in (-h, 0, h):
            if x + dx < w and x + dx + spr.width > 0 and y + dy < h and y + dy + spr.height > 0: base.alpha_composite(spr, (max(0, x + dx), max(0, y + dy)), (max(0, -x - dx), max(0, -y - dy))) if (x + dx >= 0 and y + dy >= 0) or True else None

def leaf_cut(kind):
    a = Image.open(Z + f'leaves/{kind}_color.png').convert('RGBA'); return a
def suelo():
    g = im(T + 'ground037_alb_ht.png'); gn = im(T + 'ground037_nrm_rgh.png', mode='RGBA'); gr = gn[..., 3:4]
    var = per_noise(N, 6, 3)[..., None]
    save(tint(g, [.235, .265, .10], .7, 1.5) * (.82 + .36 * var), 's0a'); save(pack(gn, gr), 's0n', 90)
    d = tint(g, [.47, .37, .2], .9, 1.35); save(d * (.88 + .24 * var), 's1a'); save(pack(gn, gr), 's1n', 90)
    f = E + 'forrest_ground_03_2k_jpg/forrest_ground_03_'; a = im(f + 'diff_2k.jpg') * (.6 + .4 * im(f + 'AO_2k.jpg')); save(tint(a, [.50, .36, .225], .5), 's2a'); save(pack(im(f + 'nor_2k.jpg'), im(f + 'rough_2k.jpg')), 's2n', 90)
    f = E + 'sandstone_cracks_2k_jpg/sandstone_cracks_'; a = im(f + 'diff_2k.jpg') * (.55 + .45 * im(f + 'AO_2k.jpg')); save(tint(a, [.77, .575, .315], .55), 's3a'); save(pack(im(f + 'nor_2k.jpg'), im(f + 'rough_2k.jpg')), 's3n', 90)
    f = E + 'forrest_ground_03_2k_jpg/forrest_ground_03_'; r5 = E + 'rock_05_2k_jpg/rock_05_'; a = im(r5 + 'diff_2k.jpg') * (.5 + .5 * im(r5 + 'ao_2k.jpg')); save(tint(a, [.33, .225, .145], .75, 1.15), 's4a'); n = im(r5 + 'nor_2k.jpg'); n[..., :2] = .5 + (n[..., :2] - .5) * 1.25; save(pack(n, np.full((N, N, 1), .92, np.float32)), 's4n', 90)
    f = E + 'mossy_rock_2k_jpg/mossy_rock_'; a = im(f + 'diff_2k.jpg') * (.5 + .5 * im(f + 'ao_2k.jpg')); save(tint(a, [.46, .40, .30], .6), 's5a'); save(pack(im(f + 'nor_2k.jpg'), im(f + 'rough_2k.jpg')), 's5n', 90)
    # hojarasca: hojas secas sueltas sobre tierra, repetible
    f = E + 'forrest_ground_03_2k_jpg/forrest_ground_03_'; b = tint(im(f + 'diff_2k.jpg'), [.27, .2, .13], .8); base = Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)).convert('RGBA'); hgt = Image.new('RGBA', (N, N), (60, 60, 60, 255)); rnd = random.Random(5)
    asp = leaf_cut('aspen'); oak = leaf_cut('oak'); ash = leaf_cut('ash')
    for i in range(1500):
        s = rnd.choice([asp, oak, ash, ash]); w = rnd.randint(110, 260); x = rnd.randint(150, 800 - 60); y = rnd.randint(60, 700); c = s.crop((x, y, x + w, y + w))
        A = np.asarray(c).astype(np.float32) / 255
        if A[..., 3].mean() < .12: continue
        # máscara redonda para que el corte no se note
        yy, xx = np.mgrid[0:w, 0:w]; rr = np.hypot(xx - w / 2, yy - w / 2) / (w / 2); m = np.clip((1 - rr) * 6, 0, 1); col = [[.46, .30, .15], [.36, .23, .12], [.55, .41, .22], [.30, .21, .12], [.42, .36, .18]][rnd.randrange(5)]
        rgb = tint(A[..., :3], col, .92) * rnd.uniform(.65, 1.15) * .85; o = np.dstack([rgb, A[..., 3] * m]); z = rnd.uniform(.3, .62); sp = Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).resize((int(w * z),) * 2, Image.LANCZOS).rotate(rnd.uniform(0, 360), expand=True, resample=Image.BICUBIC)
        x, y = rnd.randrange(N), rnd.randrange(N); al = np.asarray(sp)[..., 3]; sh = Image.fromarray(np.dstack([np.zeros((*al.shape, 3), np.uint8), (al * .5).astype(np.uint8)])).filter(ImageFilter.GaussianBlur(2)); wrap_paste(base, sh, x + 3, y + 3); wrap_paste(base, sp, x, y)
        hv = min(255, 70 + i // 9); wrap_paste(hgt, Image.fromarray(np.dstack([np.full((*al.shape, 3), hv, np.uint8), al])), x, y)
    a = np.asarray(base.convert('RGB')).astype(np.float32) / 255; save(a, 's6a'); h = np.asarray(hgt.convert('L').filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255 + lum(a)[..., 0] * .35
    nx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * 3; ny = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 3; l = np.sqrt(nx * nx + ny * ny + 1); save(np.dstack([nx / l * .5 + .5, .5 - ny / l * .5, np.full((N, N), .85)]), 's6n', 90)
    f = E + 'sandstone_cracks_2k_jpg/sandstone_cracks_'; a = im(f + 'diff_2k.jpg'); save(tint(a, [.29, .235, .165], .9, .7), 's7a'); n = im(f + 'nor_2k.jpg'); save(pack(n, np.full((N, N, 1), .45, np.float32) + .25 * per_noise(N, 8, 9)[..., None]), 's7n', 90)
def corteza():
    for n, c, k in [('oak', [.175, .15, .12], .7), ('pine', None, 0), ('willow', [.30, .275, .235], .6)]:
        p = Z + f'bark/{n}_'; a = im(p + 'color_1k.jpg', 1024) * (.5 + .5 * im(p + 'ao_1k.jpg', 1024)); a = tint(a, c, k) if c else a; save(a, f'c_{n}', 80); save(pack(im(p + 'normal_1k.jpg', 1024), im(p + 'roughness_1k.jpg', 1024)), f'c_{n}n', 86)
def materiales():
    W = E + 'Wood027_2K-JPG/Wood027_2K_'; save(im(W + 'Color.jpg', 1024), 'm_nogal', 86); save(pack(im(W + 'Normal.jpg', 1024), im(W + 'Roughness.jpg', 1024)), 'm_nogaln', 86)
    F = E + 'Fabric026_2K-JPG/Fabric026_2K_'; a = im(F + 'Color.jpg', 1024); save(np.repeat(lum(a) / lum(a).mean() * .5, 3, -1), 'm_tela', 80); save(pack(im(F + 'Normal.jpg', 1024), im(F + 'Roughness.jpg', 1024)), 'm_telan', 86)
    M = E + 'Metal009_2K-JPG/Metal009_2K_'; save(pack(im(M + 'Normal.jpg', 512), im(M + 'Roughness.jpg', 512)), 'm_metaln', 86)
    P = E + 'brown_planks_04_2k_jpg/brown_planks_04_'; save(im(P + 'diff_2k.jpg', 1024) * (.5 + .5 * im(P + 'ao_2k.jpg', 1024)), 'm_tabla', 80); save(pack(im(P + 'nor_2k.jpg', 1024), im(P + 'rough_2k.jpg', 1024)), 'm_tablan', 84)

# ───────── Follaje: atlas 4x4 de 512 ─────────
C = 512; S2 = 2
def lay(w=C * S2): return Image.new('RGBA', (w, w), (0, 0, 0, 0))
def recolor(s, col, k=.85, g=1.): A = np.asarray(s).astype(np.float32) / 255; a = A[..., 3:]; l = lum(A); m = (l * a).sum() / max(1, a.sum()); rgb = A[..., :3] * (1 - k) + np.clip((l / m) ** g * np.array(col, np.float32), 0, 1) * k; return Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255).astype(np.uint8))
def shade(s, f): A = np.asarray(s).astype(np.float32); A[..., :3] *= f; return Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
def ramo(spr, n, sc, spread, seed, R=None):
    """racimo tupido de ramillas: las del fondo más oscuras"""
    rnd = random.Random(seed); o = lay(); W = o.width; bb = spr.getbbox(); spr = spr.crop(bb)
    for i in range(n):
        t = i / max(1, n - 1); z = rnd.uniform(*sc) * W / spr.height; s = spr.resize((max(1, int(spr.width * z)), max(1, int(spr.height * z))), Image.LANCZOS); a = rnd.uniform(-spread, spread) if R is None else R(i, n, rnd)
        cv = Image.new('RGBA', (s.height * 2,) * 2, (0, 0, 0, 0)); cv.alpha_composite(s, (s.height - s.width // 2, 0)); cv = cv.rotate(a, resample=Image.BICUBIC); cv = shade(cv, .42 + .62 * t); bx, by = W // 2 + int(rnd.uniform(-.1, .1) * W), int(W * rnd.uniform(.72, .97)); o.alpha_composite(cv, (max(0, bx - s.height), max(0, by - s.height)), (max(0, s.height - bx), max(0, s.height - by)))
    return o
def lanza(d, x, y, a, L, w, c, c2, bend=0.):
    """hoja lanceolada con nervio"""
    P, Q = [], []; n = 9
    for i in range(n + 1):
        t = i / n; aa = a + bend * t; cx = x + math.sin(aa) * L * t; cy = y - math.cos(aa) * L * t; ww = w * math.sin(math.pi * min(1, t * .93 + .05)) ** .8; P.append((cx + math.cos(aa) * ww, cy + math.sin(aa) * ww)); Q.append((cx - math.cos(aa) * ww, cy - math.sin(aa) * ww))
    mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(P, Q)]; d.polygon(P + Q[::-1], fill=c); d.polygon(P + mid[::-1], fill=c2); d.line(mid, fill=tuple(min(255, int(v * 1.3)) for v in c2[:3]) + (255,), width=max(1, int(w * .16)))
def rgb(c, f=1.): return tuple(int(min(1, max(0, v * f)) * 255) for v in c) + (255,)
def vara(col, colb, n, L, w, seed, tall=.95, opp=True, twig=(.32, .27, .2), flores=None, ramas=5):
    rnd = random.Random(seed); o = lay(); d = ImageDraw.Draw(o); W = o.width
    for r in range(ramas):
        t = r / max(1, ramas - 1); f = .5 + .6 * t; a0 = rnd.uniform(-.75, .75) * (1 - .3 * t); x, y = W / 2 + rnd.uniform(-.03, .03) * W, W * .985; ln = W * tall * rnd.uniform(.72, 1) * math.cos(a0 * .8); pts = []; a = a0 * .55
        for i in range(n + 1): pts.append((x, y, a)); a += rnd.uniform(-.05, .05) + a0 * .09; x += math.sin(a) * ln / n; y -= math.cos(a) * ln / n
        d.line([(p[0], p[1]) for p in pts], fill=rgb(twig, f), width=int(W * .006) + 1)
        for i, (px, py, pa) in enumerate(pts):
            if i < 2: continue
            for s in ((-1, 1) if opp else (rnd.choice((-1, 1)),)):
                k = rnd.uniform(.75, 1.2); cc = col if rnd.random() < .62 else colb; lanza(d, px, py, pa + s * rnd.uniform(.5, 1.05), L * W * k * (1.08 - .5 * i / n), w * W * k, rgb(cc, f * rnd.uniform(.82, 1.12)), rgb(cc, f * rnd.uniform(.95, 1.25)), rnd.uniform(-.25, .25))
        lanza(d, *pts[-1][:2], pts[-1][2], L * W, w * W, rgb(col, f), rgb(col, f * 1.2))
        if flores and t > .35:
            for q in range(rnd.randint(*flores[1])):
                px, py, _ = pts[rnd.randint(n // 2, n)]; flores[0](d, px + rnd.uniform(-.05, .05) * W, py + rnd.uniform(-.05, .05) * W, W, rnd)
    return o
def f_jara(d, x, y, W, r):
    R = W * r.uniform(.032, .044); a = r.random() * 6
    for i in range(5): b = a + i * 1.2566; d.ellipse([x + math.cos(b) * R * .6 - R * .62, y + math.sin(b) * R * .6 - R * .62, x + math.cos(b) * R * .6 + R * .62, y + math.sin(b) * R * .6 + R * .62], fill=rgb((.93, .92, .88), r.uniform(.88, 1.05)))
    for i in range(5): b = a + i * 1.2566; q = R * .16; d.ellipse([x + math.cos(b) * R * .42 - q, y + math.sin(b) * R * .42 - q, x + math.cos(b) * R * .42 + q, y + math.sin(b) * R * .42 + q], fill=rgb((.32, .05, .09)))
    q = R * .3; d.ellipse([x - q, y - q, x + q, y + q], fill=rgb((.93, .72, .1)))
def f_adelfa(d, x, y, W, r):
    R = W * r.uniform(.024, .032); a = r.random() * 6; c = r.uniform(.8, 1.1)
    for i in range(5): b = a + i * 1.2566; d.ellipse([x + math.cos(b) * R * .62 - R * .55, y + math.sin(b) * R * .62 - R * .55, x + math.cos(b) * R * .62 + R * .55, y + math.sin(b) * R * .62 + R * .55], fill=rgb((.86, .32, .5), c))
    d.ellipse([x - R * .2, y - R * .2, x + R * .2, y + R * .2], fill=rgb((.97, .8, .8)))
def f_retama(d, x, y, W, r): R = W * .011; d.ellipse([x - R, y - R * 1.3, x + R, y + R * 1.3], fill=rgb((.92, .74, .08), r.uniform(.8, 1.1)))
def palmito():
    o = lay(); d = ImageDraw.Draw(o); W = o.width; rnd = random.Random(8)
    for h in range(9):
        t = h / 8; f = .5 + .6 * t; a0 = (rnd.uniform(-1, 1)) * 1.15; bx, by = W / 2, W * .97; L0 = W * rnd.uniform(.3, .55); cx, cy = bx + math.sin(a0) * L0, by - math.cos(a0) * L0; d.line([(bx, by), (cx, cy)], fill=rgb((.36, .42, .2), f), width=int(W * .008)); n = 17
        for i in range(n): b = a0 + (i / (n - 1) - .5) * 2.9; c = (.27, .37, .16) if i % 2 else (.33, .43, .21); lanza(d, cx, cy, b, W * .25 * (1 - .25 * abs(i / (n - 1) - .5) * 2), W * .0088, rgb(c, f), rgb(c, f * 1.18))
    return o
def brizna(d, x, y, a, L, w, c0, c1, bend, n=10):
    """brizna de hierba: base c0, punta c1"""
    pts = []
    for i in range(n + 1): t = i / n; aa = a + bend * t * t; pts.append((x, y, aa, w * (1 - t) ** .7 * (.75 + .5 * min(1, t * 3)))); x += math.sin(aa) * L / n; y -= math.cos(aa) * L / n
    for i in range(n):
        p, q = pts[i], pts[i + 1]; t = i / n; c = tuple(int(255 * min(1, c0[k] * (1 - t) + c1[k] * t)) for k in range(3)) + (255,); c2 = tuple(int(v * .78) for v in c[:3]) + (255,)
        d.polygon([(p[0] - p[3], p[1]), (q[0] - q[3], q[1]), (q[0] + q[3], q[1]), (p[0] + p[3], p[1])], fill=c); d.polygon([(p[0], p[1]), (q[0], q[1]), (q[0] + q[3], q[1]), (p[0] + p[3], p[1])], fill=c2)
    return pts
def mata(n, L, w, c0, c1, seed, bend=.7, spread=.34, semilla=None, extra=None, W=C * S2, base=.4):
    rnd = random.Random(seed); o = lay(W); d = ImageDraw.Draw(o)
    for i in range(n):
        t = i / n; f = .55 + .55 * t; x = W / 2 + rnd.gauss(0, base * .42) * W * .9; x = min(W * .93, max(W * .07, x)); a = rnd.uniform(-spread, spread) + (x / W - .5) * .5; l = L * W * rnd.uniform(.45, 1); v = rnd.uniform(.85, 1.15)
        p = brizna(d, x, W * .995, a, l, w * W * rnd.uniform(.7, 1.2), [q * f * v * .6 for q in c0], [q * f * v for q in c1], rnd.uniform(-bend, bend))
        if semilla and rnd.random() < semilla[1]: semilla[0](d, p, W, rnd, f)
    if extra: extra(d, W, rnd)
    return o
def avena(d, p, W, r, f):
    for i in range(6, len(p)):
        for s in (-1, 1):
            x, y, a, _ = p[i]; b = a + s * r.uniform(.5, 1.1); l = W * r.uniform(.015, .036); x2, y2 = x + math.sin(b) * l, y - math.cos(b) * l; d.line([(x, y), (x2, y2)], fill=rgb((.6, .52, .3), f), width=2); lanza(d, x2, y2, math.pi - .5 * s, W * .021, W * .0034, rgb((.70, .60, .37), f), rgb((.8, .7, .45), f))
def espiga(d, p, W, r, f):
    x, y, a, _ = p[-1]; c = r.uniform(-.09, .09); n = r.randint(9, 12)
    for i in range(n):
        g = i / n; t = W * .0021 * (1.25 - .75 * g)
        for s in ((-1, 1) if i % 3 == 1 else (r.choice((-1, 1)),) if i % 3 == 0 else ()): q = a + s * r.uniform(.06, .17); L = W * r.uniform(.06, .095); d.line([(x, y), (x + math.sin(q) * L, y - math.cos(q) * L)], fill=rgb((.74, .60, .34), f * r.uniform(.85, 1.1)), width=max(1, round(W * .0011)))
        for s in (-1, 1): lanza(d, x, y, a + s * .36, W * .021, t * 1.5, rgb((.72, .53, .24), f * (1.06 if s > 0 else .84)), rgb((.88, .70, .37), f))
        lanza(d, x, y, a, W * .017, t, rgb((.82, .63, .31), f), rgb((.92, .75, .42), f)); a += c * .5; x += math.sin(a) * W * .0088; y -= math.cos(a) * W * .0088
def flor(cols, n, R):
    def g(d, W, r):
        for i in range(n):
            x = W * r.uniform(.14, .86); h = W * r.uniform(.4, .8); p = brizna(d, x, W * .99, r.uniform(-.2, .2), h, W * .0035, [.2, .28, .1], [.28, .36, .14], r.uniform(-.3, .3)); cx, cy = p[-1][:2]; c = cols[i % len(cols)]; k = W * R * r.uniform(.8, 1.2); a = r.random() * 6
            if c == 'marg':
                for q in range(11): b = a + q * .571; lanza(d, cx, cy, b, k * 1.15, k * .2, rgb((.93, .92, .88)), rgb((1, 1, .97)))
                d.ellipse([cx - k * .42, cy - k * .36, cx + k * .42, cy + k * .36], fill=rgb((.93, .7, .08)))
            else:
                for q in range(5): b = a + q * 1.2566; d.ellipse([cx + math.cos(b) * k * .5 - k * .62, cy + math.sin(b) * k * .38 - k * .5, cx + math.cos(b) * k * .5 + k * .62, cy + math.sin(b) * k * .38 + k * .5], fill=rgb(c, r.uniform(.78, 1.1)))
                d.ellipse([cx - k * .2, cy - k * .2, cx + k * .2, cy + k * .2], fill=rgb([v * .25 for v in c]))
    return g
def enea(d, W, r):
    for i in range(4):
        x = W * r.uniform(.22, .78); a = brizna(d, x, W * .99, r.uniform(-.1, .1), W * r.uniform(.7, .84), W * .0036, [.24, .3, .13], [.42, .4, .2], r.uniform(-.1, .1))[-1]; en = lambda q, l=0: (a[0] + math.sin(a[2]) * W * q + math.cos(a[2]) * W * l, a[1] - math.cos(a[2]) * W * q + math.sin(a[2]) * W * l); d.line([en(.08), en(.125)], fill=rgb((.40, .33, .19)), width=3)
        for l, k, c in ((0, .0066, (.165, .095, .05)), (-.0024, .0026, (.235, .14, .075))):
            d.line([en(0, l), en(.085, l)], fill=rgb(c), width=max(1, round(W * k * 2)))
            for q in (0, .085): X, Y = en(q, l); d.ellipse([X - W * k, Y - W * k, X + W * k, Y + W * k], fill=rgb(c))
def girasol():
    o = lay(); d = ImageDraw.Draw(o); W = o.width; r = random.Random(4); brizna(d, W / 2, W * .99, 0, W * .74, W * .011, [.2, .28, .1], [.3, .38, .14], .12)
    for i in range(7): y = W * (.9 - i * .085); s = 1 if i % 2 else -1; lanza(d, W / 2 + s * W * .01, y, s * r.uniform(1.1, 1.5), W * r.uniform(.24, .34), W * .058, rgb((.21, .33, .1), .8 + i * .05), rgb((.27, .41, .14), .8 + i * .05), s * .5)
    cx, cy, R = W * .53, W * .2, W * .105
    for k in range(2):
        for i in range(24): lanza(d, cx, cy, i * .2618 + k * .13, R * (1.75 - k * .25), R * .17, rgb((.90, .60, .05), .9 + k * .1), rgb((.97, .72, .1), .9 + k * .1))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=rgb((.2, .12, .06)))
    for i in range(260): a = i * 2.39996; q = R * math.sqrt(i / 260) * .97; d.ellipse([cx + math.cos(a) * q - 4, cy + math.sin(a) * q - 4, cx + math.cos(a) * q + 4, cy + math.sin(a) * q + 4], fill=rgb((.42, .27, .1) if i < 90 else (.28, .16, .07)))
    return o
def dilate(a):
    """extiende el color bajo lo transparente para que los mipmaps no saquen halos"""
    rgbA = a[..., :3] * a[..., 3:]; al = a[..., 3:]; out = a[..., :3].copy(); acc = rgbA.copy(); w = al.copy(); done = al > .5
    for s in (2, 4, 8, 16, 32, 64):
        h = a.shape[0] // s; b = acc.reshape(h, s, h, s, 3).sum((1, 3)); q = w.reshape(h, s, h, s, 1).sum((1, 3)); up = np.repeat(np.repeat(np.where(q > .01, b / np.maximum(q, .01), 0), s, 0), s, 1); m = np.repeat(np.repeat(q > .01, s, 0), s, 1); fill = m & ~done; out = np.where(fill, up, out); done = done | m
    return np.dstack([np.where(done, out, a[..., :3].mean()), a[..., 3]])
def atlas(cells, name, cols=4, q=86):
    rows = -(-len(cells) // cols); A = np.zeros((rows * C, cols * C, 4), np.float32)
    for i, c in enumerate(cells):
        c = c.resize((C, C), Image.LANCZOS); a = np.asarray(c).astype(np.float32) / 255; a[:3] = 0; a[-1:, :, 3] *= 1; a[:, :2, 3] = 0; a[:, -2:, 3] = 0; y, x = (i // cols) * C, (i % cols) * C; A[y:y + C, x:x + C] = dilate(a)
    save(A, name, q, exact=True, alpha_quality=95)
def follaje():
    ash, oak, pine, asp = [leaf_cut(k) for k in ('ash', 'oak', 'pine', 'aspen')]; en = recolor(ash, [.155, .185, .085], .9, .9); al = recolor(oak, [.17, .21, .10], .9, .9); ro = lambda i, n, r: r.uniform(-75, 75)
    atlas([ramo(en, 15, (.42, .62), 60, 1), ramo(en, 13, (.42, .66), 78, 2), vara((.33, .37, .24), (.47, .50, .40), 15, .16, .0165, 3, ramas=7), vara((.35, .385, .26), (.52, .55, .455), 14, .165, .017, 4, ramas=6),
           ramo(recolor(pine, [.135, .185, .07], .8, 1.1), 7, (.55, .8), 52, 5), ramo(recolor(pine, [.15, .2, .075], .8, 1.1), 8, (.5, .75), 65, 6), ramo(recolor(asp, [.29, .39, .11], .93, .8), 6, (.62, .92), 40, 7), ramo(al, 9, (.5, .75), 62, 8),
           vara((.17, .24, .10), (.25, .32, .16), 12, .125, .017, 9, flores=(f_jara, (1, 3)), ramas=8), ramo(recolor(ash, [.12, .175, .062], .92, .85), 17, (.4, .58), 72, 10), vara((.17, .27, .09), (.23, .34, .13), 9, .24, .02, 11, flores=(f_adelfa, (3, 7)), ramas=6), vara((.24, .30, .15), (.33, .37, .22), 26, .055, .0042, 12, flores=(f_retama, (10, 22)), ramas=15),
           palmito(), vara((.2, .25, .17), (.33, .37, .29), 30, .05, .005, 13, ramas=14), girasol(), ramo(recolor(oak, [.24, .29, .09], .85, .9), 9, (.5, .75), 65, 14)], 'hojas')
def hierba():
    v0, v1 = [.115, .155, .045], [.30, .37, .125]; s0, s1 = [.36, .28, .13], [.72, .585, .335]
    atlas([mata(95, .8, .0068, v0, v1, 1), mata(80, .97, .0052, [.17, .19, .07], [.47, .46, .21], 2, .5, .25, (avena, .22)), mata(85, .86, .005, s0, s1, 3, .8, .32, (avena, .3)), mata(62, .72, .0065, v0, v1, 4, extra=flor([(.78, .06, .03), 'marg', (.93, .72, .08), (.78, .06, .03), 'marg', (.45, .28, .62)], 22, .0135)),
           mata(74, .84, .0046, [.32, .27, .1], [.72, .56, .27], 5, .24, .13, (espiga, .9), base=.62), mata(70, .97, .0095, [.13, .17, .06], [.36, .4, .16], 6, .32, .16, extra=enea), mata(120, .9, .0036, [.14, .18, .07], [.34, .36, .17], 7, .28, .3), mata(60, .5, .0085, v0, [.33, .41, .14], 8, 1.3, .7)], 'hierba')
for f in (suelo, corteza, materiales, follaje, hierba):
    if not solo or f.__name__ in solo: f()
