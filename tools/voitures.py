"""Modélise les voitures de 20 Balles dans Blender et les exporte vers models.js (et voitures.blend).
Coordonnées du jeu : x = largeur, y = hauteur, z = avant.
  voiture_outils.py : surfaces, découpes exactes, lofts ; voiture_modele.py : coque, optiques, habitacle, roues ;
  voitures_fiches.py : les cotes de chaque voiture, relevées d'après des photos (SOURCES_voitures.md).
Deux niveaux de détail par voiture : fin (joueur et voitures proches) et allégé (trafic lointain, voitures garées).
Lancer : python tools/voitures.py [ids...]  (module bpy)  ou  blender -b -P tools/voitures.py"""
import os, sys, json, base64, struct, math, time
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..'); sys.path.insert(0,HERE)
import bpy
from voiture_modele import *
from voitures_fiches import FICHES

def q(v,s): return max(-32767,min(32767,int(round(v*s))))
def export(tris):
    """triangles groupés par matière : positions en mm (int16), normales int8, indices (uint16)"""
    groups={}
    for t in tris:
        a,b,c,m=t
        g=groups.setdefault(m,{'map':{},'p':[],'n':[],'i':[]})
        ix=[]
        for v in(a,b,c):
            key=(q(v[0],1000),q(v[1],1000),q(v[2],1000),q(v[3],127),q(v[4],127),q(v[5],127))
            k=g['map'].get(key)
            if k is None:
                k=g['map'][key]=len(g['map']); g['p']+=key[:3]; g['n']+=key[3:]
            ix.append(k)
        if len({tuple(g['p'][3*i:3*i+3]) for i in ix})==3: g['i']+=ix
    out={}; n=0
    for name,g in groups.items():
        assert len(g['map'])<65536,(name,len(g['map']))
        n+=len(g['i'])//3
        out[name]=[base64.b64encode(struct.pack('<%dh'%len(g['p']),*g['p'])).decode(),
                   base64.b64encode(struct.pack('<%db'%len(g['n']),*g['n'])).decode(),
                   base64.b64encode(struct.pack('<%dH'%len(g['i']),*g['i'])).decode()]
    return out,n

# couleurs d'aperçu pour le fichier .blend
APERCU={'paint':(.6,.05,.05),'gloss':(.01,.01,.012),'black':(.02,.02,.022),'gap':(.004,.004,.004),'tire':(.01,.01,.01),'chrome':(.6,.62,.66),
 'alu':(.35,.37,.4),'chromeSombre':(.12,.13,.15),'rimDark':(.06,.065,.08),'disc':(.25,.25,.27),'glass':(.05,.09,.13),'vitre':(.03,.05,.08),'lens':(.6,.65,.7),
 'lightF':(1,.95,.8),'lightR':(1,.04,.08),'lensR':(.35,.01,.02),'amber':(1,.4,.02),'seat':(.06,.035,.025),'leather':(.02,.02,.022),'interior':(.025,.025,.03)}
def objet(name,tris,scene):
    V={};F=[];Mt=[];mats=[]
    for a,b,c,m in tris:
        f=[]
        for v in(a,b,c):
            k=tuple(round(x,4) for x in v)
            if k not in V: V[k]=len(V)
            f.append(V[k])
        if len(set(f))<3: continue
        if m not in mats: mats.append(m)
        F.append(f); Mt.append(mats.index(m))
    keys=list(V)
    me=bpy.data.meshes.new(name); me.from_pydata([k[:3] for k in keys],[],F)
    for m in mats:
        M=bpy.data.materials.get(m) or bpy.data.materials.new(m)
        c=APERCU.get(m,(.5,.5,.5)); M.diffuse_color=(*c,1); me.materials.append(M)
    for p,mi in zip(me.polygons,Mt): p.material_index=mi; p.use_smooth=True
    me.normals_split_custom_set_from_vertices([k[3:] for k in keys])
    o=bpy.data.objects.new(name,me); scene.collection.objects.link(o); return o

