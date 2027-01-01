# Grabado a buril de las armas: roleo inglés, escenas de caza y aves de oro. Uso: python3 tools/recursos/grabado.py carpeta-de-siluetas public/t/a_grab.webp
# Canales: R surco, G oro incrustado, B fondo picado. Los animales salen de los modelos del propio juego.
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
D, SAL = sys.argv[1], sys.argv[2]; K = 2; W, H = 2048 * K, 1024 * K; random.seed(7)
surco = Image.new('L', (W, H), 0); oro = Image.new('L', (W, H), 0); fondo = Image.new('L', (W, H), 0); ds, df = ImageDraw.Draw(surco), ImageDraw.Draw(fondo)
def curva(P, a0, a1, d=ds, v=255):
    n = len(P)
    for i in range(n - 1):
        w = a0 + (a1 - a0) * i / n; x, y = P[i]; X, Y = P[i + 1]; d.line([x, y, X, Y], fill=v, width=max(1, round(w))); r = w / 2; d.ellipse([x - r, y - r, x + r, y + r], fill=v)
def roleo(cx, cy, r, giro, a0):
    n = 90; v = 1.9; f = lambda u: (cx + math.cos(a0 + giro * u * v * 6.283) * r * (1 - u) ** .85, cy + math.sin(a0 + giro * u * v * 6.283) * r * (1 - u) ** .85)
    df.ellipse([cx - r, cy - r, cx + r, cy + r], fill=0); P = [f(i / n) for i in range(n)]; curva(P, r * .085 + 1.2, 1.6)
    # hojas: comas que nacen del tallo hacia dentro, con su sombreado de buril
    for k in range(13):
        u = .015 + k * .052; a = a0 + giro * u * v * 6.283; rr = r * (1 - u) ** .85; hu = rr * (.52 if u < .34 else .44); pol = lambda g, q: (cx + math.cos(a + giro * g) * q, cy + math.sin(a + giro * g) * q)
        L1 = [pol(.02 + t * .62, rr - hu * math.sin(t * 1.57) ** .8 * .96) for t in [i / 9 for i in range(10)]]; L2 = [pol(.34 + t * .30, rr - hu * (.10 + .86 * t ** 1.5)) for t in [i / 9 for i in range(10)]]
        df.polygon([pol(.30, rr * .97), *L2, pol(.60, rr * .97)], fill=215); curva(L1, max(1.6, r * .055), 1.3); curva(L2, 1.3, 1.6)
        for q in range(4): c = L1[2 + q * 2]; d = pol(.12 + q * .085 + .10, rr - hu * (.12 + .20 * q)); ds.line([*c, *d], fill=185, width=2)
    e = max(2.5, r * .10); ds.ellipse([cx - e, cy - e, cx + e, cy + e], fill=255)
def rellena(x0, y0, x1, y1, libre, rmin, rmax, tope=6000):
    df.rectangle([x0, y0, x1, y1], fill=255); C = []
    for i in range(tope):
        r = rmax - (rmax - rmin) * min(1, i / (tope * .7)) ; r *= random.uniform(.85, 1); x, y = random.uniform(x0 + r * .6, x1 - r * .6), random.uniform(y0 + r * .6, y1 - r * .6)
        if libre(x, y, r) and all(math.hypot(x - a, y - b) > (r + c) * .97 for a, b, c in C): C.append((x, y, r))
    for i, (x, y, r) in enumerate(C): roleo(x, y, r, 1 if i % 2 else -1, random.uniform(0, 6.28))
def orla(x0, y0, x1, y1, g=3):
    for d, w in ((0, g * K), (9 * K, 2)): ds.rectangle([x0 + d, y0 + d, x1 - d, y1 - d], outline=255, width=w)
    n = int((x1 - x0) / (9 * K))
    for i in range(n):
        for y in (y0 + 4.5 * K, y1 - 4.5 * K): x = x0 + (i + .5) * (x1 - x0) / n; ds.ellipse([x - 4, y - 4, x + 4, y + 4], fill=230)
