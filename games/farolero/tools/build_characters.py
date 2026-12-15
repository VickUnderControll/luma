"""Monta el caballero y el hombre-arbol sobre el esqueleto y las animaciones de base.
  python tools/build_characters.py knight <volcado> <base.glb> <salida.glb>
  python tools/build_characters.py tree   <volcado> <base.glb> <salida.glb>
El volcado sale de tools/fbx_dump.mjs. El caballero viene como estatuas sin esqueleto: se comparan
dos poses de la misma malla para deducir que pieza sigue a cada hueso y donde estan las articulaciones."""
import sys, json, struct, numpy as np
from scipy.optimize import nnls
kind, dump, base, out = sys.argv[1:5]
J = json.load(open(dump + '.json')); RAW = open(dump + '.bin', 'rb').read()
arr = lambda m, k, d: np.frombuffer(RAW, np.float32, m[k][1], m[k][0]).reshape(-1, d).astype(float)
nz = lambda v: v / np.linalg.norm(v)

# ---- esqueleto base
raw = open(base, 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; G = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
names = {x.get('name'): i for i, x in enumerate(G['nodes'])}; par = {c: i for i, x in enumerate(G['nodes']) for c in x.get('children', [])}
def quat(q): x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
RW, PW = {}, {}
def world(i):
    if i in RW: return
    x = G['nodes'][i]; r, t = quat(x.get('rotation', [0, 0, 0, 1])), np.array(x.get('translation', [0, 0, 0.])); assert np.allclose(x.get('scale', [1, 1, 1]), 1, atol=1e-3)
    if i in par: world(par[i]); RW[i] = RW[par[i]] @ r; PW[i] = PW[par[i]] + RW[par[i]] @ t
    else: RW[i], PW[i] = r, t
for i in range(len(G['nodes'])): world(i)
joints = G['skins'][0]['joints']; jn = [G['nodes'][i]['name'] for i in joints]
H = {b: PW[names[b]] for b in jn}

def frame(prim, sec): a = nz(prim); c = nz(np.cross(a, sec)); return np.c_[a, np.cross(c, a), c]
def fit(P):  # P: articulaciones en la pose de la malla -> orientacion de cada hueso en esa pose
    full = dict(P); R = {}
    def two(b, p0, p1, s0, s1): R[b] = frame(p1, s1) @ frame(p0, s0).T @ RW[names[b]]
    hipH, hipP = H['thigh_l'] - H['thigh_r'], P['thigh_l'] - P['thigh_r']; shH, shP = H['upperarm_l'] - H['upperarm_r'], P['upperarm_l'] - P['upperarm_r']
    two('pelvis', H['spine_01'] - H['pelvis'], P['spine_01'] - P['pelvis'], hipH, hipP); R['root'] = RW[names['root']]; full['root'] = np.array([0, 0, 0.])
    two('spine_01', H['spine_02'] - H['spine_01'], P['spine_02'] - P['spine_01'], hipH, hipP); two('spine_02', H['spine_03'] - H['spine_02'], P['spine_03'] - P['spine_02'], hipH + shH, nz(hipP) + nz(shP))
    two('spine_03', H['neck_01'] - H['spine_03'], P['neck_01'] - P['spine_03'], shH, shP); two('neck_01', H['Head'] - H['neck_01'], P['Head'] - P['neck_01'], shH, shP); two('Head', np.array([0, 1, 0.]), P['_headup'], np.array([1, 0, 0.]), P['_headx'])
    for s, sg in (('l', 1), ('r', -1)):
        cl, ua, la, ha, th, ca, fo, ba = [f'{b}_{s}' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball')]; up = np.array([0, 1, 0.])
        two(cl, H[ua] - H[cl], P[ua] - P[cl], up, up)
        bend = nz(np.cross(P[ha] - P[la], P[la] - P[ua])) * sg  # en T el codo dobla hacia delante: su eje es vertical
        two(ua, H[la] - H[ua], P[la] - P[ua], up, bend); two(la, H[ha] - H[la], P[ha] - P[la], up, bend)
        i, m, p = [f'{f}_01_{s}' for f in ('index', 'middle', 'pinky')]; two(ha, H[m] - H[ha], P[m] - P[ha], H[i] - H[p], P[i] - P[p])
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            ch = [f'{f}_01_{s}', f'{f}_02_{s}', f'{f}_03_{s}', f'{f}_04_leaf_{s}']
            for q in range(3):
                if ch[q + 1] in P: two(ch[q], H[ch[q + 1]] - H[ch[q]], P[ch[q + 1]] - P[ch[q]], H[i] - H[p], P[i] - P[p])
                else: R[ch[q]] = R[ha] @ RW[names[ha]].T @ RW[names[ch[q]]]; k = np.linalg.norm(P[m] - P[ha]) / np.linalg.norm(H[m] - H[ha]); full[ch[q + 1]] = full[ch[q]] + R[ha] @ RW[names[ha]].T @ (H[ch[q + 1]] - H[ch[q]]) * k
            R[ch[3]] = R[ch[2]] @ RW[names[ch[2]]].T @ RW[names[ch[3]]]
        knee = lambda X: np.array([1, 0, 0.]) if X is H else P.get('_knee_' + s, hipP)
        two(th, H[ca] - H[th], P[ca] - P[th], knee(H), knee(P)); two(ca, H[fo] - H[ca], P[fo] - P[ca], knee(H), knee(P)); two(fo, H[ba] - H[fo], P[ba] - P[fo], up, up)
        R[ba] = R[fo] @ RW[names[fo]].T @ RW[names[ba]]; lf = f'ball_leaf_{s}'; R[lf] = R[ba]; full.setdefault(lf, P[ba] + (P[ba] - P[fo]) * .5)
    return full, R

def seg(p, a, b): d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1)

if kind == 'knight':
    M = {m['name'][-3:]: m for m in J['meshes']}; A, B = M['003'], M['001']; K = .97 / 101.
    pa, pb, na, uv, mat = arr(A, 'pos', 3), arr(B, 'pos', 3), arr(A, 'nor', 3), arr(A, 'uv', 2), arr(A, 'mat', 1)[:, 0].astype(int)
    ok = (np.abs(uv - arr(B, 'uv', 2)).max(1) < 1e-4).reshape(-1, 3).all(1).repeat(3)
    q, w = np.unique(np.round(pa * 200).astype(int), axis=0, return_inverse=True); w = w.ravel(); N = len(q); cnt = np.bincount(w, ok, N); VA = np.stack([np.bincount(w, pa[:, i], N) for i in range(3)], 1) / np.bincount(w, minlength=N)[:, None]
    has = cnt > 0; VB = np.stack([np.bincount(w, pb[:, i] * ok, N) for i in range(3)], 1) / np.maximum(cnt, 1)[:, None]; print('vertices', N, 'con pareja', has.mean())
    L = {'pelvis': (0, 99, -4), 'spine_01': (0, 108, -4), 'spine_02': (0, 118, -4), 'spine_03': (0, 130, -5), 'neck_01': (0, 155, -5), 'Head': (0, 162, -2), 'clavicle_l': (3, 150, -3), 'upperarm_l': (22, 147, -6), 'lowerarm_l': (35, 122, -7), 'hand_l': (18.5, 122.5, 17), 'middle_01_l': (11.5, 122.5, 24), 'index_01_l': (11, 125.5, 24.3), 'ring_01_l': (11.8, 120, 23.6), 'pinky_01_l': (12, 117.5, 23), 'thumb_01_l': (14, 126, 19),
         'clavicle_r': (-3, 150, -3), 'upperarm_r': (-22, 147, -6), 'lowerarm_r': (-40, 132, -26), 'hand_r': (-28.5, 117, -7.5), 'middle_01_r': (-22.6, 108.2, -6.5), 'index_01_r': (-20.6, 109.2, -6.5), 'ring_01_r': (-24.5, 107.2, -6.5), 'pinky_01_r': (-26.4, 106.2, -6.5), 'thumb_01_r': (-24, 115, -5),
         'thigh_l': (9, 96, -4), 'calf_l': (8.5, 53, -4), 'foot_l': (9.3, 9, -8), 'ball_l': (10, 1.5, 7), 'thigh_r': (-9, 96, -4), 'calf_r': (-11, 53, -4), 'foot_r': (-13, 9, -8), 'ball_r': (-19, 1.5, 6)}
    L = {k: np.array(v, float) for k, v in L.items()}
    ends = {'pelvis': 'spine_01', 'spine_01': 'spine_03', 'spine_03': 'neck_01', 'Head': (0, 180, 0)}; tree = [('pelvis', 'spine_01'), ('spine_01', 'spine_03'), ('spine_03', 'Head')]
    for s in 'lr': ends.update({f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}', f'hand_{s}': f'middle_01_{s}', f'thigh_{s}': f'calf_{s}', f'calf_{s}': f'foot_{s}', f'foot_{s}': f'ball_{s}'}); tree += [('spine_03', f'clavicle_{s}'), (f'clavicle_{s}', f'upperarm_{s}'), (f'upperarm_{s}', f'lowerarm_{s}'), (f'lowerarm_{s}', f'hand_{s}'), ('pelvis', f'thigh_{s}'), (f'thigh_{s}', f'calf_{s}'), (f'calf_{s}', f'foot_{s}')]
    bones = list(ends); e1 = lambda b: L[ends[b]] if isinstance(ends[b], str) else np.array(ends[b], float); D = np.stack([seg(VA, L[b], e1(b)) for b in bones], 1); D[:, bones.index('Head')] *= .75
    lab = D.argmin(1)
    def rigid(p, q, w=None):
        w = np.ones(len(p)) if w is None else w
        for _ in range(12): c, d = (p * w[:, None]).sum(0) / w.sum(), (q * w[:, None]).sum(0) / w.sum(); U, _, Vt = np.linalg.svd((p - c).T @ ((q - d) * w[:, None])); S = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); R = Vt.T @ S @ U.T; t = d - R @ c; e = np.linalg.norm(p @ R.T + t - q, axis=1); w = 1 / (1 + (e / .25) ** 2) ** 1.5
        return R, t, e
    hi = np.where(has)[0]
    for it in range(25):
        T = []; 
        for b in range(len(bones)):
            m = hi[lab[hi] == b]; core = m[D[m, b] < np.percentile(D[m, b], 80)] if len(m) > 20 else hi[np.argsort(D[hi, b])[:40]]; T.append(rigid(VA[core], VB[core])[:2])
        E = np.stack([np.linalg.norm(VA @ R.T + t - VB, axis=2 if 0 else 1) for R, t in T], 1); E[~has] = 0; new = (np.minimum(E, 6) ** 2 + .004 * D ** 2 + (D > 30) * 50).argmin(1); ch = (new != lab).mean(); lab = new
        if ch < 1e-4: break
    print('iteraciones', it, {bones[b]: (int((lab == b).sum()), round(float(np.median(E[(lab == b) & has, b])), 3)) for b in range(len(bones))})
    # articulacion = punto que ambos huesos llevan al mismo sitio (con ancla en la estimacion inicial)
    for a, b in tree:
        c = {'spine_01': 'spine_01', 'spine_03': 'spine_03'}.get(b, b); (Ra, ta), (Rb, tb) = T[bones.index(a)], T[bones.index(b)]; ang = np.degrees(np.arccos(np.clip((np.trace(Ra.T @ Rb) - 1) / 2, -1, 1)))
        if ang < 8 or a == 'spine_03' or b == 'spine_03': print(' ', c, 'giro', round(ang), 'se deja'); continue
        lam = .12; X = np.r_[Ra - Rb, lam * np.eye(3)]; y = np.r_[tb - ta, lam * L[c]]; s = np.linalg.lstsq(X, y, rcond=None)[0]; mv = np.linalg.norm(s - L[c]); print(' ', c, 'giro', round(ang), 'mueve', round(mv, 1), s.round(1)); 
        if mv < 7: L[c] = s
    nb = {b: {b} for b in bones}; 
    for a, b in tree: nb[a].add(b); nb[b].add(a)
    D = np.stack([seg(VA, L[b], e1(b)) for b in bones], 1); Wt = np.zeros((N, len(bones))); e_ = E[np.arange(N), lab]
    for i in range(N):
        b = lab[i]
        if not has[i] or e_[i] < .12: Wt[i, b] = 1; continue
        c = [bones.index(x) for x in nb[bones[b]]]; X = np.stack([T[k][0] @ VA[i] + T[k][1] for k in c], 1); lam = .03; X = np.r_[X, 200 * np.ones((1, len(c))), lam * np.diag(D[i, c])]; y = np.r_[VB[i], 200, np.zeros(len(c))]; Wt[i, c] = nnls(X, y)[0]
    # los vertices sin pareja, y el ruido, se toman de los vecinos de la malla
    t = w.reshape(-1, 3); import scipy.sparse as sp; r = np.r_[t[:, 0], t[:, 1], t[:, 2], t[:, 1], t[:, 2], t[:, 0]]; c = np.r_[t[:, 1], t[:, 2], t[:, 0], t[:, 0], t[:, 1], t[:, 2]]; Ad = sp.csr_matrix((np.ones(len(r)), (r, c)), (N, N)); Ad.data[:] = 1; Dg = np.maximum(np.asarray(Ad.sum(1)).ravel(), 1)[:, None]
    bad = ~has
    for _ in range(30): Wt[bad] = (Ad @ Wt / Dg)[bad]
    soft = e_ > .12
    for _ in range(3): S2 = Ad @ Wt / Dg; Wt[soft] = .5 * Wt[soft] + .5 * S2[soft]
    Wt /= Wt.sum(1, keepdims=True); rec = sum(Wt[:, k:k+1] * (VA @ T[k][0].T + T[k][1]) for k in range(len(bones))); er = np.linalg.norm(rec - VB, axis=1)[has]; print('reconstruccion de la otra pose, error cm: mediana', er.mean().round(3), 'p95', np.percentile(er, 95).round(2), 'p99', np.percentile(er, 99).round(2))
    # placas y hebillas pequenas: rigidas de verdad
    from scipy.sparse.csgraph import connected_components
    nc, cl = connected_components(Ad); 
    for k in range(nc):
        m = np.where(cl == k)[0]
        if len(m) < 420 and np.ptp(VA[m], axis=0).max() < 22: Wt[m] = Wt[m].mean(0)
    # tobillo bajo y suela a ras de suelo, como en el esqueleto base
    sole = np.percentile(VA[:, 1], .2)
    for s in 'lr': L[f'foot_{s}'][1] = sole + 7; d = L[f'ball_{s}'] - L[f'foot_{s}']; L[f'ball_{s}'][1] = L[f'foot_{s}'][1] - .42 * np.hypot(d[0], d[2])
    pa = pa - [0, sole, 0]; L = {k: v - [0, sole, 0] for k, v in L.items()}
    P = {k: v * K for k, v in L.items()}; P['_headup'], P['_headx'] = np.array([0, 1, 0.]), np.array([1, 0, 0.]); pos, W4, wb = pa * K, Wt[w], bones
else:
    m = next(x for x in J['meshes'] if x['name'] == 'body'); O = {k: np.array(v) for k, v in J['bones'].items()}; K = .97 / 201.7; pa, na, uv, mat = arr(m, 'pos', 3), arr(m, 'nor', 3), arr(m, 'uv', 2), np.zeros(m['n'], int)
    mp = {'hip': 'pelvis', 'spine': 'spine_01', 'chest': 'spine_03', 'neck': 'neck_01', 'head': 'Head', 'tip': 'Head'}; P = {'pelvis': O['hip'], 'spine_01': O['hip'] * .55 + O['spine'] * .45, 'spine_02': O['spine'], 'spine_03': O['chest'], 'neck_01': O['neck'], 'Head': O['head']}
    for a, s in (('L', 'l'), ('R', 'r')):
        o = lambda n: O[f'{a}_{n}']
        for x, y in (('shoulder', 'clavicle'), ('arm', 'upperarm'), ('elbow', 'lowerarm'), ('wrist', 'hand'), ('leg', 'thigh'), ('knee', 'calf'), ('foot', 'foot')): mp[f'{a}_{x}'] = f'{y}_{s}'; P[f'{y}_{s}'] = o(x)
        P[f'clavicle_{s}'] = o('shoulder') * np.array([.5, 1, 1]); P[f'ball_{s}'] = o('foot') + np.array([0, -10, 16.])
        for i in range(1, 5):
            e = '04_leaf' if i == 4 else f'0{i}'
            for f, u in (('index', 0), ('middle', .34), ('ring', .67), ('pinky', 1)): P[f'{f}_{e}_{s}'] = o(f'point{i}') * (1 - u) + o(f'pink{i}') * u
            P[f'thumb_{e}_{s}'] = o(f'thumb{i}'); k = min(i, 3); mp[f'{a}_point{i}'] = f'index_0{k}_{s}'; mp[f'{a}_pink{i}'] = f'pinky_0{k}_{s}'; mp[f'{a}_thumb{i}'] = f'thumb_0{k}_{s}'
    wb = jn; W4 = np.zeros((m['n'], len(wb))); si, sw = arr(m, 'si', 4).astype(int), arr(m, 'sw', 4)
    for c in range(4): np.add.at(W4, (np.arange(m['n']), np.array([wb.index(mp[b]) if b in mp else 0 for b in m['bones']])[si[:, c]]), sw[:, c])
    W4 /= W4.sum(1, keepdims=True); a, b = wb.index('spine_01'), wb.index('spine_02'); u = np.clip((pa[:, 1] - O['hip'][1]) / (O['chest'][1] - O['hip'][1]), 0, 1); W4[:, b] = W4[:, a] * u; W4[:, a] *= 1 - u
    P = {k: v * K for k, v in P.items()}; P['_headup'], P['_headx'] = np.array([0, 1, 0.]), np.array([1, 0, 0.]); pos = pa * K

full, R = fit(P)
# ---- salida: mismos nodos y animaciones, huesos con las longitudes nuevas
for b in jn:
    if b == 'root': continue
    i = names[b]; p = G['nodes'][par[i]]['name']; G['nodes'][i]['translation'] = (R[p].T @ (full[b] - full[p])).tolist()
IB = np.zeros((len(jn), 4, 4)); 
for k, b in enumerate(jn): IB[k, :3, :3] = R[b].T; IB[k, :3, 3] = -R[b].T @ full[b]; IB[k, 3, 3] = 1
o4 = np.argsort(-W4, 1)[:, :4]; w4 = np.take_along_axis(W4, o4, 1); w4 /= w4.sum(1, keepdims=True); j4 = np.array([jn.index(b) for b in wb])[o4]; j4[w4 < 1e-4] = 0
keep_nodes = [i for i, x in enumerate(G['nodes']) if 'mesh' not in x]
buf, views, acc = bytearray(), [], []
def add(a, ct, ty, tgt=None, mm=False):
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': tgt} if tgt else {})}); buf.extend(a.tobytes()); x = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
    if mm: a2 = a.reshape(len(a), -1); x['min'], x['max'] = a2.min(0).tolist(), a2.max(0).tolist()
    acc.append(x); return len(acc) - 1
CT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
anims = []
for an in G['animations']:
    if an['name'].startswith('slide'): continue
    cache = {}
    def copy(i):
        if i not in cache: x = G['accessors'][i]; bv = G['bufferViews'][x['bufferView']]; assert 'byteStride' not in bv; a = np.frombuffer(BIN, CT[x['componentType']], x['count'] * NC[x['type']], bv.get('byteOffset', 0) + x.get('byteOffset', 0)).reshape(x['count'], -1); cache[i] = add(a if a.shape[1] > 1 else a[:, 0], x['componentType'], x['type'], None, True); acc[cache[i]].update({k: x[k] for k in ('normalized',) if k in x})
        return cache[i]
    anims.append({'name': an['name'], 'channels': an['channels'], 'samplers': [{**s, 'input': copy(s['input']), 'output': copy(s['output'])} for s in an['samplers']]})
prims = []; key = np.c_[np.round(pos * 1e5), np.round(na * 200), np.round(uv * 1e4)].astype(np.int64)
for k in sorted(set(mat)):
    f = np.where(mat == k)[0]; _, first, inv = np.unique(key[f], axis=0, return_index=True, return_inverse=True); v = f[first]
    prims.append({'attributes': {'POSITION': add(pos[v].astype(np.float32), 5126, 'VEC3', 34962, True), 'NORMAL': add(na[v].astype(np.float32), 5126, 'VEC3', 34962), 'TEXCOORD_0': add(np.c_[uv[v, 0], 1 - uv[v, 1]].astype(np.float32), 5126, 'VEC2', 34962), 'JOINTS_0': add(j4[v].astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': add(w4[v].astype(np.float32), 5126, 'VEC4', 34962)}, 'indices': add(inv.ravel().astype(np.uint32), 5125, 'SCALAR', 34963), 'material': int(k)}); print('material', k, 'triangulos', len(f) // 3, 'vertices', len(v))
skin = {'joints': joints, 'inverseBindMatrices': add(np.transpose(IB, (0, 2, 1)).reshape(-1, 16).astype(np.float32), 5126, 'MAT4')}
mi = [i for i, x in enumerate(G['nodes']) if 'mesh' in x]
for i in mi: G['nodes'][i] = {'name': f'_{i}'}
G['nodes'][mi[0]] = {'name': 'Body', 'mesh': 0, 'skin': 0}
while len(buf) % 4: buf.append(0)
D2 = {'asset': {'version': '2.0', 'generator': 'farolero/build_characters'}, 'scene': 0, 'scenes': G['scenes'], 'nodes': G['nodes'], 'meshes': [{'name': 'Body', 'primitives': prims}], 'materials': [{'name': x} for x in (('cloth', 'metal') if kind == 'knight' else ('bark',))], 'skins': [skin], 'animations': anims, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(D2, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + buf); print(out, (28 + len(js) + len(buf)) // 1024, 'KB')
