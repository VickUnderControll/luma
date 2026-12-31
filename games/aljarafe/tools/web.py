"""Remata la versión web instalable (dist-web): texturas ligeras, icono, ficha de la app y lista de archivos que se guardan sin conexión.
Uso: python tools/web.py   (después de `vite build --outDir dist-web`). El sonido ya va en MP3, que Safari lee, y el juego corrige solo su retraso."""
import os, json, hashlib, glob
from PIL import Image
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); D = os.path.join(R, 'dist-web'); j = lambda *a: os.path.join(D, *a); NOMBRE = 'Aljarafe'
# Con las texturas enteras un iPhone se queda sin memoria. El suelo (s0..s7) se deja igual: el juego ya lo carga al tamaño que pide la calidad elegida
for f in sorted(glob.glob(j('t', '*.webp'))):
    n = os.path.basename(f); im = Image.open(f); w, h = im.size
    if w < 1024 or (n[0] == 's' and n[1].isdigit()): continue
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
    # canal a canal: si no, Pillow borra el color de lo transparente y las hojas salen con un cerco oscuro
    im = Image.merge(im.mode, [b.resize((w // 2, h // 2), Image.LANCZOS) for b in im.split()]); im.save(f, 'WEBP', quality=88, method=5, exact=True, alpha_quality=95)
ic = Image.open(os.path.join(R, 'electron/icon.png')).convert('RGBA'); fo = Image.new('RGBA', ic.size, '#1c4486'); fo.alpha_composite(ic); ic = fo.convert('RGB')
for n in (180, 192, 512): ic.resize((n, n), Image.LANCZOS).save(j(f'icono-{n}.png'), optimize=True)
json.dump({'name': NOMBRE, 'short_name': NOMBRE, 'lang': 'es', 'id': './', 'start_url': './', 'scope': './', 'display': 'standalone', 'display_override': ['fullscreen', 'standalone'], 'orientation': 'landscape', 'background_color': '#1c4486', 'theme_color': '#1c4486', 'icons': [{'src': f'icono-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': 'any'} for n in (192, 512)]}, open(j('app.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False)
h = open(j('index.html'), encoding='utf-8').read(); assert '__WEB' not in h and '</title>' in h
h = h.replace('</title>', f'</title><script>window.__WEB=1</script><link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icono-180.png"><link rel="icon" href="icono-192.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="{NOMBRE}"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="format-detection" content="telephone=no">', 1)
open(j('index.html'), 'w', encoding='utf-8').write(h)
L = []
for d, _, fs in os.walk(D):
    for f in fs:
        p = os.path.relpath(os.path.join(d, f), D).replace(os.sep, '/')
        if p in ('sw.js',) or f.startswith('.'): continue
        b = open(os.path.join(d, f), 'rb').read(); L.append(['./' if p == 'index.html' else p, hashlib.sha256(b).hexdigest()[:12], len(b)])
L.sort(); t = open(os.path.join(R, 'tools/sw.js'), encoding='utf-8').read(); v = hashlib.sha256((json.dumps(L) + t).encode()).hexdigest()[:10]
open(j('sw.js'), 'w', encoding='utf-8').write(t.replace('__VERSION__', v).replace('__LISTA__', json.dumps(L, separators=(',', ':'), ensure_ascii=False)))
print(f'web: {len(L)} archivos, {sum(x[2] for x in L)/1e6:.1f} MB, versión {v}')