def animal(f, cx, cy, an, flip=False, dorado=False):
    i = Image.open(f'{D}/{f}.png').convert('RGBA'); i = i.crop(i.getbbox()); k = an * K / i.width; i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS); i = i.transpose(Image.FLIP_LEFT_RIGHT) if flip else i
    al = i.getchannel('A').point(lambda v: 255 if v > 110 else 0); L = np.asarray(Image.alpha_composite(Image.new('RGBA', i.size, (128, 128, 128, 255)), i).convert('L'), float) / 255; A = np.asarray(al) > 0; v = L[A]; lo, hi = np.percentile(v, 4), np.percentile(v, 97); L = np.clip((L - lo) / (hi - lo + 1e-6), 0, 1) ** .8
    h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w]; gy, gx = np.gradient(np.asarray(Image.fromarray((L * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5 * K)), float)); pas = 3.1 * K
    t1 = np.abs(((xx * .55 + yy * .9 + L * 9 * K) / pas) % 1 - .5) * 2; t2 = np.abs(((xx * .95 - yy * .45) / pas) % 1 - .5) * 2; o = (1 - L); m = np.maximum(t1 > 1 - np.clip(o * 1.05 - .12, 0, .8), t2 > 1 - np.clip(o * 1.3 - .75, 0, .6)) * 255.
    e = np.hypot(*np.gradient(np.asarray(Image.fromarray((L * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2 * K)), float))); m = np.maximum(m, np.clip(e * 9 - 60, 0, 255) * (.0 if dorado else .9)); m = Image.fromarray((m * A).astype('uint8')).filter(ImageFilter.GaussianBlur(.7)); bor = ImageChops.subtract(al.filter(ImageFilter.MaxFilter(2 * K + 1)), al.filter(ImageFilter.MinFilter(3)))
    x, y = round(cx * K - w / 2), round(cy * K - h / 2); ha = al.filter(ImageFilter.MaxFilter(5 * K + (1 - 5 * K % 2))); surco.paste(0, (x, y), ha); fondo.paste(0, (x, y), ha); surco.paste(Image.composite(m.point(lambda v: int(v * (.55 if dorado else 1))), Image.new('L', m.size, 0), al), (x, y), al); surco.paste(255, (x, y), bor)
    if dorado: oro.paste(255, (x, y), al)
def hierba(x0, x1, y, n, al=26):
    for _ in range(n):
        x = random.uniform(x0, x1) * K; h = random.uniform(.35, 1) * al * K; c = random.uniform(-.5, .5) * h; yy = (y + random.uniform(-4, 6)) * K; curva([(x + c * t * t, yy - h * t) for t in [i / 8 for i in range(9)]], 3.2, 1)
    for k in range(7):
        yy = (y + 4 + k * 5) * K; x = x0 * K
        while x < x1 * K: l = random.uniform(10, 60) * K; ds.line([x, yy, min(x1 * K, x + l), yy + random.uniform(-3, 3)], fill=200, width=2); x += l + random.uniform(4, 22) * K
# ── 0: pletina larga, 2048×432. Roleo apretado y un óvalo con las perdices ──
ov = (900, 200, 330, 158)
rellena(0, 0, 2048 * K, 432 * K, lambda x, y, r: math.hypot((x / K - ov[0]) / (ov[2] + r / K), (y / K - ov[1]) / (ov[3] + r / K)) > 1.0, 13 * K, 46 * K)
for d, w in ((0, 4), (8, 2)): B = [(ov[0] - ov[2] + d) * K, (ov[1] - ov[3] + d) * K, (ov[0] + ov[2] - d) * K, (ov[1] + ov[3] - d) * K]; (df.ellipse(B, fill=0), ds.ellipse(B, fill=0)) if not d else 0; ds.ellipse(B, outline=255, width=w * K // 2)
hierba(650, 1150, 296, 130); animal('pie', 780, 226, 165); animal('v1', 1000, 146, 186); animal('pie', 1075, 272, 92, True)
# ── 1: costado de la superpuesta, 1080×416 en (0, 440): perro de muestra y dos perdices de oro ──
y0 = 440; df.rectangle([0, y0 * K, 1080 * K, (y0 + 416) * K], fill=0); ds.rectangle([0, y0 * K, 1080 * K, (y0 + 416) * K], fill=0)
esq = lambda x, y, r: (lambda X, Y, R: min(math.hypot(X, Y - y0), math.hypot(X, Y - y0 - 416), math.hypot(X - 1080, Y - y0), math.hypot(X - 1080, Y - y0 - 416)) < 190 - R * .4 or Y > y0 + 372 - R * .2)(x / K, y / K, r / K)
rellena(8 * K, (y0 + 8) * K, 1072 * K, (y0 + 408) * K, esq, 11 * K, 34 * K); m = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(m); dm.polygon([(x * K, (y0 + y) * K) for x, y in [(195, 22), (885, 22), (925, 120), (1050, 205), (1000, 300), (900, 345), (180, 345), (80, 300), (30, 205), (155, 120)]], fill=255); m = m.filter(ImageFilter.GaussianBlur(3)); fondo.paste(0, (0, 0), m)
hierba(150, 930, y0 + 300, 240, 34); animal('per', 740, y0 + 226, 310); animal('v1', 360, y0 + 128, 205, False, True); animal('pie', 225, y0 + 272, 100, True, True)
# ── 2: roleo suelto para testuces, tapas y pletinas menudas, 940×470 en (1096, 448) ──
rellena(1096 * K, 448 * K, 2036 * K, 918 * K, lambda x, y, r: True, 16 * K, 60 * K)
im = [c.filter(ImageFilter.GaussianBlur(.8)).resize((2048, 1024), Image.LANCZOS) for c in (surco, oro, fondo)]; Image.merge('RGB', im).save(SAL, quality=90, method=6, exact=True); print(SAL, Image.open(SAL).size)
