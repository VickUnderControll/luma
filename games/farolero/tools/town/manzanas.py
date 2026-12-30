# Cierra las manzanas: tapa con muro las rendijas entre casas por las que se colaba uno y apunta por dónde se puede andar.
#   python3 tools/town/manzanas.py plano.json      (plano.json lo saca tools/town/plano.cjs con el juego abierto)
# Escribe los muros nuevos en public/town/town.json (los marca con un quinto valor, 1) y el plano de paso en public/town/paso.bin
import json,numpy as np,cv2,sys
PUERTAS=[(599,1985,14)] # entradas estrechas de verdad: el estadio
P=json.load(open(sys.argv[1])); G=.25; X0,Z0=-900,-1100; W,H=int(43*64/G),int(51*64/G)
q=lambda a:np.round((np.array(a,float).reshape(-1,2)-[X0,Z0])/G*16).astype(np.int32)
casa=np.zeros((H,W),np.uint8)
for p in P['polys']: cv2.fillPoly(casa,[q(np.array(p)/100)],1,shift=4)
muro=casa.copy()
for a,b,c,d,two,h in P['segs']: u,v=q([a,b,c,d]); cv2.line(muro,tuple(map(int,u)),tuple(map(int,v)),1,2,shift=4)
# calle: calzadas, sendas y plazas; por ahí se pasa siempre
calle=np.zeros((H,W),np.uint8); F=P['S']; k=np.array(F).reshape(-1,9)
for x,z,r,x1,z1,r1,i,kk,n in k:
    u,v=q([x,z,x1,z1]); cv2.line(calle,tuple(map(int,u)),tuple(map(int,v)),1,max(1,int(2*min(r,r1)/G)),shift=4)
for kk,n,p in P['areas']:
    if kk!='water': cv2.fillPoly(calle,[q(p)],1,shift=4)
libre=1-muro; calle&=libre
def alcance(m,sem): # componentes que tocan sem
    n,l=cv2.connectedComponents(m,connectivity=4); ok=np.zeros(n,bool); ok[np.unique(l[(sem>0)&(m>0)])]=True; ok[0]=False; return ok[l]
R=1.5
d=cv2.distanceTransform(libre,cv2.DIST_L2,5)*G; nuc=(d>=R).astype(np.uint8)|calle # donde cabe un hueco de 3 m, o es calle
# semilla: la plaza
sem=np.zeros_like(nuc); c=q([0,3])[0]//16; sem[c[1]-8:c[1]+8,c[0]-8:c[0]+8]=1
a=alcance(nuc,sem); A=((cv2.distanceTransform(1-a.astype(np.uint8),cv2.DIST_L2,5)*G<=R+.3)&(libre>0)); 
# por la calzada estrecha no se dilata a través de paredes: solo lo que conecta sin cruzarlas
A=alcance(A.astype(np.uint8),sem)
sem=np.zeros((H,W),np.uint8);sem[4400:4416,3592:3608]=1
def alc(m,s,c=4):
    n,l=cv2.connectedComponents(m.astype(np.uint8),connectivity=c);ok=np.zeros(n,bool);ok[np.unique(l[(s>0)&(m>0)])]=True;ok[0]=False;return ok[l]
def fisica(mu,r=.3): return alc(cv2.distanceTransform(1-mu,cv2.DIST_L2,5)*G>=r,sem)
mu=muro.copy();fis=fisica(mu)
# parques y campos con puerta estrecha de verdad: siguen abiertos
n,l,st,_=cv2.connectedComponentsWithStats((fis&~A).astype(np.uint8),connectivity=4)
cl=np.bincount(l.ravel(),calle.ravel()>0,n)
for i in range(1,n):
    if cl[i]*G*G>400: A|=l==i; print('abierto',i,st[i,4]*G*G)
