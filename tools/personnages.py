"""Modélise les personnages de 20 Balles dans Blender et les exporte vers persos.js.
Coordonnées du jeu : x = largeur, y = hauteur, z = avant. Personnage debout, pieds à y=0, 1,9 m.
Chaque pièce porte ses poids d'os (2 au plus par sommet) ; les couleurs sont choisies par le jeu
d'après le nom du matériau. Les membres ne sont exportés que côté gauche (x<0) : le jeu les reflète.
Lancer : python tools/personnages.py   (module bpy)"""
import bpy, bmesh, math, os, json, base64, struct
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
bpy.ops.wm.read_factory_settings(use_empty=True)
SCN=bpy.context.scene
TAU=math.tau; PI=math.pi
BONES=['body','head','armL','foreL','armR','foreR','legL','shinL','legR','shinR']
BODY,HEAD,ARM,FORE,LEG,SHIN=0,1,2,3,6,7
SHX={'m':.232,'f':.198}; HIPX=.092
M={}
def mat(n):
    if n not in M: M[n]=bpy.data.materials.new(n)
    return M[n]

PARTS={}   # nom -> [(objet, fonction de poids)]
def lerp(a,b,t): return a+(b-a)*t
def clamp(v,a=0,b=1): return max(a,min(b,v))
def interp(pts,x):
    if x<=pts[0][0]: return pts[0][1]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if a<=x<=c: return lerp(b,d,(x-a)/((c-a) or 1))
    return pts[-1][1]

# ---------- os ----------
def w_body(v): return (BODY,BODY,0)
def w_head(v): return (HEAD,HEAD,0)
def w_neck(v): return (BODY,HEAD,clamp((v.y-1.49)/.09))
def w_arm(v):
    if v.y>1.395: return (ARM,BODY,clamp((v.y-1.395)/.09)*.55)
    return (ARM,FORE,clamp((1.19-v.y)/.08))
def w_fore(v): return (FORE,FORE,0)
def w_leg(v):
    if v.y>.90: return (LEG,BODY,clamp((v.y-.90)/.1)*.7)
    return (LEG,SHIN,clamp((.56-v.y)/.1))
def w_shin(v): return (SHIN,SHIN,0)
def w_hips(v):
    if v.y<.93: return (BODY,LEG if v.x<0 else LEG+2,clamp((.93-v.y)/.05)*.45*clamp(abs(v.x)/.06))
    return (BODY,BODY,0)
def w_skirt(v):
    t=clamp((1.0-v.y)/.36)
    return (BODY,LEG if v.x<0 else LEG+2,t*(.35+.55*clamp(abs(v.x)/.08)))

# ---------- construction ----------
def add(part,name,verts,faces,mats,wf,angle=55,mod=None,recalc=True):
    """verts : liste de Vector ; faces : listes d'indices ; mats : un nom par face"""
    names=[]
    for n in mats:
        if n not in names: names.append(n)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces)
    for n in names: me.materials.append(mat(n))
    for p,n in zip(me.polygons,mats): p.material_index=names.index(n)
    if recalc:
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o)
    if mod:
        mod(o); dg=bpy.context.evaluated_depsgraph_get()
        new=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg); o.modifiers.clear(); o.data=new
    for p in o.data.polygons: p.use_smooth=True
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    PARTS.setdefault(part,[]).append((o,wf))
    return o

def loft(part,rings,mats,wf,cap0=True,cap1=True,**kw):
    """anneaux de même taille reliés ; mats = nom unique ou fonction(bande, segment, centre)"""
    n=len(rings[0]); V=[v for r in rings for v in r]; F=[]; Mt=[]
    mf=mats if callable(mats) else (lambda k,i,c: mats)
    for k in range(len(rings)-1):
        for i in range(n):
            j=(i+1)%n; f=[k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i]
            F.append(f); Mt.append(mf(k,i,sum((V[a] for a in f),Vector())/4))
    for k,cap,rev in((0,cap0,True),(len(rings)-1,cap1,False)):
        if not cap: continue
        c=sum(rings[k],Vector())/n; V.append(c); ci=len(V)-1
        for i in range(n):
            j=(i+1)%n; f=[k*n+i,k*n+j,ci]; F.append(f[::-1] if rev else f); Mt.append(mf(max(0,k-1),i,c))
    return add(part,part,V,F,Mt,wf,**kw)

def ring(cx,y,cz,rx,rz,seg,e=2.0):
    """anneau horizontal (superellipse) ; segment 0 = devant"""
    out=[]
    for i in range(seg):
        a=i*TAU/seg; s,c=math.sin(a),math.cos(a)
        out.append(Vector((cx+rx*math.copysign(abs(s)**(2/e),s), y, cz+rz*math.copysign(abs(c)**(2/e),c))))
    return out

