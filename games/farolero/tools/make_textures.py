"""Materiales PBR provisionales y repetibles (color + normal + rugosidad). Se ejecuta antes que photo_textures.py, que sustituye los que salen de fotos."""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
N=1024; OUT=os.path.join(os.path.dirname(__file__),'..','public','tex'); os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(7)
Y,X=np.mgrid[0:N,0:N]/N
def noise(beta=2.,lo=1,hi=400,ax=1,ay=1):
    f=np.fft.fftfreq(N)*N; fx,fy=np.meshgrid(f*ax,f*ay); r=np.hypot(fx,fy); r[0,0]=1
    a=r**(-beta/2)*(r>=lo)*(r<=hi); a[0,0]=0
    v=np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*a).real
    return np.clip(v/v.std()/5+.5,0,1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): t=t[...,None] if np.ndim(t)==2 else t; return np.asarray(a)*(1-t)+np.asarray(b)*t
def rgb(h): return np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
def save(name,col,h,rough,k):
    # k = relieve en píxeles
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.dstack([-gx,gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    I=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
    I(col).save(f'{OUT}/{name}_c.jpg',quality=90); I(n*.5+.5).save(f'{OUT}/{name}_n.jpg',quality=92); I(rough).save(f'{OUT}/{name}_r.jpg',quality=85)
def cells(nx,ny,shift=0):
    v=Y*ny; j=np.floor(v).astype(int); u=X*nx+(j%2)*shift; i=np.floor(u).astype(int)%nx
    return u-np.floor(u),v-np.floor(v),i,j
def edge(u,v,wu,wv,soft=2.): 
    du=np.minimum(u,1-u)/wu; dv=np.minimum(v,1-v)/wv
    return ss(1,1+soft,np.minimum(du,dv))
big=noise(2.4,1,20); mid=noise(1.8,4,120); fine=noise(.8,40,500)
stain=noise(2.6,2,60)

# Baldosa 40 cm en damero, 8x8 por 3,2 m
u,v,i,j=cells(8,8); e=edge(u,v,.012,.012,1.5); id_=rng.random((8,8))[j,i]; ck=(i+j)%2
rib=.5+.5*np.cos(u*2*np.pi*9)
col=mix(rgb('a9a59b'),rgb('8d8273'),ck.astype(float)); col=col*(.86+.22*id_+.25*(mid-.5)+.22*(fine-.5))[...,None]
col=mix(col,rgb('4b443b'),(1-e)*.75); col=mix(col,rgb('5d5346'),ss(.55,.85,stain)*.5)
gum=np.zeros((N,N))
for _ in range(40):
    cx,cy,r=rng.random(),rng.random(),rng.uniform(.003,.007); d=np.hypot((X-cx+.5)%1-.5,(Y-cy+.5)%1-.5); gum=np.maximum(gum,ss(r,r*.6,d))
col=mix(col,rgb('3a3631'),gum*.55)
h=e*(.6+.12*id_)+ck*rib*.12*e+.12*mid+.1*fine
save('tile',col,h,np.clip(.78-.2*ss(.5,.8,big)+.15*(fine-.5)+.1*(1-e),0,1),5)

# Ladrillo a sardinel (escalones): 16 por metro, y muro de ladrillo
def brick(name,nx,ny,shift,base,mortar,k=9):
    u,v,i,j=cells(nx,ny,shift); wob=(mid-.5)*.12
    e=edge(np.clip(u+wob*.3,0,1),np.clip(v+wob*.5,0,1),.09 if nx>ny else .02,.02 if nx>ny else .075,1.8)
    id_=rng.random((ny,nx))[j%ny,i]; id2=rng.random((ny,nx))[j%ny,i]
    c=mix(rgb(base[0]),rgb(base[1]),id_); c=mix(c,rgb(base[2]),(id2>.82)*.6)
    c=c*(.8+.5*(mid-.5)+.45*(fine-.5)+.2)[...,None]; m=rgb(mortar)*(.8+.5*fine)[...,None]
    c=mix(m,c,e); c=mix(c,rgb('453a2e'),ss(.55,.9,stain)*.45)
    save(name,c,e*(.7+.2*id_)+.22*mid+.16*fine,.9-.1*e+.1*(fine-.5),k)
brick('step',16,4,0,('b98f63','9c6f48','7d5238'),'8d8069')
brick('brick',4,16,.5,('b99a6b','a88655','8f6f49'),'9a8e7c')

# Encalado: capas de cal, desconchones, chorreones
drip=noise(2.2,2,200,ax=1,ay=7); peel=ss(.70,.74,noise(2.3,3,90))
col=rgb('dcd8cd')*(.93+.10*(big-.5)+.09*(mid-.5)+.05*(fine-.5)+.03)[...,None]
col=mix(col,rgb('8f8877'),ss(.60,.95,drip)*.40); col=mix(col,rgb('b3a184'),peel*.75)
save('plaster',col,.35*mid+.2*fine+.25*big-.18*peel,np.clip(.86+.1*(fine-.5),0,1),7)

# Asfalto
sp=noise(.2,150,512); crack=ss(.014,.004,np.abs(noise(2.2,2,80)-.5))*ss(.45,.6,big)
col=rgb('57554f')*(.75+.75*(sp-.5)+.4*(mid-.5)+.35*(big-.5)+.2)[...,None]; col=mix(col,rgb('1d1c1a'),crack*.8)
save('asphalt',col,.5*sp+.3*mid-.5*crack,.9-.2*ss(.6,.85,big),5)

# Teja árabe: 5 canales x 4 hileras por ~1,1 m x 1,6 m
u,v,i,j=cells(5,4); id_=rng.random((4,5))[j,i]; prof=np.abs(np.cos(u*np.pi)); prof=np.sqrt(prof)
lap=v
col=mix(rgb('a5714c'),rgb('7f4a33'),id_)*(.72+.35*prof+.4*(mid-.5)+.25*(fine-.5))[...,None]
col=mix(col,rgb('5d5a45'),ss(.52,.8,stain)*.6); col=mix(col,rgb('221a14'),ss(.93,1,v)*.8)
save('roof',col,prof*1.5+lap*.5+.12*mid,.92-.05*mid,14)

# Corteza de plátano: placas
seeds=rng.random((70,2)); d1=np.full((N,N),9.); d2=d1.copy(); idm=np.zeros((N,N),int); wx=(noise(2,2,40)-.5)*.10; wy=(noise(2,2,40)-.5)*.10
for k,(sx,sy) in enumerate(seeds):
    d=np.hypot(((X+wx-sx+.5)%1-.5)*1.7,((Y+wy-sy+.5)%1-.5)); n=d<d1; d2=np.where(n,d1,np.minimum(d2,d)); idm=np.where(n,k,idm); d1=np.where(n,d,d1)
g=d2-d1; pid=rng.random(70)[idm]
pal=np.array([rgb(c) for c in ('847a63','756c56','968c70','685e4a')]); col=pal[(pid*4).astype(int)]
fib=noise(1.5,4,700,ax=1,ay=6)
col=col*(.8+.6*(fib-.5)+.4*(mid-.5)+.15)[...,None]; col=mix(col,rgb('2b251c'),ss(.022,.0,g)*.75)
save('bark',col,ss(0,.035,g)*(.4+.6*pid)+.6*fib+.2*mid,.93-.05*mid,13)

# Madera
u,v,i,j=cells(6,1); id_=rng.random(6)[i]; gr=noise(1.6,3,900,ax=1,ay=16); e=ss(.02,.05,np.minimum(u,1-u))
col=mix(rgb('5c3a22'),rgb('3d2615'),id_)*(.7+1.1*(gr-.5)+.3)[...,None]*(.3+.7*e)[...,None]
save('wood',col,e*.8+.4*gr,.62+.3*(gr-.5),6)

# Ramillete de hojas de plátano (alfa)
S=1024; im=Image.new('RGBA',(S,S),(88,92,44,0)); 
def leaf(cx,cy,r,a,c):
    global im
    pts=[]; lob=[(0,1.),(24,.46),(50,.92),(80,.42),(112,.66),(150,.34),(180,.2)]
    full=lob+[(360-a_,r_) for a_,r_ in lob[-2:0:-1]]
    for q,(ang,rr) in enumerate(full):
        t=np.radians(ang)+a; pts.append((cx+np.sin(t)*r*rr,cy-np.cos(t)*r*rr))
    lay=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(lay); d.polygon(pts,fill=c+(255,))
    v=tuple(min(255,int(x*1.35)) for x in c)
    for ang,rr in ((0,.9),(50,.8),(-50,.8),(112,.5),(-112,.5)):
        t=np.radians(ang)+a; d.line([(cx,cy),(cx+np.sin(t)*r*rr,cy-np.cos(t)*r*rr)],fill=v+(255,),width=3)
    im.alpha_composite(lay)
cols=[(74,86,34),(92,98,38),(116,108,42),(62,74,30),(140,112,44),(104,82,34)]
d=ImageDraw.Draw(im); 
for a in np.linspace(-1.1,1.1,5): d.line([(S/2,S-10),(S/2+np.sin(a)*S*.4,S*.55-np.cos(a)*S*.36)],fill=(70,55,34,255),width=7)
for _ in range(34):
    a=rng.uniform(-1.5,1.5); q=rng.uniform(.12,.40)*S; c=cols[rng.integers(6)]; b=rng.uniform(.75,1.15)
    leaf(S/2+np.sin(a)*q,S*.56-np.cos(a)*q*.95+rng.uniform(0,90),rng.uniform(75,120),a+rng.uniform(-.7,.7),tuple(int(x*b) for x in c))
im.resize((512,512),Image.LANCZOS).save(f'{OUT}/leaves.png')
im=Image.new('RGBA',(S,S),(120,90,40,0)); leaf(S/2,S*.52,470,0,(150,106,48)); im.resize((128,128),Image.LANCZOS).save(f'{OUT}/leaf.png')
