"""Fabrique les personnages de 20 Balles et les exporte vers persos.js.
Base humaine : maillage, morphologies et poids de MakeHuman / MPFB2 (CC0 1.0), https://github.com/makehumancommunity/mpfb2
(dossier src/mpfb/data). Vêtements, chaussures, cheveux, yeux, visages peints et accessoires : faits par ce script.
Coordonnées du jeu : x = largeur, y = hauteur, z = avant. Personnage debout, pieds à y=0.
Lancer : python -I tools/personnages.py CHEMIN/mpfb2/src/mpfb/data   (module bpy)"""
import bpy, bmesh, math, os, sys, json, base64, struct, gzip, zlib, random
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..')
DATA=os.path.abspath(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
SCN=bpy.context.scene
PI=math.pi; TAU=math.tau
random.seed(20)
BONES=['body','head','armL','foreL','armR','foreR','legL','shinL','legR','shinR']
def lerp(a,b,t): return a+(b-a)*t
def clamp(v,a=0,b=1): return max(a,min(b,v))
def smooth(a,b,x):
    t=clamp((x-a)/((b-a) or 1e-9)); return t*t*(3-2*t)
def interp(pts,x):
    if x<=pts[0][0]: return pts[0][1]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if a<=x<=c: return lerp(b,d,(x-a)/((c-a) or 1))
    return pts[-1][1]

# ====================================================================== base MakeHuman
def load_obj(path):
    V=[]; faces={}; g=None
    for l in open(path,encoding='utf-8',errors='replace'):
        if l.startswith('v '): V.append([float(a) for a in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]; faces[g]=[]
        elif l.startswith('f '): faces[g].append([int(a.split('/')[0])-1 for a in l.split()[1:]])
    return np.array(V),faces
BASE,GF=load_obj(os.path.join(DATA,'3dobjs','base.obj'))
NV=len(BASE)
GV={g:sorted({i for f in F for i in f}) for g,F in GF.items()}
def target(name):
    d=np.zeros_like(BASE)
    with gzip.open(os.path.join(DATA,'targets','macrodetails',name+'.target.gz'),'rt') as f:
        for l in f:
            a=l.split()
            if len(a)==4 and not l.startswith('#'): d[int(a[0])]+=[float(a[1]),float(a[2]),float(a[3])]
    return d
WJ=json.load(open(os.path.join(DATA,'rigs','standard','weights.game_engine.json')))['weights']
W10=np.zeros((NV,10))
def bone10(n):
    side='L' if n.endswith('_r') else 'R'      # leur droite est du côté x<0 : notre « L »
    base=n[:-2] if n[-2:] in('_l','_r') else n
    if base in('Root','pelvis','clavicle') or base.startswith('spine'): return [(0,1)]
    if base=='head': return [(1,1)]
    if base=='neck_01': return [(0,.45),(1,.55)]
    k=2 if side=='L' else 4; leg=6 if side=='L' else 8
    if base=='upperarm': return [(k,1)]
    if base in('lowerarm','hand') or base.split('_')[0] in('thumb','index','middle','ring','pinky'): return [(k+1,1)]
    if base=='thigh': return [(leg,1)]
    if base in('calf','foot','ball'): return [(leg+1,1)]
    return [(0,1)]
for n,l in WJ.items():
    for i,w in l:
        for b,f in bone10(n): W10[i,b]+=w*f
s=W10.sum(1); W10[s<1e-6,0]=1; W10/=W10.sum(1)[:,None]

def rot_between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]])
    return np.eye(3)+K+K@K*(1/(1+c))

class Human:
    """un corps morphé, les bras le long du corps, mis à la taille voulue (mètres)"""
    def __init__(self,g,eth='caucasian',age='young',muscle='average',weight='average',height=None):
        self.g=g; G={'m':'male','f':'female'}[g]
        V=BASE+target(f'universal-{G}-{age}-{muscle}muscle-{weight}weight')+target(f'{eth}-{G}-{age}')
        J=lambda n: V[GV['joint-'+n]].mean(0).copy()
        names={'neck':'neck','head':'head','mouth':'mouth'}
        P={}
        for s,sx in(('l',1),('r',-1)):
            for n in('shoulder','elbow','hand','upper-leg','knee','ankle','eye'): P[n+str(sx)]=J(s+'-'+n)
        for n in names: P[n]=J(n)
        # bras à la verticale, avant-bras compris ; jambes parallèles
        V=V.copy()
        for sx in(1,-1):
            k=2 if sx<0 else 4
            wa=(W10[:,k]+W10[:,k+1])[:,None]; wf=W10[:,k+1][:,None]
            S=P['shoulder%d'%sx]; E=P['elbow%d'%sx]; H=P['hand%d'%sx]
            R1=rot_between(E-S,np.array([sx*.085,-1,0.0]))
            V=V*(1-wa)+wa*((V-S)@R1.T+S)
            E2=R1@(E-S)+S; H2=R1@(H-S)+S
            R2=rot_between(H2-E2,np.array([sx*.03,-1,.07]))
            V=V*(1-wf)+wf*((V-E2)@R2.T+E2)
            H3=R2@(H2-E2)+E2
            P['elbow%d'%sx]=E2; P['hand%d'%sx]=H3
            k=6 if sx<0 else 8
            wl=(W10[:,k]+W10[:,k+1])[:,None]
            Hi=P['upper-leg%d'%sx]; A=P['ankle%d'%sx]
            R=rot_between(A-Hi,np.array([sx*.025,-1,0.0]))
            V=V*(1-wl)+wl*((V-Hi)@R.T+Hi)
            for n in('knee','ankle'): P[n+str(sx)]=R@(P[n+str(sx)]-Hi)+Hi
        body=V[GV['body']]
        lo,hi=body[:,1].min(),body[:,1].max()
        H=height or {'m':1.82,'f':1.73}[g]
        k=(H-.022)/(hi-lo)
        tr=np.array([-P['neck'][0],-lo,0.0])
        cz=(P['upper-leg1'][2]+P['upper-leg-1'][2])/2
        tr[2]=-cz
        f=lambda p:(p+tr)*k+np.array([0,.022,0])
        self.V=f(V); self.P={n:f(p) for n,p in P.items()}; self.k=k
        self.proportions()
        self.faces=GF['body']
        self._bvh=None
        P=self.P
        self.y_neck=P['neck'][1]; self.y_sh=(P['shoulder1'][1]+P['shoulder-1'][1])/2
        self.y_el=(P['elbow1'][1]+P['elbow-1'][1])/2; self.y_wr=(P['hand1'][1]+P['hand-1'][1])/2
        self.y_hip=(P['upper-leg1'][1]+P['upper-leg-1'][1])/2; self.y_kn=(P['knee1'][1]+P['knee-1'][1])/2; self.y_an=(P['ankle1'][1]+P['ankle-1'][1])/2
        self.sx=abs(P['shoulder1'][0]); self.hx=abs(P['upper-leg1'][0])
        self.waist=self.y_hip+.085
    def proportions(self):
        """retouche des proportions : tête un peu plus petite, épaules plus larges, jambes plus longues,
        mains à la taille du visage ; les pivots suivent"""
        P=self.P; male=self.g=='m'
        yn=P['neck'][1]; ncz=P['neck'][2]; ysh=(P['shoulder1'][1]+P['shoulder-1'][1])/2
        yhip=(P['upper-leg1'][1]+P['upper-leg-1'][1])/2; sx=abs(P['shoulder1'][0])
        W={1:P['hand1'].copy(),-1:P['hand-1'].copy()}
        d=(.055 if male else .022)*sx; leg=1.028
        def warp(p,arm):
            x,y,z=p
            # mains
            if arm>.5:
                w=W[1 if x>0 else -1]; k=1+.04*smooth(w[1]+.025,w[1]-.035,y)
                x,y,z=w[0]+(x-w[0])*k,w[1]+(y-w[1])*k,w[2]+(z-w[2])*k
            # tête
            h=smooth(yn-.03,yn+.08,y)*(1-arm)
            if h>0:
                k=1-.05*h; x*=k; y=yn+(y-yn)*k; z=ncz+(z-ncz)*k
            # épaules
            wy=smooth(yhip+.08,ysh-.10,y)*(1-smooth(yn-.04,yn+.03,y))
            t=wy*min(abs(x),sx)/sx*d
            x+=math.copysign(arm*d+(1-arm)*t,x) if abs(x)>1e-6 else 0
            # jambes
            if y<yhip: y*=leg
            elif y<yn: y=lerp(yhip*leg,yn,(y-yhip)/(yn-yhip))
            return np.array([x,y,z])
        arm=np.clip(W10[:,2:6].sum(1),0,1)
        self.V=np.array([warp(v,a) for v,a in zip(self.V,arm)])
        for n in list(P):
            P[n]=warp(P[n],1.0 if n.startswith(('shoulder','elbow','hand')) else 0.0)
    def bvh(self):
        if self._bvh is None: self._bvh=BVHTree.FromPolygons([Vector(v) for v in self.V],self.faces)
        return self._bvh
    def pivots(self):
        P=self.P; r=lambda v:round(float(v),3)
        return {'neck':[0,r(self.y_neck-.015),r(P['neck'][2])],
                'sh':[r(self.sx),r(self.y_sh),r((P['shoulder1'][2]+P['shoulder-1'][2])/2)],
                'el':[r(abs(P['elbow1'][0])),r(self.y_el),r((P['elbow1'][2]+P['elbow-1'][2])/2)],
                'wr':[r(abs(P['hand1'][0])),r(self.y_wr),r((P['hand1'][2]+P['hand-1'][2])/2)],
                'hip':[r(self.hx),r(self.y_hip),0],
                'kn':[r(abs(P['knee1'][0])),r(self.y_kn),r((P['knee1'][2]+P['knee-1'][2])/2)]}

