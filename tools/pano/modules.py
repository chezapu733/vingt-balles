"""Habillage des murs sans photo : fenêtres, volets, portes, devantures, enduits et couleurs découpés
dans les façades photographiées -> assets/habit.jpg (atlas 2048) et assets/habit.js (table).
Les découpes sont redressées à nouveau depuis les photos 360° d'origine, à 96 px par mètre.
  PANO_TRAVAIL=... python3 -I tools/pano/modules.py [planche.jpg]
Demande le dossier de travail de la chaîne (pano_img/, pano_work/{carte,poses,walls,cands,meta}.json)."""
import os,sys,json,math,re,numpy as np
from PIL import Image,ImageFilter,ImageEnhance,ImageDraw,ImageFont
D_=os.path.dirname(os.path.abspath(__file__));J=os.path.join(D_,'..','..')
sys.path.insert(0,D_)
from ext import *
from choix import CHOIX
lire=lambda n:open(os.path.join(J,'assets',n),encoding='utf-8').read()
R={r['n']:r for r in json.load(open(WK+'cands.json'))}
PANS=json.loads(re.search(r'pans:(\[.*\])\};',lire('pano.js'),re.S).group(1))
REL=json.loads(re.search(r'G\.PANO_RELIEF=(\[.*\]);',lire('pano_relief.js'),re.S).group(1))
ATL=[Image.open(os.path.join(J,'assets','pano%d.jpg'%i)).convert('RGB') for i in range(3)]
# façade de pano_relief -> numéro de façade de la chaîne
NF={};CENTRE={}
for n in CHOIX:
    if n not in R: continue
    ws=R[n]['f']['s'][0];mx,mz=(ws[0]+ws[2])/2,(ws[1]+ws[3])/2
    for t in PANS:
        if abs(t[0]-mx)<.05 and abs(t[1]-mz)<.05:
            for k,d in enumerate(REL):
                if d[0]==t[2] and abs(d[2]-t[4])<1 and d[1]-2<=t[3]<d[3]: NF[k]=n;CENTRE[k]=(R[n]['mx'],R[n]['mz'],CHOIX[n][0])

# ---------- éléments numérotés (ordre de pano_relief.js) ----------
E=[]
for k,f in enumerate(REL):
    if k not in CENTRE: continue
    ppm=(f[4]-f[2])/CENTRE[k][2]
    for e in f[5]:
        c,a,b,cc,dd=e[:5]
        if c in ('f','h','v','p','s','a'): E.append((k,c,a,b,cc,dd,ppm))

_ton={}
def ton(n):
    """mêmes niveaux que build.py, mesurés sur la façade entière"""
    if n in _ton: return _ton[n]
    r=R[n];f=r['f'];H,k,rg,rd=CHOIX[n];c=r['c'][k]
    a=np.asarray(rectifie(f,c['i'],c['d0']+rg,f['L']+c['d1']+rd,0,H,20,1),np.float32)
    lum=a.mean(2);lo,hi=np.percentile(lum,[1,96]);g=min(1.35,max(.92,212/max(hi,1)));a=(a-min(lo,18)*.5)*g
    med=np.median(a.mean(2));gam=1
    if med<115: gam=max(.68,math.log(118/255)/math.log(max(med,30)/255))
    _ton[n]=(min(lo,18)*.5,g,gam);return _ton[n]
def zone(k,xa,ya,xb,yb,ppm=96):
    """rectangle (pixels d'atlas relatifs à la façade k) redressé depuis la photo d'origine"""
    n=NF[k];r=R[n];f=r['f'];H,ki,rg,rd=CHOIX[n];c=r['c'][ki];s0,s1=c['d0']+rg,f['L']+c['d1']+rd
    d=REL[k];w,h=d[3]-d[1],d[4]-d[2]
    im=rectifie(f,c['i'],s0+xa*(s1-s0)/w,s0+xb*(s1-s0)/w,H-yb*H/h,H-ya*H/h,ppm,2)
    lo,g,gam=ton(n);a=(np.asarray(im,np.float32)-lo)*g
    if gam<1:a=255*(np.clip(a,0,255)/255)**gam
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    return ImageEnhance.Color(im).enhance(1.08).filter(ImageFilter.UnsharpMask(1.0,60,2))
def elem(i,ppm=96):
    k,c,a,b,cc,dd,_=E[i];return zone(k,a,b,cc,dd,ppm)

