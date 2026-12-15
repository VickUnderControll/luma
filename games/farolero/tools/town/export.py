"""4/4 · Mobiliario, árboles, zonas y ficheros finales: public/town/town.json y ground.webp.  Uso: python export.py <carpeta> [--debug]"""
import sys, os, json, math, pickle, time, collections
import numpy as np, cv2
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import layout as L
from layout import X0, X1, Z0, Z1, RS, CH, W, H, smp, bil, fill, cm, tick
D = sys.argv[1]; OUT = L.OUT; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(41075)
q = pickle.load(open(D + '/layout.pkl', 'rb')); vol, roads, names, walls, h, rd, osmA, tr, free = (q[k] for k in ('vol', 'roads', 'names', 'walls', 'h', 'rd', 'osmA', 'tr', 'free'))
r = np.load(D + '/ras.npz'); pub, bld, urbz, priv = r['pub'], r['bld'], r['urbz'], r['priv']; tick('leído')
PLZ = lambda p, m=0: (p[..., 0] > -21 - m) & (p[..., 0] < 16 + m) & (p[..., 1] > -23 - m) & (p[..., 1] < 30 + m)
du = cv2.distanceTransform(1 - urbz, cv2.DIST_L2, 5) * RS; di = cv2.distanceTransform(urbz, cv2.DIST_L2, 5) * RS; us = di - du  # + dentro del casco
bd = cv2.distanceTransform(1 - bld, cv2.DIST_L2, 5) * RS; am = {}
for k in ('park', 'plaza', 'albero', 'water', 'pitch', 'grass', 'cemetery'):
    m = np.zeros((H, W), np.uint8); [fill(m, [p], 1) for kk, t, p in osmA if kk == k]; am[k] = m
