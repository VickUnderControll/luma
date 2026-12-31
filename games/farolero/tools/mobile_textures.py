"""Reduce las texturas de la compilación para móvil (dist-movil/tex). No toca public/tex, que es la del PC.
Uso: python tools/mobile_textures.py [carpeta]"""
import sys, os, glob
from PIL import Image
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'dist-movil', 'tex')
BIG = {'tile_c': 1440, 'tile_n': 1024, 'kn_metal_c': 1024, 'kn_metal_n': 1024, 'kn_cloth_c': 1024, 'tree_c': 1024, 'tree_n': 1024, 'asphalt_c': 1024, 'hut_c': 1024, 'step_c': 1024, 'orange_leaves': 1024, 'bin': 1024, 'plaster_c': 1024, **{f'car_{k}_{c}': 1024 for k in ('hatch', 'sedan', 'suv') for c in 'cn'}}
b0 = b1 = g0 = g1 = 0
for f in sorted(glob.glob(os.path.join(D, '*'))):
    n = os.path.splitext(os.path.basename(f))[0]; im = Image.open(f); im.load(); w, h = im.size; b0 += os.path.getsize(f); g0 += w * h
    top = BIG.get(n, 512 if n.endswith(('_r', '_orm')) else 768); k = min(1, top / max(w, h)); s = (max(4, round(w * k)), max(4, round(h * k)))
    if s != (w, h): im = im.resize(s, Image.LANCZOS)
    if f.endswith('.png'): im.save(f, optimize=True)
    elif s != (w, h): im.save(f, quality=88, subsampling=0 if n.endswith('_n') else 2, optimize=True)
    b1 += os.path.getsize(f); g1 += s[0] * s[1]
M = 4 * 4 / 3 / 1e6
print(f'texturas: {b0/1e6:.1f} -> {b1/1e6:.1f} MB en disco, {g0*M:.0f} -> {g1*M:.0f} MB en la GPU')

# El pueblo: el móvil usa las texturas de 512, el mapa pequeño y retratos y árboles más ligeros
import shutil
P = os.path.join(D, '..', 'town')
if os.path.isdir(P) and os.path.abspath(P).split(os.sep)[-2] in ('dist-movil', 'dist-web'):
    size = lambda: sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(P) for f in fs)
    a = size(); shutil.rmtree(os.path.join(P, 'tex'), ignore_errors=True)
    if os.path.exists(os.path.join(P, 'map.webp')): os.remove(os.path.join(P, 'map.webp'))
    for f in glob.glob(os.path.join(P, 'boss', '*.webp')) + [os.path.join(P, 'ramas.png')]:
        im = Image.open(f); im.load(); k = (320 if f.endswith('.webp') else 1024) / im.size[0]
        if k < 1: im = im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS); im.save(f, **({'quality': 82} if f.endswith('.webp') else {'optimize': True}))
    print(f'pueblo: {a/1e6:.1f} -> {size()/1e6:.1f} MB en disco')