# ====================================================================== découpe
class Piece:
    """morceau de surface : sommets, faces, poids des 10 os"""
    def __init__(self,V,F,W): self.V=np.array(V,float).reshape(-1,3); self.F=[list(f) for f in F]; self.W=np.array(W,float).reshape(-1,10)
    @staticmethod
    def of(H,pred):
        """faces du corps dont pred(région, centre) est vrai"""
        fw=np.array([W10[f].mean(0) for f in H.faces])
        reg=np.stack([fw[:,0],fw[:,1],fw[:,2]+fw[:,3]+fw[:,4]+fw[:,5],fw[:,6]+fw[:,7]+fw[:,8]+fw[:,9]],1).argmax(1)
        names=('torso','head','arm','leg')
        F=[f for f,r in zip(H.faces,reg) if pred(names[r],H.V[f].mean(0))]
        return Piece.compact(H.V,F,W10)
    @staticmethod
    def compact(V,F,W):
        idx=sorted({i for f in F for i in f}); m={v:k for k,v in enumerate(idx)}
        return Piece(V[idx],[[m[i] for i in f] for f in F],W[idx]) if idx else Piece(np.zeros((0,3)),[],np.zeros((0,10)))
    def bm(self):
        bm=bmesh.new(); dl=bm.verts.layers.deform.verify()
        vs=[bm.verts.new(tuple(v)) for v in self.V]
        for v,w in zip(vs,self.W):
            for b in np.nonzero(w>.004)[0]: v[dl][int(b)]=float(w[b])
        for f in self.F:
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
        return bm
    @staticmethod
    def frombm(bm):
        bm.verts.index_update(); dl=bm.verts.layers.deform.verify()
        V=[v.co.copy() for v in bm.verts]; W=np.zeros((len(V),10))
        for i,v in enumerate(bm.verts):
            for b,w in v[dl].items(): W[i,b]=w
        s=W.sum(1); W[s<1e-6,0]=1; W/=W.sum(1)[:,None]
        F=[[v.index for v in f.verts] for f in bm.faces]
        bm.free(); return Piece(V,F,W)
    def cut(self,co,no):
        """retire ce qui est du côté de la normale « no » du plan passant par « co »"""
        if not self.F: return self
        bm=self.bm()
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=Vector(co),plane_no=Vector(no).normalized(),clear_outer=True,dist=1e-5)
        return Piece.frombm(bm)
    def carve(self,f):
        """retire ce qui vérifie f(point)>0, en coupant les triangles au bord"""
        V=[np.array(v) for v in self.V]; W=[np.array(w) for w in self.W]; F=[]; cut={}
        val=[f(v) for v in V]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in cut:
                t=val[a]/(val[a]-val[b]); V.append(V[a]*(1-t)+V[b]*t); W.append(W[a]*(1-t)+W[b]*t); val.append(0.0); cut[k]=len(V)-1
            return cut[k]
        for face in self.F:
            for k in range(1,len(face)-1):
                tri=[face[0],face[k],face[k+1]]; out=[]
                for i in range(3):
                    a,b=tri[i],tri[(i+1)%3]
                    if val[a]<=0: out.append(a)
                    if (val[a]<0<val[b]) or (val[b]<0<val[a]): out.append(mid(a,b))
                if len(out)>=3: F.append(out)
        q=Piece.compact(np.array(V),F,np.array(W))
        bm=q.bm(); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1.5e-3); return Piece.frombm(bm)
    def refine(self,pred,times=1):
        """subdivise les arêtes dont le milieu vérifie pred : découpes nettes"""
        q=self
        for _ in range(times):
            bm=q.bm(); bmesh.ops.triangulate(bm,faces=bm.faces)
            E=[e for e in bm.edges if pred((e.verts[0].co+e.verts[1].co)/2)]
            if E: bmesh.ops.subdivide_edges(bm,edges=E,cuts=1,use_grid_fill=True)
            bmesh.ops.triangulate(bm,faces=bm.faces); q=Piece.frombm(bm)
        return q
    def above(self,y): return self.cut((0,y,0),(0,-1,0))      # ne garde que ce qui est au-dessus de y
    def below(self,y): return self.cut((0,y,0),(0,1,0))
    def __add__(self,o):
        n=len(self.V)
        p=Piece(np.vstack([self.V,o.V]),self.F+[[n+i for i in f] for f in o.F],np.vstack([self.W,o.W]))
        bm=p.bm(); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4); return Piece.frombm(bm)
    def normals(self):
        bm=self.bm(); bm.normal_update(); n=np.array([v.normal for v in bm.verts]); bm.free(); return n
    def boundary(self):
        cnt={}
        for f in self.F:
            for a,b in zip(f,f[1:]+f[:1]): k=(min(a,b),max(a,b)); cnt[k]=cnt.get(k,0)+1
        return {i for k,c in cnt.items() if c==1 for i in k}
    def neighbors(self):
        N=[set() for _ in self.V]
        for f in self.F:
            for a,b in zip(f,f[1:]+f[:1]): N[a].add(b); N[b].add(a)
        return [list(n) for n in N]
    def relax(self,it,lam=.5,keep_edge=True):
        N=self.neighbors(); E=self.boundary() if keep_edge else set()
        for _ in range(it):
            V=self.V.copy()
            for i,n in enumerate(N):
                if i not in E and n: V[i]=self.V[i]*(1-lam)+self.V[n].mean(0)*lam
            self.V=V
        return self
    def cloth(self,H,thick,smooth_it=4,folds=None,amp=0.0):
        """écarte le tissu de la peau : épaisseur variable thick(p), lissage de l'anatomie, plis"""
        n=self.normals(); t=np.array([thick(p) for p in self.V])
        self.V=self.V+n*t[:,None]
        self.relax(smooth_it,.55)
        n=self.normals(); bvh=H.bvh()
        for i,p in enumerate(self.V):
            h=bvh.find_nearest(Vector(p))
            if h[0] is None: continue
            d=Vector(p)-h[0]; sd=d.length*(1 if d.dot(h[1])>=0 else -1)
            m=t[i]*.75
            if sd<m: self.V[i]=np.array(h[0]+h[1]*m)
        if folds:
            n=self.normals()
            for i,p in enumerate(self.V):
                a=folds(p)
                if a>0:
                    q=Vector((p[0]*24,p[1]*(62 if a>0 else 24),p[2]*24))
                    v=noise.noise(q)+.5*noise.noise(q*2.1)
                    self.V[i]+=n[i]*(a*amp*max(-.55,v))
        return self
    def drop_hidden(self,bvh,rays=24):
        """retire les faces invisibles de l'extérieur (bouche, orbites)"""
        n=self.normals(); vis=np.zeros(len(self.V),bool)
        D=sphere_dirs(rays*2)
        for i,p in enumerate(self.V):
            o=Vector(p+n[i]*.0012)
            for d in D:
                if np.dot(d,n[i])<.15: continue
                if bvh.ray_cast(o,Vector(d),.6)[0] is None: vis[i]=True; break
        F=[f for f in self.F if any(vis[i] for i in f)]
        q=Piece.compact(self.V,F,self.W); self.V,self.F,self.W=q.V,q.F,q.W; return self
    def decimate(self,tris,protect=None):
        n=sum(len(f)-2 for f in self.F)
        if n<=tris: return self
        me=bpy.data.meshes.new('d'); bm=self.bm(); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
        o=bpy.data.objects.new('d',me); SCN.collection.objects.link(o)
        for b in BONES: o.vertex_groups.new(name=b)
        m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/n; m.use_collapse_triangulate=True
        if protect:
            g=o.vertex_groups.new(name='keep')
            for i,v in enumerate(me.vertices):
                w=protect(v.co)
                if w>0: g.add([i],w,'REPLACE')
            m.vertex_group='keep'; m.invert_vertex_group=True; m.vertex_group_factor=1.0
        dg=bpy.context.evaluated_depsgraph_get()
        new=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg)
        W=np.zeros((len(new.vertices),10))
        for i,v in enumerate(new.vertices):
            for g in v.groups:
                if g.group<10: W[i,g.group]=g.weight
        s=W.sum(1); W[s<1e-6,0]=1; W/=W.sum(1)[:,None]
        self.V=np.array([v.co for v in new.vertices]); self.F=[list(p.vertices) for p in new.polygons]; self.W=W
        bpy.data.objects.remove(o); return self

def sphere_dirs(n):
    out=[]
    for i in range(n):
        y=1-2*(i+.5)/n; r=math.sqrt(1-y*y); a=i*2.399963
        out.append(np.array([math.cos(a)*r,y,math.sin(a)*r]))
    return out
AODIRS=sphere_dirs(48)

def mk(V,F,W=None,bone=0):
    V=np.array(V,float)
    if W is None: W=np.zeros((len(V),10)); W[:,bone]=1
    return Piece(V,F,W)

# ---------- primitives (accessoires, chaussures, yeux) ----------
def grid(rows,closed=False,flip=False,cap0=False,cap1=False,bone=0,wf=None):
    n=len(rows[0]); V=[p for r in rows for p in r]; F=[]
    for k in range(len(rows)-1):
        for i in range(n if closed else n-1):
            j=(i+1)%n; f=[k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i]; F.append(f[::-1] if flip else f)
    for k,cap,rev in((0,cap0,True),(len(rows)-1,cap1,False)):
        if not cap: continue
        V.append(sum((Vector(p) for p in rows[k]),Vector())/n); ci=len(V)-1
        for i in range(n):
            j=(i+1)%n; f=[k*n+i,k*n+j,ci]; f=f[::-1] if rev else f; F.append(f[::-1] if flip else f)
    p=mk(V,F,bone=bone)
    if wf:
        p.W=np.array([wf(v) for v in p.V])
    return p