def ell(part,c,r,mats,wf,seg=8,rings=5,**kw):
    c=Vector(c); R=[]
    for k in range(1,rings):
        p=PI*(1-k/rings); R.append(ring(c.x,c.y+r[1]*math.cos(p),c.z,r[0]*math.sin(p),r[2]*math.sin(p),seg))
    n=seg; V=[v for q_ in R for v in q_]+[c+Vector((0,-r[1],0)),c+Vector((0,r[1],0))]; F=[]
    for k in range(len(R)-1):
        for i in range(n):
            j=(i+1)%n; F.append([k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i])
    for i in range(n):
        j=(i+1)%n; F.append([i,len(V)-2,j]); F.append([(len(R)-1)*n+i,(len(R)-1)*n+j,len(V)-1])
    return add(part,part,V,F,[mats]*len(F),wf,**kw)

def tube(part,pts,radii,mats,wf,seg=6,flat=1.0,**kw):
    """tube le long d'une ligne brisée ; flat écrase la section en profondeur"""
    pts=[Vector(p) for p in pts]; R=[]
    for k,p in enumerate(pts):
        d=(pts[min(k+1,len(pts)-1)]-pts[max(k-1,0)]).normalized()
        u=d.orthogonal().normalized() if abs(d.z)>.95 else d.cross(Vector((0,0,1))).normalized(); v=d.cross(u).normalized()
        r=radii[k] if isinstance(radii,(list,tuple)) else radii
        R.append([p+u*(r*math.cos(i*TAU/seg))+v*(r*flat*math.sin(i*TAU/seg)) for i in range(seg)])
    return loft(part,R,mats,wf,**kw)

def box(part,c,s,mats,wf,b=.004):
    c=Vector(c)
    V=[c+Vector((sx*s[0]/2,sy*s[1]/2,sz*s[2]/2)) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]
    def bev(o):
        m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=1; m.limit_method='ANGLE'
    return add(part,part,V,F,[mats]*6,wf,mod=bev if b else None,angle=40)

# ---------- tête ----------
HC=Vector((0,1.722,.002))
def head_pt(th,ph,g,off=0.0):
    d=Vector((math.sin(ph)*math.sin(th), math.cos(ph), math.sin(ph)*math.cos(th)))
    p=Vector((d.x*.128, d.y*.163, d.z*.138))
    if d.y<0:
        t=-d.y; p.x*=1-(.2 if g=='m' else .3)*t**1.6
        if d.z<0: p.z*=1-.3*t*t; p.x*=1-.08*t
        else: p.z+=.016*math.exp(-((d.y+.78)/.2)**2)*d.z**2
    elif d.z<0: p.z*=1.07
    if d.z>.55: p.z-=.012*(d.z-.55)
    if d.z>0:   # orbites
        for s in(-1,1): p.z-=.012*math.exp(-((p.x-s*.047)/.027)**2-((p.y-.006)/.021)**2)
    if off:
        nr=Vector((p.x/.128**2,p.y/.163**2,p.z/.138**2)).normalized(); p+=nr*off
    return HC+p

def head_mesh(g):
    seg,rg=20,14
    R=[[head_pt(i*TAU/seg,PI*(1-k/rg),g) for i in range(seg)] for k in range(1,rg)]
    part='head_'+g
    o=loft(part,R,'skin',w_head,cap0=True,cap1=True,angle=80)
    bm=bmesh.new(); bm.from_mesh(o.data); bvh=BVHTree.FromBMesh(bm); bm.free()
    def zs(x,y):   # profondeur de la peau vue de face
        h=bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1)))
        return h[0].z if h[0] else .1
    f=g=='f'
    for s in(-1,1):
        x=s*.047; y=1.728; z=zs(x,y)
        ell(part,(x,y,z-.005),(.023,.0135,.012),'white',w_head,8,5)
        ell(part,(x-s*.002,y,z+.0055),(.0105,.0115,.0035),'iris',w_head,8,4)
        ell(part,(x-s*.002,y,z+.0085),(.0048,.0055,.0016),'black',w_head,6,3)
        ell(part,(x+.003,y+.005,z+.0102),(.0025,.0025,.001),'white',w_head,6,3)
        # paupière (et cils) puis sourcil, posés sur la peau
        xs=[x+s*u for u in(-.024,-.012,.001,.014,.027)]
        tube(part,[(a,y+h,zs(a,y+h)+d) for a,h,d in zip(xs,(.002,.011,.015,.012,.004),(.004,.008,.008,.007,.003))],
             [.002,.0035 if f else .0028,.0045 if f else .0033,.004 if f else .003,.0018],'black' if f else 'skinS',w_head,5,flat=.7)
        xb=[x+s*u for u in(-.027,-.006,.015,.034)]
        tube(part,[(a,y+h,zs(a,y+h)+.0035) for a,h in zip(xb,(.028,.036,.037,.029))],[.0038,.0036 if f else .0048,.003 if f else .004,.0018],'brow',w_head,5,flat=.6)
        # oreille
        ex=s*.127
        ell(part,(ex,1.71,-.006),(.014,.033,.022),'skin',w_head,8,5)
        ell(part,(ex+s*.008,1.71,-.002),(.008,.02,.012),'skinS',w_head,6,3)
    # nez : arête, bout et ailes
    w=.82 if f else 1
    tube(part,[(0,1.73,zs(0,1.73)-.008),(0,1.70,zs(0,1.70)+.010*w),(0,1.681,zs(0,1.681)+.019*w),(0,1.668,zs(0,1.668)+.004)],[.007,.0095*w,.0125*w,.009*w],'skin',w_head,8)
    for s in(-1,1): ell(part,(s*.011*w,1.675,zs(.011,1.675)+.005),(.009*w,.008*w,.009*w),'skin',w_head,8,4)
    # bouche
    lm='lips' if f else 'skinS'; y=1.643; W=.026 if f else .03
    xs=[-W,-W*.5,0,W*.5,W]
    tube(part,[(a,y+h,zs(a,y+h)+d) for a,h,d in zip(xs,(.001,.005,.0035,.005,.001),(0,.004,.005,.004,0))],[.0015,.004 if f else .0028,.0036,.004 if f else .0028,.0015],lm,w_head,6,flat=.8)
    tube(part,[(a,y+h,zs(a,y+h)+d) for a,h,d in zip(xs,(.001,-.007,-.0095,-.007,.001),(0,.003,.0045,.003,0))],[.0015,.0055 if f else .004,.0065 if f else .0047,.0055 if f else .004,.0015],lm,w_head,6,flat=.75)
    # cou
    r=.044 if f else .056
    loft(part,[ring(0,y,z,r*k,r*k*1.02,12) for y,z,k in((1.475,-.004,1.22),(1.515,-.008,1.02),(1.57,-.006,.98),(1.63,-.008,1.02))],'skin',w_neck)

