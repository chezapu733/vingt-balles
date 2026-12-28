"""Modélise les voitures de 20 Balles dans Blender et les exporte vers models.js (et voitures.blend).
Coordonnées du jeu : x = largeur, y = hauteur, z = avant.
Lancer : python tools/voitures.py   (module bpy)  ou  blender -b -P tools/voitures.py"""
import bpy, bmesh, math, os, json, base64, struct
from mathutils import Vector, Matrix
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
bpy.ops.wm.read_factory_settings(use_empty=True)
SCN=bpy.context.scene
# matériaux : le nom indique au jeu comment le peindre
MATS={'paint':(.8,.1,.1),'paintDark':(.4,.05,.05),'black':(.012,.013,.018),'tire':(.008,.008,.01),'chrome':(.62,.65,.74),
 'rimDark':(.05,.06,.1),'glass':(.012,.025,.06),'white':(.85,.86,.9),'lightF':(1,.92,.65),'lightR':(1,.03,.08),'amber':(1,.45,.02),'neon':(.02,.8,1)}
M={}
for n,c in MATS.items():
    m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    if b:
        b.inputs['Base Color'].default_value=(*c,1)
        b.inputs['Roughness'].default_value={'glass':.05,'chrome':.2,'paint':.25,'paintDark':.3,'tire':.9}.get(n,.5)
        if n in('chrome',): b.inputs['Metallic'].default_value=1
    M[n]=m

def obj(name,bm,mats):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for n in mats: me.materials.append(M[n])
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o); return o

def bake(o):
    """applique les modificateurs"""
    dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg)
    old=o.data; o.modifiers.clear(); o.data=me; bpy.data.meshes.remove(old); return o

def smooth(o,angle=38):
    me=o.data
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(angle))

def bevel(o,w,seg=2,angle=30):
    m=o.modifiers.new('b','BEVEL'); m.width=w; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(angle); m.harden_normals=False
    return bake(o)

def prism(name,prof,width,mat,taper=None):
    """profil de côté [(z,y)...] extrudé sur la largeur ; taper(z,y) = facteur de largeur"""
    bm=bmesh.new(); sides=[]
    for sx in(-1,1):
        sides.append([bm.verts.new((sx*width/2*(taper(z,y) if taper else 1),y,z)) for z,y in prof])
    a,b=sides; n=len(prof)
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(n):
        j=(i+1)%n; bm.faces.new((a[i],b[i],b[j],a[j]))
    return obj(name,bm,[mat])

def box(name,c,s,mat,b=0,rx=0,ry=0,rz=0,seg=2):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(rz,4,'Z'),verts=bm.verts)
    o=obj(name,bm,[mat])
    return bevel(o,b,seg) if b else o

def cyl(name,c,r,depth,mat,seg=24,axis='x',b=0,r2=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=depth)
    rot={'x':Matrix.Rotation(math.pi/2,4,'Y'),'y':Matrix.Rotation(math.pi/2,4,'X'),'z':Matrix.Identity(4)}[axis]
    bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@rot,verts=bm.verts)
    o=obj(name,bm,[mat])
    return bevel(o,b,2,40) if b else o

def cut(o,cutter):
    m=o.modifiers.new('c','BOOLEAN'); m.object=cutter; m.operation='DIFFERENCE'; m.solver='EXACT'
    try: m.material_mode='TRANSFER'
    except Exception: pass
    bake(o); bpy.data.objects.remove(cutter)

def wheel(name,r,w,spokes,rim='chrome'):
    """roue centrée sur l'origine, axe x, face visible vers +x"""
    parts=[]
    bm=bmesh.new(); N=28
    prof=[(-w/2,r*.66),(-w/2,r*.9),(-w*.36,r*.99),(-w*.2,r),(w*.2,r),(w*.36,r*.99),(w/2,r*.9),(w/2,r*.66)]
    rings=[[bm.verts.new((x,rr*math.cos(i*math.tau/N),rr*math.sin(i*math.tau/N))) for i in range(N)] for x,rr in prof]
    for k in range(len(prof)-1):
        for i in range(N):
            j=(i+1)%N; bm.faces.new((rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j]))
    parts.append(obj(name+'t',bm,['tire']))
    parts.append(cyl(name+'d',(0,0,0),r*.67,w*.55,'rimDark',24))
    # jante : anneau, rayons, moyeu
    bm=bmesh.new(); N=24
    pr=[(w*.3,r*.67),(w*.5,r*.67),(w*.53,r*.6),(w*.34,r*.55)]
    rings=[[bm.verts.new((x,rr*math.cos(i*math.tau/N),rr*math.sin(i*math.tau/N))) for i in range(N)] for x,rr in pr]
    for k in range(len(pr)-1):
        for i in range(N):
            j=(i+1)%N; bm.faces.new((rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j]))
    parts.append(obj(name+'r',bm,[rim]))
    for i in range(spokes):
        a=i*math.tau/spokes
        parts.append(box(name+'s',(w*.42,math.cos(a)*r*.34,math.sin(a)*r*.34),(w*.1,r*.5,r*(.2 if spokes<6 else .11)),rim,r*.025,rx=a,seg=1))
    parts.append(cyl(name+'h',(w*.45,0,0),r*.15,w*.18,rim,12,b=r*.03))
    return join(name,parts)

