# Saca el brazo derecho del cuerpo base de MakeHuman (CC0), lo suaviza con Catmull-Clark y le pega el color de la piel (CC0).
# uso: python3 -I tools/recursos/brazo.py <carpeta con base.obj, default.mhskel y default_weights.mhw> <piel.png> tools/fuentes/brazo.json
import sys, json, numpy as np
from PIL import Image, ImageFilter
d, tex, out = sys.argv[1:4]; v = []; vt = []; F = []; g = ''
for l in open(d + '/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': v.append([float(q) for q in p[1:4]])
    elif p[0] == 'vt': vt.append([float(q) for q in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f' and g == 'body': F.append([tuple(int(a) - 1 for a in q.split('/')[:2]) for q in p[1:]])
v = np.array(v) / 10; vt = np.array(vt); sk = json.load(open(d + '/default.mhskel')); W = json.load(open(d + '/default_weights.mhw'))['weights']
B = [b for b in sk['bones'] if b.endswith('.R') and any(k in b for k in ('finger', 'metacarpal', 'wrist', 'lowerarm'))]; J = {k: v[ix].mean(0) for k, ix in sk['joints'].items()}
w = np.zeros((len(v), len(B)))
for k, b in enumerate(B):
    for i, x in W[b]: w[i, k] = x
q = [f for f in F if all(w[a].sum() > .55 for a, _ in f)]; use = sorted({a for f in q for a, _ in f}); re = {a: i for i, a in enumerate(use)}; ut = sorted({t for f in q for _, t in f}); rt = {t: i for i, t in enumerate(ut)}
P = v[use]; Wg = w[use]; Wg /= Wg.sum(1, keepdims=True); T = vt[ut]; Q = [[(re[a], rt[t]) for a, t in f] for f in q]
def cc(P, W, T, Q):
    n = len(P); fp = np.array([P[[a for a, _ in f]].mean(0) for f in Q]); fw = np.array([W[[a for a, _ in f]].mean(0) for f in Q]); ft = np.array([T[[t for _, t in f]].mean(0) for f in Q]); E = {}; ET = {}
    for i, f in enumerate(Q):
        for k in range(len(f)):
            a, b = f[k], f[(k + 1) % len(f)]; E.setdefault((min(a[0], b[0]), max(a[0], b[0])), []).append(i); ET.setdefault((min(a[1], b[1]), max(a[1], b[1])), None)
    ei = {e: k for k, e in enumerate(E)}; ep = np.zeros((len(E), 3)); ew = np.zeros((len(E), W.shape[1])); S = np.zeros((n, 3)); R = np.zeros((n, 3)); c = np.zeros(n); bd = {}
    for e, k in ei.items():
        m = (P[e[0]] + P[e[1]]) / 2; ew[k] = (W[e[0]] + W[e[1]]) / 2
        if len(E[e]) == 2: ep[k] = (m * 2 + fp[E[e]].sum(0)) / 4
        else:
            ep[k] = m
            for z in (0, 1): bd.setdefault(e[z], []).append(P[e[1 - z]])
        for z in e: R[z] += m; c[z] += 1
    fc = np.zeros(n)
    for i, f in enumerate(Q):
        for a, _ in f: S[a] += fp[i]; fc[a] += 1
    N = np.zeros((n, 3))
    for i in range(n):
        if i in bd: N[i] = P[i] * .75 + (bd[i][0] + bd[i][1]) / 8 if len(bd[i]) == 2 else P[i]
        else: k = c[i]; N[i] = (S[i] / fc[i] + 2 * R[i] / k + (k - 3) * P[i]) / k
    et = {e: k for k, e in enumerate(ET)}; eT = np.array([(T[a] + T[b]) / 2 for a, b in ET]); P2 = np.vstack([N, ep, fp]); W2 = np.vstack([W, ew, fw]); T2 = np.vstack([T, eT, ft]); Q2 = []; ne = n + len(E); te = len(T) + len(ET)
    for i, f in enumerate(Q):
        m = len(f); mid = [(n + ei[(min(f[k][0], f[(k + 1) % m][0]), max(f[k][0], f[(k + 1) % m][0]))], len(T) + et[(min(f[k][1], f[(k + 1) % m][1]), max(f[k][1], f[(k + 1) % m][1]))]) for k in range(m)]
        for k in range(m): Q2.append([f[k], mid[k], (ne + i, te + i), mid[k - 1]])
    return P2, W2, T2, Q2
P, Wg, T, Q = cc(P, Wg, T, Q)
im = Image.open(tex).convert('RGB').filter(ImageFilter.UnsharpMask(3, 120, 0)); A = np.asarray(im).astype(float) / 255; H, L = A.shape[:2]
def col(t): x = np.clip(t[0] * L - .5, 0, L - 2); y = np.clip((1 - t[1]) * H - .5, 0, H - 2); i, j = int(x), int(y); a, b = x - i, y - j; return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
C = np.zeros((len(P), 3)); k = np.zeros(len(P))
for f in Q:
    for a, t in f: C[a] += col(T[t]); k[a] += 1
C /= k[:, None]; ix = np.argsort(-Wg, 1)[:, :4]; ww = np.take_along_axis(Wg, ix, 1); ww /= ww.sum(1, keepdims=True)
jo = {b: [J[sk['bones'][b]['head']].round(5).tolist(), J[sk['bones'][b]['tail']].round(5).tolist()] for b in B}
json.dump({'h': B, 'j': jo, 'p': P.round(5).ravel().tolist(), 'c': (C * 255).round().astype(int).ravel().tolist(), 'q': [a for f in Q for a, _ in f], 'i': ix.ravel().tolist(), 'w': ww.round(3).ravel().tolist()}, open(out, 'w'), separators=(',', ':'))
print(len(P), 'vértices', len(Q), 'caras'); [print(b, jo[b]) for b in B]