# ---------- buste ----------
TORSO={'m':[(.868,.085,.062),(.90,.148,.102),(.955,.158,.112),(.99,.153,.108),(1.028,.151,.106),(1.10,.146,.102),(1.14,.150,.105),(1.235,.170,.117),(1.28,.182,.122),(1.355,.200,.124),(1.415,.224,.108),(1.455,.202,.092),(1.49,.112,.076),(1.512,.062,.062)],
       'f':[(.868,.09,.064),(.90,.160,.104),(.95,.166,.110),(.99,.142,.098),(1.028,.126,.091),(1.10,.118,.086),(1.14,.121,.089),(1.235,.140,.100),(1.28,.150,.103),(1.355,.166,.102),(1.415,.189,.090),(1.455,.170,.078),(1.49,.092,.064),(1.512,.050,.052)]}
def torso_pt(g,y,a,off=0.0):
    T=TORSO[g]; rx=interp([(r[0],r[1]) for r in T],y)+off; rz=interp([(r[0],r[2]) for r in T],y)+off
    s,c=math.sin(a),math.cos(a); e=2.5
    p=Vector((rx*math.copysign(abs(s)**(2/e),s), y, rz*math.copysign(abs(c)**(2/e),c)))
    if c>0:
        if g=='f': p.z+=.038*math.exp(-((y-1.275)/.055)**2-((abs(p.x)-.062)/.05)**2)
        else: p.z+=.012*math.exp(-((y-1.34)/.07)**2-((abs(p.x)-.08)/.07)**2)
    else: p.z-=.008*math.exp(-((y-1.36)/.09)**2)
    return p
def torso_z(g,x,y):
    lo,hi=0,1.5708
    for _ in range(24):
        m=(lo+hi)/2
        if torso_pt(g,y,m).x<abs(x): lo=m
        else: hi=m
    return torso_pt(g,y,lo).z
def torso(g):
    T=TORSO[g]; ys=[r[0] for r in T]; seg=20
    R=[[torso_pt(g,y,i*TAU/seg) for i in range(seg)] for y in ys]
    def mf(k,i,c):
        y=(ys[k]+ys[min(k+1,len(ys)-1)])/2
        if y<.99: return 'pants'
        if y<1.028: return 'belt'
        if 1.10<y<1.14: return 'band1'
        if 1.235<y<1.28: return 'band2'
        if y>1.49: return 'collar'
        return 'top'
    loft('torso_'+g,R,mf,w_hips,angle=50)
    box('torso_'+g,(0,1.009,torso_z(g,0,1.009)+.004),(.045,.028,.008),'gold',w_body,.003)

def patch(part,g,rows,m,off=.006,n=4,wf=w_body):
    """pièce de tissu plaquée sur le devant du buste ; rows = [(y,xg,xd)]"""
    V=[]
    for y,a,b in rows:
        for i in range(n+1):
            x=lerp(a,b,i/n); V.append(Vector((x,y,torso_z(g,x,y)+off)))
    F=[]; w=n+1
    for k in range(len(rows)-1):
        for i in range(n):
            f=[k*w+i,k*w+i+1,(k+1)*w+i+1,(k+1)*w+i]
            F.append(f if rows[k][2]>rows[k][1] else f[::-1])
    add(part,part,V,F,[m]*len(F),wf,recalc=False)

