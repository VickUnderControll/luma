import json,os,sys,hashlib,subprocess
from concurrent.futures import ThreadPoolExecutor
S=sys.argv[1]; q=sys.argv[2]; ids=sys.argv[3:]; J=[]
for a in ids:
    g=json.load(open(f'{S}/ph/f/{a}.json'))['gltf']; g=g.get(q) or g['1k']; g=g['gltf']; d=f'{S}/ph/m/{a}'
    J.append((g['url'],f'{d}/{a}.gltf',g['md5']))
    for k,i in g.get('include',{}).items():
        p=os.path.normpath(f'{d}/{k}'); assert p.startswith(d+'/'),k
        J.append((i['url'],p,i['md5']))
def b(j):
    u,p,m=j; os.makedirs(os.path.dirname(p),exist_ok=True)
    if os.path.exists(p) and hashlib.md5(open(p,'rb').read()).hexdigest()==m: return ''
    for _ in range(3):
        r=subprocess.run(['curl','-sS','-m','100','-A','asset-fetch/1.0',u,'-o',p],capture_output=True,text=True)
        if r.returncode==0 and hashlib.md5(open(p,'rb').read()).hexdigest()==m: return ''
    return 'MAL '+u+r.stderr
with ThreadPoolExecutor(8) as x: R=[r for r in x.map(b,J) if r]
print(len(J),'ficheros',R[:5])
