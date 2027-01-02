import sys,json,math,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/007186048996/scratchpad/pano_work')
from lib import *
from PIL import Image
from multiprocessing import Pool
C=json.load(open(WK+'carte.json'))
CAM=1.9
segs=[] # ax az bx bz h bat
for i,o in enumerate(C['b']):
    for r in o[2]:
        n=len(r)//2
        for k in range(n):
            j=(k+1)%n
            segs.append((r[k*2]/10,r[k*2+1]/10,r[j*2]/10,r[j*2+1]/10,max(3.,o[0]/10),i))
segs=np.array(segs)
NA=360
az=np.radians(np.arange(NA)+.5);DX=np.sin(az);DZ=-np.cos(az)
def cast(cx,cz,S):
    ax=S[:,0]-cx;az_=S[:,1]-cz;ex=S[:,2]-S[:,0];ez=S[:,3]-S[:,1]
    den=DX[:,None]*ez-DZ[:,None]*ex
    den=np.where(np.abs(den)<1e-9,1e-9,den)
    t=(ax*ez-az_*ex)/den
    s=(ax*DZ[:,None]-az_*DX[:,None])/den
    ok=(t>.3)&(s>=0)&(s<=1)
    t=np.where(ok,t,1e9)
    k=np.argmin(t,1);d=t[np.arange(NA),k]
    el=np.degrees(np.arctan((S[:,4]-CAM)/t))
    el=np.where(ok,el,-90).max(1)
    return d,k,el
EL0,EL1,M=-20.,50.,280
def observe(o):
    a=np.asarray(Image.open(IMG+o['id']+'.jpg').convert('RGB').resize((2880,1440)),np.float32)
    d=dirs_cyl(0,360,1440,EL0,EL1,M)   # relatif à l'avant : colonne 0 = cap 0
    g=echant(a,d,o['pitch'],o['roll'])
    lum=g.mean(2)
    gx=np.abs(np.roll(lum,-1,1)-np.roll(lum,1,1));gy=np.zeros_like(lum);gy[1:-1]=np.abs(lum[2:]-lum[:-2])
    ed=np.minimum(gx,60)*(gx>1.5*gy)
    r,gr,b=g[...,0],g[...,1],g[...,2]
    mx=g.max(2);mn=g.min(2)
    sky=((b>r+14)&(b>115))|((mx>205)&((mx-mn)<.09*mx))|((b>=r)&(mx>180))
    # ciel continu depuis le haut (tolère fils et lampadaires)
    nons=(~sky).astype(np.float32)
    k=7;c=np.cumsum(np.vstack([np.zeros((1,1440)),nons]),0);dens=(c[k:]-c[:-k])/k
    first=np.argmax(dens>.8,0);first=np.where((dens>.8).any(0),first,M)
    skyel=EL1-first*(EL1-EL0)/M
    cs=np.vstack([np.zeros((1,1440)),np.cumsum(ed,0)])
    return cs,skyel,sky
def pose(o):
    x0,z0=o['x'],o['z']
    mx=(segs[:,0]+segs[:,2])/2;mz=(segs[:,1]+segs[:,3])/2
    S=segs[np.hypot(mx-x0,mz-z0)<55]
    if len(S)<4:return None
    d,_,_=cast(x0,z0,S)
    if np.median(np.minimum(d,99))>45:return None
    cs,skyel,_=observe(o)
    obs=skyel.reshape(360,4).mean(1)
    dth=np.arange(-18,19,1.)
    res=[]
    def score(cx,cz):
        d,k,el=cast(cx,cz,S)
        bat=S[k,5];ex=S[k,2]-S[k,0];ez=S[k,3]-S[k,1];th=np.arctan2(ez,ex)
        nx_=np.roll(np.arange(NA),-1)
        turn=np.abs(((th-th[nx_])+math.pi/2)%math.pi-math.pi/2)
        jump=np.abs(d-d[nx_])>1.5
        tr=np.where(((bat!=bat[nx_])|(turn>.35)|jump)&(np.minimum(d,d[nx_])<35))[0]
        if len(tr)<3:return None
        near=np.where(d[tr]<=d[nx_][tr],tr,nx_[tr])
        dn=d[near];h=S[k[near],4]
        lo=np.degrees(np.arctan(-CAM/dn))+1.5;hi=np.clip(np.degrees(np.arctan((h-CAM)/dn))-2,lo+6,45)
        i0=np.clip(((EL1-hi)/(EL1-EL0)*M).astype(int),0,M-1);i1=np.clip(((EL1-lo)/(EL1-EL0)*M).astype(int),i0+1,M)
        w=1/np.sqrt(np.maximum(dn,4))
        # colonne (1440 = 4 par degré) du raccord, relative au cap de la photo
        base=((tr+1.0)[:,None]-o['az']-dth[None,:])*4
        cols=np.round(base).astype(int)%1440
        v=(cs[i1[:,None],cols]-cs[i0[:,None],cols])/(i1-i0)[:,None]
        vm=(cs[i1[:,None],(cols-1)%1440]-cs[i0[:,None],(cols-1)%1440])/(i1-i0)[:,None]
        vp=(cs[i1[:,None],(cols+1)%1440]-cs[i0[:,None],(cols+1)%1440])/(i1-i0)[:,None]
        v=np.maximum(v,np.maximum(vm,vp))
        corner=(np.minimum(v,18)*w[:,None]).sum(0)/w.sum()
        shift=np.round(o['az']+dth).astype(int)
        po=el[(np.arange(360)[:,None]+shift[None,:])%360]    # prédit aux caps absolus
        m=(po>-5)[:,:]
        diff=np.minimum(np.abs(obs[:,None]-np.clip(po,-5,45)),18)
        skys=diff.mean(0)
        return corner/2.2-skys/2.2
    best=(-1e9,0,0,0);base0=None
    for step,rng,cen in ((1.0,5,(0,0)),(0.25,.75,None)):
        c=(best[1],best[2]) if cen is None else cen
        for dx in np.arange(-rng,rng+1e-6,step)+c[0]:
            for dz in np.arange(-rng,rng+1e-6,step)+c[1]:
                s=score(x0+dx,z0+dz)
                if s is None:continue
                s=s-(dx*dx+dz*dz)*.012-(dth/14)**2*.25
                j=int(np.argmax(s))
                if s[j]>best[0]:best=(float(s[j]),float(dx),float(dz),float(dth[j]))
                if abs(dx)<1e-6 and abs(dz)<1e-6 and base0 is None:base0=float(s[18])
    sc,dx,dz,th=best
    if base0 is None:base0=0
    return dict(o,x=x0+dx,z=z0+dz,az=(o['az']+th)%360,ddx=dx,ddz=dz,dth=th,gain=sc-base0,score=sc)
if __name__=='__main__':
    with Pool(4) as p:r=[x for x in p.map(pose,META) if x]
    json.dump(r,open(WK+'poses.json','w'))
    print(len(r),'poses')
    for o in r[::8]:print(o['seq'],o['rank'],round(o['ddx'],1),round(o['ddz'],1),o['dth'],round(o['score'],2),round(o['gain'],2))