def decos(g):
    Z=lambda x,y,o=.008:(x,y,torso_z(g,x,y)+o)
    # tee-shirt : col rond et petit écusson
    p='tee_'+g; ny=1.505; rx=TORSO[g][-1][1]+.012
    tube(p,[(rx*math.sin(i*TAU/16),ny-.012*(1+math.cos(i*TAU/16))/2,rx*1.08*math.cos(i*TAU/16)) for i in range(17)],.0085,'topD',w_body,5,cap0=False,cap1=False)
    patch(p,g,[(1.305,.04,.095),(1.345,.04,.095)],'shirt',.006,2)
    # costume : chemise en V, revers, cravate, boutons
    p='suit_'+g
    patch(p,g,[(1.17,-.004,.004),(1.25,-.028,.028),(1.34,-.052,.052),(1.43,-.064,.064),(1.485,-.05,.05)],'shirt',.006,6)
    for s in(-1,1):
        tube(p,[Z(s*.004,1.165),Z(s*.052,1.29),Z(s*.072,1.39),Z(s*.052,1.48,.012)],[.006,.017,.019,.008],'topD',w_body,6,flat=.35)
    tube(p,[Z(0,1.455,.014),Z(0,1.43,.014),Z(0,1.3,.015),Z(0,1.20,.014),Z(0,1.175,.01)],[.013,.009,.018,.019,.004],'tie',w_body,6,flat=.35)
    for y in(1.11,1.065): ell(p,Z(.012,y,.006),(.009,.009,.006),'black',w_body,6,4)
    # police : boutons, écusson, pattes de poche
    p='cop_'+g
    tube(p,[Z(0,1.455,.01),Z(0,1.33,.01),Z(0,1.2,.008)],[.011,.015,.006],'dark',w_body,6,flat=.4)
    for y in(1.16,1.11,1.065): ell(p,Z(0,y,.005),(.008,.008,.006),'gold',w_body,6,4)
    ell(p,Z(-.085,1.345,.008),(.025,.03,.01),'gold',w_body,6,4)
    for s in(-1,1):
        patch(p,g,[(1.295,s*.045,s*.125),(1.31,s*.045,s*.125)],'topD',.007,3)
        tube(p,[(s*.07,1.492,.052),(s*.15,1.468,.038),(s*.19,1.452,.022)],[.013,.014,.012],'topD',w_body,6,flat=.4)
    # sweat à capuche : capuche rabattue, poche ventrale, cordons
    p='hood_'+g; k=1 if g=='m' else .86
    ell(p,(0,1.455,-.10*k),(.115*k,.068,.062),'top',w_body,12,7)
    tube(p,[(-.075*k,1.50,.02),(-.085*k,1.515,-.05),(0,1.52,-.10*k),(.085*k,1.515,-.05),(.075*k,1.50,.02)],[.012,.026,.03,.026,.012],'topD',w_body,7)
    patch(p,g,[(1.04,-.10*k,.10*k),(1.085,-.095*k,.095*k),(1.155,-.055*k,.055*k)],'topD',.008,6)
    for s in(-1,1): tube(p,[Z(s*.028,1.475,.014),Z(s*.034,1.40,.014),Z(s*.038,1.33,.012)],[.004,.004,.006],'shirt',w_body,5)
    # veste ouverte : tee-shirt visible, bords et col
    p='jacket_'+g
    patch(p,g,[(1.03,-.052,.052),(1.14,-.05,.05),(1.28,-.055,.055),(1.40,-.06,.06),(1.49,-.045,.045)],'shirt',.006,5)
    for s in(-1,1):
        tube(p,[Z(s*.055,1.03),Z(s*.054,1.16),Z(s*.06,1.29),Z(s*.066,1.40),Z(s*.05,1.485,.012)],.0095,'topD',w_body,5,flat=.6)
        tube(p,[(s*.045,1.51,.05),(s*.09,1.485,.075),(s*.12,1.455,.08)],[.012,.02,.006],'topD',w_body,6,flat=.35)
        patch(p,g,[(1.10,s*.085,s*.135),(1.115,s*.085,s*.135)],'dark',.006,2)

# ---------- membres (côté gauche) ----------
def limb(part,x,prof,mf,wf,seg=12,zc=0):
    R=[ring(x,y,zc,rx,rz,seg) for y,rx,rz in prof]
    ys=[p[0] for p in prof]
    loft(part,R,lambda k,i,c: mf((ys[k]+ys[min(k+1,len(ys)-1)])/2),wf,angle=60)

def fuse(part,voxel,tris,wf,m):
    """fond les morceaux d'une pièce en un seul volume puis allège"""
    objs=PARTS.pop(part); V=[]; F=[]
    for o,_ in objs:
        n=len(V); V+=[v.co.copy() for v in o.data.vertices]; F+=[[n+i for i in p.vertices] for p in o.data.polygons]; bpy.data.objects.remove(o)
    def mod(o):
        r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=voxel
        dg=bpy.context.evaluated_depsgraph_get(); me=o.evaluated_get(dg).data
        n=sum(len(p.vertices)-2 for p in me.polygons)
        d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,tris/max(1,n))
    add(part,part,V,F,[m]*len(F),wf,angle=75,mod=mod)

