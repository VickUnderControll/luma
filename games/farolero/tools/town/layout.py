"""3/3 · Convierte los edificios y rásteres en datos del juego: tramos de pared, tejados, tapias, calles, árboles, farolas, coches, relieve y el suelo pintado.
Uso: python layout.py <carpeta>  ->  public/town/town.json, ground.webp y <carpeta>/layout.pkl (para mapa.py)"""
import sys, os, json, math, pickle, time, collections, re
from multiprocessing import Pool
import numpy as np, cv2
from scipy import ndimage as ndi
from parse import unloc
from geo import area, clean
D = sys.argv[1] if len(sys.argv) > 1 else '.'; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = ROOT + '/public/town'
X0, X1, Z0, Z1, RS, CH = -900., 1800., -1100., 2150., .5, 64
W, H = int((X1 - X0) / RS), int((Z1 - Z0) / RS); T0 = time.time()
def tick(m): print('%6.1f s' % (time.time() - T0), m, flush=True)
px = lambda p, s=RS: np.round((np.asarray(p, float) - (X0, Z0)) / s * 256 - 128).astype(np.int32)
def fill(img, rings, v, s=RS): cv2.fillPoly(img, [px(r, s).reshape(-1, 1, 2) for r in rings], v, shift=8)
def smp(img, p, s=RS): i = np.floor((np.asarray(p) - (X0, Z0)) / s).astype(int); h, w = img.shape[:2]; return img[np.clip(i[..., 1], 0, h - 1), np.clip(i[..., 0], 0, w - 1)]
def bil(img, p, s=RS):
    if np.ndim(p) == 1:
        x, y = (p[0] - X0) / s - .5, (p[1] - Z0) / s - .5; i, j = min(max(int(x), 0), img.shape[1] - 2), min(max(int(y), 0), img.shape[0] - 2); u, v = min(max(x - i, 0), 1), min(max(y - j, 0), 1); return (img[j, i] * (1 - u) + img[j, i + 1] * u) * (1 - v) + (img[j + 1, i] * (1 - u) + img[j + 1, i + 1] * u) * v
    g = (np.asarray(p, float) - (X0, Z0)) / s - .5; return ndi.map_coordinates(img, [g[..., 1], g[..., 0]], order=1, mode='nearest')
cm = lambda a: np.round(np.asarray(a) * 100).astype(int)
MAINR = {'secondary', 'tertiary', 'secondary_link', 'tertiary_link', 'primary', 'trunk'}; CAR = MAINR | {'residential', 'unclassified', 'living_street', 'service', 'track'}
def trees_job(a):  # manchas verdes de la ortofoto -> copas
    y0, y1 = a; o = cv2.imread(D + '/oloc.png')[y0:y1].astype(np.float32); o = cv2.GaussianBlur(o, (0, 0), 1); B, G, R = o[..., 0], o[..., 1], o[..., 2]; L = (R + G + B) / 3
    m = ((2 * G - R - B > 7) & (L < 122) & (G >= R - 3)) | ((L < 78) & (G >= R - 4) & (G > B + 3)); m = ndi.binary_opening(m, iterations=1); dt = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5); ds = cv2.GaussianBlur(dt, (0, 0), 1.4)
    pk = (ds == cv2.dilate(ds, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))) & (ds > 1.3); ys, xs = np.nonzero(pk); return [(xs[i], ys[i] + y0, float(dt[ys[i], xs[i]]), float(2 * G[ys[i], xs[i]] - R[ys[i], xs[i]] - B[ys[i], xs[i]])) for i in range(len(xs))]