wd = cv2.distanceTransform(1 - am['water'], cv2.DIST_L2, 5) * RS; tick('máscaras')
# ---- sitios de los jefes: rincones reconocibles, medidos sobre la ortofoto (x, z, radio; at: por dónde se llega; home: dónde espera el jefe)
LOC = lambda cx, cz, a, u, v: (cx + u * math.cos(a) - v * math.sin(a), cz + u * math.sin(a) + v * math.cos(a))
zones = [dict(id='farolero', n='Plaza de Córdoba', x=-1.6, z=3, r=16), dict(id='vareador', n='Fuente de los Leones', x=47.8, z=495.7, r=12, home=[52.0, 491.8], at=[69.5, 505.6]), dict(id='feriante', n='Portada de la Feria', x=-216, z=326, r=15, home=[-216, 326], at=[-208.6, 344.6]), dict(id='almazarero', n='Torre de Resinas', x=325.9, z=558.4, r=9.5, home=[325.9, 557.5], at=[331.5, 570.2]), dict(id='sereno', n='Ermita de Belén', x=460.8, z=617, r=9.4, home=[460.8, 616.4], at=[447.4, 611.4]), dict(id='campanero', n='Santa María la Mayor', x=356, z=803, r=10.5, home=[356, 803], at=[369.5, 797.5]), dict(id='aguador', n='Depósito de Aguas', x=-102.6, z=657.4, r=9), dict(id='barrero', n='Parque Europa', x=-436, z=174.4, r=9.6), dict(id='calero', n='Sagrado Corazón', x=488.2, z=800.4, r=10, home=[488.2, 796.5], at=[493.8, 813.6]), dict(id='rejero', n='Santa Cruz del Humilladero', x=892.9, z=848.6, r=9.8), dict(id='segador', n='Plaza de Andalucía', x=-49.4, z=1029.8, r=9.2), dict(id='portero', n='Estadio Los Ventolines', x=631.6, z=1945.1, r=14.4)]
PASEO, LEON, PORT = (82.7, 522.2, .898), (44.7, 498., .863), (113., 560.4, -.633)
inl = lambda p, F, u0, u1, v0, v1: (lambda dx, dz, c, s: (dx * c + dz * s > u0) & (dx * c + dz * s < u1) & (dz * c - dx * s > v0) & (dz * c - dx * s < v1))(p[..., 0] - F[0], p[..., 1] - F[1], math.cos(F[2]), math.sin(F[2]))
RES, DEP = np.array([[320.9, 536.8], [330.9, 536.8], [331, 566.2], [321, 567.4]]), np.array([[-128.2, 645.4], [-100.6, 648.2], [-103.4, 669.4], [-130.6, 666]])
AP = np.array([(170, 290), (290, 262), (480, 390), (560, 330), (610, 365), (700, 265), (715, 275), (560, 500), (520, 545), (480, 548), (390, 520), (300, 490), (105, 462), (130, 370)], float); AP = np.c_[-54 + (AP[:, 0] - 450) * .1222, 1028.6 + (AP[:, 1] - 450) * .1222]
osmA = [(k, t, p) for k, t, p in osmA] + [('plaza', {'name': 'Plaza de la Torre de Resinas'}, RES), ('plaza', {'name': 'Plaza del Depósito'}, DEP), ('plaza', {'name': 'Plaza de Andalucía'}, AP)]
walls = [(a, b) for a, b in walls if not any(cv2.pointPolygonTest(P.astype(np.float32).reshape(-1, 1, 2), tuple(float(v) for v in (a + b) / 2), True) > -1.6 for P in (RES, DEP))]
# plazas y parques abiertos: el linde de la parcela no es una tapia
ANDA = np.array([[-86, 1007.6], [-73, 1006.6], [-49, 1020.6], [-43.5, 1027.6], [-51.5, 1040.1], [-77, 1033.6], [-93, 1028.1]], np.float32).reshape(-1, 1, 2); near_ = lambda q, a, b, d: (lambda t: math.hypot(*(np.array(a) + (np.array(b) - a) * t - q)) < d)(max(0, min(1, float(np.dot(q - np.array(a), np.array(b) - a) / np.dot(np.array(b) - a, np.array(b) - a)))))
mid = lambda a, b: (np.array(a) + np.array(b)) / 2
walls = [(a, b) for a, b in walls if not near_(mid(a, b), (597.7, 1987.3), (617, 1905), 2)]
walls = [(a, b) for a, b in walls if cv2.pointPolygonTest(ANDA, tuple(float(v) for v in mid(a, b)), True) < -7 and not near_(mid(a, b), (-34.6, 1022.8), (-37.7, 1029.8), 2) and not near_(mid(a, b), (-446, 193.4), (-491, 219.4), 4) and not near_(mid(a, b), (-450, 157), (-400, 130), 4) and not near_(mid(a, b), (441.7, 640), (441.7, 626), 4.5)]
W2 = []
for a, b in walls: # hueco en la tapia del recinto delante de la portada
    a, b = np.array(a, float), np.array(b, float)
    if -250 < mid(a, b)[0] < -228 and min(a[1], b[1]) < 334 and max(a[1], b[1]) > 318:
        c = lambda z: a + (b - a) * (z - a[1]) / (b[1] - a[1])
        lo, hi_ = (a, b) if a[1] < b[1] else (b, a)
        if lo[1] < 318: W2.append((a, c(318)) if a[1] < b[1] else (c(318), b))
        if hi_[1] > 334: W2.append((c(334), b) if a[1] < b[1] else (a, c(334)))
    else: W2.append((a, b))
# ninguna tapia corta una calle: hueco donde la línea cruza su eje
dens = lambda p: np.concatenate([p[i, :2] + (p[i + 1, :2] - p[i, :2]) * np.linspace(0, 1, max(2, int(np.hypot(*(p[i + 1, :2] - p[i, :2])) / .4) + 1))[:, None] for i in range(len(p) - 1)])
eje = cKDTree(np.concatenate([dens(np.asarray(R['p'], float)) for R in roads if R['k'] > 0 and len(R['p']) > 1])); walls = []; cut_ = 0
for a, b in W2:
    L_ = float(np.hypot(*(b - a))); n_ = max(2, int(L_ / .3) + 1); t_ = np.linspace(0, 1, n_); hitp = t_[eje.query(a + (b - a) * t_[:, None])[0] < 1.0]
    if not len(hitp): walls.append((a, b)); continue
    cut_ += 1; ok_ = np.abs(t_[:, None] - hitp[None]).min(1) * L_ > 2.4; i = 0
    while i < n_:
        if not ok_[i]: i += 1; continue
        j = i
        while j + 1 < n_ and ok_[j + 1]: j += 1
        if (t_[j] - t_[i]) * L_ > .6: walls.append((a + (b - a) * t_[i], a + (b - a) * t_[j]))
        i = j + 1