def arms(g):
    k=1 if g=='m' else .83; x=-SHX[g]
    up=[(1.458,.012),(1.450,.034),(1.428,.050),(1.395,.058),(1.35,.057),(1.30,.051)]
    lo=[(1.23,.050),(1.19,.044),(1.165,.041),(1.14,.041),(1.11,.044),(1.06,.046),(.99,.038),(.93,.030),(.895,.028)]
    C=lambda L:[(y,r*k,r*k) for y,r in L]
    # manches courtes : ourlet net puis peau
    pr=C(up)+[(1.285,.060*k,.060*k),(1.262,.060*k,.060*k),(1.261,.048*k,.048*k)]+C(lo)
    limb('armS_'+g,x,pr,lambda y:'top' if y>1.262 else ('topD' if y>1.2615 else 'skin'),w_arm)
    # manches longues
    pr=C(up)+[(y,(r+.007)*k,(r+.007)*k) for y,r in lo[:-2]]+[(.935,.040*k,.040*k),(.915,.040*k,.040*k),(.90,.038*k,.038*k)]
    limb('armL_'+g,x,pr,lambda y:'topD' if y<.935 else 'top',w_arm)
    # main : paume tournée vers le corps, doigts légèrement repliés et pouce
    h='hand_'+g; hk=1 if g=='m' else .86
    tube(h,[(x,.905,0),(x,.875,.004),(x,.835,.006),(x,.805,.006)],[.026*hk,.034*hk,.037*hk,.031*hk],'skin',w_fore,8,flat=.55)
    for z,l in((.029,.058),(.010,.068),(-.009,.064),(-.027,.05)):
        tube(h,[(x,.83,z*hk),(x+.004,.80-l*.35*hk,z*hk),(x+.017*hk,.80-l*.78*hk,z*hk)],[.0115*hk,.0105*hk,.0085*hk],'skin',w_fore,6)
    tube(h,[(x+.006,.872,.02*hk),(x+.013,.84,.047*hk),(x+.02,.805,.052*hk)],[.017*hk,.0125*hk,.0095*hk],'skin',w_fore,6)
    fuse(h,.0065,260,w_fore,'skin')

def legs(g):
    k=1 if g=='m' else .9; x=-HIPX
    pr=[(1.0,.052,.055),(.965,.078,.088),(.90,.086,.092),(.79,.075,.079),(.64,.060,.064),(.56,.054,.057),(.51,.053,.056),(.46,.054,.058),(.40,.057,.063),(.29,.050,.053),(.17,.043,.045),(.09,.040,.042)]
    K=lambda L,a=0:[(y,rx*k+a,rz*k+a) for y,rx,rz in L]
    pt=K(pr[:8],.004)+[(.40,.058*k,.062*k),(.29,.056*k,.058*k),(.16,.055*k,.057*k),(.095,.058*k,.061*k),(.072,.055*k,.058*k)]
    limb('legP_'+g,x,pt,lambda y:'pantsD' if y<.095 else 'pants',w_leg)
    # short (ou jambe nue sous la jupe)
    sh=K(pr[:4],.006)+[(.64,.068*k,.072*k),(.615,.068*k,.072*k),(.614,.058*k,.062*k)]+K(pr[5:])
    limb('legS_'+g,x,sh,lambda y:'pants' if y>.615 else ('pantsD' if y>.6139 else 'skin'),w_leg)

def skirt():
    R=[ring(0,y,0,rx,rz,20,2.2) for y,rx,rz in((1.02,.134,.098),(.98,.150,.108),(.92,.172,.122),(.80,.180,.135),(.63,.196,.150),(.60,.198,.152))]
    loft('skirt',R,lambda k,i,c:'pantsD' if k>=4 else 'pants',w_skirt,cap0=False,cap1=False,angle=50)

def shoe():
    x=-HIPX; p='shoe'
    def sec(z,w,y0,y1,e=2.6):
        cy=(y0+y1)/2; ry=(y1-y0)/2
        return [Vector((x+w*math.copysign(abs(math.sin(a))**(2/e),math.sin(a)), cy+ry*math.copysign(abs(math.cos(a))**(2/e),math.cos(a)), z)) for a in(i*TAU/12 for i in range(12))]
    loft(p,[sec(-.078,.035,.03,.085),sec(-.062,.054,.025,.108),sec(-.015,.060,.025,.122),sec(.035,.060,.025,.102),sec(.09,.063,.025,.078),sec(.145,.058,.025,.066),sec(.175,.035,.028,.052)],'shoes',w_shin,angle=55)
    loft(p,[sec(-.086,.040,0,.028,4),sec(-.065,.062,0,.030,4),sec(0,.064,0,.030,4),sec(.09,.069,0,.030,4),sec(.155,.062,.002,.031,4),sec(.186,.034,.008,.032,4)],'sole',w_shin,angle=40)
    for y,z in((.102,.035),(.091,.062),(.08,.089)):
        tube(p,[(x-.032,y-.006,z),(x,y+.003,z),(x+.032,y-.006,z)],.0042,'sole',w_shin,4)

