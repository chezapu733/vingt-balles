"""Construction d'une voiture à partir de sa fiche (voitures_fiches.py) : coque, vitrages, optiques,
accessoires, habitacle et roues. Voir voiture_outils.py pour le principe."""
import math
import numpy as np
from voiture_outils import *

# ============================================================ courbes de caractère
def contour_boucle(B,NF,NS,NR):
    """points (x,y,z) d'une ligne de caractère, du milieu de la face avant au milieu de la face arrière (côté x>0)"""
    X=curve(B['x']); Y=curve(B['y'])
    zf,cf,nf=B['zf'],B.get('cf',.45),B.get('nf',2.6); zr,cr,nr=B['zr'],B.get('cr',.35),B.get('nr',2.6)
    def quart(w,z0,c,n,sens,N):
        # de (0, bout) à (w, z0) le long d'une super-ellipse, points régulièrement espacés
        dense=[]
        for i in range(241):
            t=PI/2*(1-i/240)
            dense.append((w*abs(math.cos(t))**(2/n),z0+sens*c*abs(math.sin(t))**(2/n)))
        s=[0]
        for a,b in zip(dense,dense[1:]): s.append(s[-1]+math.dist(a,b))
        out=[]; k=0
        for i in range(N+1):
            d=s[-1]*i/N
            while k<len(s)-2 and s[k+1]<d: k+=1
            u=(d-s[k])/((s[k+1]-s[k]) or 1)
            out.append((lerp(dense[k][0],dense[k+1][0],u),lerp(dense[k][1],dense[k+1][1],u)))
        return out
    a=zf-cf; b=zr+cr
    av=quart(X(a),a,cf,nf,1,NF)
    ar=quart(X(b),b,cr,nr,-1,NR)[::-1]
    cote=[(X(lerp(a,b,i/NS)),lerp(a,b,i/NS)) for i in range(1,NS)]
    pts=av+cote+ar
    dyf=curve(B['dyf']) if 'dyf' in B else None
    dyr=curve(B['dyr']) if 'dyr' in B else None
    out=[]
    for i,(x,z) in enumerate(pts):
        y=Y(z)
        if dyf and i<=NF: y+=dyf(x)*smooth(a,zf,z)
        if dyr and i>=NF+NS: y+=dyr(x)*smooth(-b,-zr,-z)
        out.append((x,y,z))
    out[0]=(0.,out[0][1],out[0][2]); out[-1]=(0.,out[-1][1],out[-1][2])
    return np.array(out)

def nappe(P,durs,pas,mat,dehors):
    """surface qui passe par les lignes P[i] (boucles), arêtes franches aux boucles marquées dans durs"""
    n=len(P); rangs=[]
    def unit(v):
        l=np.linalg.norm(v,axis=1)[:,None]; l[l==0]=1; return v/l
    for i in range(n-1):
        seg=P[i+1]-P[i]; long=np.linalg.norm(seg,axis=1)[:,None]
        def tang(k,autre):
            if durs[k] or k==0 or k==n-1: return seg
            t=unit(unit(P[k]-P[k-1])+unit(P[k+1]-P[k]))
            return t*long
        m0=tang(i,0); m1=tang(i+1,1)
        k=max(1,int(round(float(long.max())/pas)))
        rows=[]
        for j in range(k+1):
            t=j/k; t2=t*t; t3=t2*t
            rows.append((2*t3-3*t2+1)*P[i]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*P[i+1]+(t3-t2)*m1)
        rangs.append(rows)
    # pièces lisses : on coupe aux arêtes franches
    T=[]; piece=[]
    for i,rows in enumerate(rangs):
        piece+=rows if not piece else rows[1:]
        if i==len(rangs)-1 or durs[i+1]:
            G=np.array(piece)
            T+=grille(G,mat,dehors,miroir_u=(True,True))
            piece=[]
    return T

# ============================================================ dessus (capot, coffre, toit)
class Dessus:
    """surface tendue entre la boucle haute et l'axe de la voiture ; lignes : [(s, courbe z->y)], s=1 sur l'axe"""
    def __init__(self,boucle,lignes,W):
        self.B=boucle; self.X=curve(boucle['x']); self.Y=curve(boucle['y'])
        self.L=[(s,curve(c)) for s,c in sorted(lignes,key=lambda l:l[0])]; self.W=W
    def d(self,s,z):
        yb=self.Y(z)
        pts=[(0.,0.)]+[(l,c(z)-yb) for l,c in self.L]
        a=pts[-2]; pts+=[(2-a[0],a[1])]
        return curve(pts)(s)
    def fondu(self,xb): return smooth(0,.3*self.W,xb)
    def nappe(self,pts,ns,mat,dehors):
        rows=[]
        for j in range(ns+1):
            s=j/ns
            rows.append([(x*(1-s),y+self.d(s,z)*self.fondu(x),z) for x,y,z in pts])
        return grille(np.array(rows),mat,dehors,miroir_u=(True,True),miroir_v=(False,True))
    def xbord(self,z):
        B=self.B; zf,cf,nf=B['zf'],B.get('cf',.45),B.get('nf',2.6); zr,cr,nr=B['zr'],B.get('cr',.35),B.get('nr',2.6)
        if z>zf-cf:
            t=clamp((z-(zf-cf))/cf); return self.X(zf-cf)*max(0,1-t**nf)**(1/nf)
        if z<zr+cr:
            t=clamp(((zr+cr)-z)/cr); return self.X(zr+cr)*max(0,1-t**nr)**(1/nr)
        return self.X(z)
    def y(self,x,z):
        xb=max(self.xbord(z),1e-3); s=clamp(1-abs(x)/xb)
        return self.Y(z)+self.d(s,z)*self.fondu(xb)