muros=[]
for vuelta in range(6):
    fis=fisica(mu);libre=mu==0;n,l,st,_=cv2.connectedComponentsWithStats((fis&~A).astype(np.uint8),connectivity=4);k=0;resto=0
    prof=cv2.distanceTransform((~A).astype(np.uint8),cv2.DIST_L2,5)*G
    for i in range(1,n):
        x,y,w,h,a=st[i]
        if a*G*G<1.5: continue
        s=(slice(max(0,y-12),y+h+12),slice(max(0,x-12),x+w+12)); M=l[s]==i
        if prof[s][M].max()<1.3: continue # rincones de fachada: no molestan
        resto+=1; m8=np.ones((3,3),np.uint8); B=(cv2.dilate(M.astype(np.uint8),m8)>0)&A[s]&libre[s]; nb,lb=cv2.connectedComponents(cv2.dilate(B.astype(np.uint8),m8),connectivity=8)
        Mu=np.argwhere(mu[s]>0)
        for b in range(1,nb):
            q=np.argwhere((lb==b)&B)
            if len(q)<2: continue
            c=q.mean(0);u,sv,vt=np.linalg.svd(q-c,full_matrices=False);p=(q-c)@vt[0];ex=[q[p.argmin()],q[p.argmax()]];E=[]
            for e in ex: d=np.hypot(*(Mu-e).T);j=d.argmin();E.append(Mu[j]+(0 if d[j]>8 else 0))
            e0,e1=[np.array(e,float) for e in E];L=np.hypot(*(e1-e0))
            if L<1: # la boca es un punto: se tapa con el propio borde
                e0,e1=[np.array(e,float) for e in ex];L=np.hypot(*(e1-e0))+1e-6
            def cruza(p,r):
                t=np.zeros(M.shape,np.uint8);cv2.line(t,(int(p[1]),int(p[0])),(int(r[1]),int(r[0])),1,1);return (t&calle[s]).sum()>1
            if L*G>4.5 or cruza(e0,e1): # boca ancha: el muro sigue la linde en vez de cortar recto
                cn=max(cv2.findContours(((lb==b)&B).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0,::-1]; i0=np.hypot(*(cn-ex[0]).T).argmin(); cn=np.roll(cn,-i0,0); i1=np.hypot(*(cn-ex[1]).T).argmin(); cad=cn[:i1+1] if i1 else cn
                cad=cv2.approxPolyDP(cad.reshape(-1,1,2).astype(np.int32),2.2,False)[:,0].astype(float); P2=[e0,*cad[1:-1],e1]; print('  ancha',round(L*G,1),'en',[round((q[0][1]+s[1].start)*G+X0),round((q[0][0]+s[0].start)*G+Z0)],'tramos',len(P2)-1)
            else: P2=[e0,e1]
            o=[s[0].start,s[1].start];g=lambda e:[round((e[1]+o[1]+.5)*G+X0,2),round((e[0]+o[0]+.5)*G+Z0,2)]
            for f0,f1 in zip(P2,P2[1:]):
                f0,f1=np.array(f0,float),np.array(f1,float); L2=np.hypot(*(f1-f0))
                if L2<.5 or any(np.hypot(*(np.array(g(f0))-w[:2]))<w[2] for w in PUERTAS): continue
                if cruza(f0,f1): print('  cruza calle, se deja',g(f0)); continue
                dr=(f1-f0)/L2;f0=f0-dr*.6;f1=f1+dr*.6
                muros.append(g(f0)+g(f1));k+=1;cv2.line(mu,tuple(int(v) for v in ((f0+o)[::-1]*16+8)),tuple(int(v) for v in ((f1+o)[::-1]*16+8)),1,2,shift=4)
    print('vuelta',vuelta,'zonas',resto,'muros',k)
    if not k: break
fis=fisica(mu);n,l,st,ce=cv2.connectedComponentsWithStats((fis&~A).astype(np.uint8),connectivity=4);prof=cv2.distanceTransform((~A).astype(np.uint8),cv2.DIST_L2,5)*G
for i in range(1,n):
    if st[i,4]*G*G<=1.5: continue
    x,y,w,h=st[i,:4];s=(slice(y,y+h),slice(x,x+w))
    if prof[s][l[s]==i].max()>1.3: print('queda',i,st[i,4]*G*G,ce[i]*G+[X0,Z0])
per=(A&~fis);nn,ll,ss,cc=cv2.connectedComponentsWithStats(per.astype(np.uint8),connectivity=4)
for i in range(1,nn):
    if ss[i,4]*G*G>30 and ss[i,4]<4e7: print('perdido',ss[i,4]*G*G,cc[i]*G+[X0,Z0],'calle',calle[ll==i].sum()*G*G)
Ls=[np.hypot(a-c,b-d) for a,b,c,d in muros];print(len(muros),'largo med',np.median(Ls),'max',sorted(Ls)[-8:]);

# ranuras: cada punta suelta de un muro se une a la pared que tenga a menos de metro y medio, si el hueco da de la calle a un sitio cerrado
T='public/town/town.json';J=json.load(open(T));viejos=[[v/100 for v in t[:4]] for c in J['C'].values() for t in c['t'] if len(t)<5]
SG=np.array([p[:4] for p in P['segs']]+muros,float);TW=[*viejos,*muros];rem=[];VJ=np.array(viejos)
from collections import defaultdict
RJ=defaultdict(set)
for i,(ax,az,bx,bz) in enumerate(SG):
    for x in range(int(min(ax,bx)-1)//8,int(max(ax,bx)+1)//8+1):
        for z in range(int(min(az,bz)-1)//8,int(max(az,bz)+1)//8+1): RJ[x,z].add(i)
ab_=cv2.dilate(fis.astype(np.uint8),np.ones((3,3),np.uint8))
def frontera(m,d): # un lado se pisa y el otro no
    n=np.array([-d[1],d[0]]);v=[]
    for k in (-1,1):
        t=[]
        for f in (.7,1,1.3): x,z=m+n*k*f;j,i=int((z-Z0)/G),int((x-X0)/G);t.append((ab_[j,i],casa[j,i]) if 0<=j<H and 0<=i<W else (1,0))
        v.append((any(a for a,_ in t),any(not a and not c for a,c in t)))
    return v[0][0] and v[1][1] or v[1][0] and v[0][1]
def cerca(e,yo):
    I=np.array([i for i in RJ[int(e[0]//8),int(e[1]//8)]]);
    if not len(I): return []
    s=SG[I];I=I[(np.abs(s-yo).max(1)>.03)&(np.abs(s[:,[2,3,0,1]]-yo).max(1)>.03)]
    if not len(I): return []
    a=SG[I,:2];v=SG[I,2:]-a;t=np.clip(((e-a)*v).sum(1)/np.maximum((v**2).sum(1),1e-9),0,1);q=a+v*t[:,None];d=np.hypot(*(q-e).T);o=d.argsort();return [(d[k],q[k]) for k in o[:6]]
for w in TW:
    w=np.array(w);L=np.hypot(*(w[2:]-w[:2]))
    if L<.3: continue
    for e,f in ((w[:2],w[2:]),(w[2:],w[:2])):
        c=cerca(e,w)
        if not c or c[0][0]<.06 or c[0][0]>1.5: continue
        u=(e-f)/L
        for d,q in c:
            if d>1.5: break
            if (q-e)@u>-.3*d and not any(np.hypot(*(np.array(p)-e))<PU for *p,PU in PUERTAS):
                dr=(q-e)/d
                if not frontera((e+q)/2,dr): continue
                m=(w[:2]+w[2:])/2;rem.append([*(e-dr*.1),*(q+dr*.1),*m]);break
import os
for w in json.load(open('tools/town/tapas.json')) if os.path.exists('tools/town/tapas.json') else []: # huecos que encontró empuja.cjs
    t=np.zeros((60,60),np.uint8);x,z=(w[0]+w[2])/2,(w[1]+w[3])/2;i,j=int((x-X0)/G)-30,int((z-Z0)/G)-30;cv2.line(t,(int((w[0]-X0)/G)-i,int((w[1]-Z0)/G)-j),(int((w[2]-X0)/G)-i,int((w[3]-Z0)/G)-j),1,1)
    if (t&(calle[j:j+60,i:i+60]>0)).sum()>6: print('tapa en calle, fuera',w)
    else: v=VJ[np.minimum(np.hypot(x-(VJ[:,0]+VJ[:,2])/2,z-(VJ[:,1]+VJ[:,3])/2),99).argmin()];rem.append([*w,(v[0]+v[2])/2,(v[1]+v[3])/2] if np.hypot(x-v[0],z-v[1])<8 else w)
print('remates de ranura',len(rem))
ox,oz=J['o'];nuevos=0
for c in J['C'].values(): c['t']=[t for t in c['t'] if len(t)<5]
def ref(a,b,x,z): # color y altura del muro vecino
    c,m=(a+x)/2,(b+z)/2;q=np.minimum(np.hypot(c-VJ[:,0],m-VJ[:,1]),np.hypot(c-VJ[:,2],m-VJ[:,3]));o=q.argmin();d=(q[o],VJ[o]);return [round((d[1][0]+d[1][2])*50),round((d[1][1]+d[1][3])*50)] if d[0]<4 else []
for a,b,x,z,*m in [[*w,*[v/100 for v in ref(*w)]] for w in muros]+rem:
    k=f"{int(((a+x)/2-ox)//64)}_{int(((b+z)/2-oz)//64)}"
    if k in J['C']: J['C'][k]['t'].append([round(a*100),round(b*100),round(x*100),round(z*100),1,*[round(v*100) for v in m]]);nuevos+=1
    else: print('sin trozo',k)
json.dump(J,open(T,'w'),ensure_ascii=False,separators=(',',':'))
# plano de paso, 1 m por casilla: tramos alternos (cerrado, abierto, ...) por filas
q=fis[:H//4*4,:W//4*4].reshape(H//4,4,W//4,4).any((1,3));out=bytearray();v=q.ravel();cor=np.flatnonzero(np.diff(np.concatenate([[False],v])));tr=np.diff(np.concatenate([[0],cor,[v.size]]))
for n in tr:
    n=int(n)
    while n>127: out.append(n&127|128);n>>=7
    out.append(n)
open('public/town/paso.bin','wb').write(np.array([W//4,H//4],'<u2').tobytes()+bytes(out));print('muros puestos',nuevos,'paso.bin',len(out)//1024,'KB')