# ---------- cheveux ----------
def phimax(th,line):
    a=abs((th+PI)%TAU-PI)
    return interp(line,a)*PI
LINE=[(0,.27),(.55,.29),(.95,.36),(1.2,.45),(1.45,.43),(1.75,.56),(2.3,.70),(PI,.73)]
def cap_hair(part,thick,line=LINE,m='hair',seg=28,rg=9,strand=.16,tex=None):
    """calotte : suit le crâne, plus épaisse selon thick(th,ph), bord rentré sous la peau"""
    R=[]
    for k in range(1,rg+1):
        u=k/rg; row=[]
        for i in range(seg):
            th=i*TAU/seg; ph=phimax(th,line)*u
            t=thick(th,ph)*(1+strand*math.sin(th*13+ph*7)*min(1,ph*2))
            if tex: t+=tex(th,ph)
            if k==rg: t=.0015
            elif k==rg-1: t*=.7
            row.append(head_pt(th,ph,'m',t+.002))
        R.append(row)
    V=[v for r in R for v in r]; F=[]; V.append(head_pt(0,0,'m',thick(0,0)+.002)); top=len(V)-1
    for i in range(seg): F.append([top,i,(i+1)%seg])
    for k in range(rg-1):
        for i in range(seg):
            j=(i+1)%seg; F.append([k*seg+i,(k+1)*seg+i,(k+1)*seg+j,k*seg+j])
    add(part,part,V,F,[m]*len(F),w_head,angle=60)

def curtain(part,prof,a0,thick=.022,seg=20,wave=.004):
    """rideau de cheveux de l'arrière et des côtés ; prof = [(y,rx,rz,cz)] de haut en bas ; a0 = ouverture devant"""
    n=len(prof); out=[];inn=[]
    for k,(y,rx,rz,cz) in enumerate(prof):
        for i in range(seg+1):
            a=a0+(TAU-2*a0)*i/seg; s,c=math.sin(a),math.cos(a)
            w=wave*math.sin(a*11+y*18); tip=(.012*math.sin(i*2.6) if k==n-1 else 0)
            edge=.55 if i in(0,seg) else 1
            out.append(Vector(((rx+w)*s, y+tip, cz+(rz+w)*c)))
            inn.append(Vector(((rx-thick*edge+w)*s, y+tip, cz+(rz-thick*edge+w)*c)))
    V=out+inn; F=[]; N=len(out); w=seg+1
    for k in range(n-1):
        for i in range(seg):
            a,b,c,d=k*w+i,k*w+i+1,(k+1)*w+i+1,(k+1)*w+i
            F.append([a,b,c,d]); F.append([N+d,N+c,N+b,N+a])
        for i in(0,seg):
            a,d=k*w+i,(k+1)*w+i; F.append([a,d,N+d,N+a] if i==0 else [d,a,N+a,N+d])
    for k in(0,n-1):
        for i in range(seg):
            a,b=k*w+i,k*w+i+1; F.append([a,N+a,N+b,b] if k==0 else [b,N+b,N+a,a])
    add(part,part,V,F,['hair']*len(F),w_head,angle=55)

