"""Arte de tienda de los runners 3D LUMA a partir de renders reales del juego.

Entrada (en games/<juego>/resources/art/, generada con el script de capturas):
  icon.png  (1024x1024, primer plano del personaje)
  wide.png  (2048x1000, panorámica en plena carrera)
  tall.png  (1080x1920, vertical en plena carrera)

Salida: icono 1024 / 512, favicon, iconos Android (mipmaps + adaptativo), splash,
gráfico destacado 1024x500 y portadas web.

Uso:  python ../../luma-run/tools/make_run_assets.py <carpeta juego> <SUBTITULO> <color acento hex>
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance, ImageOps

ROOT = os.path.abspath(sys.argv[1])
SUB = sys.argv[2]
ACCENT = tuple(int(sys.argv[3].lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
RES = os.path.join(ROOT, 'resources')
ART = os.path.join(RES, 'art')
ANDROID_RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')


def font(size):
    for f in ['C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def save(img, path, size=None):
    if size:
        img = img.resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print('  ', os.path.relpath(path, ROOT))


def cover(img, w, h, focus=(0.5, 0.5)):
    """Recorta/escala como CSS object-fit: cover."""
    iw, ih = img.size
    s = max(w / iw, h / ih)
    img = img.resize((int(iw * s + 0.5), int(ih * s + 0.5)), Image.LANCZOS)
    iw, ih = img.size
    l = int((iw - w) * focus[0]); t = int((ih - h) * focus[1])
    return img.crop((l, t, l + w, t + h))


def vignette(img, strength=0.55):
    w, h = img.size
    y, x = np.mgrid[0:h, 0:w]
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2) / 1.42
    k = 1 - np.clip(d, 0, 1) ** 2.2 * strength
    a = np.asarray(img.convert('RGB')).astype(np.float32) * k[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')


def side_shade(img, frac=0.55, strength=0.6):
    """Oscurece el lado izquierdo para que el título se lea."""
    w, h = img.size
    x = np.linspace(0, 1, w)[None, :]
    k = 1 - np.clip(1 - x / frac, 0, 1) ** 1.6 * strength
    a = np.asarray(img.convert('RGB')).astype(np.float32) * k[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')


def title(img, x, y, size, center=False, sub=True):
    f1, f2 = font(size), font(int(size * 0.27))
    d = ImageDraw.Draw(img)
    tw = d.textlength('LUMA', font=f1)
    if center:
        x = int((img.size[0] - tw) / 2)
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.text((x, y), 'LUMA', font=f1, fill=ACCENT + (255,))
    img = Image.alpha_composite(img, layer.filter(ImageFilter.GaussianBlur(size / 9)))
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((x + size * 0.02, y + size * 0.04), 'LUMA', font=f1, fill=(0, 0, 0, 120))
    img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(size / 30)))
    d = ImageDraw.Draw(img)
    d.text((x, y), 'LUMA', font=f1, fill=(255, 250, 240, 255))
    if sub:
        spaced = ' '.join(SUB)
        sw = d.textlength(spaced, font=f2)
        sx = x + (tw - sw) / 2
        d.text((sx + 2, y + size * 1.12 + 2), spaced, font=f2, fill=(0, 0, 0, 140))
        d.text((sx, y + size * 1.12), spaced, font=f2, fill=(255, 244, 228, 240))
    return img


def main():
    print('Generando arte desde renders...')
    icon_src = Image.open(os.path.join(ART, 'icon.png')).convert('RGBA')
    # espejo: el corredor queda a la derecha y el título respira a la izquierda
    wide = ImageOps.mirror(Image.open(os.path.join(ART, 'wide.png')).convert('RGBA'))
    tall = Image.open(os.path.join(ART, 'tall.png')).convert('RGBA')

    icon = vignette(ImageEnhance.Color(icon_src).enhance(1.12), 0.5)
    # aro de luz del color del juego
    ring = Image.new('RGBA', icon.size, (0, 0, 0, 0))
    ImageDraw.Draw(ring).ellipse((40, 40, 984, 984), outline=ACCENT + (150,), width=14)
    icon = Image.alpha_composite(icon, ring.filter(ImageFilter.GaussianBlur(10)))
    save(icon.convert('RGB'), os.path.join(RES, 'icon-1024.png'))
    save(icon.convert('RGB'), os.path.join(RES, 'playstore-icon-512.png'), 512)
    save(icon, os.path.join(ROOT, 'public', 'favicon.png'), 192)

    # Gráfico destacado 1024x500
    feat = side_shade(cover(wide, 1024, 500, (0.62, 0.55)), 0.6, 0.55)
    feat = title(feat, 64, 120, 150)
    save(feat.convert('RGB'), os.path.join(RES, 'feature-graphic-1024x500.png'))

    # Splash (cuadrado grande, se recorta al centro en cada pantalla)
    sp = cover(tall, 2732, 2732, (0.5, 0.5))
    sp = vignette(sp, 0.35)
    sp = title(sp, 0, 820, 360, center=True)
    save(sp.convert('RGB'), os.path.join(RES, 'splash-2732.png'))

    # Portadas web
    for (cw, ch) in [(1920, 1080), (800, 1200), (800, 800), (630, 500)]:
        land = cw > ch * 1.2
        base = cover(wide if cw >= ch else tall, cw, ch, (0.5, 0.5))
        m = min(cw, ch)
        if land:
            base = side_shade(base, 0.6, 0.55)
            cov = title(base, int(cw * 0.06), int(ch * 0.26), int(m * 0.22))
        else:
            cov = title(vignette(base, 0.3), 0, int(ch * 0.08), int(m * 0.24), center=True)
        save(cov.convert('RGB'), os.path.join(RES, 'web', f'cover-{cw}x{ch}.png'))

    if os.path.isdir(ANDROID_RES):
        print('Escribiendo recursos Android...')
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        circle = Image.new('L', (1024, 1024), 0)
        ImageDraw.Draw(circle).ellipse((0, 0, 1023, 1023), fill=255)
        round_icon = icon.copy(); round_icon.putalpha(circle)
        # Adaptativo: el render a sangre como fondo; primer plano transparente (solo el aro)
        fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        bgimg = icon_src.resize((1024, 1024), Image.LANCZOS)
        bgimg = cover(bgimg, 1024, 1024)
        for name, k in dens.items():
            folder = os.path.join(ANDROID_RES, f'mipmap-{name}')
            save(icon.convert('RGB'), os.path.join(folder, 'ic_launcher.png'), int(48 * k))
            save(round_icon, os.path.join(folder, 'ic_launcher_round.png'), int(48 * k))
            save(fg, os.path.join(folder, 'ic_launcher_foreground.png'), int(108 * k))
            save(bgimg.convert('RGB'), os.path.join(folder, 'ic_launcher_background.png'), int(108 * k))
        anydpi = os.path.join(ANDROID_RES, 'mipmap-anydpi-v26')
        os.makedirs(anydpi, exist_ok=True)
        xml = ('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
               '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
               '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
        for n in ('ic_launcher.xml', 'ic_launcher_round.xml'):
            with open(os.path.join(anydpi, n), 'w', encoding='utf-8') as fh_:
                fh_.write(xml)
        for folder in os.listdir(ANDROID_RES):
            p = os.path.join(ANDROID_RES, folder, 'splash.png')
            if folder.startswith('drawable') and os.path.exists(p):
                w, h = Image.open(p).size
                s = max(w, h)
                img = sp.resize((s, s), Image.LANCZOS)
                l, t = (s - w) // 2, (s - h) // 2
                save(img.crop((l, t, l + w, t + h)).convert('RGB'), p)
    print('Listo.')


if __name__ == '__main__':
    main()
