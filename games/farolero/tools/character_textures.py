"""python tools/character_textures.py <carpeta caballero/textures> <carpeta arbol/textures>  -> public/tex/"""
import sys, numpy as np
from PIL import Image
K, T = sys.argv[1:3]; O = 'public/tex/'; N = 2048
g = lambda p, n=N, m='RGB': Image.open(p).convert(m).resize((n, n), Image.LANCZOS)
import glob; f = lambda n: glob.glob(f'{K}/T_Armour_{n}.*')[0]
for k, src in (('metal', 'Worn_Metal'), ('cloth', 'Worn_Cloth')):
    g(f(src + '_BaseColor')).save(O + f'kn_{k}_c.jpg', quality=88); g(f(src + '_Normal')).save(O + f'kn_{k}_n.jpg', quality=88)
    Image.merge('RGB', [g(f(src + '_AO'), N, 'L'), g(f(src + '_Roughness'), N, 'L'), g(f(src + '_Metallic'), N, 'L')]).save(O + f'kn_{k}_orm.jpg', quality=88)
g(T + '/treemanColor.png').save(O + 'tree_c.jpg', quality=90); g(T + '/treemanNormal.png').save(O + 'tree_n.jpg', quality=90)
s = np.asarray(g(T + '/treemanSpecular.png', N, 'L'), float) / 255; Image.fromarray((np.clip(.95 - s * .7, .3, 1) * 255).astype('uint8')).save(O + 'tree_r.jpg', quality=85)
Image.open(T + '/branch1Color.png').resize((512, 512), Image.LANCZOS).save(O + 'branch.png', optimize=True)
