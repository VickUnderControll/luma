"""1/3 · Lee los GML del Catastro, el OSM y el MDT ya descargados y los pasa a metros locales (x este, z sur, girados 7,56° como la plaza).
Uso: python parse.py <carpeta con los datos>  ->  <carpeta>/parsed.pkl"""
import re, sys, json, math, glob, os, pickle, collections
from multiprocessing import Pool
import numpy as np
D = sys.argv[1] if len(sys.argv) > 1 else '.'
E0, N0, C, S = 738602.7, 4132475.4, .9913, .1316
def utm(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon); a = 6378137; f = 1 / 298.257222101; e2 = f * (2 - f); ep = e2 / (1 - e2); l0 = math.radians(-9)
    Nn = a / np.sqrt(1 - e2 * np.sin(lat) ** 2); T = np.tan(lat) ** 2; c = ep * np.cos(lat) ** 2; A = (lon - l0) * np.cos(lat)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * lat - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * lat) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * lat) - (35 * e2 ** 3 / 3072) * np.sin(6 * lat))
    return .9996 * Nn * (A + (1 - T + c) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * c - 58 * ep) * A ** 5 / 120) + 500000, .9996 * (M + Nn * np.tan(lat) * (A * A / 2 + (5 - T + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * T + T * T) * A ** 6 / 720))
def loc(e, n): x, z = np.asarray(e) - E0, N0 - np.asarray(n); return x * C - z * S, x * S + z * C
def unloc(x, z): X, Z = x * C + z * S, -x * S + z * C; return X + E0, N0 - Z
def ring(s):
    v = np.array(s.split(), float).reshape(-1, 2); x, z = loc(v[:, 0], v[:, 1]); p = np.stack([x, z], 1)
    if np.hypot(*(p[0] - p[-1])) < .01: p = p[:-1]
    return p
def gml(f):
    t = open(f, encoding='latin1').read(); k = os.path.basename(f).split('_')[0]; out = []
    if k == 'BUILDINGPART':
        for p in re.findall(r'<bu-ext2d:BuildingPart .*?</bu-ext2d:BuildingPart>', t, re.S):
            fl = int(re.search(r'numberOfFloorsAboveGround>(\d+)', p).group(1)); i = re.search(r'gml:id="ES\.SDGC\.BU\.(\w+)_part(\d+)', p)
            if fl > 0: out.append((i.group(1), i.group(2), fl, ring(re.search(r'<gml:exterior>.*?<gml:posList[^>]*>([^<]+)', p, re.S).group(1)), [ring(q) for q in re.findall(r'<gml:interior>.*?<gml:posList[^>]*>([^<]+)', p, re.S)]))
    elif k == 'BUILDING':
        for p in re.findall(r'<bu-ext2d:Building .*?</bu-ext2d:Building>', t, re.S):
            u = re.search(r'currentUse>([^<]+)', p); y = re.search(r'<bu-core2d:end>(\d{4})', p); out.append((re.search(r'gml:id="ES\.SDGC\.BU\.(\w+)"', p).group(1), u.group(1) if u else '', int(y.group(1)) if y else 1980))
    else:
        for p in re.findall(r'<cp:CadastralParcel .*?</cp:CadastralParcel>', t, re.S):
            i = re.search(r'gml:id="ES\.SDGC\.CP\.(\w+)"', p).group(1); out.append((i, [ring(q) for q in re.findall(r'<gml:exterior>.*?<gml:posList[^>]*>([^<]+)', p, re.S)], [ring(q) for q in re.findall(r'<gml:interior>.*?<gml:posList[^>]*>([^<]+)', p, re.S)]))
    return k, out
if __name__ == '__main__':
    with Pool(8) as P: R = P.map(gml, sorted(glob.glob(D + '/*.gml'), key=os.path.getsize, reverse=True), 1)
    parts, uses, par = {}, {}, {}
    for k, o in R:
        for q in o:
            if k == 'BUILDINGPART': parts[q[0], q[1]] = q
            elif k == 'BUILDING': uses[q[0]] = q[1:]
            else: par[q[0]] = q
    osm = []
    for e in json.load(open(D + '/osm.json', encoding='utf8'))['elements']:
        t = e.get('tags') or {}
        if not t: continue
        G = lambda g: np.stack(loc(*utm(np.array([p['lat'] for p in g]), np.array([p['lon'] for p in g]))), 1)
        if e['type'] == 'node': osm.append(('n', t, [G([e])]))
        elif e['type'] == 'way': osm.append(('w', t, [G(e['geometry'])]))
        else: osm.append(('r', t, [G([p for p in m['geometry'] if p]) for m in e.get('members', []) if m.get('geometry') and m.get('role') != 'inner']))
    import tifffile
    tf = tifffile.TiffFile(D + '/mdt.tif').pages[0]; dem = tf.asarray().astype(np.float32); sc = tf.tags['ModelPixelScaleTag'].value; tp = tf.tags['ModelTiepointTag'].value
    pickle.dump(dict(parts=list(parts.values()), uses=uses, par=list(par.values()), osm=osm, dem=dem, dg=(tp[3], tp[4], sc[0], sc[1])), open(D + '/parsed.pkl', 'wb'))
    print(len(parts), 'volúmenes', len(uses), 'edificios', len(par), 'parcelas', len(osm), 'elementos OSM'); print(collections.Counter(p[2] for p in parts.values()))
