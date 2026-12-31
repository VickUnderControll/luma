"""Texturas de piedras y aperos: color con la oclusión ya aplicada y relieve con la rugosidad en el azul. python3 -I tools/recursos/cosas.py <carpeta con *_tex.json>"""
import sys, json, os, glob
import numpy as np
from PIL import Image
D = sys.argv[1]; T = 0
for f in sorted(glob.glob(f'{D}/*_tex.json')):
    a = os.path.basename(f)[:-9]; j = json.load(open(f)); s = (j['px'],) * 2; im = lambda p: np.asarray(Image.open(p).convert('RGB').resize(s, Image.LANCZOS), np.float32)
    c = im(j['c']); n = im(j['n']) if j['n'] else np.full((*s, 3), 128., np.float32); m = im(j['a']) if j['a'] else np.full((*s, 3), (255., 200., 0.), np.float32); c = c * (.5 + .5 * m[..., :1] / 255); n = n.copy(); n[..., 2] = m[..., 1]
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'public/t/o_{a}.webp', quality=82, method=5); Image.fromarray(np.clip(n, 0, 255).astype(np.uint8)).save(f'public/t/o_{a}n.webp', quality=80, method=5); k = os.path.getsize(f'public/t/o_{a}.webp') + os.path.getsize(f'public/t/o_{a}n.webp'); T += k; print(a, k // 1024, 'KB', (c.mean((0, 1)) / 255).round(2), end='; ')
print('\ntotal', T // 1024, 'KB')