def fix_normals(p):
    bm=p.bm(); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); q=Piece.frombm(bm); return q
def ring(cx,y,cz,rx,rz,seg,e=2.0):
    out=[]
    for i in range(seg):
        a=i*TAU/seg; s,c=math.sin(a),math.cos(a)
        out.append(Vector((cx+rx*math.copysign(abs(s)**(2/e),s),y,cz+rz*math.copysign(abs(c)**(2/e),c))))
    return out
def loft(rings,cap0=True,cap1=True,**kw): return fix_normals(grid(rings,closed=True,cap0=cap0,cap1=cap1,**kw))
def ell(c,r,seg=8,rings=5,**kw):
    c=Vector(c); R=[ring(c.x,c.y+r[1]*math.cos(PI*(1-k/rings)),c.z,r[0]*math.sin(PI*(1-k/rings)),r[2]*math.sin(PI*(1-k/rings)),seg) for k in range(1,rings)]
    return loft(R,**kw)
def tube(pts,radii,seg=6,flat=1.0,cap0=True,cap1=True,**kw):
    pts=[Vector(p) for p in pts]; R=[]
    for k,p in enumerate(pts):
        d=(pts[min(k+1,len(pts)-1)]-pts[max(k-1,0)]).normalized()
        u=d.orthogonal().normalized() if abs(d.z)>.95 else d.cross(Vector((0,0,1))).normalized(); v=d.cross(u).normalized()
        r=radii[k] if isinstance(radii,(list,tuple)) else radii
        R.append([p+u*(r*math.cos(i*TAU/seg))+v*(r*flat*math.sin(i*TAU/seg)) for i in range(seg)])
    return loft(R,cap0,cap1,**kw)
def box(c,s,b=.004,**kw):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if b: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b,segments=1,affect='EDGES')
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); bm.verts.index_update()
    p=mk([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],**kw); bm.free(); return p

# ====================================================================== têtes
def head_piece(H):
    yn=H.y_neck
    p=Piece.of(H,lambda r,c: r=='head' or (r=='torso' and c[1]>yn-.14 and abs(c[0])<.11))
    return p.above(yn-.085)
def head_info(H,p):
    P=H.P; eye=(P['eye1']+P['eye-1'])/2
    V=p.V; top=V[:,1].max()
    band=V[(abs(V[:,1]-(eye[1]+.035))<.012)]
    rx=np.abs(band[:,0]).max(); zf=band[:,2].max(); zb=band[:,2].min()
    c=np.array([0,eye[1]+.01,(zf+zb)/2]); r=np.array([rx,top-c[1],(zf-zb)/2])
    return c,r
def landmarks(H,p):
    """repères du visage, mesurés sur la surface"""
    bvh=BVHTree.FromPolygons([Vector(v) for v in p.V],p.F)
    P=H.P; eye=(P['eye1']+P['eye-1'])/2; ex=abs(P['eye1'][0])
    def front(x,y):
        h=bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1))); return h[0].z if h[0] else -1
    ys=np.arange(eye[1]-.004,eye[1]-.09,-.001); z=[front(0,y) for y in ys]
    nose=max(range(len(ys)),key=lambda i: z[i] if ys[i]>eye[1]-.06 else -9); y_nose=ys[nose]
    # sous le nez : creux (philtrum), lèvre haute (bosse), fente (creux), lèvre basse (bosse), creux du menton
    ext=[]
    for i in range(nose+3,len(ys)-2):
        a,b,c=z[i-2],z[i],z[i+2]
        if b>a+2e-5 and b>=c+2e-5: ext.append((ys[i],'max'))
        elif b<a-2e-5 and b<=c-2e-5: ext.append((ys[i],'min'))
    mouth=P['mouth'][1]
    mins=[y for y,t in ext if t=='min' and y<y_nose-.014]
    slit=None
    for y,t in ext:
        if t=='min' and y_nose-.048<y<y_nose-.02:
            if slit is None or front(0,y)<front(0,slit): slit=y
    # de préférence le premier creux sous la lèvre haute (le pli du menton est parfois plus profond)
    haute=False
    for y,t in ext:
        if t=='max' and y<y_nose-.012: haute=True
        elif t=='min' and haute and y>y_nose-.048: slit=y; break
    if slit is None: slit=y_nose-.033
    return {'eye_y':eye[1],'eye_x':ex,'eye_z':eye[2],'slit':slit,'nose_y':y_nose,'ext':ext,'front':front,'bvh':bvh}

def eyeballs(H):
    out={}
    for sx,n in((1,'helper-l-eye'),(-1,'helper-r-eye')):
        V=H.V[GV[n]]; c=(V.max(0)+V.min(0))/2; r=(V.max(0)-V.min(0))[0]/2*1.0
        def cap(a0,a1,rr,seg=14):
            rows=[]
            for a in(a1,a0) if a0 else (a1,):
                rows.append([Vector((c[0]+rr*math.sin(a)*math.cos(i*TAU/seg),c[1]+rr*math.sin(a)*math.sin(i*TAU/seg),c[2]+rr*math.cos(a))) for i in range(seg)])
            if a0: return fix_normals(grid(rows,closed=True,bone=1))
            V_=rows[0]+[Vector((c[0],c[1],c[2]+rr))]
            return mk(V_,[[i,(i+1)%seg,seg] for i in range(seg)],bone=1)
        rows=[[Vector((c[0]+r*math.sin(a)*math.cos(i*TAU/10),c[1]+r*math.sin(a)*math.sin(i*TAU/10),c[2]+r*math.cos(a))) for i in range(14)] for a in(1.45,.95,.54)]
        for m,q in(('white',grid(rows,closed=True,bone=1)),('iris',cap(.21,.54,r*1.002)),('black',cap(0,.21,r*1.006))):
            out.setdefault(m,[]).append(q)
    return {m:sum(l[1:],l[0]) if len(l)==1 else merge(l) for m,l in out.items()}
def merge(l):
    V=np.vstack([p.V for p in l]); W=np.vstack([p.W for p in l]); F=[]; n=0
    for p in l: F+=[[n+i for i in f] for f in p.F]; n+=len(p.V)
    return Piece(V,F,W)

def face_pts(H,L):
    """[x,y,z,rayon de l'œil droit (x>0), hauteur et avant de la bouche] pour les expressions du jeu"""
    V=H.V[GV['helper-l-eye']]; c=(V.max(0)+V.min(0))/2; r=(V.max(0)-V.min(0))[0]/2
    z=max(L['front'](0,L['slit']+.005),L['front'](0,L['slit']-.005))
    return [round(float(a),4) for a in(abs(c[0]),c[1],c[2],r,L['slit'],z)]
# ---------- visage peint (atlas) ----------
AW,AH,CELL=1024,512,256
ATLAS=np.zeros((AH,AW,3),np.uint8); ATLAS[:,:,2]=255
def u_of(x,z,cz):
    t=math.atan2(x,z-cz)/PI
    return .5+.5*math.copysign(abs(t)**.6,t)
def th_of(u):
    s=2*u-1; return math.copysign(abs(s)**(1/.6),s)*PI