print('  tapias con hueco para la calle', cut_)
solid = bld
for z in zones: print('  ', z)
zc = np.array([[z['x'], z['z'], z['r']] for z in zones])
inz = lambda p, m=0: (np.hypot(p[..., 0, None] - zc[:, 0], p[..., 1, None] - zc[:, 1]) < zc[:, 2] + m).any(-1)
# ---- árboles
T = np.array([(X0 + (x + .5) * RS, Z0 + (y + .5) * RS, a * RS + .25, g) for x, y, a, g in tr]); keep = (smp(bld, T[:, :2]) == 0) & (smp(us, T[:, :2]) > -230) & ~PLZ(T, 0) & (smp(rd, T[:, :2]) > -1.3) & (smp(wd, T[:, :2]) > .5); T = T[keep]; T = T[np.argsort(-T[:, 2])]
kt = cKDTree(T[:, :2]); dead = np.zeros(len(T), bool)
for i in range(len(T)):
    if not dead[i]:
        for j in kt.query_ball_point(T[i, :2], max(2.2, T[i, 2] * .95)):
            if j > i: dead[j] = True
T = T[~dead]; out = []
P2 = T[:, :2].copy(); g = smp(rd, P2)
for i in np.flatnonzero((g < .55) & (g > -1.4)):  # fuera de la calzada
    gx, gz = bil(rd, P2[i] + (.6, 0)) - bil(rd, P2[i] - (.6, 0)), bil(rd, P2[i] + (0, .6)) - bil(rd, P2[i] - (0, .6)); n = math.hypot(gx, gz) + 1e-6; P2[i] += np.array([gx, gz]) / n * (.6 - g[i])
