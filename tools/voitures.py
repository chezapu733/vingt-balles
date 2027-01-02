"""Modélise les voitures de 20 Balles dans Blender et les exporte vers models.js (et voitures.blend).
Coordonnées du jeu : x = largeur, y = hauteur, z = avant.
Chaque carrosserie est une surface continue (sections lissées le long de la voiture), avec passages de roues,
habitacle vitré et meublé, optiques et joints posés sur la tôle. La Nyx Fauve GT vient de tools/sport.py.
Lancer : python tools/voitures.py   (module bpy)  ou  blender -b -P tools/voitures.py"""
import bpy, bmesh, math, os, json, base64, struct
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
bpy.ops.wm.read_factory_settings(use_empty=True)
SCN=bpy.context.scene
TAU=math.tau; PI=math.pi
# matériaux : le nom indique au jeu comment le peindre
MATS={'paint':(.8,.1,.1),'paintDark':(.4,.05,.05),'paint2':(.02,.02,.025),'black':(.012,.013,.018),'tire':(.008,.008,.01),'chrome':(.62,.65,.74),
 'rimDark':(.05,.06,.1),'glass':(.012,.025,.06),'white':(.85,.86,.9),'lightF':(1,.92,.65),'lightR':(1,.03,.08),'amber':(1,.45,.02),'neon':(.02,.8,1),
 'seat':(.09,.05,.03),'interior':(.03,.03,.035)}
M={}
for n,c in MATS.items():
    m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); M[n]=m

def lerp(a,b,t): return a+(b-a)*t
def clamp(v,a=0,b=1): return max(a,min(b,v))
def smoothstep(a,b,x):
    t=clamp((x-a)/((b-a) or 1e-6)); return t*t*(3-2*t)
def curve(pts,z):
    """courbe lisse (Hermite, pentes limitées) passant par les points (z,y) triés"""
    if z<=pts[0][0]: return pts[0][1]
    if z>=pts[-1][0]: return pts[-1][1]
    for i in range(len(pts)-1):
        (a,ya),(b,yb)=pts[i],pts[i+1]
        if a<=z<=b:
            d=(yb-ya)/(b-a)
            def slope(k):
                if k<=0 or k>=len(pts)-1: return d
                d0=(pts[k][1]-pts[k-1][1])/(pts[k][0]-pts[k-1][0]); d1=(pts[k+1][1]-pts[k][1])/(pts[k+1][0]-pts[k][0])
                return 0 if d0*d1<=0 else 2*d0*d1/(d0+d1)
            m0,m1=slope(i),slope(i+1); h=b-a; t=(z-a)/h; t2,t3=t*t,t*t*t
            return (2*t3-3*t2+1)*ya+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*yb+(t3-t2)*h*m1

# ---------- outils de maillage ----------
PARTS=[]
def interp_(pts,x):
    if x<=pts[0][0]: return pts[0][1]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if a<=x<=c: return lerp(b,d,(x-a)/((c-a) or 1))
    return pts[-1][1]

def add(name,V,F,mats,sharp=38,recalc=False):
    """V : liste de Vector ; F : listes d'indices ; mats : un nom par face (ou un seul)"""
    if isinstance(mats,str): mats=[mats]*len(F)
    names=[]
    for n in mats:
        if n not in names: names.append(n)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F)
    for n in names: me.materials.append(M[n])
    for p,n in zip(me.polygons,mats): p.material_index=names.index(n)
    if recalc:
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o); PARTS.append(o); return o

def grid(name,rows,mf,flip=False,closed=False,sharp=38):
    """rows : liste de lignes de points de même longueur ; mf(ligne,colonne,centre) -> matériau ou None"""
    n=len(rows[0]); V=[p for r in rows for p in r]; F=[]; Mt=[]
    for k in range(len(rows)-1):
        for i in range(n if closed else n-1):
            j=(i+1)%n; f=[k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i]
            c=sum((V[a] for a in f),Vector())/4
            m=mf(k,i,c) if callable(mf) else mf
            if m is None: continue
            F.append(f[::-1] if flip else f); Mt.append(m)
    return add(name,V,F,Mt,sharp)

def rbox(name,c,s,mat,b=.02,rx=0,ry=0,rz=0,seg=2):
    """boîte aux arêtes arrondies"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if b: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(b,min(s)*.45),segments=seg,affect='EDGES',profile=.5)
    bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(rz,4,'Z'),verts=bm.verts)
    bm.verts.index_update(); V=[v.co.copy() for v in bm.verts]; F=[[v.index for v in f.verts] for f in bm.faces]; bm.free()
    return add(name,V,F,mat,50)

def tube(name,pts,r,mat,seg=6,caps=True):
    pts=[Vector(p) for p in pts]; R=[]
    for k,p in enumerate(pts):
        d=(pts[min(k+1,len(pts)-1)]-pts[max(k-1,0)]).normalized()
        u=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized(); v=d.cross(u).normalized()
        rr=r[k] if isinstance(r,(list,tuple)) else r
        R.append([p+u*(rr*math.cos(i*TAU/seg))+v*(rr*math.sin(i*TAU/seg)) for i in range(seg)])
    o=grid(name,R,mat,closed=True,sharp=60,flip=False)
    bm=bmesh.new(); bm.from_mesh(o.data)
    if caps: bmesh.ops.holes_fill(bm,edges=bm.edges,sides=0)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth=True
    return o

def revolve(name,prof,mats,seg=24,c=(0,0,0),sharp=35,flip=False):
    """profil [(x,rayon)] tourné autour de l'axe x ; mats : nom ou liste par bande"""
    rows=[[Vector((c[0]+x,c[1]+r*math.cos(i*TAU/seg),c[2]+r*math.sin(i*TAU/seg))) for i in range(seg)] for x,r in prof]
    return grid(name,rows,(lambda k,i,cc: mats[k]) if isinstance(mats,list) else mats,closed=True,sharp=sharp,flip=flip)

def join(name,parts):
    V=[];F=[];Mt=[];sharp=set()
    names=[]
    bm=bmesh.new()
    for o in parts:
        me=o.data.copy()
        remap=[]
        for m in me.materials:
            if m.name not in names: names.append(m.name)
            remap.append(names.index(m.name))
        for p in me.polygons: p.material_index=remap[p.material_index]
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for n in names: me.materials.append(M[n])
    for o in parts: bpy.data.objects.remove(o)
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o); return o