def paint_face(cell,H,p,L,c,old,male):
    bvh=L['bvh']; y0=p.V[:,1].min(); y1=p.V[:,1].max(); cz=float(c[2])
    ex,ey=L['eye_x'],L['eye_y']; sl=L['slit']; ny=L['nose_y']
    cx0=(cell%4)*CELL; cy0=(cell//4)*CELL
    hw=.0255 if male else .024
    AOD=sphere_dirs(26)
    for j in range(CELL):
        y=y0+(y1-y0)*(j+.5)/CELL
        for i in range(CELL):
            th=th_of((i+.5)/CELL)
            if abs(th)>2.6: continue
            d=Vector((math.sin(th),0,math.cos(th)))
            o=Vector((0,y,cz))
            hit=bvh.ray_cast(o+d*.5,-d,.6)
            if hit[0] is None: continue
            q=hit[0]; nrm=hit[1]
            if nrm.dot(d)<0: nrm=-nrm
            x=q.x; z=q.z; front=z>L['eye_z']-.015
            lips=brow=0.0; shade=1.0
            if abs(y-ey)<.07 and abs(x)<.09 or abs(y-sl)<.075 and abs(x)<.06:
                occ=0; tot=0
                for dd in AOD:
                    D=Vector(dd)
                    if D.dot(nrm)<.2: continue
                    tot+=1
                    h=bvh.ray_cast(q+nrm*.0008,D,.028)
                    if h[0] is not None: occ+=1
                shade=1-.5*occ/max(1,tot)
            if front:
                # lèvres
                a=abs(x)/hw
                if a<1:
                    up=(.0078 if male else .0095)*(1-a**2)**.8*(1-.22*math.exp(-(x/.005)**2))
                    lo=(.0098 if male else .0115)*(1-a**2.4)**.9
                    mid=sl+.0016*(a*a)-.0004
                    dv=y-mid
                    edge=(up-dv) if dv>0 else (lo+dv)
                    lips=smooth(-.0008,.0016,edge)
                    if abs(dv)<.0014 and a<.97: shade*=.5+.3*a
                    elif dv<0 and lips>.5: shade*=1+.0
                elif a<1.18 and abs(y-sl-.001)<.0022: shade*=.8
                # sourcils
                for s in(-1,1):
                    u=(x-s*ex)*s      # >0 vers la tempe
                    if -.02<u<.03:
                        yb=ey+(.0215 if male else .0235)+interp([(-.02,-.002),(0,.0018),(.013,.0028),(.03,-.0035)],u)
                        th_=(.0046 if male else .0033)*interp([(-.02,.55),(-.012,1),(.012,.85),(.03,.2)],u)
                        k=smooth(th_,th_*.25,abs(y-yb))
                        k*=.72+.28*(noise.noise(Vector((x*900,y*260,0))))*1.6
                        brow=max(brow,clamp(k*(.55 if old else .95)))
                    # cils du haut, pli de la paupière
                    u2=(x-s*ex)*s
                    if -.0165<u2<.0175 and z>L['eye_z']:
                        yl=ey+.0063-(u2-.001)**2*19
                        brow=max(brow,smooth(.0021,.0007,abs(y-yl))*(.8 if male else 1))
                        if not male and u2>.008: brow=max(brow,smooth(.0018,.0006,abs(y-(yl+(u2-.008)*.25)))*.85)
                        shade*=1-.16*smooth(.0016,.0004,abs(y-(yl+.0062)))
                        yb2=ey-.0058+(u2)**2*14
                        shade*=1-.18*smooth(.0014,.0005,abs(y-yb2))
                    # narines
                    if abs(x-s*.0075)<.005 and abs(y-(ny-.0095))<.0028 and z>q.z-.001:
                        shade*=1-.45*smooth(1,.3,math.hypot((x-s*.0075)/.0048,(y-(ny-.0095))/.0026))
                    if old:
                        for k_,(a0,a1) in enumerate(((ex+.02,ey),(ex+.022,ey-.008))):
                            if abs(y-(a1+(abs(x)-a0)*(.5 if k_==0 else -.4)))<.0012 and a0-.002<abs(x)<a0+.016: shade*=.82
                        # sillons nez-bouche, front
                        xn=.017+(ny-y)*.62
                        if sl-.012<y<ny-.002: shade*=1-.16*smooth(.0024,.0006,abs(abs(x)-xn))
                if old:
                    for yf in(ey+.045,ey+.058,ey+.069):
                        if abs(x)<.05: shade*=1-.12*smooth(.0017,.0004,abs(y-yf-.002*math.sin(x*90)))*smooth(.05,.02,abs(x))
            # barbe de trois jours (dans le canal des poils, plus faible)
            if male and front and y<sl+.016 and y>sl-.052 and abs(x)<.074:
                k=smooth(sl-.052,sl-.028,y)*smooth(.074,.040,abs(x))*smooth(sl+.016,sl+.004,y+abs(x)*.12)*(1-lips)
                if y>sl+.002: k*=smooth(.032,.018,abs(x))
                k*=.7+.6*noise.noise(Vector((x*700,y*700,z*700)))
                brow=max(brow,.20*clamp(k))
            ATLAS[cy0+j,cx0+i]=(int(lips*255),int(clamp(brow)*255),int(clamp(shade,0,1)*255))
    return (y0,y1,cz,cell)
def head_uv(V,inf):
    y0,y1,cz,cell=inf; cx0=(cell%4)*CELL; cy0=(cell//4)*CELL
    out=[]
    for x,y,z in V:
        u=clamp(u_of(x,z,cz),.004,.996); v=clamp((y-y0)/(y1-y0),.004,.996)
        out.append(((cx0+u*CELL)/AW,(cy0+v*CELL)/AH))
    return out

# ====================================================================== export
def q16(v,s): return max(-32767,min(32767,int(round(v*s))))
def b64(f,L): return base64.b64encode(struct.pack('<%d%s'%(len(L),f),*L)).decode()
TRIS={}
def export(groups,occl,uvf=None,aok=.62,tag=None,recalc=False,sharp=80):
    """groups : {matériau:Piece} ; occl : BVH servant à l'occlusion ambiante"""
    out={}
    for m,p in groups.items():
        if not p.F: continue
        me=bpy.data.meshes.new('e'); me.from_pydata([tuple(v) for v in p.V],[],p.F)
        if recalc:
            bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
        for pl in me.polygons: pl.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(sharp))
        me.calc_loop_triangles(); cn=me.corner_normals
        nr=p.normals() if occl else None
        ao=np.ones(len(p.V))
        if occl:
            for i,v in enumerate(p.V):
                n=nr[i]; o=Vector(v+n*.004); hit=0; tot=0
                for d in AODIRS:
                    c=float(np.dot(d,n))
                    if c<.2: continue
                    tot+=c
                    h=occl.ray_cast(o,Vector(d),.22)
                    if h[0] is not None: hit+=c*(1-.55*h[3]/.22)
                ao[i]=1-aok*hit/max(tot,1e-6)
        uv=uvf(p.V) if (uvf and m=='skin') else None
        if uv:
            vcorner=[]
            for t in me.loop_triangles:
                us=[uv[v] for v in t.vertices]
                # triangle à cheval sur la couture de la nuque : texel neutre du bord de la case
                if max(a[0] for a in us)-min(a[0] for a in us)>.4*CELL/AW:
                    u0=(int(us[0][0]*AW//CELL)*CELL+2)/AW; us=[(u0,a[1]) for a in us]
                vcorner.append(us)
        g={'map':{},'p':[],'n':[],'i':[],'w':[],'a':[],'u':[]}
        for ti,t in enumerate(me.loop_triangles):
            for k in range(3):
                vi=t.vertices[k]; v=p.V[vi]; n=cn[t.loops[k]].vector
                w=p.W[vi]; o=np.argsort(w)[::-1]; b0,b1=int(o[0]),int(o[1])
                s=w[b0]+w[b1]; w1=w[b1]/s if s>0 else 0
                key=(q16(v[0],1e4),q16(v[1],1e4),q16(v[2],1e4),q16(n.x,127),q16(n.y,127),q16(n.z,127),b0,b1,int(round(w1*255)))
                q=vcorner[ti][k] if uv else None
                if uv: key+=(int(q[0]*65535),int(q[1]*65535))
                ix=g['map'].get(key)
                if ix is None:
                    ix=g['map'][key]=len(g['map']); g['p']+=key[:3]; g['n']+=key[3:6]; g['w']+=key[6:9]; g['a'].append(int(round(clamp(ao[vi])*255)))
                    if uv: g['u']+=[int(q[0]*65535),int(q[1]*65535)]
                g['i'].append(ix)
        assert len(g['map'])<65536
        if tag: TRIS[tag]=TRIS.get(tag,0)+len(g['i'])//3
        e=[b64('h',g['p']),b64('b',g['n']),b64('H',g['i']),b64('B',g['w']),b64('B',g['a'])]
        if uv: e.append(b64('H',g['u']))
        out[m]=e
    return out
def bvh_of(pieces):
    V=[];F=[];n=0
    for p in pieces:
        V+=[Vector(v) for v in p.V]; F+=[[n+i for i in f] for f in p.F]; n+=len(p.V)
    return BVHTree.FromPolygons(V,F)

# ====================================================================== corps et vêtements
def body_parts(bid,H):
    g=H.g; male=g=='m'; parts={}
    yn,ysh,yel,ywr,yhip,ykn,yan,waist=H.y_neck,H.y_sh,H.y_el,H.y_wr,H.y_hip,H.y_kn,H.y_an,H.waist
    hem=yhip+.015                        # bas du haut
    sleeve=ysh-(ysh-yel)*.60             # bas de la manche courte
    torso=Piece.of(H,lambda r,c: r in('torso','leg') and c[1]>hem-.12 and c[1]<yn+.09 or (r=='head' and c[1]<yn+.02))
    arms=Piece.of(H,lambda r,c: r=='arm')
    # --- haut : encolure inclinée (plus basse devant)
    ncz=H.P['neck'][2]+.006
    floor=lambda z,drop: yn-drop-.022-.28*(z-ncz)
    def neckline(p,drop):
        # chez les femmes, l'étoffe monte plus haut sur les épaules : sans cela l'encolure baille en carré
        return p.carve(lambda v: max(min(v[1]-floor(v[2],drop),.072-math.hypot(v[0],v[2]-ncz)),v[1]-floor(v[2],drop)-.026-(0 if male else .05*smooth(.04,.075,abs(v[0])))))
    def arms_part(lo): return arms.above(lo)
    def fold_top(p):
        x,y,z=p
        a=math.exp(-((y-yel)/.06)**2)*1.0+math.exp(-((y-(hem+.09))/.07)**2)*.75
        if abs(abs(x)-H.sx*.95)<.06 and abs(y-(ysh-.09))<.07: a+=.6
        return a
    def hang(p,k):
        V=H.V[[i for i in GV['body'] if abs(H.V[i][0])<H.sx*.82 and ysh-.19<H.V[i][1]<ysh-.09]]
        cz=(V[:,2].max()+V[:,2].min())/2; R=np.zeros(24)
        for v in V:
            b=int((math.atan2(v[0],v[2]-cz)%TAU)/TAU*24)%24; R[b]=max(R[b],math.hypot(v[0],v[2]-cz))
        R=np.where(R>0,R,R[R>0].mean())
        for i,v in enumerate(p.V):
            if not(hem-.05<v[1]<ysh-.13) or abs(v[0])>H.sx*.9: continue
            r=math.hypot(v[0],v[2]-cz)
            if r<1e-4: continue
            a=(math.atan2(v[0],v[2]-cz)%TAU)/TAU*24; j=int(a); t=a-j
            goal=lerp(R[j%24],R[(j+1)%24],t)*lerp(k,1,smooth(ysh-.3,ysh-.13,v[1]))
            if goal>r and goal-r<.075:
                f=goal/r; p.V[i][0]=v[0]*f; p.V[i][2]=cz+(v[2]-cz)*f
        return p
    loose=lambda base,belly: (lambda p: base+belly*smooth(yn-.25,hem,p[1])*(1 if abs(p[0])<H.sx else .4))
    tee=(torso+arms_part(sleeve)).above(hem)
    tee.cloth(H,loose(.008,.012),5,fold_top,.0055); hang(tee,.90 if male else .84).relax(2,.4)
    long=(torso+arms_part(ywr+.012)).above(hem)
    long.cloth(H,loose(.013,.012),6,fold_top,.0075); hang(long,.95 if male else .88).relax(2,.4)
    if not male:
        for q in(tee,long):
            N_=q.neighbors()
            for _ in range(9):
                V=q.V.copy()
                for i,n in enumerate(N_):
                    x,y,z=V[i]
                    if ysh-.24<y<ysh-.05 and z>0 and abs(x)<H.sx*.8 and n: q.V[i]=V[i]*.4+V[n].mean(0)*.6; q.V[i][2]=max(q.V[i][2],V[i][2]-.004)
            # pointes effacées : lissage franc de la poitrine, puis le tissu est redécollé
            zone=[i for i,(x,y,z) in enumerate(q.V) if ysh-.22<y<ysh-.07 and z>0 and abs(x)<H.sx*.8]
            for _ in range(14):
                V=q.V.copy()
                for i in zone:
                    if N_[i]: q.V[i]=V[i]*.4+V[N_[i]].mean(0)*.6
            for i in zone: q.V[i][2]+=.007*smooth(H.sx*.8,H.sx*.4,abs(q.V[i][0]))
    tee.decimate(900); long.decimate(1100)
    if not male:
        for q in(tee,long):                # sommets saillants de la poitrine rabotés après décimation
            N_=q.neighbors()
            for _ in range(3):
                V=q.V.copy()
                for i,(x,y,z) in enumerate(V):
                    if ysh-.22<y<ysh-.06 and z>.03 and abs(x)<H.sx*.85 and N_[i]:
                        m_=V[N_[i]].mean(0)[2]
                        if z>m_: q.V[i][2]=(z+m_)/2+.002
    nk=lambda drop: (lambda co: co[1]>floor(co[2],drop)-.018 and co[1]<yn+.08 and abs(math.hypot(co[0],co[2]-ncz)-.072)<.017)
    tee=neckline(tee.refine(nk(.012)),.012); long=neckline(long.refine(nk(.016)),.016)
    # peau des avant-bras (manches courtes) et mains
    fore=arms.below(sleeve+.035).above(ywr-.012)
    fore.decimate(300)
    hands=arms.below(ywr+.008)
    hands.decimate(470)
    # --- bas
    legs=Piece.of(H,lambda r,c: r in('leg','torso') and c[1]<waist+.09)
    base=legs.below(waist)
    def fold_pants(p):
        x,y,z=p
        a=math.exp(-((y-ykn)/.055)**2)*.9+math.exp(-((y-(yan+.09))/.06)**2)*1.1
        if y>yhip-.11 and y<yhip+.02 and z>0: a+=.6
        return a
    def thick(p):
        x,y,z=p
        t=.009+.012*smooth(ykn+.1,yan,y)                        # jambe droite, plus large en bas
        if y>waist-.05: t=.012
        return t
    def straight(p,wide,lo):
        """jambes de coupe droite : rayon minimal autour de l'axe de la jambe"""
        P=H.P
        for i,v in enumerate(p.V):
            x,y,z=v
            if y>yhip-.07 or y<lo: continue
            sx=1 if x>0 else -1
            a,b=(P['upper-leg%d'%sx],P['knee%d'%sx]) if y>ykn else (P['knee%d'%sx],P['ankle%d'%sx])
            t=(y-a[1])/(b[1]-a[1]); cx=a[0]+(b[0]-a[0])*t; cz=a[2]+(b[2]-a[2])*t-.006
            r=math.hypot(x-cx,z-cz)
            goal=interp([(yan,.060*wide),(ykn-.12,.067*wide),(ykn,.069*wide),(yhip-.2,.083),(yhip-.07,.09)],y)*(1 if male else .93)
            if r>1e-4 and goal>r:
                f=lerp(1,goal/r,smooth(yhip-.07,yhip-.17,y)); p.V[i][0]=cx+(x-cx)*f; p.V[i][2]=cz+(z-cz)*f
                if p.V[i][0]*sx<.004: p.V[i][0]=sx*.004
        return p
    pants=base.above(yan+.012)
    pants.cloth(H,thick,8,fold_pants,.0055); straight(pants,1.04,yan-.02).relax(2,.4)
    pants.decimate(800)
    shorts=base.above(ykn+.075)
    shorts.cloth(H,lambda p:.012+.008*smooth(yhip,ykn,p[1]),6,fold_pants,.0045)
    straight(shorts,1.1,ykn).relax(1,.4)
    shorts.decimate(440)
    shin=base.below(ykn+.13).above(yan-.015)
    shin.decimate(260)
    # jupe : anneaux mesurés sur les hanches
    rows=[]
    pv=pants.V
    last=(0,0,0)
    for k,y in enumerate((yhip+.05,yhip+.02,yhip-.015,yhip-.09,(yhip+ykn)/2-.02,ykn+.09)):
        band=pv[np.abs(pv[:,1]-min(max(y,ykn+.1),waist-.005))<.035]
        m_=(-.008,-.002,.008,.01,.01,.01)[k]
        rx=np.abs(band[:,0]).max()+m_; zf=band[:,2].max()+m_; zb=band[:,2].min()-m_
        if k>=3: rx=max(rx,last[0]*1.03); zf=max(zf,last[1]+.006); zb=min(zb,last[2]-.006)
        last=(rx,zf,zb)
        rows.append(ring(0,y,(zf+zb)/2,rx,(zf-zb)/2,22,2.25))
    def wskirt(v):
        t=clamp((yhip+.05-v[1])/.30); w=np.zeros(10); leg=6 if v[0]<0 else 8
        k=t*(.3+.6*clamp(abs(v[0])/.09)); w[leg]=k; w[0]=1-k; return w
    skirt=fix_normals(grid(rows,closed=True,wf=wskirt))
    # --- chaussures : le pied épaissi, lissé, semelle plate
    shoes={}
    for sx in(-1,1):
        ft=Piece.of(H,lambda r,c: r=='leg' and c[1]<yan+.05 and c[0]*sx>0)
        V=ft.V
        x0,x1=V[:,0].min(),V[:,0].max(); z0,z1=V[:,2].min(),V[:,2].max()
        xm=(x0+x1)/2; w=(x1-x0)/2+.002; heel=z0-.006; toe=z1+.006
        L=toe-heel
        def sec(z,wk,y0,y1,e=2.6,seg=14,xm=xm):
            cy=(y0+y1)/2; ry=(y1-y0)/2
            return [Vector((xm+w*wk*math.copysign(abs(math.sin(a))**(2/e),math.sin(a)),cy+ry*math.copysign(abs(math.cos(a))**(2/e),math.cos(a)),z)) for a in(i*TAU/seg for i in range(seg))]
        S=lambda t: heel+L*t
        ya=yan+.025
        bone=7 if sx<0 else 9
        up=loft([sec(S(.015),.50,.028,.07),sec(S(.08),.80,.022,ya),sec(S(.25),.88,.022,ya+.012),sec(S(.40),.90,.022,ya-.01),sec(S(.56),.94,.022,.085),
                 sec(S(.72),1.02,.022,.070),sec(S(.86),.95,.022,.060),sec(S(.955),.66,.026,.050),sec(S(.99),.30,.030,.042)],bone=bone)
        sole=loft([sec(S(-.005),.55,0,.030,4),sec(S(.04),.95,0,.030,4),sec(S(.3),.98,0,.028,4),sec(S(.6),1.04,0,.028,4),sec(S(.86),1.08,.002,.028,4),sec(S(.97),.78,.006,.030,4),sec(S(1.01),.36,.012,.030,4)],bone=bone)
        laces=[tube([(xm-w*.5,yy-.008,S(t)),(xm,yy+.003,S(t)),(xm+w*.5,yy-.008,S(t))],.0035,3,bone=bone) for t,yy in((.46,ya-.03),(.58,.090))]
        eyelets=[ell((xm+w*.52*q,yy-.008,S(t)),(.0045,.0045,.0045),5,3,bone=bone) for q in(-1,1) for t,yy in((.46,ya-.03),(.58,.090))]
        shoes.setdefault('shoes',[]).append(up); shoes.setdefault('sole',[]).append(merge([sole]+laces)); shoes.setdefault('metal',[]).append(merge(eyelets))
    shoes={m:merge(l) for m,l in shoes.items()}
    # --- ceinture, bord des vêtements
    def band(p,yy,h=.028,off=.006,name=None):
        v=p.V[(np.abs(p.V[:,1]-yy)<.03)&(p.W[:,2:6].sum(1)<.3)]
        seg=28; R=[]
        cz=(v[:,2].max()+v[:,2].min())/2
        rad=[]
        for i in range(seg):
            a=i*TAU/seg; d=np.array([math.sin(a),math.cos(a)])
            pr=(v[:,[0,2]]-[0,cz])@d
            side=np.abs((v[:,[0,2]]-[0,cz])@np.array([d[1],-d[0]]))
            m=side<.035
            rad.append((pr[m].max() if m.any() else .1)+off)
        for dy,dr in((h/2,-.004),(h/2-.004,0),(-h/2+.004,0),(-h/2,-.004)):
            R.append([Vector((math.sin(i*TAU/seg)*(rad[i]+dr),yy+dy,cz+math.cos(i*TAU/seg)*(rad[i]+dr))) for i in range(seg)])
        return fix_normals(grid(R,closed=True,bone=0))
    belt={'belt':band(pants,waist-.022),'gold':None}
    front=bvh_of([pants]).ray_cast(Vector((0,waist-.022,1)),Vector((0,0,-1)))[0]
    belt['gold']=box((0,waist-.022,(front.z if front else .12)+.008),(.04,.03,.008),.003)
    # --- détails du haut (col, costume, police, capuche, veste)
    tbvh=bvh_of([tee]); lbvh=bvh_of([long])
    def Z(x,y,bvh):
        h=bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1)))
        if h[0]: return h[0].z
        h=bvh.find_nearest(Vector((x,y,.15))); return h[0].z
    def Zb(x,y,bvh):
        h=bvh.ray_cast(Vector((x,y,-1)),Vector((0,0,1)))
        return h[0].z if h[0] else -.11
    ytop=yn-.04
    Y=lambda y: interp([(.95,waist-.06),(1.03,hem+.05),(1.17,hem+.17),(1.30,ysh-.12),(1.42,ysh-.02),(1.50,yn-.028),(1.55,yn+.02)],y)
    K=H.sx/.21
    def patch(rows,bvh,off=.005,n=6):
        V=[]
        for y,a,b in rows:
            for i in range(n+1):
                x=lerp(a,b,i/n); V.append((x,y,Z(x,y,bvh)+off))
        F=[];w=n+1
        for k in range(len(rows)-1):
            for i in range(n):
                f=[k*w+i,k*w+i+1,(k+1)*w+i+1,(k+1)*w+i]
                F.append(f if rows[k][2]>rows[k][1] else f[::-1])
        return mk(V,F)
    def fine(rows,step=.028):
        out=[]
        for (y,a,b),(y2,a2,b2) in zip(rows,rows[1:]):
            n=max(1,int(abs(y2-y)/step))
            out+=[(lerp(y,y2,i/n),lerp(a,a2,i/n),lerp(b,b2,i/n)) for i in range(n)]
        return out+[rows[-1]]
    P_=lambda x,y,bvh,o=.006:(x,y,Z(x,y,bvh)+o)
    def line(pts,bvh,o=.006,n=3):
        out=[]
        for (x,y),(x2,y2) in zip(pts,pts[1:]):
            out+=[P_(lerp(x,x2,i/n),lerp(y,y2,i/n),bvh,o) for i in range(n)]
        out.append(P_(pts[-1][0],pts[-1][1],bvh,o)); return out
    def collar(p,drop,rad,off=.0):
        """bord-côte posé sur le vrai bord de l'encolure"""
        E=[p.V[i] for i in p.boundary() if p.V[i][1]>yn-.17 and math.hypot(p.V[i][0],p.V[i][2]-ncz)<.115]
        N=28; R=[None]*N; Yb=[None]*N
        A=[(math.atan2(v[0],v[2]-ncz)%TAU,math.hypot(v[0],v[2]-ncz),v[1]) for v in E]
        for i in range(N):
            a=i*TAU/N; near=[(r,y) for t,r,y in A if abs((t-a+PI)%TAU-PI)<TAU/N*.75]
            if not near: near=[min(((abs((t-a+PI)%TAU-PI),(r,y)) for t,r,y in A))[1]]
            R[i]=sum(q[0] for q in near)/len(near); Yb[i]=sum(q[1] for q in near)/len(near)
        for _ in range(3):
            R=[(R[i-1]+2*R[i]+R[(i+1)%N])/4 for i in range(N)]; Yb=[(Yb[i-1]+2*Yb[i]+Yb[(i+1)%N])/4 for i in range(N)]
        pts=[(math.sin(i*TAU/N)*(R[i]+off),Yb[i],ncz+math.cos(i*TAU/N)*(R[i]+off)) for i in range(N)]
        return tube(pts+pts[:2],rad*.72,6,flat=.8,cap0=False,cap1=False,bone=0)
    deco={}
    deco['tee']={'topD':collar(tee,.014,.006)}
    ex=lambda x: x*K
    deco['suit']={'shirt':patch(fine([(Y(1.17),-.004,.004),(Y(1.25),-.028,.028),(Y(1.34),-.050,.050),(Y(1.43),-.056,.056),(Y(1.485),-.042,.042)]),lbvh),
        'topD':merge([tube(line([(s*.004,Y(1.165)),(s*.050,Y(1.29)),(s*.066,Y(1.39)),(s*.046,Y(1.485))],lbvh,.008),[.005]+[.011]*3+[.014]*4+[.013]*4+[.007],6,flat=.3) for s in(-1,1)]),
        'tie':tube(line([(0,Y(1.47)),(0,Y(1.43)),(0,Y(1.30)),(0,Y(1.21)),(0,Y(1.175))],lbvh,.011),[.011]+[.008]*4+[.012]*4+[.017]*4+[.012]*3+[.003],6,flat=.3),
        'black':merge([ell(P_(.012,y,lbvh,.006),(.008,.008,.005),6,4) for y in(Y(1.12),Y(1.07))]+[collar(long,.018,.007)])}
    deco['cop']={'dark':merge([tube(line([(0,Y(1.47)),(0,Y(1.33)),(0,Y(1.14))],lbvh),[.010]+[.013]*7+[.006],6,flat=.35),collar(long,.018,.008)]),
        'gold':merge([ell(P_(0,y,lbvh,.008),(.007,.007,.005),6,4) for y in(Y(1.22),Y(1.14),Y(1.08))]+[ell(P_(ex(-.085),Y(1.34),lbvh,.008),(.022,.028,.008),6,4)]),
        'topD':merge([patch([(Y(1.295),s*.04,s*.115),(Y(1.31),s*.04,s*.115)],lbvh,.007,4) for s in(-1,1)]+
                     [patch(fine([(Y(1.43),s*.11,s*.16),(Y(1.47),s*.07,s*.15)],.012),lbvh,.007,3) for s in(-1,1)])}
    zb=lambda y: Zb(0,y,lbvh)
    hy=yn-.085
    deco['hood']={'top':loft([ring(0,y,zb(y)-dz,rx,rz,14,2.4) for y,rx,rz,dz in((yn-.205,.018,.006,.000),(yn-.175,ex(.062),.014,.006),(yn-.12,ex(.105),.022,.012),(yn-.065,ex(.11),.028,.014),(yn-.035,ex(.085),.020,.004))]),
        'topD':merge([tube([(ex(-.066),yn-.035,.01),(ex(-.08),yn-.02,-.05),(0,yn-.012,zb(yn-.04)-.012),(ex(.08),yn-.02,-.05),(ex(.066),yn-.035,.01)],[.008,.016,.02,.016,.008],6),
                      tube(line([(ex(-.10),hem+.05),(ex(-.092),hem+.09),(ex(-.052),hem+.16),(ex(.052),hem+.16),(ex(.092),hem+.09),(ex(.10),hem+.05)],lbvh,.004,3),.004,3),
                      band(long,hem+.02,.042,.006)]),
        'shirt':merge([tube(line([(s*.028,yn-.06),(s*.034,yn-.14),(s*.038,yn-.22)],lbvh,.010),.0036,5) for s in(-1,1)])}
    deco['jacket']={'shirt':patch(fine([(hem+.012,-.040,.040),(Y(1.17),-.038,.038),(Y(1.28),-.046,.046),(Y(1.40),-.052,.052),(Y(1.455),-.040,.040)]),lbvh),
        'topD':merge([tube(line([(s*.043,hem+.012),(s*.041,Y(1.16)),(s*.050,Y(1.29)),(s*.056,Y(1.40)),(s*.043,Y(1.455))],lbvh,.006),.0085,5,flat=.55) for s in(-1,1)]+
                     [tube(line([(s*.046,Y(1.455)),(s*.068,Y(1.43)),(s*.080,Y(1.40))],lbvh,.004),[.006]+[.012]*7+[.004],5,flat=.25) for s in(-1,1)]+[band(long,hem+.018,.036,.004)]),
        'dark':merge([patch([(Y(1.09),s*.075,s*.125),(Y(1.104),s*.075,s*.125)],lbvh,.006,3) for s in(-1,1)]),
        'top':collar(long,.016,.007),
        'metal':merge([tube(line([(.036,hem+.015),(.034,Y(1.16)),(.043,Y(1.29)),(.049,Y(1.38))],lbvh,.010),.0026,4),box(P_(.049,Y(1.36),lbvh,.014),(.008,.02,.004),.0015)])}
    # --- sac à dos
    yb=ysh-.04
    zk=Zb(0,yb-.14,lbvh)
    bag={'bag':loft([ring(0,y,zk-dz,rx,rz,16,3.2) for y,rx,rz,dz in((yb-.30,.09,.035,.035),(yb-.28,.12,.06,.052),(yb-.13,.13,.068,.056),(yb,.115,.062,.05),(yb+.04,.075,.036,.03))])}
    bag['dark']=merge([loft([ring(0,y,zk-.118,rx,rz,12,3) for y,rx,rz in((yb-.26,.065,.010),(yb-.24,.086,.024),(yb-.15,.084,.024),(yb-.13,.056,.010))])]+
        [tube([(s*.09,yb+.02,zk-.01),(s*.10,ysh+.035,-.02)]+[(s*(.105+.012*t),lerp(ysh-.01,yb-.22,t),Z(s*(.105+.012*t),lerp(ysh-.01,yb-.22,t),lbvh)+.012) for t in(i/6 for i in range(7))]+[(s*.105,yb-.27,zk+.02)],.012,4,flat=.5) for s in(-1,1)])
    # --- export : occlusion calculée sur la tenue complète
    head=head_piece(H); skin_all=[head,fore,hands]
    occ_long=bvh_of([long,pants,head,hands]); occ_tee=bvh_of([tee,pants,head,fore,hands])
    E=lambda grp,occ,**kw: export(grp,occ,tag=bid,**kw)
    parts['tee']=E({'top':tee},occ_tee); parts['long']=E({'top':long},occ_long)
    parts['fore']=export({'skin':fore},occ_tee); parts['hand']=export({'skin':hands},occ_long)
    parts['pants']=E({'pants':pants},occ_long); parts['shorts']=export({'pants':shorts},occ_tee)
    parts['shin']=export({'skin':shin},bvh_of([shorts,shin]),aok=.45)
    parts['skirt']=export({'pants':skirt},bvh_of([skirt,long]),aok=.4)
    parts['shoes']=export(shoes,bvh_of(list(shoes.values())+[pants]),aok=.4,sharp=65,tag=bid)
    parts['belt']=export(belt,None)
    for k,v in deco.items(): parts['d_'+k]=export(v,bvh_of([long]),aok=.25,sharp=62)
    parts['bag']=export(bag,bvh_of([long]),aok=.35)
    return parts