u, pk, pz, pb, fr = smp(us, P2) > 0, smp(am['park'], P2) > 0, smp(am['plaza'], P2) > 0, smp(pub, P2) > 0, smp(bd, P2); hs = rng.random(len(T)); ty = np.full(len(T), 3)
ty[u] = 1; ty[u & (T[:, 2] < 2.3)] = 0; ty[u & ~pb & (T[:, 2] < 2.1)] = 0; ty[pk] = np.where(hs[pk] < .42, 2, 1); ty[pk & (T[:, 2] < 1.35)] = 5; ty[pz & (hs < .1)] = 4; ty[(~u) & (T[:, 2] > 3.6)] = 1
ok = (smp(rd, P2) > .3) & (fr > .55) & ~((u & ~pb & ~pk) & (T[:, 2] < 1.4)) & ~inz(P2, -1.3)
T = np.c_[P2, np.clip(T[:, 2], .9, 5.5), ty][ok]
clear = inl(P2 if False else T, LEON, -9, 9.4, -17.6, 11.4) | inl(T, PASEO, -37, 36, -4.9, 4.9) | inl(T, PORT, -15.5, 13, -5, 10) | (np.hypot(T[:, 0] + 436, T[:, 1] - 174.4) < 11.3) | (np.hypot(T[:, 0] + 114.3, T[:, 1] - 655.4) < 8) | inl(T, (897, 833.4, .264), -9.5, 9.5, -7.5, 7.5); T = T[~clear]; extra = []
# el parque es un bosque: donde la ortofoto es copa continua, un árbol cada cinco metros
op = cv2.imread(D + '/oloc.png').astype(int); cop = ((op.sum(2) < 270) & (op[..., 1] >= op[..., 2] - 4)).astype(np.uint8); cop = cv2.morphologyEx(cop, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); gz_, gx_ = np.mgrid[380:566:5.2, -330:128:5.2]; G_ = np.c_[gx_.ravel(), gz_.ravel()] + rng.uniform(-1.5, 1.5, (gx_.size, 2)); G_ = G_[(smp(am['park'], G_) > 0) & (smp(cop, G_) > 0) & (smp(wd, G_) > 2.5) & (smp(bd, G_) > 2) & (smp(rd, G_) > 1.5)]; G_ = G_[~(inl(G_, LEON, -11, 11.4, -18.5, 12.4) | inl(G_, PASEO, -37, 36, -6.4, 6.4) | inl(G_, PORT, -15.5, 13, -6, 10))]; dn, _ = cKDTree(T[:, :2]).query(G_); G_ = G_[dn > 3.8]; h_ = rng.random(len(G_)); T = np.r_[T, np.c_[G_, 2.9 + rng.random(len(G_)) * 1.5, np.where(h_ < .3, 2, 1)]]; print('  arbolado del parque +', len(G_))
for v in np.arange(-13.4, 10, 3.75): extra += [(*LOC(*LEON, -9.1, v), 2.0, 0)] + ([(*LOC(*LEON, 9.5, v), 2.0, 0)] if v > -9 else [])
for u in np.arange(-33.5, 32.5, 6.6): extra += [(*LOC(*PASEO, u, s * 3.75), 1.9, 4) for s in (-1, 1)] + [(*LOC(*PASEO, u + 3.3, s * 3.55), .8, 5) for s in (-1, 1)]
for a0, a1 in ((-2.62, -1.12), (-.62, .42), (1.0, 1.35), (2.55, 3.2)): extra += [(-436 + 10.75 * math.cos(a), 174.4 + 10.75 * math.sin(a), .85, 5) for a in np.arange(a0 + .06, a1, .125)]
extra += [(-451.5, 182.2, 4.6, 1), (-446.5, 184.5, 4.6, 1), (-442, 183.6, 4.4, 1), (-450, 188.4, 4.2, 1), (-419.6, 165.2, 3.7, 1), (-413.6, 168.2, 3.8, 1), (-424.4, 166.2, 2.2, 0), (-414, 147.4, 3, 1), (-400, 151.4, 2.5, 1), (-392, 147.4, 4.4, 1), (-409, 156.4, 1.6, 0), (-405, 143.4, 1.6, 0), (-398, 157.4, 2.2, 1), (-442.5, 161.2, 1.4, 0), (-472, 195.4, 2.9, 1), (-483, 199, 2.6, 1), (456.8, 612.9, 1.9, 4), (465, 612.9, 1.9, 4), (456.4, 622.6, 1.9, 4), (464.6, 622.9, 1.9, 4), (-107.6, 624.2, 0, 1), (-137.8, 654.6, 4.6, 1), (-131, 659.4, 4.4, 1), (-143.6, 659, 4.4, 1), (-136.6, 662.4, 4.2, 1), *[(488.2 + dx, 800.4 + dz, 1.75, 0) for dx in (-10.6, -7.4, 8, 11.2) for dz in (-10, -5.4, 0, 4.8, 9.4, 14.8, 19.6) if math.hypot(dx, dz) > 10.9 and not (dx < -10 and dz < 2)], *[(-216 + dx, 326 + dz, r_, 1) for dx, dz, r_ in ((-9, -36, 3.4), (-3, -35, 3), (4, -34.4, 2.8), (9, -33.6, 2.8), (14, -33, 3), (-25, 15, 2.6), (-14, 16.4, 1.8), (3, 19, 1.8), (12, 20.4, 2.2), (21, 22, 2.4), (30, 24, 2.8))], (-83, 995.5, 4.6, 1), (-76.5, 994.8, 4.6, 1), (-81.5, 1001.8, 4.6, 1), (-75, 1001.2, 4.5, 1), (-105.8, 668.2, 1.9, 1), (-102.3, 646.4, 1.7, 0),
  # lo que se ve desde la calle: naranjos y palmeras de la iglesia, palmeras de la plaza de Andalucía
  (337, 812.5, 2, 0), (331.6, 815.6, 2.1, 4), (326.6, 817.6, 1.9, 0), (315, 820.3, 2.2, 4), (366.6, 797.2, 1.8, 0), (370.5, 793.5, 1.8, 0), (375, 783.5, 1.8, 0), (380.5, 777, 1.8, 0), (384, 771.5, 1.8, 0), (-73.7, 1024.4, 2, 4), (-79.2, 1024.8, 2, 4), (-84, 1025, 2.1, 4), (-74.8, 1028.6, 2.6, 4)]
