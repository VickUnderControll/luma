"""GML del Catastro (INSPIRE BuildingPart, EPSG:25829) -> src/plaza.json en metros locales.
x = este, z = -norte, origen en el centro de la plaza. Uso: python catastro_to_json.py entrada.gml salida.json"""
import re, sys, json
E0, N0 = 738602.7, 4132475.4
C, S = .9913, .1316   # giro de 7,56 grados: deja las fachadas de la plaza paralelas a los ejes
t = open(sys.argv[1], encoding='latin1').read()
out = []
for p in re.findall(r'<bu-ext2d:BuildingPart .*?</bu-ext2d:BuildingPart>', t, re.S):
    f = int(re.search(r'numberOfFloorsAboveGround>(\d+)', p).group(1))
    if f < 1: continue
    v = list(map(float, re.search(r'<gml:exterior>.*?<gml:posList[^>]*>([^<]+)', p, re.S).group(1).split()))
    pts = [[round(v[i]-E0, 2), round(N0-v[i+1], 2)] for i in range(0, len(v), 2)]
    pts = [[round(x*C-z*S, 2), round(x*S+z*C, 2)] for x, z in pts]
    if pts[0] == pts[-1]: pts.pop()
    d = min((x*x+z*z)**.5 for x, z in pts)
    if d > 75: continue
    ref = re.search(r'gml:id="ES\.SDGC\.BU\.(\w+)_part', p).group(1)
    out.append({'f': f, 'p': pts, 'r': ref})
refs = {r: i for i, r in enumerate(sorted({o['r'] for o in out}))}
for o in out: o['r'] = refs[o['r']]   # solo un índice: no guardamos referencias catastrales
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(out), 'volúmenes')
