"""Paquete de materiales del pueblo: una capa por material, _c (color) y _m (normal xy + rugosidad). Reutiliza las texturas de la plaza y genera el resto.
Uso: python tools/town/textures.py  ->  public/town/tex/ (1024) y public/town/tex512/"""
import os, sys, math
from multiprocessing import Pool
import numpy as np, cv2
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public'); T = R + '/tex/'; N = 1024
LAYERS = ['plaster', 'brick', 'roof', 'asphalt', 'pave', 'cobble', 'slab', 'soil', 'grass', 'sheet', 'stone', 'wood', 'door', 'rooms', 'roomsl', 'blind', 'azulejo', 'flat', 'white', 'shop']
def noise(seed, lo, hi, p=1.):  # ruido repetible, banda [lo,hi] ciclos por textura
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(N)[None] * N); m = (k >= lo) & (k <= hi); f = np.where(m, f / np.maximum(k, 1) ** p, 0); n = np.fft.irfft2(f, (N, N)); return (n - n.mean()) / n.std()
def nrm(h, s):  # altura en px -> normal xy
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * s; l = np.sqrt(dx * dx + dy * dy + 1); return -dx / l, dy / l
def save(k, c, h=None, s=1., rough=.8, nxy=None):
    c = np.clip(c, 0, 1); nx, ny = nxy if nxy is not None else nrm(h, s) if h is not None else (np.zeros((N, N)), np.zeros((N, N))); r = np.broadcast_to(np.clip(rough, 0, 1), (N, N)); m = np.stack([r, ny * .5 + .5, nx * .5 + .5], -1)  # BGR
    for d, z in (('tex', 1024), ('tex512', 512)):
        os.makedirs(f'{R}/town/{d}', exist_ok=True)
        for n, im in ((k + '_c', c[..., ::-1]), (k + '_m', m)): im = (im * 255 + .5).astype(np.uint8); cv2.imwrite(f'{R}/town/{d}/{n}.webp', cv2.resize(im, (z, z), interpolation=cv2.INTER_AREA) if z != N else im, [cv2.IMWRITE_WEBP_QUALITY, 88 if n[-1] == 'c' else 84])
