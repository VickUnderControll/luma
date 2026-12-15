# Vista aérea real (PNOA, IGN, CC BY 4.0) de cada sitio, girada a los ejes del juego. Uso: python aire.py
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(R, 'public', 'town', 'aire'); os.makedirs(OUT, exist_ok=True)
E0, N0, C, S, W, PX = 738602.7, 4132475.4, .9913, .1316, 110., 480
Z = json.load(open(os.path.join(R, 'public', 'town', 'town.json'), encoding='utf8'))['zones']
def one(z):
    X, Y = z['x'], -z['z']; e, n, h, q = E0 + X * C - Y * S, N0 + X * S + Y * C, W * .64, 640
    u = f'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&SRS=EPSG:25829&BBOX={e-h},{n-h},{e+h},{n+h}&WIDTH={q}&HEIGHT={q}&FORMAT=image/jpeg'
    im = cv2.imdecode(np.frombuffer(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=50).read(), np.uint8), 1)
    s = q / (2 * h) * W / PX; a = np.array([[C, S], [-S, C]]) * s  # píxel de salida (x este, z sur) -> píxel de la ortofoto
    M = np.c_[a, np.array([q / 2, q / 2]) - a @ np.array([PX / 2, PX / 2])]
    o = cv2.warpAffine(im, M, (PX, PX), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP).astype(np.float32); o += (o - cv2.GaussianBlur(o, (0, 0), 1.6)) * .55
    o = np.clip((np.clip(o, 0, 255) / 255) ** .9 * 262 - 4, 0, 255).astype(np.uint8); cv2.imwrite(os.path.join(OUT, z['id'] + '.webp'), o, [cv2.IMWRITE_WEBP_QUALITY, 80]); return z['id'], o
with ThreadPoolExecutor(4) as p: L = dict(p.map(one, Z))
import sys
if len(sys.argv) > 1:
    t = []
    for z in Z: o = L[z['id']].copy(); cv2.circle(o, (PX // 2, PX // 2), round(z['r'] / W * PX), (80, 200, 255), 2); cv2.putText(o, z['id'], (8, 26), 0, .8, (255, 255, 255), 2); t.append(o)
    cv2.imwrite(sys.argv[1], np.vstack([np.hstack(t[i:i + 4]) for i in range(0, 12, 4)])[::2, ::2])
