"""Remata la versión web instalable (dist-web): icono, ficha de la app, sonido para iPhone y lista de archivos que se guardan sin conexión.
Uso: python tools/web.py   (después de `vite build --outDir dist-web` y de tools/mobile_textures.py; necesita ffmpeg)"""
import os, json, hashlib, subprocess
from PIL import Image
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); D = os.path.join(R, 'dist-web'); j = lambda *a: os.path.join(D, *a)
ic = Image.open(os.path.join(R, 'resources/icon-512.png')).convert('RGB')
for n in (180, 192, 512): ic.resize((n, n), Image.LANCZOS).save(j(f'icono-{n}.png'), optimize=True)
json.dump({'name': 'El Farolero', 'short_name': 'El Farolero', 'lang': 'es', 'id': './', 'start_url': './', 'scope': './', 'display': 'standalone', 'display_override': ['fullscreen', 'standalone'], 'orientation': 'landscape', 'background_color': '#0b0a09', 'theme_color': '#0b0a09', 'icons': [{'src': f'icono-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': 'any'} for n in (192, 512)]}, open(j('app.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False)
# Safari no lee Ogg en todas las versiones; FLAC sí, y sin descuadrar los cortes
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', j('snd', 'sonidos.ogg'), '-ar', '32000', '-ac', '1', '-sample_fmt', 's16', '-compression_level', '12', '-map_metadata', '-1', j('snd', 'sonidos.flac')], check=True)
h = open(j('index.html'), encoding='utf-8').read(); assert '__WEB' not in h
h = h.replace('</title>', '</title><script>window.__WEB=1</script><link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icono-180.png"><link rel="icon" href="icono-192.png"><meta name="theme-color" content="#0b0a09"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="El Farolero"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="format-detection" content="telephone=no">', 1)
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
