import sys,json,math,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/007186048996/scratchpad/pano_work')
from lib import *
from pose import segs,CAM,cast
from PIL import Image,ImageDraw
from multiprocessing import Pool
from functools import lru_cache
POSES=json.load(open(WK+'poses.json'))
WL=json.load(open(WK+'walls.json'))  # ax az bx bz h y0 style rue habille seed
PPM=40

def norm(a):
    return (a+math.pi)%(2*math.pi)-math.pi
# ---------- façades : suites de pans presque alignés ----------
def facades():
    out=[];cur=None
    for w in WL:
        ax,az,bx,bz,h,y0,st,rue,hab,seed=w
        ang=math.atan2(bz-az,bx-ax);l=math.hypot(bx-ax,bz-az)
        if cur:
            last=cur['s'][-1]   # le pan suivant est à GAUCHE : sa fin = début du précédent
            if abs(bx-last[0])<.02 and abs(bz-last[1])<.02 and abs(norm(ang-math.atan2(last[3]-last[1],last[2]-last[0])))<math.radians(14) and seed==last[9] and abs(h-last[4])<.05 and st==last[6]:
                cur['s'].append(w);continue
        cur={'s':[w]};out.append(cur)
    res=[]
    for f in out:
        s=f['s'][::-1]  # de gauche à droite vu de la rue
        L=sum(math.hypot(w[2]-w[0],w[3]-w[1]) for w in s)
        if L<3 or not any(w[7] for w in s) or s[0][4]<4 or s[0][6] not in(0,1,2,9,12):continue
        if min(w[5] for w in s)>6:continue
        res.append(dict(s=s,L=L,h=s[0][4],st=s[0][6],seed=s[0][9]))
    return res

def point(f,s):
    """point du plan des façades à l'abscisse s (prolongé aux deux bouts)"""
    n=len(f['s'])
    for i,w in enumerate(f['s']):
        l=math.hypot(w[2]-w[0],w[3]-w[1])
        if s<=l or i==n-1:
            t=s/max(l,1e-6)
            return w[0]+(w[2]-w[0])*t,w[1]+(w[3]-w[1])*t,(-(w[3]-w[1])/l,(w[2]-w[0])/l)
        s-=l

SEG=segs
def occulte(cx,cz,px,pz):
    ex=SEG[:,2]-SEG[:,0];ez=SEG[:,3]-SEG[:,1];dx=px-cx;dz=pz-cz
    den=dx*ez-dz*ex;den=np.where(np.abs(den)<1e-9,1e-9,den)
    ax=SEG[:,0]-cx;az=SEG[:,1]-cz
    t=(ax*ez-az*ex)/den;s=(ax*dz-az*dx)/den
    d=math.hypot(dx,dz)
    return bool(np.any((t>.02)&(t<1-.6/d)&(s>=0)&(s<=1)))

def candidats(f):
    mx,mz,_=point(f,f['L']/2);res=[]
    for i,o in enumerate(POSES):
        cx,cz=o['x'],o['z']
        if math.hypot(cx-mx,cz-mz)>f['L']/2+20:continue
        tot=0;vis=0;N=13;incs=[];ds=[]
        for k in range(N):
            s=f['L']*(.03+.94*k/(N-1))
            px,pz,(nx,nz)=point(f,s)
            d=math.hypot(cx-px,cz-pz);c=((cx-px)*nx+(cz-pz)*nz)/max(d,.1)
            if c<.18 or d>26:continue
            if occulte(cx,cz,px+nx*.15,pz+nz*.15):continue
            vis+=1
            # résolution utile : angle couvert par mètre de mur
            tot+=min(1.6,c*9/max(d,4))
            incs.append(c);ds.append(d)
        v=vis/N
        if v<.84:continue
        q=tot/N
        if q<.15:continue
        q*=1+.08*max(-2,min(6,o['score']))
        res.append((q,i,float(np.mean(incs)),float(np.mean(ds))))
    res.sort(reverse=True)
    return res[:3]

@lru_cache(maxsize=24)
def image(i):
    return np.asarray(Image.open(IMG+POSES[i]['id']+'.jpg').convert('RGB'),np.uint8)

