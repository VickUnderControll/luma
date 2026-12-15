"""Textura de desgaste (public/tex/grime.jpg), repetible. R: manchas grandes · G: chorreones · B: grietas finas."""
import numpy as np, os
from PIL import Image, ImageFilter
N = 512; rng = np.random.default_rng(23); Y, X = np.mgrid[0:N, 0:N] / N
def noise(beta, lo, hi, ax=1, ay=1):
    f = np.fft.fftfreq(N) * N; fx, fy = np.meshgrid(f * ax, f * ay); r = np.hypot(fx, fy); r[0, 0] = 1
    a = r ** (-beta / 2) * (r >= lo) * (r <= hi); a[0, 0] = 0
    v = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * a).real; r = v.argsort(axis=None).argsort().reshape(N, N) / N / N
    return r  # ecualizado: reparto uniforme 0..1
blot = noise(2.6, 1, 60) * .8 + noise(1.2, 20, 200) * .2; drip = noise(1.6, 2, 200, 1, 9)
wx, wy = (noise(2.4, 1, 40) - .5) * .09, (noise(2.4, 1, 40) - .5) * .09  # bordes de celdas deformados = grietas
P = rng.random((26, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy()
for p in P:
    d = np.hypot((X + wx - p[0] + 1.5) % 1 - .5, (Y + wy - p[1] + 1.5) % 1 - .5); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
crack = np.clip(1 - (d2 - d1) / .006, 0, 1) * (noise(2.2, 2, 30) > .5)
Image.fromarray((np.dstack([blot, drip, crack]) * 255).astype('uint8')).save(os.path.join(os.path.dirname(__file__), '..', 'public', 'tex', 'grime.jpg'), quality=90, subsampling=0)
