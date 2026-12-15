"""Genera el arte de LUMA · Órbita: icono, icono adaptativo Android, splash,
icono de Play Store (512) y gráfico destacado (1024x500). Todo original, por código.

Uso:  python tools/make_assets.py     (desde games/orbita)
Requiere: pip install pillow numpy
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'resources')
ANDROID_RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
os.makedirs(RES, exist_ok=True)
random.seed(7)

BG_TOP = (7, 11, 38)
BG_BOT = (30, 13, 66)
TEAL = (95, 243, 214)
VIOLET = (127, 124, 255)
PINK = (255, 111, 216)


def gradient(w, h, top, bot):
    t = np.linspace(0, 1, h)[:, None, None]
    a = np.array(top)[None, None, :] * (1 - t) + np.array(bot)[None, None, :] * t
    a = np.repeat(a, w, axis=1)
    return Image.fromarray(a.astype(np.uint8), 'RGB').convert('RGBA')


def glow(size, color, alpha=1.0, falloff=2.2):
    r = size / 2
    y, x = np.mgrid[0:size, 0:size]
    d = np.sqrt((x - r) ** 2 + (y - r) ** 2) / r
    a = np.clip(1 - d, 0, 1) ** falloff * 255 * alpha
    img = np.zeros((size, size, 4), np.uint8)
    img[..., 0], img[..., 1], img[..., 2] = color
    img[..., 3] = a.astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def add(base, over, xy):
    """Mezcla aditiva aproximada (para brillos)."""
    x, y = int(xy[0]), int(xy[1])
    layer = Image.new('RGBA', base.size, (0, 0, 0, 0))
    layer.paste(over, (x, y), over)
    b = np.asarray(base).astype(np.float32)
    o = np.asarray(layer).astype(np.float32)
    a = o[..., 3:4] / 255.0
    b[..., :3] = np.clip(b[..., :3] + o[..., :3] * a, 0, 255)
    return Image.fromarray(b.astype(np.uint8), 'RGBA')


def sphere(size, color, light=(0.32, 0.28)):
    r = size / 2
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    nx, ny = (x - r) / r, (y - r) / r
    d2 = nx ** 2 + ny ** 2
    mask = d2 <= 1
    lx, ly = light
    dl = np.sqrt((nx + lx) ** 2 + (ny + ly) ** 2)
    shade = np.clip(1.15 - dl * 0.75, 0.12, 1.2)
    c = np.array(color, np.float32)
    rgb = np.clip(c[None, None, :] * shade[..., None] + np.clip(0.5 - dl, 0, 1)[..., None] * 255 * 0.8, 0, 255)
    # bandas suaves
    bands = (np.sin(ny * 9 + nx * 1.5) * 0.06)[..., None]
    rgb = np.clip(rgb * (1 + bands), 0, 255)
    img = np.zeros((size, size, 4), np.uint8)
    img[..., :3] = rgb.astype(np.uint8)
    edge = np.clip((1 - np.sqrt(d2)) * r * 1.5, 0, 1)
    img[..., 3] = (mask * edge * 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def stars(img, n, scale):
    d = ImageDraw.Draw(img)
    w, h = img.size
    for _ in range(n):
        x, y = random.random() * w, random.random() * h
        s = random.random() * 1.6 * scale + 0.4
        a = int(120 + random.random() * 135)
        d.ellipse((x - s, y - s, x + s, y + s), fill=(255, 255, 255, a))
    return img


def scene(w, h, planet_c, planet_r, with_bg=True, star_n=120):
    """Planeta con anillo-órbita discontinua, chispa brillante y estela."""
    s = min(w, h) / 1024
    img = gradient(w, h, BG_TOP, BG_BOT) if with_bg else Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if with_bg:
        img = add(img, glow(int(900 * s), TEAL, 0.75, 1.3), (w * 0.05 - 450 * s + 200 * s, h * 0.15 - 450 * s))
        img = add(img, glow(int(1000 * s), PINK, 0.6, 1.3), (w * 0.95 - 500 * s, h * 0.9 - 500 * s))
        img = add(img, glow(int(800 * s), VIOLET, 0.6, 1.4), (w * 0.5 - 400 * s, h * 0.5 - 400 * s))
        img = stars(img, star_n, s)
    cx, cy = planet_c
    R = planet_r
    o = R * 1.75
    # halo atmosférico
    img = add(img, glow(int(R * 5.2), VIOLET, 0.6, 1.8), (cx - R * 2.6, cy - R * 2.6))
    # órbita discontinua
    ov = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    segs = 28
    for i in range(segs):
        a0 = i * 360 / segs
        d.arc((cx - o, cy - o, cx + o, cy + o), a0, a0 + 360 / segs * 0.5, fill=(190, 240, 255, 150), width=max(2, int(R * 0.06)))
    img = Image.alpha_composite(img, ov)
    # planeta
    sp = sphere(int(R * 2), (127, 124, 255))
    img.alpha_composite(sp, (int(cx - R), int(cy - R)))
    # anillo del planeta
    ring = Image.new('RGBA', img.size, (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rw, rh = R * 1.8, R * 0.5
    rd.ellipse((cx - rw, cy - rh, cx + rw, cy + rh), outline=(210, 220, 255, 200), width=max(3, int(R * 0.12)))
    ring = ring.rotate(18, center=(cx, cy), resample=Image.BICUBIC)
    # ocultar la parte trasera del anillo tras el planeta
    mask = Image.new('L', img.size, 255)
    ImageDraw.Draw(mask).pieslice((cx - R, cy - R, cx + R, cy + R), 180, 360, fill=0)
    ring.putalpha(Image.fromarray(np.minimum(np.asarray(ring)[..., 3], np.asarray(mask))))
    img = Image.alpha_composite(img, ring)
    # estela + chispa
    ang = math.radians(140)
    px, py = cx + math.cos(ang) * o, cy + math.sin(ang) * o
    trail = Image.new('RGBA', img.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(trail)
    for i in range(40):
        a = ang - math.radians(i * 2.4)
        k = 1 - i / 40
        x, y = cx + math.cos(a) * o, cy + math.sin(a) * o
        rr = R * 0.09 * k + 1
        td.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(170, 245, 255, int(230 * k)))
    trail = trail.filter(ImageFilter.GaussianBlur(R * 0.02 + 0.5))
    img = Image.alpha_composite(img, trail)
    img = add(img, glow(int(R * 1.9), (159, 233, 255), 1.0, 2.0), (px - R * 0.95, py - R * 0.95))
    img = add(img, glow(int(R * 0.8), (255, 255, 255), 1.0, 1.2), (px - R * 0.4, py - R * 0.4))
    return img


def font(size):
    for f in ['C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def save(img, path, size=None):
    if size:
        img = img.resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print('  ', os.path.relpath(path, ROOT))


def main():
    print('Generando arte...')
    icon = scene(1024, 1024, (512, 540), 230)
    save(icon.convert('RGB'), os.path.join(RES, 'icon-1024.png'))
    save(icon.convert('RGB'), os.path.join(RES, 'playstore-icon-512.png'), 512)
    save(icon, os.path.join(ROOT, 'public', 'favicon.png'), 192)

    # Primer plano adaptativo (zona segura = 66% central) sin fondo
    fg = scene(1024, 1024, (512, 525), 165, with_bg=False)
    bgimg = gradient(1024, 1024, BG_TOP, BG_BOT)
    bgimg = add(bgimg, glow(900, VIOLET, 0.35, 1.5), (62, 62))
    bgimg = stars(bgimg, 60, 1)

    # Gráfico destacado 1024x500
    fw, fh = 1024, 500
    feat = gradient(fw, fh, BG_TOP, BG_BOT)
    feat = add(feat, glow(900, TEAL, 0.7, 1.3), (-300, -350))
    feat = add(feat, glow(900, PINK, 0.55, 1.3), (500, 0))
    feat = stars(feat, 160, 0.6)
    planet = scene(1024, 1024, (512, 512), 210, with_bg=False).resize((560, 560), Image.LANCZOS)
    feat.alpha_composite(planet, (560, -30))
    d = ImageDraw.Draw(feat)
    f1, f2 = font(150), font(40)
    txt_layer = Image.new('RGBA', feat.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(txt_layer)
    td.text((70, 120), 'LUMA', font=f1, fill=(95, 243, 214, 255))
    blur = txt_layer.filter(ImageFilter.GaussianBlur(14))
    feat = Image.alpha_composite(feat, blur)
    feat = Image.alpha_composite(feat, txt_layer)
    d = ImageDraw.Draw(feat)
    d.text((70, 120), 'LUMA', font=f1, fill=(235, 255, 252, 255))
    d.text((84, 300), 'Ó R B I T A', font=f2, fill=(207, 233, 255, 230))
    save(feat.convert('RGB'), os.path.join(RES, 'feature-graphic-1024x500.png'))

    # Splash
    sp = gradient(2732, 2732, BG_TOP, BG_BOT)
    sp = stars(sp, 400, 2)
    logo = scene(1024, 1024, (512, 512), 200, with_bg=False).resize((900, 900), Image.LANCZOS)
    sp.alpha_composite(logo, (916, 916))
    save(sp.convert('RGB'), os.path.join(RES, 'splash-2732.png'))

    # Portadas para portales web (CrazyGames, GameDistribution, itch.io…)
    for (cw, ch) in [(1920, 1080), (800, 1200), (800, 800), (630, 500)]:
        cov = gradient(cw, ch, BG_TOP, BG_BOT)
        m = min(cw, ch)
        cov = add(cov, glow(int(m * 1.2), TEAL, 0.6, 1.3), (-m * 0.3, -m * 0.4))
        cov = add(cov, glow(int(m * 1.2), PINK, 0.5, 1.3), (cw - m * 0.8, ch - m * 0.7))
        cov = stars(cov, int(cw * ch / 6000), m / 1024)
        landscape = cw > ch * 1.2
        ps = int(m * (0.95 if landscape else 0.8))
        pl = scene(1024, 1024, (512, 512), 210, with_bg=False).resize((ps, ps), Image.LANCZOS)
        px = int(cw - ps * 0.95) if landscape else (cw - ps) // 2
        py = (ch - ps) // 2 if landscape else int(ch - ps * 0.98)
        cov.alpha_composite(pl, (px, py))
        fs_ = int(m * (0.2 if landscape else 0.24))
        f1_, f2_ = font(fs_), font(int(fs_ * 0.27))
        tl = Image.new('RGBA', cov.size, (0, 0, 0, 0))
        td_ = ImageDraw.Draw(tl)
        tw = td_.textlength('LUMA', font=f1_)
        tx = int(cw * 0.07) if landscape else int((cw - tw) / 2)
        ty = int(ch * 0.3) if landscape else int(ch * 0.08)
        td_.text((tx, ty), 'LUMA', font=f1_, fill=(95, 243, 214, 255))
        cov = Image.alpha_composite(cov, tl.filter(ImageFilter.GaussianBlur(m / 60)))
        d_ = ImageDraw.Draw(cov)
        d_.text((tx, ty), 'LUMA', font=f1_, fill=(235, 255, 252, 255))
        sw = d_.textlength('O R B I T', font=f2_)
        d_.text((tx + (0 if landscape else (tw - sw) / 2), ty + fs_ * 1.15), 'O R B I T', font=f2_, fill=(207, 233, 255, 235))
        save(cov.convert('RGB'), os.path.join(RES, 'web', f'cover-{cw}x{ch}.png'))

    if os.path.isdir(ANDROID_RES):
        print('Escribiendo recursos Android...')
        dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
        circle = Image.new('L', (1024, 1024), 0)
        ImageDraw.Draw(circle).ellipse((0, 0, 1023, 1023), fill=255)
        round_icon = icon.copy(); round_icon.putalpha(circle)
        for name, k in dens.items():
            folder = os.path.join(ANDROID_RES, f'mipmap-{name}')
            save(icon.convert('RGB'), os.path.join(folder, 'ic_launcher.png'), int(48 * k))
            save(round_icon, os.path.join(folder, 'ic_launcher_round.png'), int(48 * k))
            save(fg, os.path.join(folder, 'ic_launcher_foreground.png'), int(108 * k))
            save(bgimg.convert('RGB'), os.path.join(folder, 'ic_launcher_background.png'), int(108 * k))
        # icono adaptativo: fondo como imagen
        anydpi = os.path.join(ANDROID_RES, 'mipmap-anydpi-v26')
        os.makedirs(anydpi, exist_ok=True)
        xml = ('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
               '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
               '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
               '    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
        for n in ('ic_launcher.xml', 'ic_launcher_round.xml'):
            with open(os.path.join(anydpi, n), 'w', encoding='utf-8') as fh_:
                fh_.write(xml)
        # splash en todas las carpetas drawable existentes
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