# ============================================================ coque
def coque(S,lod):
    L=S['l']/2; W=S['w']/2
    NF,NS,NR=(15,int(S['l']/.066),11) if not lod else (5,int(S['l']/.34),4)
    pas=.065 if not lod else .4
    def dehors(p): return np.array([p[0],p[1]-.65,p[2]-clamp(p[2],-L+.9,L-.9)])
    P=[contour_boucle(B,NF,NS,NR) for B in S['boucles']]
    durs=[B.get('dur',0) for B in S['boucles']]
    flanc=nappe(P,durs,pas,'paint',dehors)
    # couleur par bande : tout ce qui est sous la courbe de bas de caisse
    if S.get('bas'):
        Yb=curve(S['bas'][0]); mb=S['bas'][1]
        flanc=[t[:3]+((mb if (t[0][1]+t[1][1]+t[2][1])/3<Yb((t[0][2]+t[1][2]+t[2][2])/3) else t[3]),) for t in flanc]
    haut=S['boucles'][-1]
    D=Dessus(haut,S['dessus'],W)
    dessus=D.nappe(P[-1],9 if not lod else 2,'paint',dehors)
    # habitacle vitré
    G=S['serre']
    base=dict(G[0]); base['y']=.0
    p0=contour_boucle(base,NF,NS,NR)
    for i in range(len(p0)): p0[i,1]=D.y(p0[i,0],p0[i,2])-.006
    PG=[p0]+[contour_boucle(B,NF,NS,NR) for B in G[1:]]
    zc=(G[0]['zf']+G[0]['zr'])/2
    def dehorsG(p): return np.array([p[0],p[1]-.9,p[2]-clamp(p[2],zc-.5,zc+.5)])
    serre=nappe(PG,[b.get('dur',0) for b in G],pas,'paint',dehorsG)
    toit=Dessus(G[-1],S['toit'],W).nappe(PG[-1],6 if not lod else 2,S.get('mtoit','paint'),lambda p:np.array([0,1,0]))
    # le capot s'arrête au pied des vitres
    # contour de la base (vue de dessus) légèrement rentré
    q=[(float(x),float(z)) for x,y,z in p0]
    q=[(-.03,q[0][1]-.012)]+[(x*.985 if x>0 else -.03,z-.012 if z>zc else z+.012) for x,z in q]+[(-.03,q[-1][1]+.012)]
    q2=[q[0]]
    for a in q[1:]:
        if math.dist(a,q2[-1])>.02: q2.append(a)
    dessus,_=decoupe(dessus,q2,'dessus',seuil=.1)
    # dessous de caisse
    p=P[0]; zz=p[:,2]
    rows=[[(x*(1-s),y+.02*min(1,s*8),z) for x,y,z in p] for s in(0,.07,.4,1)]
    fond=grille(np.array(rows),'black',lambda q_:np.array([0,-1,0]),miroir_u=(True,True),miroir_v=(False,True))
    return flanc,dessus,serre,toit,fond,D,P,PG

# ============================================================ passages de roue
def arc(az,r,ra,e,n=28,a0=-.04,a1=PI+.04):
    out=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n; c,s=math.cos(a),math.sin(a)
        out.append((az+ra*math.copysign(abs(c)**(2/e),c),r+ra*math.copysign(abs(s)**(2/e),s)))
    return out

