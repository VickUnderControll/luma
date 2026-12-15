"""2/3 · Monta el pueblo: funde volúmenes, clasifica cada tramo de pared (calle, medianera, patio), centra las calles, detecta árboles y escribe public/town/.
Uso: python build.py <carpeta con parsed.pkl y ortho.png> [--debug]"""
import time, sys, os, json, math, pickle, re, collections, zlib
import numpy as np, cv2
from multiprocessing import Pool
from parse import loc, unloc, utm
from geo import area, clean, union, merge
T0 = time.time()
def tick(m): print('%6.1f s' % (time.time() - T0), m, flush=True)
def main():
    D = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); d = pickle.load(open(D + '/parsed.pkl', 'rb'))
    X0, X1, Z0, Z1, RS = -900., 1800., -1100., 2150., .5
    W, H = int((X1 - X0) / RS), int((Z1 - Z0) / RS)
    px = lambda p, s=RS: np.round((np.asarray(p, float) - (X0, Z0)) / s * 256 - 128).astype(np.int32)  # coma fija de 8 bits para fillPoly
    def fill(img, rings, v, s=RS): cv2.fillPoly(img, [px(r, s).reshape(-1, 1, 2) for r in rings], v, shift=8)
    def smp(img, p, s=RS):  # valor del ráster en puntos
        i = np.floor((np.asarray(p) - (X0, Z0)) / s).astype(int); h, w = img.shape[:2]; return img[np.clip(i[..., 1], 0, h - 1), np.clip(i[..., 0], 0, w - 1)]
    inb = lambda p: (p[:, 0] > X0 + 5).any() and (p[:, 0] < X1 - 5).any() and (p[:, 1] > Z0 + 5).any() and (p[:, 1] < Z1 - 5).any()
    tick('datos leídos')
    # ---- 1 volúmenes
    G = collections.defaultdict(list)
    for ref, i, f, ext, holes in d['parts']:
        if inb(ext) and len(ext) > 2 and abs(area(ext)) > .6: G[ref, f].append((ext, holes))
    with Pool(10) as P: vol = [v for o in P.map(merge, list(G.items()), 60) for v in o]
    for v in vol: v['use'] = d['uses'].get(v['ref'], ('1_residential', 1975))
    print('volúmenes', len(d['parts']), '->', len(vol), 'vértices', sum(len(v['e']) for v in vol))
    tick('fundido')
    seed = lambda s: zlib.crc32(s.encode()) & 0xffff
    FACES = [(m[0], float(m[1]), float(m[2]), float(m[3])) for m in re.findall(r"axis: '(\w)', at: ([-\d.]+), r: \[([-\d.]+), ([-\d.]+)\]", open(ROOT + '/src/facades.js', encoding='utf8').read())]
    def face(a, b):  # tramo ya dibujado a mano en la plaza
        m = (a + b) / 2
        for ax, at, r0, r1 in FACES:
            c, w = (m[0], m[1]) if ax == 'x' else (m[1], m[0]); t = np.abs(b - a) / (np.hypot(*(b - a)) + 1e-9)
            if abs(c - at) < .8 and r0 - .3 < w < r1 + .3 and t[1 if ax == 'x' else 0] > .96: return True
        return False
    for v in vol:
        v['pl'] = np.abs(v['e'][0]).max() < 90 and any(face(a, b) for a, b in zip(v['e'], np.roll(v['e'], -1, 0))); s = seed(v['ref']); v['s'] = s; ind = v['use'][0][:1] in '3' or v['use'][0][:3] in ('2_a',); A = area(v['e']); v['A'] = A; v['ind'] = bool(ind and A > 60)
        v['H'] = 3.6 if v['f'] == 1 else v['f'] * 3.05 + .5
        if not v['pl']: v['H'] += (5.9 + (s % 7) * .25 - 3.6 if v['f'] == 1 and A > 120 else 1 + (s % 5) * .2) if v['ind'] else ((s >> 3) % 9 - 4) * .07
    tick('alturas')
    # ---- 2 qué es calle y qué es privado
    lab = np.zeros((H * 2, W * 2), np.uint16)
    for i, v in enumerate(sorted(vol, key=lambda v: v['f'])): v['i'] = i + 1; fill(lab, [v['e']] + v['h'], i + 1, .25)
    vol.sort(key=lambda v: v['i']); Hs = np.array([0.] + [v['H'] for v in vol])
    priv = np.zeros((H, W), np.uint8); urb = np.zeros((H, W), np.uint8)
    for ref, ex, inn in d['par']:
        road = 'A' in ref[:7] and int(ref[-5:]) >= 9000 if re.match(r'\d{5}A\d+$', ref) else False
        if road or not any(inb(e) for e in ex): continue
        fill(priv, ex, 1); 
        if inn: fill(priv, inn, 0)
        if not re.match(r'\d{5}A\d+$', ref): fill(urb, ex, 1)
    bld = (cv2.resize(lab, (W, H), interpolation=cv2.INTER_NEAREST) > 0).astype(np.uint8)
    osmA = []; KIND = lambda t: ('water' if t.get('natural') == 'water' or t.get('landuse') == 'basin' or t.get('leisure') == 'swimming_pool' or t.get('amenity') == 'fountain' else 'pitch' if t.get('leisure') in ('pitch', 'track') else 'albero' if t.get('amenity') == 'festival_grounds' or t.get('leisure') == 'playground' else 'park' if t.get('leisure') in ('park', 'garden') else 'grass' if t.get('landuse') == 'grass' else 'plaza' if t.get('place') == 'square' or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes') else 'cemetery' if t.get('landuse') == 'cemetery' else 'parking' if t.get('amenity') == 'parking' else None)
    for typ, t, g in d['osm']:
        k = KIND(t)
        if typ != 'n' and k: osmA += [(k, t, clean(p[:-1] if np.hypot(*(p[0] - p[-1])) < .1 else p, .1)) for p in g if len(p) > 3 and inb(p)]
    SMALLPARK = 1700
    for i, (k, t, p) in enumerate(osmA):  # las plazas ajardinadas pequeñas van pavimentadas
        if k == 'park' and (abs(area(p)) < SMALLPARK or t.get('name', '').startswith('Plaza')): osmA[i] = ('plaza', t, p)
    sq = np.zeros((H, W), np.uint8)
    for k, t, p in osmA:
        if k in ('plaza', 'park', 'albero', 'grass'): fill(sq, [p], 1)
    pub = ((priv == 0) & (bld == 0)) | ((sq == 1) & (bld == 0)); pub = pub.astype(np.uint8)
    dil = (cv2.distanceTransform(1 - (urb | bld), cv2.DIST_L2, 5) < 41).astype(np.uint8); urbz = (cv2.distanceTransform(dil, cv2.DIST_L2, 5) > 39).astype(np.uint8)
    tick('suelo'); print('suelo público urbano (ha)', round(float((pub & urbz).sum()) * RS * RS / 1e4, 1))
    np.savez_compressed(D + '/ras.npz', priv=priv, bld=bld, pub=pub, urbz=urbz, sq=sq)
    np.save(D + '/lab.npy', lab); pickle.dump(dict(vol=vol, osmA=osmA, Hs=Hs), open(D + '/vol.pkl', 'wb')); tick('guardado')
    if '--debug' in sys.argv:
        im = np.full((H, W, 3), (200, 225, 235), np.uint8); im[urbz > 0] = (235, 235, 235); im[priv > 0] = (170, 200, 215); im[(pub & urbz) > 0] = (150, 150, 150)
        for k, t, p in osmA: fill(im, [p], {'park': (120, 190, 120), 'plaza': (140, 170, 250), 'pitch': (90, 200, 90), 'albero': (120, 200, 240), 'water': (230, 170, 90)}.get(k, (200, 200, 120)))
        for v in vol: fill(im, [v['e']] + v['h'], (60, 60, 200) if v['ind'] else [(90, 90, 90), (110, 80, 60), (60, 110, 60), (60, 60, 60), (30, 30, 30), (0, 0, 0)][min(v['f'], 5)])
        cv2.imwrite(D + '/dbg.png', im); cv2.imwrite(D + '/dbg_s.jpg', cv2.resize(im, (W // 5, H // 5), interpolation=cv2.INTER_AREA)); a, b = int((-250 - X0) / RS), int((350 - Z0) / RS); cv2.imwrite(D + '/dbg_c.jpg', im[b:b + 1100, a:a + 1300])

if __name__ == '__main__': main()
