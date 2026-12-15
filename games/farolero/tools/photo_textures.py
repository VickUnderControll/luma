"""Materiales a partir de las fotos de la plaza. Uso: python photo_textures.py carpeta_fotos
Endereza cada zona (homografía), iguala la luz, la hace repetible y deduce relieve y rugosidad.
Las fotos originales no se guardan en el proyecto."""
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
SRC=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','tex'); rng=np.random.default_rng(5)
def photo(k): return ImageOps.exif_transpose(Image.open(glob.glob(f'{SRC}/{k}*')[0])).convert('RGB').resize((1500,2000),Image.LANCZOS)
def warp(im,q,w,h): # q: esquinas SI, SD, ID, II
    A=[];B=[]
    for (x,y),(u,v) in zip([(0,0),(w,0),(w,h),(0,h)],q):
        A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];B+=[u,v]
    return np.asarray(im.transform((w,h),Image.PERSPECTIVE,np.linalg.solve(np.array(A,float),np.array(B,float)),Image.BICUBIC)).astype(float)/255
def blur(a,r):
    f=lambda c:np.asarray(Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float)/255
    return f(a)
def flat(a,r,k=.9): b=blur(a,r); m=a.reshape(-1,3).mean(0); return np.clip(a*(m/np.maximum(b,.05))**k,0,1)
def seam(a,bx,by):
    def h(a,b):
        if not b: return a
        W=a.shape[1]-b; o=a[:,:W].copy(); t=np.linspace(0,1,b)[None,:,None]; t=t*t*(3-2*t); o[:,:b]=a[:,W:]*(1-t)+a[:,:b]*t; return o
    return h(h(a,bx).swapaxes(0,1),by).swapaxes(0,1)
def fit(a,w,h): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((w,h),Image.LANCZOS)).astype(float)/255
def save(n,c,k,r0,r1,hp=14):
    l=c.mean(2); l3=np.dstack([l]*3); h=blur(l3,1.1)[...,0]; h=h-(1-1/hp*4)*blur(l3,hp)[...,0]
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; N=np.dstack([-gx,gy,np.ones_like(h)]); N/=np.linalg.norm(N,axis=2,keepdims=True)
    I=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype('uint8')); I(c).save(f'{OUT}/{n}_c.jpg',quality=92); I(N*.5+.5).save(f'{OUT}/{n}_n.jpg',quality=92); t=np.clip((l-l.min())/(np.ptp(l)+1e-6),0,1); I(r1+(r0-r1)*t).save(f'{OUT}/{n}_r.jpg',quality=85)

# --- Solería: módulo real de 3x3 baldosas; se compone de 6x6 con piezas giradas para que no se note la repetición
p=photo('f60402bc'); T=320
G=[warp(p,q,2*T,2*T) for q in ([(460,785),(1128,776),(1222,1474),(430,1497)],[(490,66),(1030,70),(1087,503),(472,507)])]
A=[warp(p,q,2*T,T) for q in ([(425,1499),(1222,1476),(1283,1935),(405,1972)],[(470,508),(1090,505),(1124,776),(460,783)])]
B=[warp(p,q,T,2*T) for q in ([(110,788),(460,785),(428,1500),(15,1513)],[(1128,776),(1452,772),(1500,1090),(1168,1096)])][:1]+[warp(p,[(216,62),(492,66),(472,506),(155,508)],T,2*T)]
C=[warp(p,q,T,T) for q in ([(152,512),(472,508),(460,783),(118,785)],[(1090,508),(1390,506),(1448,770),(1128,775)])]
m=np.mean([G[0].mean((0,1)),A[0].mean((0,1))],axis=0); fx=lambda a,ref:np.clip(flat(a,90,.75)*(ref/a.mean((0,1))),0,1)
pg=G[0].mean((0,1)); pa=A[0].mean((0,1)); G=[fx(a,pg) for a in G]; C=[fx(a,pg) for a in C]; A=[fx(a,pa) for a in A]; B=[fx(a,pa) for a in B]
def var(a,sq=False):
    if sq: a=np.rot90(a,rng.integers(4))
    if rng.random()<.5: a=a[::-1]
    if rng.random()<.5: a=a[:,::-1]
    return a*rng.uniform(.93,1.05)
