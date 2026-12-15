"""Genera el arte de LUMA · Marea: icono, icono adaptativo Android, splash,
icono de Play Store (512) y gráfico destacado (1024x500). Todo original, por código.

Uso:  python tools/make_assets.py     (desde games/marea)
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

SKY_TOP = (5, 10, 36)
SKY_BOT = (27, 42, 107)
SEA_TOP = (12, 75, 122)
SEA_BOT = (2, 11, 31)
BG_TOP = SKY_TOP
BG_BOT = SEA_BOT
CYAN = (111, 240, 255)
TEAL = CYAN
VIOLET = (127, 124, 255)
PINK = (255, 122, 184)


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


def glow_layer(size, draw_fn, blur, strength=1.0):
    """Dibuja con draw_fn en una capa y devuelve (nitida, brillo difuminado)."""
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    g = layer.filter(ImageFilter.GaussianBlur(blur))
    if strength != 1.0:
        a = np.asarray(g).astype(np.float32); a[..., 3] = np.clip(a[..., 3] * strength, 0, 255)
        g = Image.fromarray(a.astype(np.uint8), 'RGBA')
    return layer, g


def background(w, h, horizon=None):
    """Cielo nocturno arriba y mar de luz abajo."""
    horizon = int(h * 0.52) if horizon is None else int(horizon)
    img = gradient(w, h, SKY_TOP, SKY_BOT)
    sea = gradient(w, max(1, h - horizon), SEA_TOP, SEA_BOT)
    img.paste(sea, (0, horizon))
    s = min(w, h) / 1024
    sky = img.crop((0, 0, w, horizon))
    sky = stars(sky, int(140 * w * h / 1024 / 1024) + 20, s)
    img.paste(sky, (0, 0))
    img = add(img, glow(int(900 * s), CYAN, 0.35, 1.4), (w * 0.15 - 450 * s, horizon - 450 * s))
    # rayos de luz bajo el agua
    rays = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    for i in range(6):
        x = w * (0.08 + i * 0.18)
        ww = 26 * s + (i % 3) * 14 * s
        rd.polygon([(x - ww, horizon), (x + ww, horizon), (x + ww * 3 + 160 * s, h), (x - ww + 80 * s, h)], fill=(127, 216, 255, 26))
    img = Image.alpha_composite(img, rays.filter(ImageFilter.GaussianBlur(6 * s)))
    # plancton
    d = ImageDraw.Draw(img)
    for _ in range(int(60 * w * h / 1024 / 1024) + 10):
        x, y = random.random() * w, horizon + random.random() * (h - horizon)
        r = random.random() * 2.2 * s + 0.6
        d.ellipse((x - r, y - r, x + r, y + r), fill=(190, 246, 255, int(60 + random.random() * 100)))
    return img


def wave_pts(w, y0, amp, s, x0=0, x1=None):
    x1 = w if x1 is None else x1
    return [(x, y0 + amp * math.sin(x / (95 * s)) + amp * 0.4 * math.sin(x / (37 * s) + 1)) for x in np.linspace(x0, x1, 120)]


def scene(w, h, center, R, with_bg=True, star_n=120):
    """Chispa saltando fuera del mar a través de un aro de luz, con la luna detrás."""
    cx, cy = center
    s = R / 230
    horizon = cy + 60 * s
    img = background(w, h, horizon) if with_bg else Image.new('RGBA', (w, h), (0, 0, 0, 0))
    # luna creciente
    mx, my, mr = cx + 175 * s, cy - 205 * s, 62 * s
    img = add(img, glow(int(mr * 6), (207, 233, 255), 0.45, 1.6), (mx - mr * 3, my - mr * 3))
    moon = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    md = ImageDraw.Draw(moon)
    md.ellipse((mx - mr, my - mr, mx + mr, my + mr), fill=(240, 248, 255, 245))
    md.ellipse((mx - mr + mr * 0.45, my - mr - mr * 0.25, mx + mr + mr * 0.45, my + mr - mr * 0.25), fill=(0, 0, 0, 0))
    img = Image.alpha_composite(img, moon)
    # superficie del mar
    pts = wave_pts(w, horizon, 9 * s, s)
    sharp, soft = glow_layer((w, h), lambda d: d.line(pts, fill=(150, 240, 255, 255), width=max(2, int(5 * s))), 10 * s)
    img = add(img, soft, (0, 0)); img = add(img, soft, (0, 0)); img = Image.alpha_composite(img, sharp)
    # trayectoria parabólica: sale del agua, cruza el aro, vuelve a caer
    px, py = cx + 10 * s, cy - 120 * s          # punto alto (dentro del aro)
    def path(k):
        x = cx - 330 * s + k * 560 * s
        y = py + ((x - px) / (300 * s)) ** 2 * 260 * s
        return x, y
    ks = np.linspace(0, 0.57, 70)
    tr = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    td = ImageDraw.Draw(tr)
    for i, k in enumerate(ks):
        x, y = path(k)
        q = (i / len(ks)) ** 1.4
        rr = 2 + 16 * s * q
        col = (170, 245, 255, int(40 + 210 * q))
        td.ellipse((x - rr, y - rr, x + rr, y + rr), fill=col)
    img = add(img, tr.filter(ImageFilter.GaussianBlur(10 * s)), (0, 0)); img = add(img, tr.filter(ImageFilter.GaussianBlur(10 * s)), (0, 0))
    img = Image.alpha_composite(img, tr.filter(ImageFilter.GaussianBlur(1.5 * s)))
    # salpicadura donde cruza la superficie
    sp = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sp)
    sx = cx - 250 * s
    for i in range(14):
        a = math.radians(200 + i * 10)
        L = (30 + (i * 37) % 40) * s
        x, y = sx + math.cos(a) * L * 0.6, horizon - abs(math.sin(a)) * L
        r = (3 + (i % 3) * 1.5) * s
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(216, 247, 255, 220))
    img = add(img, sp.filter(ImageFilter.GaussianBlur(3 * s)), (0, 0)); img = Image.alpha_composite(img, sp)
    # aro de luz (mitad trasera, chispa, mitad delantera)
    rx, ry = 64 * s, 180 * s
    box = (px - rx, py - ry, px + rx, py + ry)
    back_s, back_g = glow_layer((w, h), lambda d: d.arc(box, -90, 90, fill=(111, 240, 255, 255), width=max(3, int(18 * s))), 18 * s)
    img = add(img, back_g, (0, 0)); img = add(img, back_g, (0, 0)); img = Image.alpha_composite(img, back_s)
    img = add(img, glow(int(330 * s), (127, 233, 255), 1.0, 1.7), (px - 165 * s, py - 165 * s))
    img = add(img, glow(int(90 * s), (255, 255, 255), 1.0, 1.2), (px - 45 * s, py - 45 * s))
    front_s, front_g = glow_layer((w, h), lambda d: d.arc(box, 90, 270, fill=(160, 248, 255, 255), width=max(3, int(18 * s))), 18 * s)
    img = add(img, front_g, (0, 0)); img = add(img, front_g, (0, 0)); img = add(img, front_g, (0, 0)); img = Image.alpha_composite(img, front_s)
    # perlas
    for i, k in enumerate([0.68, 0.76, 0.84]):
        x, y = path(k)
        y = min(y, horizon - 30 * s)
        img = add(img, glow(int(40 * s), (127, 249, 255), 0.9, 1.6), (x - 20 * s, y - 20 * s))
        dd = ImageDraw.Draw(img)
        r = 7 * s
        dd.polygon([(x, y - r * 1.3), (x + r, y), (x, y + r * 1.3), (x - r, y)], fill=(200, 252, 255, 255))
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
    bgimg = background(1024, 1024)

    # Gráfico destacado 1024x500
    fw, fh = 1024, 500
    feat = scene(fw, fh, (800, 300), 150)
    d = ImageDraw.Draw(feat)
    f1, f2 = font(150), font(40)
    txt_layer = Image.new('RGBA', feat.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(txt_layer)
    td.text((70, 70), 'LUMA', font=f1, fill=(111, 240, 255, 255))
    blur = txt_layer.filter(ImageFilter.GaussianBlur(14))
    feat = Image.alpha_composite(feat, blur)
    feat = Image.alpha_composite(feat, txt_layer)
    d = ImageDraw.Draw(feat)
    d.text((70, 70), 'LUMA', font=f1, fill=(235, 255, 252, 255))
    d.text((84, 245), 'M A R E A', font=f2, fill=(207, 233, 255, 230))
    save(feat.convert('RGB'), os.path.join(RES, 'feature-graphic-1024x500.png'))

    # Splash
    sp = scene(2732, 2732, (1366, 1366), 200)
    save(sp.convert('RGB'), os.path.join(RES, 'splash-2732.png'))

    # Portadas para portales web (CrazyGames, GameDistribution, itch.io…)
    for (cw, ch) in [(1920, 1080), (800, 1200), (800, 800), (630, 500)]:
        m = min(cw, ch)
        landscape = cw > ch * 1.2
        R_ = m * (0.2 if landscape else 0.27)
        cov = scene(cw, ch, (cw * 0.7, ch * 0.56) if landscape else (cw * 0.5, ch * 0.6), R_)
        fs_ = int(m * (0.2 if landscape else 0.24))
        f1_, f2_ = font(fs_), font(int(fs_ * 0.27))
        tl = Image.new('RGBA', cov.size, (0, 0, 0, 0))
        td_ = ImageDraw.Draw(tl)
        tw = td_.textlength('LUMA', font=f1_)
        tx = int(cw * 0.07) if landscape else int((cw - tw) / 2)
        ty = int(ch * 0.2) if landscape else int(ch * 0.08)
        td_.text((tx, ty), 'LUMA', font=f1_, fill=(111, 240, 255, 255))
        cov = Image.alpha_composite(cov, tl.filter(ImageFilter.GaussianBlur(m / 60)))
        d_ = ImageDraw.Draw(cov)
        d_.text((tx, ty), 'LUMA', font=f1_, fill=(235, 255, 252, 255))
        sw = d_.textlength('T I D E', font=f2_)
        d_.text((tx + (0 if landscape else (tw - sw) / 2), ty + fs_ * 1.15), 'T I D E', font=f2_, fill=(207, 233, 255, 235))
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
