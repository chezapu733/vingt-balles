"""Allège la voiture « CarConcept » et l'exporte vers sport.js (remplace la Nyx Fauve GT).
Source : KhronosGroup glTF-Sample-Assets « CarConcept », par Eric Chadwick (Darmstadt Graphics Group), CC BY 4.0.
Logos, emblème, plaque et textures retirés ; maillage allégé ; matériaux remplacés par ceux du jeu.
Lancer : python -I tools/sport.py chemin/CarConcept.glb   (module bpy)"""
import bpy, bmesh, math, os, sys, json, base64, struct
from mathutils import Vector, Matrix
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..')
SRC=os.path.abspath([a for a in sys.argv[1:] if a.endswith('.glb')][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
SCN=bpy.context.scene
bpy.context.view_layer.update()

DROP=('Emblem','License','Engine','Pedal','Wipers','BrakePad','Axles','InteriorCage','SeatsFrame2','UnderSide','Floormats')
def matname(o,i):
    m=o.data.materials[i] if i<len(o.data.materials) else None
    return m.name if m else '?'
def kind(obj,m):
    """matériau d'origine -> matériau du jeu"""
    if m.startswith('Paint 1'): return 'paint'
    if m.startswith('Paint 2'): return 'paint2'
    if m=='Glass': return 'glass'
    if m=='Headlight': return 'lightF'
    if m=='Brakelight': return 'lightR'
    if m=='Signallight': return 'amber'
    if m in('Mirror','Hardware','Disc'): return 'chrome'
    if m=='Interior 3 Carmine': return 'seat'
    if m in('Interior 1','Interior 2','Floormat','Panel Sides','Dashboard'): return 'interior'
    if m in('Rim2',): return 'chrome'
    if m=='Rim1': return 'rimDark'
    if m.startswith('Tire'): return 'tire'
    return 'black'

def world_bm(o,want=None):
    """copie du maillage en coordonnées du monde, faces étiquetées par matériau du jeu"""
    me=o.data; V=[o.matrix_world@v.co for v in me.vertices]
    flip=o.matrix_world.determinant()<0
    F=[]
    for p in me.polygons:
        k=kind(o.name,matname(o,p.material_index))
        vs=list(p.vertices)
        if flip: vs=vs[::-1]
        F.append((k,vs))
    return V,F

GROUPS={}   # (ensemble, matériau) -> [sommets, faces]
def put(group,V,F):
    idx={}
    for k,vs in F:
        g=GROUPS.setdefault((group,k),[[],[],{}])
        out=[]
        for i in vs:
            key=(id(V),i)
            if key not in g[2]: g[2][key]=len(g[0]); g[0].append(V[i])
            out.append(g[2][key])
        g[1].append(out)

wheel_objs=[]; keep=[]
def chain(o):
    while o:
        yield o.name; o=o.parent
for o in list(SCN.objects):
    if o.type!='MESH': continue
    names=list(chain(o))
    if any(d.lower() in o.name.lower() for d in DROP): continue
    wh=next((n for n in names if n.startswith('Wheel') and n[:-1] in('WheelFront','WheelRear')),None)
    V,F=world_bm(o); keep.append(V)
    if wh:
        wheel_objs.append((wh,o.name,V,F))
    else:
        inside=any(n.startswith('Interior') for n in names[:1])
        put('int' if inside else 'ext',V,F)

# roue : celle de l'avant qui se trouve à x<0 dans Blender (x>0 dans le jeu)
centers={}
for wh,n,V,F in wheel_objs:
    if any(k=='tire' for k,_ in F):
        c=sum(V,Vector())/len(V); lo=Vector([min(v[i] for v in V) for i in range(3)]); hi=Vector([max(v[i] for v in V) for i in range(3)])
        centers[wh]=((lo+hi)/2,(hi.z-lo.z)/2,hi.x-lo.x)
pick=next(w for w,(c,r,wd) in centers.items() if 'Front' in w and c.x>0)
C0,R0,WW0=centers[pick]
for wh,n,V,F in wheel_objs:
    if wh==pick:
        V2=[v-C0 for v in V]; keep.append(V2); put('wheel',V2,F)
print('roues',{w:(tuple(round(a,3) for a in c),round(r,3)) for w,(c,r,_) in centers.items()})

# cible en triangles par ensemble/matériau
TARGET={('ext','paint'):9000,('ext','paint2'):4000,('ext','black'):4200,('ext','glass'):1700,('ext','chrome'):700,
 ('ext','lightF'):200,('ext','lightR'):200,('ext','amber'):100,('ext','seat'):1600,('ext','interior'):1800,
 ('int','black'):2200,('int','seat'):1800,('int','interior'):1500,('int','chrome'):300,('int','paint2'):200,
 ('wheel','chrome'):1500,('wheel','rimDark'):900,('wheel','tire'):600,('wheel','black'):300}
def simplify(name,V,F,target):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F)
    bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0012)
    bmesh.ops.triangulate(bm,faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); SCN.collection.objects.link(o)
    n=len(me.polygons)
    if n>target:
        m=o.modifiers.new('d','DECIMATE'); m.ratio=target/n; m.use_collapse_triangulate=True
    dg=bpy.context.evaluated_depsgraph_get()
    new=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg); o.modifiers.clear(); o.data=new
    for p in new.polygons: p.use_smooth=True
    new.set_sharp_from_angle(angle=math.radians(42))
    return o