o=np.zeros((6*T,6*T,3))
for j in range(2):
    for i in range(2):
        y,x=j*3*T,i*3*T; o[y:y+2*T,x:x+2*T]=var(G[(i+j)%2],True); o[y+2*T:y+3*T,x:x+2*T]=var(A[(i*j)%2]); o[y:y+2*T,x+2*T:x+3*T]=var(B[j]); o[y+2*T:y+3*T,x+2*T:x+3*T]=var(C[i],True)
for q in range(6): # juntas
    for s in (-1,0): o[(q*T+s)%(6*T)]*=.62; o[:,(q*T+s)%(6*T)]*=.62
save('tile',fit(o,1920,1920)*.92,9,.92,.7,10)

# --- Ladrillo a sardinel con musgo y líquenes (0,62 x 0,36 m)
p=photo('360f47a4'); a=flat(warp(p,[(420,1190),(1480,1125),(1480,1748),(420,1806)],1060,620),160,.7); save('step',fit(seam(a,85,70),1024,576),11,.98,.8,22)
# --- Caseta: el paño entero, y cal y ocre repetibles
p=photo('c01bad0a'); w=warp(p,[(95,443),(1478,372),(1424,1470),(98,1378)],1536,1080); g=blur(w[:760],220).mean((0,1)); w=w*np.array([1.06,1.0,.93]); save('hut',np.clip(w*1.08,0,1),5,.95,.85,16)
a=warp(p,[(75,480),(1450,405),(1430,960),(75,960)],1500,760); a=flat(a,120,.95)*np.array([1.05,1,.94]); save('plaster',fit(seam(np.clip(a*1.1,0,1),260,200),1024,1024),5,.95,.86,16)
# --- Azulejo gris y ladrillo de los zócalos, y puerta (sin número)
p=photo('3d2ff7a6'); a=warp(p,[(964,1622),(1275,1626),(1275,1792),(964,1812)],420,260); save('socle',fit(seam(flat(a,80,.8),0,0),512,320),5,.7,.45)
a=warp(p,[(395,1700),(676,1700),(676,1838),(395,1866)],560,300); save('bricksoc',fit(seam(flat(a,80,.8),60,30),512,256),7,.92,.8)
save('door',fit(warp(p,[(172,1392),(382,1392),(344,1838),(118,1843)],512,1024),512,1024)*1.15,5,.7,.5)

