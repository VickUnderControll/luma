# Empaqueta lo que retrata tools/plantas.js: reduce, rellena el borde transparente y calcula la oclusión a partir de la profundidad.
import sys, os
import numpy as np
from PIL import Image
at, d = sys.argv[1:3]; n, col = (16, 4) if at == 'hojas' else (8, 4); C = 512 if at == 'hojas' else 1024
def cel(i):
    c = np.asarray(Image.open(f'{d}/{at}_{i}_c.png').convert('RGBA'), np.float32) / 255; z = np.asarray(Image.open(f'{d}/{at}_{i}_z.png').convert('RGBA'), np.float32) / 255; m = np.asarray(Image.open(f'{d}/{at}_{i}_n.png').convert('RGBA'), np.float32) / 255
    k = c.shape[0] // C; red = lambda a: a.reshape(C, k, C, k, -1).mean((1, 3)); al = red(c[..., 3:]); w = c[..., 3:]
    lin = red(np.power(c[..., :3], 2.2) * w) / np.maximum(al, 1e-4); nor = red((m[..., :3] * 2 - 1) * w); prof = red(z[..., :1] * w) / np.maximum(al, 1e-4)
    # oclusión: lo que queda por detrás de lo que tiene alrededor
    ao = np.ones((C, C, 1), np.float32)
    for s in (6, 18, 44):
        g = lambda a: np.asarray(Image.fromarray(a[..., 0]).resize((C // s, C // s), Image.BOX).resize((C, C), Image.BICUBIC))[..., None]
        den = g(al); mz = g(prof * al) / np.maximum(den, 1e-3); ao *= 1 - np.clip((mz - prof) * (7 if s < 10 else 4), 0, .5) * np.clip(den, 0, 1)
    if at == 'hojas': ao *= np.clip(.62 + np.linspace(1, 0, C)[:, None, None] * .5, 0, 1)
    return lin, al, nor, np.clip(ao, .15, 1)
def rellena(a, al):
    """extiende el color a lo transparente para que los mapas reducidos no se ensucien"""
    pir = [(a * al, al)];
    while pir[-1][0].shape[0] > 1: x, w = pir[-1]; s = x.shape[0] // 2; pir.append((x.reshape(s, 2, s, 2, -1).mean((1, 3)), w.reshape(s, 2, s, 2, -1).mean((1, 3))))
    o = pir[-1][0] / np.maximum(pir[-1][1], 1e-5)
    for x, w in reversed(pir[:-1]): o = o.repeat(2, 0).repeat(2, 1); t = np.clip(w * 4, 0, 1); o = np.where(w > 1e-4, x / np.maximum(w, 1e-5) * t + o * (1 - t), o)
    return o
R = n // col; A = np.zeros((R * C, col * C, 4), np.float32); N = np.zeros((R * C, col * C, 3), np.float32)
for i in range(n):
    if not os.path.exists(f'{d}/{at}_{i}_c.png'): continue
    c, al, nn, ao = cel(i); c = rellena(c, al); nn = rellena(nn / np.maximum(al, 1e-4), al); nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-4); ao = rellena(ao, al); y, x = i // col * C, i % col * C
    if at == 'hojas' and i in (6, 15): c = (c * .72 + (c @ np.array([.3, .59, .11], np.float32))[..., None] * .28) * np.array([.70, .64, .74], np.float32)  # el verde del álamo tira a ceniza
    if at == 'hojas' and i in (2, 3): c = c * np.array([.76, .84, .72], np.float32)
    if at == 'hierba': c *= .45 + .55 * ao
    A[y:y + C, x:x + C, :3] = np.power(np.clip(c, 0, 1), 1 / 2.2); A[y:y + C, x:x + C, 3:] = al; N[y:y + C, x:x + C, :2] = nn[..., :2] * .5 + .5; N[y:y + C, x:x + C, 2:] = ao
u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(u8(A)).save(f'public/t/{at}.webp', quality=90, alpha_quality=95, method=5, exact=True)
if at == 'hojas': Image.fromarray(u8(N)).save('public/t/hojasn.webp', quality=88, method=5)
for f in (at, 'hojasn') if at == 'hojas' else (at,): print(f, os.path.getsize(f'public/t/{f}.webp') // 1024, 'KB')