def join(name,parts):
    bm=bmesh.new(); names=[]
    for o in parts:
        me=o.data.copy()
        remap=[]
        for m in me.materials:
            if m.name not in names: names.append(m.name)
            remap.append(names.index(m.name))
        if not o.data.polygons: continue
        for p in me.polygons: p.material_index=remap[p.material_index] if p.material_index<len(remap) else 0
        me.transform(o.matrix_world)
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for n in names: me.materials.append(M[n])
    for o in parts: bpy.data.objects.remove(o)
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o); return o

def lerp(a,b,t): return a+(b-a)*t
def interp(pts,z):
    """y du contour (liste de (z,y) triée par z)"""
    if z<=pts[0][0]: return pts[0][1]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if a<=z<=c: return lerp(b,d,(z-a)/((c-a) or 1))
    return pts[-1][1]

def car(id,S):
    L=S['l']/2; W=S['w']/2; r=S['r']; ww=S['ww']; y0=S['y0']; axF,axR=S['axles']
    top=S['top']        # dessus de la carrosserie, de l'arrière (-L) vers l'avant (+L)
    nose=S.get('nose',.86); tail=S.get('tail',.92)
    def taper(z,y):
        u=z/L; f=1.0
        if u>.55: f=lerp(1,nose,((u-.55)/.45)**2)
        if u<-.6: f=lerp(1,tail,((-u-.6)/.4)**2)
        if y<y0+.12: f*=.955
        return f
    # caisse : profil échantillonné pour que le nez se resserre en douceur
    zs=sorted(set([z for z,_ in top]+[-L+i*(2*L)/18 for i in range(19)]))
    prof=[(z,interp(top,z)) for z in zs]+[(L,y0+.14),(L-.16,y0)]+[(z,y0) for z in reversed(zs[1:-1])]+[(-L+.16,y0),(-L,y0+.14)]
    body=prism(id+'_body',prof,2*W,'paint',taper)
    bevel(body,S.get('bev',.11),3,32)
    for z in(axF,axR):
        for sx in(-1,1):
            cut(body,cyl('arche',(sx*(W-.12),r,z),r*1.17,.62,'black',24))
    zz=[v.co.z for v in body.data.vertices]; yy=[v.co.y for v in body.data.vertices]
    assert len(body.data.polygons)>60 and max(zz)-min(zz)>2*L-.2 and max(yy)>S['r']*2.2, id+' : carrosserie abîmée par les passages de roues'
    parts=[body]
    # habitacle
    g=S['glass']       # [(z,y)] pied arrière, haut arrière, haut avant, pied avant
    (zr,yr),(zrt,yrt),(zft,yft),(zf,yf)=g
    gw=2*W*S.get('gw',.92); tw=2*W*S.get('tw',.76)
    roofY=max(yrt,yft)
    def gt(z,y): return lerp(1,tw/gw,max(0,min(1,(y-min(yr,yf))/(roofY-min(yr,yf)))))
    gl=prism(id+'_vitres',[(zr,yr-.08),(zrt,yrt),(zft,yft),(zf,yf-.08)],gw,'glass',gt)
    bevel(gl,.07,2,28); parts.append(gl)
    # toit
    mid=(zrt+zft)/2
    parts.append(prism(id+'_toit',[(zrt-.02,yrt-.035),(zrt+.05,yrt+.04),(mid,max(yrt,yft)+.065),(zft-.06,yft+.04),(zft+.02,yft-.035)],tw*1.015,'paint'))
    bevel(parts[-1],.03,2,35)
    def bar(a,b,th,mat,wd=.05):
        d=Vector(b)-Vector(a); c=(Vector(a)+Vector(b))/2
        q=Vector((0,0,1)).rotation_difference(d.normalized())
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(wd,th,d.length),verts=bm.verts)
        bmesh.ops.transform(bm,matrix=Matrix.Translation(c)@q.to_matrix().to_4x4(),verts=bm.verts)
        return obj('montant',bm,[mat])
    ox=.012
    for sx in(-1,1):
        P=lambda z,y:(sx*(gw/2*gt(z,y)+ox),y,z)
        parts.append(bar(P(zf-.02,yf),P(zft,yft-.02),.07,'paint'))
        parts.append(bar(P(zr+.02,yr),P(zrt,yrt-.02),.11 if not S.get('van') else .16,'paint'))
        for zp in S.get('pillars',[mid]):
            parts.append(bar(P(zp,min(interp(top,zp),yf)-.02),P(zp,roofY-.02),.085,'black',.035))
        parts.append(bar(P(zr,yr),P(zf,yf),.035,'chrome' if S.get('chrome') else 'black',.03))
    if S.get('van'):   # flanc arrière tôlé
        parts.append(prism(id+'_tole',[(zr-.01,yr-.05),(zrt,yrt-.005),(S['van'],yrt),(S['van'],yr-.05)],gw*1.012,'paint',gt))
        bevel(parts[-1],.04,2,30)
    by=lambda z:interp(top,z)
    fy=y0+(by(L*.93)-y0)*.68; ry=y0+(by(-L*.93)-y0)*.68
    nx=W*nose*(.9 if nose<1 else 1)
    # face avant et arrière
    parts.append(box(id+'pcF',(0,y0+.1,L-.04),(2*W*nose*.93,.2,.18),'black',.06))
    parts.append(box(id+'pcR',(0,y0+.1,-L+.04),(2*W*tail*.93,.2,.18),'black',.06))
    parts.append(box(id+'cal',(0,y0+.25,L+.0),(W*.85,.14,.06),'black',.02))
    for i in range(3): parts.append(box('lame',(0,y0+.21+i*.04,L+.035),(W*.8,.012,.012),'chrome'))
    parts.append(box(id+'plaqueR',(0,y0+.27,-L-.015),(.5,.12,.03),'white',.012))
    parts.append(box(id+'plaqueF',(0,y0+.08,L+.07),(.46,.11,.02),'white',.008))
    for sx in(-1,1):
        if S.get('round'):
            parts.append(cyl('phare_c',(sx*nx*.68,fy,L-.045),.13,.09,'chrome',18,'z',.015))
            parts.append(cyl('phare',(sx*nx*.68,fy,L-.005),.1,.04,'lightF',18,'z',.012))
        else:
            parts.append(box('phare_c',(sx*nx*.66,fy,L-.05),(W*.5,S.get('lh',.13)+.04,.11),'black',.03,ry=sx*.18))
            parts.append(box('phare',(sx*nx*.66,fy,L-.008),(W*.42,S.get('lh',.13),.045),'lightF',.018,ry=sx*.18))
        parts.append(box('clign',(sx*nx*.93,fy-.01,L-.085),(.08,.06,.07),'amber',.015,ry=sx*.35))
        parts.append(box('feu',(sx*W*tail*.66,ry,-L+.0),(W*.46,.11,.055),'lightR',.02))
        parts.append(cyl('echap',(sx*W*.5,y0+.03,-L+.0),.055,.16,'chrome',12,'z'))
        # rétroviseurs
        mz=zf-.16; my=yf+.07
        parts.append(box('retro_b',(sx*(W-.02),my-.045,mz),(.18,.04,.07),'black',.012))
        parts.append(box('retro',(sx*(W+.1),my,mz),(.12,.12,.2),'paint',.045))
        parts.append(box('retro_m',(sx*(W+.1),my,mz-.103),(.09,.085,.012),'glass'))
        # portières et poignées
        for zd in S.get('doors',[(zf+zr)/2,zf-.05]):
            parts.append(box('joint',(sx*(W*taper(zd,1)+.001),(y0+by(zd))/2+.02,zd),(.012,by(zd)-y0-.2,.014),'paintDark'))
            parts.append(box('poignee',(sx*(W+.008),by(zd)-.15,zd-.2),(.028,.035,.15),'chrome',.008))
        # bas de caisse et élargisseurs
        parts.append(box('bas',(sx*(W-.055),y0+.06,(axF+axR)/2),(.14,.15,axF-axR-2*r*1.2),S.get('skirt','black'),.04))
        for z in(axF,axR):
            bm=bmesh.new(); N=16; rings=[]
            for rr,x in((r*1.17,W-.06),(r*1.19,W+.022),(r*1.3,W+.018),(r*1.33,W-.06)):
                rings.append([bm.verts.new((sx*x,r+math.sin(i*math.pi/N)*rr,z+math.cos(i*math.pi/N)*rr)) for i in range(N+1)])
            for k in range(3):
                for i in range(N): bm.faces.new((rings[k][i],rings[k+1][i],rings[k+1][i+1],rings[k][i+1]))
            parts.append(obj('aile',bm,[S.get('arch','black')]))
    if S.get('wing'):
        h,c=S['wing']; z=-L+.3
        parts.append(box('aileron',(0,by(z)+h,z),(2*W*.96,.05,.36),c,.02,rx=-.09))
        for sx in(-1,1):
            parts.append(box('pied',(sx*W*.55,by(z)+h/2,z+.03),(.07,h+.04,.14),'black',.015))
            parts.append(box('derive',(sx*W*.95,by(z)+h,z),(.035,.17,.4),c,.012))
        parts.append(box('diff',(0,y0+.02,-L+.1),(W*1.3,.1,.28),'black',.02))
        for sx in(-1,0,1): parts.append(box('lame',(sx*W*.35,y0-.02,-L+.06),(.025,.1,.24),'black'))
        parts.append(box('splitter',(0,y0-.02,L-.1),(2*W*nose*.96,.035,.34),'black',.012))
        for sx in(-1,1):
            parts.append(box('prise',(sx*(W-.01),y0+.3,axR+r*1.55),(.08,.2,.5),'black',.035))
    if S.get('neon'):
        for sx in(-1,1):
            parts.append(box('neon',(sx*(W-.02),y0-.015,(axF+axR)/2),(.035,.035,axF-axR-2*r*1.15),'neon'))
            for za,zb in((1.25,1.75),(1.75,2.06)):parts.append(bar((sx*W*.5,by(za)+.008,za),(sx*W*.5,by(zb)+.008,zb),.02,'neon',.035))
        parts.append(box('neon_r',(0,ry+.11,-L-.005),(W*1.7,.028,.03),'neon'))
    if S.get('suv'):
        for sx in(-1,1):
            parts.append(box('rail',(sx*tw*.42,roofY+.14,mid),(.06,.06,(zft-zrt)*.95),'chrome',.022))
            for zz in(zrt+.15,zft-.15): parts.append(box('pied_rail',(sx*tw*.42,roofY+.085,zz),(.06,.09,.1),'black',.015))
            parts.append(box('marche',(sx*(W+.04),y0-.02,(axF+axR)/2),(.22,.07,axF-axR-2*r*1.1),'black',.025))
            parts.append(box('pare_v',(sx*.34,y0+.3,L+.1),(.07,.46,.07),'chrome',.028))
        for yy in(y0+.2,y0+.5): parts.append(box('pare_h',(0,yy,L+.1),(1.3,.07,.07),'chrome',.028))
        parts.append(cyl('secours',(0,y0+.6,-L-.14),r*.9,.24,'tire',22,'z',.07))
        parts.append(cyl('secours_j',(0,y0+.6,-L-.27),r*.45,.04,'chrome',18,'z',.012))
        for x in(-.45,-.15,.15,.45): parts.append(box('barre',(x*tw/1.6,roofY+.17,mid),(.05,.04,(zft-zrt)*.8),'black'))
    for o in parts:
        if o.name.startswith(id+'_body'): pass
    full=join(id,parts); smooth(full,36)
    wh=wheel(id+'_roue',r,ww,S.get('spokes',5),S.get('rim','chrome')); smooth(wh,40)
    meta={'roof':round(roofY+.065,3),'w':2*W,'l':2*L,'y0':y0,'seat':[0,y0,round(mid,2)],
          'wheels':[[sx*(W-ww/2+.015),r,z,1 if z==axF else 0] for z in(axF,axR) for sx in(-1,1)],'r':r}
    return full,wh,meta