# échelle : longueur 4,5 m, roues posées au sol
allv=[v for (g,k),(V,F,_) in GROUPS.items() if g=='ext' for v in V]
L=max(v.y for v in allv)-min(v.y for v in allv); ymid=(max(v.y for v in allv)+min(v.y for v in allv))/2
S=4.55/L
ground=min(c.z-r for c,r,_ in centers.values())
def togame(v,wheel=False):   # l'avant de la voiture est en -y dans Blender
    if wheel: return Vector((v.x*S,v.z*S,-v.y*S))
    return Vector((v.x*S,(v.z-ground)*S,-(v.y-ymid)*S))

def q(v,s): return max(-32767,min(32767,int(round(v*s))))
def export(objs,wheel=False):
    out={}; tris=0
    for name,o in objs:
        me=o.data; me.calc_loop_triangles(); cn=me.corner_normals
        g={'map':{},'p':[],'n':[],'i':[]}
        for t in me.loop_triangles:
            for k in (0,1,2):
                v=togame(me.vertices[t.vertices[k]].co,wheel); n=cn[t.loops[k]].vector
                n=Vector((n.x,n.z,-n.y))
                key=(q(v.x,1000),q(v.y,1000),q(v.z,1000),q(n.x,127),q(n.y,127),q(n.z,127))
                ix=g['map'].get(key)
                if ix is None:
                    ix=g['map'][key]=len(g['map']); g['p']+=key[:3]; g['n']+=key[3:]
                g['i'].append(ix)
        assert len(g['map'])<65536
        tris+=len(g['i'])//3
        out[name]=[base64.b64encode(struct.pack('<%dh'%len(g['p']),*g['p'])).decode(),
                   base64.b64encode(struct.pack('<%db'%len(g['n']),*g['n'])).decode(),
                   base64.b64encode(struct.pack('<%dH'%len(g['i']),*g['i'])).decode()]
    return out,tris
# le passage (x,y,z)->(x,z,-y) conserve l'orientation des faces
res={}; body={}; wheel={}
merged={}
for (g,k),(V,F,_) in GROUPS.items():
    o=simplify(g+'_'+k,V,F,TARGET.get((g,k),400))
    merged.setdefault(('wheel' if g=='wheel' else 'body',k),[]).append(o)
    print(g,k,len(F),'->',len(o.data.polygons))
def join(objs):
    if len(objs)==1: return objs[0]
    V=[];F=[];sharp=[]
    for o in objs:
        n=len(V); V+=[v.co.copy() for v in o.data.vertices]; F+=[[n+i for i in p.vertices] for p in o.data.polygons]
    me=bpy.data.meshes.new('j'); me.from_pydata([tuple(v) for v in V],[],F)
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(42))
    o=bpy.data.objects.new('j',me); SCN.collection.objects.link(o); return o
# soubassement : sans lui, on voit la route à travers la voiture (le dessous d'origine a été retiré)
def slab(x,y0,y1,z0,z1):
    P=[Vector((gx/S,ymid-gz/S,gy/S+ground)) for gz in(z0,z1) for gy in(y0,y1) for gx in(-x,x)]
    F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new('s'); me.from_pydata([tuple(v) for v in P],[],F)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(42))
    o=bpy.data.objects.new('s',me); SCN.collection.objects.link(o); return o
merged.setdefault(('body','black'),[]).extend([slab(.80,.20,.46,-1.14,.84),slab(.62,.26,.56,-2.0,1.72)])
bodyd,t1=export([(k,join(v)) for (s,k),v in merged.items() if s=='body'])
wheeld,t2=export([(k,join(v)) for (s,k),v in merged.items() if s=='wheel'],True)
verts=[togame(v) for v in allv]
pos=[togame(c) for c,r,_ in centers.values()]
xw=max(abs(p.x) for p in pos); r=R0*S
wheels=[]
for front in(1,0):
    zs=[p.z for p,(n,_) in zip(pos,centers.items()) if ('Front' in n)==bool(front)]
    for sx in(-1,1): wheels.append([round(sx*xw,3),round(r,3),round(zs[0],3),front])
roof=max(v.y for v in verts)
meta={'roof':round(roof,3),'w':2.05,'l':4.55,'y0':round(.16*S,3),'seat':[-.36,.02,-.25],'wheels':wheels,'r':round(r,3),'body':bodyd,'wheel':wheeld}
with open(os.path.join(OUT,'sport.js'),'w') as f:
    f.write("/* généré par tools/sport.py : ne pas modifier à la main.\n   D'après « CarConcept » (KhronosGroup glTF-Sample-Assets) par Eric Chadwick, Darmstadt Graphics Group, CC BY 4.0 ;\n   modifié : allégé, logos et plaque retirés, matériaux remplacés. */\n'use strict';\nG.MODELS.fauve="+json.dumps(meta,separators=(',',':'))+";\n")
print('triangles carrosserie',t1,'roue',t2,'total',t1+4*t2,'dimensions l',L*S,'h',roof,'roues',wheels)
print('sport.js',os.path.getsize(os.path.join(OUT,'sport.js')),'octets')