def rectifie(f,i,s0,s1,y0,y1,ppm,ss=2):
    o=POSES[i];n=max(8,int(round((s1-s0)*ppm)));m=max(8,int(round((y1-y0)*ppm)))
    S=s0+(np.arange(n*ss)+.5)*(s1-s0)/(n*ss)
    P=np.array([point(f,s)[:2] for s in S])
    Y=y1-(np.arange(m*ss)+.5)*(y1-y0)/(m*ss)
    dx=P[:,0]-o['x'];dz=P[:,1]-o['z'];a=math.radians(o['az'])
    fw=dx*math.sin(a)-dz*math.cos(a);rt=dx*math.cos(a)+dz*math.sin(a)
    d=np.stack([np.broadcast_to(rt,(m*ss,n*ss)),np.broadcast_to((Y-CAM)[:,None],(m*ss,n*ss)),np.broadcast_to(fw,(m*ss,n*ss))],-1)
    g=echant(image(i),d,o['pitch'],o['roll'])
    return Image.fromarray(np.clip(g+.5,0,255).astype(np.uint8)).resize((n,m),Image.BOX)

def mesure(f,i):
    """bords gauche / droit et hauteur réelle du mur d'après la photo"""
    h=f['h'];L=f['L'];ppm=20;E=1.4;top=h+6
    a=np.asarray(rectifie(f,i,-E,L+E,0,top,ppm,1),np.float32)
    lum=a.mean(2)
    # bords
    gx=np.zeros_like(lum);gx[:,1:-1]=np.abs(lum[:,2:]-lum[:,:-2])
    rows=slice(int((top-min(h,9))*ppm),int((top-.6)*ppm))
    col=np.minimum(gx[rows],60).mean(0)
    d=[]
    for s in(0,L):
        k=int((s+E)*ppm);r=int(1.1*ppm)
        off=np.arange(-r,r+1);idx=np.clip(k+off,1,len(col)-2)
        v=col[idx]-(off/ppm)**2*5
        j=int(np.argmax(v))
        d.append(float(off[j]/ppm) if v[j]>col[k]*1.35+3 else 0.)
    # hauteur : premier rang (depuis le haut) qui n'est plus du ciel
    r,g,b=a[...,0],a[...,1],a[...,2];mx=a.max(2);mn=a.min(2)
    sky=((b>r+14)&(b>115))|((mx>205)&((mx-mn)<.09*mx))|((b>=r)&(mx>180))
    i0,i1=int(E*ppm),int((E+L)*ppm)
    nons=(~sky[:,i0:i1]).astype(np.float32);k=8
    c=np.cumsum(np.vstack([np.zeros((1,nons.shape[1])),nons]),0);dens=(c[k:]-c[:-k])/k
    has=(dens>.85).any(0);first=np.argmax(dens>.85,0)
    first=np.where(has,first,nons.shape[0]-1)
    Hs=top-first/ppm
    q1,med,q3=np.percentile(Hs,[30,50,70])
    H=None
    if q3-q1<1.6 and med<top-.4 and med>3:
        # sous le débord de toit : bande sombre à retirer
        y=int((top-med)*ppm)
        ref=np.median(lum[int((top-med*.55)*ppm):int((top-med*.25)*ppm),i0:i1])
        k=y
        while k<min(y+int(1.6*ppm),lum.shape[0]-1) and np.median(lum[k,i0:i1])<ref*.62:k+=1
        H=float(top-k/ppm)
        if k==y:H=float(med-.25)
    return d[0],d[1],H

def traite(args):
    n,f=args
    c=candidats(f);res=dict(n=n,c=[])
    for rang,(q,i,inc,dist) in enumerate(c[:2]):
        d0,d1,H=mesure(f,i)
        res['c'].append(dict(i=i,q=q,inc=inc,dist=dist,d0=d0,d1=d1,H=H))
    return res

if __name__=='__main__':
    F=facades();print(len(F),'façades sur rue')
    with Pool(4) as p:R=p.map(traite,list(enumerate(F)),chunksize=4)
    R=[r for r in R if r['c']]
    print(len(R),'avec une vue')
    for r in R:
        f=F[r['n']];r['f']=f
        mx,mz,_=point(f,f['L']/2);r['mx'],r['mz']=mx,mz
    json.dump(R,open(WK+'cands.json','w'))
    import collections
    print(collections.Counter((int(r['mx']//100)*100,int(r['mz']//100)*100) for r in R))
