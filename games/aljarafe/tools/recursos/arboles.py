"""Cortezas de los árboles escaneados: el tronco en un cuadro de 1024 y, a su derecha, la tira de las ramas. python3 -I tools/recursos/arboles.py <carpeta con *_tex.json>"""
import sys, json, os
import numpy as np
from PIL import Image
D = sys.argv[1]
for a in ('encina0', 'encina1', 'olivo0', 'olivo1'):
    j = json.load(open(f'{D}/{a}_tex.json')); u0, u1 = j['u']; ab = lambda p, s=(1024, 1024): Image.open(p).convert('RGB').resize(s, Image.LANCZOS)
    def junta(t, r):
        o = Image.new('RGB', (1280, 1024)); o.paste(ab(t), (0, 0)); w = Image.open(r).size[0]; R = Image.open(r).convert('RGB')
        R = R.crop((int(u0 * w), 0, max(int(u0 * w) + 1, int(u1 * w)), R.size[1])).resize((256, 1024), Image.LANCZOS) if u1 - u0 > .01 else R.resize((256, 1024), Image.LANCZOS); o.paste(R, (1024, 0)); return o
    c = junta(j['t'], j['r']); n = np.array(junta(j['tn'], j['rn'])); arm = np.array(junta(j['t'].replace('_diff_', '_arm_'), j['r'].replace('_diff_', '_arm_')))
    n[..., 2] = arm[..., 1]; k = np.asarray(c, np.float32) * (.55 + .45 * arm[..., :1] / 255.); c = Image.fromarray(k.astype(np.uint8))
    c.save(f'public/t/a_{a}.webp', quality=84, method=5); Image.fromarray(n).save(f'public/t/a_{a}n.webp', quality=82, method=5); print(a, os.path.getsize(f'public/t/a_{a}.webp') // 1024, os.path.getsize(f'public/t/a_{a}n.webp') // 1024, 'KB', (np.asarray(c, np.float32)[:, :1024] / 255).mean((0, 1)).round(2))
