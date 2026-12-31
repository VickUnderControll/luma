"""Nubes de verdad: de cada panorama HDR de Poly Haven (CC0) saca la opacidad de la nube y su sombreado, con el sol centrado.
python3 -I tools/recursos/cielos.py <carpeta con los .hdr de 4k> <indice 0..3>  ->  public/t/nube<i>.webp (arriba sombreado, abajo opacidad)"""
import sys, os
import numpy as np
from PIL import Image
F = ['kloppenheim_06', 'kloofendal_48d_partly_cloudy', 'aristea_wreck', 'mud_road']; k = int(sys.argv[2]); f = f'{sys.argv[1]}/{F[k]}_puresky_4k.hdr'
def lee(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); w = b[i:j].split(); H, W = int(w[1]), int(w[3]); p = j + 1; o = np.zeros((H // 2, W, 4), np.uint8)
    for y in range(H // 2):
        p += 4
        for c in range(4):
            x = 0; r = bytearray()
            while len(r) < W:
                n = b[p]
                if n > 128: r += b[p + 1:p + 2] * (n - 128); p += 2
                else: r += b[p + 1:p + 1 + n]; p += 1 + n
            o[y, :, c] = np.frombuffer(bytes(r), np.uint8)
    return o[..., :3].astype(np.float32) * np.exp2(o[..., 3:].astype(np.float32) - 136)
def suave(a, bx, by):  # a: rejilla gruesa -> imagen; envuelve en horizontal
    q = np.concatenate([a[:, -4:], a, a[:, :4]], 1); W = 4096; H = 1024; s = W // a.shape[1]; im = Image.fromarray(q.astype(np.float32)).resize((q.shape[1] * s, H), Image.BICUBIC); return np.asarray(im)[:, 4 * s:-4 * s]
def rej(v, s, p): h, w = v.shape; return np.percentile(v.reshape(h // s, s, w // s, s).transpose(0, 2, 1, 3).reshape(h // s, w // s, -1), p, axis=2)
def caja(a, r, f):  # filtro de vecindad en la rejilla
    q = np.pad(a, ((r, r), (0, 0)), 'edge'); q = np.concatenate([q[:, -r:], q, q[:, :r]], 1); return f(np.stack([q[i:i + a.shape[0], j:j + a.shape[1]] for i in range(2 * r + 1) for j in range(2 * r + 1)]), axis=0)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
h = lee(f); L = h @ np.array([.2126, .7152, .0722], np.float32); W = 4096
# el sol al centro del panorama
g = np.minimum(L, np.percentile(L, 99.9)); xs = np.arange(W) / W * 2 * np.pi; m = (g ** 3).sum(0); a = np.arctan2((m * np.sin(xs)).sum(), (m * np.cos(xs)).sum()) / (2 * np.pi) * W; h = np.roll(h, int(W / 2 - a), 1); L = np.roll(L, int(W / 2 - a), 1)
r = h[..., 0] / np.maximum(h[..., 2], 1e-5)
if k == 3: al = np.ones_like(L); ref = suave(caja(caja(rej(L, 64, 80), 2, np.max), 3, np.mean), 0, 0); s = L / ref
else:
    lo = caja(caja(rej(r, 32, 4), [5, 6, 24][k], np.min), [4, 4, 6][k], np.mean); r0 = suave(np.minimum(lo, .74), 0, 0); hi = suave(caja(caja(rej(r, 32, 97), [5, 5, 10][k], np.max), [4, 4, 6][k], np.mean), 0, 0); hi = np.maximum(hi, r0 + .2)
    t = (r - r0) / (hi - r0); al = ss([.16, .14, .20][k], [.74, .62, .72][k], t); al = np.where(L > np.percentile(L, 99.4), 1, al) if k == 2 else al; el = (1023.5 - np.arange(1024)[:, None]) / 1024 * 90; al = al * (ss(.6, 4.5, el) if k == 0 else ss(0, 1.2, el))
    tope = np.median(L[al > .5]) * [2.2, 2., 3.][k]; L = tope * np.tanh(L / tope); Lc = np.where(al > .25, L, np.where(L > 0, np.median(L[al > .5]) * .5, 0)); ref = suave(caja(caja(rej(Lc, 64, 96), 2, np.max), 2, np.mean), 0, 0); s = L / np.maximum(ref, 1e-4)
print(F[k], 'cobertura', al.mean().round(3), 'sombreado', np.percentile(s[al > .5], [5, 25, 50, 75, 95]).round(2))
o = np.concatenate([np.clip(s, 0, 1) ** .8, al]) * 255; Image.fromarray(np.clip(o + .5, 0, 255).astype(np.uint8)).save(f'public/t/nube{k}.webp', quality=[84, 84, 80, 84][k], method=5); print(os.path.getsize(f'public/t/nube{k}.webp') // 1024, 'KB')