# ---------- choix faits à l'œil sur des planches contact (numéros d'éléments) ----------
# fenêtres : (élément, famille) — 0 ancien à petits bois, 1 bourgeois haut, 2 moderne, 3 porte-fenêtre à garde-corps
FENETRES=[(165,0),(168,0),(157,0),(160,0),(46,0),(52,0),(312,0),(315,0),(242,0),(767,0),
 (6,1),(7,1),(8,1),(670,1),(604,1),
 (381,2),(377,2),(383,2),(497,2),(501,2),(495,2),(532,2),(533,2),(414,2),
 (12,3),(13,3),(568,3),(571,3),(580,3),(634,3),(640,3),(690,3),(699,3)]
FERMES=[128,180,221,250,279,658,706,772,776,386]   # volets clos et rideaux
BATTANTS=[146,149,74,156,85]                      # un vantail de volet ouvert (reteinté)
PORTES=[175,316,550,565,664,605,105,549]
DEVANTURES=[226,281,297,309,494,598,600,713,95,96]   # écartés : passant ou voiture devant (174, 665, 97)
RECADRE={713:.28,281:.3,309:.4}   # part de la largeur coupée à gauche (passant, cycliste reflété, zone floutée)

# ---------- enduits : rapport à la couleur moyenne, raccordables ----------
def libres(k,zr):
    """masque des pixels de mur nu (hors éléments) dans la zone zr = (x0,y0,x1,y1) relative"""
    f=REL[k];x0,y0,x1,y1=zr;m=np.ones((y1-y0,x1-x0),bool)
    for e in f[5]:
        c,a,b,cc,dd=e[:5]
        if c=='d': a,cc=a-4,a+4;b,dd=e[2],e[4]
        a,b,cc,dd=int(a)-7,int(b)-7,int(cc)+7,int(dd)+9
        m[max(0,b-y0):max(0,dd-y0),max(0,a-x0):max(0,cc-x0)]=False
    return m
def pieces(sources,t,rng,nmax=160):
    out=[]
    for k,(fx0,fy0,fx1,fy1) in sources:
        if k not in NF: continue
        f=REL[k];w,h=f[3]-f[1],f[4]-f[2];zr=(int(fx0*w),int(fy0*h),int(fx1*w),int(fy1*h))
        a=np.asarray(ATL[f[0]].crop((f[1]+zr[0],f[2]+zr[1],f[1]+zr[2],f[2]+zr[3])),np.float32)
        m=libres(k,zr);essais=0;pris=0
        while essais<1500 and pris<nmax//len(sources) and a.shape[0]>t and a.shape[1]>t:
            essais+=1;x=rng.integers(0,a.shape[1]-t);y=rng.integers(0,a.shape[0]-t)
            if not m[y:y+t,x:x+t].all(): continue
            p=a[y:y+t,x:x+t];med=np.median(p,axis=(0,1))
            r=p/np.maximum(med,20);
            if r.std()>.085: continue   # ombre portée, fil, joint : on évite
            out.append(r);pris+=1
    return out
def enduit(sources,taille=256,contraste=1.0,seed=1,t=40):
    rng=np.random.default_rng(seed);P=pieces(sources,t,rng)
    acc=np.zeros((taille,taille,3));poids=np.zeros((taille,taille,1))
    yy,xx=np.mgrid[0:t,0:t];win=(np.sin(math.pi*(xx+.5)/t)*np.sin(math.pi*(yy+.5)/t))[...,None]**2
    pas=t//2
    if P:
        for j in range(0,taille,pas):
            for i in range(0,taille,pas):
                p=P[rng.integers(len(P))]
                if rng.random()<.5:p=p[:,::-1]
                ys=(np.arange(t)+j)%taille;xs=(np.arange(t)+i)%taille
                acc[np.ix_(ys,xs)]+=(p-1)*win;poids[np.ix_(ys,xs)]+=win**2
    r=1+acc/np.sqrt(np.maximum(poids,1e-6))*contraste
    # taches larges et grain fin
    def bruit(n):
        g=rng.random((n,n));u=np.linspace(0,n,taille,endpoint=False);i=u.astype(int);fr=u-i;fr=fr*fr*(3-2*fr)
        a=g[np.ix_(i,i)];b=g[np.ix_(i,(i+1)%n)];c=g[np.ix_((i+1)%n,i)];d=g[np.ix_((i+1)%n,(i+1)%n)]
        return a+(b-a)*fr[None,:]+((c+(d-c)*fr[None,:])-(a+(b-a)*fr[None,:]))*fr[:,None]
    r=r+((bruit(7)-.5)*.07+(bruit(23)-.5)*.045+(rng.random((taille,taille))-.5)*.05)[...,None]*contraste
    return Image.fromarray(np.clip(r*200,0,255).astype(np.uint8))