def hairs():
    g=lambda x,s: math.exp(-(x/s)**2)
    front=lambda th:max(0,math.cos(th))
    cap_hair('hair0',lambda th,ph:.012+.012*g(ph,.9)+.028*g(ph-.55,.3)*front(th)**3)
    fr=[(0,.31),(.55,.34),(.95,.40),(1.25,.54),(1.75,.64),(2.3,.72),(PI,.74)]
    cap_hair('hair1',lambda th,ph:.022+.008*g(ph-.7,.4)+.012*g(th-.5,.6),fr,strand=.12)
    curtain('hair1',[(1.80,.128,.140,-.01),(1.74,.156,.158,-.012),(1.68,.160,.160,-.016),(1.62,.156,.156,-.018),(1.575,.138,.136,-.012),(1.565,.118,.116,-.008)],1.05,.032)
    cap_hair('hair2',lambda th,ph:.022+.01*g(ph-.7,.5),fr,strand=.12)
    curtain('hair2',[(1.80,.128,.140,-.01),(1.73,.158,.160,-.014),(1.62,.160,.158,-.022),(1.54,.178,.140,-.045),(1.45,.172,.108,-.078),(1.36,.150,.086,-.092),(1.29,.095,.062,-.10)],1.0,.035)
    cap_hair('hair3',lambda th,ph:.012+.006*g(ph,1),strand=.25)
    ell('hair3',(0,1.90,-.075),(.072,.064,.072),'hair',w_head,14,9)
    tube('hair3',[(math.sin(i*TAU/14)*.052,1.862+math.cos(i*TAU/14)*.012,-.064+math.cos(i*TAU/14)*.052) for i in range(15)],.012,'dark',w_head,5,cap0=False,cap1=False)
    # Crête : côtés ras, mèches dressées
    cap_hair('hair4',lambda th,ph:.001,m='stubble',strand=0)
    for i,ph in enumerate([-.27,-.22,-.16,-.10,-.04,.02,.09,.16,.24,.31,.38]):
        base=head_pt(0 if ph<0 else PI,abs(ph)*PI,'m',-.004)
        h=.05+.055*math.exp(-((ph+.1)/.22)**2)+(.018 if i%2 else 0)
        nr=(base-HC).normalized(); tip=base+(nr+Vector((0,.55,0))).normalized()*h
        side=Vector((.028,0,0)); along=Vector((0,0,1)).cross(nr).cross(nr).normalized()*.03
        V=[base-side,base+along,base+side,base-along,tip]
        add('hair4','hair4',V,[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,3,2,1]],['hair']*5,w_head,angle=30)
    cap_hair('hair5',lambda th,ph:.003,m='stubble',strand=0)
    cap_hair('hair6',lambda th,ph:.018,fr,strand=.2)
    for s in(-1,1):
        ell('hair6',(s*.148,1.775,-.055),(.026,.03,.03),'pink',w_head,10,6)
        tube('hair6',[(s*.14,1.78,-.055),(s*.205,1.775,-.065),(s*.245,1.715,-.07),(s*.25,1.63,-.065),(s*.235,1.545,-.055),(s*.245,1.50,-.045)],[.03,.055,.062,.05,.03,.004],'hair',w_head,9)
    af=[(0,.29),(.6,.33),(1.0,.42),(1.3,.50),(1.7,.60),(2.3,.70),(PI,.74)]
    cap_hair('hair7',lambda th,ph:.082*(1-.25*g(th,.8)*g(ph-.8,.3))+.01,af,seg=32,rg=11,strand=0,
             tex=lambda th,ph:.020*noise.noise(Vector((math.sin(ph)*math.sin(th)*7,math.cos(ph)*7,math.sin(ph)*math.cos(th)*7))))

# ---------- accessoires ----------
def dome(part,c,rx,ry,rz,m,ph1=1.5708,tilt=0.0,seg=20,rg=6,wf=w_head,band=None):
    R=[]
    for k in range(rg,0,-1):
        ph=ph1*k/rg
        r=ring(c[0],c[1]+ry*math.cos(ph),c[2],rx*math.sin(ph),rz*math.sin(ph),seg)
        for v in r: v.y+=(v.z-c[2])*tilt
        R.append(r)
    loft(part,R,(lambda k,i,cc:band if (band and k==0) else m),wf,cap0=False,cap1=True,angle=50)

