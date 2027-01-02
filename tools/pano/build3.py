"""Ajoute des façades sur les pages 3 et 4, sans toucher aux pages 0 à 2 ni à leur relief."""
import os,sys,json,math,numpy as np,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ext import *
from PIL import Image,ImageFilter,ImageEnhance,ImageDraw
from multiprocessing import Pool
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','');PAGE=2048
CHOIX={1502:0,1960:0,1121:0,2835:0,1451:0,1588:0,1415:0,2846:0,2834:0,2842:0,2139:0,2813:0,1581:0,1582:0}
# devantures voisines recopiées par-dessus un véhicule : (x0,x1 à couvrir, x source, haut) en fractions de la façade
LISSE={2835:1.55,2834:1.75,2846:1.6,1588:1.35}
COPIE={1502:(0.,.56,.56,.70),1960:(0.,.46,.47,.835)}
R={r['n']-20000:r for r in json.load(open(WK+'cands3.json'))}
H={n:(R[n]['c'][0]['H'] or R[n]['f']['h']) for n in CHOIX}
def taille(n,ppm):return min(PAGE-8,max(24,int(round(R[n]['f']['L']*ppm)))),max(24,int(round(H[n]*ppm)))
def ranger(ppm):
    pages=[];pos={}
    for n in sorted(CHOIX,key=lambda n:-taille(n,ppm)[1]):
        w,h=taille(n,ppm);w+=4;h+=4
        for p,et in enumerate(pages):
            for s in et:
                if s[1]>=h and s[2]+w<=PAGE:pos[n]=(p,s[2]+2,s[0]+2);s[2]+=w;break
            else:
                y=et[-1][0]+et[-1][1]
                if y+h<=PAGE:et.append([y,h,w]);pos[n]=(p,2,y+2)
                else:continue
            break
        else:pages.append([[0,h,w]]);pos[n]=(len(pages)-1,2,2)
    return pages,pos
def image(a):
    n,ppm=a;r=R[n];f=r['f'];c=r['c'][0];w,h=taille(n,ppm)
    im=rectifie(f,c['i'],c['d0'],f['L']+c['d1'],0,H[n],h/H[n],2).resize((w,h),Image.LANCZOS)
    if CHOIX[n]:  # soubassement uni à la place des véhicules
        py=h/H[n];y=h-int(CHOIX[n]*py);col=np.median(np.asarray(im.crop((0,max(0,y-int(1.2*py)),w,y))),axis=(0,1))*.62
        bruit=np.random.default_rng(n).normal(0,4,(h-y,w,1));b=np.clip(col+bruit,0,255);b[:2]*=1.25;im.paste(Image.fromarray(b.astype(np.uint8)),(0,y))
    if n in COPIE:
        x0,x1,sx,t=COPIE[n];y=int(t*h);src=im.crop((int(sx*w),y,w,h));x=int(x0*w)
        while x<int(x1*w):
            bout=src.crop((0,0,min(src.width,int(x1*w)-x),src.height));im.paste(bout,(x,y));x+=bout.width;src=src.transpose(Image.FLIP_LEFT_RIGHT)
    if n in LISSE:
        a=np.array(im,np.float32);y=h-int(LISSE[n]*h/H[n]);col=a[max(0,y-9):y].mean(0)
        k=np.ones(5)/5;col=np.stack([np.convolve(np.pad(col[:,c],2,'edge'),k,'valid') for c in range(3)],1)
        t=np.linspace(.92,.7,h-y)[:,None,None];a[y:]=col[None]*t+np.random.default_rng(n).normal(0,3,(h-y,w,1))
        a[h-max(3,int(.35*h/H[n])):]*=.8;im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    a=np.asarray(im,np.float32);lum=a.mean(2);lo,hi=np.percentile(lum,[1,96]);g=min(1.35,max(.92,212/max(hi,1)));a=(a-min(lo,18)*.5)*g
    med=np.median(a.mean(2))
    if med<115:
        gam=max(.68,math.log(118/255)/math.log(max(med,30)/255));a=255*(np.clip(a,0,255)/255)**gam
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    return n,ImageEnhance.Color(im).enhance(1.08).filter(ImageFilter.UnsharpMask(1.1,45,3))
if __name__=='__main__':
    ppm=48
    while True:
        pages,pos=ranger(ppm)
        if len(pages)<=2:break
        ppm-=1
    with Pool(4) as p:ims=dict(p.map(image,[(n,ppm) for n in CHOIX]))
    atl=[Image.new('RGB',(PAGE,PAGE),(150,140,125)) for _ in pages]
    for n,im in ims.items():
        p,x,y=pos[n]
        for dx,dy in((-2,0),(2,0),(0,-2),(0,2),(0,0)):atl[p].paste(im,(x+dx,y+dy))
    for p,a in enumerate(atl):a.save(OUT+'pano%d.jpg'%(p+3),quality=80,optimize=True,progressive=True)
    src=open(OUT+'pano.js').read()
    m=re.search(r'G\.PANO=\{taille:2048,pages:(\d+),photos:(\d+),facades:(\d+),pans:(\[.*\])\};',src,re.S)
    table=[t for t in json.loads(m.group(4)) if t[2]<3];nf=44;photos=set()
    for n in CHOIX:
        f=R[n]['f'];p,x,y=pos[n];w,h=taille(n,ppm);s=0;L=f['L'];photos.add(R[n]['c'][0]['i'])
        for ws in f['s']:
            l=math.hypot(ws[2]-ws[0],ws[3]-ws[1])
            table.append([round((ws[0]+ws[2])/2,2),round((ws[1]+ws[3])/2,2),p+3,x+round(s/L*w,1),y,x+round((s+l)/L*w,1),y+h,round(H[n],1)]);s+=l
    tete=src[:m.start()]
    open(OUT+'pano.js','w').write(tete+'G.PANO={taille:2048,pages:%d,photos:%d,facades:%d,pans:%s};\n'%(3+len(pages),34+len(photos),nf+len(CHOIX),json.dumps(table,separators=(',',':'))))
    json.dump({str(n):[pos[n][0]+3,pos[n][1],pos[n][2],*taille(n,ppm),R[n]['f']['L'],H[n]] for n in CHOIX},open(WK+'nouv.json','w'))
    # planches pour relever le relief : chaque façade, avec une graduation en pixels
    ks=list(CHOIX)
    for pg in range((len(ks)+4)//5):
        lot=ks[pg*5:pg*5+5];sh=Image.new('RGB',(1500,2300),(30,30,30));g=ImageDraw.Draw(sh);x=y=rowh=0
        for n in lot:
            w,h=ims[n].size;k=min(1,640/h,745/w);tw,th=int(w*k),int(h*k)
            if x+tw>1500:x=0;y+=rowh+22;rowh=0
            sh.paste(ims[n].resize((tw,th)),(x,y+16));g.text((x+2,y+3),'%d  %dx%d'%(n,w,h),fill=(255,255,0))
            for v in range(0,w,100):g.line([(x+v*k,y+16),(x+v*k,y+22)],fill=(255,255,0))
            for v in range(0,h,100):g.line([(x,y+16+v*k),(x+7,y+16+v*k)],fill=(255,255,0))
            x+=tw+10;rowh=max(rowh,th)
        sh.crop((0,0,1500,min(2300,y+rowh+20))).save(WK+'rel%d.jpg'%pg,quality=88)
    print(len(CHOIX),'façades ajoutées,',ppm,'px/m,',len(pages),'pages,',round(sum(R[n]['f']['L'] for n in CHOIX)),'m, total pans',len(table))