def passages(S,lod,flanc,autres,fond):
    r=S['r']; ra=S.get('ra',r*1.17); e=S.get('arche_e',2.0); ww=S['ww']; W=S['w']/2
    xin=S.get('xin',W-ww-.1)
    surf=Surface(flanc)
    extra=[]
    for az in S['axles']:
        a=arc(az,r,ra,e,28 if not lod else 8)
        poly=[(a[0][0],-.3)]+a+[(a[-1][0],-.3)]
        filtre=lambda p,n,m,xin=xin: p[0]>xin
        flanc,_=decoupe(flanc,poly,'cote',seuil=-2,filtre=filtre)
        fond,_=decoupe(fond,[(xin,az-ra),(2,az-ra),(2,az+ra),(xin,az+ra)],'dessous',seuil=-2)
        ybas=S.get('y_seuil',.19)
        pts=projette(surf,[(a[0][0],ybas)]+a+[(a[-1][0],ybas)],'cote',.05 if not lod else .2,ferme=False)
        if len(pts)<3: continue
        # puits de roue (intérieur sombre)
        n=len(pts)
        A=[(xin,p[1],p[2]) for p in pts]; B=[(p[0]-.012,p[1],p[2]) for p in pts]
        well=[]
        for i in range(n-1):
            for tri in((A[i],B[i],B[i+1]),(A[i],B[i+1],A[i+1])):
                if sum(x*x for x in face_n(*tri))>1e-14:
                    fx,fy,fz=face_n(*tri); c=[sum(v[k] for v in tri)/3 for k in range(3)]
                    if fy*(r-c[1])+fz*(az-c[2])<0: tri=(tri[0],tri[2],tri[1])
                    nn=norm3(*face_n(*tri)); well.append(tuple(tuple(v)+nn for v in tri)+('black',))
        mur=[(xin,p[1],p[2]) for p in pts]
        well+=plaque(mur,'black',(1,0,0))
        extra+=well
        # rebord de l'aile
        inner=[(p[0]-.04,r+(p[1]-r)*.975,az+(p[2]-az)*.975) for p in pts]
        extra+=bande(pts,inner,S.get('rebord','paint'),(1,0,0))
        if not lod and not S.get('flare'):
            extra+=tube([(p[0]-.002,p[1],p[2]) for p in pts],.007,S.get('rebord','paint'),5)
        if S.get('flare'):
            fx,fr,mf=S['flare']
            def gros(k,dx):
                out=[]
                for p in pts:
                    z=az+(p[2]-az)*(1+fr*k/ra); y=r+(p[1]-r)*(1+fr*k/ra)
                    y=max(y,.1)
                    h=surf.vise((z,y),'cote')
                    out.append(((h[0] if h else p[0])+dx,y,z))
                return out
            i0=gros(0,-.005); i1=gros(0,fx); o1=gros(.75,fx); o2=gros(1.,fx*.45); o3=gros(1.05,-.004)
            centre=(1,.3,0)
            for a_,b_ in((i0,i1),(i1,o1),(o1,o2),(o2,o3)):
                band=bande(a_,b_,mf,None,30)
                out=[]
                for t in band:
                    f=face_n(*t[:3]); cz=sum(v[2] for v in t[:3])/3; cy=sum(v[1] for v in t[:3])/3
                    if a_ is i0: d_=(0,r-cy,az-cz)
                    else: d_=(1,(cy-r)*.8,(cz-az)*.8)
                    if f[0]*d_[0]+f[1]*d_[1]+f[2]*d_[2]<0:
                        t=(t[0],t[2],t[1],t[3]); t=tuple((v[0],v[1],v[2],-v[3],-v[4],-v[5]) for v in t[:3])+(t[3],)
                    out.append(t)
                extra+=out
    return flanc,fond,extra

# ============================================================ vitrages et détails découpés
def symetrise(poly):
    """demi-contour (x>=0) : les points au milieu sont tirés un peu au-delà de l'axe"""
    return [((-.012 if x<=.001 else x),y) for x,y in poly]

def vitres(S,lod,serre):
    extra=[]
    surf=Surface(serre)
    glaces=[]
    for F in S['vitres']:
        vue=F['vue']; poly=F['pts']
        if F.get('doux',0): poly=lisse2d(poly,F['doux'] if not lod else 2,True,F.get('coins',()))
        cut=symetrise(poly) if vue!='cote' else poly
        serre,dans=decoupe(serre,cut,vue,seuil=F.get('seuil',.35 if vue=='cote' else .12))
        mat=F.get('mat','glass')
        if mat=='glass':
            glaces+=gonfle(dans,-.006,'glass') if not lod else gonfle(dans,0,'vitre')
        else:
            serre+=matiere(dans,mat)
        if F.get('cadre') and not lod:
            r,mc=F['cadre']
            pts=densifie(poly,.04,True)
            seg=[]
            segs=[[]]
            for q in pts+[pts[0]]:
                h=surf.vise(q,vue) if (vue=='cote' or q[0]>.004) else None
                if h: segs[-1].append((h[0]-h[3]*r*.25,h[1]-h[4]*r*.25,h[2]-h[5]*r*.25))
                elif segs[-1]: segs.append([])
            for s in segs:
                if len(s)>1: extra+=tube(s,r,mc,6)
    return serre,glaces,extra

