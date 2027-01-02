import os,sys,json,math,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ext import *
from choix import CHOIX
from multiprocessing import Pool
from PIL import Image,ImageDraw
R=json.load(open(WK+'cands.json'))
def cle(w):return(round(w[0],1),round(w[1],1),round(w[2],1),round(w[3],1))
pris={cle(w) for r in R if r['n'] in CHOIX for w in r['f']['s']}
F=[]
for f in facades():
    cur=[];l=0
    def clore():
        global cur,l
        if cur and l>=3:F.append(dict(s=cur,L=l,h=f['h'],st=f['st'],seed=f['seed']))
        cur=[];l=0
    for w in f['s']:
        if cle(w) in pris:clore();continue
        d=math.hypot(w[2]-w[0],w[3]-w[1])
        if l+d>12 and cur:clore()
        cur.append(w);l+=d
    clore()
def candidats3(f):
    mx,mz,_=point(f,f['L']/2);res=[]
    for i,o in enumerate(POSES):
        cx,cz=o['x'],o['z']
        if math.hypot(cx-mx,cz-mz)>f['L']/2+32:continue
        tot=0;vis=0;N=13;incs=[]
        for k in range(N):
            s=f['L']*(.03+.94*k/(N-1));px,pz,(nx,nz)=point(f,s)
            d=math.hypot(cx-px,cz-pz);c=((cx-px)*nx+(cz-pz)*nz)/max(d,.1)
            if c<.22 or d>32:continue
            if occulte(cx,cz,px+nx*.15,pz+nz*.15):continue
            vis+=1;tot+=min(1.6,c*9/max(d,4));incs.append(c)
        v=vis/N
        if v<.9:continue
        q=tot/N
        if q<.13:continue
        res.append((q*(1+.08*max(-2,min(6,o['score']))),i,float(np.mean(incs))))
    res.sort(reverse=True);return res[:1]
def traite3(a):
    n,f=a;c=candidats3(f)
    if not c:return None
    q,i,inc=c[0];d0,d1,H=mesure(f,i)
    return dict(n=20000+n,f=f,c=[dict(i=i,q=q,inc=inc,d0=d0,d1=d1,H=H)])
if __name__=='__main__':
    with Pool(4) as p:res=[r for r in p.map(traite3,list(enumerate(F)),chunksize=4) if r]
    for r in res:r['mx'],r['mz'],_=point(r['f'],r['f']['L']/2)
    res.sort(key=lambda r:-r['c'][0]['q'])
    json.dump(res,open(WK+'cands3.json','w'))
    print(len(F),'morceaux,',len(res),'avec vue,',round(sum(r['f']['L'] for r in res)),'m')
    # planches à relire : la meilleure vue redressée, hauteur mesurée ou hauteur du jeu
    CW,CH=240,250;cols=6;par=30
    for pg in range((len(res)+par-1)//par):
        lot=res[pg*par:(pg+1)*par];sh=Image.new('RGB',(cols*CW,CH*((len(lot)+cols-1)//cols)),(40,40,40));g=ImageDraw.Draw(sh)
        for k,r in enumerate(lot):
            f=r['f'];c=r['c'][0];H=c['H'] or f['h'];L=f['L']
            im=rectifie(f,c['i'],c['d0'],L+c['d1'],0,H,min(20,(CW-4)/L,(CH-20)/H),2)
            x,y=(k%cols)*CW,(k//cols)*CH;sh.paste(im,(x+2,y+18));g.text((x+3,y+3),'%d  %.0fm x %.1f %s'%(r['n']-20000,L,H,'' if c['H'] else '?'),fill=(255,255,0))
        sh.save(WK+'tri%d.jpg'%pg,quality=88)