def main():
    os.makedirs(OUT, exist_ok=True); P = Pool(8); step = 700; tj = P.map_async(trees_job, [(i, min(i + step, H)) for i in range(0, H, step)])
    q = pickle.load(open(D + '/vol.pkl', 'rb')); vol, osmA, Hs = q['vol'], q['osmA'], q['Hs']; lab = np.load(D + '/lab.npy'); r = np.load(D + '/ras.npz'); priv, bld, pub, urbz, sq = (r[k] for k in ('priv', 'bld', 'pub', 'urbz', 'sq')); d = pickle.load(open(D + '/parsed.pkl', 'rb')); O = cv2.imread(D + '/oloc.png'); tick('leído')
    # ---- relieve (rejilla de 8 m, suavizada: el MDT viene en metros enteros)
    GS = 8; gx = np.arange(X0, X1 + 1, GS); gz = np.arange(Z0, Z1 + 1, GS); X, Z = np.meshgrid(gx, gz); E, N = unloc(X, Z)
    lon = np.linspace(-6.325, -6.282, 60); lat = np.linspace(37.285, 37.322, 60); from parse import utm
    LO, LA = np.meshgrid(lon, lat); e, n = utm(LA, LO); A = np.stack([e.ravel() - 739000, n.ravel() - 4132000, np.ones(3600), (e.ravel() - 739000) ** 2 / 1e6, (n.ravel() - 4132000) ** 2 / 1e6, (e.ravel() - 739000) * (n.ravel() - 4132000) / 1e6], 1); cl, *_ = np.linalg.lstsq(A, np.stack([LO.ravel(), LA.ravel()], 1), rcond=None)
    Q = np.stack([E.ravel() - 739000, N.ravel() - 4132000, np.ones(E.size), (E.ravel() - 739000) ** 2 / 1e6, (N.ravel() - 4132000) ** 2 / 1e6, (E.ravel() - 739000) * (N.ravel() - 4132000) / 1e6], 1) @ cl
    o0, a0, sx, sy = d['dg']; dem = ndi.gaussian_filter(d['dem'], 2.2); h = ndi.map_coordinates(dem, [(a0 - Q[:, 1]) / sy - .5, (Q[:, 0] - o0) / sx - .5], order=1, mode='nearest').reshape(X.shape); h = ndi.gaussian_filter(h, 1.1)
    gy = lambda p: ndi.map_coordinates(h, [(np.asarray(p, float)[..., 1] - Z0) / GS, (np.asarray(p, float)[..., 0] - X0) / GS], order=1, mode='nearest')
    h -= float(gy(np.array([[-2., 3.]]))[0]); road0 = lambda z: .28 * np.clip((z - 2) / 15, 0, 1) - .15 * (1 - np.clip((z + 17) / 8, 0, 1))
    dist = np.hypot(np.maximum(np.maximum(-18 - X, X - 13), 0), np.maximum(np.maximum(-20 - Z, Z - 27), 0)); k = np.clip((dist - 14) / 46, 0, 1); k = k * k * (3 - 2 * k); raw = h.copy(); h = h * k + road0(Z) * (1 - k); tick('relieve %.1f..%.1f m' % (h.min(), h.max()))
    # ---- calles: centradas entre las parcelas, con su semiancho real
    free = cv2.distanceTransform(np.where((pub > 0) | (urbz == 0), 1, 0).astype(np.uint8), cv2.DIST_L2, 5) * RS; roads = []; rn = {}; zm = np.zeros((H, W), np.uint8); [fill(zm, [p], 1) for k, t, p in osmA if k in ('plaza', 'park', 'albero', 'water', 'pitch')]; free2 = np.minimum(free, cv2.distanceTransform(1 - zm, cv2.DIST_L2, 5) * RS + .9); names = []; sdB = (cv2.distanceTransform(1 - bld, cv2.DIST_L2, 5) - cv2.distanceTransform(bld, cv2.DIST_L2, 5)) * RS; nsh = 0
    for typ, t, g in d['osm']:
        k = t.get('highway')
        if typ != 'w' or (k not in CAR and k not in ('footway', 'path', 'pedestrian', 'steps', 'cycleway')) or t.get('area') == 'yes' or t.get('service') == 'parking_aisle': continue
        p = g[0]
        if not ((p[:, 0] > X0) & (p[:, 0] < X1) & (p[:, 1] > Z0) & (p[:, 1] < Z1)).any(): continue
        L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = max(2, int(L[-1] / 3) + 1); s = np.linspace(0, L[-1], m); c = np.stack([np.interp(s, L, p[:, 0]), np.interp(s, L, p[:, 1])], 1); car = k in CAR
        nud = 0
        if car:
            for bx0, bx1, bz0, bz1, dx, dz in ((864, 892, 804, 862, -6.2, -1.3), (868, 920, 855, 882, .7, 3.6)):  # calles que rodean la plaza de España, según la ortofoto
                w_ = np.clip(np.minimum(np.minimum(c[:, 0] - bx0, bx1 - c[:, 0]), np.minimum(c[:, 1] - bz0, bz1 - c[:, 1])) / 5, 0, 1); nud += w_.sum(); c = c + w_[:, None] * np.array([dx, dz])
        mv = car and len(c) > 3 and bool((bil(sdB, c) < .9).any())
        if mv:  # el mapa abierto la dibuja encima de las casas: se corre al hueco de al lado
            ins = bil(sdB, c) < .9; tg = np.gradient(c, axis=0); tg /= np.hypot(*tg.T)[:, None] + 1e-9; nr = np.stack([-tg[:, 1], tg[:, 0]], 1); best = None
            for sg in (-1, 1):
                of = np.arange(0, 15.1, .5); F = np.stack([np.minimum(bil(sdB, c + nr * o * sg), 2.6) - o * .1 for o in of], 1); b = of[F.argmax(1)]; ok = bil(sdB, c + nr * (b * sg)[:, None]) > 1.2; sc = (b[ins & ok]).sum() + 30 * (ins & ~ok).sum()
                if best is None or sc < best[0]: best = (sc, b * sg, ok)
            use = np.flatnonzero(ins & best[2]); st_ = L[-1] / max(1, m - 1)
            if len(use):
                sh = np.zeros(m); w = np.zeros(m); j = np.arange(m); sh = np.interp(j, use, ndi.median_filter(best[1][use], 3, mode='nearest')); dn = np.min(np.abs(j[:, None] - use[None]), 1) * st_; gap = np.array([(use[use >= i].min() - use[use <= i].max()) * st_ if (use >= i).any() and (use <= i).any() else 99 for i in j]); w = np.where(gap < 45, 1, np.clip(1 - (dn - 3) / 9, 0, 1)); c = c + nr * (ndi.gaussian_filter1d(sh, 1.2, mode='nearest') * w)[:, None]
            a0, a1 = 0, len(c)
            while a1 - a0 > 3 and bil(sdB, c[a0]) < .8 and a0 * st_ < 40: a0 += 1
            while a1 - a0 > 3 and bil(sdB, c[a1 - 1]) < .8 and (len(c) - a1) * st_ < 40: a1 -= 1
            c = c[a0:a1]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; m = max(4, int(L[-1] / 3) + 1); s = np.linspace(0, L[-1], m); c = np.stack([np.interp(s, L, c[:, 0]), np.interp(s, L, c[:, 1])], 1); nsh += 1
        if car:
            for _ in range(2):
                tg = np.gradient(c, axis=0); tg /= np.hypot(*tg.T)[:, None] + 1e-9; nr = np.stack([-tg[:, 1], tg[:, 0]], 1); of = np.arange(-3.5, 3.6, .5); F = np.stack([np.minimum(bil(free, c + nr * o), 4.2 if mv or nud > 3 else 99) - abs(o) * .06 for o in of], 1); b = of[F.argmax(1)]; b = np.where(smp(urbz, c) > 0, b, 0); b = ndi.gaussian_filter1d(ndi.median_filter(b, 5, mode='nearest'), 1.5, mode='nearest'); w = np.minimum(1, np.minimum(s, L[-1] - s) / 6 + .3); c = c + nr * (b * w)[:, None]
            f = np.where(smp(zm, c) > 0, np.minimum(bil(free, c), 4), bil(free2, c)); u = smp(urbz, c) > 0; base = 3.4 if k in MAINR else 2 if k == 'track' else 2.6; w = np.where(u, np.clip(f - (1.7 if k in MAINR else 1.25), 1.7, 5.6 if k in MAINR else 4.6), base); w = ndi.gaussian_filter1d(ndi.minimum_filter1d(w, 3, mode='nearest'), 2, mode='nearest')
        else: w = np.full(m, .9 if k in ('path', 'steps') else 1.4)
        nm = t.get('name', ''); 
        if nm and nm not in rn: rn[nm] = len(names); names.append(nm)
        keep = [0]  # Douglas-Peucker en (x,z,r)
        q3 = np.c_[c, w]; st = [(0, m - 1)]; K = {0, m - 1}
        while st:
            a, b = st.pop()
            if b - a < 2: continue
            v = q3[b] - q3[a]; ll = np.hypot(v[0], v[1]) + 1e-9; tt = np.clip(((q3[a + 1:b, :2] - q3[a, :2]) @ v[:2]) / ll ** 2, 0, 1); e = np.hypot(*(q3[a + 1:b, :2] - q3[a, :2] - tt[:, None] * v[:2]).T) + np.abs(q3[a + 1:b, 2] - q3[a, 2] - tt * v[2]) * .7; i = int(e.argmax())
            if e[i] > .16: K.add(a + 1 + i); st += [(a, a + 1 + i), (a + 1 + i, b)]
        K = sorted(K); roads.append(dict(k=2 if k in MAINR else 3 if k == 'service' and smp(zm, c).mean() > .5 else 1 if k in ('residential', 'living_street', 'unclassified', 'service') else 3 if k == 'track' else 0, n=rn.get(nm, -1), p=q3[K], full=q3, ow=t.get('oneway') == 'yes'))
    tick('%d calles, %d nombres, %d recolocadas' % (len(roads), len(names), nsh))
    rd = np.full((H, W), 99., np.float32)  # distancia con signo al borde de la calzada
    for R in roads:
        if R['k'] == 0: continue
        F = R['full']
        for a, b in zip(F, F[1:]):
            w = max(a[2], b[2]) + 9; i0, i1 = int((min(a[0], b[0]) - w - X0) / RS), int((max(a[0], b[0]) + w - X0) / RS) + 1; j0, j1 = int((min(a[1], b[1]) - w - Z0) / RS), int((max(a[1], b[1]) + w - Z0) / RS) + 1; i0, j0 = max(i0, 0), max(j0, 0)
            if i1 <= i0 or j1 <= j0 or i0 >= W or j0 >= H: continue
            s = rd[j0:j1, i0:i1]; xx = X0 + (np.arange(i0, i0 + s.shape[1]) + .5) * RS - a[0]; zz = (Z0 + (np.arange(j0, j0 + s.shape[0]) + .5) * RS - a[1])[:, None]; v = b[:2] - a[:2]; tt = np.clip((xx * v[0] + zz * v[1]) / (v @ v + 1e-9), 0, 1); np.minimum(s, np.hypot(xx - tt * v[0], zz - tt * v[1]) - (a[2] + tt * (b[2] - a[2])), out=s)
    mainr = np.zeros((H // 8 + 1, W // 8 + 1), np.uint8)
    for R in roads:
        if R['k'] == 2:
            for a, b in zip(R['full'], R['full'][1:]): cv2.line(mainr, tuple(int(v) for v in ((a[0] - X0) / 4, (a[1] - Z0) / 4)), tuple(int(v) for v in ((b[0] - X0) / 4, (b[1] - Z0) / 4)), 1, 3)
    tick('distancia a la calzada')
    # ---- paredes
    ids = {}; base = {}
    for v in vol: base.setdefault(v['ref'], []).append(v)
    for rf, vs in base.items():
        b = max(vs, key=lambda v: v['A']); pts = np.concatenate([v['e'] for v in vs]); y = gy(pts); s = smp(pub, pts) if False else None; yy = float(np.percentile(y, 60))
        for v in vs: v['y'] = yy
    Y = np.array([0.] + [v['y'] for v in vol]); top = Hs + Y; pubD = cv2.distanceTransform(1 - ((pub > 0) & (urbz > 0) | (urbz == 0) & (bld == 0)).astype(np.uint8), cv2.DIST_L2, 5) * RS; nw = collections.Counter()
    ED = []  # todas las aristas de golpe: (volumen, a, b)
    for i, v in enumerate(vol, 1):
        v['w'] = []; v['front'] = None; v['best'] = 0
        for ring in [v['e']] + v['h']: ED += [(i, *ab) for ab in zip(ring, np.roll(ring, -1, 0))]
    ei = np.array([e[0] for e in ED]); A_, B_ = np.array([e[1] for e in ED]), np.array([e[2] for e in ED]); LL = np.hypot(*(B_ - A_).T); g = LL > .12; ei, A_, B_, LL = ei[g], A_[g], B_[g], LL[g]; U = (B_ - A_) / LL[:, None]; NR = np.stack([U[:, 1], -U[:, 0]], 1)
    MM = np.maximum(1, np.round(LL / .4).astype(int)); of = np.r_[0, np.cumsum(MM)]; ix = np.repeat(np.arange(len(MM)), MM); sj = np.arange(of[-1]) - of[ix]; PT = A_[ix] + U[ix] * ((sj + .5) / MM[ix] * LL[ix])[:, None]
    n1 = smp(lab, PT + NR[ix] * .3, .25).astype(int); n2 = smp(lab, PT + NR[ix] * .55, .25).astype(int); vi = ei[ix]; n = np.where((n1 == vi) | (n1 == 0), n2, n1); n[n == vi] = 0; street = (n == 0) & (smp(pubD, PT + NR[ix]) < .9); CAT = np.where(n > 0, n, np.where(street, -1, -2)); CAT = CAT.tolist()
    MNR = smp(mainr, (A_ + B_) / 2 + NR * 5, 4)
    for q, i in enumerate(ei.tolist()):
        v = vol[i - 1]; a, u, L, m = A_[q], U[q], LL[q], int(MM[q]); runs = []
        for ss, c in enumerate(CAT[of[q]:of[q + 1]]):
            if runs and runs[-1][0] == c: runs[-1][2] = ss + 1
            else: runs.append([c, ss, ss + 1])
        j = 0
        while len(runs) > 1 and j < len(runs):  # absorbe trocitos
            if (runs[j][2] - runs[j][1]) * L / m < .7:
                if j > 0: runs[j - 1][2] = runs[j][2]
                else: runs[1][1] = runs[0][1]
                runs.pop(j); j = 0; continue
            j += 1
        for c, s0, s1 in runs:
            pa, pb = a + u * (s0 / m * L), a + u * (s1 / m * L); l = (s1 - s0) / m * L
            if c > 0:
                hb = top[c] - v['y']
                if hb >= v['H'] + 1.6 or (hb >= v['H'] - .02 and vol[c - 1]['ref'] == v['ref']): continue
                v['w'].append((pa, pb, 2, hb)); nw[2] += 1
            else:
                ty = 0 if c == -1 else 1
                if ty == 0 and l > v['best']: v['best'] = l; v['front'] = u
                if ty == 0 and v['A'] > 9 and MNR[q]: ty = 3
                v['w'].append((pa, pb, ty, 0)); nw[ty] += 1
    tick('paredes %s' % dict(nw))
    for rf, vs in base.items():  # la cumbrera sigue a la fachada principal de la finca
        f = max(vs, key=lambda v: v['best'])
        for v in vs:
            if v['best'] < 2.5 and f['best'] >= 2.5: v['front'] = f['front']
            if v['front'] is None: e = np.roll(v['e'], -1, 0) - v['e']; k = int(np.hypot(*e.T).argmax()); v['front'] = e[k] / np.hypot(*e[k])
    # ---- tejados según la ortofoto
    lb2 = cv2.resize(lab, (W, H), interpolation=cv2.INTER_NEAREST); Of = O.astype(np.float32); objs = ndi.find_objects(lb2.astype(np.int32)); rt = collections.Counter()
    for i, v in enumerate(vol, 1):
        s = objs[i - 1] if i - 1 < len(objs) else None; v['rt'] = 1; v['rc'] = (150, 140, 130)
        if s is None: continue
        c = Of[s][lb2[s] == i]
        if len(c) < 4: continue
        B, G, Rr = np.median(c, 0); lum = (B + G + Rr) / 3; v['rc'] = (int(Rr), int(G), int(B)); w = Rr - B
        big = v['A'] > 260; v['rt'] = 2 if v['ind'] or (big and v['f'] <= 1 and w < 14) else 0 if (w > 9 and lum < 176 and v['A'] > 13) else 1; rt[v['rt']] += 1
    tick('tejados %s' % dict(rt))
    # ---- tapias de los solares y patios que dan a la calle
    walls = []; openb = cv2.dilate(bld, np.ones((3, 3), np.uint8)); ED = []
    for ref, ex, inn in d['par']:
        if re.match(r'\d{5}A\d+$', ref): continue
        for e in ex + inn:
            if ((e[:, 0] > X0 + 9) & (e[:, 0] < X1 - 9) & (e[:, 1] > Z0 + 9) & (e[:, 1] < Z1 - 9)).all(): ED.append(np.c_[e if area(e) > 0 else e[::-1], np.roll(e if area(e) > 0 else e[::-1], -1, 0)])
    ED = np.concatenate(ED); A_, B_ = ED[:, :2], ED[:, 2:]; LL = np.hypot(*(B_ - A_).T); g = LL > .6; A_, B_, LL = A_[g], B_[g], LL[g]; U = (B_ - A_) / LL[:, None]; NR = np.stack([U[:, 1], -U[:, 0]], 1)
    MM = np.maximum(1, np.round(LL / .5).astype(int)); of = np.r_[0, np.cumsum(MM)]; ix = np.repeat(np.arange(len(MM)), MM); p = A_[ix] + U[ix] * ((np.arange(of[-1]) - of[ix] + .5) / MM[ix] * LL[ix])[:, None]; nr = NR[ix]
    OK = ((smp(pub, p + nr * .9) > 0) & (smp(openb, p - nr * .35) == 0) & (smp(sq, p - nr * .6) == 0) & (smp(urbz, p) > 0)).tolist()
    for q in range(len(MM)):
        m, ok, L, a, u, j = int(MM[q]), OK[of[q]:of[q + 1]], LL[q], A_[q], U[q], 0
        while j < m:
            if not ok[j]: j += 1; continue
            k = j
            while k < m and ok[k]: k += 1
            if (k - j) * L / m > .9: walls.append((a + u * (j / m * L), a + u * (k / m * L)))
            j = k
    tick('tapias %d, %.0f m' % (len(walls), sum(math.hypot(*(b - a)) for a, b in walls)))
    pickle.dump(dict(vol=vol, roads=roads, names=names, walls=walls, h=h, raw=raw, rd=rd, osmA=osmA, tr=[t for o in tj.get() for t in o], free=free), open(D + '/layout.pkl', 'wb'), protocol=4); tick('guardado')
if __name__ == '__main__': main()