RJ = lambda px, py: (892.9 + (px - 320) * .1719, 848.6 + (py - 320) * .1719)  # plaza de España, sobre la ortofoto
extra += [(*RJ(*p), 1.7, 0) for p in ((296, 133), (288, 167), (308, 186), (292, 253), (260, 199), (274, 221), (264, 260), (238, 291), (254, 296), (224, 333), (242, 335), (222, 349), (240, 355), (274, 368), (290, 375), (306, 381), (320, 383), (337, 385), (354, 386), (390, 372), (407, 373), (404, 390), (406, 296), (423, 298), (400, 330), (416, 333), (417, 257), (432, 262), (401, 208), (309, 80), (337, 106), (305, 98))] + [(*RJ(*p), r_, 1) for p, r_ in (((402, 98), 3.4), ((465, 115), 4.4), ((450, 178), 3), ((438, 230), 3.2))] + [(*RJ(*p), 2, 4) for p in ((312, 160), (384, 268))]
extra += [(*LOC(607.35, 1946.15, -1.3405, u, -15 - (i % 2)), 2, 4) for i, u in enumerate(range(-37, 40, 9))]; 
for a_, b_, n_ in (((-72.5, 1007.5), (-49.4, 1020.6), 21), ((-50.6, 1021.8), (-59.6, 1035.2), 0)): extra += [(a_[0] + (b_[0] - a_[0]) * i / max(1, n_ - 1), a_[1] + (b_[1] - a_[1]) * i / max(1, n_ - 1), .75, 5) for i in range(n_)]
for o_, a0, a1 in ((-14.5, -52, 58), (-19.5, -40, 60)): extra += [(-436 + .85 * t - .527 * o_ * -1 * -1, 174.4 - .527 * t + .85 * o_, .8, 5) for t in np.arange(a0, a1, 2.3) if (int(t) // 9) % 3]
extra = [e for e in extra if e[2] > 0]; E_ = np.array(extra); keep_ = np.ones(len(T), bool)
for e in E_: keep_ &= np.hypot(T[:, 0] - e[0], T[:, 1] - e[1]) > max(1.6, e[2] * .75)
E_ = E_[(smp(rd, E_[:, :2]) > .4) | (E_[:, 3] == 4)]; T = np.r_[T[keep_], E_]
print('  árboles', len(T), dict(collections.Counter(T[:, 3].astype(int)))); tick('árboles')
# ---- recorre las calles dejando farolas, coches y pasos de peatones
lamps, cars, zebra, marks = [], [], [], []; tk = cKDTree(T[:, :2]); node = collections.defaultdict(list)
for i, R in enumerate(roads):
    if R['k'] in (1, 2): F = R['full']; node[tuple(np.round(F[0, :2] / 3))].append(i); node[tuple(np.round(F[-1, :2] / 3))].append(i)
class Near:
    def __init__(s, c): s.c = c; s.g = collections.defaultdict(list)
    def far(s, p, d):
        i, j = int(p[0] // s.c), int(p[1] // s.c); return all((p[0] - a) ** 2 + (p[1] - b) ** 2 > d * d for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b in s.g[i + u, j + v])
    def add(s, p): s.g[int(p[0] // s.c), int(p[1] // s.c)].append((p[0], p[1]))
nl, nc, nz = Near(30), Near(8), Near(20)
others = [(i, cKDTree(R['full'][:, :2]), float(R['full'][:, 2].mean())) for i, R in enumerate(roads) if R['k'] in (1, 2)]; allp = np.concatenate([np.c_[R['full'], np.full(len(R['full']), i)] for i, R in enumerate(roads) if R['k'] in (1, 2)]); ak = cKDTree(allp[:, :2])
def junction(p, i, m):  # ¿hay otra calle cruzando aquí?
    for j in ak.query_ball_point(p, 12):
        if int(allp[j, 3]) != i and math.hypot(p[0] - allp[j, 0], p[1] - allp[j, 1]) < allp[j, 2] + m: return True
    return False
order = sorted(range(len(roads)), key=lambda i: -roads[i]['k'])
for i in order:
    R = roads[i]
    if R['k'] not in (1, 2): continue
    F = R['full']; S = np.r_[0, np.cumsum(np.hypot(*np.diff(F[:, :2], axis=0).T))]; LL = S[-1]
    def at(s):
        x, z, w = (np.interp(s, S, F[:, k]) for k in range(3)); a, b = max(0, s - 1.5), min(LL, s + 1.5); t = np.array([np.interp(b, S, F[:, 0]) - np.interp(a, S, F[:, 0]), np.interp(b, S, F[:, 1]) - np.interp(a, S, F[:, 1])]); t /= math.hypot(*t) + 1e-9; return np.array([x, z]), t, w
    s, side = 6 + rng.random() * 5, 1 if rng.random() < .5 else -1
    while s < LL:
        p, t, w = at(s); n = np.array([-t[1], t[0]]); s += 5
        if smp(us, p) < 1: continue
        for sd_ in (side, -side):
            q2 = p + n * sd_ * (w + .42); fr_ = float(smp(bd, q2)); pu = smp(pub, q2) > 0
            if not nl.far(q2, 21) or PLZ(q2) or inz(q2, -.5) or smp(rd, q2) < .2: continue
            if pu and fr_ > .75: kind = 1 if R['k'] == 2 and w > 4.6 else 0; lamps.append((*q2, math.atan2(-n[0] * sd_, -n[1] * sd_), kind)); nl.add(q2); side = -sd_; break
            o = next((o for o in np.arange(0, 3.4, .15) if smp(bld, p + n * sd_ * (w + o)) > 0), None)
            if o is not None: q3 = p + n * sd_ * (w + o); lamps.append((*q3, math.atan2(-n[0] * sd_, -n[1] * sd_), 2)); nl.add(q3); side = -sd_; break
    for sd_ in (1, -1):
        s = 4 + rng.random() * 4
        while s < LL - 3:
            p, t, w = at(s); s += 5.3 + rng.random() * (1.5 if rng.random() < .62 else 11)
            if w < 2.9 or (w < 4 and sd_ != (1 if i % 2 else -1)): continue
            n = np.array([-t[1], t[0]]); q2 = p + n * sd_ * (w - 1.02)
            if smp(us, p) < 2 or PLZ(q2, 4) or inz(q2, 1) or junction(q2, i, 5.2) or not nc.far(q2, 4.9) or smp(rd, q2 + t * 2.1) > -.5 or smp(rd, q2 - t * 2.1) > -.5: continue
            cars.append((*q2, math.atan2(t[0] * sd_, t[1] * sd_) + (math.pi if rng.random() < .1 else 0) + rng.normal() * .015, int(rng.integers(0, 3)), int(rng.integers(0, 8)))); nc.add(q2)
    if R['k'] == 2 or rng.random() < .3:  # pasos de cebra junto a los cruces
        for s in (S[0] + 9.5, LL - 9.5):
            if not 6 < s < LL - 6: continue
            p, t, w = at(s)
            if smp(us, p) > 4 and nz.far(p, 16) and not PLZ(p, 3) and not junction(p, i, 1.5) and not inz(p, 1): zebra.append((*p, math.atan2(t[0], t[1]), w)); nz.add(p)
for u in (-29, -16, -3, 10, 23): sd_ = 1 if round(u / 13) % 2 else -1; q2 = LOC(*PASEO, u, sd_ * 3.0); lamps.append((*q2, 0., 0))
for F, u, v in ((LEON, -7.2, -15.9), (LEON, 7.4, -9.2), (LEON, -7.2, 9.5), (LEON, 7.4, 9.5), ((897, 833.4, .264), -8.6, -8.3), ((897, 833.4, .264), 8.6, -8.3), ((897, 833.4, .264), -10.6, 8.3), ((897, 833.4, .264), 10.6, 8.3), ((-114.3, 655.4, .1), 11.4, -7.4), ((-114.3, 655.4, .1), 8.6, 12.0), ((324.7, 546.3, 0), -2.6, 13.4), ((324.7, 546.3, 0), 5.4, 5.6), ((-436, 174.4, 0), 6.3, -8.7), ((-436, 174.4, 0), -10.9, -1.5)): lamps.append((*LOC(*F, u, v), 0., 0))
BT = [(*RJ(265 - 47 * t / 11, 100 + 200 * t / 11), 1.18) for t in range(12) if t not in (5, 9)] + [(*RJ(470 - 45 * t / 11, 168 + 192 * t / 11), 1.1) for t in range(12) if t not in (4, 8)] + [(*RJ(240 + 142 * t / 8, 374 + 34 * t / 8), -.57 + math.pi) for t in range(9) if t != 4]
cars = [c for c in cars if min(math.hypot(c[0] - b[0], c[1] - b[1]) for b in BT) > 5.2] + [(x_, z_, a_ + (math.pi if i % 3 == 0 else 0), i % 3, (i * 5) % 8) for i, (x_, z_, a_) in enumerate(BT)]
for u_, v_ in ((-9, 20.8), (9, 22.6), (27, 25.4), (-21.5, -14)): lamps.append((-216 + u_, 326 + v_, 0., 1))
zk = Near(20); [zk.add(z) for z in zebra]; cars = [c for c in cars if zk.far(c, 4.6)]
lamps = [l for l in lamps if min(math.hypot(l[0] - x_, l[1] - z_) for x_, z_ in ((-426, 183.1), (-414.3, 175))) > 5.5]
print('  farolas', len(lamps), dict(collections.Counter(l[3] for l in lamps)), 'coches', len(cars), 'pasos', len(zebra)); tick('calles amuebladas')
# ---- bancos, papeleras y contenedores en plazas y parques
bench = []; bn = Near(8)
for k, t, p in osmA:
    if k not in ('plaza', 'park') or not (smp(us, p.mean(0)) > 0): continue
    m = np.zeros((H, W), np.uint8) if False else None; e = np.roll(p, -1, 0) - p; per = np.hypot(*e.T); sg = 1 if L.area(p) > 0 else -1
    for a, v, l in zip(p, e, per):
        if l < 4: continue
        u = v / l; nin = np.array([-u[1], u[0]]) * sg; o = 1.4 if k == 'plaza' else 2.2; s = 3.
        while s < l - 2:
            c = a + u * s + nin * o; s += 7.5
            if smp(rd, c) > 1 and smp(bd, c) > .8 and bn.far(c, 6) and not PLZ(c) and not inz(c, .2) and tk.query(c)[0] > .9 and smp(wd, c) > 1: bench.append((*c, math.atan2(nin[0], nin[1]), 1 if rng.random() < .22 else 0)); bn.add(c)
for F, u, v, a in [(PASEO, u, s * 2.9, None) for u in (-26, -13, 0, 13, 26) for s in (-1, 1)] + [(LEON, -7.1, -8, None), (LEON, -7.1, 3, None), (LEON, 7.4, -3, None), (LEON, 7.4, 4, None), ((460.8, 617, 0), -11, 2, None), ((460.8, 617, 0), 11, 1, None), ((-49.4, 1029.8, 0), -8.6, -7.4, None), ((-49.4, 1029.8, 0), -11.6, 7.2, None), ((-436, 174.4, 0), 0, -9.0, None), ((-436, 174.4, 0), 8.9, 1.2, None), ((-114.3, 655.4, .1), 12.2, 4.4, None)]:
    q2 = LOC(*F, u, v); c = (F[0], F[1]) if F is not PASEO else LOC(*F, u, 0); bench.append((*q2, math.atan2(c[0] - q2[0], c[1] - q2[1]) if F is not LEON else math.atan2(*(np.array(LOC(*F, 0, v)) - q2)), 0))
cont = []; cn = Near(120)
for i in order:
    R = roads[i]
    if R['k'] not in (1, 2): continue
    F = R['full']
    for a, b in zip(F[2::6], F[3::6]):
        t = b[:2] - a[:2]; t /= math.hypot(*t) + 1e-9; n = np.array([-t[1], t[0]]) * (1 if i % 2 else -1); c = a[:2] + n * (a[2] - .9)
        if a[2] > 3 and smp(us, c) > 3 and cn.far(c, 105) and not junction(c, i, 6) and not PLZ(c, 10) and not inz(c, 2): cont.append((*c, math.atan2(-n[0], -n[1]))); cn.add(c); cars = [k for k in cars if math.hypot(k[0] - c[0], k[1] - c[1]) > 5.2]; break
print('  bancos', len(bench), 'contenedores', len(cont)); tick('plazas amuebladas')
# ---- suelo pintado: ortofoto sin copas ni sombras, a 2 m por píxel
if '--suelo' in sys.argv or not os.path.exists(OUT + '/ground.webp'):
  o = cv2.imread(D + '/oloc.png').astype(np.float32); lum = o.mean(2); bad = (lum < 92) | (bld > 0); bad = cv2.dilate(bad.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0; w = (~bad).astype(np.float32); sz = (W // 4, H // 4); w4 = cv2.resize(w, sz, interpolation=cv2.INTER_AREA); o4 = cv2.resize(o * w[..., None], sz, interpolation=cv2.INTER_AREA); num, den = o4.copy(), w4.copy()
  for sg, k in ((1, .1), (3, .01), (9, .0005)): num += cv2.GaussianBlur(o4, (0, 0), sg) * k; den += cv2.GaussianBlur(w4, (0, 0), sg) * k
  g = num / (den[..., None] + 1e-7); cv2.imwrite(OUT + '/ground.webp', np.clip(g, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82]); tick('suelo')
# ---- a trozos de 64 m
C = collections.defaultdict(lambda: dict(v=[], t=[], a=[], l=[], c=[], z=[], b=[], k=[], p=[])); ck = lambda x, z: f'{int((x - X0) // CH)}_{int((z - Z0) // CH)}'; I = lambda a: cm(a).ravel().tolist()
seen = {}
for v in vol:
    if v['pl']:  # las fachadas de la plaza las dibuja stage.js: aquí solo chocan
        for a, b, ty, hb in v['w']:
            if ty in (0, 3): C[ck((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]['p'].append(I(a) + I(b))
        continue
    c = v['e'].mean(0); u = v['front']; C[ck(*c)]['v'].append([int(v['H'] * 100), int(v['y'] * 100), v['f'], v['rt'], *v['rc'], v['s'], int(math.atan2(u[1], u[0]) * 1000), int(v['use'][1]), I(v['e']), [I(x) for x in v['h']], [k for a, b, ty, hb in v['w'] for k in (*I(a), *I(b), ty, int(hb * 100))], int(round(v['best'] * 10)), 1 if v['use'][0][:1] in '456' else 0])
for a, b in walls:
    m = (a + b) / 2
    if not PLZ(m, -2): C[ck(*m)]['t'].append(I(a) + I(b))
for k, L_ in (('a', T), ('l', lamps), ('c', cars), ('z', zebra), ('b', bench), ('k', cont)):
    for p in L_: C[ck(p[0], p[1])][k].append([*I(p[:2]), *([int(p[2] * 100), int(p[3])] if k == 'a' else [int(p[2] * 1000), int(p[3])] if k in 'lb' else [int(p[2] * 1000), int(p[3]), int(p[4])] if k == 'c' else [int(p[2] * 1000), int(p[3] * 100)] if k == 'z' else [int(p[2] * 1000)])])
hd = cm(q['raw']); dl = np.diff(hd, axis=1, prepend=0); ug = np.clip(np.round(bil(us, np.stack(np.meshgrid(np.arange(X0, X1 + 1, 8), np.arange(Z0, Z1 + 1, 8)), -1))), -127, 127).astype(int)
J = dict(o=[X0, Z0], cs=CH, n=[int((X1 - X0) // CH) + 1, int((Z1 - Z0) // CH) + 1], dem=dict(s=8, w=h.shape[1], h=h.shape[0], d=dl.ravel().tolist()), urb=np.diff(ug, axis=1, prepend=0).ravel().tolist(), names=names, roads=[[R['k'], R['n'], *cm(R['p']).ravel().tolist()] for R in roads], areas=[[k, t.get('name', ''), t.get('sport', ''), *I(p)] for k, t, p in osmA], zones=zones, C=C)
s = json.dumps(J, separators=(',', ':'), ensure_ascii=False); open(OUT + '/town.json', 'w', encoding='utf8').write(s); print('  town.json %.2f MB' % (len(s) / 1e6), 'trozos', len(C), 'ground', os.path.getsize(OUT + '/ground.webp') // 1024, 'KB')
pickle.dump(dict(T=T, lamps=lamps, cars=cars, zebra=zebra, bench=bench, cont=cont, zones=zones), open(D + '/props.pkl', 'wb')); tick('escrito')
if '--debug' in sys.argv:
    im = cv2.imread(D + '/oloc.png'); PX = lambda p: tuple(int(v) for v in np.round((np.asarray(p[:2]) - (X0, Z0)) / RS)); im[(rd < 0)] = im[(rd < 0)] // 2 + np.array([90, 60, 0], np.uint8)
    for v in vol:
        for a, b, ty, hb in v['w']:
            if ty in (0, 3): cv2.line(im, PX(a), PX(b), (0, 0, 255) if ty == 0 else (255, 0, 255), 1)
    for a, b in walls: cv2.line(im, PX(a), PX(b), (0, 255, 255), 1)
    for t in T: cv2.circle(im, PX(t), int(t[2] * 2), [(0, 160, 255), (0, 255, 0), (120, 255, 60), (200, 200, 90), (255, 80, 255), (0, 120, 0)][int(t[3])], 1)
    for l in lamps: cv2.circle(im, PX(l), 2, (255, 255, 255), -1)
    for c in cars: t = np.array([math.sin(c[2]), math.cos(c[2])]) * 2; cv2.line(im, PX(c[:2] - t), PX(c[:2] + t), (255, 255, 0), 3)
    for z in zones: cv2.circle(im, PX((z['x'], z['z'])), int(z['r'] * 2), (0, 0, 255), 2)
    def crop(n, x, z, w, hh, k): a, b = int((x - X0) * 2), int((z - Z0) * 2); cv2.imwrite(f'{D}/{n}.jpg', cv2.resize(im[b:b + hh * 2, a:a + w * 2], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC))
    crop('p1', 380, 540, 300, 320, 2); crop('p2', -300, 260, 420, 340, 1.6); crop('p3', -120, -120, 300, 260, 2); cv2.imwrite(D + '/pall.jpg', cv2.resize(im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA))