def old(k, src, crop=None):  # material ya hecho para la plaza
    L = lambda n: cv2.resize(cv2.imread(f'{T}{src}_{n}.jpg'), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; c, n, r = L('c')[..., ::-1], L('n')[..., ::-1], L('r')[..., 1]; save(k, c, nxy=(n[..., 0] * 2 - 1, n[..., 1] * 2 - 1), rough=r)
Y, X = np.mgrid[0:N, 0:N] / N; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t
col = lambda *c: np.array(c, float)[None, None]
def cells(nx, ny, off=0., seed=1):  # rejilla con junta: distancia al borde y azar por pieza
    v = Y * ny; j = np.floor(v); u = X * nx + off * (j % 2); i = np.floor(u) % nx; a, b = u % 1, v % 1; r = np.random.default_rng(seed).random((ny, nx, 3)); return np.minimum(a, 1 - a) / nx, np.minimum(b, 1 - b) / ny, a, b, r[j.astype(int) % ny, i.astype(int)]
def pave():  # baldosa hidráulica de nueve pastillas, 30 cm (2,4 m por repetición)
    ex, ey, a, b, r = cells(8, 8, 0, 3); g = np.minimum(ex, ey); pa, pb = a * 3 % 1, b * 3 % 1; pe = np.minimum(np.minimum(pa, 1 - pa), np.minimum(pb, 1 - pb)); pad = sm(.03, .13, pe); j = sm(.0006, .0018, g); f = noise(1, 60, 500, .3); d = noise(2, 2, 14, 1.); h = pad * 2.6 + j * 2 + f * .12 + r[..., 0] * 1.2
    c = mix(col(.50, .47, .43), col(.60, .56, .50), r[..., 1:2]) * (1 + .05 * f[..., None]) * mix(.72, 1, pad)[..., None] * mix(.5, 1, j)[..., None] * (1 + .06 * d[..., None]); save('pave', c, h, .55, .82 - .08 * pad)
def cobble():  # adoquín de granito 10x20 a rompejunta (2 m)
    ex, ey, a, b, r = cells(10, 20, .5, 5); w = noise(6, 6, 30, .8) * .0009; g = np.minimum(ex + w, ey + w); t = sm(.0012, .0075, g); f = noise(7, 90, 512, .1); d = noise(8, 1, 8, 1); h = t * 7 + r[..., 0] * 2.2 + f * .35 * t; c = mix(col(.36, .36, .37), col(.56, .54, .51), r[..., 1:2]) * (1 + .13 * f[..., None]) * mix(.42, 1, t)[..., None] * (1 + .07 * d[..., None]); save('cobble', c, h, .5, .74 + .1 * (1 - t))
def soil():  # tierra y albero: neutro, lo tiñe la ortofoto
    a, b, c_ = noise(11, 2, 40, 1.1), noise(12, 60, 512, .4), noise(13, 20, 160, .8); st = sm(1.7, 2.4, c_); h = a * 2 + b * .7 + st * 3; c = (.5 + .055 * a + .05 * b + .12 * st)[..., None] * col(1.02, 1, .97); save('soil', c, h, .42, .93)
def grass():
    rg = np.random.default_rng(21); im = np.full((N, N, 3), .16, np.float32) * np.array([.9, 1, .7], np.float32); h = np.zeros((N, N), np.float32)
    for i in range(26000):
        x, y = rg.random(2) * N; a = rg.normal() * .9 + (rg.random() < .5) * math.pi; l = 14 + rg.random() * 26; k = i / 26000; v = .22 + .5 * k * rg.random() ** .5; dry = rg.random() ** 3; c = (v * (.62 + .5 * dry), v * .86, v * (.36 + .16 * dry)); x2, y2 = x + math.cos(a) * l, y + math.sin(a) * l
        for ox in ((0, N, -N) if x2 < 0 or x2 > N else (0,)):
            for oy in ((0, N, -N) if y2 < 0 or y2 > N else (0,)): p, q = (int(x + ox), int(y + oy)), (int(x2 + ox), int(y2 + oy)); cv2.line(im, p, q, c, 2, cv2.LINE_AA); cv2.line(h, p, q, 1 + 4 * k, 2)
    save('grass', im * (1 + .1 * noise(22, 2, 10, 1))[..., None], cv2.GaussianBlur(h, (0, 0), 1), .3, .88)
def sheet():  # chapa grecada (2 m, nervio cada 20 cm)
    u = X * 10 % 1; p = sm(.08, .2, u) * (1 - sm(.42, .54, u)); d = noise(31, 2, 60, 1.2); st = np.clip(noise(32, 1, 40, .9) * .5 + .2, 0, 1); c = col(.62, .63, .63) * (1 + .03 * d[..., None]); c = mix(c, col(.40, .26, .18), (sm(.75, 1.2, st + .25 * noise(33, 30, 300, .5)) * .45)[..., None]); save('sheet', c * mix(.82, 1, p)[..., None], p * 9, 1., .5 + .05 * d)
def blind():  # persiana enrollable: lama de 5 cm (0,5 m)
    v = Y * 10 % 1; h = np.sqrt(np.clip(1 - (v * 2 - 1) ** 2, 0, 1)); d = noise(41, 2, 30, 1); c = col(.70, .68, .62) * (.62 + .38 * sm(.1, .5, h))[..., None] * (1 + .03 * d[..., None]); save('blind', c, h * 14, 1., .6)
def azulejo():  # zócalo sevillano: estrella azul, amarilla y verde sobre blanco (56 cm, 4x4)
    u, v = X * 4 % 1 - .5, Y * 4 % 1 - .5; r, a = np.hypot(u, v), np.arctan2(v, u); c = np.ones((N, N, 3)) * col(.86, .85, .80); blue, yel, gre, bro = col(.08, .16, .42), col(.82, .56, .13), col(.13, .36, .24), col(.45, .20, .10)
    A = lambda m, k: np.where(m[..., None], k, c); c = A(r < .30 + .10 * np.cos(8 * a), blue); c = A(r < .24 + .09 * np.cos(8 * a + math.pi), yel); c = A(r < .11, blue); c = A(r < .05, col(.86, .85, .8)); q = np.hypot(np.abs(u) - .5, np.abs(v) - .5); c = A((q < .24) & (q > .17), gre); c = A(q < .13, yel); c = A(q < .07, bro); e = np.minimum(.5 - np.abs(u), .5 - np.abs(v)); c = c * mix(.55, 1, sm(.004, .014, e))[..., None] * (1 + .05 * noise(51, 2, 20, 1))[..., None]; save('azulejo', c, sm(.004, .02, e) * 3 + noise(52, 4, 30, 1) * .5, .6, .22 + .5 * (1 - sm(.004, .014, e)))
def flat():  # azotea y hormigón
    d, f, s = noise(61, 1, 12, 1.1), noise(62, 80, 512, .2), noise(63, 6, 60, 1); c = col(.55, .53, .50) * (1 + .09 * d + .06 * f - .10 * sm(.8, 1.8, s))[..., None]; save('flat', c, f * .5 + d, .5, .88)
def rooms(glow):
    c = np.zeros((N, N, 3)); y = Y
    for v in range(4):
        k = (X * 4).astype(int) == v; u = X * 4 - v; b = mix(col(.79, .63, .44), col(.42, .29, .17), y[..., None]) if glow else mix(col(.043, .051, .059), col(.106, .102, .094), y[..., None]); fur = col(.29, .19, .10) if glow else col(.15, .125, .10)
        if v: b = np.where((((u > .59) & (u < .86) & (y > .59)) | ((u > .16) & (u < .47) & (y > .74)))[..., None], fur, b)
        i = u * 256; fold = .62 + .26 * np.sin(i * .37 + np.sin(i * .11) * 2) + .12 * np.sin(i * .93 + v); cl = fold[..., None] * (col(1, .886, .706) if glow else col(.41, .396, .365)); m = {0: y > -1, 1: (u < .3) | (u > .71), 2: y > .47, 3: y > 2}[v]; b = np.where(m[..., None], b * .07 + cl * .93, b); c = np.where(k[..., None], b, c)
    save('roomsl' if glow else 'rooms', c, None, 1, .06)
def shop():  # escaparate: baldas con género desenfocado, dos variantes
    rg = np.random.default_rng(81); c = np.ones((N, N, 3), np.float32) * np.linspace(.55, .30, N)[:, None, None].astype(np.float32) * np.array([1, .9, .74], np.float32)
    for v in range(2):
        x0 = v * 512
        for s in range(4):
            yb = 330 + s * 200; cv2.rectangle(c, (x0 + 14, yb), (x0 + 498, yb + 12), (.24, .19, .14), -1); x = x0 + 22
            while x < x0 + 480: w = int(18 + rg.random() * 46); hh = int(40 + rg.random() * 105); q = rg.random(3) * .55 + .12; q = q * .6 + q.mean() * .4; cv2.rectangle(c, (x, yb - hh), (min(x + w, x0 + 494), yb), tuple(map(float, q)), -1); cv2.rectangle(c, (x, yb - hh), (min(x + w // 4, x0 + 494), yb), tuple(map(float, q * 1.25)), -1); x += w + int(rg.random() * 16)
    save('shop', cv2.GaussianBlur(c, (0, 0), 2.5), None, 1, .08)
def stone():  # granito de bordillo, piezas de 1 m (2 m por repetición)
    ex, ey, a, b, r = cells(2, 4, 0, 91); f, g = noise(92, 120, 512, .05), noise(93, 30, 200, .5); j = sm(.0008, .003, np.minimum(ex, ey)); c = col(.60, .59, .57) * (1 + .13 * f + .06 * g)[..., None] * mix(.9, 1.06, r[..., 1:2]) * mix(.5, 1, j)[..., None]; save('stone', c, j * 3 + f * .4 + g * .4, .5, .78)
def job(k):
    return {'plaster': lambda: old(k, 'plaster'), 'brick': lambda: old(k, 'brick'), 'roof': lambda: old(k, 'roof'), 'asphalt': lambda: old(k, 'asphalt'), 'slab': lambda: old(k, 'tile'), 'stone': stone, 'wood': lambda: old(k, 'wood'), 'door': lambda: old(k, 'door'), 'rooms': lambda: rooms(False), 'roomsl': lambda: rooms(True), 'white': lambda: save(k, np.ones((N, N, 3)), None, 1, 1.), 'pave': pave, 'cobble': cobble, 'soil': soil, 'grass': grass, 'sheet': sheet, 'blind': blind, 'azulejo': azulejo, 'flat': flat, 'shop': shop}[k]()
if __name__ == '__main__':
    with Pool(8) as P: P.map(job, sys.argv[1:] or LAYERS, 1)
    s = lambda d: sum(os.path.getsize(f'{R}/town/{d}/{f}') for f in os.listdir(f'{R}/town/{d}')) / 1e6; print('1024: %.1f MB · 512: %.1f MB' % (s('tex'), s('tex512')))
    im = [cv2.resize(cv2.imread(f'{R}/town/tex/{k}_c.webp'), (256, 256)) for k in LAYERS]; cv2.imwrite(os.environ.get('SHEET', 'sheet.jpg'), np.vstack([np.hstack(im[i:i + 5]) for i in range(0, 20, 5)]))