# ---------- roue ----------
def wheel(r,w,spokes,rim='chrome',style=0):
    """roue centrée sur l'origine, axe x, face visible vers +x"""
    PARTS.clear(); N=28; rr=r*.68       # rayon de jante
    # pneu : flanc bombé, épaules rondes, deux rainures
    revolve('pneu',[(-w*.40,rr),(-w*.49,rr+(r-rr)*.35),(-w*.50,rr+(r-rr)*.68),(-w*.44,r*.965),(-w*.34,r*.997),(-w*.15,r),
        (-w*.12,r*.975),(-w*.09,r),(w*.09,r),(w*.12,r*.975),(w*.15,r),(w*.34,r*.997),(w*.44,r*.965),(w*.50,rr+(r-rr)*.68),(w*.49,rr+(r-rr)*.35),(w*.40,rr)],'tire',N,sharp=50)
    # jante : lèvre, tonneau sombre
    revolve('levre',[(w*.40,rr),(w*.47,rr*.985),(w*.475,rr*.93),(w*.41,rr*.91)],rim,N)
    revolve('tonneau',[(w*.41,rr*.91),(w*.02,rr*.86),(-w*.02,rr*.2)],'rimDark',N)
    revolve('dos',[(-w*.40,rr),(-w*.30,rr*.8),(-w*.30,rr*.05)],'black',16)
    revolve('disque',[(w*.04,rr*.30),(w*.05,rr*.66),(w*.09,rr*.66),(w*.10,rr*.30)],'chrome',20)
    rbox('etrier',(w*.1,rr*.12,-rr*.57),(w*.16,rr*.5,rr*.22),'lightR' if style==2 else 'black',.015,rx=-.2)
    # rayons : larges au moyeu, fins à la jante, en creux
    sp=[(rr*.16,w*.40),(rr*.40,w*.33),(rr*.68,w*.36),(rr*.92,w*.43)]
    def one(a,half0,half1,twist):
        rows=[]
        for k,(rad,x) in enumerate(sp):
            t=k/(len(sp)-1); hw=lerp(half0,half1,t); aa=a+twist*t
            c=Vector((x,rad*math.cos(aa),rad*math.sin(aa))); side=Vector((0,-math.sin(aa),math.cos(aa)))
            rows.append([c-side*hw+Vector((-w*.09,0,0)),c-side*hw*.75,c+side*hw*.75,c+side*hw+Vector((-w*.09,0,0))])
        grid('rayon',rows,rim,sharp=45)
    for i in range(spokes):
        a=i*TAU/spokes
        if style==1:   # doubles rayons
            for s in(-1,1): one(a+s*.085,r*.05,r*.04,s*.09)
        elif style==2: one(a,r*.085,r*.035,.28)
        else: one(a,r*(.11 if spokes<=6 else .065),r*(.07 if spokes<=6 else .042),0)
    revolve('moyeu',[(w*.30,rr*.27),(w*.44,rr*.23),(w*.47,rr*.10),(w*.48,0.001)],rim,16)
    for i in range(5):
        a=i*TAU/5+.3; revolve('ecrou',[(0,.016),(.012,.013),(.014,0.001)],'black',6,c=(w*.45,rr*.17*math.cos(a),rr*.17*math.sin(a)))
    o=join('roue',list(PARTS)); PARTS.clear(); return o