# ====================================================================== cheveux et couvre-chefs
def phimax(th,line):
    a=abs((th+PI)%TAU-PI); return interp(line,a)*PI
class Skull:
    def __init__(self,p,c,r):
        self.c=Vector(c); self.r=r; self.bvh=BVHTree.FromPolygons([Vector(v) for v in p.V],p.F)
    def pt(self,th,ph,off=0.0):
        d=Vector((math.sin(ph)*math.sin(th),math.cos(ph),math.sin(ph)*math.cos(th)))
        o=self.c
        h=self.bvh.ray_cast(o+d*.4,-d,.4)
        e=1/math.sqrt((d.x/self.r[0])**2+(d.y/self.r[1])**2+(d.z/self.r[2])**2)
        t=(h[0]-o).length if h[0] else e
        t=min(t,e*1.07)        # les oreilles ne gonflent pas la coiffure
        return o+d*(t+off)

def hair_styles(sk,fem):
    out={}
    C=sk.c; rx,ry,rz=sk.r
    X=lambda v: v*rx/.078
    # implantation : front, tempes, devant l'oreille, derrière, nuque
    LINE=[(0,.285),(.55,.31),(.95,.37),(1.2,.50),(1.42,.46),(1.62,.47),(1.85,.60),(2.3,.70),(PI,.73)]
    g=lambda x,s: math.exp(-(x/s)**2)
    def cap_hair(thick,line=LINE,seg=26,rg=8,strand=.18,tex=None,edge=.0012):
        R=[]
        for k in range(1,rg+1):
            u=k/rg; row=[]
            for i in range(seg):
                th=i*TAU/seg; ph=phimax(th,line)*u
                jitter=1+strand*(math.sin(th*17+ph*9)*.6+math.sin(th*31-ph*13)*.4)*min(1,ph*2)
                t=thick(th,ph)*jitter
                if tex: t+=tex(th,ph)
                if k==rg: t=edge
                elif k==rg-1: t*=.6
                elif k==rg-2: t*=.85
                ph_=ph+(.035*math.sin(th*23)*math.sin(th*7) if k==rg else 0)
                row.append(sk.pt(th,ph_,t+.0022+(.0022 if strand==0 else 0)))
            R.append(row)
        V=[v for r in R for v in r]; F=[]; V.append(sk.pt(0,0,thick(0,0)+.0022+(.0022 if strand==0 else 0))); top=len(V)-1
        for i in range(seg): F.append([top,i,(i+1)%seg])
        for k in range(rg-1):
            for i in range(seg):
                j=(i+1)%seg; F.append([k*seg+i,(k+1)*seg+i,(k+1)*seg+j,k*seg+j])
        p=mk(V,F,bone=1)
        nr=p.normals()
        if nr[top]@np.array([0,1,0])<0: p.F=[f[::-1] for f in p.F]
        return p
    def curtain(prof,a0,thick=.016,seg=20,wave=.003,drop=0.0):
        """masse des cheveux de l'arrière et des côtés ; prof = [(dy,kx,kz,dz)] par rapport au crâne"""
        n=len(prof); out=[];inn=[]
        for k,(y,a_,b_,cz) in enumerate(prof):
            for i in range(seg+1):
                a=a0+(TAU-2*a0)*i/seg; s,c=math.sin(a),math.cos(a)
                w=wave*math.sin(a*13+y*40)+wave*.6*math.sin(a*29-y*25)
                tip=(.010*math.sin(i*2.6)+.006*math.sin(i*5.3) if k==n-1 else 0)
                edge=.3 if i in(0,seg) else 1
                out.append(Vector(((a_+w)*s,y+tip,cz+(b_+w)*c)))
                inn.append(Vector(((a_-thick*edge+w)*s,y+tip,cz+(b_-thick*edge+w)*c)))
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
        def wf(v):
            w_=np.zeros(10); k=smooth(C.y-.12,C.y-.21,v[1])*.75; w_[0]=k; w_[1]=1-k; return w_
        p=mk(V,F); p.W=np.array([wf(v) for v in p.V]); return fix_normals(p)
    front=lambda th:max(0,math.cos(th))
    Y,Zc=C.y,C.z
    pr=lambda L: [(Y+dy,rx*kx,rz*kz,Zc+dz) for dy,kx,kz,dz in L]
    # 0 court : côtés nets, dessus coiffé vers l'arrière et le côté
    out[0]={'hair':cap_hair(lambda th,ph:.005+.007*g(ph,.95)+.016*g(ph-.62,.3)*front(th)**2+.004*g(th-.6,.8)*g(ph-.6,.5))}
    fr=[(0,.31),(.55,.34),(.95,.42),(1.25,.58),(1.75,.66),(2.3,.72),(PI,.74)]
    top1=lambda th,ph:.012+.006*g(ph-.7,.4)+.008*g(th-.55,.6)
    out[1]={'hair':merge([cap_hair(top1,fr,strand=.12),curtain(pr([(.055,1.08,1.05,-.006),(.01,1.24,1.14,-.008),(-.03,1.27,1.16,-.012),(-.075,1.26,1.13,-.014),(-.105,1.12,1.0,-.010),(-.112,.98,.86,-.006)]),1.08,.022)])}
    out[2]={'hair':merge([cap_hair(lambda th,ph:.012+.007*g(ph-.7,.5),fr,strand=.12),
        curtain(pr([(.055,1.08,1.05,-.006),(.005,1.26,1.16,-.010),(-.06,1.30,1.18,-.018),(-.12,1.34,1.05,-.036),(-.18,1.48,.80,-.070),(-.25,1.40,.55,-.086),(-.31,1.15,.38,-.096),(-.35,.55,.20,-.10)]),1.02,.024)])}
    bun=[ell((0,Y+.075,Zc-rz*.98),(.044,.040,.044),14,9,bone=1)]
    out[3]={'hair':merge([cap_hair(lambda th,ph:.006+.004*g(ph,1),strand=.3)]+bun),
            'dark':tube([(math.sin(i*TAU/14)*.03,Y+.052+math.cos(i*TAU/14)*.008,Zc-rz*.90+math.cos(i*TAU/14)*.03) for i in range(15)],.007,5,cap0=False,cap1=False,bone=1)}
    spikes=[]
    for i,ph in enumerate([-.30,-.24,-.18,-.12,-.06,.0,.07,.14,.22,.30,.38,.46]):
        base=sk.pt(0 if ph<0 else PI,abs(ph)*PI,-.003)
        h=.03+.036*math.exp(-((ph+.1)/.24)**2)+(.012 if i%2 else 0)
        nr=(base-C).normalized(); tip=base+(nr+Vector((0,.45,0))).normalized()*h
        side=Vector((.017,0,0)); along=Vector((0,0,1)).cross(nr).cross(nr).normalized()*.02
        spikes.append(fix_normals(mk([base-side,base+along,base+side,base-along,tip],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,3,2,1]],bone=1)))
    out[4]={'hair':merge(spikes)}
    out[5]={}      # rasé : peint sur le cuir chevelu par le jeu
    pig=[]; bands=[]
    for s in(-1,1):
        x0=s*rx*1.08
        bands.append(ell((x0,Y+.02,Zc-.035),(.016,.019,.019),10,6,bone=1))
        pig.append(tube([(x0*.96,Y+.022,Zc-.035),(x0*1.35,Y+.018,Zc-.042),(x0*1.58,Y-.025,Zc-.046),(x0*1.62,Y-.085,Zc-.042),(x0*1.5,Y-.14,Zc-.034),(x0*1.56,Y-.168,Zc-.028)],[.018,.033,.037,.030,.018,.003],9,bone=1))
    out[6]={'hair':merge([cap_hair(lambda th,ph:.010,fr,strand=.2)]+pig),'pink':merge(bands)}
    af=[(0,.29),(.6,.33),(1.0,.42),(1.3,.52),(1.7,.62),(2.3,.70),(PI,.74)]
    out[7]={'hair':cap_hair(lambda th,ph:.046*(1-.3*g(th,.8)*g(ph-.8,.3))+.006,af,seg=30,rg=10,strand=0,
             tex=lambda th,ph:.011*noise.noise(Vector((math.sin(ph)*math.sin(th)*9,math.cos(ph)*9,math.sin(ph)*math.cos(th)*9)))+.005*noise.noise(Vector((math.sin(ph)*math.sin(th)*24,math.cos(ph)*24,math.sin(ph)*math.cos(th)*24))))}
    return out