def details(S,lod,peau,surf):
    """optiques, calandres, prises d'air : découpés dans la peau, en creux si 'creux'"""
    extra=[]
    AXE={'face':(0,0,-1),'arriere':(0,0,1),'cote':(-1,0,0),'dessus':(0,-1,0)}
    for F in S['details']:
        if lod and F.get('fin'): continue
        vue=F.get('vue','face'); poly=F['pts']
        if F.get('doux'): poly=lisse2d(poly,F['doux'] if not lod else 2,True,F.get('coins',()))
        cut=symetrise(poly) if vue in('face','arriere','dessus') else poly
        peau,dans=decoupe(peau,cut,vue,seuil=F.get('seuil',.12))
        if not dans: continue
        mat=F.get('mat'); creux=F.get('creux',0.)
        axe=AXE[vue]; d=(axe[0]*creux,axe[1]*creux,axe[2]*creux)
        peau+=bouge(dans,d,mat) if mat else bouge(dans,d)
        if F.get('verre') and not lod: extra+=gonfle(dans,.004,'lens')
        # parois du creux et jonc autour, le long du contour
        ferme=densifie(poly,.03 if not lod else .15,True)
        segs=[[]]
        for q in ferme+[ferme[0]]:
            h=None if (vue in('face','arriere','dessus') and q[0]<.004) else surf.vise(q,vue)
            if h: segs[-1].append(h)
            elif segs[-1]: segs.append([])
        for s in segs:
            if len(s)<2: continue
            if creux>.006:
                B=[(p[0]+d[0],p[1]+d[1],p[2]+d[2]) for p in s]
                w=bande(s,B,F.get('paroi','black'))
                # les parois regardent vers l'intérieur du creux
                cx=sum(p[0] for p in s)/len(s); cy=sum(p[1] for p in s)/len(s); cz=sum(p[2] for p in s)/len(s)
                out=[]
                for t in w:
                    f=face_n(*t[:3]); m_=[sum(v[k] for v in t[:3])/3 for k in range(3)]
                    if f[0]*(cx-m_[0])+f[1]*(cy-m_[1])+f[2]*(cz-m_[2])<0:
                        t=(t[0],t[2],t[1],t[3])
                    t=tuple((v[0],v[1],v[2])+norm3(*face_n(*t[:3])) for v in t[:3])+(t[3],)
                    out.append(t)
                extra+=out
            if F.get('jonc') and not lod:
                r,mj=F['jonc']
                extra+=tube([(p[0]+p[3]*r*.2,p[1]+p[4]*r*.2,p[2]+p[5]*r*.2) for p in s],r,mj,6)
        def au(q,prof,ax=axe,v=vue):
            h=surf.vise(q,v)
            return None if not h else (h[0]+ax[0]*prof,h[1]+ax[1]*prof,h[2]+ax[2]*prof)
        # lames de calandre, feux diurnes, lentilles
        if not lod:
            for ligne,r,m,prof in F.get('traits',[]):
                pts=[au(q,prof) for q in densifie(ligne,.025,False)]
                pts=[p for p in pts if p]
                if len(pts)>1: extra+=tube(pts,r,m,6)
            for a,b,rl,prof in F.get('lentilles',[]):
                p=au((a,b),prof)
                if not p: continue
                n=(-axe[0],-axe[1],-axe[2])
                anneau=[]
                u=np.cross(n,(0,1,0)); u=u/(np.linalg.norm(u) or 1); v_=np.cross(n,u)
                for i in range(17):
                    t=i*TAU/16; anneau.append(tuple(np.array(p)+u*math.cos(t)*rl*1.15+v_*math.sin(t)*rl*1.15))
                extra+=tube(anneau,rl*.22,'chrome',5,bouts=False)
                extra+=sphere(p,rl,'verre_optique',12,8,(1,1,.55) if axe[2] else (.55,1,1))
        else:
            for ligne,r,m,prof in F.get('traits',[]):
                if m in('lightF','lightR','neon'):
                    pts=[au(q,-.012) for q in densifie(ligne,.2,False)]
                    pts=[p for p in pts if p]
                    if len(pts)>1: extra+=tube(pts,r*1.4,m,3)
    return peau,extra

def joints(S,surf):
    """joints d'ouvrants (portes, capot, coffre) : rainures sombres posées sur la tôle"""
    extra=[]
    for vue,ligne in S.get('joints',[]):
        segs=[[]]
        for q in densifie(ligne,.04,False):
            h=surf.vise(q,vue)
            if h: segs[-1].append((h[0]-h[3]*.0012,h[1]-h[4]*.0012,h[2]-h[5]*.0012))
            elif segs[-1]: segs.append([])
        for s in segs:
            if len(s)>1: extra+=tube(s,.0036,'gap',4,bouts=False)
    return extra

# ============================================================ accessoires
def retroviseur(S,lod,surf):
    """coque profilée, glace et pied, côté x>0"""
    M=S['retro']; z,y,x=M['z'],M['y'],M['x']; w,h,d=M.get('taille',(.22,.13,.11)); mat=M.get('mat','paint')
    pts=[]
    n=14 if not lod else 7
    rings=[]
    for k,(t,ey,ez,dz,dy) in enumerate([(0,.45,.45,.02,-.012),(.08,.72,.75,.012,-.006),(.3,.95,1,0,0),(.65,1,.98,-.006,.002),(.88,.86,.82,-.016,.004),(1,.5,.5,-.024,.004)]):
        cx=x-w/2+t*w
        rings.append(ellipse((cx,y+dy,z+dz),(0,0,1),(0,1,0),d/2*ez,h/2*ey,n,3.0))
    T=loft(rings,mat,50)
    face=ellipse((x+.005,y+.002,z-d*.46),(1,0,0),(0,1,0),w*.40,h*.38,n,3.5)
    T+=plaque([tuple(p-np.array([0,0,.012])) for p in face],'miroir',(0,0,-1))
    T+=tube([tuple(p-np.array([0,0,.012])) for p in face]+[tuple(face[0]-np.array([0,0,.012]))],.006,'black',4,bouts=False)
    h_=surf.vise((z+.02,y-h*.45),'cote')
    base=(h_[0]-.02,y-h*.45,z+.02) if h_ else (x-w,y-h*.45,z)
    T+=loft([ellipse(base,(0,0,1),(0,1,0),d*.55,.04,8,3),ellipse((x-w*.42,y-h*.25,z),(0,0,1),(0,1,0),d*.42,.028,8,3)],M.get('pied','black'),50)
    if not lod and M.get('clign',True):
        T+=tube([(x-w*.25,y+.005,z+d*.5),(x+w*.1,y+.012,z+d*.5),(x+w*.38,y+.012,z+d*.3)],.008,'amber',5)
    return T