# ---------- carrosserie ----------
def car(id,S):
    PARTS.clear()
    L=S['l']/2; W=S['w']/2; r=S['r']; ww=S['ww']; y0=S['y0']; axF,axR=S['axles']
    top=S['top']; belt=S['belt']; plan=S['plan']
    dF=S.get('dF',.42); dR=S.get('dR',.3)          # longueur des arrondis avant et arrière
    ra=r*1.19                                       # rayon des passages de roue
    zr,zrt,zft,zf,H=S['cab']
    def endf(z):   # 1 au milieu, vers 0 aux deux bouts
        if z>L-dF: t=clamp((z-(L-dF))/dF); return math.sqrt(max(0,1-t*t*.985))
        if z<-L+dR: t=clamp(((-L+dR)-z)/dR); return math.sqrt(max(0,1-t*t*.985))
        return 1.0
    def half(z):
        e=endf(z); return W*curve(plan,z/L)*(S.get('round',.80)+(1-S.get('round',.80))*e)
    def fender(z):   # ailes bombées : la tôle reste toujours au-dessus des passages de roue
        h=0
        for ax in(axF,axR):
            d=(z-ax)/(ra*1.35)
            if abs(d)<1.6: h=max(h,r+ra+.075-.2*d*d)
        return h
    def yBelt(z):
        e=endf(z); b=curve(belt,z); f=fender(z)
        if f>b-.04: b=b+.04*math.exp(-abs(f-b)/.04) if f<=b else f+.04*math.exp(-abs(f-b)/.04)
        return b-(1-e)*.07
    def yTop(z):
        e=endf(z); t=curve(top,z)-(1-e)*S.get('lip',.10); return max(t,yBelt(z)-S.get('valley',.035))
    def yLow(z):
        e=endf(z); return y0+(1-e)*S.get('chin',.13)
    def arch(z):
        h=0
        for a in(axF,axR):
            if abs(z-a)<ra: h=max(h,r+math.sqrt(ra*ra-(z-a)**2))
        return h
    def section(z):
        """demi-section (x>=0) du bas au milieu vers le haut au milieu"""
        w=half(z); yb=yLow(z); b=yBelt(z); t=yTop(z); h=b-yb; a=arch(z)
        flare=0
        for ax in(axF,axR): flare=max(flare,S.get('flare',.035)*math.exp(-((z-ax)/(r*1.25))**2))
        wi=max(.05,min(w-.05,W-ww-.1))
        pts=[(0,yb),(wi,yb),(wi+.015,yb),(w-.085+flare,yb+.008),(w-.028+flare,yb+h*.10),(w-.004+flare,yb+h*.27),(w+flare,yb+h*.45),
             (w-.006+flare,yb+h*.62),(w-.02+flare*.8,yb+h*.71),(w-.004+flare*.6,yb+h*.76),(w-.028+flare*.3,yb+h*.90),(w-.075,b),(w-.135,b+(t-b)*.45),(w*.62,t-.012),(w*.32,t-.003),(0,t)]
        if a:
            wheelx=W-ww-.09
            for i in range(2,len(pts)):
                x,y=pts[i]
                if x>=wheelx-.02 and i<12:
                    lim=a+(i-2)*.004
                    if y<lim: pts[i]=(x,min(lim,b-.02+(i-2)*.002))
            pts[1]=(min(pts[1][0],wheelx),yb); pts[2]=(min(pts[2][0],wheelx+.01),pts[2][1])
        return pts
    # stations : serrées aux bouts et aux passages de roue
    zs={-L,L}
    n=int(S['l']/.11)
    for i in range(n+1): zs.add(-L+i*S['l']/n)
    for i in range(1,7):
        t=i/7; zs.add(L-dF*(1-math.sin(t*PI/2))); zs.add(-L+dR*(1-math.sin(t*PI/2)))
    for a in(axF,axR):
        for k in range(-9,10): zs.add(a+ra*math.sin(k/9*PI/2)*.999)
        zs.add(a-ra-.004); zs.add(a+ra+.004)
    zs=sorted(z for z in zs if -L<=z<=L)
    zz=[zs[0]]
    for z in zs[1:]:
        if z-zz[-1]>.006: zz.append(z)
    zs=zz
    sec=[section(z) for z in zs]; NP=len(sec[0])
    paint=S.get('paint','paint')
    lower=S.get('lower',paint)
    def mf(k,i,c):
        if i<=1: return 'black'                               # dessous et passage de roue
        if i==2: return 'black'
        if i==3: return lower
        cab=zr+.06<c.z<zf-.02
        if cab and i>=11: return None                         # ouverture de l'habitacle
        return paint
    for sx in(-1,1):
        rows=[[Vector((sx*p[0],p[1],z)) for p in s] for z,s in zip(zs,sec)]
        grid('caisse',rows,mf,flip=sx<0,sharp=34)
        # joue inférieure de l'habitacle (évite de voir à travers)
        inner=[]
        for z,s in zip(zs,sec):
            if zr-.02<=z<=zf+.02: inner.append([Vector((sx*(min(s[i][0],W-.14)-.05),s[i][1],z)) for i in(5,8,11)])
        if len(inner)>1: grid('garniture',inner,'interior',flip=sx>0)
    # fermeture des deux bouts
    for k,z in((0,zs[0]),(len(zs)-1,zs[-1])):
        ring=[Vector((p[0],p[1],z)) for p in sec[k]]+[Vector((-p[0],p[1],z)) for p in sec[k][-2:0:-1]]
        cy=sum(v.y for v in ring)/len(ring); cz=z+(.022 if z>0 else -.022)
        V=ring+[Vector((0,cy,cz))]; c=len(V)-1
        F=[[i,(i+1)%len(ring),c] for i in range(len(ring))]
        o=add('bout',V,F,paint,60)
        bm=bmesh.new(); bm.from_mesh(o.data)
        for f in bm.faces:
            f.normal_update()
            if f.normal.z*(1 if z>0 else -1)<0: f.normal_flip()
        bm.to_mesh(o.data); bm.free()
    # --- habitacle : pare-brise, lunette, vitres latérales, montants, toit
    tumble=S.get('tumble',.74); crown=S.get('crown',.06)
    van=S.get('van')            # z à partir duquel le flanc arrière est tôlé
    def roofline(z):
        if z<zrt:
            t=clamp((z-zr)/((zrt-zr) or 1)); return lerp(yTop(zr),H,math.sin(t*PI/2)**S.get('cpow',1.0))
        if z>zft:
            t=clamp((zf-z)/((zf-zft) or 1)); return lerp(yTop(zf),H,t**S.get('apow',.86) if t<.85 else lerp(.85**S.get('apow',.86),1,smoothstep(.85,1,t)))
        u=(z-zrt)/((zft-zrt) or 1); return H+crown*.4*math.sin(u*PI)
    czs={zr,zf,zrt,zft}
    n=max(14,int((zf-zr)/.11))
    for i in range(n+1): czs.add(zr+i*(zf-zr)/n)
    pillars=S.get('pillars',[(zrt+zft)/2])
    for p in pillars:
        czs.add(p-.035); czs.add(p+.035)
    czs=sorted(czs); zz=[czs[0]]
    for z in czs[1:]:
        if z-zz[-1]>.012: zz.append(z)
    czs=zz
    def csec(z):
        bw=half(z)-.085; b=yTop(z)-.02 ; b=min(b,yBelt(z)+.012)
        hh=max(.012,roofline(z)-b)
        k=clamp(hh/max(.2,H-yBelt(z)))
        rw=bw*lerp(.97,tumble,k)
        return [(bw,b),(lerp(bw,rw,.06)+.004,b+hh*.09),(lerp(bw,rw,.52)+.006,b+hh*.52),(lerp(bw,rw,.90),b+hh*.86),(rw-.012,b+hh*.945),(rw-.06,b+hh),(rw*.68,b+hh+crown*.55),(rw*.34,b+hh+crown*.9),(0,b+hh+crown)]
    def cmf(k,i,c):
        z=c.z
        if i>=5:   # dessus : toit, ou pare-brise et lunette
            if zrt-.03<z<zft+.02: return S.get('roofm',paint)
            if van is not None and z<zrt+.01: return paint
            return 'glass'
        if i==4: return paint              # gouttière et montants avant/arrière
        if i==3 or i==0: return 'black' if i==0 else (paint if (z<zrt+.02 or z>zft-.02) else 'black')
        if van is not None and z<van: return paint
        for p in pillars:
            if abs(z-p)<.035: return 'black'
        if z<zr+S.get('cpil',.2): return paint
        if z>zf-.07: return 'black'
        return 'glass'
    for sx in(-1,1):
        rows=[[Vector((sx*p[0],p[1],z)) for p in csec(z)] for z in czs]
        grid('serre',rows,cmf,flip=sx<0,sharp=40)
    # montants avant, arrière et joint de ceinture
    for sx in(-1,1):
        pts=[csec(z) for z in czs]
        tube('joint_toit',[(sx*(p[4][0]+.004),p[4][1],z) for z,p in zip(czs,pts)],.014,paint,5)
        tube('joint_ceinture',[(sx*(p[0][0]+.006),p[0][1]+.004,z) for z,p in zip(czs,pts) if zr+.03<z<zf-.01],.011,'chrome' if S.get('chrome') else 'black',5)
    if van is None:
        for z,zz_ in((zr,zr),(zf,zf)):
            p=csec(z); tube('joint_vitre',[(-p[0][0],p[0][1],z),(-p[2][0]*.6,p[8][1]+.012,z),(0,p[8][1]+.016,z),(p[2][0]*.6,p[8][1]+.012,z),(p[0][0],p[0][1],z)],.016,'black',5)
    # --- intérieur : plancher, tableau de bord, volant, sièges
    fy=y0+.07; bz=yBelt((zr+zf)/2)
    iw=W-.2
    rbox('plancher',(0,fy,(zr+zf)/2),(2*iw,.05,zf-zr-.05),'interior',0)
    rbox('cloison_av',(0,(fy+yBelt(zf))/2,zf+.02),(2*iw,yBelt(zf)-fy,.05),'interior',0)
    rbox('cloison_ar',(0,(fy+yBelt(zr))/2,zr+.03),(2*iw,yBelt(zr)-fy,.05),'interior',0)
    rbox('planche',(0,yBelt(zf)-.09,zf-.2),(2*iw+.02,.16,.34),'interior',.06)
    rbox('casquette',(-.4,yBelt(zf)-.0,zf-.3),(.38,.06,.16),'black',.025)
    rbox('console',(0,fy+.14,(zr+zf)/2+.1),(.22,.2,(zf-zr)*.55),'black',.04)
    if S.get('rearwin') is None and van is None:
        rbox('tablette',(0,yBelt(zr)-.02,zr+.2),(2*iw,.04,.34),'interior',.012)
    sz=S.get('seatz',(zrt+zft)/2-.05)
    wheelpos=Vector((-.4,bz-.04,min(zf-.46,sz+.62)))
    R=[[wheelpos+Vector((math.cos(a)*.19,math.sin(a)*.19*.92,-math.sin(a)*.19*.38)) for a in(i*TAU/18 for i in range(19))]]
    tube('volant',R[0],.022,'black',6,caps=False)
    for a in(-PI/2,0,PI): tube('branche',[wheelpos+Vector((0,0,.03)),wheelpos+Vector((math.cos(a)*.18,math.sin(a)*.17,-math.sin(a)*.07))],.014,'black',5)
    tube('colonne',[wheelpos+Vector((0,0,.03)),Vector((-.4,bz-.12,zf-.26))],.03,'black',6)
    seats=S.get('seats',[sz])
    sh=min(.62,H-bz+.14)
    for i,z in enumerate(seats):
        for sx in(-.4,.4):
            rbox('assise',(sx,fy+.16,z),(.46,.14,.46),'seat',.05)
            rbox('dossier',(sx,fy+.20+sh/2,z-.25),(.45,sh+.06,.13),'seat',.06,rx=-.17)
            rbox('appui',(sx,fy+.29+sh,z-.33),(.22,.16,.09),'seat',.04,rx=-.12)
            rbox('bourrelet',(sx-.2,fy+.24+sh/2,z-.22),(.07,sh*.8,.1),'interior',.03,rx=-.17)
            rbox('bourrelet',(sx+.2,fy+.24+sh/2,z-.22),(.07,sh*.8,.1),'interior',.03,rx=-.17)
    # --- surface de référence pour poser les détails
    V=[];F=[]
    for o in PARTS:
        if o.name.split('.')[0] in('caisse','bout'):
            nn=len(V); V+=[v.co.copy() for v in o.data.vertices]; F+=[[nn+i for i in p.vertices] for p in o.data.polygons]
    bvh=BVHTree.FromPolygons(V,F)
    def hitF(x,y,s=1,off=.008):
        h=bvh.ray_cast(Vector((x,y,s*(L+1))),Vector((0,0,-s)))
        if h[0] and s*h[0].z>L-.6: return Vector((h[0].x,h[0].y,h[0].z+s*off))
        k=0 if s<0 else len(zs)-1
        return Vector((x,y,s*(L+off)))
    def hitS(y,z,sx,off=.006):
        h=bvh.ray_cast(Vector((sx*(W+1),y,z)),Vector((-sx,0,0)))
        return Vector((h[0].x+sx*off,y,z)) if h[0] else Vector((sx*(half(z)+off),y,z))
    def fine(rows):
        out=[]
        for (y,a,b),(y2,a2,b2) in zip(rows,rows[1:]):
            k=max(1,int(abs(y2-y)/.022))
            out+=[(lerp(y,y2,i/k),lerp(a,a2,i/k),lerp(b,b2,i/k)) for i in range(k)]
        return out+[rows[-1]]
    def patch(rows,m,s=1,off=.008,n=6,name='patch'):
        """pièce plaquée sur le nez (s=1) ou la poupe (s=-1) ; rows = [(y,xg,xd)]"""
        rows=fine(rows); n=max(n,10)
        R=[[hitF(lerp(a,b,i/n),y,s,off) for i in range(n+1)] for y,a,b in rows]
        grid(name,R,m,flip=(s<0)^(rows[0][2]<rows[0][1])^(rows[-1][0]<rows[0][0]),sharp=60)
    def rim_of(rows,s=1,off=.014,rad=.011,m='black',n=6):
        rows=fine(rows); n=max(n,10)
        R=[[hitF(lerp(a,b,i/n),y,s,off) for i in range(n+1)] for y,a,b in rows]
        loop=R[0]+[r_[-1] for r_ in R[1:]]+R[-1][::-1][1:]+[r_[0] for r_ in R[::-1][1:]]
        tube('cerclage',loop,rad,m,5,caps=False)
    # optiques, calandre, prises d'air
    for spec in S['front']:
        kind,m,ys,xa,xb=spec['k'],spec['m'],spec['y'],spec['xa'],spec['xb']
        w_=half(L-.12)
        for sx in((-1,1) if kind=='pair' else (1,)):
            if kind=='pair': rows=[(y,sx*w_*a,sx*w_*b) for y,a,b in zip(ys,xa,xb)]
            else: rows=[(y,-w_*b,w_*b) for y,a,b in zip(ys,xa,xb)]
            patch(rows,m,1,spec.get('off',.01),spec.get('n',8))
            if spec.get('rim'): rim_of(rows,1,spec.get('off',.01)+.006,spec.get('rad',.012),spec['rim'],spec.get('n',8))
    for spec in S['back']:
        kind,m,ys,xa,xb=spec['k'],spec['m'],spec['y'],spec['xa'],spec['xb']
        w_=half(-L+.1)
        for sx in((-1,1) if kind=='pair' else (1,)):
            if kind=='pair': rows=[(y,sx*w_*a,sx*w_*b) for y,a,b in zip(ys,xa,xb)]
            else: rows=[(y,-w_*b,w_*b) for y,a,b in zip(ys,xa,xb)]
            patch(rows,m,-1,spec.get('off',.012),spec.get('n',8))
            if spec.get('rim'): rim_of(rows,-1,spec.get('off',.012)+.006,spec.get('rad',.012),spec['rim'],spec.get('n',8))
    # joints d'ouvrants, poignées, rétroviseurs, bas de caisse
    for sx in(-1,1):
        for za,zb in S['doors']:
            def line(z):
                ys=[lerp(max(y0+.12,arch(z)+.03),yBelt(z)-.01,i/6) for i in range(7)]
                return [hitS(y,z,sx,.002) for y in ys]
            a,b=line(za),line(zb)
            tube('porte',a,.0065,'black',4); tube('porte',b,.0065,'black',4)
            tube('porte',[hitS(max(y0+.12,arch(z)+.03),z,sx,.002) for z in(lerp(za,zb,i/6) for i in range(7))],.0065,'black',4)
            zp=za+.17
            y=yBelt(zp)-.13; p=hitS(y,zp,sx,.014)
            rbox('poignee',p,(.028,.036,.16),'chrome' if S.get('chrome') else 'black',.012)
        # capot et coffre : joint le long de l'aile
        tube('capot',[Vector((sx*(half(z)-.14),lerp(yBelt(z),yTop(z),.55)+.008,z)) for z in(lerp(zf+.02,L-dF*.75,i/10) for i in range(11))],.006,'black',4)
        # rétroviseurs : coque, miroir, pied
        mz=zf-.16; my=yBelt(mz)+.11; mx=half(mz)+.11
        rbox('retro_pied',(sx*(mx-.11),my-.055,mz+.01),(.17,.035,.09),'black',.012,rz=sx*.3)
        rbox('retro',(sx*mx,my,mz),(.19,.125,.12),S.get('mirror',paint),.05,ry=sx*.2)
        rbox('retro_m',(sx*mx,my,mz-.062),(.14,.085,.014),'chrome',.004,ry=sx*.2)
        rbox('clign_r',(sx*(mx+.045),my+.005,mz+.05),(.07,.016,.03),'amber',.006,ry=sx*.2)
        # seuil
        rbox('seuil',(sx*(half(0)-.07),y0+.035,(axF+axR)/2),(.14,.09,axF-axR-2*ra-.02),lower,.028)
        # arches : lèvre autour du passage de roue
        for az in(axF,axR):
            N=18; rows=[]
            for rr,dx in((ra-.004,-.09),(ra-.002,.004),(ra+.036,.016),(ra+.072,.002)):
                row=[]
                for i in range(N+1):
                    a=-.06+i*(PI+.12)/N; z=az+math.cos(a)*rr; y=r+math.sin(a)*rr
                    y=max(y,y0+.02); y=min(y,yBelt(z)-.005)
                    base=hitS(min(yBelt(z)-.02,max(y+.03,y0+.04,r+math.sin(a)*(ra+.09))),z,sx,0).x
                    row.append(Vector((base+sx*(dx*S.get('archw',1.0)),y,z)))
                rows.append(row)
            grid('arche',rows,S.get('archm',paint),flip=sx<0,sharp=50)
            # intérieur du passage de roue
            rows=[[Vector((sx*x,r+math.sin(i*PI/10)*ra*1.01,az+math.cos(i*PI/10)*ra*1.01)) for i in range(11)] for x in(W-ww-.12,W-.07)]
            grid('puits',rows,'black',flip=sx<0)
    # essuie-glaces, antenne
    def gy(x,z):   # hauteur du pare-brise
        p=csec(z); pts=sorted((a,b) for a,b in p[4:]); return interp_(pts,abs(x))+.014
    for x0_,x1_ in((-.6,-.06),(.04,.54)):
        za,zb=zf-.035,zf-.13
        tube('essuie',[(lerp(x0_,x1_,t),gy(lerp(x0_,x1_,t),lerp(za,zb,t)),lerp(za,zb,t)) for t in(0,.33,.66,1)],.008,'black',4)
    # calandre : barrettes
    for y,xw,z_ in S.get('slats',[]):
        tube('lame',[hitF(x,y,1,.022) for x in(lerp(-xw,xw,i/8) for i in range(9))],.008,'chrome',5)
    if S.get('plate',True):
        rbox('plaqueF',hitF(0,S['plateF'],1,.022),(.46,.11,.016),'white',.005)
        rbox('plaqueR',hitF(0,S['plateR'],-1,.022),(.5,.12,.016),'white',.005)
    for sx in S.get('exhaust',[-1,1]):
        ez=-L+.02; ex=sx*W*.52
        for rr,m,d in((.058,'chrome',0),(.042,'black',-.012)):
            rows=[[Vector((ex+rr*math.cos(i*TAU/12),y0+.09+rr*.8*math.sin(i*TAU/12),z)) for i in range(12)] for z in(ez+.14,ez-.02+d)]
            grid('echap',rows,m,closed=True,flip=m=='chrome')
        rows=[[Vector((ex+rr*math.cos(i*TAU/12),y0+.09+rr*.8*math.sin(i*TAU/12),ez-.02)) for i in range(12)] for rr in(.058,.042)]
        grid('levre_e',rows,'chrome',closed=True,flip=True)
        grid('fond_e',[[Vector((ex+rr*math.cos(i*TAU/12),y0+.09+rr*.8*math.sin(i*TAU/12),ez+.03)) for i in range(12)] for rr in(.042,.001)],'black',closed=True,flip=True)
    # --- particularités
    if S.get('rails'):
        for sx in(-1,1):
            x=sx*(csec((zrt+zft)/2)[5][0]-.04); yy=H+crown*.6+.075
            tube('rail',[(x,yy-.075,zft-.1),(x,yy,zft-.26),(x,yy,zrt+.26),(x,yy-.075,zrt+.1)],.028,'chrome',7)
        for z in(zrt+.5,zft-.55): rbox('traverse',(0,H+crown+.07,z),(1.3,.035,.07),'black',.012)
    if S.get('bull'):
        for sx in(-1,1):
            tube('pare_v',[(sx*.36,y0+.05,L+.05),(sx*.36,y0+.34,L+.13),(sx*.34,yBelt(L-.3)-.06,L+.04)],.038,'chrome',8)
            rbox('marche',(sx*(W+.03),y0-.02,(axF+axR)/2),(.24,.055,axF-axR-2*ra),'black',.022)
        for y in(y0+.22,y0+.46): tube('pare_h',[(-.66,y,L+.06),(-.36,y,L+.13),(.36,y,L+.13),(.66,y,L+.06)],.032,'chrome',8)
        cz=-L-.17; cy=y0+.62
        rows=[[Vector((rr*math.cos(i*TAU/20),cy+rr*math.sin(i*TAU/20),cz+dz)) for i in range(20)] for rr,dz in((r*.55,.1),(r*.86,.13),(r*.93,.06),(r*.93,-.06),(r*.84,-.13),(r*.55,-.12))]
        grid('secours',rows,'tire',closed=True,flip=True)
        rows=[[Vector((rr*math.cos(i*TAU/20),cy+rr*math.sin(i*TAU/20),cz+dz)) for i in range(20)] for rr,dz in((r*.55,-.12),(r*.45,-.15),(r*.2,-.11),(.001,-.14))]
        grid('secours_j',rows,'chrome',closed=True,flip=True)
    if S.get('wing'):
        h,c=S['wing']; z=-L+.28; yw=yTop(z)+h
        sec_=[(-.2,-.006),(-.14,.026),(0,.036),(.12,.018),(.17,-.006),(0,-.014)]
        rows=[[Vector((x,yw+dy+.02*(abs(x)/W)**2,z+dz)) for dz,dy in sec_] for x in(lerp(-W*.95,W*.95,i/10) for i in range(11))]
        grid('aileron',rows,c,closed=True,sharp=50,flip=False)
        for sx in(-1,1):
            rbox('pied',(sx*W*.5,yTop(z+.05)+h*.45,z+.04),(.05,h+.06,.13),'black',.018,rx=-.3)
            rbox('derive',(sx*W*.955,yw+.02,z-.02),(.024,.17,.44),c,.008)
    if S.get('splitter'):
        w_=half(L-.14)
        rows=[[Vector((x,y0+.07,L-.02-(abs(x)/w_)**2*.24+dz)) for dz in(-.2,.07)] for x in(lerp(-w_,w_,i/12) for i in range(13))]
        grid('splitter',rows,'black',flip=False); grid('splitter_b',[[v+Vector((0,-.03,0)) for v in r_] for r_ in rows],'black',flip=True)
        tube('splitter_l',[r_[1]+Vector((0,-.015,0)) for r_ in rows],.017,'black',5)
        for i in range(-2,3): rbox('diffuseur',(i*.22,y0+.04,-L+.14),(.022,.13,.24),'black',.006)
    if S.get('intakes'):
        for sx in(-1,1):
            z=axR+r*1.75; y=yBelt(z)-.22
            a=hitS(y+.13,z+.12,sx,.004); b=hitS(y+.02,z-.2,sx,.004); c_=hitS(y-.14,z+.06,sx,.004)
            add('prise',[a,b,c_],[[0,1,2] if sx>0 else [0,2,1]],'black')
            tube('prise_l',[a,b,c_,a],.016,paint,5,caps=False)
    if S.get('neon'):
        for sx in(-1,1):
            tube('neon',[(sx*(half(0)-.03),y0-.008,z) for z in(lerp(axR+ra+.04,axF-ra-.04,i/6) for i in range(7))],.016,'neon',5)
            tube('neon_c',[Vector((sx*W*.34,yTop(z)+.012,z)) for z in(lerp(zf+.1,L-.5,i/8) for i in range(9))],.009,'neon',4)
            tube('neon_f',[hitS(yBelt(z)-.06,z,sx,.012) for z in(lerp(axR+.3,axF-.3,i/10) for i in range(11))],.008,'neon',4)
    if S.get('stripe'):
        y=S['stripe']
        for sx in(-1,1): tube('moulure',[hitS(y,z,sx,.008) for z in(lerp(axR+ra+.02,axF-ra-.02,i/8) for i in range(9))],.022,'black',6)

    body=join(id,list(PARTS)); PARTS.clear()
    body.data.set_sharp_from_angle(angle=math.radians(40))
    for p in body.data.polygons: p.use_smooth=True
    wh=wheel(r,ww,S.get('spokes',5),S.get('rim','chrome'),S.get('ws',0)); wh.name=id+'_roue'
    for p in wh.data.polygons: p.use_smooth=True
    meta={'roof':round(H+crown,3),'w':2*W,'l':2*L,'y0':y0,'seat':[0,y0,round((zrt+zft)/2,2)],
          'wheels':[[sx*(W-ww/2+.0),r,z,1 if z==axF else 0] for z in(axF,axR) for sx in(-1,1)],'r':r}
    return body,wh,meta