def accessories():
    p='acc1'
    for s in(-1,1):
        cx,cy,cz=s*.049,1.727,.149
        sq=lambda a,r,k: (cx+r*math.copysign(abs(math.cos(a))**.7,math.cos(a)), cy+k*math.copysign(abs(math.sin(a))**.7,math.sin(a)), cz-.004*abs(math.cos(a)))
        tube(p,[sq(i*TAU/14,.037,.024) for i in range(15)],.0036,'black',w_head,4,cap0=False,cap1=False)
        loft(p,[[Vector(sq(i*TAU/14,.035,.022)) for i in range(14)],[Vector(sq(i*TAU/14,.008,.005))+Vector((0,0,.005)) for i in range(14)]],'dark',w_head,cap0=False,cap1=True)
        tube(p,[(s*.084,1.732,.143),(s*.128,1.733,.095),(s*.14,1.728,0),(s*.137,1.695,-.035)],.0034,'black',w_head,4)
    tube(p,[(-.014,1.732,.152),(0,1.738,.155),(.014,1.732,.152)],.0032,'black',w_head,4)
    p='acc2'
    dome(p,(0,1.772,-.004),.150,.142,.163,'cap',1.6,.10,band='dark')
    R=[]
    for z,w,y in((.10,.120,1.806),(.17,.118,1.800),(.222,.098,1.792),(.250,.055,1.787)):
        R.append([Vector((w*math.cos(a),y+(.008*math.sin(a) if math.sin(a)>0 else .001*math.sin(a)-.006),z-.018*abs(math.cos(a)))) for a in(i*TAU/12 for i in range(12))])
    loft(p,R,'cap',w_head,angle=40)
    ell(p,(0,1.913,-.008),(.016,.008,.016),'cap',w_head,8,4)
    ell(p,(0,1.845,.149),(.03,.026,.008),'shirt',w_head,8,4)
    p='acc3'
    dome(p,(0,1.775,-.012),.153,.165,.170,'beanie',1.62,.22,rg=8)
    tube(p,[(.152*math.sin(a),1.768+.17*math.cos(a)*.22,-.012+.169*math.cos(a)) for a in(i*TAU/24 for i in range(25))],.017,'shirt',w_head,5,cap0=False,cap1=False)
    ell(p,(0,1.955,-.045),(.042,.042,.042),'shirt',w_head,10,7)
    p='acc4'
    arc=[(.158*math.cos(a),1.722+.19*math.sin(a),-.012) for a in(PI*i/14 for i in range(15))]
    tube(p,arc,.013,'dark',w_head,7,flat=1.6)
    for s in(-1,1):
        tube(p,[(s*.132,1.712,-.008),(s*.152,1.712,-.008),(s*.176,1.712,-.008),(s*.182,1.712,-.008)],[.046,.052,.044,.02],'dark',w_head,12)
        tube(p,[(s*.180,1.712,-.008),(s*.186,1.712,-.008)],[.028,.026],'pink',w_head,10)
    p='copcap'
    R=[ring(0,y,z,r,r*1.04,20) for y,r,z in((1.805,.143,-.008),(1.85,.145,-.008),(1.895,.176,.0),(1.915,.172,-.002),(1.925,.11,-.006))]
    loft(p,R,lambda k,i,c:'dark' if k==0 else 'copBlue',w_head,cap0=False,angle=35)
    R=[[Vector((w*math.cos(a),y+.006*math.sin(a),z-.02*abs(math.cos(a)))) for a in(i*TAU/12 for i in range(12))] for z,w,y in((.11,.12,1.812),(.18,.11,1.797),(.215,.07,1.787))]
    loft(p,R,'black',w_head,angle=40)
    ell(p,(0,1.858,.150),(.024,.028,.01),'gold',w_head,8,4)
    # cagoule basse (braquage) : suit le bas du visage
    seg=24; R=[]
    for ph in(.99,.90,.82,.74,.66,.60,.555):
        R.append([head_pt(i*TAU/seg,ph*PI,'m',.009+(.016*math.exp(-((ph-.56)/.06)**2)*max(0,math.cos(i*TAU/seg))**6)) for i in range(seg)])
    loft('mask',R,'dark',w_head,angle=60)
    # sac à dos
    p='bag'
    loft(p,[ring(0,y,z,rx,rz,16,3.2) for y,rx,rz,z in((1.08,.09,.04,-.15),(1.10,.125,.065,-.165),(1.25,.135,.075,-.17),(1.38,.12,.068,-.165),(1.425,.08,.04,-.145))],'bag',w_body,angle=50)
    loft(p,[ring(0,y,-.235,rx,rz,12,3) for y,rx,rz in((1.12,.07,.012),(1.14,.09,.028),(1.23,.088,.028),(1.25,.06,.012))],'dark',w_body)
    for s in(-1,1): tube(p,[(s*.10,1.40,-.14),(s*.12,1.475,-.04),(s*.125,1.455,.075),(s*.135,1.35,.128),(s*.13,1.19,.11),(s*.11,1.11,-.10)],.014,'dark',w_body,5,flat=.5)

for g in('m','f'):
    head_mesh(g); torso(g); decos(g); arms(g); legs(g)
skirt(); shoe(); hairs(); accessories()

# ---------- export ----------
def q(v,s): return max(-32767,min(32767,int(round(v*s))))
def export(objs):
    groups={}; tris=0
    for o,wf in objs:
        me=o.data; me.calc_loop_triangles(); cn=me.corner_normals
        for t in me.loop_triangles:
            name=me.materials[t.material_index].name
            g=groups.setdefault(name,{'map':{},'p':[],'n':[],'i':[],'w':[]}); tris+=1
            for k in range(3):
                v=me.vertices[t.vertices[k]].co; n=cn[t.loops[k]].vector
                b0,b1,w=wf(v)
                key=(q(v.x,10000),q(v.y,10000),q(v.z,10000),int(round(n.x*127)),int(round(n.y*127)),int(round(n.z*127)),b0,b1,int(round(w*255)))
                ix=g['map'].get(key)
                if ix is None:
                    ix=g['map'][key]=len(g['map']); g['p']+=key[:3]; g['n']+=key[3:6]; g['w']+=key[6:]
                g['i'].append(ix)
    b=lambda f,L: base64.b64encode(struct.pack('<%d%s'%(len(L),f),*L)).decode()
    return {n:[b('h',g['p']),b('b',g['n']),b('H',g['i']),b('B',g['w'])] for n,g in groups.items()},tris

data={}; count={}
for name,objs in PARTS.items():
    data[name],count[name]=export(objs)
for n in sorted(count): print(n,count[n],end=' | ')
tot=lambda L: sum(count[n] for n in L)
print('\nhomme en tee-shirt :',tot(['head_m','torso_m','tee_m','hair0'])+2*tot(['armS_m','hand_m','legP_m','shoe']),'triangles')

with open(os.path.join(OUT,'persos.js'),'w') as f:
    f.write("/* généré par tools/personnages.py (Blender) : ne pas modifier à la main */\n'use strict';\nG.PERSOS="+json.dumps({'bones':BONES,'shx':SHX,'hipx':HIPX,'parts':data},separators=(',',':'))+";\n")
print('persos.js',os.path.getsize(os.path.join(OUT,'persos.js')),'octets')