def poignees(S,surf,lod):
    T=[]
    for z,y in S.get('poignees',[]):
        h=surf.vise((z,y),'cote')
        if not h: continue
        x=h[0]; st=S.get('poignee','barre')
        if st=='affleurante':
            T+=boite((x+.002,y,z),(.012,.026,.17),'chrome',.005,3)
        else:
            m=S.get('mpoignee','paint')
            T+=boite((x-.002,y,z),(.014,.05,.19),'black',.006,3)
            T+=tube([(x+.002,y,z+.085),(x+.032,y,z+.065),(x+.034,y,z-.065),(x+.004,y,z-.085)],.014,m,7)
    return T

def echappement(c,r,mat='chrome',ovale=1.0,lg=.14):
    x,y,z=c
    rings=[]
    for rr,dz in((r*.9,lg),(r,lg*.1),(r*1.06,.012),(r*1.0,-.004),(r*.86,-.006),(r*.8,.02),(r*.78,lg*.8)):
        rings.append([(x+rr*ovale*math.cos(i*TAU/16),y+rr*math.sin(i*TAU/16),z+dz) for i in range(16)])
    T=loft(rings,mat,50,(False,False))
    T+=plaque([(x+r*.8*ovale*math.cos(i*TAU/16),y+r*.8*math.sin(i*TAU/16),z+lg*.6) for i in range(16)],'gap',(0,0,-1))
    return T

def essuie_glaces(surfV,S):
    T=[]
    for (x0,y0),(x1,y1),cote in S.get('essuies',[]):
        pts=[]
        for i in range(9):
            t=i/8; h=surfV.vise((lerp(x0,x1,t),lerp(y0,y1,t)),'face')
            if h: pts.append((h[0]+h[3]*.012,h[1]+h[4]*.012,h[2]+h[5]*.012))
        if len(pts)>2:
            W_=tube(pts,.007,'black',4)+tube([pts[0],(pts[3][0],pts[3][1]+.028,pts[3][2]+.012),pts[5]],.006,'black',4)
            T+=W_ if cote>0 else miroir(W_)
    return T

# ============================================================ habitacle
def siege(x,y,z,haut,mat='seat',acc='interior'):
    """siège baquet : assise, dossier galbé avec joues, appui-tête"""
    T=[]
    # assise
    T+=loft([ellipse((x,y+dy,z+dz),(1,0,0),(0,0,1),a,b,18,3.4) for a,b,dy,dz in((.2,.21,-.05,0),(.25,.25,0,0),(.245,.245,.05,.005),(.2,.2,.075,.01))],mat,50)
    for s in(-1,1):
        T+=tube([(x+s*.215,y+.055,z+.2),(x+s*.225,y+.07,z),(x+s*.22,y+.08,z-.18)],.045,acc,7)
    # dossier incliné
    ang=.23
    def p(h,dz=0): return (x,y+.08+h*math.cos(ang),z-.22-h*math.sin(ang)+dz)
    T+=loft([ellipse(p(h),(1,0,0),(0,math.sin(ang),math.cos(ang)),a,b,18,3.2) for h,a,b in((0,.23,.07),(haut*.25,.235,.075),(haut*.6,.25,.07),(haut*.85,.235,.06),(haut,.15,.04))],mat,50)
    for s in(-1,1):
        T+=tube([(x+s*.2,)+p(haut*.08,.05)[1:],(x+s*.235,)+p(haut*.45,.06)[1:],(x+s*.22,)+p(haut*.8,.04)[1:]],[.04,.045,.028],acc,7)
        T+=tube([(x+s*.055,)+p(haut*.95)[1:],(x+s*.055,)+p(haut+.09)[1:]],.009,'chrome',5)
    T+=loft([ellipse(p(h),(1,0,0),(0,math.sin(ang),math.cos(ang)),a,b,14,3) for h,a,b in((haut+.05,.08,.03),(haut+.09,.12,.05),(haut+.17,.125,.05),(haut+.21,.08,.03))],mat,50)
    return T

