"""Piedra de los subterráneos, hecha por fórmula: sillares de pared y losas de suelo (color + normal + rugosidad). Uso: python tools/subsuelo_textures.py"""
import numpy as np, os
from PIL import Image
N = 1024; OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'tex'); rng = np.random.default_rng(23); Y, X = np.mgrid[0:N, 0:N] / N
def noise(beta=2., lo=1, hi=400):
    f = np.fft.fftfreq(N) * N; fx, fy = np.meshgrid(f, f); r = np.hypot(fx, fy); r[0, 0] = 1; a = r ** (-beta / 2) * (r >= lo) * (r <= hi); a[0, 0] = 0
    v = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * a).real; return np.clip(v / v.std() / 5 + .5, 0, 1)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = t[..., None]; return np.asarray(a) * (1 - t) + np.asarray(b) * t
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255
def save(name, col, h, rough, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    I = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')); I(col).save(f'{OUT}/{name}_c.jpg', quality=88); I(n * .5 + .5).save(f'{OUT}/{name}_n.jpg', quality=90); I(rough).save(f'{OUT}/{name}_r.jpg', quality=82)
def blocks(rows, per, gap, wob):  # hiladas de altura desigual y piezas de ancho desigual, repetibles por los cuatro lados
    wx, wy = (noise(2.2, 2, 60) - .5) * wob, (noise(2.2, 2, 60) - .5) * wob; x, y = (X + wx) % 1, (Y + wy) % 1
    hs = rng.uniform(.8, 1.25, rows); hs = np.concatenate([[0], np.cumsum(hs / hs.sum())]); d = np.full((N, N), 9.); ident = np.zeros((N, N), int); u0 = np.zeros((N, N)); v0 = np.zeros((N, N)); k = 0
    for r in range(rows):
        inr = (y >= hs[r]) & (y < hs[r + 1]); ws = rng.uniform(.7, 1.4, per); ws /= ws.sum(); st = rng.random(); e = st + np.concatenate([[0], np.cumsum(ws)]); dy = np.minimum(y - hs[r], hs[r + 1] - y)
        for c in range(per):
            u = (x - e[c]) % 1; m = inr & (u < ws[c]); dx = np.minimum(u, ws[c] - u); q = np.maximum(gap * 3 - dx, 0) ** 2 + np.maximum(gap * 3 - dy, 0) ** 2; dd = np.minimum(np.minimum(dx, dy), gap * 3 - np.sqrt(q)); d[m] = dd[m]; ident[m] = k; u0[m] = (u / ws[c] - .5)[m]; v0[m] = ((y - hs[r]) / (hs[r + 1] - hs[r]) - .5)[m]; k += 1
    return d / gap, ident, u0, v0, k
def stone(name, rows, per, gap, wob, base, alt, dark, relief, worn):
    d, i, u, v, k = blocks(rows, per, gap, wob); big, mid, fine, st, pit = noise(2.4, 1, 16), noise(1.7, 5, 140), noise(.7, 40, 500), noise(2.5, 2, 50), noise(1.1, 24, 220); e = ss(.55, 2.1 + worn, d + (mid - .5) * 1.8); rv, rt, rs = rng.random(k)[i], (rng.random(k) - .5)[i], (rng.random(k) - .5)[i]
    pits = ss(.66, .8, pit) * e; h = e * (.62 + .2 * rv) + (rt * u + rs * v) * .16 * e + .2 * (mid - .5) + .1 * (fine - .5) - pits * .12
    c = mix(rgb(base), rgb(alt), rv * .8 + (big - .5) * .5); c = c * (.8 + .3 * rng.random(k)[i] + .34 * (mid - .5) + .22 * (fine - .5))[..., None]; c = mix(c, rgb(dark), (1 - e) * .82); c = mix(c, c * np.array([.62, .6, .56]), ss(.55, .82, st) * .7); c = mix(c, c * .55, pits); save(name, c, h, .84 + .12 * (fine - .5) - .16 * ss(.5, .85, big) + .1 * (1 - e), relief)
stone('sillar', 6, 4, .0052, .012, 'b3a88f', '958f82', '3b362e', 9, .2)
stone('losa', 5, 4, .0044, .014, '9d978a', '7f7a72', '2c2924', 6, .9)
