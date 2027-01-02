import sys,json,math,numpy as np
sys.path.insert(0,'/tmp/claude-0/s/007186048996/scratchpad/pano_work')
from ext import *
from choix import CHOIX
from PIL import Image,ImageFilter,ImageEnhance
from multiprocessing import Pool
OUT=W+'wt/pano/assets/'
R={r['n']:r for r in json.load(open(WK+'cands.json'))}
PAGE=2048;PPM_MAX=48
def taille(r,ppm):
    H=CHOIX[r['n']][0];f=r['f']
    return min(PAGE-8,max(24,int(round(f['L']*ppm)))),max(24,int(round(H*ppm)))
def ranger(items,ppm):
    pages=[];pos={}
    for n in sorted(items,key=lambda n:-taille(R[n],ppm)[1]):
        w,h=taille(R[n],ppm);w+=4;h+=4
        for p,et in enumerate(pages):
            for s in et:
                if s[1]>=h and s[2]+w<=PAGE:pos[n]=(p,s[2]+2,s[0]+2);s[2]+=w;break
            else:
                y=et[-1][0]+et[-1][1]
                if y+h<=PAGE:et.append([y,h,w]);pos[n]=(p,2,y+2)
                else:continue
            break
        else:
            pages.append([[0,h,w]]);pos[n]=(len(pages)-1,2,2)
    return pages,pos
def image_facade(args):
    n,ppm=args
    r=R[n];f=r['f'];H,k,rg,rd=CHOIX[n];c=r['c'][k];w,h=taille(r,ppm)
    s0,s1=c['d0']+rg,f['L']+c['d1']+rd
    def rect(c,s0,s1):
        return rectifie(f,c['i'],s0,s1,0,H,h/H,2).resize((w,h),Image.LANCZOS)
    im=rect(c,s0,s1)
    if n==1126:
        # camionnette devant le rez-de-chaussée : on reprend l'autre vue à gauche, et un morceau de mur voisin au milieu
        c2=r['c'][1];im2=rect(c2,c2['d0'],f['L']+c2['d1'])
        px=w/f['L'];y=h-int(3.1*h/H)
        im.paste(im2.crop((0,y,int(5.2*px),h)),(0,y))
        seg=im.crop((int(18.6*px),y,int(25.6*px),h));im.paste(seg,(int(5.2*px),y))
        im.paste(seg.crop((0,0,int(1.4*px),h-y)),(int(12.2*px),y))
    # niveaux : les rues à l'ombre sont éclaircies, sans brûler les façades au soleil
    a=np.asarray(im,np.float32)
    lum=a.mean(2);lo,hi=np.percentile(lum,[1,96])
    g=min(1.35,max(.92,212/max(hi,1)));a=(a-min(lo,18)*.5)*g
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    im=ImageEnhance.Color(im).enhance(1.08).filter(ImageFilter.UnsharpMask(1.1,45,3))
    return n,im
if __name__=='__main__':
    items=[n for n in CHOIX if n in R]
    npages=int(sys.argv[1]) if len(sys.argv)>1 else 3
    ppm=PPM_MAX
    while True:
        pages,pos=ranger(items,ppm)
        if len(pages)<=npages:break
        ppm-=1
    print(len(items),'façades,',ppm,'px/m,',len(pages),'pages')
    with Pool(4) as p:ims=dict(p.map(image_facade,[(n,ppm) for n in items]))
    atl=[Image.new('RGB',(PAGE,PAGE),(150,140,125)) for _ in pages]
    for n,im in ims.items():
        p,x,y=pos[n];w,h=im.size
        for dx,dy in((-2,0),(2,0),(0,-2),(0,2),(0,0)):atl[p].paste(im,(x+dx,y+dy))
    for p,a in enumerate(atl):a.save(OUT+'pano%d.jpg'%p,quality=80,optimize=True,progressive=True)
    # table des pans : extrémités en décimètres, page, rectangle en pixels, hauteur
    table=[]
    for n in items:
        f=R[n]['f'];p,x,y=pos[n];w,h=taille(R[n],ppm);H=CHOIX[n][0];s=0
        L=f['L']
        for ws in f['s']:
            l=math.hypot(ws[2]-ws[0],ws[3]-ws[1])
            table.append([round((ws[0]+ws[2])/2,2),round((ws[1]+ws[3])/2,2),p,x+round(s/L*w,1),y,x+round((s+l)/L*w,1),y+h,H])
            s+=l
    open(OUT+'pano.js','w').write('/* Façades réelles de Chambéry, redressées depuis des photos 360° de rue (Panoramax IGN, Licence Ouverte Etalab 2.0 :\n'
      '   IGN, Grand Chambéry et les contributeurs). Fichier produit par tools/pano/ : ne pas modifier à la main.\n'
      '   Un pan : [milieu x, milieu z, page, gauche, haut, droite, bas (pixels), hauteur du mur en m] */\n'
      "G.PANO={taille:%d,pages:%d,photos:%d,facades:%d,pans:%s};\n"%(PAGE,len(pages),len({R[n]['c'][CHOIX[n][1]]['i'] for n in items}),len(items),json.dumps(table,separators=(',',':'))))
    json.dump({str(n):[R[n]['mx'],R[n]['mz'],R[n]['f']['L'],CHOIX[n][0]] for n in items},open(WK+'final.json','w'))
    print(len(table),'pans')