def accessories(sk,H,L,head):
    """lunettes, casquette, bonnet, casque, képi, cagoule : ajustés à la tête de référence"""
    C=sk.c; rx,ry,rz=sk.r
    kx,ky,kz=rx/.128*1.06,ry/.163*1.02,rz/.138*1.05
    old=Vector((0,1.722,.002))
    def T(p): return mk([(C.x+(v[0]-old.x)*kx,C.y+(v[1]-old.y)*ky,C.z+(v[2]-old.z)*kz) for v in p.V],p.F,p.W)
    def dome(c,rx_,ry_,rz_,ph1=1.5708,tilt=0.0,seg=20,rg=6,band=None):
        R=[]
        for k in range(rg,0,-1):
            ph=ph1*k/rg
            r=ring(c[0],c[1]+ry_*math.cos(ph),c[2],rx_*math.sin(ph),rz_*math.sin(ph),seg)
            for v in r: v.y+=(v.z-c[2])*tilt
            R.append(r)
        if band: return (loft(R[:2],False,False,bone=1),loft(R[1:],False,True,bone=1))
        return loft(R,False,True,bone=1)
    out={}
    # lunettes : devant les yeux
    ex,ey=L['eye_x'],L['eye_y']; zf=max(L['front'](ex,ey+.012),L['front'](0,ey))+.008
    fr=[];dk=[]
    for s in(-1,1):
        sq=lambda a,r,k: (s*ex+r*math.copysign(abs(math.cos(a))**.7,math.cos(a)),ey-.002+k*math.copysign(abs(math.sin(a))**.7,math.sin(a)),zf-.004*abs(math.cos(a)))
        fr.append(tube([sq(i*TAU/14,.026,.0165) for i in range(15)],.0022,4,cap0=False,cap1=False,bone=1))
        dk.append(loft([[Vector(sq(i*TAU/14,.025,.0155)) for i in range(14)],[Vector(sq(i*TAU/14,.005,.003))+Vector((0,0,.003)) for i in range(14)]],False,True,bone=1))
        fr.append(tube([(s*(ex+.025),ey+.004,zf-.004),(s*(rx+.006),ey+.006,zf-.04),(s*(rx+.008),ey+.002,C.z),(s*(rx+.004),ey-.022,C.z-.02)],.0022,4,bone=1))
    fr.append(tube([(-ex+.024,ey+.005,zf),(0,ey+.009,zf+.002),(ex-.024,ey+.005,zf)],.002,4,bone=1))
    out['acc1']={'black':merge(fr),'dark':merge(dk)}
    a,b=dome((0,1.772,-.004),.150,.142,.163,1.6,.10,band=True)
    R=[]
    for z,w,y in((.10,.120,1.806),(.17,.118,1.800),(.222,.098,1.792),(.250,.055,1.787)):
        R.append([Vector((w*math.cos(t),y+(.008*math.sin(t) if math.sin(t)>0 else .001*math.sin(t)-.006),z-.018*abs(math.cos(t)))) for t in(i*TAU/12 for i in range(12))])
    out['acc2']={'dark':T(a),'cap':T(merge([b,loft(R,bone=1),ell((0,1.913,-.008),(.016,.008,.016),8,4,bone=1)])),'shirt':T(ell((0,1.845,.149),(.03,.026,.008),8,4,bone=1))}
    out['acc3']={'beanie':T(dome((0,1.775,-.012),.153,.165,.170,1.62,.22,rg=8)),
        'shirt':T(merge([tube([(.152*math.sin(t),1.768+.17*math.cos(t)*.22,-.012+.169*math.cos(t)) for t in(i*TAU/24 for i in range(25))],.017,5,cap0=False,cap1=False,bone=1),ell((0,1.955,-.045),(.042,.042,.042),10,7,bone=1)]))}
    arc=[(.162*math.cos(t),1.722+.19*math.sin(t),-.012) for t in(PI*i/14 for i in range(15))]
    dkk=[tube(arc,.013,7,flat=1.6,bone=1)]; pk=[]
    for s in(-1,1):
        dkk.append(tube([(s*.136,1.712,-.008),(s*.156,1.712,-.008),(s*.180,1.712,-.008),(s*.186,1.712,-.008)],[.046,.052,.044,.02],12,bone=1))
        pk.append(tube([(s*.184,1.712,-.008),(s*.190,1.712,-.008)],[.028,.026],10,bone=1))
    out['acc4']={'dark':T(merge(dkk)),'pink':T(merge(pk))}
    R=[ring(0,y,z,r,r*1.04,20) for y,r,z in((1.805,.143,-.008),(1.85,.145,-.008),(1.895,.176,.0),(1.915,.172,-.002),(1.925,.11,-.006))]
    V=[[Vector((w*math.cos(t),y+.006*math.sin(t),z-.02*abs(math.cos(t)))) for t in(i*TAU/12 for i in range(12))] for z,w,y in((.11,.12,1.812),(.18,.11,1.797),(.215,.07,1.787))]
    out['copcap']={'dark':T(loft(R[:2],False,False,bone=1)),'copBlue':T(loft(R[1:],False,True,bone=1)),'black':T(loft(V,bone=1)),'gold':T(ell((0,1.858,.150),(.024,.028,.01),8,4,bone=1))}
    # cagoule : le bas du visage et le cou, écartés de la peau
    ym=ey-.026
    m=Piece(head.V.copy(),[list(f) for f in head.F],head.W.copy()).below(ym)
    m.V=m.V+m.normals()*.0075
    m.relax(3,.5)
    m.decimate(420)
    out['mask']={'dark':m}
    return out

