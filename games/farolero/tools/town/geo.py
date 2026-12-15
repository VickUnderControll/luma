"""Geometría de polígonos para el pueblo: limpiar, fundir y medir contornos."""
import math, collections
import numpy as np, cv2
area = lambda p: .5 * float(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]))
def clean(p, tol=.03):
    k = True
    while k and len(p) > 3:
        a, b = np.roll(p, 1, 0), np.roll(p, -1, 0); L = np.hypot(*(b - a).T) + 1e-9; dist = np.abs((p[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]) - (p[:, 1] - a[:, 1]) * (b[:, 0] - a[:, 0])) / L; e = np.hypot(*(p - a).T)
        i = np.flatnonzero((dist < tol) | (e < .04)); k = len(i) > 0
        if k: p = np.delete(p, i[0], 0)
    return p
def union(polys):  # quita las aristas compartidas en sentidos opuestos y encadena el contorno
    V = np.concatenate(polys); keys = {}; out = []
    def idx(q):
        k = (round(q[0] / .05), round(q[1] / .05))
        for i in (0, -1, 1):
            for j in (0, -1, 1):
                v = keys.get((k[0] + i, k[1] + j))
                if v is not None and math.hypot(out[v][0] - q[0], out[v][1] - q[1]) < .05: return v
        out.append(tuple(q)); keys[k] = len(out) - 1; return len(out) - 1
    R = [[idx(q) for q in (p if area(p) > 0 else p[::-1])] for p in polys]; P = np.array(out); E = set()
    for r in R:
        for a, b in zip(r, r[1:] + r[:1]):
            if a == b: continue
            A, B = P[a], P[b]; u = B - A; L = math.hypot(*u); t = ((P - A) @ u) / L; o = np.abs((P[:, 0] - A[0]) * u[1] - (P[:, 1] - A[1]) * u[0]) / L
            c = [a] + [int(i) for i in np.flatnonzero((o < .05) & (t > .04) & (t < L - .04))[np.argsort(t[(o < .05) & (t > .04) & (t < L - .04)])]] + [b]
            for x, y in zip(c, c[1:]):
                if (y, x) in E: E.discard((y, x))
                else: E.add((x, y))
    N = collections.defaultdict(list)
    for x, y in E: N[x].append(y)
    rings = []
    while N:
        s = next(iter(N)); r = [s]; cur = s; prev = None
        while True:
            o = N[cur]
            if not o: break
            if len(o) > 1 and prev is not None: # giro más cerrado
                a0 = math.atan2(*(P[prev] - P[cur])[::-1]); o.sort(key=lambda q: (a0 - math.atan2(*(P[q] - P[cur])[::-1])) % (2 * math.pi)); n = o.pop(0)
            else: n = o.pop()
            if not o: N.pop(cur, None)
            prev, cur = cur, n
            if n == s or n not in N: break
            r.append(n)
        if len(r) > 2: rings.append(P[r])
    return rings
def merge(it):
    (ref, f), L = it; out = []; pol = [e for e, _ in L]; tot = sum(abs(area(p)) for p in pol)
    rs = union(pol) if len(pol) > 1 else [pol[0] if area(pol[0]) > 0 else pol[0][::-1]]
    ex = [clean(r) for r in rs if area(r) > .5]; ho = [clean(r) for r in rs if area(r) < -1.5] + [clean(h if area(h) < 0 else h[::-1]) for _, hs in L for h in hs if abs(area(h)) > 1.5]
    if abs(sum(area(e) for e in ex) + sum(area(h) for h in rs if area(h) < 0) - tot) > .06 * tot + 1: ex = [clean(p if area(p) > 0 else p[::-1]) for p in pol]; ho = []
    for e in ex:
        if len(e) < 3 or area(e) < 1.6: continue
        out.append(dict(ref=ref, f=f, e=e, h=[h for h in ho if len(h) > 2 and cv2.pointPolygonTest(e.astype(np.float32).reshape(-1, 1, 2), tuple(map(float, h.mean(0))), False) > 0]))
    return out