def habitacle(S,lod):
    H=S['hab']; T=[]
    sol=H['sol']; ceint=H['ceinture']; zav=H['z_av']; zar=H['z_ar']; iw=H.get('larg',S['w']/2-.14)
    sx=H.get('sx',.38); sz=H['siege']; haut=H.get('dossier',.56)
    def plan(y,z0,z1,x,m,n=(0,1,0)):
        return plaque([(-x,y,z0),(x,y,z0),(x,y,z1),(-x,y,z1)],m,n)
    T+=plan(sol,zar,zav,iw,'interior')
    T+=plaque([(-iw,sol,zav),(iw,sol,zav),(iw,ceint-.04,zav),(-iw,ceint-.04,zav)],'interior',(0,0,-1))
    T+=plaque([(-iw,sol,zar),(iw,sol,zar),(iw,H.get('tablette',ceint),zar),(-iw,H.get('tablette',ceint),zar)],'interior',(0,0,1))
    if lod: return T
    # planche de bord : profil extrudé en travers, plus haute devant le conducteur
    zp=H['planche']; yp=H.get('y_planche',ceint-.03)
    def prof(x,dy):
        pr=[(zp+.34,yp-.05+dy),(zp+.14,yp+.015+dy),(zp+.02,yp+.005+dy),(zp-.03,yp-.04+dy),(zp-.01,yp-.12+dy),(zp+.09,yp-.17+dy),(zp+.16,yp-.3),(zp+.34,yp-.3)]
        return [(x,y,z) for z,y in pr]
    xs=[-iw,-iw*.82,-iw*.5,0,sx-.2,sx-.16,sx,sx+.16,sx+.2,iw*.9,iw]
    T+=loft([prof(x,.035 if abs(x-sx)<.18 else 0) for x in xs],'interior',42,(True,True),False)
    T+=tube([(x,yp-.07,zp-.032) for x in(-iw,-.3,.3,iw)],.012,'chrome',6)
    # combiné d'instruments et écran central
    for dx in(-.065,.065):
        T+=plaque([(sx+dx+.055*math.cos(i*TAU/16),yp-.005+.042*math.sin(i*TAU/16),zp-.035) for i in range(16)],'gap',(0,0,-1))
        T+=tube([(sx+dx+.055*math.cos(i*TAU/16),yp-.005+.042*math.sin(i*TAU/16),zp-.036) for i in range(17)],.0045,'chrome',4,bouts=False)
        T+=tube([(sx+dx,yp-.005,zp-.04),(sx+dx-.032,yp+.018,zp-.04)],.003,'lightR',4)
    e=H.get('ecran',(.2,.11,0))
    T+=boite((-.02,yp-.03+e[2],zp-.045),(e[0]+.02,e[1]+.02,.03),'gloss',.006,3)
    T+=plaque([(-.02-e[0]/2,yp-.03+e[2]-e[1]/2,zp-.062),(-.02+e[0]/2,yp-.03+e[2]-e[1]/2,zp-.062),(-.02+e[0]/2,yp-.03+e[2]+e[1]/2,zp-.062),(-.02-e[0]/2,yp-.03+e[2]+e[1]/2,zp-.062)],'screen',(0,0,-1))
    for x in(.14,-.05,-.24,-iw+.12):
        T+=boite((x,yp-.125,zp-.012),(.1,.035,.02),'gloss',.006,3)
    # volant
    vz,vy=H['volant']
    incl=H.get('incl',.38); rv=H.get('rv',.18)
    def pv(a,k=1.): return (sx+math.cos(a)*rv*k,vy+math.sin(a)*rv*k*math.cos(incl),vz+math.sin(a)*rv*k*math.sin(incl))
    T+=tube([pv(i*TAU/28) for i in range(29)],.019,'leather',8,True,False)
    for a in(PI,0,-PI/2):
        T+=tube([(sx,vy,vz+.035),pv(a,.93)],[.022,.015],'gloss',6)
    T+=boite((sx,vy,vz+.028),(.11,.08,.045),'leather',.018,4,rotX(incl))
    T+=tube([(sx,vy,vz+.05),(sx,vy-.07,zp+.08)],.032,'black',8)
    # tunnel central, levier
    T+=loft([ellipse((0,sol+h,z),(1,0,0),(0,1,0),a,b,14,5) for z,a,b,h in((sz-.25,.12,.13,.12),(sz+.25,.12,.14,.13),(zp-.02,.11,.17,.17),(zp+.14,.13,.2,.2))],'interior',42)
    T+=tube([(0,sol+.27,sz+.38),(0,sol+.35,sz+.36)],.018,'chrome',8)
    T+=sphere((0,sol+.38,sz+.355),.034,'leather',12,8)
    # sièges
    for s in(-1,1):
        T+=siege(s*sx,sol+.1,sz,haut)
    if H.get('banquette'):
        zb=H['banquette']
        for s in(-1,1): T+=siege(s*sx*.95,sol+.12,zb,haut*.86)
        T+=boite((0,sol+.13,zb),(.22,.14,.46),'seat',.05)
        T+=boite((0,sol+.38,zb-.3),(.22,.44,.14),'seat',.05,rot=rotX(-.23))
    # rétroviseur intérieur
    if H.get('retro_int'):
        y,z=H['retro_int']
        T+=boite((0,y,z),(.2,.07,.035),'gloss',.014,4)
        T+=plaque([(-.09,y-.028,z-.019),(.09,y-.028,z-.019),(.09,y+.028,z-.019),(-.09,y+.028,z-.019)],'miroir',(0,0,-1))
        T+=tube([(0,y+.03,z+.01),(0,y+.09,z+.04)],.01,'black',5)
    return T

