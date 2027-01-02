"""Retouches des atlas : lampadaires, arbres, raccords, morceaux déformés.
   python3 -I tools/pano/retouche.py   (repart des atlas d'origine du commit REF, réécrit assets/pano*.jpg,
   et reporte une fois pour toutes les éléments de relief déplacés dans assets/pano_relief.js).
   build.py appelle aussi appliquer() sur les atlas qu'il compose.
   Une façade est désignée par (page, gauche, haut) ; coordonnées en pixels depuis son coin haut gauche.
   c : copie (x0,y0,x1,y1) depuis (sx,sy) ; 'R' reporte aussi le relief ; 'M' en miroir
   i : bouche un rectangle étroit par interpolation horizontale (mâts, fils)
   v : le bas est remplacé par le reflet vertical de ce qui est au-dessus
   s : raccord de luminosité à la colonne x, estompé vers la gauche sur w pixels"""
import os,io,re,json,subprocess,numpy as np
from PIL import Image
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')
REF='05890a6'
OPS={
 # longue façade jaune : l'extrémité gauche déformée est refaite avec les travées saines
 (2,2,1306):[('c',0,0,415,254,430,0,'R'),('c',0,254,161,401,560,254,'R'),('c',155,254,316,401,560,254,'R'),('c',310,254,415,401,715,254,'R'),
             ('c',1045,0,1155,110,897,0,'R')],
 # façade rose-jaune : morceau collé de travers au rez-de-chaussée, bâtiment vitré à l'extrémité
 (1,2,1554):[('c',0,0,197,364,232,0,'R'),('c',0,364,87,469,620,364,''),('c',81,364,203,469,694,364,'R'),('c',197,364,319,469,694,364,'R'),
             ('c',313,364,435,469,694,364,'R'),('c',429,364,470,469,628,364,'')],
 # arbres et lampadaire devant la façade rose à arcades
 (1,2,2):[('c',312,140,430,415,196,140,''),('c',541,240,660,435,425,240,''),('c',660,240,776,435,425,240,''),('c',655,435,766,537,545,435,''),('i',648,250,668,372),('i',366,432,386,537)],
 # façade grise : lampadaire et parasols de la place
 (1,703,1057):[('c',40,212,140,264,152,212,''),('c',43,264,89,338,174,138,''),('c',94,264,140,338,174,138,''),('i',76,334,98,372),
              ('c',0,368,40,469,560,368,''),('c',40,368,268,469,430,368,'')],
 # château : candélabre devant le mur
 (2,1123,2):[('c',50,146,103,212,152,146,''),('c',97,146,150,212,152,146,''),('c',86,205,116,372,120,205,'')],
 # brasserie orange : lampadaire et son ombre
 (2,1382,2):[('c',100,128,145,186,57,128,''),('c',110,80,150,132,57,80,''),('i',148,156,162,368),('i',40,228,114,276)],
 # balcons de la rue : lanterne collée
 (0,432,1380):[('c',453,30,530,160,548,30,'M')],
 # immeuble clair : feuillage devant le haut ; bande grise en bas
 (1,462,543):[('c',715,0,1062,106,715,119,''),('i',730,104,945,128),('v',458)],
 # petite façade rose : jardinière déformée
 (1,1651,543):[('c',76,78,152,162,76,201,''),('c',10,66,76,112,10,156,''),('c',10,112,76,156,10,156,'')],
 # grande façade crème : raccord entre deux vues et reflet du soleil
 (2,1228,887):[('s',-2,110),('c',402,165,469,250,300,165,'')],
}
# façades retirées (trop déformées ou floues pour être montrées) : le mur reprend l'habillage ordinaire
EXCLUS=[(1,2,1057),(0,1644,771)]
def garder(table,tailles):
    """pans de assets/pano.js qui ne sont pas sur une façade retirée"""
    def retire(t):
        for p,x,y in EXCLUS:
            w=tailles[p,x,y][0]
            if t[2]==p and abs(t[4]-y)<1 and t[3]>=x-1 and t[5]<=x+w+1:return True
        return False
    return [t for t in table if not retire(t)]
def _masque(h,w,x0,y0,x1,y1,W,H,k=4):
    m=np.ones((h,w),np.float32);r=np.linspace(0,1,k+1)[1:]
    if x0>0:m[:,:k]*=r
    if x1<W:m[:,-k:]*=r[::-1]
    if y0>0:m[:k]*=r[:,None]
    if y1<H:m[-k:]*=r[::-1][:,None]
    return m[...,None]