def construire(id):
    S=FICHES[id]()
    t0=time.time()
    caisse,police,taxi=voiture(S,False)
    roue_=roue(S['r'],S['ww'],S['roue'],False)
    caisseL,_,_=voiture(S,True)
    roueL=roue(S['r'],S['ww'],S['roue'],True)
    W=S['w']/2; r=S['r']; ww=S['ww']
    voie=S.get('voie',W-ww/2-.02)
    roues=[[sx*voie,r,z,1 if z==S['axles'][0] else 0] for z in S['axles'] for sx in(-1,1)]
    # allégé : roues fondues dans la caisse
    for sx,y,z,_ in roues:
        w_=roueL if sx>0 else transforme(roueL,rotY(math.pi))
        caisseL+=bouge(w_,(sx,y,z))
    roof=max(v[1] for t in caisse for v in t[:3] if abs(v[0])<.35 and -.9<v[2]<.6)
    if S.get('roof'): roof=S['roof']
    # hauteur du toit à l'endroit de la rampe de police et du lumineux de taxi
    gyro=max((v[1] for t in caisse for v in t[:3] if abs(v[0])<.5 and abs(v[2]+.2)<.2),default=roof)
    hab=S['hab']
    meta={'roof':round(roof,3),'gyro':round(gyro,3),'w':S['w'],'l':S['l'],'y0':round(hab['sol'],3),'seat':[0,round(hab['sol'],3),round(hab['siege'],2)],
          'wheels':[[round(a,3),round(b,3),round(c,3),d] for a,b,c,d in roues],'r':r}
    meta['body'],t1=export(caisse); meta['wheel'],t2=export(roue_); meta['lod'],t3=export(caisseL)
    if police: meta['police'],_=export(police)
    if taxi: meta['taxi'],_=export(taxi)
    print(f'{id}: caisse {t1}, roue {t2}, total proche {t1+4*t2}, allégé {t3} triangles ({time.time()-t0:.1f} s)',flush=True)
    return meta,caisse,roue_,roues,caisseL

def main():
    args=[a for a in sys.argv[1:] if a in FICHES]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    data={}; x=0
    apercu=os.environ.get('SORTIE')
    for id in(args or FICHES):
        meta,caisse,roue_,roues,lod=construire(id)
        data[id]=meta
        # mise en scène du fichier .blend : roues en place, Z vers le haut
        root=bpy.data.objects.new(id+'_voiture',None); scene.collection.objects.link(root)
        root.location=(x,0,0); root.rotation_euler=(math.pi/2,0,0); x+=3.4
        body=objet(id,caisse,scene); body.parent=root
        wh=objet(id+'_roue',roue_,scene)
        for i,(wx,wy,wz,_) in enumerate(roues):
            o=wh if i==0 else wh.copy()
            if i: scene.collection.objects.link(o)
            o.location=(wx,wy,wz); o.parent=root
            if wx<0: o.rotation_euler=(0,math.pi,0)
        l=objet(id+'_allege',lod,scene); l.parent=root; l.hide_viewport=l.hide_render=True
    out=apercu or OUT
    if args and not apercu:
        # mise à jour partielle : on garde les autres voitures du fichier existant
        old=open(os.path.join(OUT,'models.js')).read()
        prev=json.loads(old[old.index('G.MODELS=')+9:].rstrip().rstrip(';'))
        prev.update(data); data=prev
    with open(os.path.join(out,'models.js'),'w') as f:
        f.write("/* généré par tools/voitures.py (Blender) : ne pas modifier à la main */\n'use strict';\nG.MODELS="+json.dumps(data,separators=(',',':'))+";\n")
    if not args and not apercu: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'voitures.blend'),compress=True)
    print('models.js',os.path.getsize(os.path.join(out,'models.js')),'octets')
main()