# ============================================================ assemblage
def voiture(S,lod=False):
    """renvoie (triangles de la caisse, triangles de livrée police, triangles de livrée taxi)"""
    flanc,dessus,serre,toit,fond,D,P,PG=coque(S,lod)
    # raccords de normales entre les pièces de la coque
    n1,n2,n3,n4=len(flanc),len(dessus),len(serre),len(toit)
    tout=raccorde(flanc+dessus+serre+toit,24)
    flanc,dessus,serre,toit=tout[:n1],tout[n1:n1+n2],tout[n1+n2:n1+n2+n3],tout[n1+n2+n3:]
    flanc,fond,arches=passages(S,lod,flanc,None,fond)
    peau=flanc+dessus
    surf=Surface(peau)
    serre,glaces,cadres=vitres(S,lod,serre+toit)
    surfS=Surface(serre+glaces)
    surfT=Surface(peau+serre)
    peau,det=details(S,lod,peau,surf)
    demi=peau+serre+glaces+fond+arches+cadres+det
    demi+=joints(S,surfT) if not lod else []
    demi+=poignees(S,surfT,lod) if not lod else []
    demi+=retroviseur(S,lod,surfT)
    if not lod:
        # garnitures intérieures : contre-porte et ciel de toit
        H=S['hab']
        f2,_,s2,t2,_,_,_,_=coque(S,True)
        f2,_,_=passages(S,True,f2,None,[])
        serre2,_,_=vitres(S,True,s2+t2)
        cartes=[t for t in f2 if H['z_ar']-.05<(t[0][2]+t[1][2]+t[2][2])/3<H['z_av']+.05 and (t[0][3]+t[1][3]+t[2][3])/3>.45 and (t[0][1]+t[1][1]+t[2][1])/3>H['sol']]
        demi+=envers(cartes,.07,'interior')
        demi+=envers([t for t in serre2 if t[3] in('paint','paint2','black','gloss')],.022,'interior')
    for f in S.get('pieces',[]):
        demi+=f(surfT,lod)
    caisse=demi+miroir(demi)
    caisse+=habitacle(S,lod)
    if not lod: caisse+=essuie_glaces(surfS,S)
    for f in S.get('uniques',[]):
        caisse+=f(surfT,lod)
    # livrées : bandes épousant les flancs
    def bande_cote(poly,mat):
        _,dans=decoupe(peau+serre,poly,'cote',seuil=.4,filtre=lambda p,n,m:m in('paint','paint2'))
        T=gonfle(dans,.006,mat); return T+miroir(T)
    police,taxi=[],[]
    if S.get('livree'):
        y,z0,z1=S['livree']
        if not lod:
            police=bande_cote([(z0,y-.1),(z1,y-.1),(z1,y+.1),(z0,y+.1)],'policeBleu')+bande_cote([(z0+.1,y-.135),(z1-.1,y-.135),(z1-.1,y-.115),(z0+.1,y-.115)],'white')
            n=12; lg=(z1-z0-.5)/n
            for i in range(n):
                for k in(0,1):
                    a=z0+.25+i*lg; yy=y-.07+k*.07
                    taxi+=bande_cote([(a,yy),(a+lg,yy),(a+lg,yy+.07),(a,yy+.07)],'gap' if (i+k)%2 else 'white')
    return caisse,police,taxi

