"""Genera el arte de LUMA · Prisma: icono, icono adaptativo Android, splash,
icono de Play Store (512) y gráfico destacado (1024x500). Todo original, por código.

Uso:  python tools/make_assets.py     (desde games/prisma)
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

BG_TOP = (13, 6, 24)
BG_BOT = (42, 16, 64)
TEAL = (255, 210, 122)
VIOLET = (127, 124, 255)
PINK = (255, 111, 216)
BLUE = (95, 155, 255)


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


def glow_layer(size, draw_fn, blur):
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    return layer, layer.filter(ImageFilter.GaussianBlur(blur))


FACES = [(255, 79, 122), (63, 240, 208), (255, 210, 61)]


def background(w, h, center=None):
    cx, cy = center if center else (w / 2, h / 2)
    s = min(w, h) / 1024
    img = gradient(w, h, BG_TOP, BG_BOT)
    img = add(img, glow(int(1100 * s), PINK, 0.45, 1.3), (w * 0.1 - 550 * s, h * 0.1 - 550 * s))
    img = add(img, glow(int(1100 * s), BLUE, 0.4, 1.3), (w * 0.9 - 550 * s, h * 0.9 - 550 * s))
    # abanico de rayos desde el centro
    rays = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    L = math.hypot(w, h)
    for i in range(12):
        a = i * math.tau / 12 + 0.13
        c = FACES[i % 3]
        rd.polygon([(cx, cy), (cx + math.cos(a - 0.07) * L, cy + math.sin(a - 0.07) * L), (cx + math.cos(a + 0.07) * L, cy + math.sin(a + 0.07) * L)], fill=c + (22,))
    img = Image.alpha_composite(img, rays.filter(ImageFilter.GaussianBlur(10 * s)))
    return stars(img, int(130 * w * h / 1024 / 1024) + 20, s)


def shard(img, x, y, ang, col, s):
    """Cristal alargado que apunta en la dirección ang, con estela."""
    ca, sa = math.cos(ang), math.sin(ang)
    tr = Image.new('RGBA', img.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(tr)
    for i in range(30):
        k = i / 30
        bx, by = x - ca * (20 + k * 130) * s, y - sa * (20 + k * 130) * s
        r = (9 - k * 7) * s
        td.ellipse((bx - r, by - r, bx + r, by + r), fill=col + (int(160 * (1 - k)),))
    img = add(img, tr.filter(ImageFilter.GaussianBlur(6 * s)), (0, 0))
    img = add(img, glow(int(110 * s), col, 0.9, 1.7), (x - 55 * s, y - 55 * s))
    pts = [(x + ca * 34 * s, y + sa * 34 * s), (x - sa * 17 * s, y + ca * 17 * s), (x - ca * 24 * s, y - sa * 24 * s), (x + sa * 17 * s, y - ca * 17 * s)]
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.polygon(pts, fill=tuple(int(c * 0.8 + 50) for c in col) + (255,), outline=(255, 255, 255, 230))
    ld.line([pts[0], pts[2]], fill=(255, 255, 255, 140), width=max(1, int(2 * s)))
    return Image.alpha_composite(img, layer)


def scene(w, h, center, R, with_bg=True, star_n=120):
    """Prisma triangular con caras de colores, haces refractados y cristales llegando."""
    cx, cy = center
    s = R / 230
    img = background(w, h, center) if with_bg else Image.new('RGBA', (w, h), (0, 0, 0, 0))
    PR = 250 * s
    # haz de salida refractado en arcoíris
    L = 900 * s
    for i, c in enumerate(FACES):
        a = math.radians(62 + i * 5)
        sh, gl = glow_layer((w, h), lambda d, a=a, c=c: d.line([(cx, cy), (cx + math.cos(a) * L, cy + math.sin(a) * L)], fill=c + (230,), width=max(2, int(16 * s))), 20 * s)
        img = add(img, gl, (0, 0)); img = add(img, gl, (0, 0)); img = add(img, sh, (0, 0))
    # cristales entrantes
    img = shard(img, cx - 10 * s, cy - 370 * s, math.radians(90), FACES[0], s * 1.5)
    img = shard(img, cx + 360 * s, cy + 120 * s, math.radians(200), FACES[1], s * 1.5)
    img = shard(img, cx - 360 * s, cy + 120 * s, math.radians(-20), FACES[2], s * 1.5)
    # halo
    img = add(img, glow(int(PR * 4.2), (255, 220, 160), 0.55, 1.8), (cx - PR * 2.1, cy - PR * 2.1))
    # prisma (vértice abajo): caras arriba, abajo-derecha, abajo-izquierda
    verts = [(cx + math.cos(math.radians(a)) * PR, cy + math.sin(math.radians(a)) * PR) for a in (-30, 90, 210)]
    glass = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glass).polygon(verts, fill=(220, 215, 255, 70))
    gd = ImageDraw.Draw(glass)
    for v in verts:
        gd.line([v, (cx + (cx - v[0]) * 0.45, cy + (cy - v[1]) * 0.45)], fill=(255, 255, 255, 70), width=max(1, int(4 * s)))
    img = Image.alpha_composite(img, glass)
    edges = [(verts[2], verts[0], FACES[0]), (verts[0], verts[1], FACES[1]), (verts[1], verts[2], FACES[2])]
    for a, b, c in edges:
        sh, gl = glow_layer((w, h), lambda d, a=a, b=b, c=c: d.line([a, b], fill=c + (255,), width=max(4, int(34 * s))), 26 * s)
        for _ in range(4):
            img = add(img, gl, (0, 0))
        img = Image.alpha_composite(img, sh)
        core = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(core).line([a, b], fill=(255, 255, 255, 235), width=max(2, int(8 * s)))
        img = Image.alpha_composite(img, core.filter(ImageFilter.GaussianBlur(1)))
    for v in verts:
        img = add(img, glow(int(70 * s), (255, 255, 255), 0.9, 1.5), (v[0] - 35 * s, v[1] - 35 * s))
    # núcleo de luz
    img = add(img, glow(int(170 * s), (255, 240, 220), 1.0, 1.8), (cx - 85 * s, cy - 85 * s))
    img = add(img, glow(int(60 * s), (255, 255, 255), 1.0, 1.0), (cx - 30 * s, cy - 30 * s))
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
    feat = background(fw, fh)
    planet = scene(1024, 1024, (512, 512), 210, with_bg=False).resize((560, 560), Image.LANCZOS)
    feat.alpha_composite(planet, (560, -30))
    d = ImageDraw.Draw(feat)
    f1, f2 = font(150), font(40)
    txt_layer = Image.new('RGBA', feat.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(txt_layer)
    td.text((70, 120), 'LUMA', font=f1, fill=(255, 210, 122, 255))
    blur = txt_layer.filter(ImageFilter.GaussianBlur(14))
    feat = Image.alpha_composite(feat, blur)
    feat = Image.alpha_composite(feat, txt_layer)
    d = ImageDraw.Draw(feat)
    d.text((70, 120), 'LUMA', font=f1, fill=(235, 255, 252, 255))
    d.text((84, 300), 'P R I S M A', font=f2, fill=(207, 233, 255, 230))
    save(feat.convert('RGB'), os.path.join(RES, 'feature-graphic-1024x500.png'))

    # Splash
    sp = background(2732, 2732)
    logo = scene(1024, 1024, (512, 512), 200, with_bg=False).resize((900, 900), Image.LANCZOS)
    sp.alpha_composite(logo, (916, 916))
    save(sp.convert('RGB'), os.path.join(RES, 'splash-2732.png'))

    # Portadas para portales web (CrazyGames, GameDistribution, itch.io…)
    for (cw, ch) in [(1920, 1080), (800, 1200), (800, 800), (630, 500)]:
        cov = background(cw, ch)
        m = min(cw, ch)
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
        td_.text((tx, ty), 'LUMA', font=f1_, fill=(255, 210, 122, 255))
        cov = Image.alpha_composite(cov, tl.filter(ImageFilter.GaussianBlur(m / 60)))
        d_ = ImageDraw.Draw(cov)
        d_.text((tx, ty), 'LUMA', font=f1_, fill=(235, 255, 252, 255))
        sw = d_.textlength('P R I S M', font=f2_)
        d_.text((tx + (0 if landscape else (tw - sw) / 2), ty + fs_ * 1.15), 'P R I S M', font=f2_, fill=(207, 233, 255, 235))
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
