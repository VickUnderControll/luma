"""Iconos de Android a partir de una captura del juego (resources/jefe-1024.jpg)."""
import os
from PIL import Image, ImageDraw, ImageEnhance
R = os.path.join(os.path.dirname(__file__), '..'); RES = os.path.join(R, 'android/app/src/main/res')
src = Image.open(os.path.join(R, 'resources/jefe-1024.jpg')).convert('RGB').crop((60, 20, 860, 820)); src = ImageEnhance.Brightness(src).enhance(1.12)
tight = src.crop((110, 70, 740, 700))  # el icono clásico no se recorta: encuadre más cerrado
tight.resize((512, 512), Image.LANCZOS).save(os.path.join(R, 'resources/icon-512.png'))
for d, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    p = os.path.join(RES, 'mipmap-' + d); os.makedirs(p, exist_ok=True); a, b = round(108 * k), round(48 * k)
    src.resize((a, a), Image.LANCZOS).save(p + '/ic_launcher_background.png'); Image.new('RGBA', (a, a), (0, 0, 0, 0)).save(p + '/ic_launcher_foreground.png')
    for n, r in (('ic_launcher', .2), ('ic_launcher_round', .5)):
        m = Image.new('L', (b * 4, b * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, b * 4 - 1, b * 4 - 1), radius=b * 4 * r, fill=255)
        i = tight.resize((b, b), Image.LANCZOS).convert('RGBA'); i.putalpha(m.resize((b, b), Image.LANCZOS)); i.save(f'{p}/{n}.png')