# --- Naranjo: recortes de copa con borde de hojas, y masa interior repetible
a=np.asarray(p).astype(float)/255; inner=flat(a[640:1110,470:1290],110,.7); save('orange',fit(seam(inner,170,130),768,512),8,.75,.5)
S=512; atlas=Image.new('RGBA',(S*2,S*2))
for n,(cx,cy) in enumerate([(330,930),(700,1010),(1080,900),(620,800)]):
    crop=Image.fromarray((np.clip(a[cy-150:cy+150,cx-150:cx+150]*1.25,0,1)*255).astype('uint8')).resize((S,S),Image.LANCZOS); M=Image.new('L',(S*2,S*2),0); d=ImageDraw.Draw(M)
    for _ in range(80):
        t=rng.uniform(0,6.283); q=rng.random()*.62*S; x,y=S+np.cos(t)*q,S+np.sin(t)*q; an=t+rng.uniform(-.7,.7); L=rng.uniform(130,190); W=L*.21; pts=[]
        for u in np.linspace(0,1,12): pts.append((x+np.cos(an)*L*u-np.sin(an)*W*np.sin(np.pi*u**.85),y+np.sin(an)*L*u+np.cos(an)*W*np.sin(np.pi*u**.85)))
        for u in np.linspace(1,0,12): pts.append((x+np.cos(an)*L*u+np.sin(an)*W*np.sin(np.pi*u**.85),y+np.sin(an)*L*u-np.cos(an)*W*np.sin(np.pi*u**.85)))
        d.polygon(pts,fill=255)
    crop.putalpha(M.resize((S,S),Image.LANCZOS)); atlas.paste(crop,(n%2*S,n//2*S))
atlas.save(f'{OUT}/orange_leaves.png')

# --- Hojas secas reales de plátano (recorte por color)
c=np.asarray(photo('7fe5699b').crop((772,1640,872,1735)).resize((768,768),Image.BICUBIC)).astype(float)/255; Z=768
lob=[(0,1.),(9,.8),(17,.86),(27,.42),(44,.72),(54,.93),(63,.74),(82,.36),(100,.55),(114,.66),(126,.4),(150,.26),(180,.12)]; full=lob+[(360-t,r) for t,r in lob[-2:0:-1]]
M=Image.new('L',(Z,Z),0); d=ImageDraw.Draw(M); d.polygon([(Z/2+np.sin(np.radians(t))*r*Z*.54,Z*.58-np.cos(np.radians(t))*r*Z*.54) for t,r in full],fill=255); d.line([(Z/2,Z*.58),(Z*.53,Z*.99)],fill=255,width=12)
V=Image.new('L',(Z,Z),0); d=ImageDraw.Draw(V)
for t,r in ((0,.95),(54,.85),(-54,.85),(112,.58),(-112,.58)): d.line([(Z/2,Z*.58),(Z/2+np.sin(np.radians(t))*r*Z*.54,Z*.58-np.cos(np.radians(t))*r*Z*.54)],fill=255,width=9)
v=np.asarray(V.filter(ImageFilter.GaussianBlur(3))).astype(float)[...,None]/255; o=np.dstack([np.clip(c*(1-.38*v),0,1),np.asarray(M)/255.]); Image.fromarray((o*255).astype('uint8')).resize((192,192),Image.LANCZOS).save(f'{OUT}/leaf.png')
# Ramillas de plátano: hojas ocres sueltas y frutos en bola, como en la foto
S=1024; im=Image.new('RGBA',(S,S),(120,78,52,0)); lf=Image.open(f'{OUT}/leaf.png'); d=ImageDraw.Draw(im); tips=[]
for t in np.linspace(-1,1,6):
    x,y=S/2,S-6; an=t*.8
    for _ in range(9): nx,ny=x+np.sin(an)*92,y-np.cos(an)*92; d.line([(x,y),(nx,ny)],fill=(74,60,50,255),width=6); x,y=nx,ny; an+=rng.uniform(-.28,.28); tips.append((x,y))
for x,y in tips:
    if rng.random()<.3: r=15; d.ellipse([x-r,y+8,x+r,y+8+2*r],fill=(70,56,44,255))
for x,y in tips+tips[::3]:
    if rng.random()<.78: s=int(rng.uniform(120,205)); l=lf.resize((s,s)).rotate(rng.uniform(0,360),expand=True); k=rng.uniform(.75,1.2); r,g,b,al=l.split(); l=Image.merge('RGBA',(r.point(lambda v:int(min(255,v*k*1.05))),g.point(lambda v:int(min(255,v*k*.9))),b.point(lambda v:int(min(255,v*k*.75))),al)); im.alpha_composite(l,(int(np.clip(x-l.size[0]/2+rng.uniform(-30,30),0,S-l.size[0])),int(np.clip(y-l.size[1]/2+rng.uniform(-30,30),0,S-l.size[1]))))
im.resize((512,512),Image.LANCZOS).save(f'{OUT}/leaves.png')
# --- Papelera calada
im=Image.new('RGBA',(1024,512),(58,36,30,255)); d=ImageDraw.Draw(im)
for _ in range(170):
    x,y=rng.uniform(0,1024),rng.uniform(60,450); n=rng.integers(3,6); r=rng.uniform(12,30); q=np.sort(rng.uniform(0,6.283,n)); d.polygon([(x+np.cos(t)*r*1.4,y+np.sin(t)*r*.8) for t in q],fill=(58,36,30,0))
im.save(f'{OUT}/bin.png')