CARS={
 'puce':dict(l=3.3,w=1.7,r=.34,ww=.24,y0=.3,axles=(1.13,-1.13),round=1,spokes=5,bev=.17,nose=.84,tail=.9,gw=.93,tw=.8,
   top=[(-1.65,.95),(-1.45,1.07),(.4,1.08),(.85,1.02),(1.45,.86),(1.65,.66)],
   glass=[(-1.5,1.04),(-1.24,1.7),(.22,1.72),(.8,1.05)],doors=[-.45,.62],pillars=[-.45]),
 'cargo':dict(l=4.9,w=2.0,r=.39,ww=.28,y0=.36,axles=(1.7,-1.55),bev=.13,nose=.9,tail=1,gw=.97,tw=.9,van=.55,lh=.17,rim='chrome',spokes=8,
   top=[(-2.45,1.3),(1.5,1.34),(2.2,1.16),(2.45,.9)],
   glass=[(-2.4,1.3),(-2.36,2.34),(1.0,2.34),(1.75,1.31)],doors=[.55,1.55,-.9],pillars=[.55]),
 'ampere':dict(l=4.5,w=1.9,r=.36,ww=.27,y0=.3,axles=(1.45,-1.4),chrome=1,bev=.14,nose=.82,tail=.9,tw=.74,spokes=10,
   top=[(-2.25,.94),(-2.0,1.03),(-1.35,1.05),(.75,1.0),(1.6,.86),(2.05,.73),(2.25,.58)],
   glass=[(-1.55,1.01),(-.85,1.56),(.2,1.57),(1.05,.98)],doors=[-.55,.55],pillars=[-.3]),
 'bison':dict(l=4.7,w=2.15,r=.5,ww=.4,y0=.55,axles=(1.55,-1.5),suv=1,bev=.09,nose=.93,tail=.97,tw=.86,gw=.93,lh=.15,spokes=6,rim='rimDark',arch='black',
   top=[(-2.35,1.45),(.55,1.47),(1.0,1.4),(2.2,1.3),(2.35,1.05)],
   glass=[(-2.25,1.44),(-2.1,2.24),(.25,2.26),(.95,1.45)],doors=[-.5,.65],pillars=[-.5,-1.45]),
 'fauve':dict(l=4.5,w=2.0,r=.36,ww=.33,y0=.22,axles=(1.45,-1.38),wing=(.24,'black'),bev=.12,nose=.76,tail=.94,tw=.68,gw=.86,lh=.09,spokes=5,rim='chrome',skirt='black',
   top=[(-2.25,.86),(-2.05,.93),(-1.2,.9),(.6,.83),(1.15,.87),(1.6,.87),(2.0,.66),(2.25,.42)],
   glass=[(-1.4,.89),(-.6,1.28),(.05,1.29),(1.0,.77)],doors=[-.45,.55],pillars=[-.62]),
 'raijin':dict(l=4.7,w=2.1,r=.36,ww=.36,y0=.2,axles=(1.55,-1.45),wing=(.3,'paintDark'),neon=1,bev=.07,nose=.66,tail=.95,tw=.62,gw=.82,lh=.055,spokes=7,rim='rimDark',skirt='paintDark',arch='paintDark',
   top=[(-2.35,.9),(-2.0,.94),(-1.25,.88),(-.4,.76),(.7,.76),(1.2,.85),(1.75,.85),(2.08,.62),(2.35,.36)],
   glass=[(-1.1,.82),(-.35,1.18),(.2,1.17),(1.35,.68)],doors=[-.3,.75],pillars=[-.5]),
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
            key=(q(v.x,1000),q(v.y,1000),q(v.z,1000),int(round(n.x*127)),int(round(n.y*127)),int(round(n.z*127)))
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
    print(id,'triangles carrosserie',t1,'roue',t2)
    # mise en scène du fichier .blend : roues en place, Z vers le haut
    root=bpy.data.objects.new(id+'_voiture',None); SCN.collection.objects.link(root)
    root.location=(x,0,0); root.rotation_euler=(math.pi/2,0,0); x+=3.4
    body.parent=root
    for i,(wx,wy,wz,_) in enumerate(meta['wheels']):
        o=wh if i==0 else wh.copy()
        if i: SCN.collection.objects.link(o)
        o.location=(wx,wy,wz); o.parent=root
        if wx<0: o.rotation_euler=(0,math.pi,0)

with open(os.path.join(OUT,'models.js'),'w') as f:
    f.write("/* généré par tools/voitures.py (Blender) : ne pas modifier à la main */\n'use strict';\nG.MODELS="+json.dumps(data,separators=(',',':'))+";\n")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'voitures.blend'),compress=True)
print('models.js',os.path.getsize(os.path.join(OUT,'models.js')),'octets')