def pierre(base,rangs,joint,large,seed):
    """appareil de pierre (refends) : blocs, joints creux, dans le grain de l'enduit photo"""
    rng=np.random.default_rng(seed);a=np.asarray(base,np.float32).copy();n=a.shape[0];h=n//rangs
    for j in range(rangs):
        y=j*h;dec=int(rng.integers(0,n));x=0
        while x<n:
            w=int(rng.uniform(.75,1.35)*large);
            if n-x-w<large*.5: w=n-x
            xs=(np.arange(w)+x+dec)%n
            a[y:y+h,xs]*=rng.uniform(.86,1.1)
            a[y:y+h,xs[:joint]]*=.74
            a[y+joint:y+joint+2,xs]*=1.08
            x+=w
        a[y:y+joint]*=.72
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))

# ---------- enseignes peintes : des métiers, pas de vraies marques ----------
NOMS=[('BOULANGERIE','#5a2f22','#f1e4c6'),('PHARMACIE','#e9e6dd','#1d6b43'),('CAFÉ DE LA PLACE','#24382f','#e8d9b0'),('LIBRAIRIE','#1f2d49','#eee6d2'),
 ('FLEURS','#e7dcc8','#4b6a3a'),('COIFFEUR','#262628','#e9e9ee'),('ÉPICERIE FINE','#6b1f27','#f0dfbb'),('OPTIQUE','#dfe2e6','#25364a'),
 ('VINS ET FROMAGES','#3c2a20','#dfc48a'),('PRÊT-À-PORTER','#f0ece3','#2a2a2c'),('PRESSING','#2e5870','#f2f0e8'),('CHOCOLATIER','#4a2c22','#e6c58c')]
def enseigne(nom,fond,encre,i):
    im=Image.new('RGB',(384,56),fond);d=ImageDraw.Draw(im)
    police=os.path.join(J,'fonts','barlow-condensed-latin-800-normal.woff2') if i%2 else '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
    s=38
    while True:
        f=ImageFont.truetype(police,s)
        if d.textlength(nom,font=f)<340 or s<20: break
        s-=2
    d.rectangle([5,5,378,50],outline=encre,width=1)
    d.text((192,29),nom,font=f,fill=encre,anchor='mm')
    a=np.asarray(im,np.float32)+np.random.default_rng(i).normal(0,3,(56,384,1))
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))

def gris(im,cible=190):
    a=np.asarray(im,np.float32);l=a@np.array([.3,.55,.15]);l=l*(cible/max(np.percentile(l,75),40))
    return Image.fromarray(np.clip(l,0,255).astype(np.uint8)).convert('RGB')

# ---------- atlas ----------
PAGE=2048;B=6
def ranger(items):
    """items : [(clé, image)] -> positions ; rangées par hauteur décroissante"""
    pos={};etages=[];y=0
    for cle,im in sorted(items,key=lambda t:(-t[1].height,-t[1].width)):
        w,h=im.width+2*B,im.height+2*B
        for et in etages:
            if et[1]>=h and et[2]+w<=PAGE: pos[cle]=(et[2]+B,et[0]+B);et[2]+=w;break
        else:
            if y+h>PAGE: raise SystemExit('atlas plein à %s (%d)'%(cle,y))
            etages.append([y,h,w]);pos[cle]=(B,y+B);y+=h
    return pos,y
def reduire(im,mh=300,mw=330):
    k=min(1,mh/im.height,mw/im.width)
    return im.resize((max(8,round(im.width*k)),max(8,round(im.height*k))),Image.LANCZOS) if k<1 else im