def lamp(k,m,y,xa,xb,**kw): return dict(k=k,m=m,y=y,xa=xa,xb=xb,**kw)

CARS={
 # petite citadine ronde
 'puce':dict(l=3.35,w=1.7,r=.34,ww=.22,y0=.24,axles=(1.12,-1.12),dF=.55,dR=.34,round=.74,chin=.09,lip=.13,
   plan=[(-1,.95),(-.6,1),(.3,1),(.75,.95),(1,.86)],
   top=[(-1.675,.92),(-1.5,.98),(-1.0,.99),(.55,.98),(1.0,.92),(1.4,.84),(1.675,.74)],
   belt=[(-1.675,.86),(-1.0,.93),(.55,.91),(1.2,.83),(1.675,.70)],
   cab=(-1.6,-1.3,.12,.86,1.62),tumble=.72,crown=.075,pillars=[-.42],cpil=.3,flare=.04,
   front=[lamp('pair','lightF',[.57,.63,.71,.77],[.54,.48,.48,.55],[.76,.82,.82,.75],rim='chrome',rad=.018,n=5),
          lamp('mid','black',[.34,.40,.48,.53],[0,0,0,0],[.44,.54,.50,.38],rim='chrome',rad=.011),
          lamp('pair','amber',[.47,.52],[.66,.68],[.83,.82],off=.014,n=3)],
   back=[lamp('pair','lightR',[.66,.74,.84,.9],[.66,.62,.62,.68],[.9,.93,.92,.86],rim='black',n=4),lamp('mid','black',[.27,.35,.42],[0,0,0],[.6,.66,.64])],
   doors=[(-.42,.56)],plateF=.33,plateR=.62,slats=[(.43,.38,0),(.47,.4,0)],exhaust=[1],spokes=5,ws=0),
 # fourgon
 'cargo':dict(l=4.9,w=2.0,r=.39,ww=.27,y0=.34,axles=(1.68,-1.5),dF=.34,dR=.14,round=.86,chin=.08,lip=.08,
   plan=[(-1,.985),(-.7,1),(.55,1),(.85,.975),(1,.92)],
   top=[(-2.45,1.3),(-1.0,1.3),(1.4,1.29),(1.9,1.18),(2.2,1.08),(2.45,.94)],
   belt=[(-2.45,1.22),(1.4,1.22),(1.9,1.11),(2.45,.9)],
   cab=(-2.42,-2.3,1.05,1.82,2.36),van=.52,tumble=.9,crown=.07,apow=1.0,pillars=[.55],flare=.025,mirror='black',seatz=.95,archm='black',lower='black',archw=1.4,
   front=[lamp('pair','lightF',[.72,.78,.88,.96],[.6,.57,.6,.66],[.86,.9,.9,.86],rim='black',n=5),
          lamp('mid','black',[.55,.66,.82,.93],[0,0,0,0],[.5,.54,.52,.46],rim='chrome'),
          lamp('mid','black',[.38,.44,.5],[0,0,0],[.7,.74,.7]),
          lamp('pair','amber',[.64,.69],[.68,.68],[.88,.88],n=3)],
   back=[lamp('pair','lightR',[.75,.92,1.1],[.8,.8,.8],[.94,.94,.94],rim='black',n=3),lamp('pair','black',[.45,1.9],[.015,.015],[.019,.019],off=.006,n=1),
         lamp('mid','black',[.34,.42,.48],[0,0,0],[.9,.92,.9])],
   doors=[(.56,1.52)],plateF=.47,plateR=.85,slats=[(.68,.42,0),(.76,.43,0),(.84,.42,0)],rim='chrome',spokes=8,stripe=.62,exhaust=[1],ws=0),
 # berline électrique
 'ampere':dict(l=4.55,w=1.9,r=.36,ww=.26,y0=.24,axles=(1.45,-1.38),chrome=1,dF=.6,dR=.45,round=.76,chin=.1,lip=.1,
   plan=[(-1,.9),(-.65,.99),(.2,1),(.65,.97),(1,.83)],
   top=[(-2.275,.91),(-2.0,1.0),(-1.55,1.01),(.0,.97),(.95,.93),(1.55,.83),(2.0,.72),(2.275,.62)],
   belt=[(-2.275,.85),(-1.55,.95),(.0,.90),(.95,.87),(1.6,.77),(2.275,.57)],
   cab=(-1.72,-.82,.02,1.08,1.46),tumble=.70,crown=.055,pillars=[-.33],cpil=.34,flare=.035,
   front=[lamp('pair','lightF',[.60,.63,.665,.685],[.46,.42,.45,.6],[.82,.92,.93,.9],rim='black',n=8),
          lamp('mid','black',[.34,.40,.48],[0,0,0],[.55,.66,.62],rim='chrome',rad=.01),
          lamp('mid','chrome',[.605,.625],[0,0],[.34,.34],off=.012)],
   back=[lamp('mid','lightR',[.78,.805,.83],[0,0,0],[.9,.92,.9],n=20),lamp('mid','black',[.3,.38,.46],[0,0,0],[.72,.8,.76])],
   doors=[(-.36,.66),(-1.02,-.39)],plateF=.52,plateR=.63,spokes=5,rim='chrome',ws=1,exhaust=[]),
 # gros 4x4
 'bison':dict(l=4.7,w=2.12,r=.48,ww=.36,y0=.46,axles=(1.52,-1.47),dF=.26,dR=.18,round=.9,chin=.08,lip=.06,
   plan=[(-1,.97),(-.6,1),(.6,1),(1,.93)],
   top=[(-2.35,1.40),(-1.0,1.42),(.8,1.41),(1.2,1.36),(2.1,1.29),(2.35,1.18)],
   belt=[(-2.35,1.33),(.8,1.34),(1.25,1.28),(2.1,1.20),(2.35,1.10)],
   cab=(-2.3,-2.14,.42,.98,2.12),tumble=.86,crown=.05,apow=1.0,pillars=[-.42,-1.42],cpil=.18,flare=.09,archw=2.6,archm='black',mirror='black',lower='black',
   front=[lamp('pair','lightF',[.95,1.02,1.12,1.17],[.6,.57,.57,.6],[.85,.88,.88,.85],rim='chrome',rad=.016,n=4),
          lamp('mid','black',[.76,.9,1.05,1.16],[0,0,0,0],[.5,.52,.52,.5],rim='chrome',rad=.018),
          lamp('pair','amber',[.82,.88],[.64,.64],[.86,.86],n=3)],
   back=[lamp('pair','lightR',[.86,1.05,1.24],[.82,.82,.82],[.96,.96,.96],rim='black',n=3),lamp('mid','black',[.48,.58,.66],[0,0,0],[.92,.95,.92])],
   doors=[(-.42,.62),(-1.4,-.45)],plateF=.66,plateR=1.0,slats=[(.88,.46,0),(.98,.47,0),(1.08,.46,0)],rim='rimDark',spokes=6,ws=1,bull=1,rails=1,exhaust=[1]),
 # coupé GT (remplace en jeu l'ancien modèle CarConcept, dont les roues dépassaient de la caisse)
 'fauve':dict(l=4.5,w=2.0,r=.37,ww=.3,y0=.18,axles=(1.45,-1.35),dF=.68,dR=.34,round=.78,chin=.05,lip=.05,
   plan=[(-1,.93),(-.6,1),(.0,.96),(.6,.98),(1,.78)],
   top=[(-2.25,.88),(-1.8,.96),(-1.1,.95),(.0,.86),(.95,.84),(1.35,.84),(1.75,.76),(2.25,.52)],
   belt=[(-2.25,.82),(-1.3,.90),(-.2,.80),(.9,.78),(1.5,.78),(2.25,.46)],
   cab=(-1.55,-.75,-.05,.95,1.28),valley=.05,tumble=.62,crown=.05,pillars=[-.5],cpil=.34,flare=.055,roofm='paint2',mirror='paint',lower='black',archm='paint',
   front=[lamp('pair','lightF',[.46,.50,.54],[.48,.44,.56],[.88,.92,.88],rim='black',n=8),
          lamp('mid','black',[.26,.34,.42],[0,0,0],[.5,.58,.5],rim='chrome')],
   back=[lamp('pair','lightR',[.68,.73,.78],[.4,.36,.46],[.9,.93,.9],n=6),lamp('mid','black',[.28,.42,.54],[0,0,0],[.68,.76,.7],rim='paint2')],
   doors=[(-.35,.72)],plateF=.28,plateR=.62,spokes=5,rim='chrome',ws=2,splitter=1),
 # hypersportive à néons
 'raijin':dict(l=4.65,w=2.06,r=.36,ww=.34,y0=.17,axles=(1.52,-1.42),dF=.7,dR=.28,round=.72,chin=.05,lip=.06,
   plan=[(-1,.95),(-.6,1),(.0,.94),(.6,.98),(1,.74)],
   top=[(-2.325,.90),(-1.9,.95),(-1.1,.93),(.0,.80),(.95,.76),(1.35,.79),(1.75,.71),(2.325,.45)],
   belt=[(-2.325,.83),(-1.3,.90),(-.2,.75),(.9,.72),(1.5,.75),(2.325,.40)],
   cab=(-1.45,-.55,.02,1.22,1.19),valley=.075,tumble=.60,crown=.045,pillars=[-.5],cpil=.36,flare=.055,roofm='paint2',mirror='paint2',lower='paint2',archm='paint2',
   front=[lamp('pair','lightF',[.40,.415,.445],[.5,.46,.6],[.9,.94,.9],rim='black',n=8),
          lamp('pair','black',[.24,.30,.36],[.4,.36,.42],[.84,.9,.86],n=6,rim='paint2'),
          lamp('mid','black',[.24,.29,.34],[0,0,0],[.24,.3,.26])],
   back=[lamp('mid','neon',[.74,.755],[0,0],[.9,.9],n=20,off=.016),lamp('pair','lightR',[.66,.69,.72],[.45,.42,.5],[.9,.93,.9],n=6),lamp('mid','black',[.26,.42,.56],[0,0,0],[.72,.8,.74],rim='paint2')],
   doors=[(-.28,.72)],plateF=.26,plateR=.6,spokes=7,rim='rimDark',ws=2,wing=(.2,'paint2'),splitter=1,intakes=1,neon=1),
}