# ====================================================================== assemblage
data={'bones':BONES,'bodies':{},'heads':{},'hair':{},'acc':{}}
BUILDS={'0':('average','min'),'1':('average','average'),'2':('average','max')}
for g in 'mf':
    for k,(mu,we) in BUILDS.items():
        if g=='m' and k=='0': mu,we='max','average'      # carrure sportive
        H=Human(g,'caucasian','young',mu,we)
        bid=g+k
        data['bodies'][bid]={'piv':H.pivots(),'parts':body_parts(bid,H)}
        print('corps',bid,TRIS.get(bid),'tri (tous vêtements)',flush=True)
FACES={'0':('caucasian','young'),'1':('african','young'),'2':('asian','young'),'3':('caucasian','old')}
cell=0; refs={}
for g in 'mf':
    for k,(eth,age) in FACES.items():
        H=Human(g,eth,age)
        hp=head_piece(H); full=Piece(hp.V.copy(),[list(f) for f in hp.F],hp.W.copy())
        L=landmarks(H,full); c,r=head_info(H,full)
        inf=paint_face(cell,H,full,L,c,age=='old',g=='m'); cell+=1
        ex,ey,sl=L['eye_x'],L['eye_y'],L['slit']
        def protect(co):
            # plus de détail au visage, moins à l'arrière du crâne et dans le cou
            if co.z>c[2]+.02 and co.y>sl-.04 and co.y<ey+.045 and abs(co.x)<.062: return 0.0
            return .9
        vis=Piece(hp.V.copy(),[list(f) for f in hp.F],hp.W.copy()).drop_hidden(L['bvh'])
        vis.decimate(1200)
        eyes=eyeballs(H)
        yn,ncz=H.y_neck,H.P['neck'][2]+.006
        vis=vis.carve(lambda v: min((yn-.026-.28*(v[2]-ncz))-v[1],math.hypot(v[0],v[2]-ncz)-(.069 if g=='m' else .086)))
        # femmes : la tête vient d'une carrure moyenne ; le haut de sa poitrine est rentré, sinon il ressort
        # à travers le vêtement des carrures minces
        if g=='f':
            for v in vis.V: v[2]-=.017*smooth(yn-.005,yn-.045,v[1])*smooth(ncz+.02,ncz+.055,v[2])
        grp={'skin':vis}; grp.update(eyes)
        occ=bvh_of([full])
        piv=H.pivots()
        parts=export(grp,occ,uvf=lambda V,inf=inf: head_uv(V,inf),aok=.42,tag=g+'h'+k,sharp=75)
        data['heads'][g+k]={'c':[round(float(a),4) for a in c],'r':[round(float(a),4) for a in r],'neck':piv['neck'],'parts':parts,'face':face_pts(H,L)}
        print('tête',g+k,TRIS.get(g+'h'+k),'tri',flush=True)
        if k=='0': refs[g]=(H,full,L,c,r)