# ============================================================ roues
def roue(r,ww,D,lod):
    """roue centrée sur l'origine, axe x, face visible vers +x. D : dessin de la jante"""
    T=[]; N=36 if not lod else 16; rj=r*D.get('jante',.7); w=ww
    if not lod:
        flanc=[(-w*.40,rj),(-w*.47,rj+(r-rj)*.18),(-w*.50,rj+(r-rj)*.55),(-w*.485,rj+(r-rj)*.82),(-w*.43,r*.975),(-w*.36,r*.995)]
        sculpture=D.get('crampons')
        bande_=[]
        for k,x in enumerate((-.30,-.21,-.19,-.17,-.07,-.05,-.03,.03,.05,.07,.17,.19,.21,.30)):
            creux=k in(2,5,8,11)
            bande_.append((w*x,r*(.968 if creux else 1.0)))
        prof=flanc+bande_+[(-a,b) for a,b in flanc[::-1]]
        T+=revolution(prof,'tire',N,angle=45)
        # nervure du flanc
        T+=revolution([(w*.497,rj+(r-rj)*.30),(w*.512,rj+(r-rj)*.36),(w*.505,rj+(r-rj)*.42)],'tire',N)
        if sculpture:
            for i in range(28):
                a=i*TAU/28
                for x in(-.33,.33):
                    T+=boite((w*x,(r*.99)*math.cos(a),(r*.99)*math.sin(a)),(w*.24,r*.03,r*.09),'tire',0,1,rotX(a))
    else:
        T+=revolution([(-w*.42,rj),(-w*.5,rj+(r-rj)*.6),(-w*.38,r),(w*.38,r),(w*.5,rj+(r-rj)*.6),(w*.42,rj)],'tire',N,angle=50)
    xl=w*.47                                    # plan de la lèvre
    rm=D.get('rim','alu')
    if not lod:
        T+=revolution([(w*.40,rj*1.02),(xl,rj*1.0),(xl+.006,rj*.97),(xl,rj*.935),(w*.40,rj*.92)],rm,N)
        T+=revolution([(w*.40,rj*.92),(w*.05,rj*.88),(-w*.05,rj*.6),(-w*.10,rj*.2)],D.get('tonneau','rimDark'),N)
        T+=revolution([(-w*.40,rj),(-w*.34,rj*.85),(-w*.30,rj*.1)],'black',20)
        # disque et étrier
        rd=rj*D.get('disque',.78)
        T+=revolution([(w*.02,rd*.45),(w*.035,rd*.45),(w*.035,rd),(w*.005,rd)],'disc',32)
        T+=revolution([(w*.035,rd*.45),(w*.12,rd*.4),(w*.13,rd*.08)],'rimDark',20)
        if D.get('etrier'):
            a0,a1=PI*.74,PI*1.08
            rings=[]
            for i in range(7):
                a=lerp(a0,a1,i/6); k=.82 if i in(0,6) else 1.
                c=(w*.04,rd*.86*math.cos(a),rd*.86*math.sin(a)); u=(0,math.cos(a),math.sin(a))
                rings.append(ellipse(c,(1,0,0),u,w*.12*k,rd*.16*k,12,4))
            T+=loft(rings,D['etrier'],45)
    else:
        # lointain : lèvre, fond sombre, branches droites
        T+=revolution([(w*.40,rj),(xl,rj*.98),(w*.40,rj*.9)],rm,N)
        T+=revolution([(w*.30,rj*.9),(w*.30,rj*.03)],'black',N)
        xm=w*D.get('moyeu_x',.33)
        if not D.get('voile'):
            for k in range(5):
                a=k*TAU/5+D.get('a0',0)
                def pt(t,h,x): return (x,rj*(t*math.cos(a)-h*math.sin(a)),rj*(t*math.sin(a)+h*math.cos(a)))
                T+=plaque([pt(.1,-.11,xm),pt(.94,-.17,w*.44),pt(.94,.17,w*.44),pt(.1,.11,xm)],D.get('mrayon',rm),(1,0,0))
            T+=revolution([(xm+.004,rj*.26),(xm+.022,.001)],D.get('mrayon',rm),10)
    # rayons en creux : le voile part du moyeu (en retrait) vers la lèvre
    xm=w*D.get('moyeu_x',.33)
    def xface(t): return lerp(xm,w*.445,t**D.get('galbe',1.6)) if t<.9 else lerp(lerp(xm,w*.445,.9**D.get('galbe',1.6)),w*.455,(t-.9)/.1)
    for brin in(D['rayons'] if not lod else()):
        n=D['n']
        for k in range(n):
            a=k*TAU/n+D.get('a0',0)
            sections=[]
            pts=brin if not lod else [brin[0],brin[-1]]
            # stations intermédiaires pour suivre le galbe
            st=[]
            for (r0,a_,h0),(r1,a1_,h1) in zip(pts,pts[1:]):
                m=3 if not lod else 1
                st+=[(lerp(r0,r1,i/m),lerp(a_,a1_,i/m),lerp(h0,h1,i/m)) for i in range(m)]
            st.append(pts[-1])
            for rf,da,hw in st:
                rad=rf*rj; aa=a+da; x=xface(rf)
                c=np.array((0,rad*math.cos(aa),rad*math.sin(aa))); s=np.array((0,-math.sin(aa),math.cos(aa)))
                ep=D.get('epais',.035)
                if not lod:
                    sections.append([c+s*(-hw)+(x-ep,0,0),c+s*(-hw)+(x-.006,0,0),c+s*(-hw*.72)+(x,0,0),c+s*(hw*.72)+(x,0,0),c+s*hw+(x-.006,0,0),c+s*hw+(x-ep,0,0)])
                else:
                    sections.append([c+s*(-hw*1.15)+(x,0,0),c+s*(hw*1.15)+(x,0,0),c+(x-ep,0,0)])
            T+=loft(sections,D.get('mrayon',rm),32,(True,True))
    if D.get('voile'):                           # jante pleine ou enjoliveur
        T+=revolution([(w*.40,rj*.92),(w*.455,rj*.86),(w*.44,rj*.55),(w*.47,rj*.3),(w*.48,.001)],D['voile'],N)
        if not lod:
            for k in range(D.get('trous',0)):
                a=k*TAU/D['trous']
                T+=sphere((w*.445,rj*.68*math.cos(a),rj*.68*math.sin(a)),rj*.1,'gap',10,4,(.25,1,1))
    # moyeu, cache et écrous
    rh=D.get('rmoyeu',.24)
    if not lod:
        T+=revolution([(xm-w*.06,rj*rh*1.15),(xm,rj*rh),(xm+.012,rj*rh*.8),(xm+.016,.001)],D.get('mrayon',rm),24)
        T+=revolution([(xm+.014,rj*.09),(xm+.024,rj*.08),(xm+.027,.001)],D.get('cache','gloss'),18)
        for i in range(D.get('ecrous',5)):
            a=i*TAU/max(1,D.get('ecrous',5))+.3
            T+=revolution([(0,.016),(.014,.012),(.018,.001)],'chrome',8,(xm+.008,rj*rh*.62*math.cos(a),rj*rh*.62*math.sin(a)))
        T+=tube([(xl-.01,rj*.9,0),(xl+.012,rj*.89,0)],.007,'black',5)      # valve
    return T

# plaques : caractères tracés en petits traits (immatriculation fictive)
_LETTRES={'2':['111','001','111','100','111'],'0':['111','101','101','101','111'],'B':['110','101','110','101','110'],
 'L':['100','100','100','100','111'],'A':['010','101','111','101','101'],'-':['000','000','111','000','000']}
def caracteres(y,z,s,w,h,texte='20-BAL-20'):
    """s : +1 plaque avant, -1 arrière (lecture depuis l'extérieur)"""
    T=[]; n=len(texte); pas=(w-.11)/n; cw=pas*.68/3; ch=h*.66/5
    for i,c in enumerate(texte):
        x0=-(w-.11)/2+i*pas+pas*.16
        for r,ligne in enumerate(_LETTRES[c]):
            k=0
            while k<3:
                if ligne[k]=='1':
                    e=k
                    while e<2 and ligne[e+1]=='1': e+=1
                    xa=x0+k*cw; xb=x0+(e+1)*cw; ya=y+h*.33-(r+1)*ch; yb=ya+ch
                    # depuis l'extérieur, la lecture va vers -x à l'avant et vers +x à l'arrière
                    px=lambda x:x*s
                    T+=plaque([(px(xa),ya,z),(px(xb),ya,z),(px(xb),yb,z),(px(xa),yb,z)],'gap',(0,0,s))
                    k=e+1
                else: k+=1
    return T