def q(v,s): return max(-32767,min(32767,int(round(v*s))))
def export(o):
    """triangles groupés par matériau : positions en mm (int16), normales int8, indices"""
    me=o.data; me.calc_loop_triangles()
    cn=me.corner_normals
    groups={}
    for t in me.loop_triangles:
        name=me.materials[t.material_index].name
        g=groups.setdefault(name,{'map':{},'p':[],'n':[],'i':[]})
        for k in range(3):
            v=me.vertices[t.vertices[k]].co; n=cn[t.loops[k]].vector
            key=(q(v.x,1000),q(v.y,1000),q(v.z,1000),q(n.x,127),q(n.y,127),q(n.z,127))
            ix=g['map'].get(key)
            if ix is None:
                ix=g['map'][key]=len(g['map']); g['p']+=key[:3]; g['n']+=key[3:]
            g['i'].append(ix)
    out={}; tris=0
    for name,g in groups.items():
        assert len(g['map'])<65536
        tris+=len(g['i'])//3
        out[name]=[base64.b64encode(struct.pack('<%dh'%len(g['p']),*g['p'])).decode(),
                   base64.b64encode(struct.pack('<%db'%len(g['n']),*g['n'])).decode(),
                   base64.b64encode(struct.pack('<%dH'%len(g['i']),*g['i'])).decode()]
    return out,tris

data={}; x=0
for id,S in CARS.items():
    body,wh,meta=car(id,S)
    meta['body'],t1=export(body); meta['wheel'],t2=export(wh)
    data[id]=meta
    print(id,'triangles carrosserie',t1,'roue',t2,'total',t1+4*t2)
    # mise en scène du fichier .blend : roues en place, Z vers le haut
    root=bpy.data.objects.new(id+'_voiture',None); SCN.collection.objects.link(root)
    root.location=(x,0,0); root.rotation_euler=(PI/2,0,0); x+=3.4
    body.parent=root
    for i,(wx,wy,wz,_) in enumerate(meta['wheels']):
        o=wh if i==0 else wh.copy()
        if i: SCN.collection.objects.link(o)
        o.location=(wx,wy,wz); o.parent=root
        if wx<0: o.rotation_euler=(0,PI,0)

with open(os.path.join(OUT,'models.js'),'w') as f:
    f.write("/* généré par tools/voitures.py (Blender) : ne pas modifier à la main */\n'use strict';\nG.MODELS="+json.dumps(data,separators=(',',':'))+";\n")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'voitures.blend'),compress=True)
print('models.js',os.path.getsize(os.path.join(OUT,'models.js')),'octets')