# cheveux et accessoires : sur la tête de référence de chaque sexe, puis ajustés à chaque tête par le jeu
for g,(H,full,L,c,r) in refs.items():
    sk=Skull(full,c,r)
    occ=bvh_of([full])
    if g=='m': data['hair']={str(k):export(v,occ,aok=.4,tag=g+'hair'+str(k),sharp=58) for k,v in hair_styles(sk,False).items()}
    acc=accessories(sk,H,L,full)
    data['acc'][g]={k:export(v,occ,aok=.3,sharp=45) for k,v in acc.items()}
    if g=='m': print('cheveux',[TRIS.get(g+'hair'+str(i)) for i in range(8)],flush=True)
def png(a):
    h,w,_=a.shape
    raw=b''.join(b'\x00'+a[j].tobytes() for j in range(h))
    ch=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b'')
img=png(ATLAS[::-1])
data['atlas']='data:image/png;base64,'+base64.b64encode(img).decode()
if os.environ.get('ATLAS_PNG'): open(os.environ['ATLAS_PNG'],'wb').write(img)
with open(os.path.join(OUT,'persos.js'),'w') as f:
    f.write("/* généré par tools/personnages.py (Blender) : ne pas modifier à la main.\n   Corps et morphologies d'après MakeHuman / MPFB2 (CC0 1.0). */\n'use strict';\nG.PERSOS="+json.dumps(data,separators=(',',':'))+";\n")
print('persos.js',os.path.getsize(os.path.join(OUT,'persos.js')),'octets ; atlas',len(img))