def main():
    items=[];meta={}
    def ajoute(cle,im,larg,haut,**kw):
        items.append((cle,reduire(im)));meta[cle]=dict(l=round(larg,2),h=round(haut,2),**kw)
    dims=lambda i:((E[i][4]-E[i][2])/E[i][6],(E[i][5]-E[i][3])/E[i][6])
    for j,(i,fam) in enumerate(FENETRES): ajoute('f%d'%j,elem(i),*dims(i),fam=fam)
    for j,i in enumerate(FERMES): ajoute('h%d'%j,gris(elem(i)),*dims(i))
    for j,i in enumerate(BATTANTS): ajoute('v%d'%j,gris(elem(i)),*dims(i))
    for j,i in enumerate(PORTES):
        a=np.asarray(elem(i),np.float32)
        ajoute('p%d'%j,Image.fromarray(np.clip(255*(a/255)**.8,0,255).astype(np.uint8)),*dims(i))
    for j,i in enumerate(DEVANTURES):
        im=elem(i);l,h=dims(i);g=RECADRE.get(i,0)
        if g: im=im.crop((int(im.width*g),0,im.width,im.height));l*=1-g
        # les vitrines à l'ombre : on ouvre les noirs, le verre reste sombre
        a=np.asarray(im,np.float32);im=Image.fromarray(np.clip(255*(a/255)**.68*1.08,0,255).astype(np.uint8))
        ajoute('s%d'%j,im,l,h,arche=1 if i in(95,96,97) else 0)
    # enduits : lisse, vieux, gratté ; puis pierres de taille
    e0=enduit([(17,(0,.06,1,1)),(20,(0,.15,1,.9)),(31,(.35,0,1,.75))],seed=3,contraste=1.0)
    e1=enduit([(5,(0,0,1,.7)),(14,(0,.1,1,.9)),(43,(0,0,1,.8))],seed=8,contraste=1.05)
    e2=enduit([(30,(0,0,1,.8)),(26,(0,.1,1,.8)),(32,(0,.1,1,.75))],seed=5,contraste=1.2,t=24)
    p0=pierre(e0,9,3,88,4);p1=pierre(e1,7,3,118,9)
    for j,im in enumerate((e0,e1,e2,p0,p1)): items.append(('e%d'%j,im));meta['e%d'%j]=dict(l=4,h=4)
    for j,(n,f,c) in enumerate(NOMS): items.append(('n%d'%j,enseigne(n,f,c,j)));meta['n%d'%j]=dict(l=3.6,h=.52)
    pos,haut=ranger(items)
    atl=Image.new('RGB',(PAGE,PAGE),(120,112,100))
    for cle,im in items:
        x,y=pos[cle];a=np.asarray(im)
        # débord : les bords sont répétés (enduits : raccord par répétition)
        bord=np.pad(a,((B,B),(B,B),(0,0)),mode='wrap' if cle[0]=='e' else 'edge')
        atl.paste(Image.fromarray(bord),(x-B,y-B))
    atl.save(os.path.join(J,'assets','habit.jpg'),quality=84,optimize=True,progressive=True)
    tab={}
    for cle,im in items:
        x,y=pos[cle];m=meta[cle];g=cle[0]
        v=[x,y,im.width,im.height,m['l'],m['h']]
        if 'fam' in m: v.append(m['fam'])
        if 'arche' in m: v.append(m['arche'])
        tab.setdefault(g,[]).append((int(cle[1:]),v))
    tab={g:[v for _,v in sorted(l)] for g,l in tab.items()}
    # couleurs relevées façade par façade : [x, z, enduit, volets]
    coul=[]
    for k,(mx,mz,H) in CENTRE.items():
        f=REL[k];w,h=f[3]-f[1],f[4]-f[2];a=np.asarray(ATL[f[0]].crop((f[1],f[2],f[3],f[4])),np.float32)
        m=libres(k,(0,0,w,h));m[:int(h*.16)]=False;m[int(h*.68):]=False
        px=a[m[:a.shape[0],:a.shape[1]]]
        if len(px)<300: continue
        lum=px@np.array([.3,.55,.15]);px=px[(lum>np.percentile(lum,25))&(lum<np.percentile(lum,92))]
        med=np.median(px,0)
        vol=[a[int(e[2]):int(e[4]),int(e[1]):int(e[3])].reshape(-1,3) for e in f[5] if e[0] in 'vh' and e[3]-e[1]>4]
        vc=None
        if vol:
            v=np.concatenate(vol);vc='#%02x%02x%02x'%tuple(int(x) for x in np.median(v,0))
        coul.append([round(mx,1),round(mz,1),'#%02x%02x%02x'%tuple(int(x) for x in med),vc])
    open(os.path.join(J,'assets','habit.js'),'w').write(
      "/* Éléments découpés dans les façades photographiées de Chambéry (Panoramax, instance IGN, Licence Ouverte Etalab 2.0 :\n"
      "   IGN, Grand Chambéry et les contributeurs) pour habiller les murs sans photo. Produit par tools/pano/modules.py.\n"
      "   Par élément : [x, y, largeur, hauteur (pixels de habit.jpg), largeur, hauteur (m), famille] ;\n"
      "   f fenêtres, h volets clos, v battant, p portes, s devantures, e enduits et pierre, n enseignes. */\n"
      "G.HABIT={taille:%d,mods:%s,\n couleurs:%s};\n"%(PAGE,json.dumps(tab,separators=(',',':')),json.dumps(coul,separators=(',',':'))))
    print('atlas rempli jusqu\'à',haut,'px ;',{g:len(v) for g,v in tab.items()},len(coul),'couleurs')
    if len(sys.argv)>1: atl.save(sys.argv[1],quality=90)
if __name__=='__main__': main()