def appliquer(atl,tailles):
    """atl : liste d'images PIL ; tailles : {(page,x,y):(w,h)}"""
    for (p,X,Y),ops in OPS.items():
        if (p,X,Y) not in tailles:continue
        W,H=tailles[p,X,Y];a=np.asarray(atl[p],np.float32).copy();o=a[Y:Y+H,X:X+W].copy();f=a[Y:Y+H,X:X+W]
        for op in ops:
            if op[0]=='c':
                _,x0,y0,x1,y1,sx,sy,fl=op;x1,y1=min(x1,W),min(y1,H);w,h=x1-x0,y1-y0
                b=o[sy:sy+h,sx:sx+w];w,h=b.shape[1],b.shape[0];x1,y1=x0+w,y0+h
                if 'M' in fl:b=b[:,::-1]
                m=_masque(h,w,x0,y0,x1,y1,W,H);f[y0:y1,x0:x1]=f[y0:y1,x0:x1]*(1-m)+b*m
            elif op[0]=='i':
                _,x0,y0,x1,y1=op;y1=min(y1,H);g=f[y0:y1,x0-4:x0].mean(1);d=f[y0:y1,x1:x1+4].mean(1)
                t=((np.arange(x1-x0)+.5)/(x1-x0))[None,:,None];n=np.random.default_rng(x0+y0).normal(0,3.5,(y1-y0,x1-x0,1))
                f[y0:y1,x0:x1]=g[:,None]*(1-t)+d[:,None]*t+n
            elif op[0]=='v':
                y=op[1];h=H-y;f[y:H]=f[y-h:y][::-1]*.82
            elif op[0]=='s':
                _,x,w=op
                if x<0:x=_raccord(f,w)
                if x is None:continue
                e=f[:,x+2:x+8].mean(1)-f[:,x-8:x-2].mean(1);e[np.abs(e).sum(1)>90]=0
                k=np.ones(21)/21;e=np.stack([np.convolve(np.pad(e[:,c],10,mode='edge'),k,'valid') for c in range(3)],1)
                f[:,x-w:x]+=e[:,None]*np.linspace(0,1,w)[None,:,None]**1.5
        atl[p]=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def _raccord(f,w):
    """colonne de la plus forte marche verticale (sur une bande de mur nu) dans la moitié gauche"""
    g=f.mean(2);d=np.abs(np.median(g[:,8:]-g[:,:-8],axis=0));lim=int(g.shape[1]*.6)
    i=int(np.argmax(d[w:lim]))+w;return i+4 if d[i]>4 else None
# façades dont les balcons sont arrondis (6e valeur de l'élément « b » à 1)
RONDS=[(0,811,771),(0,2,2)]
def _relief(R):
    def dans(e,x0,y0,x1,y1):
        cx=(e[1]+max(e[1],e[3]))/2;cy=(e[2]+e[4])/2;return x0<=cx<x1 and y0<=cy<y1
    for f in R:
        ops=OPS.get((f[0],f[1],f[2]),[]);orig=[list(e) for e in f[5]];L=[list(e) for e in f[5]]
        for op in ops:
            if op[0]!='c' or 'R' not in op[7]:continue
            _,x0,y0,x1,y1,sx,sy,fl=op;dx,dy=x0-sx,y0-sy
            L=[e for e in L if not dans(e,x0,y0,x1,y1)]
            for e in orig:
                if dans(e,sx,sy,sx+x1-x0,sy+y1-y0):L.append([e[0],max(x0,e[1]+dx),e[2]+dy,min(x1,e[3]+dx),e[4]+dy]+e[5:])
        if (f[0],f[1],f[2]) in RONDS:L=[e[:5]+[1] if e[0]=='b' and e[3]-e[1]<190 else e[:5] for e in L]
        f[5]=L
if __name__=='__main__':
    src=lambda n:subprocess.check_output(['git','-C',J,'show',REF+':assets/'+n])
    t=src('pano_relief.js').decode();m=re.search(r'G\.PANO_RELIEF=(\[.*\]);',t,re.S);R=json.loads(m.group(1))
    atl=[Image.open(io.BytesIO(src('pano%d.jpg'%i))).convert('RGB') for i in range(3)]
    appliquer(atl,{(f[0],f[1],f[2]):(f[3]-f[1],f[4]-f[2]) for f in R})
    for i,a in enumerate(atl):a.save(J+'/assets/pano%d.jpg'%i,quality=80,optimize=True,progressive=True)
    _relief(R)
    open(J+'/assets/pano_relief.js','w').write(t[:m.start()]+'G.PANO_RELIEF=[\n'+',\n'.join(json.dumps(f,separators=(',',':')) for f in R)+'\n];'+t[m.end():])
    t=src('pano.js').decode();m=re.search(r'pans:(\[.*\])\};',t,re.S)
    table=garder(json.loads(m.group(1)),{(f[0],f[1],f[2]):(f[3]-f[1],f[4]-f[2]) for f in R})
    t=t[:m.start(1)]+json.dumps(table,separators=(',',':'))+t[m.end(1):]
    open(J+'/assets/pano.js','w').write(t.replace('facades:46,','facades:%d,'%(46-len(EXCLUS))))
    print('ok',len(table),'pans')
